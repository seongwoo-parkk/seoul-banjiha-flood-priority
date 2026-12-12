import importlib.util, json, math, re, unittest
from collections import Counter
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'scripts' / 'course' / 'c15_kma_grids.py'
JS, JSON_FILE, CELLS = ROOT / 'functions' / '_lib' / 'grids.js', ROOT / 'web' / 'data' / 'kma_grids.json', ROOT / 'web' / 'data' / 'cells'
ROW = re.compile(r'\{ nx: (\d+), ny: (\d+), part: (\d+) \}')
KM_PER_DEG = 6371.00877 * math.pi / 180                        # 위도 1도의 길이(기상청 지구 반지름)
def load_script():                                             # scripts/course는 패키지가 아니므로 경로로 읽는다
    spec = importlib.util.spec_from_file_location('c15_kma_grids', SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod
def service_points():                                          # 서비스 100m 구역 중심(칸 파일의 ll = [위도, 경도])
    return [tuple(c['ll']) for f in sorted(CELLS.glob('*.json')) for c in json.loads(f.read_text(encoding='utf-8'))['cells']]
class TestLcc(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.K = load_script()
    def test_city_hall(self):                                  # 기상청 격자 변환 예시: 서울시청 = (60, 127)
        self.assertEqual(self.K.latlon_to_grid(37.5663, 126.9779), (60, 127))
    def test_round_trip(self):                                 # 격자 중심 → 위경도 → 같은 격자(서울 둘레 넉넉히)
        for nx in range(50, 71):
            for ny in range(115, 141):
                self.assertEqual(self.K.latlon_to_grid(*self.K.grid_to_latlon(nx, ny)), (nx, ny), (nx, ny))
    def test_center_is_grid_middle(self):                      # 격자 중심에서 동서남북 2 km는 같은 격자, 3.5 km는 이웃 격자(격자 폭 5 km)
        lat, lng = self.K.grid_to_latlon(60, 127)
        dlat, dlng = 1 / KM_PER_DEG, 1 / (KM_PER_DEG * math.cos(math.radians(lat)))
        for sy, sx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            self.assertEqual(self.K.latlon_to_grid(lat + 2 * sy * dlat, lng + 2 * sx * dlng), (60, 127))
            self.assertEqual(self.K.latlon_to_grid(lat + 3.5 * sy * dlat, lng + 3.5 * sx * dlng), (60 + sx, 127 + sy))
class TestServiceGrids(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.K = load_script()
        cls.points = service_points()
        cls.want = sorted({cls.K.latlon_to_grid(lat, lng) for lat, lng in cls.points})
    def test_cells_need_32_grids(self):                        # 서비스 구역 전체를 덮는 기상청 5 km 격자 = 32개
        self.assertGreater(len(self.points), 10000)
        self.assertEqual(len(self.want), 32)
        self.assertEqual(self.K.service_grids(CELLS), self.want)
    def test_parts_two_each_in_order(self):                    # PARTS = 16: (nx, ny) 오름차순으로 2개씩
        self.assertEqual(self.K.PARTS, 16)
        rows = self.K.assign_parts(self.want)
        self.assertEqual([(nx, ny) for nx, ny, _ in rows], self.want)
        self.assertEqual([p for _, _, p in rows], [i // 2 for i in range(32)])
class TestGeneratedFiles(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.K = load_script()
        cls.want = sorted({cls.K.latlon_to_grid(lat, lng) for lat, lng in service_points()})
        cls.js_bytes, cls.json_bytes = JS.read_bytes(), JSON_FILE.read_bytes()
        cls.js, cls.doc = cls.js_bytes.decode('utf-8'), json.loads(cls.json_bytes.decode('utf-8'))
    def test_js_rows(self):                                    # GRIDS = [{ nx, ny, part }] 32개, part 0–15 각 2개, (nx, ny) 오름차순
        self.assertTrue(self.js.startswith('// 생성물'), self.js[:40])
        self.assertIn('export const GRIDS = Object.freeze([', self.js)
        rows = [tuple(map(int, m)) for m in ROW.findall(self.js)]
        self.assertEqual([(nx, ny) for nx, ny, _ in rows], self.want)
        self.assertEqual([p for _, _, p in rows], [i // 2 for i in range(32)])
        self.assertEqual(Counter(p for _, _, p in rows), {p: 2 for p in range(16)})
    def test_json_grids(self):                                 # { contract, note, grids: [{ nx, ny, lat, lng }] }, lat·lng = 격자 중심 소수 5자리
        self.assertEqual(set(self.doc), {'contract', 'note', 'grids'})
        self.assertRegex(self.doc['contract'], r'^1\.\d+$')     # web/data 계약 V1
        self.assertIn('생성물', self.doc['note']); self.assertIn('c15_kma_grids.py', self.doc['note'])
        self.assertEqual([(g['nx'], g['ny']) for g in self.doc['grids']], self.want)
        for g in self.doc['grids']:
            self.assertEqual(set(g), {'nx', 'ny', 'lat', 'lng'})
            lat, lng = self.K.grid_to_latlon(g['nx'], g['ny'])
            self.assertEqual((g['lat'], g['lng']), (round(lat, 5), round(lng, 5)))
    def test_files_are_script_output(self):                    # 손으로 고치지 않았다: 스크립트 출력과 바이트가 같다(UTF-8, BOM 없음, LF)
        rows = self.K.assign_parts(self.want)
        self.assertEqual(self.js_bytes, self.K.render_js(rows).encode('utf-8'))
        self.assertEqual(self.json_bytes, self.K.render_json(self.want).encode('utf-8'))
        for b in (self.js_bytes, self.json_bytes):
            self.assertFalse(b.startswith(b'\xef\xbb\xbf')); self.assertNotIn(b'\r', b)
        self.assertLess(len(self.json_bytes), 4000)            # 브라우저가 가정 모드에서 받는 파일: 작게
if __name__ == '__main__':
    unittest.main()
