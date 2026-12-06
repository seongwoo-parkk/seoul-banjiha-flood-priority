import tempfile, unittest
from pathlib import Path
import pandas as pd

class TestSettings(unittest.TestCase):
    def test_spec_values(self):
        from floodrisk.course import settings as S
        self.assertEqual(len(S.FORECAST_GU), 9)
        self.assertIn('은평구', S.FORECAST_GU)
        self.assertEqual(S.RAIN_GRID.tolist(), list(range(10, 121, 5)))
        self.assertEqual(S.SPLINE_KNOTS, (25.0, 40.0, 60.0, 80.0, 100.0, 115.0))
        self.assertEqual((S.DONG_MIN_P4, S.CELL_MIN_P4, S.MASK_RANGE), (30, 5, (1, 4)))
        self.assertEqual(S.WIN_E1_2025, (pd.Timestamp('2025-08-13 00:00'), pd.Timestamp('2025-08-14 12:00')))
        self.assertEqual(S.PRESETS['p2022'], (pd.Timestamp('2022-08-08 00:00'), pd.Timestamp('2022-08-09 12:00')))
        self.assertEqual(S.G1_GRID['n_estimators'], [50, 100, 200, 300, 450, 600])

    def test_runlog(self):
        from floodrisk.course import runlog
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'a.txt'; p.write_bytes(b'abc')
            self.assertEqual(runlog.sha256(p), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
