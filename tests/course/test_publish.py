import os, re, subprocess, sys, tempfile, unittest, warnings
from pathlib import Path
import pandas as pd
from floodrisk.course.publish import export_public, fill_blocks, git_exe, load_forbidden, md_table, scan_public
try:
    import _winapi
except ImportError:
    _winapi = None
ROOT = Path(__file__).resolve().parents[2]
DRIVE = 'C' + ':' + '\\'                       # 이 파일 자체가 검사에 걸리지 않게 실행 중에 만든다
PNU = '1' * 19
VKEY = 'VWORLD' + '_KEY = "' + 'x' * 8 + '"'
def make_tree(files):
    root = Path(tempfile.mkdtemp())
    for k, v in files.items():
        p = root / k; p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(b'\0' * v) if isinstance(v, int) else p.write_bytes(v) if isinstance(v, bytes) else p.write_text(v, encoding='utf-8')
    return root
def make_repo(files):
    """make_tree + git init. export_public은 .git이 없는 원본을 거부한다(닫힌 쪽으로 실패)."""
    root = make_tree(files)
    subprocess.run([git_exe(), 'init', '-q', str(root)], check=True, capture_output=True)
    return root
def run_cli(*args):
    env = dict(os.environ, PYTHONPATH=str(ROOT / 'src'), PYTHONUTF8='1')
    return subprocess.run([sys.executable, str(ROOT / 'scripts' / 'course' / 'c10_export_public.py'), *args],
                          cwd=ROOT, env=env, capture_output=True, text=True, encoding='utf-8')
FILES = {'web/index.html': 'FABDEM', 'web/data/meta.json': '{}', 'web/data/tmp_local.json': '{}', 'functions/tiles/[[path]].js': 'export {}',
         'src/floodrisk/course/a.py': 'x = 1', 'scripts/panel/m1_multilevel.R': 'r', 'scripts/panel/03_build_analysis.py': 'y = 2',
         'scripts/panel/09_x.py': 'z', 'docs/decisions.md': 'd', 'CLAUDE.md': 'c', '.claude/rules/x.md': 'x', 'data/raw/a.zip': 'z',
         '.dev.vars': 'k', 'reports/course/e1/by_gu.csv': 'gu,aucc', 'public_overlay/README.md': 'PUBLIC', 'README.md': 'PRIVATE'}
class TestExport(unittest.TestCase):
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_allowlist_overlay_and_no_delete(self):
        src, dst = make_repo(FILES), make_tree({'old/stale.txt': 's'})
        copied, denied, stale = export_public(src, dst)
        self.assertEqual(sorted(copied), ['README.md', 'functions/tiles/[[path]].js', 'reports/course/e1/by_gu.csv',
                                          'scripts/panel/03_build_analysis.py', 'src/floodrisk/course/a.py', 'web/data/meta.json', 'web/index.html'])
        self.assertEqual(denied, ['web/data/tmp_local.json'])
        self.assertEqual((dst / 'README.md').read_text(encoding='utf-8'), 'PUBLIC')
        self.assertEqual(stale, ['old/stale.txt']); self.assertTrue((dst / 'old' / 'stale.txt').exists())
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_dry_run_copies_nothing(self):
        src, dst = make_repo(FILES), make_tree({'old/stale.txt': 's'})
        copied, denied, stale = export_public(src, dst, dry_run=True)
        self.assertIn('web/index.html', copied); self.assertEqual(denied, ['web/data/tmp_local.json']); self.assertEqual(stale, ['old/stale.txt'])
        self.assertEqual([p.name for p in dst.rglob('*') if p.is_file()], ['stale.txt'])
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_bytecode_cache_not_exported(self):
        src, dst = make_repo({'scripts/course/c.py': 'x', 'scripts/course/__pycache__/c.cpython-312.pyc': 4}), make_tree({})
        copied, denied, _ = export_public(src, dst)
        self.assertEqual((copied, denied), (['scripts/course/c.py'], []))
    def test_refuses_destination_inside_source(self):
        src = make_tree(FILES)
        with self.assertRaises(ValueError): export_public(src, src / 'pub')
        with self.assertRaises(ValueError): export_public(src, src)
    def test_refuses_destination_containing_source_or_missing(self):
        src = make_tree(FILES)
        with self.assertRaises(ValueError): export_public(src, src.parent)              # 원본을 품은 폴더(예: 과목 폴더)
        with self.assertRaises(ValueError): export_public(src, make_tree({}) / 'missing')
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_deny_ignores_case(self):
        src = make_repo({'web/a_LOCAL.json': '{}', 'scripts/course/x.r': 'r', 'web/index.html': 'ok'})
        copied, denied, _ = export_public(src, make_tree({}))
        self.assertEqual((copied, denied), (['web/index.html'], ['scripts/course/x.r', 'web/a_LOCAL.json']))
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_git_ignored_files_are_not_exported(self):
        src = make_tree({'.gitignore': 'Thumbs.db\n.ipynb_checkpoints/\n', 'web/index.html': 'ok', 'web/Thumbs.db': 'x',
                         'web/sub/.ipynb_checkpoints/a.json': '{}', 'scripts/panel/01_gis_link.py': 'x = 1'})
        subprocess.run([git_exe(), 'init', '-q', str(src)], check=True, capture_output=True)
        info = {}
        copied, denied, _ = export_public(src, make_tree({}), info=info)
        self.assertEqual(copied, ['scripts/panel/01_gis_link.py', 'web/index.html'])   # 추적하지 않아도 무시 대상이 아니면 반출
        self.assertEqual(info['ignored'], ['web/Thumbs.db', 'web/sub/.ipynb_checkpoints/a.json'])
    def test_source_without_git_folder_fails_closed(self):
        src, dst = make_tree(FILES), make_tree({})     # .git 없음: git 무시 파일을 거를 수 없다
        for dry in (False, True):
            with self.assertRaises(RuntimeError): export_public(src, dst, dry_run=dry)
        self.assertEqual(list(dst.iterdir()), [])
    @unittest.skipUnless(_winapi and hasattr(_winapi, 'CreateJunction'), 'needs Windows junctions')
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_links_are_skipped(self):
        outside, src = make_tree({'secret.txt': 's'}), make_repo({'web/index.html': 'ok'})
        _winapi.CreateJunction(str(outside), str(src / 'web' / 'j'))
        info = {}
        copied, _, _ = export_public(src, make_tree({}), info=info)
        self.assertEqual((copied, info['links']), (['web/index.html'], ['web/j']))
class TestForbiddenList(unittest.TestCase):
    def test_missing_file_warns_and_returns_empty(self):
        with warnings.catch_warnings(record=True) as w:
            warnings.simplefilter('always')
            self.assertEqual(load_forbidden(make_tree({}) / 'none.txt'), [])
        self.assertTrue(w)
    def test_skips_blank_and_comment_lines(self):
        p = make_tree({'f.txt': '# 주석\n\nabc\n  def  \n'}) / 'f.txt'
        self.assertEqual(load_forbidden(p), ['abc', 'def'])
class TestScan(unittest.TestCase):
    def hit(self, files, word, forbidden=()):
        self.assertTrue(any(word in v for v in scan_public(make_tree(files), list(forbidden))), word)
    def miss(self, files, word, forbidden=()):
        self.assertFalse(any(word in v for v in scan_public(make_tree(files), list(forbidden))), word)
    def test_clean_tree(self):
        self.assertEqual(scan_public(make_tree({'web/index.html': '<p>ok</p>', 'web/data/meta.json': '{}', 'requirements.txt': 'pandas==3.0.3\n'}), []), [])
    def test_rules(self):
        self.hit({'CLAUDE.md': 'x'}, 'forbidden path'); self.hit({'.dev.vars': 'x'}, 'forbidden path')
        self.hit({'web/data/a.json': '{"a":"' + PNU + '"}'}, '19-digit')
        self.hit({'web/big.bin': 26 * 2**20}, '25 MiB')
        self.hit({'scripts/course/a.py': 'P = r"' + DRIVE + 'Users\\x"'}, 'absolute path')
        self.hit({'README.md': 'see abcd123'}, 'forbidden string', ['abcd123'])
        self.hit({'notebooks/a.ipynb': '{"cells":[{"outputs":[{"text":"unit_id"}]}]}'}, 'unit_id')
        self.hit({'reports/course/e1/by_gu.csv': 'unit_id,aucc\n1,0.5'}, 'unit_id')
        self.hit({'wrangler.toml': VKEY}, 'vworld key')
        self.hit({'requirements.txt': 'pandas\n'}, 'unpinned')
    def test_absolute_path_program_files_allowed_project_drive_forbidden(self):   # 쟁점 10
        self.miss({'scripts/py.ps1': "$qgis = '" + DRIVE + "Program Files\\QGIS 4.2.1'"}, 'absolute path')
        self.hit({'notebooks/a.py': 'P = r"' + 'D' + ':' + '\\' + 'SNU\\x"'}, 'absolute path')
    def test_unpinned_skips_blank_and_comment_lines(self):                         # 판정 R8
        self.miss({'requirements.txt': '# 묶음\n\nnumpy==2.4.6\n  # 들여쓴 주석\n'}, 'unpinned')
    def test_key_like(self):
        self.hit({'web/js/a.js': 'const api' + '_key = "' + 'a' * 16 + '"'}, 'key-like')
    def test_notebook_source_is_not_an_output(self):
        self.miss({'notebooks/a.ipynb': '{"cells":[{"source":"unit_id","outputs":[]}]}'}, 'unit_id')
    def test_19_digit_is_a_standalone_number(self):     # sha256(D10 model_meta.json)·소수 자릿수는 PNU 모양이 아니다
        self.miss({'reports/course/e2/model_meta.json': '{"sha256":"0a' + PNU + 'ff"}'}, '19-digit')
        self.miss({'reports/course/e5/x.csv': 'a,b\n1,0.' + PNU + '\n'}, '19-digit')
        self.hit({'reports/course/e5/x.csv': 'a,b\n1,' + PNU + '.0\n'}, '19-digit')
    def test_forbidden_string_is_case_sensitive(self):   # 환경 변수 이름 LOCALAPPDATA는 경로 조각이 아니다
        self.miss({'tests/web/s.ps1': '$env:LOCALAPPDATA'}, 'forbidden string', ['App' + 'Data'])
    def test_git_folder_is_not_scanned(self):
        self.assertEqual(scan_public(make_tree({'.git/config': 'abcd123', 'web/index.html': 'ok'}), ['abcd123']), [])
    def test_utf16_text_is_scanned(self):                 # Windows PowerShell 5.1 Out-File·> 기본 출력
        sample = 'P = r"' + DRIVE + 'Users\\x"\n'
        self.hit({'reports/course/e1/log.txt': sample.encode('utf-16')}, 'absolute path')   # BOM 있음
        self.hit({'web/data/a.json': sample.encode('utf-16-le')}, 'absolute path')          # BOM 없음(번갈아 나오는 NUL)
        self.miss({'reports/course/e1/log.txt': sample.encode('utf-16')}, 'binary')
    def test_unknown_binary_fails_closed_known_image_passes(self):
        self.hit({'reports/course/x.gpkg': b'SQLite format 3\x00' + bytes(range(256))}, 'binary')
        self.assertEqual(scan_public(make_tree({'web/assets/fig/a.png': b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' + bytes(64)}), ['abcd123']), [])
    def test_case_variants(self):
        self.hit({'Claude.md': 'x'}, 'forbidden path'); self.hit({'.ENV': 'x'}, 'forbidden path')
        self.hit({'reports/course/e1/X.CSV': 'unit_id,aucc'}, 'unit_id')
    @unittest.skipUnless(_winapi and hasattr(_winapi, 'CreateJunction'), 'needs Windows junctions')
    def test_link_in_destination_is_a_violation(self):
        dst = make_tree({'web/index.html': 'ok'})
        _winapi.CreateJunction(str(make_tree({'a.txt': 'a'})), str(dst / 'web' / 'j'))
        self.hit_tree(dst, 'link')
    def hit_tree(self, root, word):
        self.assertTrue(any(word in v for v in scan_public(root, [])), word)
class TestReadme(unittest.TestCase):
    def test_md_table(self): self.assertEqual(md_table(pd.DataFrame({'a': [1], 'b': ['x']})), '| a | b |\n|---|---|\n| 1 | x |')
    def test_fill_replaces_only_block(self):
        p = make_tree({'R.md': 'head\n<!-- BEGIN:perf -->\nold\n<!-- END:perf -->\ntail\n'}) / 'R.md'; fill_blocks(p, {'perf': 'new'})
        self.assertEqual(p.read_text(encoding='utf-8'), 'head\n<!-- BEGIN:perf -->\nnew\n<!-- END:perf -->\ntail\n')
    def test_unknown_block_raises(self):
        p = make_tree({'R.md': 'x\n'}) / 'R.md'
        with self.assertRaises(ValueError): fill_blocks(p, {'perf': 'new'})
    def test_limits_and_implications(self):
        from floodrisk.course.publish import LIMITS, IMPLICATIONS
        self.assertEqual((len(LIMITS), len(IMPLICATIONS)), (15, 3))
        for s in LIMITS + IMPLICATIONS:
            # 명사형 개조식(12-06 발표형 개편): 마침표 없음, '다'·'요'(뒤 닫는 괄호 하나 허용)로 끝나지 않음. 웹 isSlideLine과 같은 규칙
            self.assertNotRegex(s, r'[.]$'); self.assertNotRegex(s, r'(다|요)\)?$')
            self.assertNotIn('{', s); self.assertIsNone(re.search(r'2025[^.·]{0,40}시 조사', s))
    def test_limits_match_web(self):                          # 발표용 탭 ⑦(view_evidence.js)이 글자 하나까지 같은 문장을 쓴다
        from floodrisk.course.publish import LIMITS, IMPLICATIONS
        js = (ROOT / 'web' / 'js' / 'view_evidence.js').read_text(encoding='utf-8')
        for s in LIMITS + IMPLICATIONS: self.assertIn(s, js)
        for items in (LIMITS, IMPLICATIONS):                  # 순서도 같다(⑦ 번호 = README 번호)
            at = [js.index(s) for s in items]
            self.assertEqual(at, sorted(at))
class TestCli(unittest.TestCase):
    def test_missing_or_empty_forbidden_list_exits_1_before_copying(self):
        tmp = make_tree({'empty.txt': '# 주석만\n\n'})
        for f in (tmp / 'empty.txt', tmp / 'none.txt'):
            dst = make_tree({})
            r = run_cli('--dst', str(dst), '--forbidden', str(f))
            self.assertEqual(r.returncode, 1, r.stderr); self.assertNotIn('PUBLIC CHECK OK', r.stdout)
            self.assertEqual(list(dst.iterdir()), [])
