"""강도 안내(예보 Task 6): 강우 구간별 과거 기록 비율(floodrisk.course.rain_rate, scripts/course/c14_rain_rate.py, web/data/rain_rate.json).

구간 경계(아래 경계 포함), 학습 사건 밖 행 거부(2025), 1차·2차 가림, 2022년 몫이 1–4건을 드러내는 칸 거부, 생성 파일 모양을 본다.
가짜 표만 쓴다(패널 자료 없이 돈다). 생성 파일 시험은 저장소의 web/data/rain_rate.json을 읽는다.
"""
import csv, itertools, json, math, unittest
from pathlib import Path
import pandas as pd
from floodrisk.course import rain_rate as rr
from floodrisk.course.disclosure import MASK_SMALL, MASK_SECONDARY
ROOT = Path(__file__).resolve().parents[2]
JSON_FILE = ROOT / 'web' / 'data' / 'rain_rate.json'
EDGES = [(None, 20), (20, 30), (30, 40), (40, 50), (50, 60), (60, 80), (80, None)]
def frame(rows):                                               # rows = [(rain60, y, wave)]
    return pd.DataFrame(rows, columns=['rain60', 'y', 'wave'])
def table(ks, k2022=None, ns=None):                             # bin_table 꼴 가짜 표(구간 7개)
    ns = ns or [1000] * 7
    k2022 = k2022 or [0] * 7
    return pd.DataFrame({'lo': [lo for lo, _ in EDGES], 'hi': [hi for _, hi in EDGES], 'n': ns, 'k': ks, 'k2022': k2022})
class TestBinTable(unittest.TestCase):
    def test_bins_and_lower_bound(self):                       # 아래 경계 포함: 20 → 20–30, 29.99 → 20–30, 30 → 30–40, 80 → 80 이상
        f = frame([(19.99, 0, 2020), (20, 1, 2020), (29.99, 0, 2022), (30, 1, 2022), (39.99, 1, 2023), (40, 0, 2024),
                   (59.99, 1, 2022), (60, 1, 2022), (79.99, 0, 2024), (80, 1, 2022), (124.08, 1, 2022)])
        t = rr.bin_table(f)
        self.assertEqual(list(t.columns), ['lo', 'hi', 'n', 'k', 'k2022'])
        self.assertEqual([(None if pd.isna(lo) else lo, None if pd.isna(hi) else hi) for lo, hi in zip(t['lo'], t['hi'])], EDGES)
        self.assertEqual(t['n'].tolist(), [1, 2, 2, 1, 1, 2, 2])
        self.assertEqual(t['k'].tolist(), [0, 1, 2, 0, 1, 1, 2])
        self.assertEqual(t['k2022'].tolist(), [0, 0, 1, 0, 1, 1, 2])
    def test_empty_bins_stay(self):                            # 행이 없는 구간도 7개 모두 n 0으로 남는다
        t = rr.bin_table(frame([(45.0, 1, 2022)]))
        self.assertEqual(t['n'].tolist(), [0, 0, 0, 1, 0, 0, 0]); self.assertEqual(t['k'].tolist(), [0, 0, 0, 1, 0, 0, 0])
    def test_refuses_2025_and_other_waves(self):               # 2025 라벨은 E1 전용: 행이 하나라도 있으면 ValueError. 학습 사건 밖 연도도 거부
        with self.assertRaisesRegex(ValueError, '2025'): rr.bin_table(frame([(45.0, 0, 2022), (45.0, 1, 2025)]))
        with self.assertRaises(ValueError): rr.bin_table(frame([(45.0, 0, 2021)]))
    def test_refuses_bad_values(self):                         # 강우 결측, 0·1이 아닌 라벨
        with self.assertRaises(ValueError): rr.bin_table(frame([(float('nan'), 0, 2022)]))
        with self.assertRaises(ValueError): rr.bin_table(frame([(45.0, 2, 2022)]))
class TestMask(unittest.TestCase):
    def test_primary(self):                                    # 1차: 1–4 → "1–4", 비율·2022년 몫 null. 0과 5 이상은 그대로, n 0이면 비율 null
        ks = [0, 3, 2, 0, 60, 70, 80]                          # 1–4 두 칸의 합 5는 여러 조합이라 2차 가림이 없다
        m = rr.mask_small(table(ks, k2022=[0, 0, 0, 0, 30, 70, 80], ns=[0, 1000, 1000, 1000, 1000, 1000, 1000]))
        self.assertEqual(list(m.columns), ['lo', 'hi', 'n', 'k', 'rate', 'share2022', 'rate_max'])
        self.assertEqual(m['k'].tolist(), [0, MASK_SMALL, MASK_SMALL, 0, 60, 70, 80])
        self.assertEqual(m['rate_max'].tolist(), [None] * 7)        # 상한은 2차 가림 칸에만
        for i in (1, 2): self.assertIsNone(m['rate'].iloc[i]); self.assertIsNone(m['share2022'].iloc[i])
        self.assertIsNone(m['rate'].iloc[0]); self.assertIsNone(m['share2022'].iloc[0])                                   # n 0
        self.assertEqual(m['rate'].iloc[3], 0.0); self.assertIsNone(m['share2022'].iloc[3])                               # 기록 0
        self.assertEqual(m['rate'].iloc[4], 0.06); self.assertEqual(m['share2022'].iloc[4], 0.5)
        self.assertEqual(m['share2022'].iloc[5], 1.0)
    def test_secondary_masks_next_smallest(self):              # 2차: 가린 칸 하나면 합계 − 공개 합으로 되살아남 → 5 이상 중 가장 작은 칸(50)도 가림
        m = rr.mask_small(table([0, 3, 50, 60, 70, 80, 90], k2022=[0, 0, 10, 30, 70, 80, 90]))
        self.assertEqual(m['k'].tolist(), [0, MASK_SMALL, MASK_SECONDARY, 60, 70, 80, 90])
        self.assertIsNone(m['rate'].iloc[2]); self.assertIsNone(m['share2022'].iloc[2])
        self.assertEqual(m['share2022'].iloc[3], 0.5)
        # 수정 1회차(Ruling 20): 2차 가림 칸의 비율 상한 = (공개 합계 353 − 공개 칸 합 300 − "1–4" 칸 최솟값 1) ÷ n = 52 ÷ 1000
        self.assertEqual(m['rate_max'].tolist(), [None, None, 0.052, None, None, None, None])
    def test_two_small_cells(self):                            # 1–4 두 칸: 합 2(= 1 + 1로 정해짐)면 2차 가림, 합 5(여러 조합)면 그대로
        m = rr.mask_small(table([0, 1, 1, 60, 70, 80, 90], k2022=[0, 0, 0, 60, 70, 80, 90]))
        self.assertEqual(m['k'].tolist(), [0, MASK_SMALL, MASK_SMALL, MASK_SECONDARY, 70, 80, 90])
        self.assertEqual(m['rate_max'].iloc[3], 0.06)            # (302 − 240 − 1 − 1) ÷ 1000: "1–4" 두 칸은 각각 1 이상
        m = rr.mask_small(table([0, 2, 3, 60, 70, 80, 90], k2022=[0, 0, 0, 60, 70, 80, 90]))
        self.assertEqual(m['k'].tolist(), [0, MASK_SMALL, MASK_SMALL, 60, 70, 80, 90])
    def test_rate_max_public_only_and_not_narrowing(self):     # Ruling 20: 상한은 공개 값(합계·공개 칸·"1–4" 최솟값·n)만으로 다시 계산되고,
        cases = [([0, 3, 50, 60, 70, 80, 90], [1000] * 7), ([0, 2, 41, 140, 160, 402, 8349], [0, 62057, 251150, 189906, 174170, 85275, 66010]),
                 ([0, 1, 1, 60, 70, 80, 90], [1000] * 7)]    # 그 값이 "1–4" 칸이 될 수 있는 값(1–4)을 하나도 지우지 않는다. 참값 이상이다
        for ks, ns in cases:
            m = rr.mask_small(table(ks, k2022=[0] * 3 + ks[3:], ns=ns))
            public_total = sum(ks)                             # 사건별 서울 합계(다른 공개 파일)의 합
            public_cells = sum(k for k in m['k'] if not isinstance(k, str))
            small = [i for i, k in enumerate(m['k']) if k == MASK_SMALL]
            for i, k in enumerate(m['k']):
                if k != MASK_SECONDARY: continue
                bound = public_total - public_cells - len(small)
                self.assertEqual(m['rate_max'].iloc[i], math.ceil(round(bound / ns[i] * 1e6, 9)) / 1e6)
                self.assertGreaterEqual(m['rate_max'].iloc[i], ks[i] / ns[i])                       # 상한
                cap = m['rate_max'].iloc[i] * ns[i]
                masked_sum = public_total - public_cells
                for split in itertools.product(range(1, 5), repeat=len(small)):              # "1–4" 칸 값의 모든 조합이 상한과 맞는다
                    self.assertLessEqual(masked_sum - sum(split), cap + 1e-6, (ks, split))
                    self.assertGreaterEqual(masked_sum - sum(split), 5)
    def test_no_mask_needed(self):                             # 1–4가 없으면 그대로
        m = rr.mask_small(table([0, 0, 50, 60, 70, 80, 90], k2022=[0, 0, 50, 60, 70, 80, 90]))
        self.assertEqual(m['k'].tolist(), [0, 0, 50, 60, 70, 80, 90])
    def test_no_donor_refuses(self):                           # 2차로 가릴 5 이상 칸이 없으면(공개 합계는 못 가림) 쓰지 않는다
        with self.assertRaises(ValueError): rr.mask_small(table([0, 3, 0, 0, 0, 0, 0]))
    def test_share_revealing_small_split_refuses(self):        # 공개 칸의 2022년 몫이 2022년·그 밖 기록 수 1–4를 드러내면 쓰지 않는다
        with self.assertRaisesRegex(ValueError, '2022'): rr.mask_small(table([0, 0, 50, 60, 70, 80, 90], k2022=[0, 0, 3, 60, 70, 80, 90]))
        with self.assertRaisesRegex(ValueError, '2022'): rr.mask_small(table([0, 0, 50, 60, 70, 80, 90], k2022=[0, 0, 50, 58, 70, 80, 90]))
class TestDoc(unittest.TestCase):
    def test_doc_shape_and_render(self):                       # { contract, note, years, share2022_all, bins: [{ lo, hi, n, k, rate, share2022 }] }
        f = frame([(45.0, 1, 2022)] * 60 + [(45.0, 0, 2020)] * 940 + [(25.0, 1, 2023)] * 3 + [(25.0, 0, 2024)] * 997
                  + [(35.0, 1, 2020)] * 10 + [(35.0, 0, 2023)] * 990 + [(85.0, 1, 2022)] * 100 + [(85.0, 0, 2024)] * 100)
        doc = rr.rain_rate_doc(f)
        self.assertEqual(list(doc), ['contract', 'note', 'years', 'share2022_all', 'bins'])
        self.assertEqual(doc['years'], [2020, 2022, 2023, 2024])
        self.assertEqual(doc['share2022_all'], round(160 / 173, 3))
        self.assertEqual([(b['lo'], b['hi']) for b in doc['bins']], EDGES)
        self.assertEqual([b['k'] for b in doc['bins']], [0, MASK_SMALL, MASK_SECONDARY, 60, 0, 0, 100])
        self.assertEqual(doc['bins'][3], {'lo': 40, 'hi': 50, 'n': 1000, 'k': 60, 'rate': 0.06, 'share2022': 1.0, 'rate_max': None})
        self.assertEqual(doc['bins'][0], {'lo': None, 'hi': 20, 'n': 0, 'k': 0, 'rate': None, 'share2022': None, 'rate_max': None})
        self.assertEqual(doc['bins'][2]['rate_max'], 0.012)      # 2차 가림 30–40: (173 − 160 − 1) ÷ 1000
        for b in doc['bins']:
            self.assertIsInstance(b['n'], int)
            self.assertTrue(isinstance(b['k'], str) or type(b['k']) is int)
        text = rr.render_json(doc)
        self.assertEqual(json.loads(text), doc)
        self.assertTrue(text.endswith(']}\n')); self.assertNotIn('\r', text)
        self.assertEqual(text.count('\n{"lo"'), 7)               # 한 줄에 구간 하나(바뀐 곳이 diff에 보이게)
    def test_doc_refuses_2025(self):
        with self.assertRaises(ValueError): rr.rain_rate_doc(frame([(45.0, 1, 2022), (45.0, 0, 2025)]))
    def test_public_totals_premise(self):                     # 수정 1회차: 2차 가림·상한의 전제(사건별 합계가 공개 값과 같다)를 확인한다. 다르면 쓰지 않는다
        f = frame([(45.0, 1, 2022)] * 60 + [(45.0, 0, 2020)] * 940 + [(85.0, 1, 2020)] * 7)
        self.assertEqual(rr.rain_rate_doc(f, public_totals={2020: 7, 2022: 60})['share2022_all'], round(60 / 67, 3))
        with self.assertRaises(ValueError): rr.rain_rate_doc(f, public_totals={2020: 7, 2022: 61})
        with self.assertRaises(ValueError): rr.rain_rate_doc(f, public_totals={2022: 60})
class TestGeneratedFile(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = JSON_FILE.read_bytes()
        cls.doc = json.loads(cls.raw.decode('utf-8'))
    def test_shape(self):                                      # 계약 꼴, 학습 사건 4개, 구간 7개(아래 경계 포함 순서)
        d = self.doc
        self.assertEqual(list(d), ['contract', 'note', 'years', 'share2022_all', 'bins'])
        self.assertRegex(d['contract'], r'^1\.\d+$')
        self.assertIn('생성물', d['note']); self.assertIn('c14_rain_rate.py', d['note'])
        self.assertEqual(d['years'], [2020, 2022, 2023, 2024])
        self.assertEqual([(b['lo'], b['hi']) for b in d['bins']], EDGES)
        self.assertTrue(0 < d['share2022_all'] <= 1)
        for b in d['bins']: self.assertEqual(set(b), {'lo', 'hi', 'n', 'k', 'rate', 'share2022', 'rate_max'})
    def test_rate_max_from_public_files(self):                 # Ruling 20: 2차 가림 칸의 상한 = (공개 사건 합계 − 공개 칸 합 − "1–4" 칸 수) ÷ n, 소수 6자리 올림.
        with open(ROOT / 'reports' / 'course' / 'e2' / 'event_out.csv', encoding='utf-8') as fh:   # 사건별 서울 합계는 공개 파일 값(export seoul_public과 같은 출처)
            totals = {}
            for r in csv.DictReader(fh): totals.setdefault(int(r['held_wave']), int(r['pos']))
        public_total = sum(totals[w] for w in self.doc['years'])
        bins = self.doc['bins']
        public_cells = sum(b['k'] for b in bins if not isinstance(b['k'], str))
        small = sum(b['k'] == MASK_SMALL for b in bins)
        masked_sum = public_total - public_cells
        self.assertEqual((public_total, public_cells, masked_sum, small), (9094, 9051, 43, 1))
        sec = [b for b in bins if b['k'] == MASK_SECONDARY]
        self.assertEqual([(b['lo'], b['hi']) for b in sec], [(30, 40)])
        for b in bins:
            if b['k'] != MASK_SECONDARY: self.assertIsNone(b['rate_max'], b)
        b = sec[0]
        self.assertEqual(b['rate_max'], math.ceil(round((masked_sum - small) / b['n'] * 1e6, 9)) / 1e6)
        self.assertEqual(b['rate_max'], 0.000168)                  # (43 − 1) ÷ 251,150 = 0.0001672… → 올림
        cap = b['rate_max'] * b['n']
        for v in range(1, 5):                                      # "1–4" 칸이 1·2·3·4 어느 값이어도 상한과 맞는다(좁히지 않는다)
            self.assertLessEqual(masked_sum - v, cap); self.assertGreaterEqual(masked_sum - v, 5)
        self.assertLess(cap, masked_sum)                           # 합계 이상을 내지 않는다(공개 합 43에서 1–4 최솟값을 뺀 값까지)
    def test_disclosure(self):                                 # 정수 1–4 없음, 가린 칸은 비율·몫 null, "1–4"가 있으면 가린 칸이 둘 이상(합계로 되살리지 못함)
        bins = self.doc['bins']
        for b in bins:
            if isinstance(b['k'], str):
                self.assertIn(b['k'], (MASK_SMALL, MASK_SECONDARY)); self.assertIsNone(b['rate']); self.assertIsNone(b['share2022'])
            else:
                self.assertFalse(1 <= b['k'] <= 4, b)
                if b['n'] > 0: self.assertEqual(b['rate'], round(b['k'] / b['n'], 6))
                else: self.assertIsNone(b['rate'])
        masked = [b for b in bins if isinstance(b['k'], str)]
        if any(b['k'] == MASK_SMALL for b in masked): self.assertGreaterEqual(len(masked), 2)
        self.assertNotRegex(self.raw.decode('utf-8'), r'unit_id|pnu|\d{19}')   # 필지 단위 값 없음(서울 전체 구간 집계만)
    def test_file_is_rendered_output(self):                    # 손으로 고치지 않았다: 렌더 결과와 바이트가 같다(UTF-8, BOM 없음, LF)
        self.assertEqual(self.raw, rr.render_json(self.doc).encode('utf-8'))
        self.assertFalse(self.raw.startswith(b'\xef\xbb\xbf')); self.assertNotIn(b'\r', self.raw)
        self.assertLess(len(self.raw), 4000)
if __name__ == '__main__':
    unittest.main()
