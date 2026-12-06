import unittest, numpy as np, pandas as pd
from floodrisk.course.rain import idw, remove_spikes, drop_bad_gauges, window_max60
from floodrisk.course.rain import event_max60, kept_gauges, panel_rain_window
IDX = pd.date_range('2025-08-13 00:09', periods=6, freq='10min')
class TestRain(unittest.TestCase):
    def test_idw(self):
        v = idw(np.array([0., 10.]), np.array([0., 0.]), np.array([10., 20.]), np.array([5., 0.]), np.array([0., 0.]))
        self.assertAlmostEqual(v[0], 15.0); self.assertAlmostEqual(v[1], 10.0, places=4)
    def test_spike_removed_supported_kept(self):
        piv = pd.DataFrame(0.0, index=IDX, columns=range(1, 13)); piv.iloc[2, [0, 1]] = 25.0; piv.iloc[2, 7:12] = 10.0
        near = {1: [3, 4, 5, 6, 7], 2: [8, 9, 10, 11, 12]} | {c: [1, 2, 3, 4, 5] for c in range(3, 13)}
        out, sp = remove_spikes(piv, near)
        self.assertTrue(np.isnan(out.iloc[2, 0])); self.assertEqual(out.iloc[2, 1], 25.0); self.assertEqual(sp, {1: 1})
    def test_drop_bad_gauges(self):
        piv = pd.DataFrame(1.0, index=range(10), columns=[1, 2, 3]); piv.iloc[:3, 2] = np.nan
        out, dropped = drop_bad_gauges(piv, {1: 3, 2: 1})
        self.assertEqual(dropped, [1, 3]); self.assertEqual(list(out.columns), [2])
    def test_window_max60_needs_six_slots(self):
        piv = pd.DataFrame({7: [1.0] * 5 + [np.nan] + [2.0] * 6}, index=pd.date_range('2025-08-13', periods=12, freq='10min'))
        self.assertEqual(window_max60(piv)[7], 12.0)
    def test_panel_rain_window_rule(self):                     # 03:57: 시작 −1일, 끝 +2일(배타)
        self.assertEqual(panel_rain_window(pd.Timestamp('2025-08-13'), pd.Timestamp('2025-08-24')),
                         (pd.Timestamp('2025-08-12'), pd.Timestamp('2025-08-26')))
    def test_wave_window_gauge_set_keeps_gauge_missing_after_peak(self):   # 판정 R38
        idx = pd.date_range('2022-08-08 00:09', periods=60, freq='10min')
        wave = pd.DataFrame({1: [10.0] * 6 + [np.nan] * 6 + [0.0] * 48, 2: 1.0}, index=idx)
        near = {1: [2], 2: [1]}
        keep, dropped, spikes = kept_gauges(wave, near)         # 사건 창 전체에서 결측 10%: 남긴다
        self.assertEqual((keep, dropped, spikes), ([1, 2], [], {}))
        preset = wave.iloc[:12]                                 # 프리셋 창: 정점 뒤 결측 50%
        mx, _, drop = event_max60(preset, near)                 # 03 규칙을 프리셋 창에 적용하면 빠진다
        self.assertEqual(drop, [1]); self.assertNotIn(1, mx.index)
        mx, _, drop = event_max60(preset, near, keep=keep)      # 사건 창 판정을 따르면 남고 정점 60분 합이 들어간다
        self.assertEqual(drop, []); self.assertEqual(mx[1], 60.0); self.assertEqual(mx[2], 6.0)
