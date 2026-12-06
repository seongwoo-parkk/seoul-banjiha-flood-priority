# tests/course/test_figures.py
import unittest
from floodrisk.course.figures import use_korean_font
class TestFigures(unittest.TestCase):
    def test_korean_font(self): self.assertTrue(use_korean_font().lower().endswith('malgun.ttf'))
