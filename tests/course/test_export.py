import json, tempfile, unittest, numpy as np, pandas as pd
from pathlib import Path
from floodrisk.course.export import (round_sig, dong_rows, cell_rows, curve_series, check_rank_consistency, e3_doc, e5_doc, e6_doc,
                                     e7_doc)
K = [f'k{i}' for i in range(23)]
def toy_dong(n_p4):
    t = pd.DataFrame({'adm_cd2': list(n_p4), 'n_p4': list(n_p4.values())})
    return t.assign(sgg='11380', gu='은평구', dong='동', area_km2=1.0, lat=37.6, lng=126.9, pre_p2022=1.0, pre_p2025=1.0,
                    rain_p2022=50.0, rain_p2025=60.0, p65=.2, pbasic=.05, top_p65=False, top_pbasic=False, **{k: 1.0 for k in K})
def toy_cells(n, dong):
    t = pd.DataFrame({'cell_id': list(n), 'n': list(n.values()), 'adm_cd2': [dong[c] for c in n]})
    return t.assign(sgg='11380', lat=37.6, lng=126.9, pre_p2022=1.0, pre_p2025=1.0, rain_p2022=50.0, rain_p2025=60.0, **{k: 1.0 for k in K})
class TestExport(unittest.TestCase):
    def test_dong_rows_drop_small(self):
        rows = dong_rows(toy_dong({'1138000001': 29, '1138000002': 30}))
        self.assertEqual([r['adm_cd2'] for r in rows], ['1138000002'])
    def test_cell_rows_keys_and_filters(self):
        cells = cell_rows(toy_cells({'c1': 4, 'c2': 5, 'c3': 9}, {'c1': 'D30', 'c2': 'D30', 'c3': 'D29'}), shown={'D30'})
        self.assertEqual([c['id'] for c in cells['11380']], ['c2'])
        self.assertEqual(set(cells['11380'][0]), {'id', 'dong', 'll', 'idx', 'preset_idx', 'rain', 'n_p4'})
        self.assertIs(type(cells['11380'][0]['n_p4']), int); self.assertEqual(cells['11380'][0]['n_p4'], 5)
    def test_contract_version(self):                         # 계약 1.3: meta(자료 묶음 판)와 꼴이 바뀐 cell_info만 1.3, 나머지 파일은 1.2 꼴 그대로
        from floodrisk.course import export
        self.assertEqual(export.CONTRACT, '1.3')
        for rel in ('meta.json', 'cell_info/11380.json'):
            self.assertEqual(export.contract_for(rel), '1.3', rel)
        for rel in ('cells/11380.json', 'dong.geojson', 'gu.geojson', 'dong_table.json', 'records.json', 'story.json',
                    'indicators.json', 'evidence/e1.json', 'e1.json'):
            self.assertEqual(export.contract_for(rel), '1.2', rel)
        self.assertTrue(export._encode('cells/11380.json', {'contract': 'x', 'gu_cd': '11380'}).startswith(b'{"contract":"1.2",'))
        self.assertTrue(export._encode('cell_info/11380.json', {'gu_cd': '11380'}).startswith(b'{"contract":"1.3",'))
        self.assertTrue(export._encode('meta.json', {}).startswith(b'{"contract":"1.3"'))
    def test_cell_info_docs_why(self):                       # 계약 1.3 why: 구역마다 6개 정수(구역 조건 키 뒤), 구역 집합이 칸 파일과 다르면 ValueError
        from floodrisk.course.export import CELL_INFO_KEYS, cell_info_docs
        cells = {'11380': [{'id': '100_200'}, {'id': '200_200'}]}
        info = pd.DataFrame({'gu_cd': ['11380', '11380'], 'id': ['100_200', '200_200'], 'road': ['통일로85길', ''], 'bjd': ['갈현동', ''],
                             'units': [12, 3], 'elev_m': [-3, 15], 'slope_deg': [3.06, 0.0], 'apr_year': [1990, 1985],
                             'grnd': [3, 2], 'units_mean': [6, 3], 'd1011_m': [120, 0]})
        w = pd.DataFrame({'gu_cd': ['11380', '11380'], 'cell_id': ['200_200', '100_200'],
                          **{f'why_{j}': [j - 2, 10 * j] for j in range(6)}})
        docs = cell_info_docs(info, cells, w)
        c = docs['11380']['cells']['100_200']
        self.assertEqual(tuple(c), (*CELL_INFO_KEYS, 'why'))
        self.assertEqual(c['why'], [0, 10, 20, 30, 40, 50]); self.assertTrue(all(type(v) is int for v in c['why']))
        self.assertEqual(docs['11380']['cells']['200_200']['why'], [-2, -1, 0, 1, 2, 3])
        self.assertNotIn('why', cell_info_docs(info, cells)['11380']['cells']['100_200'])   # why 없이 부르면 1.2 꼴
        for bad in (w.iloc[:1], pd.concat([w, w.iloc[:1].assign(cell_id='300_200')]), pd.concat([w, w.iloc[:1]])):
            with self.assertRaises(ValueError):           # 구역이 빠짐·칸 파일에 없는 구역·같은 구역 두 번
                cell_info_docs(info, cells, bad)
    def test_read_cell_why(self):                            # c17 csv 읽기: 없으면 FileNotFoundError(c11 csv와 같은 방식), 열·정수 검사
        from floodrisk.course.export import read_cell_why
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'cell_why.csv'
            with self.assertRaisesRegex(FileNotFoundError, 'c17_cell_why'):
                read_cell_why(p)
            good = pd.DataFrame({'gu_cd': ['11380'], 'cell_id': ['100_200'], **{f'why_{j}': [j - 3] for j in range(6)}})
            good.to_csv(p, index=False)
            got = read_cell_why(p)
            self.assertEqual(list(got.columns), list(good.columns)); self.assertEqual(got['gu_cd'][0], '11380')
            self.assertEqual([int(v) for v in got.iloc[0, 2:]], [-3, -2, -1, 0, 1, 2])
            for bad in (good.assign(n_p4=5), good.assign(why_2=0.5), good.drop(columns='why_5'), good.assign(why_0=np.nan)):
                bad.to_csv(p, index=False)
                with self.assertRaises(ValueError):
                    read_cell_why(p)
    def test_cell_info_docs(self):                           # 계약 1.2 cell_info/{gu}.json: 칸 파일과 같은 id, 빈 문자열은 null
        from floodrisk.course.export import CELL_INFO_KEYS, cell_info_docs
        cells = {'11380': [{'id': '100_200'}, {'id': '200_200'}], '11410': [{'id': '300_300'}]}
        info = pd.DataFrame({'gu_cd': ['11380', '11380', '11410'], 'id': ['100_200', '200_200', '300_300'],
                             'road': ['통일로85길', '', '세검정로'], 'bjd': ['갈현동', '', '홍제동'], 'units': [12, 3, 40],
                             'elev_m': [-3, 15, 20], 'slope_deg': [3.06, 0.0, 7.25], 'apr_year': [1990, 1985, 2001],
                             'grnd': [3, 2, 5], 'units_mean': [6, 3, 8], 'd1011_m': [120, 0, 1530]})
        docs = cell_info_docs(info, cells)
        self.assertEqual(sorted(docs), ['11380', '11410'])
        self.assertEqual(docs['11380']['gu_cd'], '11380')
        self.assertEqual(list(docs['11380']['cells']), ['100_200', '200_200'])
        c = docs['11380']['cells']['100_200']
        self.assertEqual(tuple(c), CELL_INFO_KEYS)
        self.assertEqual(c, {'road': '통일로85길', 'bjd': '갈현동', 'units': 12, 'elev_m': -3, 'slope_deg': 3.1, 'apr_year': 1990,
                             'grnd': 3, 'units_mean': 6, 'd1011_m': 120})
        self.assertTrue(all(type(c[k]) is int for k in ('units', 'elev_m', 'apr_year', 'grnd', 'units_mean', 'd1011_m')))
        self.assertIsNone(docs['11380']['cells']['200_200']['road']); self.assertIsNone(docs['11380']['cells']['200_200']['bjd'])
        with self.assertRaises(ValueError):                   # 칸 파일에 있는 칸이 표에 없다
            cell_info_docs(info.iloc[:2], cells)
        with self.assertRaises(ValueError):                   # 표에만 있는 칸
            cell_info_docs(info, {'11380': cells['11380']})
    def test_round_sig(self):
        self.assertEqual(round_sig(0.000123456), 0.0001235); self.assertEqual(round_sig(12.3456), 12.35)
    def test_curve_series_points(self):
        s = curve_series({'ranker': 'G1', 'budget': list(np.linspace(0, 1, 21)), 'capture': list(np.linspace(0, 1, 21))})
        self.assertEqual(len(s['points']), 21); self.assertEqual(s['points'][0], [0.0, 0.0]); self.assertEqual(s['points'][-1], [1.0, 1.0])
    def test_rank_consistency(self):
        tab = {'dongs': [{'adm_cd2': a, 'gu_cd': '11380', 'idx': [1.0] * 10 + [v] + [1.0] * 12, 'preset_idx': {'p2022': 1.0, 'p2025': v}}
                         for a, v in (('a', 3.), ('b', 2.), ('c', 1.))]}
        rk = pd.DataFrame({'sgg': '11380', 'unit': 'dong', 'unit_key': ['a', 'b', 'c'], 'input': 'b', 'ranker': 'G1', 'score': [.3, .2, .1]})
        self.assertEqual(check_rank_consistency(tab, rk, 'G1'), [])
        self.assertTrue(check_rank_consistency(tab, rk.assign(score=[.1, .2, .3]), 'G1'))
    def test_no_city_survey_wording_for_2025(self):
        import re, pathlib
        pat = re.compile(r'2025[^.\n]{0,40}시 조사')
        paths = ['src/floodrisk/course/export.py', 'web/index.html', *map(str, pathlib.Path('web/data/evidence').glob('*.json'))]
        for p in paths:
            self.assertEqual(pat.findall(pathlib.Path(p).read_text(encoding='utf-8')), [], p)


class TestE3Doc(unittest.TestCase):
    def setUp(self):                                         # 임시 폴더에 csv 2개와 interaction.json을 만든다
        self._dir = tempfile.TemporaryDirectory()
        self.addCleanup(self._dir.cleanup)
        tmp = Path(self._dir.name)
        groups = ['강우', '상대고도', '경사', '2010–11 흔적 거리', '규모·연식']
        pd.DataFrame({'group': groups, 'mean_abs': [.9, .3, .2, .4, .25]}).to_csv(tmp / 'shap_abs_mean.csv', index=False, encoding='utf-8')
        pd.DataFrame({'group': groups, 'drop_mean': [.05, .01, .008, .02, .012], 'drop_sd': [.002, .001, .001, .001, .001]}).to_csv(
            tmp / 'perm_importance.csv', index=False, encoding='utf-8')
        (tmp / 'interaction.json').write_text(json.dumps({'share': 0.3441, 'n': 3000, 'apr_year_monotone': False}), encoding='utf-8')
        self.tmp = tmp
    def test_e3_doc_public_shape(self):
        tmp = self.tmp
        doc = e3_doc(tmp)
        self.assertEqual([t['id'] for t in doc['tables']], ['shap_abs_mean', 'perm_importance'])
        s = json.dumps(doc, ensure_ascii=False)
        for k in ('expected', 'base_value'): self.assertNotIn(k, s)


class TestE5Doc(unittest.TestCase):
    def test_e5_doc_columns(self):                           # 표 indicator_validity: validity.csv의 label·rho·n_dong만(var 열은 싣지 않는다)
        with tempfile.TemporaryDirectory() as d:
            tmp = Path(d)
            pd.DataFrame({'var': ['dens_km2', 'rec22'], 'label': ['P4 밀도(필지/km²)', '2022 기록률'], 'rho': [0.0937, 0.2681],
                          'n_dong': [384, 384]}).to_csv(tmp / 'validity.csv', index=False, encoding='utf-8')
            doc = e5_doc(tmp)
        self.assertEqual([t['id'] for t in doc['tables']], ['indicator_validity'])
        t = doc['tables'][0]
        self.assertEqual([c['key'] for c in t['columns']], ['label', 'rho', 'n_dong'])
        self.assertEqual(t['rows'], [{'label': 'P4 밀도(필지/km²)', 'rho': 0.0937, 'n_dong': 384},
                                     {'label': '2022 기록률', 'rho': 0.2681, 'n_dong': 384}])
        self.assertEqual(t['note'], '2022 기록률 상관은 학습 사건이라 표본 안 값이다.')
        self.assertEqual((doc['curves'], doc['claims'], doc['figures']), ([], [], []))
    def test_table_flags_integer_columns(self):              # 화면 표(tablehtml.js)가 열 단위로 정수 열과 실수 열(1.0 → 1.000)을 구분한다
        with tempfile.TemporaryDirectory() as d:
            tmp = Path(d)
            pd.DataFrame({'var': ['a', 'b'], 'label': ['가', '나'], 'rho': [1.0, 0.5], 'n_dong': [384, 384]}).to_csv(
                tmp / 'validity.csv', index=False, encoding='utf-8')
            t = e5_doc(tmp)['tables'][0]
        self.assertEqual({c['key']: c.get('int', False) for c in t['columns']}, {'label': False, 'rho': False, 'n_dong': True})
        self.assertEqual(t['rows'][0]['rho'], 1.0)


class TestE7Doc(unittest.TestCase):
    LEVELS = list(range(10, 121, 5))
    @staticmethod
    def f(r):                                                 # 칸과 무관한 강우 반응(지수·선형 곱이라 비율이 r마다 다르다)
        return np.exp(0.03 * (r - 60)) * (1 + r / 200)
    def test_e7_doc_ratio_and_invariance(self):   # idx(r) = c_cell · f(r)이면 ratio = f(r)/f(60), 순위상관 1
        rng = np.random.default_rng(20261128)
        rows = []
        for g in ('11380', '11410', '11500'):
            for j, c in enumerate(rng.uniform(0.2, 3.0, 6)):                  # 공개 칸: P4 5곳 이상, 공개 동
                rows.append({'sgg': g, 'cell_id': f'{j}00_{j}00', 'n': 5 + j, 'adm_cd2': f'{g}01',
                             **{f'k{i}': c * self.f(r) for i, r in enumerate(self.LEVELS)}})
            for j in range(7):                                                # 비공개 칸: 강우에 반대로 움직여 섞이면 결과가 바뀐다
                small = j < 3
                rows.append({'sgg': g, 'cell_id': f'{j}00_9{j}00', 'n': 4 if small else 9, 'adm_cd2': f'{g}01' if small else f'{g}99',
                             **{f'k{i}': (10 + j) * self.f(r) ** -3 for i, r in enumerate(self.LEVELS)}})
        doc = e7_doc(pd.DataFrame(rows), self.LEVELS, {'1138001', '1141001', '1150001'})
        self.assertEqual([t['id'] for t in doc['tables']], ['rain_ratio', 'uniform_invariance'])
        self.assertEqual((doc['curves'], doc['claims'], doc['figures']), ([], [], []))
        ratio, inv = doc['tables']
        self.assertEqual([c['key'] for c in ratio['columns']], ['r', 'median', 'q25', 'q75'])
        self.assertEqual([r['r'] for r in ratio['rows']], list(range(60, 121, 5)))
        for row in ratio['rows']:
            want = round_sig(self.f(row['r']) / self.f(60))
            self.assertEqual((row['median'], row['q25'], row['q75']), (want, want, want), row['r'])
        self.assertEqual(ratio['rows'][0]['median'], 1.0)
        self.assertEqual([c['key'] for c in inv['columns']], ['pair', 'min', 'median'])
        self.assertEqual([r['pair'] for r in inv['rows']], ['40↔80', '60↔100'])
        for row in inv['rows']:
            self.assertEqual((row['min'], row['median']), (1.0, 1.0), row['pair'])
        self.assertIn('3개 구', inv['note']); self.assertIn('18개', ratio['note'])
        s = json.dumps(doc, ensure_ascii=False)
        for k in ('cell_id', '00_', 'p_hat', 'P_ref'): self.assertNotIn(k, s)    # 칸 식별자·절대값은 싣지 않는다
    def test_e7_doc_spearman_drops_when_order_changes(self):
        rows = [{'sgg': '11380', 'cell_id': f'{j}00_0', 'n': 5, 'adm_cd2': 'D',
                 **{f'k{i}': np.exp(0.05 * (r - 60)) if j == 0 else float(j + 1) for i, r in enumerate(self.LEVELS)}}
                for j in range(3)]                             # 칸 0만 강우에 따라 커져 60mm에서 꼴찌, 100mm에서 1위
        inv = e7_doc(pd.DataFrame(rows), self.LEVELS, {'D'})['tables'][1]
        self.assertLess(inv['rows'][1]['min'], 1.0)


class TestE6Doc(unittest.TestCase):
    def setUp(self):                                         # 임시 폴더에 e6 공개 파일 4개를 만든다(잔차 원값 없음)
        self._dir = tempfile.TemporaryDirectory()
        self.addCleanup(self._dir.cleanup)
        tmp = Path(self._dir.name)
        pd.DataFrame({'wave': [2025, 2025, 2022, 2022], 'input': '60mm 균일', 'unit': ['동', '100m 칸'] * 2, 'model': 'G1',
                      'scope': ['예보 9개 구 합계(기록 가중)'] * 2 + ['구 평균'] * 2, 'n_gu': [8, 8, 13, 13],
                      'cap10': [.056, .302, .131, .235], 'oracle_cap10': [.35, .81, .258, .594]}).to_csv(tmp / 'maup.csv', index=False)
        pd.DataFrame({'adm_cd2': ['1138000001', '1138000002'], 'class': ['under', 'normal']}).to_csv(tmp / 'resid_class.csv', index=False)
        pd.DataFrame({'adm_cd2': ['1138000001', '1138000002'], 'lisa': ['HH', 'ns']}).to_csv(tmp / 'lisa_resid.csv', index=False)
        (tmp / 'moran.json').write_text(json.dumps({'resid': {'I': 0.084, 'p': 0.062, 'n': 49, 'islands': 2}}), encoding='utf-8')
        self.tmp = tmp
        self.names = pd.DataFrame({'adm_cd2': ['1138000001', '1138000002'], 'gu': '은평구', 'dong': ['가동', '나동']})
    def test_e6_doc_hides_raw_residuals(self):
        doc = e6_doc(self.tmp, names=self.names)
        for t in doc['tables']: self.assertTrue({'r', 'kE', 'o', 'e'}.isdisjoint({c['key'] for c in t['columns']}))
        self.assertEqual([t['id'] for t in doc['tables']], ['maup', 'resid_class', 'lisa_resid'])
        rc = {r['dong']: r['class'] for r in doc['tables'][1]['rows']}
        self.assertEqual(rc, {'가동': '과소 예측', '나동': '보통'})
        self.assertEqual([r['class'] for r in doc['tables'][2]['rows']], ['높음-높음', '유의하지 않음'])
        self.assertIn('좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)', doc['note'])
        self.assertNotIn('매끄러워', doc['note']); self.assertIn("Moran's I", doc['note'])
        self.assertIn("잔차 전역 Moran's I 0.084(순열 999회 p 0.062)로 잔차의 공간 군집은 뚜렷하지 않다. "
                      "대상은 보정 예측 1건 이상인 동 49개(섬 2개 제외)다.", doc['note'])
        self.assertFalse(any('매끄러워' in f['caption'] for f in doc['figures']))
        self.assertEqual(len(doc['figures']), 3)
    def test_e6_doc_note_follows_p(self):                    # p < 0.05이면 '뚜렷하지 않다'를 쓰지 않는다
        (self.tmp / 'moran.json').write_text(json.dumps({'resid': {'I': 0.3, 'p': 0.001, 'n': 49, 'islands': 2}}), encoding='utf-8')
        note = e6_doc(self.tmp, names=self.names)['note']
        self.assertNotIn('뚜렷하지 않다', note); self.assertIn("Moran's I 0.300(순열 999회 p 0.001)", note)


# 판정 R49: 가린 값의 범위("1–4" ∈ [1, 4], 5 이상 기증 "가림" ≥ 5, 비공개 동 ≥ 0)로 서울 = Σ 구, 구 = Σ 동을 풀어
# 하나로 정해지는 가린 값이 있는지 본다. 서울 합계는 다른 공개 파일에 있으므로 아는 값으로 둔다.
D, H = '1–4', '가림'
class TestBoundsCheck(unittest.TestCase):
    def setUp(self):
        from floodrisk.course import export
        self.ex = export
    def test_rank_ties_after_rounding_allowed(self):    # 반올림 뒤 같은 값끼리 자리가 바뀐 것만 허용한다
        tab = {'dongs': [{'adm_cd2': a, 'gu_cd': '11380', 'idx': [1.0] * 23, 'preset_idx': {'p2022': 1.0, 'p2025': v}}
                         for a, v in (('a', 2.0), ('b', 2.0), ('c', 1.0))]}
        rk = pd.DataFrame({'sgg': '11380', 'unit': 'dong', 'unit_key': ['a', 'b', 'c'], 'input': 'b', 'ranker': 'G1',
                           'score': [.19, .21, .1]})
        self.assertEqual(check_rank_consistency(tab, rk, 'G1'), [])
        self.assertTrue(check_rank_consistency(tab, rk.assign(unit_key=['a', 'b', 'x']), 'G1'))   # 표에 없는 동
    def test_cross_relation_range(self):
        # 구 g0 = 1(동 a1 하나, 둘 다 "1–4"), g0의 기증 구 g1(합계 "가림", 동 d1 = 1 "1–4" + 공개 6·7), g2 공개 30, 서울 45.
        # 서울 − g2 = g0 + g1 = 15이고 g1 ≥ 13 + 1이므로 g0 = 1, g1 = 14, d1 = 1, a1 = 1로 정해진다.
        # Task 12 검사(recoverable_cells)는 이 범위 결합을 보지 못한다.
        from floodrisk.course.disclosure import recoverable_cells
        gu = {'g0': D, 'g1': H, 'g2': 30}
        dong = {'g0': {'a1': D}, 'g1': {'d1': D, 'd2': 6, 'd3': 7}, 'g2': {'e1': 20, 'e2': 10}}
        hidden = {g: frozenset() for g in gu}
        self.assertEqual(recoverable_cells(45, gu, dong, hidden), [])
        got = self.ex.bounds_exposed(45, gu, dong, hidden, {}, floor5={'g1'})
        self.assertEqual(got, [('seoul', 'gu', 'g0'), ('seoul', 'gu', 'g1'), ('g0', 'dong', 'a1'), ('g1', 'dong', 'd1')])
        truth = {'g0': 1, 'g1': 14, 'g2': 30, 'a1': 1, 'd1': 1, 'd2': 6, 'd3': 7, 'e1': 20, 'e2': 10}
        n = self.ex.mask_bounds_safe(45, gu, dong, hidden, {}, truth)
        self.assertEqual(n, 1)                                  # g1 안 다음 기증 동(6)을 가리면 풀린다
        self.assertEqual(dong['g1']['d2'], H)
        self.assertEqual(self.ex.bounds_exposed(45, gu, dong, hidden, {}, floor5={'g1', 'd2'}), [])
    def test_donor_lower_bound_five(self):
        # 두 "가림" 구가 5 이상 기증 값이고 합이 10이면 둘 다 5로 정해진다. 하한 0으로 보면 정해지지 않는다.
        gu = {'gA': H, 'gB': H, 'gC': 20}
        dong = {'gA': {'a1': D, 'a2': D}, 'gB': {'b1': D, 'b2': D}, 'gC': {'c1': 20}}
        hidden = {g: frozenset() for g in gu}
        self.assertEqual(self.ex.bounds_exposed(30, gu, dong, hidden, {}, floor5=set()), [])
        self.assertEqual(self.ex.bounds_exposed(30, gu, dong, hidden, {}, floor5={'gA', 'gB'}),
                         [('seoul', 'gu', 'gA'), ('seoul', 'gu', 'gB')])
        truth = {'gA': 5, 'gB': 5, 'gC': 20, 'a1': 2, 'a2': 3, 'b1': 1, 'b2': 4, 'c1': 20}
        n = self.ex.mask_bounds_safe(30, gu, dong, hidden, {}, truth)
        self.assertEqual(n, 2)                                  # 구 gC를 가리면 그 동이 gC를 정하므로 동 c1도 가린다
        self.assertEqual((gu['gC'], dong['gC']['c1']), (H, H))
        self.assertEqual(self.ex.bounds_exposed(30, gu, dong, hidden, {}, floor5={'gA', 'gB', 'gC', 'c1'}), [])
    def test_small_total_with_four_small_dongs(self):
        # 구 합계 "1–4"(참값 4)에 "1–4" 동이 넷이면 하한 1 × 4 = 상한 4라 합계 4·동마다 1로 정해진다(2023 실자료의 형태).
        # 5 이상 기증 동이 없고 합계도 이미 가려져 Task 12 규칙에는 대상이 없다 → "1–4" 하나를 "가림"으로 넓힌다.
        from floodrisk.course.disclosure import recoverable_cells
        gu = {'g': D, 'z': H}
        dong = {'g': {'a': D, 'b': D, 'c': D, 'd': D, 'e': 0}, 'z': {'z1': 12, 'z2': H}}
        hidden = {g: frozenset() for g in gu}
        self.assertEqual(recoverable_cells(24, gu, dong, hidden), [])
        got = self.ex.bounds_exposed(24, gu, dong, hidden, {}, floor5={'z', 'z2'})
        self.assertIn(('g', 'gu', 'g'), got)
        self.assertTrue({('g', 'dong', k) for k in 'abcd'} <= set(got))
        truth = {'g': 4, 'z': 20, 'a': 1, 'b': 1, 'c': 1, 'd': 1, 'e': 0, 'z1': 12, 'z2': 8}
        before = (dict(gu), {k: dict(v) for k, v in dong.items()})
        self.assertEqual(self.ex.mask_bounds_safe(24, gu, dong, hidden, {}, truth), 1)
        changed = [(g, before[0][g], v) for g, v in gu.items() if v != before[0][g]] + \
                  [(d, before[1][g][d], v) for g, vals in dong.items() for d, v in vals.items() if v != before[1][g][d]]
        self.assertEqual(len(changed), 1); self.assertEqual(changed[0][1:], (D, H))   # "1–4" 하나를 "가림"으로 넓혔다
        self.assertEqual(self.ex.bounds_exposed(24, gu, dong, hidden, {}, floor5={'z', 'z2'}), [])
        self.assertEqual(recoverable_cells(24, gu, dong, hidden), [])
    def test_known_public_sum_relation(self):
        # 판정 R54(a): 2025 known 구는 E1 by_gu 동 기록 수(n_rec) = 공개 동 합으로 공개된다. 비공개 동 여유가 없으므로
        # 가린 공개 동 하나는 n_rec − Σ 공개 값으로 정해진다(합계 관계만 보면 비공개 동이 여유를 준다).
        gu = {'k': 18, 'z': 10}
        dong = {'k': {'k1': D, 'k2': 9, 'k3': 6}, 'z': {'z1': 10}}
        hidden = {'k': frozenset({'h'}), 'z': frozenset()}
        known = {'k': 18}
        self.assertEqual(self.ex.bounds_exposed(28, gu, dong, hidden, known, floor5=set()), [])
        self.assertEqual(self.ex.bounds_exposed(28, gu, dong, hidden, known, floor5=set(), public_sums={'k': 18}),
                         [('k', 'dong', 'k1')])
        truth = {'k': 18, 'z': 10, 'k1': 3, 'k2': 9, 'k3': 6, 'h': 0, 'z1': 10}
        n = self.ex.mask_bounds_safe(28, gu, dong, hidden, known, truth, public_sums={'k': 18})
        self.assertEqual(n, 1)                                  # 5 이상 공개 동 중 가장 작은 것(6)을 가린다
        self.assertEqual(dong['k']['k3'], H)
        self.assertEqual(self.ex.bounds_exposed(28, gu, dong, hidden, known, floor5={'k3'}, public_sums={'k': 18}), [])
        with self.assertRaises(ValueError):                   # 공개 동 합과 맞지 않는 공개 값은 거부한다
            self.ex.bounds_exposed(28, gu, dong, hidden, known, floor5=set(), public_sums={'k': 30})
    def test_budget_problems(self):                          # 쓰기 전에 메모리에서 계약 크기 예산을 본다
        ok = {'meta.json': 9_000, 'cells/11380.json': 299_000, 'evidence/e1.json': 99_000, '../assets/fig/a.png': 1}
        self.assertEqual(self.ex.budget_problems(ok), [])
        self.assertTrue(self.ex.budget_problems({**ok, 'evidence/e1.json': 100_001}))
        self.assertTrue(self.ex.budget_problems({f'cells/{i}.json': 290_000 for i in range(14)}))   # 합계 4 MB 초과
        self.assertTrue(self.ex.budget_problems({**ok, 'dong.geojson': 300_000, 'dong_table.json': 250_000,
                                                 'gu.geojson': 100_000, 'records.json': 60_000}))  # 첫 화면 700 KB 초과
        self.assertEqual(self.ex.budget_for('cell_info/11380.json'), 200_000)
        self.assertEqual(self.ex.budget_problems({**ok, 'cell_info/11380.json': 200_000}), [])
        self.assertTrue(self.ex.budget_problems({**ok, 'cell_info/11380.json': 200_001}))
        self.assertTrue(self.ex.budget_problems({f'cell_info/{i}.json': 190_000 for i in range(14)}))   # 합계 2.5 MB 초과
    def test_single_hidden_dong_and_known_total(self):
        # 비공개 동 하나가 관계의 유일한 미지값이고 1–4로 정해지면 노출이다. 아는 구 합계(known)는 가린 표시와 무관하게 쓴다.
        gu = {'g': 12, 'k': 9}
        dong = {'g': {'c1': 9}, 'k': {'k1': D, 'k2': 5}}
        hidden = {'g': frozenset({'h'}), 'k': frozenset()}
        self.assertEqual(self.ex.bounds_exposed(21, gu, dong, hidden, {'k': 9}, floor5=set()),
                         [('g', 'hidden', 'h'), ('k', 'dong', 'k1')])
        with self.assertRaises(ValueError):                   # 서로 맞지 않는 값은 거부한다
            self.ex.bounds_exposed(50, gu, dong, hidden, {}, floor5=set())


if __name__ == '__main__':
    unittest.main()
