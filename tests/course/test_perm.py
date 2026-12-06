import unittest, warnings, numpy as np, pandas as pd
from floodrisk.course.perm import perm_test, claims
from floodrisk.course import perm, metrics
ONE = pd.DataFrame({'n': [1, 1, 1], 'y': [1, 0, 0], 's': [3., 2., 1.]})
# 귀무: 기록 단위가 1·2·3번째일 확률 각 1/3 → AUCC 5/6, 1/2, 1/6. 평균 0.5, sd(모집단) 0.27217 → z = 1.2247
class TestPerm(unittest.TestCase):
    def test_single_gu(self):
        g, comb = perm_test({'A': ONE}, n_perm=20000, seed=1)
        self.assertAlmostEqual(g['T'].iloc[0], 5/6); self.assertAlmostEqual(g.z.iloc[0], 1.2247, delta=0.05)   # g.T는 전치
        self.assertAlmostEqual(g.p.iloc[0], 1/3, delta=0.02)
    def test_two_gu_combined(self):
        _, comb = perm_test({'A': ONE, 'B': ONE}, n_perm=20000, seed=2)
        self.assertAlmostEqual(comb['Z'], 1.732, delta=0.07); self.assertAlmostEqual(comb['p_perm'], 1/9, delta=0.015)
class TestClaims(unittest.TestCase):
    def test_claims_rule(self):
        c = claims(0.03, [1, 1, 1, -1, -1], {'L0': [1, 1, 1, -1, 1], 'I1': [1, 1, -1, -1, 1]})
        self.assertEqual(c, {'random': '무작위보다 낫다', 'L0': '지수보다 낫다', 'I1': '구별되지 않음'})
        self.assertEqual(claims(0.20, [1, 1, 1, 1, 1], {'L0': [-1] * 5, 'I1': [1] * 5})['random'], '무작위와 구별되지 않음')
        self.assertEqual(claims(0.01, [1, 1, 1, 1, 1], {'L0': [-1, -1, -1, -1, 1], 'I1': [1] * 5})['L0'], '지수가 더 낫다')
    def test_ties_count_neither(self):
        c = claims(0.01, [1, 1, 0, 0, -1], {'L0': [1, 1, 1, 0, 0]})
        self.assertEqual(c, {'random': '무작위와 구별되지 않음', 'L0': '구별되지 않음'})

# 아래는 R24(관측 T는 metrics, 무작위 순서는 행렬 계산)와 결과 형식·재현성 확인
TAB = pd.DataFrame({'n': [3, 7, 5, 2, 9, 4], 'y': [1, 0, 2, 0, 3, 1], 's': [.6, .1, .9, .3, .5, .2]})
class TestPermDetails(unittest.TestCase):
    def test_vectorized_rows_match_metrics(self):
        n, y = TAB.n.to_numpy(float), TAB.y.to_numpy(float); m = len(n)
        order = np.argsort(np.random.default_rng(7).random((8, m)), axis=1)
        got = perm._aucc_rows(n, y, order)
        want = [metrics.aucc(*metrics.capture_curve(n[o], y[o], np.arange(m, 0, -1.))) for o in order]
        np.testing.assert_allclose(got, want, rtol=0, atol=1e-14)
    def test_null_is_vectorized_rows_of_seeded_orders(self):
        B, m = 500, len(TAB)
        g, _ = perm_test({'A': TAB}, n_perm=B, seed=11)
        T_b = perm._aucc_rows(TAB.n.to_numpy(float), TAB.y.to_numpy(float),
                              np.argsort(np.random.default_rng(11).random((B, m)), axis=1))
        self.assertAlmostEqual(g.mu.iloc[0], T_b.mean(), places=14); self.assertAlmostEqual(g.sd.iloc[0], T_b.std(ddof=1), places=14)
        T = metrics.aucc(*metrics.capture_curve(TAB.n, TAB.y, TAB.s))
        self.assertAlmostEqual(g['T'].iloc[0], T, places=14)
        self.assertAlmostEqual(g.p.iloc[0], (1 + (T_b >= T - 1e-12).sum()) / (B + 1), places=14)
    def test_observed_ties_follow_d4(self):
        g, _ = perm_test({'A': ONE.assign(s=[2., 2., 1.])}, n_perm=100, seed=1)
        self.assertAlmostEqual(g['T'].iloc[0], 2/3)          # 동점 블록: 5/6과 1/2의 평균
    def test_output_shape_and_same_seed(self):
        t = {'A': TAB, 'B': ONE}
        g1, c1 = perm_test(t, n_perm=300, seed=20261128); g2, c2 = perm_test(t, n_perm=300, seed=20261128)
        self.assertEqual(list(g1.columns), ['gu', 'T', 'mu', 'sd', 'z', 'p']); self.assertEqual(list(g1.gu), ['A', 'B'])
        self.assertEqual(set(c1), {'Z', 'p_perm', 'G'}); self.assertEqual(c1['G'], 2)
        pd.testing.assert_frame_equal(g1, g2); self.assertEqual(c1, c2)
        self.assertAlmostEqual(c1['Z'], g1.z.sum() / np.sqrt(2))
    def test_no_order_information_gives_zero_z(self):
        flat = pd.DataFrame({'n': [2, 3, 5], 'y': [2, 3, 5], 's': [1., 3., 2.]})   # 기록이 n에 비례 → 모든 순서 AUCC 0.5
        with warnings.catch_warnings():
            warnings.simplefilter('error')
            g, c = perm_test({'F': flat, 'A': ONE}, n_perm=2000, seed=3)
        f = g.set_index('gu').loc['F']
        self.assertAlmostEqual(f['T'], 0.5); self.assertEqual(f['z'], 0.0); self.assertEqual(f['p'], 1.0)
        self.assertAlmostEqual(c['Z'], g.set_index('gu').loc['A', 'z'] / np.sqrt(2))
    def test_non_finite_input_raises_naming_gu(self):
        for col in ('n', 'y', 's'):
            for bad in (np.nan, np.inf):
                t = TAB.astype(float); t.loc[2, col] = bad
                with self.subTest(col=col, bad=bad), self.assertRaisesRegex(ValueError, "'BAD'"):
                    perm_test({'A': ONE, 'BAD': t}, n_perm=100, seed=1)
    def test_n_perm_below_two_raises(self):
        for b in (1, 0):
            with self.subTest(n_perm=b), self.assertRaises(ValueError): perm_test({'A': ONE}, n_perm=b, seed=1)
    def test_overflowing_input_raises_not_silent(self):
        huge = pd.DataFrame({'n': [1e308, 1e308, 1.], 'y': [1, 0, 0], 's': [3., 2., 1.]})   # 유한하지만 합이 넘친다
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', RuntimeWarning)
            with self.assertRaisesRegex(ValueError, "'H'"): perm_test({'H': huge}, n_perm=100, seed=1)
    def test_signs_must_be_unit(self):
        with self.assertRaises(ValueError): claims(0.01, [0.3, 1, 1, 1, 1], {})
