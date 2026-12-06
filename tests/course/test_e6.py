import tempfile, unittest, numpy as np, pandas as pd, geopandas as gpd
from pathlib import Path
from shapely.geometry import box
from floodrisk.course.e6 import residuals, resid_class, lisa_classes, lisa_resid, maup_table
class TestE6(unittest.TestCase):
    def test_residuals_hand(self):
        r = residuals(np.array([10., 0., 5.]), np.array([4., 4., 2.]), np.array(['g'] * 3))   # k = 15/10
        np.testing.assert_allclose(r.kE, [6, 6, 3]); np.testing.assert_allclose(r.r, [4 / 6**.5, -6 / 6**.5, 2 / 3**.5])
        self.assertEqual(resid_class(r.r.to_numpy()).tolist(), ['normal', 'over', 'normal'])
    def test_lisa_classes(self):
        self.assertEqual(lisa_classes(np.array([1, 2, 3, 4, 1]), np.array([.01, .2, .03, .04, .5])).tolist(),
                         ['HH', 'ns', 'LL', 'HL', 'ns'])
    def test_lisa_resid_shapes(self):
        # 4×4 정사각 격자(EPSG:5179, 한 변 100m), 왼쪽 위 2×2만 r = 3, 나머지 0, 모두 keep
        ids = [f'd{i}{j}' for i in range(4) for j in range(4)]                 # i: 위에서 아래 행, j: 왼쪽에서 오른쪽 열
        geom = [box(j * 100, (3 - i) * 100, (j + 1) * 100, (4 - i) * 100) for i in range(4) for j in range(4)]
        gdf = gpd.GeoDataFrame({'adm_cd2': ids}, geometry=geom, crs='EPSG:5179')
        corner = [f'd{i}{j}' for i in range(2) for j in range(2)]
        res = pd.DataFrame({'adm_cd2': ids, 'r': [3. if a in corner else 0. for a in ids], 'keep': True})
        t, g = lisa_resid(res, gdf)
        self.assertEqual(len(t), 16); self.assertEqual(set(g), {'I', 'p', 'n', 'islands'}); self.assertEqual(g['n'], 16)
        self.assertTrue(set(t.loc[t.adm_cd2.isin(corner), 'lisa']) <= {'HH', 'ns'})
        self.assertEqual(g['islands'], 0); self.assertGreater(g['I'], 0)
    def test_maup_table_reads_both_sources(self):   # 임시 summary.csv·capture_2022_summary.csv
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            pd.DataFrame({'scope': ['pooled9'] * 6 + ['mean9'], 'unit': ['dong', 'cell', 'dong', 'cell', 'dong', 'dong', 'dong'],
                          'input': ['a', 'a', 'a', 'a', 'b', 'b', 'a'], 'ranker': ['G1', 'G1', 'ORACLE', 'ORACLE', 'G1', 'L1', 'G1'],
                          'n_gu': 8, 'aucc': .6, 'cap05': .1, 'cap10': [.05, .3, .35, .8, .15, .16, .11], 'cap20': .4}
                         ).to_csv(d / 'summary.csv', index=False)
            pd.DataFrame({'regime': ['all'] * 4 + ['claim'], 'unit': ['dong', 'cell', 'dong', 'cell', 'dong'],
                          'rain_mode': ['60', '60', '60', 'act', '60'], 'model': ['G1', 'G1', 'ORACLE', 'G1', 'G1'], 'n_gu': 13,
                          'aucc': .6, 'cap10': [.13, .23, .26, .22, .17], 'cap20': .3}).to_csv(d / 'capture_2022_summary.csv', index=False)
            m = maup_table(d / 'summary.csv', d / 'capture_2022_summary.csv', model='G1')
        self.assertEqual(set(m['unit']), {'동', '100m 칸'}); self.assertEqual(set(m['wave']), {2022, 2025})
        self.assertEqual(len(m), 6)                                            # 2025 G1 3행(L1·mean9 제외) + 2022 all G1 3행
        row = m[(m.wave == 2025) & (m.unit == '100m 칸')].iloc[0]
        self.assertAlmostEqual(row.cap10, .3); self.assertAlmostEqual(row.oracle_cap10, .8)
        self.assertTrue(np.isnan(m[(m.wave == 2025) & (m.unit == '동') & (m.cap10 == .15)].oracle_cap10.iloc[0]))   # 원자료에 ORACLE 없음
        self.assertTrue(np.isnan(m[(m.wave == 2022) & (m.unit == '100m 칸') & (m.cap10 == .22)].oracle_cap10.iloc[0]))


if __name__ == '__main__':
    unittest.main()
