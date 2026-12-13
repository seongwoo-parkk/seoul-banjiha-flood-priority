# tests/course/test_indicators.py
import unittest, numpy as np, pandas as pd
from floodrisk.course.indicators import flq_within, flq_seoul, s_share, vuln_top, CARDS
D = pd.DataFrame({'sgg': ['g', 'g'], 'n': [100, 300], 'mean': [2.0, 1.0]})
class TestIndicators(unittest.TestCase):
    def test_flq_within(self): np.testing.assert_allclose(flq_within(D), [1.6, 0.8])      # 구 평균 1.25
    def test_flq_seoul(self): np.testing.assert_allclose(flq_seoul(D, 0.5), [4.0, 2.0])
    def test_s_share(self): np.testing.assert_allclose(s_share(D), [0.4, 0.6])
    def test_vuln_top(self):
        v = vuln_top(pd.DataFrame({'p65': [.1, .2, .3, .4], 'pbasic': [.04, .03, .02, .01]}))
        self.assertEqual(v.top_p65.tolist(), [False, False, False, True])                 # Q75 0.325
        self.assertEqual(v.top_pbasic.tolist(), [True, False, False, False])              # Q75 0.0325
    def test_cards_complete(self):
        keys = {'id', 'name', 'formula', 'unit', 'time', 'source', 'interpretation'}
        self.assertEqual([c['id'] for c in CARDS], ['flq_gu', 'flq_seoul60', 's_share', 'p4_count', 'p4_density', 'p65', 'pbasic'])
        for c in CARDS: self.assertEqual(set(c), keys); self.assertTrue(all(str(v).strip() for v in c.values()))
    def test_trace_distance_qualifier(self):                    # 계획 문구 규칙(v4 §5): 침수흔적을 적는 칸마다 한정어가 붙는다
        hits = [(c['id'], k) for c in CARDS for k, v in c.items() if '침수흔적' in v]
        self.assertTrue(hits)                                   # 위험 카드가 흔적 거리를 적는다(검사가 공허하지 않게)
        for cid, k in hits:
            with self.subTest(card=cid, field=k): self.assertIn('명단이 아니라 순서에 쓰는 정보', next(c for c in CARDS if c['id'] == cid)[k])
    def test_static_time_is_explicit(self):                     # 정적 특성 시점은 출처별로 적는다("2025 사건 직전 값" 같은 뭉뚱그림 없음)
        for c in CARDS:
            with self.subTest(card=c['id']): self.assertNotIn('사건 직전', c['time'])
        for cid in ('flq_gu', 'flq_seoul60', 's_share'):
            t = next(c for c in CARDS if c['id'] == cid)['time']
            with self.subTest(card=cid):
                for part in ('건축물대장 기준월 2026-10', 'FABDEM V1-2', '2010·2011년'): self.assertIn(part, t)
    def test_scenario_time_uses_screen_scenario_names(self):   # Part 1 잔여 R3: 강우 시점 = 지금 담당자 탭 강우 시나리오 이름
        from floodrisk.config import ROOT
        menu = (ROOT / 'web' / 'js' / 'view_scenario.js').read_text(encoding='utf-8')
        forecast = ('기상청 예보 앞으로 3일(4–7일은 비 올 가능성)', '기상청 예보 앞으로 24시간')   # 12-13 메뉴 이름(기본 = 앞으로 3일)
        for name in ('적용 안 함', *forecast, '예보 가정(시연)', '과거 호우 재현 2022.8.8', '과거 호우 재현 2025.8.13', '가상 강우 집중'):
            self.assertIn(f"'{name}", menu)                      # 아래 글자가 가리키는 메뉴 이름이 화면에 있다(검사가 공허하지 않게)
        want = ('강우: 선택한 시나리오 s(담당자 탭 강우 시나리오: 적용 안 함 = 구 전체 60mm 균일,'
                ' 기상청 예보 앞으로 3일(4–7일은 비 올 가능성)·기상청 예보 앞으로 24시간,'
                ' 예보 가정(시연) 시간당 40·60mm, 과거 호우 재현 2022.8.8·2025.8.13(2022-08-08 00:00–08-09 12:00·2025-08-13 00:00–08-14 12:00),'
                ' 가상 강우 집중). 정적 특성: ')
        for cid in ('flq_gu', 's_share'):
            t = next(c for c in CARDS if c['id'] == cid)['time']
            with self.subTest(card=cid):
                self.assertTrue(t.startswith(want), t)
                for name in forecast: self.assertIn(name, t)    # 예보 메뉴 이름은 줄이지 않고 화면 글자 그대로
                for old in ('실황', '프리셋', '구별 예보', '일주일'): self.assertNotIn(old, t)
    def test_cards_match_web_json(self):                        # 후속 수정 G4-d: 생성원 상수 = web/data/indicators.json 카드 글자
        import json
        from floodrisk.config import ROOT
        web = json.loads((ROOT / 'web' / 'data' / 'indicators.json').read_text(encoding='utf-8'))['cards']
        self.assertEqual(web, CARDS)
        rep = json.loads((ROOT / 'reports' / 'course' / 'e5' / 'indicator_cards.json').read_text(encoding='utf-8'))['cards']
        self.assertEqual(rep, CARDS)                            # 공개 산출물(노트북 02가 같은지 확인한다)도 같은 글자
        for cid in ('flq_gu', 'flq_seoul60', 's_share'):           # 지형 자료 = FABDEM V1-2 출처 표기("확인 필요" 꼴 표현 없음)
            t = next(c for c in CARDS if c['id'] == cid)['time']
            with self.subTest(card=cid):
                self.assertIn('FABDEM V1-2(Hawker 외, 2022)', t)
                self.assertNotIn('확인 필요', t)