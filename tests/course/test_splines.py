# tests/course/test_splines.py
import unittest, numpy as np
from floodrisk.course.splines import natural_cubic_basis
K = (25., 40., 60., 80., 100., 115.)
class TestNS(unittest.TestCase):
    def test_left_of_first_knot_is_linear_only(self):
        np.testing.assert_allclose(natural_cubic_basis(np.array([10., 20.]), K), [[10, 0, 0, 0, 0], [20, 0, 0, 0, 0]])
    def test_right_of_boundary_is_linear(self):
        d = np.diff(natural_cubic_basis(np.array([115., 120., 125., 130.]), K), axis=0)
        np.testing.assert_allclose(d[0], d[1], rtol=1e-9); np.testing.assert_allclose(d[1], d[2], rtol=1e-9)
    def test_interior_hand_value(self):
        B = natural_cubic_basis(np.array([50.]), K)
        self.assertAlmostEqual(B[0, 1], 25**3 / 90); self.assertAlmostEqual(B[0, 2], 10**3 / 75)
