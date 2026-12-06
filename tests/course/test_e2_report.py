import unittest, numpy as np, pandas as pd
from floodrisk.course.e2 import regime_of, capture_2022, capture_summary
class TestE2Report(unittest.TestCase):
    def test_regime(self):
        self.assertEqual(regime_of('관악구'), 'claim'); self.assertEqual(regime_of('은평구'), 'city')
    def test_capture_rows_and_gu_filter(self):
        r = np.random.default_rng(0); n = 400
        tr = pd.DataFrame({'gu': ['관악구'] * 300 + ['은평구'] * 100, 'wave': 2022,
                           'adm_cd2': np.repeat([f'd{i}' for i in range(8)], 50), 'cell_id': np.repeat([f'c{i}' for i in range(80)], 5),
                           'y': np.r_[np.ones(60), np.zeros(240), np.ones(10), np.zeros(90)].astype(int)})
        sc = {k: r.random(n) for k in ('L0', 'G1_60', 'G1_act')}
        out = capture_2022(tr, sc, min_n={'dong': 30, 'cell': 5})
        self.assertEqual(set(out.gu), {'관악구'})                      # 은평 양성 10 < 50
        self.assertTrue(out[['aucc', 'cap10', 'cap20']].notna().all().all())
    def test_public_summary_is_regime_level(self):                    # 판정 R37: 공개 요약에는 구 열이 없다
        r = np.random.default_rng(1); n = 400
        tr = pd.DataFrame({'gu': ['관악구'] * 200 + ['은평구'] * 200, 'wave': 2022,
                           'adm_cd2': np.repeat([f'd{i}' for i in range(8)], 50), 'cell_id': np.repeat([f'c{i}' for i in range(80)], 5),
                           'y': np.r_[np.ones(60), np.zeros(140), np.ones(55), np.zeros(145)].astype(int)})
        cap = capture_2022(tr, {k: r.random(n) for k in ('L0', 'I1', 'G1_60', 'G1_act')})
        s = capture_summary(cap)
        self.assertNotIn('gu', s.columns)
        self.assertEqual(set(s.regime), {'all', 'claim', 'city'})
        a = s.set_index(['regime', 'unit', 'rain_mode', 'model'])
        per = cap.set_index(['gu', 'unit', 'rain_mode', 'model'])
        self.assertAlmostEqual(a.loc[('all', 'cell', '60', 'G1'), 'aucc'],
                               per.loc[[('관악구', 'cell', '60', 'G1'), ('은평구', 'cell', '60', 'G1')], 'aucc'].mean())
        self.assertEqual(a.loc[('claim', 'dong', 'act', 'G1'), 'n_gu'], 1)
