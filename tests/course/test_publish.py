import os, re, subprocess, sys, tempfile, unittest, warnings
from pathlib import Path
import pandas as pd
from floodrisk.course.publish import denied as path_denied, export_public, fill_blocks, git_exe, load_forbidden, md_table, scan_public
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
    @unittest.skipUnless(git_exe(), 'needs git')
    def test_functions_lib_exported_dev_vars_refused(self):    # 예보 Task 1: 서버 코드(functions/_lib/ 포함)는 반출, .dev.vars는 허용 폴더 안이라도 거부
        src = make_repo({'functions/_lib/grids.js': 'export const GRIDS = []', 'functions/api/forecast.js': 'export {}',
                         'functions/.dev.vars': 'k', 'web/.dev.vars': 'k', '.dev.vars': 'k'})
        copied, denied, _ = export_public(src, make_tree({}))
        self.assertEqual(copied, ['functions/_lib/grids.js', 'functions/api/forecast.js'])
        self.assertEqual(denied, ['functions/.dev.vars', 'web/.dev.vars'])
    def test_dev_vars_denied_at_any_depth(self):
        for p in ('.dev.vars', 'functions/.dev.vars', 'web/sub/.DEV.VARS'): self.assertTrue(path_denied(p), p)
        for p in ('functions/_lib/grids.js', 'web/data/kma_grids.json', 'functions/dev.vars.js'): self.assertFalse(path_denied(p), p)
    def test_dev_vars_variants_and_wrangler_state_denied(self):   # 최종 수정 C(보안 I2·m1): 변형 이름·로컬 wrangler 기록(요청 주소에 키 평문)
        for p in ('.dev.vars.production', 'functions/.dev.vars.bak', 'web/.Dev.Vars.local', '.wrangler/state/v3/observability/a.sqlite',
                  'web/.wrangler/tmp/bundle.js', '.wrangler/x'):
            self.assertTrue(path_denied(p), p)
        for p in ('functions/dev.vars.js', 'web/data/wrangler.json', 'scripts/course/wrangler_note.py', 'web/.dev.varsity/x.js'):
            self.assertFalse(path_denied(p), p)
    def test_gitignore_lists_dev_vars(self):                   # 공개 저장소에서는 public_overlay/.gitignore가 루트 .gitignore로 놓인다. 키 파일 자체는 열지 않는다
        overlay = ROOT / 'public_overlay' / '.gitignore'
        for f in [ROOT / '.gitignore'] + ([overlay] if overlay.exists() else []):
            lines = [s.strip() for s in f.read_text(encoding='utf-8').splitlines()]
            self.assertIn('.dev.vars', lines, f.name)
            for x in ('.dev.vars*', '.env*', '.wrangler/', 'node_modules/'):   # 최종 수정 C: 변형 이름, 로컬 wrangler 기록(키 평문), Node 설치물
                self.assertIn(x, lines, f'{f.name}: {x}')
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
    def test_vworld_api_key(self):                               # 브이월드 키 이름 두 꼴(VWORLD_KEY·VWORLD_API_KEY). 값이 붙으면(따옴표 없어도) 걸리고 값 없는 안내 줄은 통과
        api, old = 'VWORLD' + '_API' + '_KEY', 'VWORLD' + '_KEY'   # 이 파일이 걸리지 않게 실행 중에 잇는다. 아래 값은 실제 키가 아니다
        for line in (api + '=' + 'a1b2c3d4', api + ' = "' + 'x' * 8 + '"', api + "='" + 'y' * 8 + "'", old + '=' + 'z' * 8, api + '=값'):
            with self.subTest(hit=line[:18]): self.hit({'wrangler.toml': line}, 'vworld key')
        for line in (api + '=', api + ' = ', api + '=""', '환경 변수 ' + api + '에 키를 넣음', 'env.' + api):
            with self.subTest(miss=line[:18]): self.miss({'wrangler.toml': line}, 'vworld key')
    def test_kakao_js_key(self):                                 # 로드뷰 Task 5a: 카카오 지도 JavaScript 키 이름에 값(영숫자 16자 이상)이 붙은 줄은 걸리고 안내 줄·코드는 통과
        name = 'KAKAO' + '_JS' + '_KEY'                          # 이 파일이 걸리지 않게 실행 중에 잇는다. 아래 값은 실제 키가 아니다
        val = 'a1b2c3d4' * 4                                     # 32자 영숫자(이어 붙여 만든 사례)
        for line in (name + '=' + val, name + ' = "' + val + '"', name + "='" + val + "'", '{"' + name + '": "' + val + '"}', name + ': ' + val,
                     name + '=' + val[:16]):
            with self.subTest(hit=line[-20:]): self.hit({'README.md': line}, 'kakao key')
        for line in ('`' + name + '=<키>` 한 줄을 넣습니다', name + '=', name + ' = ', name + '=""', 'const key = env?.' + name + ';',
                     'env: { ' + name + ': KEY }', name + '=' + val[:15], '환경 변수 ' + name + '에 키를 넣음'):
            with self.subTest(miss=line[:24]): self.miss({'README.md': line}, 'kakao key')
    def test_kakao_sdk_url_key(self):                            # 로드뷰 Task 5b(5a 검토 이월): SDK 주소 꼴(appkey=<영숫자 16자 이상>)도 키로 잡는다
        ak = 'app' + 'key='                                      # 이 파일이 걸리지 않게 실행 중에 잇는다. 아래 값은 실제 키가 아니다
        val = 'a1b2c3d4' * 4
        for line in ('<script src="https://dapi.kakao.com/v2/maps/sdk.js?' + ak + val + '&autoload=false"></script>',
                     'Refused to load the script \'https://dapi.kakao.com/v2/maps/sdk.js?' + ak + val + '\'', ak + val[:16]):
            with self.subTest(hit=line[:30]): self.hit({'reports/course/log.txt': line}, 'kakao key')
        for line in ('s.src = `${SDK_URL}?' + ak + '${encodeURIComponent(key)}&autoload=false`;', ak + val[:15], ak + '<키>', ak + '{key}',
                     'https://dapi.kakao.com/v2/maps/sdk.js?' + ak + '&autoload=false'):
            with self.subTest(miss=line[:30]): self.miss({'web/js/roadview.js': line}, 'kakao key')
    def test_service_key_like(self):                           # 예보 Task 1: 공공데이터포털 서비스 키 대입 꼴(이 파일이 걸리지 않게 실행 중에 만든다)
        val = 'abcdefghijklmnop'
        for line in ('KMA_SERVICE' + "_KEY='" + val + "'", 'const service' + 'Key = "' + val + '"', 'service' + '-key: "' + val + '"'):
            with self.subTest(line=line[:12]): self.hit({'functions/api/forecast.js': line}, 'key-like')
        self.miss({'functions/api/forecast.js': 'const key = env.KMA_SERVICE_KEY; u.searchParams.set("serviceKey", key)'}, 'key-like')
    def test_service_key_unquoted_url_and_json(self):           # Task 1 수정 1회차: 요청 주소 전체·.dev.vars 꼴(따옴표 없음)·JSON 꼴도 잡는다
        sk = 'service' + 'Key'                                    # 이 파일이 걸리지 않게 실행 중에 잇는다. 아래 값은 실제 키가 아니다
        enc = 'Ab9' + '%2B' * 3 + 'xYz0' * 5 + '%3D%3D'           # 공공데이터포털 '인코딩 키' 모양(%xx)
        dec = 'Ab9+' + 'xYz0/' * 5 + '=='                         # '디코딩 키' 모양
        fake = 'TESTKEY_' + '1234567890abcdef'                    # 서버 시험(kma_server.test.js)의 가짜 키
        hits = ('https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst?' + sk + '=' + enc + '&numOfRows=1000',
                'KMA_SERVICE' + '_KEY=' + dec,
                '{"' + sk + '": "' + dec + '"}',
                '{"' + sk + '":"' + enc + '"}',
                sk + '=' + fake + '&pageNo=1')                    # 가짜 키라도 요청 주소에 실리면 새는 꼴이다
        for line in hits:
            with self.subTest(hit=line[-20:]): self.hit({'functions/api/forecast.js': line}, 'key-like')
        misses = ('const q = `' + sk + '=${keyParam(key)}&pageNo=${page}`',   # 서버 코드(템플릿 글자값): 값이 아니라 식
                  sk + '=${key}',
                  'env: { KMA_SERVICE' + '_KEY: KEY }',                       # 서버 시험 꼴: 가짜 키는 변수로만 넘긴다
                  "const KEY = '" + fake + "';",
                  "assert.equal(c.q.get('" + sk + "'), KEY)",
                  'KMA_SERVICE' + '_KEY=',
                  'f"' + sk + '={key}&pageNo=1"')
        for line in misses:
            with self.subTest(miss=line[:20]): self.miss({'functions/api/forecast.js': line}, 'key-like')
    def test_forecast_server_code_and_tests_are_not_key_like(self):   # Task 1 수정 1회차: 실제 서버 코드·서버 시험(가짜 키)은 걸리지 않는다
        rels = ('functions/_lib/kma.js', 'functions/api/forecast.js', 'functions/api/midterm.js', 'tests/web/kma_server.test.js')
        files = {r: (ROOT / r).read_text(encoding='utf-8') for r in rels}
        self.assertTrue(any('service' + 'Key=' in t for t in files.values()))   # 서비스 키 인자 이름이 든 파일을 실제로 본다
        self.miss(files, 'key-like')
    def test_kakao_key_code_tests_and_readme_pass_the_key_checks(self):   # 로드뷰 Task 5a: 서버·화면 코드, 시험(가짜 키는 이어 붙여 만듦), 공개 README
        rels = ('functions/_lib/kakao.js', 'functions/api/kakao-key.js', 'web/js/street.js', 'web/js/view_panel.js', 'tests/web/kakao_key.test.js',
                'tests/web/street.test.js', 'tests/course/test_publish.py', 'public_overlay/README.md',
                'web/js/roadview.js', 'tests/web/roadview.test.js', 'web/js/map.js', 'web/js/view_scenario.js')   # Task 5b: SDK 주소를 만드는 코드와 그 시험
        files = {r: (ROOT / r).read_text(encoding='utf-8') for r in rels}
        name = 'KAKAO' + '_JS' + '_KEY'
        for r in ('functions/_lib/kakao.js', 'tests/web/kakao_key.test.js', 'public_overlay/README.md'):
            self.assertIn(name, files[r], r)                     # 키 이름이 든 파일을 실제로 본다
        for r in ('web/js/roadview.js', 'tests/web/roadview.test.js'):
            self.assertIn('app' + 'key=', files[r], r)           # SDK 주소 꼴이 든 파일을 실제로 본다
        for word in ('kakao key', 'key-like', 'vworld key'):
            with self.subTest(word=word): self.miss(files, word)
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
    def test_limits_carry_no_internal_codes(self):           # 화면 v3 Task 5(설계 6.7): 약어(G1·L1·P4 …)는 화면 표기로 푼다
        from floodrisk.course.publish import LIMITS, IMPLICATIONS
        src = (ROOT / 'web' / 'js' / 'labels.js').read_text(encoding='utf-8')
        m = re.search(r'export const CODE_RE = /(.+)/;', src)   # 웹 labels.CODE_RE와 같은 식(한 곳에서만 고친다)
        self.assertIsNotNone(m)
        code = re.compile(m.group(1))
        self.assertTrue(code.search('기준 모형(L1)') and code.search('FLQ_서울60과') and not code.search('EPSG:5179'))
        for s in LIMITS + IMPLICATIONS:
            self.assertIsNone(code.search(s), s)
            self.assertNotRegex(s, r'(?<!포착 )곡선 면적')       # 수정 1회차 판정 R2: 곡선 면적 → 포착 곡선 면적
class TestPublicReadme(unittest.TestCase):
    """예보 Task 7: 공개 README(이 저장소 public_overlay/README.md, 공개 저장소에서는 뿌리 README.md)의 예보 설명.

    서비스 구조(Pages Functions 두 경로)·데이터 출처(기상청 단기·중기예보, 공공누리 제1유형)·실행 방법(wrangler pages dev, .dev.vars)·
    환경변수 이름, 근거 없이 정한 설정값 목록의 제안 점검 범위 10·20%와 단계 경계 30·50mm의 근거, run_all.ps1 순서(c14 → c06 → c15).
    README 자체가 공개 반출 검사(키 모양·절대 경로)에 걸리지 않는다.
    """
    @classmethod
    def setUpClass(cls):
        p = ROOT / 'public_overlay' / 'README.md'
        cls.text = (p if p.exists() else ROOT / 'README.md').read_text(encoding='utf-8')
    def block(self, bid):
        m = re.search(rf'<!-- BEGIN:{bid} -->(.*?)<!-- END:{bid} -->', self.text, re.S)
        self.assertIsNotNone(m, bid)
        return m.group(1)
    def test_service_block_describes_the_two_function_routes_and_the_key(self):
        s = self.block('service')
        for x in ('`functions/`', 'Pages Functions', '/api/forecast', '/api/midterm', 'functions/api/forecast.js', 'functions/api/midterm.js',
                  'functions/_lib/kma.js', 'KMA_SERVICE_KEY', 'KMA_MID_SERVICE_KEY', '32개', '순위 계산', 'web/data/rain_rate.json',
                  'web/data/kma_grids.json', 'scripts/course/c15_kma_grids.py', 'scripts/course/c14_rain_rate.py'):
            self.assertIn(x, s)
        self.assertNotIn('서버 코드 없음', s)
        self.assertNotIn('Workers 백엔드는 쓰지 않는다', s)
        self.assertIn('`functions/`', self.block('urls'))
    def test_service_block_states_the_level_rule_of_the_covering_grids(self):   # 최종 수정 A(Ruling 22): 단계 = 구를 덮는 격자 원 예보값
        s = self.block('service')
        self.assertIn('구를 덮는 예보 격자', s)
        self.assertNotIn('구 안 구역 최대', s)
        self.assertIn('구 안 순위', s)
    def test_final_fix_wording(self):                          # 최종 수정 G3(wrangler 4.x 설치·실행)·G5(과거 호우 재현)·G6(시간당)·G7(4–7일 뒤)
        run = self.block('run')
        self.assertIn('wrangler 4.x', run)
        self.assertIn('`npx wrangler@4 pages dev web --port 8788`', run)
        service = self.block('service')
        self.assertNotIn('실황 프리셋', service)
        self.assertIn('과거 호우 재현(2022.8.8, 2025.8.13)', service)
        self.assertIn('예보 가정(시연) 시간당 40·60mm', self.block('indicators'))
        self.assertNotIn('예보 가정(시연) 40·60mm', self.text)
        lic = (ROOT / 'public_overlay' / 'DATA_LICENSE.md').read_text(encoding='utf-8')
        for name, t in (('README', self.text), ('DATA_LICENSE', lic)):
            self.assertNotIn('4–7일째', t, name)
        self.assertIn('4–7일 뒤 강수확률·날씨', self.block('sources'))
        self.assertIn('4–7일 뒤 강수확률·날씨', lic)
    def test_sources_list_the_kma_forecasts_with_their_license(self):
        s = self.block('sources')
        rows = [ln for ln in s.splitlines() if ln.startswith('| ') and 'data.go.kr/data/150' in ln and '기상청' in ln]
        self.assertEqual(len(rows), 2, rows)
        self.assertIn('https://www.data.go.kr/data/15084084/openapi.do', rows[0])
        self.assertIn('https://www.data.go.kr/data/15059468/openapi.do', rows[1])
        for r in rows:
            self.assertIn('공공누리 제1유형(출처표시)', r)
        self.assertIn('기상청 단기예보', s)
    def test_run_block_explains_local_dev_vars_and_the_deployed_secret(self):
        s = self.block('run')
        for x in ('wrangler pages dev web', '`.dev.vars`', 'KMA_SERVICE_KEY=<키>', 'KMA_MID_SERVICE_KEY', 'Variables and Secrets', 'git'):
            self.assertIn(x, s)
        # 최종 수정 C(보안 I2): 로컬 wrangler 기록에 키가 평문으로 남으므로 커밋하지 않고, 기록은 저장소 밖에 둔다
        self.assertIn('`.wrangler/`·`.dev.vars`는 커밋하지 않습니다(키가 평문으로 남음)', s)
        self.assertIn('--persist-to <저장소 밖 폴더>', s)
    def test_settings_list_has_the_forecast_ranges_and_the_threshold_basis(self):
        s = self.block('limits')
        lst = s[s.index('### 근거 없이 정한 설정값 목록'):]
        self.assertRegex(lst, r'- 예보 권고 단계의 제안 점검 범위 — [^\n]*10%[^\n]*20%')
        self.assertIn('30.0~50.0mm', lst)
        self.assertIn('50.0mm 이상', lst)
        self.assertNotRegex(self.text, r'임시값')
    def test_run_steps_follow_run_all(self):
        run_all = (ROOT / 'scripts' / 'course' / 'run_all.ps1').read_text(encoding='utf-8-sig')
        order = [m.group(1) for m in re.finditer(r'scripts\\course\\(c\d\d)_\w+\.py', run_all)]
        self.assertLess(order.index('c14'), order.index('c06'))
        self.assertLess(order.index('c11'), order.index('c17'))  # 계약 1.3: c17(구역 조건 몫 csv)은 c11 뒤·c06 앞
        self.assertLess(order.index('c17'), order.index('c06'))
        self.assertEqual(order[-1], 'c15')                      # c15는 c06이 쓴 칸 파일(web/data/cells)을 읽는다
        steps = self.block('run_steps')
        self.assertLess(steps.index('c06_export_web.py'), steps.index('c15_kma_grids.py'))
        self.assertLess(steps.index('c11_cell_info.py'), steps.index('c17_cell_why.py'))
        self.assertLess(steps.index('c17_cell_why.py'), steps.index('c06_export_web.py'))
        self.assertIn(f'실행 순서({len(order)}단계)', steps)
    def test_scope_lists_the_cell_condition_shares(self):        # 계약 1.3 why: 공개 범위에 칸별 조건 몫(구 평균 조건 대비 상대값)을 적는다
        s = self.block('scope')
        self.assertIn('- 필지별 SHAP 값과 기준값: 필지 단위 값. 특성 묶음별 평균 |SHAP|와 주효과 그림, '
                      '100m 칸별 조건 몫(구 평균 조건 대비 상대값)만 공개', s)
        self.assertIn('구역 조건(세대수 합·칸 평균)·칸별 조건 몫 6개(구 평균 조건 대비 ln 값 × 100 정수)·도로명·법정동 이름만 공개(번지 숫자 없음)', s)
    def test_kakao_key_wording_route_and_setup(self):           # 로드뷰 Task 5a(Fable 3회차 I1): 키 문장은 기상청 예보 인증키로 한정, 카카오 키는 성격이 다름을 그대로 밝힘
        s = self.block('service')
        self.assertIn('- 카카오 지도 JavaScript 키(`KAKAO_JS_KEY`)는 성격이 다름: 브라우저에서 쓰도록 만든 키라 화면이 카카오 서버를 부를 때 '
                      '주소에 들어가 브라우저 통신에 보임 · 카카오에 등록한 도메인에서만 동작 · 저장소와 화면 코드에는 적지 않고 서버 환경 변수에서 '
                      '내려줌(`/api/kakao-key`)\n', s)
        # 키가 저장소·화면 코드·응답·로그에 없다는 문장은 주어가 기상청 예보 인증키다(카카오 키는 응답으로 내려가므로)
        self.assertIn('기상청 예보 인증키를 브라우저에 두지 않기 위해서입니다', s)
        self.assertIn('응답·오류·로그에 기상청 예보 인증키와 요청 주소를 넣지 않습니다', s)
        self.assertIn('기상청 예보 인증키는 저장소·화면 코드·응답에 없습니다', s)
        self.assertEqual(s.count('저장소·화면 코드·응답에 없습니다'), 1)
        self.assertNotIn('응답·오류·로그에 키와', s)
        self.assertIn('- 서버 함수 세 경로', s)
        for x in ('`GET /api/kakao-key`', '`functions/api/kakao-key.js`', '`functions/_lib/kakao.js`', '503 `{"error":"로드뷰 키가 설정되지 않음"}`',
                  '영숫자 16자 이상', 'CORS 헤더 없음'):
            self.assertIn(x, s)
        run = self.block('run')
        steps = ['앱 만들기', 'JavaScript 키', 'JavaScript SDK 도메인', '`http://localhost:8788`', '[카카오맵] > [사용 설정] ON', '`KAKAO_JS_KEY=<키>`', '재배포']
        line = next(ln for ln in run.splitlines() if '앱 만들기' in ln)
        self.assertEqual([line.index(x) for x in steps], sorted(line.index(x) for x in steps))   # 키 받는 절차 순서
        self.assertIn('Cloudflare 환경 변수', line)
        self.assertIn('- 로드뷰 확인은 `localhost`로 열기', run)
        # 로드뷰 Task 5b Step 4·Ruling 30: SDK가 쪽 스킴을 따라 https로 확인, 로컬 기록은 저장소 밖(위 --persist-to 안내와 같음). http로 열라는 문장 없음
        line = next(ln for ln in run.splitlines() if '로드뷰 확인은' in ln)
        self.assertIn('`wrangler pages dev web --port 8788 --local-protocol https --persist-to <저장소 밖 폴더>`', line)
        self.assertIn('`https://localhost:8788/`을 엽니다', line)
        self.assertNotIn('`http://localhost:8788/`을 엽니다', line)
        self.assertIn('`KAKAO_JS_KEY`', run.splitlines()[-1])                # 배포 환경변수 줄에도 카카오 키
    def test_readme_passes_the_public_scan(self):
        self.assertEqual(scan_public(make_tree({'README.md': self.text}), []), [])
class TestCli(unittest.TestCase):
    def test_missing_or_empty_forbidden_list_exits_1_before_copying(self):
        tmp = make_tree({'empty.txt': '# 주석만\n\n'})
        for f in (tmp / 'empty.txt', tmp / 'none.txt'):
            dst = make_tree({})
            r = run_cli('--dst', str(dst), '--forbidden', str(f))
            self.assertEqual(r.returncode, 1, r.stderr); self.assertNotIn('PUBLIC CHECK OK', r.stdout)
            self.assertEqual(list(dst.iterdir()), [])
