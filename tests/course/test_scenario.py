# tests/course/test_scenario.py
import unittest, numpy as np, pandas as pd
from floodrisk.course.scenario import group_mean, curve_table, p_ref, cell_major
from floodrisk.course.models import AdditiveGBM
from floodrisk.course.settings import RAIN_GRID
from tests.course.test_models import synth
K = [f'k{i}' for i in range(23)]
class TestScenario(unittest.TestCase):
    X, y = synth(); X['g'] = np.arange(len(X)) % 30
    m = AdditiveGBM(7, 50, 50).fit(X, y)
    def test_group_mean_2d(self):
        g = group_mean(np.array([[1., 10.], [3., 30.], [5., 50.]]), np.array(['a', 'a', 'b'])).set_index('key')
        self.assertEqual(g.loc['a', 'n'], 2); np.testing.assert_allclose(g.loc['a', 'mean'], [2., 20.])
    def test_curve_table_fast_equals_bruteforce(self):
        fast = curve_table(self.m, self.X, ['g'], ref=1.0).set_index('g').sort_index()[K].to_numpy()
        slow = np.stack([pd.Series(self.m.predict_proba1(self.X.assign(rain60=r))).groupby(self.X.g.to_numpy()).mean().to_numpy()
                         for r in RAIN_GRID], 1)
        np.testing.assert_allclose(fast, slow, rtol=1e-9)
    def test_idx60_weighted_mean_is_one(self):
        t = curve_table(self.m, self.X, ['g'], ref=p_ref(self.m, self.X))
        self.assertAlmostEqual(float((t.k10 * t.n).sum() / t.n.sum()), 1.0, places=9)
    def test_cell_major_tie(self):
        s = pd.DataFrame({'sgg': ['11380'] * 4, 'cell_id': ['955100_1956200'] * 4,
                          'adm_cd2': ['1138000002', '1138000002', '1138000001', '1138000001']})
        r = cell_major(s).iloc[0]; self.assertEqual((r.adm_cd2, r.n), ('1138000001', 4))
