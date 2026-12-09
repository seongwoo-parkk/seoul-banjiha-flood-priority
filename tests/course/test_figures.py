# tests/course/test_figures.py
import json, re, tempfile, unittest
from pathlib import Path
from unittest import mock
from floodrisk.course.figures import use_korean_font
class TestFigures(unittest.TestCase):
    def test_korean_font(self): self.assertTrue(use_korean_font().lower().endswith('malgun.ttf'))

# Part 1 잔여 R5(12-07 사용자 결정 "그림 글자 다시 그리기"): 그림 5장 안 글자에 팀 안 코드(G1·ORACLE·P4·FLQ_서울60·100m 칸 …)가 없고,
# 표준 기법 이름(MAUP·LISA·SHAP·Moran's I)은 쉬운 우리말 이름 뒤 괄호 안에만 있다. 화면 시험(tests/web/copy.test.js G5)과 같은 정규식을
# web/js/labels.js INTERNAL_RE 원문에서 읽어 쓴다(둘이 어긋나지 않게). 그림을 실제로 그려(savefig) 그 그림의 글자를 모두 읽는다.
def _internal_re():
    from floodrisk.config import ROOT
    src = (ROOT / 'web' / 'js' / 'labels.js').read_text(encoding='utf-8')
    body = src[src.index('export const INTERNAL_RE'):]
    body = body[body.index('[\n') + 1:body.index("].join('|')")]
    parts = [p.replace('\\\\', '\\') for p in re.findall(r"'((?:[^'\\]|\\.)*)'", body)]
    return re.compile(r'(?<![A-Za-z0-9_])(' + '|'.join(parts) + r')(?![A-Za-z0-9_])')
STD_ABBR = re.compile(r"(?<![A-Za-z0-9_-])(PR-AUC|AUC|F1|SHAP|MAUP|LISA|Moran's I|EPSG)(?![A-Za-z0-9_])")
def _bare_abbr(text):
    def inside(at):
        depth = 0
        for ch in text[:at]:
            depth = depth + 1 if ch == '(' else max(0, depth - 1) if ch == ')' else depth
        return depth > 0
    return [m.group(1) for m in STD_ABBR.finditer(text) if not inside(m.start())]
def _drawn_texts(draw):
    """draw()가 저장한 그림(Figure.savefig)마다 그 그림의 글자 전부(제목·부제·범례·축 이름·눈금)."""
    from matplotlib.figure import Figure
    from matplotlib.text import Text
    figs, orig = [], Figure.savefig
    def spy(self, *a, **k):
        figs.append(self)
        return orig(self, *a, **k)
    with mock.patch.object(Figure, 'savefig', spy):
        draw()
    return [[t.get_text() for t in f.findobj(Text) if t.get_text().strip()] for f in figs]
def _rep_json(*parts):
    from floodrisk.course.settings import rep
    return json.loads(rep(*parts).read_text(encoding='utf-8'))
def _toy_dongs(values, col):
    import geopandas as gpd
    from shapely.geometry import box
    return gpd.GeoDataFrame({'adm_cd2': [f'1111051{i}00' for i in range(len(values))], 'sgg': ['11110', '11110', '11140', '11140'][:len(values)],
                             col: values}, geometry=[box(i, 0, i + 1, 1) for i in range(len(values))], crs='EPSG:5179')
class TestFigureText(unittest.TestCase):
    NAMES = ('flq60_png', 'maup_png', 'resid_png', 'lisa_png', 'main_effects_png')
    @classmethod
    def setUpClass(cls):
        import pandas as pd
        from floodrisk.course import e6, figures
        from floodrisk.course.settings import rep
        cls.tmp = tempfile.TemporaryDirectory()
        d = Path(cls.tmp.name)
        moran = _rep_json('e6', 'moran.json')['resid']
        cls.drawers = {                                         # 공개 산출물 값(maup.csv·shap_curves.json·moran.json) + 작은 가짜 동 경계
            'flq60_png': lambda f: f(_toy_dongs([0.4, 1.0, 2.5, None], 'flq_seoul60'), d / 'a.png'),
            'maup_png': lambda f: f(pd.read_csv(rep('e6', 'maup.csv')), d / 'b.png'),
            'resid_png': lambda f: f(_toy_dongs(['under', 'normal', 'over', None], 'cls'), d / 'c.png', model=e6.service_model(),
                                     moran=moran, context=_toy_dongs([1, 1], 'x')),
            'lisa_png': lambda f: f(_toy_dongs(['HH', 'LL', 'ns', None], 'lisa'), d / 'd.png', moran=moran, context=_toy_dongs([1, 1], 'x')),
            'main_effects_png': lambda f: f(_rep_json('e3', 'shap_curves.json')['curves'], d / 'e.png'),
        }
        cls.texts = {}
        for name in cls.NAMES:
            fn = getattr(figures, name, None)
            if callable(fn):
                drawn = _drawn_texts(lambda: cls.drawers[name](fn))
                cls.texts[name] = drawn[0] if len(drawn) == 1 else None
    @classmethod
    def tearDownClass(cls): cls.tmp.cleanup()
    def test_each_figure_draws_once(self):
        self.assertEqual({n: self.texts.get(n) is not None for n in self.NAMES}, {n: True for n in self.NAMES})
    def test_no_internal_codes_in_figures(self):
        internal = _internal_re()
        for s in ('G1 동', 'ORACLE 상한', '(P4 30필지 미만·없음)', '입지 민감도(FLQ_서울60)', 'rain60', 'L0·I1'): self.assertRegex(s, internal)  # 자체 확인
        for name in self.NAMES:
            with self.subTest(figure=name):
                texts = self.texts.get(name) or []
                self.assertTrue(texts)
                self.assertEqual([t for t in texts if internal.search(t)], [])
                self.assertEqual([t for t in texts if re.search(r'(?<!구·호우 )칸', t)], [])   # 100m 격자 = 100m 구역(화면 C12)
                self.assertEqual([t for t in texts if _bare_abbr(t)], [])
    def test_figure_titles_and_legends_use_screen_names(self):
        T = self.texts
        def has(name, s):
            with self.subTest(figure=name, text=s): self.assertIn(s, T.get(name) or [])
        has('flq60_png', '입지 민감도(서울 60mm 기준): 서울 평균 대비 동 상대 위험')
        has('flq60_png', '표시 안 함\n(반지하 주택 30곳 미만·없음)')
        has('maup_png', '공간 단위 문제(MAUP): 같은 AI 모형 순위의 상위 10% 포착률, 동 대 100m 구역')
        for s in ('AI 모형 동', 'AI 모형 100m 구역', '실제 기록 기준 상한(같은 색 옅은 막대)', '100m 구역', '동'): has('maup_png', s)
        has('resid_png', '2025 잔차 등급: 예보 9개 구 행정동')
        has('lisa_png', '2025 잔차 국지 공간 군집(LISA): 예보 9개 구 행정동')
        for name in ('resid_png', 'lisa_png'):
            with self.subTest(figure=name):
                self.assertTrue(any("전역 공간 자기상관(Moran's I) 0.084(순열 999회 p 0.062" in t for t in T.get(name) or []))
                self.assertIn('표시 안 함\n(반지하 주택 30곳 미만·\n보정 예측 1건 미만·' + ('없음)' if name == 'resid_png' else '\n이웃 없음·없음)'),
                              T.get(name) or [])
        self.assertTrue(any('AI 모형의 동별 예측 합' in t and '표준화한 잔차(r)' in t for t in T.get('resid_png') or []))
        has('main_effects_png', 'AI 모형 점수 기여도(SHAP) 주효과: 특성 값 구간별 평균(선)과 10–90백분위(띠)')
        for s in ('점수 기여도(로그 오즈)', '2010·2011년 침수흔적 거리(m)', '기록 창 안 최대 60분 강우(mm)'): has('main_effects_png', s)
