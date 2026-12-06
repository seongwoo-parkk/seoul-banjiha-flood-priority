import unittest, numpy as np, pandas as pd
from floodrisk.course.metrics import (strata_auc, paired_compare, prefer_complex, unit_table,
                                      capture_curve, capture_at, aucc, resample_curve, pooled)
N, Y = np.array([10, 10, 20]), np.array([5, 0, 5])

class TestStrataAUC(unittest.TestCase):
    def test_hand_values_and_min_pos(self):
        t = strata_auc(np.array([1,0,0,1, 1,0,0]), np.array([.9,.1,.4,.3, .5,.5,.2]),
                       np.array(['A']*4 + ['B']*3), min_pos=2).set_index('stratum')
        self.assertEqual(list(t.index), ['A'])                 # B: 양성 1개 → 제외
        self.assertAlmostEqual(t.loc['A', 'auc'], 0.75)        # 4쌍 중 3쌍
    def test_tie_half(self):
        self.assertAlmostEqual(strata_auc(np.array([1, 0]), np.array([.3, .3]), np.array(['A', 'A']), 1).auc.iloc[0], 0.5)

class TestPaired(unittest.TestCase):
    def test_hand_values(self):
        r = paired_compare(np.array([.7, .6, .8, .75]), np.array([.6, .6, .7, .7]))
        self.assertAlmostEqual(r['diff_mean'], 0.0625)
        self.assertAlmostEqual(r['paired_se'], 0.0239357, places=6)
        self.assertEqual((r['wins'], r['losses'], r['n']), (3, 0, 4))
        self.assertTrue(prefer_complex(r, 2.0, 3))
        self.assertFalse(prefer_complex(r, 2.0, 4))
        self.assertFalse(prefer_complex(r, 3.0, 3))           # 3·SE = 0.0718 > 0.0625

class TestCapture(unittest.TestCase):
    def test_hand_curve_and_proportional_allocation(self):
        x, c = capture_curve(N, Y, np.array([3., 2., 1.]))
        np.testing.assert_allclose(x, [0, .25, .5, 1]); np.testing.assert_allclose(c, [0, .5, .5, 1])
        self.assertAlmostEqual(capture_at(x, c, .10), .20)     # 첫 동의 40%만 점검 → 기록 5×0.4/10
        self.assertAlmostEqual(capture_at(x, c, .30), .50)
        self.assertAlmostEqual(aucc(x, c), .5625)
    def test_ties_are_merged(self):
        x, c = capture_curve(N, Y, np.array([2., 2., 1.]))
        np.testing.assert_allclose(x, [0, .5, 1]); np.testing.assert_allclose(c, [0, .5, 1])
        self.assertAlmostEqual(capture_at(x, c, .25), .25); self.assertAlmostEqual(aucc(x, c), .5)
    def test_all_equal_is_random(self):
        x, c = capture_curve(np.array([3, 7, 5]), np.array([1, 4, 0]), np.zeros(3))
        self.assertAlmostEqual(aucc(x, c), .5); self.assertAlmostEqual(capture_at(x, c, .2), .2)
    def test_no_records_raises(self):
        with self.assertRaises(ValueError): capture_curve(N, np.zeros(3), np.arange(3.))
    def test_resample(self):
        x, c = capture_curve(N, Y, np.array([3., 2., 1.]))
        np.testing.assert_allclose(resample_curve(x, c, .25), [0, .5, .5, .75, 1])
    def test_unit_table_eligibility(self):
        d = pd.DataFrame({'u': list('aaabbccccc'), 'y': [1,0,0,1,1,0,0,0,0,1], 's': [1,2,3,9,9,0,0,0,0,0]})
        t = unit_table(d, 'u', 's', min_n=3).set_index('u')
        self.assertEqual(sorted(t.index), ['a', 'c'])
        self.assertEqual((t.loc['a', 'n'], t.loc['a', 'y'], t.loc['a', 's']), (3, 1, 2.0))
    def test_pooled(self):
        self.assertAlmostEqual(pooled(np.array([.6, .8]), np.array([10, 30])), .75)
