import json, tempfile, unittest
from pathlib import Path
SRC = '# %% [markdown]\n# 제목\n# %%\nx = 1\n# %%\nprint(x)'
def convert(text):
    from floodrisk.course.notebook import py_to_ipynb
    with tempfile.TemporaryDirectory() as d:
        src, dst = Path(d) / 'n.py', Path(d) / 'n.ipynb'
        src.write_text(text, encoding='utf-8')
        nb = py_to_ipynb(src, dst)
        return nb, dst.read_bytes().decode('utf-8')
class TestPyToIpynb(unittest.TestCase):
    def test_cells(self):                                      # 계획 Step 1: 셀 3개, 종류, 첫 셀 원문
        nb, _ = convert(SRC)
        self.assertEqual(len(nb['cells']), 3)
        self.assertEqual([c['cell_type'] for c in nb['cells']], ['markdown', 'code', 'code'])
        self.assertEqual(nb['cells'][0]['source'], '제목')
        self.assertEqual([c['source'] for c in nb['cells'][1:]], ['x = 1', 'print(x)'])
    def test_format_and_ids(self):                             # nbformat 4.5, 셀마다 서로 다른 id, 쓴 파일 = 돌려준 값(UTF-8, LF)
        import nbformat
        nb, text = convert(SRC)
        self.assertEqual((nb['nbformat'], nb['nbformat_minor']), (4, 5))
        ids = [c['id'] for c in nb['cells']]
        self.assertEqual(len(set(ids)), 3); self.assertTrue(all(ids))
        disk = nbformat.reads(text, as_version=4)               # 파일은 원문을 줄 목록으로 쓴다(Jupyter 표준). 읽으면 다시 잇는다
        self.assertEqual(disk, json.loads(json.dumps(nb)))
        nbformat.validate(disk)
        self.assertNotIn('\r', text); self.assertEqual(json.loads(text)['nbformat_minor'], 5)
    def test_markdown_comment_strip(self):                     # '# '와 빈 '#' 줄을 벗기고, 앞뒤 빈 줄은 버린다
        nb, _ = convert('# %% [markdown]\n# 가\n#\n# - 나\n\n# %%\n\ny = 2\n')
        self.assertEqual([c['source'] for c in nb['cells']], ['가\n\n- 나', 'y = 2'])
class TestMergeStreams(unittest.TestCase):
    def test_adjacent_only(self):                              # 이어진 같은 이름 스트림만 합친다. 그림 사이의 출력 순서는 그대로 둔다
        from floodrisk.course.notebook import merge_adjacent_streams
        s = lambda name, text: {'output_type': 'stream', 'name': name, 'text': text}
        d = {'output_type': 'display_data', 'data': {'text/plain': 'x'}, 'metadata': {}}
        nb = {'cells': [{'cell_type': 'markdown', 'source': 'm'},
                        {'cell_type': 'code', 'outputs': [s('stdout', 'a\n'), s('stdout', ['b', '\n']), d, s('stdout', 'c\n'),
                                                          s('stderr', 'e\n'), s('stdout', 'f\n')]}]}
        out = merge_adjacent_streams(nb)['cells'][1]['outputs']
        self.assertEqual([(o['output_type'], o.get('name'), o.get('text')) for o in out],
                         [('stream', 'stdout', 'a\nb\n'), ('display_data', None, None), ('stream', 'stdout', 'c\n'),
                          ('stream', 'stderr', 'e\n'), ('stream', 'stdout', 'f\n')])
class TestNotebookWording(unittest.TestCase):
    # Part 1 잔여 R4: 공개 노트북 설명 글에도 화면(tests/web/copy.test.js G4)과 같은 미정·임시 꼴 표현이 없다. 사실은 화면·README 표기로 적는다
    UNDECIDED = r'미정|임시|미확인|준비 중|미구현|확인 필요|예정|추후|TBD|Part 2'
    def test_no_undecided_wording_in_notebook_sources(self):
        import re
        from floodrisk.config import ROOT
        srcs = sorted((ROOT / 'notebooks').glob('[0-9][0-9]_*.py'))
        self.assertEqual([p.name for p in srcs], ['01_data_model_validation.py', '02_indicators_spatial.py'])
        for p in srcs:
            with self.subTest(notebook=p.name):
                self.assertEqual([ln for ln in p.read_text(encoding='utf-8').splitlines() if re.search(self.UNDECIDED, ln)], [])
    # 최종 수정 G8: 공개 노트북 01·02 머리 설명에 본문 약어와 화면 표기의 대응 한 줄(본문 코드는 그대로 두고 읽는 사람이 대응을 알게)
    TERMS = '- 용어(본문 코드 = 화면 표기): G1 = AI 모형, L1 = 기준 통계 모형, L0 = 경사 지수, I1 = 경사·흔적 거리 지수, ORACLE = 실제 기록 기준 상한, P4 = 반지하 주택 필지, 100m 칸 = 100m 구역'
    def test_notebook_heads_map_codes_to_screen_terms(self):
        import json
        from floodrisk.config import ROOT
        for name in ('01_data_model_validation', '02_indicators_spatial'):
            with self.subTest(notebook=name):
                src = (ROOT / 'notebooks' / f'{name}.py').read_text(encoding='utf-8')
                head = src[:src.index('# %%\n', 1)]                 # 첫 마크다운 셀(머리)
                self.assertIn(f'# {self.TERMS}', head)
                nb = json.loads((ROOT / 'notebooks' / f'{name}.ipynb').read_text(encoding='utf-8'))
                self.assertIn(self.TERMS, ''.join(nb['cells'][0]['source']))   # 빌드 도구로 만든 짝 파일도 같다
    def test_nb02_uses_screen_and_readme_terms(self):
        from floodrisk.config import ROOT
        t = (ROOT / 'notebooks' / '02_indicators_spatial.py').read_text(encoding='utf-8')
        self.assertIn('FABDEM V1-2(Hawker 외, 2022), 2010·2011년 침수흔적도', t)           # 화면 지표 카드 시점과 같은 표기
        self.assertIn('화면 색 구간과 같은 근거 없이 정한 설정값(`figures.RISK_BINS`)', t)   # README 목록 제목·한계 12와 같은 말
if __name__ == '__main__':
    unittest.main()
