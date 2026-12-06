import unittest, numpy as np, pandas as pd
from floodrisk.course.e3 import bin_curve, permute_within, shap_values, perm_importance, interaction_share, monotone
from floodrisk.course.models import AdditiveGBM, FEATURES
class TestE3(unittest.TestCase):
    def test_bin_curve(self):
        b = bin_curve(np.arange(1., 9.), np.arange(1., 9.), nbins=4)
        np.testing.assert_allclose(b.x_mid, [1.5, 3.5, 5.5, 7.5]); np.testing.assert_allclose(b['mean'], [1.5, 3.5, 5.5, 7.5])
    def test_permute_within_keeps_strata_and_pairs(self):
        d = pd.DataFrame({'s': list('aaabbb'), 'u': [1, 2, 3, 4, 5, 6], 'v': [10, 20, 30, 40, 50, 60]})
        p = permute_within(d, ['u', 'v'], 's', np.random.default_rng(0))
        for k, g in p.groupby('s'): self.assertEqual(sorted(g.u), sorted(d[d.s == k].u))
        self.assertTrue(((p.v / p.u) == 10).all())
    def test_shap_additivity(self):
        r = np.random.default_rng(0); X = pd.DataFrame({f: r.normal(size=500) for f in FEATURES}); y = (r.random(500) < .2).astype(int)
        m = AdditiveGBM(7, 20, 30).fit(X, y); phi = shap_values(m, X.iloc[:10])
        raw = m.booster.predict(X.iloc[:10][list(FEATURES)].to_numpy(float), raw_score=True)
        np.testing.assert_allclose(phi.sum(1) + m.expected_raw(), raw, atol=1e-6)
    def test_perm_importance_detects_signal(self):
        r = np.random.default_rng(0); n = 6000
        d = pd.DataFrame({f: r.normal(size=n) for f in FEATURES}); d['rain60'] = r.uniform(20, 110, n)
        d['gu'] = np.repeat([f'g{i}' for i in range(10)], n // 10); d['wave'] = 2022; d['strat'] = d.gu + '_2022'
        d['y'] = (r.random(n) < 1 / (1 + np.exp(-(-2 + 1.5 * d.rel_elev)))).astype(int)    # rel_elev만 y와 관계
        t = perm_importance(d, {f'g{i}': i % 5 for i in range(10)}, {'num_leaves': 7, 'min_child_samples': 50, 'n_estimators': 50},
                            groups={'rel': ['rel_elev'], 'noise': ['grnd']}, repeats=2).set_index('group')
        self.assertGreater(t.drop_mean['rel'], t.drop_mean['noise'])
    def test_interaction_share_zero_for_stumps(self):
        r = np.random.default_rng(0); X = pd.DataFrame({f: r.normal(size=800) for f in FEATURES}); y = (r.random(800) < .3).astype(int)
        m = AdditiveGBM(2, 20, 40).fit(X, y)
        self.assertAlmostEqual(interaction_share(m, X, n=300), 0.0, places=9)
    def test_interaction_share_positive_with_product(self):
        r = np.random.default_rng(1); n = 4000; X = pd.DataFrame({f: r.normal(size=n) for f in FEATURES})
        y = (r.random(n) < 1 / (1 + np.exp(-2 * X.rel_elev * X.slope_c))).astype(int)
        m = AdditiveGBM(15, 20, 80).fit(X, y)
        self.assertGreater(interaction_share(m, X, n=500), 0.05)
    def test_monotone(self):
        self.assertTrue(monotone(np.array([1, 2, 2, 3]))); self.assertTrue(monotone(np.array([3, 1, 0])))
        self.assertFalse(monotone(np.array([1, 3, 2])))


if __name__ == '__main__':
    unittest.main()
