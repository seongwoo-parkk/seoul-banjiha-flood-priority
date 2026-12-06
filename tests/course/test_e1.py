import unittest, numpy as np, pandas as pd
from floodrisk.course.e1 import summarize, public_by_gu, curve_records
BG = pd.DataFrame({'gu': ['은평구', '강서구', '종로구'], 'unit': 'dong', 'input': 'a', 'ranker': 'G1',
                   'Y': [60, 30, 4], 'aucc': [.7, .6, .5], 'cap10': [.3, .2, .1]})
class TestE1(unittest.TestCase):
    def test_summary_scopes(self):
        s = summarize(BG).set_index('scope')
        self.assertAlmostEqual(s.loc['pooled9', 'aucc'], (60*.7 + 30*.6 + 4*.5) / 94)
        self.assertAlmostEqual(s.loc['mean9', 'aucc'], .6)
        self.assertAlmostEqual(s.loc['eunpyeong', 'aucc'], .7)
        self.assertAlmostEqual(s.loc['excl_eunpyeong_pooled', 'aucc'], (30*.6 + 4*.5) / 34)
    def test_public_by_gu_drops_small_gu(self):
        self.assertEqual(set(public_by_gu(BG).gu), {'은평구', '강서구'})   # 종로 4건 < 20
    def test_curves_grid_and_no_oracle(self):
        recs = curve_records({('pooled9', 'dong', 'a', 'G1'): (np.array([0, .5, 1]), np.array([0, .7, 1])),
                              ('pooled9', 'dong', 'a', 'ORACLE'): (np.array([0, 1]), np.array([0, 1]))})
        self.assertEqual([r['ranker'] for r in recs], ['G1'])
        self.assertEqual(len(recs[0]['budget']), 21); self.assertEqual(len(recs[0]['capture']), 21)


# 아래는 구현 세부(단위 하한, 기록 0건 구, (sgg, cell_id) 칸, 판정 구 수와 need, E4 2025 행) 확인
from floodrisk.course import e1, metrics


def toy_frame():
    """은평: 동 A 30필지(기록 6, 칸 c1), B 30필지(기록 2, 칸 c2), C 29필지(기록 5, 칸 c3. 30 미만이라 동에서 빠진다).
    강서: 동 D 30필지(기록 0, 칸 c1 — 은평 c1과 cell_id가 같지만 sgg가 다르다)."""
    def dong(gu, sgg, adm, n, k, cell):
        return pd.DataFrame({'gu': gu, 'sgg': sgg, 'adm_cd2': adm, 'cell_id': cell, 'y': [1] * k + [0] * (n - k)})
    return pd.concat([dong('은평구', '11380', 'A', 30, 6, 'c1'), dong('은평구', '11380', 'B', 30, 2, 'c2'),
                      dong('은평구', '11380', 'C', 29, 5, 'c3'), dong('강서구', '11500', 'D', 30, 0, 'c1')],
                     ignore_index=True)


class TestE1Evaluate(unittest.TestCase):
    def setUp(self):
        self.f = toy_frame()
        rank = {'A': 3., 'B': 2., 'C': 1., 'D': 1.}
        self.s = {'G1': self.f.adm_cd2.map(rank).to_numpy(float), 'ORACLE': self.f.y.to_numpy(float)}
    def test_dong_min_n_and_zero_record_gu(self):
        bg = e1.evaluate(self.f, self.s, 'dong', inp='a', n_perm=50)
        self.assertEqual(list(bg.columns), ['gu', 'unit', 'input', 'ranker', 'Y', 'n_units', 'aucc', 'cap05', 'cap10',
                                            'cap20', 'z'])
        g = bg[(bg.gu == '은평구') & (bg.ranker == 'G1')].iloc[0]
        self.assertEqual((g.Y, g.n_units, g.input, g.unit), (8, 2, 'a', 'dong'))      # C(29필지)는 빠진다
        self.assertAlmostEqual(g.aucc, 0.625)                                          # x [0, .5, 1], c [0, .75, 1]
        self.assertAlmostEqual(g.cap05, 0.075); self.assertAlmostEqual(g.cap10, 0.15); self.assertAlmostEqual(g.cap20, 0.3)
        self.assertTrue(np.isfinite(g.z))
        k = bg[bg.gu == '강서구']
        self.assertTrue((k.Y == 0).all()); self.assertTrue(k[['aucc', 'cap05', 'cap10', 'cap20', 'z']].isna().all().all())
        self.assertTrue(np.isnan(bg[(bg.gu == '은평구') & (bg.ranker == 'ORACLE')].z.iloc[0]))   # ORACLE은 검정하지 않는다
    def test_cell_unit_is_sgg_cell(self):
        bg = e1.evaluate(self.f, self.s, 'cell', inp='b', n_perm=50).set_index(['gu', 'ranker'])
        self.assertEqual((bg.loc[('은평구', 'G1'), 'n_units'], bg.loc[('은평구', 'G1'), 'Y']), (3, 13))
        self.assertEqual((bg.loc[('강서구', 'G1'), 'n_units'], bg.loc[('강서구', 'G1'), 'Y']), (1, 0))
        dens = e1._dens(self.f, 'cell')                                                # 칸 DENS = (sgg, cell_id)의 P4 수
        self.assertEqual(set(dens[self.f.cell_id.eq('c1').to_numpy()]), {30.0})


def aucc_of(t):
    return metrics.aucc(*metrics.capture_curve(t.n, t.y, t.s))


class TestE1Decide(unittest.TestCase):
    def test_need_signs_and_claims(self):
        gus = ['은평구', '강서구', '서대문구', '도봉구', '강북구', '마포구']
        tab = {g: pd.DataFrame({'n': [30, 30, 30], 'y': [15, 5, 0] if g != '마포구' else [6, 4, 0], 's': [3., 2., 1.]})
               for g in gus}                                                           # 마포 10건 < 20: 판정 구가 아니다
        rows = []
        for i, g in enumerate(gus):
            a = aucc_of(tab[g]); Y = int(tab[g].y.sum())
            i1 = a + 0.1 if i < 4 else a - 0.1                                         # I1이 판정 구 4곳에서 더 높다
            rows += [{'gu': g, 'unit': 'dong', 'input': 'a', 'ranker': r, 'Y': Y, 'aucc': v}
                     for r, v in (('G1', a), ('L0', a - 0.1), ('I1', i1))]
        d = e1.decide(pd.DataFrame(rows), {('dong', 'a'): tab}, service='G1')['dong']['a']
        self.assertEqual(set(d['gu_used']), set(gus[:5])); self.assertIsNone(d['gu_used_note'])
        self.assertEqual((d['n_gu_used'], d['need'], d['G']), (5, 4, 6))
        self.assertEqual(d['signs_vs_index']['L0'], [1] * 5)                          # 부호 목록은 gu_used 순서
        self.assertEqual(dict(zip(d['gu_used'], d['signs_vs_index']['I1'])), {g: -1 if i < 4 else 1 for i, g in enumerate(gus[:5])})
        self.assertEqual((d['claims']['L0'], d['claims']['I1']), ('지수보다 낫다', '지수가 더 낫다'))
        # 6개 구 모두 서비스 순서가 최선 순서: 귀무에서 모든 구가 동시에 최선일 확률 (1/6)^6 → 순열 1만 회에 초과 0회
        self.assertEqual(d['p_perm'], 1 / 10001); self.assertEqual(d['claims']['random'], '무작위보다 낫다')
    def test_need_is_ceil_of_80_percent(self):
        self.assertEqual([e1.need_for(n) for n in (1, 3, 4, 5, 10, 15)], [1, 3, 4, 4, 8, 12])


class TestE4Rows(unittest.TestCase):
    def test_e4_rows_hand(self):
        f = pd.DataFrame({'y': [1, 0, 1, 0, 0, 0], 'y22': [1, 1, 0, 0, 0, 0],
                          'rain_panel_2025': [50., 30., 50., 50., 50., 10.]})
        t = e1.e4_rows_2025(f)
        self.assertEqual(list(t.columns), ['wave', 'thr', 'zone', 'pos', 'group', 'k', 'n', 'rate', 'lo', 'hi'])
        r40 = t[t.thr == 40].set_index('group')
        self.assertEqual((r40.zone.iloc[0], r40.pos.iloc[0]), (4, 2))
        self.assertEqual((r40.loc['y22=1', 'k'], r40.loc['y22=1', 'n']), (1, 1))
        self.assertEqual((r40.loc['y22=0', 'k'], r40.loc['y22=0', 'n']), (1, 3))
        self.assertAlmostEqual(r40.loc['y22=1', 'lo'], 0.025); self.assertEqual(r40.loc['y22=1', 'hi'], 1.0)   # k = n = 1: beta(1, 1)의 2.5%
        r60 = t[t.thr == 60]
        self.assertTrue((r60.n == 0).all()); self.assertTrue(r60[['rate', 'lo', 'hi']].isna().all().all())
        self.assertEqual(set(t.wave), {2025})


def toy_public():
    """S1 공개 입력 합성본: 은평 60건·강서 30건·종로 4건(< 20), 두 단위·두 입력·모든 순위(+ORACLE)."""
    gus = {'은평구': 60, '강서구': 30, '종로구': 4}
    rows = [{'gu': g, 'unit': u, 'input': i, 'ranker': r, 'Y': Y, 'n_units': 10, 'aucc': .6, 'cap05': .1, 'cap10': .2,
             'cap20': .3, 'z': (np.nan if r == 'ORACLE' else 1.0)}
            for g, Y in gus.items() for u in ('dong', 'cell') for i in ('a', 'b')
            for r in (*e1.RANKERS_BY_INPUT[i], 'ORACLE')]
    by_gu = pd.DataFrame(rows, columns=e1.BY_GU_COLS)
    parcel = pd.DataFrame([{c: (r if c == 'ranker' else .5) for c in e1.PARCEL_COLS} for r in e1.RANKERS_BY_INPUT['b']])
    curve = (np.array([0., .5, 1.]), np.array([0., .7, 1.]))
    curves = {(sc, u, i, r): curve for sc in ('pooled9', *gus) for u in ('dong', 'cell') for i in ('a', 'b')
              for r in (*e1.RANKERS_BY_INPUT[i], 'ORACLE')}
    d = {'service_model': 'G1', 'Z': 2.0, 'p_perm': .01, 'G': 3, 'gu_used': ['은평구', '강서구'], 'n_gu_used': 2,
         'need': e1.need_for(2), 'gu_used_note': None, 'per_gu': [{'gu': g, 'z': 1.0} for g in gus],
         'signs_vs_random': [1, 1], 'signs_vs_index': {'L0': [1, 1], 'I1': [1, -1]},
         'claims': {'random': '무작위보다 낫다', 'L0': '지수보다 낫다', 'I1': '구별되지 않음'}}
    decisions = {u: {i: d for i in ('a', 'b')} for u in ('dong', 'cell')}
    return by_gu, summarize(by_gu), parcel, curves, decisions


class TestPublicS1(unittest.TestCase):
    def test_export_passes_exact_check_and_check_catches_leaks(self):
        import json, tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            e1.export_public(*toy_public(), out=out)
            self.assertEqual(e1.public_problems(out), [])
            self.assertEqual(set(pd.read_csv(out / 'by_gu.csv').gu), {'은평구', '강서구'})          # 종로(4건) 없음
            recs = json.loads((out / 'curves.json').read_text(encoding='utf-8'))
            self.assertEqual({r['scope'] for r in recs}, {'pooled9', '은평구', '강서구'})
            self.assertNotIn('ORACLE', {r['ranker'] for r in recs})
            tj = json.loads((out / 'tests.json').read_text(encoding='utf-8'))
            self.assertEqual(set(tj['results']['dong']['a']['z_by_gu']), {'은평구', '강서구'})
            # 새는 경우를 잡는다: ORACLE 곡선, 기록 20건 미만 구, 남는 열
            bad = recs + [{**recs[0], 'ranker': 'ORACLE'}]
            (out / 'curves.json').write_text(json.dumps(bad, ensure_ascii=False), encoding='utf-8')
            self.assertTrue(any('curves.json' in p for p in e1.public_problems(out)))
            (out / 'curves.json').write_text(json.dumps(recs, ensure_ascii=False), encoding='utf-8')
            bg = pd.read_csv(out / 'by_gu.csv')
            pd.concat([bg, bg.head(1).assign(gu='종로구', Y=4)]).to_csv(out / 'by_gu.csv', index=False)
            self.assertTrue(any('20건 미만' in p for p in e1.public_problems(out)))
            bg.assign(extra=1).to_csv(out / 'by_gu.csv', index=False)
            self.assertTrue(any('by_gu.csv 열' in p for p in e1.public_problems(out)))
    def test_public_drops_oe_and_per_gu_oracle(self):
        # 판정 R53: oe(Σy/Σp̂)는 공개하지 않는다(813 ÷ oe로 Σp̂·P_ref가 되살아난다). 비공개 사본에는 둔다.
        # 판정 R54(b): ORACLE은 pooled9·mean9 요약에만(은평 단독·은평 제외 scope에서는 구별 ORACLE 값이 나온다).
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            pub = toy_public()
            self.assertIn('oe', pub[2].columns)
            e1.export_public(*pub, out=out)
            self.assertEqual(e1.public_problems(out), [])
            pc = pd.read_csv(out / 'parcel_2025.csv')
            self.assertNotIn('oe', pc.columns)
            sm = pd.read_csv(out / 'summary.csv')
            self.assertEqual(set(sm.loc[sm.ranker == 'ORACLE', 'scope']), {'pooled9', 'mean9'})
            self.assertEqual(set(sm.scope), set(e1.SCOPES))                     # 다른 순위는 다섯 scope 그대로
            pc.assign(oe=1.4).to_csv(out / 'parcel_2025.csv', index=False)      # 새는 경우를 잡는다
            self.assertTrue(any('parcel_2025.csv' in p for p in e1.public_problems(out)))
            pc.to_csv(out / 'parcel_2025.csv', index=False)
            leak = sm[(sm.ranker == 'ORACLE') & (sm.scope == 'pooled9')].assign(scope='eunpyeong')
            pd.concat([sm, leak]).to_csv(out / 'summary.csv', index=False)
            self.assertTrue(any('summary.csv' in p for p in e1.public_problems(out)))
