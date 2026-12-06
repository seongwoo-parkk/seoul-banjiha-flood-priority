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
