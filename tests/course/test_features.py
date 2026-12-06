import unittest, numpy as np, pandas as pd, geopandas as gpd, tempfile
from pathlib import Path
from shapely.geometry import box
from floodrisk.course.features import cell_id, hist_distance
class TestFeatures(unittest.TestCase):
    def test_cell_id(self):
        self.assertEqual(cell_id(np.array([955123.4]), np.array([1956299.9])).tolist(), ['955100_1956200'])
    def test_hist_distance(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 't.shp'; gpd.GeoDataFrame(geometry=[box(0, 0, 10, 10)], crs=5179).to_file(p)
            u = pd.DataFrame({'unit_id': [1, 2, 3], 'x5179': [5., 13., 13.], 'y5179': [5., 5., 14.]})
            h = hist_distance(u, [p]).set_index('unit_id')
            np.testing.assert_allclose(h.d1011_m, [0, 3, 5]); self.assertEqual(h.in1011.tolist(), [1, 0, 0])
