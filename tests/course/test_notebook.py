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
if __name__ == '__main__':
    unittest.main()
