# tests/course/test_rain_equiv.py — 패널 rain60 재현 (D2)
import json, os, unittest, numpy as np, pandas as pd
from pathlib import Path
from tests.course import DATA_OK
DATA = Path('data/interim/bldg_panel_2026-11-24')
RAW = Path('data/raw')
# 판정 R17: RUN_SLOW=1, 패널 자료(DATA_OK), 강우 원자료(2022 zip, 2025 월 CSV, 강우계 위치 zip)가 모두 있을 때만 실행한다
RAIN_OK = all(any(RAW.glob(g)) for g in ('seoul_rain_10min/*2022*.zip', 'seoul_rain_10min/*2025*.csv', 'seoul_rain_gauge/*.zip'))
@unittest.skipUnless(os.environ.get('RUN_SLOW') == '1' and DATA_OK and RAIN_OK, 'slow, needs data')
class TestRainEquivalence(unittest.TestCase):
    def test_reproduces_panel(self):
        from floodrisk.course.rain import event_rain60
        from floodrisk.course.data import load_units, load_panel_rain
        win = json.loads((DATA / 'wave_windows.json').read_text(encoding='utf-8')); u = load_units()
        for wv in (2022, 2025):                       # 03:57 규칙: 시작 −1일, 끝 +2일(배타)
            t0 = pd.Timestamp(win[str(wv)][0]) - pd.Timedelta(days=1); t1 = pd.Timestamp(win[str(wv)][1]) + pd.Timedelta(days=2)
            v, _ = event_rain60(t0, t1, u.x5179.to_numpy(), u.y5179.to_numpy())
            ref = load_panel_rain([wv]).set_index('unit_id').rain60.reindex(u.unit_id).to_numpy()
            self.assertLessEqual(np.abs(v - ref).max(), 0.005 + 1e-6, wv)   # 패널 값은 소수 2자리 반올림. 원값과 비교
    def test_wave_window_path_reproduces_panel(self):  # 판정 R38 경로: 판정 창 = 계산 창이면 03 경로와 같은 값
        from floodrisk.course.rain import event_rain60, panel_rain_window
        from floodrisk.course.data import load_units, load_panel_rain, wave_window
        u = load_units()
        for wv in (2022, 2025):
            t0, t1 = panel_rain_window(*wave_window(wv))
            v, info = event_rain60(t0, t1, u.x5179.to_numpy(), u.y5179.to_numpy(), gauge_window=(t0, t1))
            ref = load_panel_rain([wv]).set_index('unit_id').rain60.reindex(u.unit_id).to_numpy()
            self.assertEqual(info['gauge_rule'], 'wave_window')
            self.assertLessEqual(np.abs(v - ref).max(), 0.005 + 1e-6, wv)
