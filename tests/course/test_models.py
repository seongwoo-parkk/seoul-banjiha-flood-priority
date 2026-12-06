# tests/course/test_models.py
import json, tempfile, unittest, numpy as np, pandas as pd
from pathlib import Path
from floodrisk.course.models import AdditiveLogit, AdditiveGBM, FEATURES, score_L0, score_I1
from floodrisk.course.splines import natural_cubic_basis
def synth(n=4000, seed=1):
    r = np.random.default_rng(seed)
    X = pd.DataFrame({f: r.normal(size=n) for f in FEATURES}); X['rain60'] = r.uniform(20, 110, n)
    y = (r.random(n) < 1 / (1 + np.exp(-(-6 + .06 * X.rain60 - .8 * X.slope_c)))).astype(int)
    return X, y
class TestModels(unittest.TestCase):
    X, y = synth()
    def test_l1_scaler_uses_fit_rows_only(self):
        m = AdditiveLogit().fit(self.X[:3000], self.y[:3000])
        np.testing.assert_allclose(m.scaler_mean_[:5], natural_cubic_basis(self.X.rain60[:3000].to_numpy(), m.knots).mean(0))
    def test_l1_json_roundtrip(self):
        m = AdditiveLogit().fit(self.X, self.y); m2 = AdditiveLogit.from_json(json.loads(json.dumps(m.to_json())))
        np.testing.assert_allclose(m.decision_function(self.X), m2.decision_function(self.X), atol=1e-12)
    def test_g1_monotone_and_additive(self):
        m = AdditiveGBM(7, 50, 50).fit(self.X, self.y); g = np.arange(10, 121, 5.)
        p = np.stack([m.predict_proba1(self.X.iloc[:20].assign(rain60=r)) for r in g]); lo = np.log(p / (1 - p))
        self.assertTrue((np.diff(lo, axis=0) >= -1e-12).all())                              # 강우 단조
        np.testing.assert_allclose(lo - lo[:, :1], np.broadcast_to(lo[:1] - lo[:1, :1], lo.shape), atol=1e-9)  # 필지 간 차이가 강우와 무관
    def test_g1_raw_matches_proba(self):
        m = AdditiveGBM(7, 50, 30).fit(self.X, self.y)
        np.testing.assert_allclose(1 / (1 + np.exp(-m.predict_raw(self.X))), m.predict_proba1(self.X), rtol=1e-12)
    def test_g1_save_load(self):
        m = AdditiveGBM(7, 50, 30).fit(self.X, self.y)
        with tempfile.TemporaryDirectory() as d:
            m.save(Path(d) / 'g.txt'); m2 = AdditiveGBM.load(Path(d) / 'g.txt')
            np.testing.assert_array_equal(m.predict_proba1(self.X), m2.predict_proba1(self.X))
    def test_indices(self):
        d = pd.DataFrame({'slope_c': [1., 2., 3., 1.], 'ld1011': [0., 1., 2., 3.], 'g': list('aaab')})
        np.testing.assert_allclose(score_L0(d), [-1, -2, -3, -1])
        np.testing.assert_allclose(score_I1(d, 'g'), [-2/3, -4/3, -2, -2])
