import unittest, numpy as np, pandas as pd
from floodrisk.course.cv import make_gu_folds, oof_predict, select_g1
def toy():
    sizes = {'a': 50, 'b': 40, 'c': 30, 'd': 20, 'e': 10, 'f': 5, 'g': 5}
    df = pd.concat([pd.DataFrame({'gu': g, 'y': np.r_[1, np.zeros(n - 1)], 'rain60': np.linspace(20, 100, n)}) for g, n in sizes.items()])
    return df.reset_index(drop=True)
class Rec:
    def __init__(self, d): self.gus = set(d.gu)
class TestCV(unittest.TestCase):
    def test_folds_by_gu(self):
        f = make_gu_folds(toy()); self.assertEqual(set(f), set('abcdefg')); self.assertEqual(set(f.values()), set(range(5)))
        self.assertEqual(f, make_gu_folds(toy().sample(frac=1, random_state=3)))      # 행 순서와 무관
    def test_no_leak_and_rain_override(self):
        d = toy(); f = make_gu_folds(d)
        leak = oof_predict(d, f, Rec, lambda m, X, it: X.gu.isin(m.gus).to_numpy(float), {'act': None})
        self.assertEqual(leak['act'].sum(), 0.0)
        r = oof_predict(d, f, Rec, lambda m, X, it: X.rain60.to_numpy(), {'60': 60.0, 'act': None})
        self.assertTrue((r['60'] == 60).all()); np.testing.assert_array_equal(r['act'], d.rain60.to_numpy())
    def test_select_g1_tiebreak(self):
        g = pd.DataFrame([(7, 100, 300, .7000), (15, 100, 300, .7004), (15, 100, 600, .6900), (7, 500, 200, .7001)],
                         columns=['num_leaves', 'min_child_samples', 'n_estimators', 'mean_auc'])
        self.assertEqual({k: select_g1(g)[k] for k in ('num_leaves', 'min_child_samples', 'n_estimators')},
                         {'num_leaves': 7, 'min_child_samples': 500, 'n_estimators': 200})
        self.assertEqual(select_g1(g.iloc[:2])['num_leaves'], 7)            # 나무 수가 같으면 잎이 적은 쪽
