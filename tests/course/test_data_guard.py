import unittest
from pathlib import Path, PurePath
from unittest import mock
from tests.course import DATA_OK
# 판정 R33: src/floodrisk 전체와 scripts/course를 재귀로 본다. scripts/panel(패널 생성 스크립트)과 tests는 뺀다
SRC = sorted({*Path('src/floodrisk').rglob('*.py'), *Path('scripts/course').rglob('*.py'), *Path('notebooks').glob('*.py')})
DATA, E1 = 'src/floodrisk/course/data.py', 'src/floodrisk/course/e1.py'   # 이름이 아니라 경로로 허용한다(다른 폴더의 data.py는 허용하지 않는다)
FILE_TOKENS = ('bldg_panel', 'panel_long', 'panel_base_P4', 'unit_key.csv', 'unit_terrain', 'outcome_variants')
PATH_CONSTS = ('_PANEL_DIR', '_PANEL_LONG', '_PANEL_BASE', '_UNIT_KEY', '_UNIT_TERRAIN', '_OUTCOME_VARIANTS')
PANEL_PATH_HOLDERS = {DATA}                                    # 패널 경로 목록(run_log_inputs)을 다루는 파일 허용 목록. 늘릴 때는 일부러 더한다
def having(tok, ci=False):                                     # tok이 든 파일의 저장소 기준 경로. ci=True면 대소문자를 무시한다
    if ci: return {p.as_posix() for p in SRC if tok.lower() in p.read_text(encoding='utf-8').lower()}
    return {p.as_posix() for p in SRC if tok in p.read_text(encoding='utf-8')}
def holds_path(v):                                             # 경로 객체이거나 경로 객체를 담은 묶음
    items = v.values() if isinstance(v, dict) else v if isinstance(v, (tuple, list, set, frozenset)) else [v]
    return any(isinstance(x, PurePath) for x in items)
class TestIsolation(unittest.TestCase):
    def setUp(self):                                           # 검사 대상이 비면 아래 부분집합 검사가 공허하게 통과한다
        self.assertIn(DATA, {p.as_posix() for p in SRC})
    def test_label_reader_callers(self):                       # Task 10 전에는 e1.py가 없으므로 부분집합으로 검사
        self.assertIn(DATA, having('_read_labels(')); self.assertLessEqual(having('_read_labels('), {DATA, E1})
    def test_panel_files_only_in_data(self):                   # 폴더·파일 이름은 data.py 한 곳에만 있다(대소문자 무시, 없거나 다른 곳에 있으면 실패)
        for tok in FILE_TOKENS:
            with self.subTest(tok=tok): self.assertEqual(having(tok, ci=True), {DATA})
    def test_path_constants_only_in_data(self):                # 경로 상수로 우회해 읽지 못한다(대소문자 구분, 실제 상수 이름만)
        for tok in PATH_CONSTS:
            with self.subTest(tok=tok): self.assertEqual(having(tok), {DATA})
        self.assertEqual(having('STATIC_SOURCES'), set())      # 경로 묶음을 공개 이름으로 다시 내보내지 않는다
    def test_path_constants_listed(self):                      # data 모듈의 경로 값 이름 = 위 목록. 새 경로 상수나 이름을 바꾼 공개 경로 묶음이 생기면 실패
        from floodrisk.course import data
        self.assertEqual({k for k, v in vars(data).items() if holds_path(v)}, set(PATH_CONSTS))
    def test_panel_path_holders(self):                         # 패널 경로 목록을 돌려주는 함수는 허용 목록 밖에서 쓰지 않는다
        self.assertEqual(having('run_log_inputs'), PANEL_PATH_HOLDERS)
    def test_y2025_token_only_in_e1(self):                     # panel_base_P4의 y2025 열 이름이 다른 곳에 나오면 안 된다
        self.assertLessEqual(having('y2025'), {E1})
    def test_load_labels_refuses_2025(self):                   # 파일을 열기 전에 거부한다: 읽기 함수가 불리면 AssertionError
        from floodrisk.course import data
        opened = AssertionError('file opened before refusing 2025')
        with mock.patch.object(data.pd, 'read_csv', side_effect=opened), \
             mock.patch.object(data, '_read_labels', side_effect=opened):
            with self.assertRaises(ValueError): data.load_labels([2024, 2025])
    @unittest.skipUnless(DATA_OK, 'needs data')
    def test_static_2025_has_no_y(self):
        from floodrisk.course.data import load_static_2025
        s = load_static_2025(); cols = set(s.columns); self.assertNotIn('y', cols); self.assertNotIn('y2025', cols)
        self.assertEqual(cols, {'unit_id', 'wave', 'bldg_age', 'grnd', 'units', 'p65', 'pbasic'})
        self.assertGreater(len(s), 0); self.assertEqual(set(s.wave), {2025}); self.assertTrue(s.unit_id.is_unique)
