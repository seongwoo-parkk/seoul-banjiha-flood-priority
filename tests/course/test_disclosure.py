import unittest, pandas as pd
from unittest import mock
from floodrisk.course import disclosure
from floodrisk.course.disclosure import suppress, mask_records, recoverable_cells
D = '1–4'
COLS = ['sgg', 'adm_cd2', 'n_rec', 'published']
def frame(rows, wave=2025):
    return pd.DataFrame(rows, columns=COLS).assign(wave=wave)
def leaks(r, df, known_gu=None):
    """mask_records 결과의 사건마다 recoverable_cells 인자(구별 공개 동 값·비공개 동·known 구 참합계)를 만들어 결과를 합친다."""
    out = []
    for w in r['waves']:
        k, cw = str(w), df[df['wave'] == w]
        pub, hid = cw[cw['published']], cw[~cw['published']]
        gu = {g: v[k] for g, v in r['gu'].items() if k in v}
        dong = {g: {d: r['dong'][d][k] for d in pub.loc[pub['sgg'] == g, 'adm_cd2']} for g in gu}
        hidden = {g: set(hid.loc[hid['sgg'] == g, 'adm_cd2']) for g in gu}
        tot = cw.groupby('sgg')['n_rec'].sum()
        known = {g: int(tot[g]) for g in (known_gu or {}).get(w, ())}
        out += recoverable_cells(r['seoul'][k], gu, dong, hidden, known)
    return out
class TestSuppress(unittest.TestCase):
    def test_primary_and_single_masked(self):       # 가린 동이 1개면 합계로 복원된다 → 5 이상 중 가장 작은 동을 2차로 가린다
        self.assertEqual(suppress(20, {'a': 12, 'b': 3, 'c': 5}), (20, {'a': 12, 'b': D, 'c': '가림'}))
    def test_two_masked_ambiguous(self):
        self.assertEqual(suppress(10, {'a': 5, 'b': 3, 'c': 2}), (10, {'a': 5, 'b': D, 'c': D}))
    def test_all_ones_revealed(self):               # R == k
        self.assertEqual(suppress(7, {'a': 5, 'b': 1, 'c': 1}), (7, {'a': '가림', 'b': D, 'c': D}))
    def test_all_fours_no_donor_hides_total(self):  # R == 4k, 5 이상 동이 없음 → 합계를 가린다
        self.assertEqual(suppress(8, {'a': 4, 'b': 4, 'c': 0}), ('가림', {'a': D, 'b': D, 'c': 0}))
    def test_small_total(self):
        self.assertEqual(suppress(3, {'a': 3, 'b': 0}), (D, {'a': D, 'b': 0}))
    def test_hidden_dong_counts_as_unknown(self):   # 숨긴(<30) 동은 값 범위가 0 이상이라 R == k일 때만 복원된다
        self.assertEqual(suppress(6, {'a': 5, 'b': 1}, hidden={'h'}), (6, {'a': '가림', 'b': D}))
    def test_zeros_untouched(self):
        self.assertEqual(suppress(0, {'a': 0, 'b': 0, 'c': 0}), (0, {'a': 0, 'b': 0, 'c': 0}))
    def test_known_donor_skipped(self):             # R46: 다른 파일에 공개된 값(known)은 2차 가림 대상으로 고르지 않는다
        self.assertEqual(suppress(20, {'a': 12, 'b': 3, 'c': 5}, known={'c'}), (20, {'a': '가림', 'b': D, 'c': 5}))
        self.assertEqual(suppress(20, {'a': 12, 'b': 3, 'c': 5}, known={'a', 'c'}), ('가림', {'a': 12, 'b': D, 'c': 5}))
class TestMaskRecords(unittest.TestCase):
    def test_hierarchy_seoul_gu_dong(self):
        rows = [('11380', 'd1', 12, True), ('11380', 'd2', 3, True), ('11380', 'd3', 5, True),
                ('11410', 'e1', 20, True), ('11410', 'e2', 0, True), ('11410', 'z1', 0, False)]
        r = mask_records(pd.DataFrame(rows, columns=['sgg', 'adm_cd2', 'n_rec', 'published']).assign(wave=2025))
        self.assertEqual(r['waves'], [2025]); self.assertEqual(r['seoul']['2025'], 40); self.assertEqual(r['gu']['11380']['2025'], 20)
        self.assertEqual((r['dong']['d2']['2025'], r['dong']['d3']['2025']), (D, '가림')); self.assertNotIn('z1', r['dong'])
        self.assertEqual(leaks(r, frame(rows)), [])                                   # R47
    def test_known_gu_skipped_at_seoul(self):       # R46: 구 합계가 다른 파일에 공개된 구는 서울 단계 2차 가림 대상에서 뺀다
        rows = [('11110', 'a1', 3, True), ('11140', 'b1', 5, True), ('11140', 'bh', 0, False),
                ('11170', 'c1', 12, True), ('11170', 'ch', 0, False)]
        df = pd.DataFrame(rows, columns=['sgg', 'adm_cd2', 'n_rec', 'published']).assign(wave=2025)
        self.assertEqual(mask_records(df)['gu'], {'11110': {'2025': D}, '11140': {'2025': '가림'}, '11170': {'2025': 12}})
        self.assertEqual(leaks(mask_records(df), df), [])                             # R47
        r = mask_records(df, known_gu={2025: {'11140'}})
        self.assertEqual((r['seoul']['2025'], r['gu']), (20, {'11110': {'2025': D}, '11140': {'2025': 5}, '11170': {'2025': '가림'}}))
        self.assertEqual(leaks(r, df, {2025: {'11140'}}), [])                         # R47·R50
        r = mask_records(df, known_gu={2025: {'11140', '11170'}})
        self.assertEqual((r['seoul']['2025'], r['gu']['11140']['2025'], r['gu']['11170']['2025']), ('가림', 5, 12))
        self.assertEqual(leaks(r, df, {2025: {'11140', '11170'}}), [])                # R47·R50
class TestFixedPoint(unittest.TestCase):           # R47: 서울 = Σ구, 구 = Σ공개 동 + Σ비공개 동 두 관계를 함께 막는다
    def test_donor_gu_not_recovered_from_its_dongs(self):    # (a) 서울 단계 기증 구 11140(5 = 5 + 0)이 동 합으로 되살아나던 경우
        rows = [('11110', 'a1', 3, True), ('11140', 'b1', 5, True), ('11140', 'b2', 0, True), ('11170', 'c1', 12, True)]
        r = mask_records(frame(rows, 2020))
        self.assertEqual(r, {'waves': [2020], 'seoul': {'2020': 20},
                             'gu': {'11110': {'2020': D}, '11140': {'2020': '가림'}, '11170': {'2020': 12}},
                             'dong': {'a1': {'2020': D}, 'b1': {'2020': '가림'}, 'b2': {'2020': 0}, 'c1': {'2020': 12}}})
        self.assertEqual(leaks(r, frame(rows, 2020)), [])
    def test_masked_gu_total_not_recovered_from_seoul(self): # (b) 구 단계에서 가린 11110(4 + 4 + 0)이 58 − 20 − 30으로 되살아나던 경우. 추가 가림 2번
        rows = [('11110', 'a1', 4, True), ('11110', 'a2', 4, True), ('11110', 'a3', 0, True),
                ('11140', 'b1', 20, True), ('11170', 'c1', 30, True)]
        r = mask_records(frame(rows, 2020))
        self.assertEqual(r, {'waves': [2020], 'seoul': {'2020': 58},
                             'gu': {'11110': {'2020': '가림'}, '11140': {'2020': '가림'}, '11170': {'2020': 30}},
                             'dong': {'a1': {'2020': D}, 'a2': {'2020': D}, 'a3': {'2020': 0}, 'b1': {'2020': '가림'}, 'c1': {'2020': 30}}})
        self.assertEqual(leaks(r, frame(rows, 2020)), [])
    def test_two_extra_masks_skip_known_gu(self):           # 서울 관계에서 1번, 그 기증 구 관계에서 1번 더 가린다. known 구는 기증 구로 고르지 않는다
        rows = [*[('11110', f'a{i}', 1, True) for i in range(1, 6)], ('11140', 'b1', 7, True),
                ('11170', 'c1', 9, True), ('11170', 'ch', 0, False), ('11200', 'd1', 6, True)]
        a = {f'a{i}': {'2025': D} for i in range(1, 6)}
        r = mask_records(frame(rows))
        self.assertEqual(r, {'waves': [2025], 'seoul': {'2025': 27},
                             'gu': {'11110': {'2025': '가림'}, '11140': {'2025': 7}, '11170': {'2025': 9}, '11200': {'2025': '가림'}},
                             'dong': {**a, 'b1': {'2025': 7}, 'c1': {'2025': 9}, 'd1': {'2025': '가림'}}})
        self.assertEqual(leaks(r, frame(rows)), [])
        r = mask_records(frame(rows), known_gu={2025: {'11200'}})
        self.assertEqual(r, {'waves': [2025], 'seoul': {'2025': 27},
                             'gu': {'11110': {'2025': '가림'}, '11140': {'2025': '가림'}, '11170': {'2025': 9}, '11200': {'2025': 6}},
                             'dong': {**a, 'b1': {'2025': '가림'}, 'c1': {'2025': 9}, 'd1': {'2025': 6}}})
        self.assertEqual(leaks(r, frame(rows), {2025: {'11200'}}), [])
    def test_already_safe_is_one_pass_result(self):         # 한 번 적용으로 안전하면 결과가 그대로다(브리프 계층 예)
        rows = [('11380', 'd1', 12, True), ('11380', 'd2', 3, True), ('11380', 'd3', 5, True),
                ('11410', 'e1', 20, True), ('11410', 'e2', 0, True), ('11410', 'z1', 0, False)]
        r = mask_records(frame(rows))
        self.assertEqual(r, {'waves': [2025], 'seoul': {'2025': 40},
                             'gu': {'11380': {'2025': 20}, '11410': {'2025': 20}},
                             'dong': {'d1': {'2025': 12}, 'd2': {'2025': D}, 'd3': {'2025': '가림'}, 'e1': {'2025': 20}, 'e2': {'2025': 0}}})
        self.assertEqual(leaks(r, frame(rows)), [])
    def test_loop_is_bounded(self):
        rows = [('11110', 'a1', 3, True), ('11140', 'b1', 5, True), ('11140', 'b2', 0, True), ('11170', 'c1', 12, True)]
        with mock.patch.object(disclosure, 'MAX_ITER', 0):
            self.assertRaises(ValueError, mask_records, frame(rows))
CASE1 = [('11110', 'a1', 4, True), ('11110', 'a2', 4, True), ('11110', 'a3', 0, True), ('11140', 'b1', 20, True)]
class TestKnownAndHidden(unittest.TestCase):       # R50
    def test_known_gu_total_kept_and_dongs_hidden(self):    # 검토 사례 1: 11110 = 4 + 4 + 0이 다른 곳에 공개됨
        kg = {2025: {'11110'}}
        r = mask_records(frame(CASE1), known_gu=kg)
        self.assertEqual(r, {'waves': [2025], 'seoul': {'2025': 28}, 'gu': {'11110': {'2025': 8}, '11140': {'2025': 20}},
                             'dong': {'a1': {'2025': D}, 'a2': {'2025': D}, 'a3': {'2025': '가림'}, 'b1': {'2025': 20}}})
        self.assertEqual(r['gu']['11110']['2025'], 8)                                  # known 구 합계는 가리지 않는다
        self.assertEqual(leaks(r, frame(CASE1), kg), [])
    def test_known_gu_without_public_dong_widens_one_small(self):  # 검토 사례 2: 11110 = 4 × 5 = 20이 다른 곳에 공개됨
        rows = [*[('11110', f'a{i}', 4, True) for i in range(1, 6)], ('11140', 'b1', 20, True)]
        kg = {2025: {'11110'}}
        r = mask_records(frame(rows), known_gu=kg)
        self.assertEqual(r, {'waves': [2025], 'seoul': {'2025': 40}, 'gu': {'11110': {'2025': 20}, '11140': {'2025': 20}},
                             'dong': {'a1': {'2025': '가림'}, **{f'a{i}': {'2025': D} for i in range(2, 6)}, 'b1': {'2025': 20}}})
        self.assertEqual(r['gu']['11110']['2025'], 20)
        self.assertEqual(leaks(r, frame(rows), kg), [])
    def test_single_hidden_dong(self):              # 비공개 동 하나 = 구 − 공개 동. 1–4면 기증 동을 가리고 0·7이면 그대로
        for h, gu_total, c1 in ((3, 12, '가림'), (0, 9, 9), (7, 16, 9)):
            with self.subTest(h=h):
                rows = [('11110', 'c1', 9, True), ('11110', 'h', h, False), ('11140', 'b1', 20, True)]
                r = mask_records(frame(rows))
                self.assertEqual(r, {'waves': [2025], 'seoul': {'2025': gu_total + 20},
                                     'gu': {'11110': {'2025': gu_total}, '11140': {'2025': 20}},
                                     'dong': {'c1': {'2025': c1}, 'b1': {'2025': 20}}})
                self.assertEqual(leaks(r, frame(rows)), [])
    def test_two_waves_in_reverse_order(self):
        rows25 = [('11110', 'c1', 9, True), ('11110', 'h', 3, False), ('11140', 'b1', 20, True)]
        rows20 = [('11110', 'c1', 0, True), ('11110', 'h', 0, False), ('11140', 'b1', 5, True)]
        df = pd.concat([frame(rows25, 2025), frame(rows20, 2020)], ignore_index=True)
        r = mask_records(df)
        self.assertEqual(r, {'waves': [2020, 2025], 'seoul': {'2020': 5, '2025': 32},
                             'gu': {'11110': {'2020': 0, '2025': 12}, '11140': {'2020': 5, '2025': 20}},
                             'dong': {'c1': {'2020': 0, '2025': '가림'}, 'b1': {'2020': 5, '2025': 20}}})
        self.assertEqual([list(v) for v in (r['seoul'], r['gu']['11110'], r['dong']['c1'])], [['2020', '2025']] * 3)
        self.assertEqual(leaks(r, df), [])
    def test_known_total_fixing_its_only_dong_raises(self):  # 합계 3인 known 구의 구성원이 하나뿐 → 그 값은 다른 곳에 이미 공개됨
        for pub in (True, False):
            with self.subTest(published=pub):
                rows = [('11110', 'a1', 3, pub), ('11140', 'b1', 20, True)]
                self.assertRaises(ValueError, mask_records, frame(rows), known_gu={2025: {'11110'}})
    def test_known_gu_keys_normalised(self):        # 사건 → int, 구 코드 → str. 입력에 없는 사건·구는 거부한다
        r = mask_records(frame(CASE1), known_gu={'2025': {11110}})
        self.assertEqual(r, mask_records(frame(CASE1), known_gu={2025: {'11110'}}))
        self.assertEqual(r['gu']['11110']['2025'], 8)
        self.assertEqual(leaks(r, frame(CASE1), {2025: {'11110'}}), [])
        self.assertRaises(ValueError, mask_records, frame(CASE1), known_gu={2024: {'11110'}})
        self.assertRaises(ValueError, mask_records, frame(CASE1), known_gu={2025: {'11170'}})
class TestRecoverableCells(unittest.TestCase):
    def test_hidden_and_known(self):                # R50
        self.assertEqual(recoverable_cells(32, {'g1': 12, 'g2': 20}, {'g1': {'c1': 9}, 'g2': {'b1': 20}}, {'g1': {'h'}}),
                         [('g1', 'hidden', 'h')])                                      # 비공개 동 = 12 − 9 = 3
        self.assertEqual(recoverable_cells(29, {'g1': 9, 'g2': 20}, {'g1': {'c1': 9}, 'g2': {'b1': 20}}, {'g1': {'h'}}), [])    # 0
        self.assertEqual(recoverable_cells(36, {'g1': 16, 'g2': 20}, {'g1': {'c1': 9}, 'g2': {'b1': 20}}, {'g1': {'h'}}), [])   # 7
        self.assertEqual(recoverable_cells(33, {'g1': 13, 'g2': 20}, {'g1': {'c1': 9}, 'g2': {'b1': 20}}, {'g1': {'h', 'i'}}), [])  # 둘의 합만 4
        args = (23, {'g1': D, 'g2': '가림'}, {'g1': {'a1': D}, 'g2': {'b1': '가림'}}, {})
        self.assertEqual(recoverable_cells(*args), [])
        self.assertEqual(recoverable_cells(*args, {'g1': 3}), [('seoul', 'gu', 'g2'), ('g1', 'dong', 'a1')])  # g1 = 3이 다른 곳에 공개됨
    def test_safe(self):
        self.assertEqual(recoverable_cells(40, {'g1': 20, 'g2': 20}, {'g1': {'d1': 12, 'd2': D, 'd3': '가림'}, 'g2': {'e1': 20, 'e2': 0}},
                                           {'g2': {'z1'}}), [])
        self.assertEqual(recoverable_cells(40, {'g1': 20, 'g2': 20}, {'g1': {'d1': 12, 'd2': '가림'}, 'g2': {'e1': 20}},
                                           {'g1': {'h'}}), [])                       # 비공개 동이 있으면 가린 동 하나도 정해지지 않는다
        self.assertEqual(recoverable_cells(25, {'g1': 10, 'g2': 15}, {'g1': {'d1': 5, 'd2': D, 'd3': D}, 'g2': {'e1': 15}}, {}), [])  # R = 5
    def test_unsafe(self):
        self.assertEqual(recoverable_cells(40, {'g1': 20, 'g2': 20}, {'g1': {'d1': 12, 'd2': D, 'd3': 5}, 'g2': {'e1': 20}}, {}),
                         [('g1', 'dong', 'd2')])                                       # k = 1, u = 0
        self.assertEqual(recoverable_cells(28, {'g1': 13, 'g2': 15}, {'g1': {'d1': 5, 'd2': D, 'd3': D}, 'g2': {'e1': 15}}, {}),
                         [('g1', 'dong', 'd2'), ('g1', 'dong', 'd3')])                 # R = 4k
        self.assertEqual(recoverable_cells(27, {'g1': 7, 'g2': 20}, {'g1': {'d1': 5, 'd2': D, 'd3': D}, 'g2': {'e1': 20}}, {'g1': {'h'}}),
                         [('g1', 'dong', 'd2'), ('g1', 'dong', 'd3')])                 # u ≥ 1, R = k
        self.assertEqual(recoverable_cells(40, {'g1': '가림', 'g2': 20}, {'g1': {'d1': 12, 'd2': 8}, 'g2': {'e1': 20}}, {}),
                         [('seoul', 'gu', 'g1'), ('g1', 'gu', 'g1')])                  # 서울 − 다른 구, 동 합
        self.assertEqual(recoverable_cells('가림', {'g1': 20, 'g2': 20}, {'g1': {'d1': 20}, 'g2': {'e1': 20}}, {}),
                         [('seoul', 'seoul', 'seoul')])                                # 가린 합계 = 공개 구의 합
        self.assertEqual(recoverable_cells(D, {'g1': 3, 'g2': 0}, {'g1': {'d1': 3}, 'g2': {'e1': 0}}, {}),
                         [('seoul', 'seoul', 'seoul')])                                # "1–4" 합계도 같다(구 값 3이 공개된 잘못된 입력)
