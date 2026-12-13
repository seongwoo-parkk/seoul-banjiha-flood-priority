"""구역 조건 몫 why(구역 단위 섀플리 b′, 계약 1.3) 시험. 실자료 시험은 집계만 보고 아무것도 인쇄하지 않는다."""
import json, math, re, unittest
from itertools import combinations
from pathlib import Path
import numpy as np, pandas as pd
from scipy.special import expit
from floodrisk.course import why
from floodrisk.course.models import FEATURES, STATIC
from floodrisk.course.settings import RAIN_FIXED, rep

ROOT = Path(__file__).resolve().parents[2]
CSV = rep('web', 'cell_why.csv')
CELLS = ROOT / 'web' / 'data' / 'cells'
COLS = ['gu_cd', 'cell_id', *(f'why_{j}' for j in range(6))]
TOL = 0.012                                          # 합 반올림(±0.005, 범위 0.01) + idx 유효숫자 4자리(ln 약 0.001)


def v(L, D, S):                                      # 가치 함수 v(S) = ln(mean(expit(L + Σ_{j∈S} D_j)))
    return float(np.log(np.mean(expit(L + D[:, list(S)].sum(1)))))


def brute_shapley(L, D):                             # 정의 그대로(부분집합 나열)
    p, out = D.shape[1], np.zeros(D.shape[1])
    for j in range(p):
        rest = [k for k in range(p) if k != j]
        for r in range(p):
            for S in combinations(rest, r):
                out[j] += math.factorial(r) * math.factorial(p - r - 1) / math.factorial(p) * (v(L, D, S + (j,)) - v(L, D, S))
    return out


class FakeBooster:
    """pred_contrib 꼴만 흉내: 열 = FEATURES 순서 기여 + 마지막 기준값. 강우 기여는 rain60에만 달린다(G1 상호작용 제약)."""
    W = np.array([0.4, -0.3, 0.01, 0.2, 0.5, -0.6])

    def __init__(self, rain_depends_on_static=False):
        self.bad = rain_depends_on_static

    def feature_name(self):
        return list(FEATURES)

    def predict(self, X, pred_contrib=False):
        assert pred_contrib
        X = np.asarray(X, dtype=float)
        rain = 0.02 * (X[:, 0] - 50.0) + (0.1 * X[:, 1] if self.bad else 0.0)
        stat = np.tanh(X[:, 1:] - 1.0) * self.W + 0.05 * (X[:, 1:2] * X[:, 2:3])   # 조건끼리 상호작용 몫 포함
        return np.column_stack([rain, stat, np.full(len(X), -3.0)])


def toy_static(seed=20261212):
    """구 2개: 11380(공개 구역 3개 + 5곳 미만 구역 1개), 11410(공개 구역 2개 + 공개 동 밖 구역 1개)."""
    rng = np.random.default_rng(seed)
    plan = [('11380', '100_100', 6), ('11380', '200_100', 5), ('11380', '300_100', 8), ('11380', '400_100', 4),
            ('11410', '100_200', 7), ('11410', '200_200', 5), ('11410', '300_200', 9)]
    rows = [{'sgg': g, 'cell_id': c, **{f: float(rng.normal(1.0, 1.0)) for f in STATIC}} for g, c, n in plan for _ in range(n)]
    frame = pd.DataFrame([(g, c, n) for g, c, n in plan if n >= 5 and c != '300_200'], columns=['sgg', 'cell_id', 'n_p4'])
    return pd.DataFrame(rows), frame


def expected_why(static, frame):
    """cell_why 기대값: 구 기준 = 그 구 공개 구역 필지 평균, 구역마다 zone_shapley → round_preserving."""
    keep = static.merge(frame[['sgg', 'cell_id']], on=['sgg', 'cell_id'])
    C = FakeBooster().predict(keep.assign(rain60=RAIN_FIXED)[list(FEATURES)].to_numpy(float), pred_contrib=True)
    keep = keep.assign(L=C.sum(1), **{f'phi{j}': C[:, 1 + j] for j in range(6)})
    out = {}
    for g, gd in keep.groupby('sgg'):
        Lbar, base = gd['L'].mean(), gd[[f'phi{j}' for j in range(6)]].mean().to_numpy()
        for c, cd in gd.groupby('cell_id'):
            out[(g, c)] = list(why.round_preserving(why.zone_shapley(Lbar, cd[[f'phi{j}' for j in range(6)]].to_numpy() - base)))
    return out


class TestShapley(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(7)
        self.D, self.L = rng.normal(0, 0.8, (7, 6)), -3.1

    def test_efficiency(self):                       # Σ몫 = v(전체) − v(∅)
        phi = why.zone_shapley(self.L, self.D)
        self.assertEqual(phi.shape, (6,))
        self.assertLess(abs(phi.sum() - (v(self.L, self.D, range(6)) - v(self.L, self.D, ()))), 1e-9)

    def test_matches_definition(self):               # 64조합 정확 계산 = 부분집합 나열 정의
        np.testing.assert_allclose(why.zone_shapley(self.L, self.D), brute_shapley(self.L, self.D), rtol=0, atol=1e-12)

    def test_symmetry_zero(self):                    # 모든 필지에서 0인 조건의 몫은 0
        D = self.D.copy(); D[:, 2] = 0.0
        phi = why.zone_shapley(self.L, D)
        self.assertLess(abs(phi[2]), 1e-15)
        self.assertGreater(np.abs(np.delete(phi, 2)).min(), 0.0)


class TestRoundPreserving(unittest.TestCase):
    def test_sum_and_error(self):                    # 합 = round(100 × Σx)(0.5는 올림), 원소마다 |why − 100x| < 1, 정수
        X = np.random.default_rng(11).normal(0, 0.6, (2000, 6))
        W = why.round_preserving(X)
        self.assertEqual(W.shape, X.shape); self.assertEqual(W.dtype.kind, 'i')
        np.testing.assert_array_equal(W.sum(1), np.floor(100 * X.sum(1) + 0.5).astype(int))
        self.assertLess(np.abs(W - 100 * X).max(), 1.0)
        w1 = why.round_preserving(X[3])
        self.assertEqual(w1.shape, (6,)); np.testing.assert_array_equal(w1, W[3])

    def test_ties_go_to_earlier_order(self):        # 소수 부분이 같으면 WHY_ORDER 앞 순서가 올림을 받는다
        self.assertEqual(list(why.round_preserving([0.125, 0.125, 0, 0, 0, 0])), [13, 12, 0, 0, 0, 0])
        self.assertEqual(list(why.round_preserving([0, 0, 0.125, 0, 0.125, 0])), [0, 0, 13, 0, 12, 0])
        self.assertEqual(list(why.round_preserving([-0.004] * 6)), [0, 0, 0, 0, -1, -1])   # 100x = −0.4, 합 −2.4 → −2

    def test_no_negative_zero(self):
        for x in ([-0.001] * 6, [-0.004, 0.001, 0, 0, 0, 0], [-1e-9] * 6):
            w = why.round_preserving(x)
            self.assertEqual(w.dtype.kind, 'i')
            s = json.dumps([int(v) for v in w])
            self.assertIsNone(re.search(r'-0(?!\d)', s), s)

    def test_rejects_non_finite(self):
        with self.assertRaises(ValueError): why.round_preserving([0, 0, np.nan, 0, 0, 0])


class TestCellWhy(unittest.TestCase):
    def setUp(self):
        self.static, self.frame = toy_static()

    def test_frame_reuse(self):                      # 결과 구역 = frame 구역(5곳 미만·공개 동 밖 구역은 결과에도 구 기준에도 없다)
        out = why.cell_why(self.static, FakeBooster(), self.frame)
        self.assertEqual(list(out.columns), COLS)
        self.assertEqual(list(zip(out['gu_cd'], out['cell_id'])), list(zip(self.frame['sgg'], self.frame['cell_id'])))
        got = {(g, c): [int(x) for x in r] for g, c, r in zip(out['gu_cd'], out['cell_id'], out[COLS[2:]].to_numpy())}
        self.assertEqual(got, expected_why(self.static, self.frame))
        shifted = self.static.copy()                 # frame 밖 필지 값을 크게 바꿔도 결과가 같다(구 기준에 들어가지 않는다)
        outside = ~shifted.set_index(['sgg', 'cell_id']).index.isin(self.frame.set_index(['sgg', 'cell_id']).index)
        shifted.loc[outside, list(STATIC)] += 5.0
        pd.testing.assert_frame_equal(why.cell_why(shifted, FakeBooster(), self.frame), out)

    def test_csv_columns(self):                      # 열 = gu_cd, cell_id, why_0..why_5 정수뿐(L̄_g·v(∅)·필지 수 열 없음)
        out = why.cell_why(self.static, FakeBooster(), self.frame)
        self.assertEqual(list(out.columns), COLS)
        self.assertTrue(all(pd.api.types.is_integer_dtype(out[c]) for c in COLS[2:]))
        self.assertTrue(all(isinstance(x, str) for x in out['gu_cd']) and all(isinstance(x, str) for x in out['cell_id']))
        if CSV.exists():
            real = pd.read_csv(CSV, dtype={'gu_cd': str, 'cell_id': str})
            self.assertEqual(list(real.columns), COLS)
            self.assertTrue(all(pd.api.types.is_integer_dtype(real[c]) for c in COLS[2:]))

    def test_checks(self):
        with self.assertRaises(ValueError):          # 강우 기여가 필지마다 다르면(G1 가법 구조가 아님) 거부
            why.cell_why(self.static, FakeBooster(rain_depends_on_static=True), self.frame)
        with self.assertRaises(ValueError):          # frame 필지 수가 실제 필지 수와 다르면 거부
            why.cell_why(self.static, FakeBooster(), self.frame.assign(n_p4=self.frame['n_p4'] + 1))
        with self.assertRaises(ValueError):          # frame 구역에 필지가 없으면 거부
            why.cell_why(self.static, FakeBooster(), pd.concat([self.frame, pd.DataFrame([('11410', '900_900', 5)],
                                                                                           columns=self.frame.columns)]))

    def test_order_constant(self):
        self.assertEqual(why.WHY_ORDER, STATIC)
        self.assertEqual(why.WHY_COLS, tuple(COLS[2:]))


def _public_cells():
    rows = []
    for f in sorted(CELLS.glob('*.json')):
        d = json.loads(f.read_text(encoding='utf-8'))
        rows += [(str(d['gu_cd']), str(c['id']), float(c['idx'][10])) for c in d['cells']]
    return pd.DataFrame(rows, columns=['gu_cd', 'cell_id', 'idx60'])


@unittest.skipUnless(CSV.exists() and CELLS.exists(), 'needs reports/course/web/cell_why.csv and web/data/cells')
class TestRealData(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        meta = json.loads((ROOT / 'web' / 'data' / 'meta.json').read_text(encoding='utf-8'))
        assert meta['levels'][10] == 60                # idx[10] = 60mm 균일
        cls.real = pd.read_csv(CSV, dtype={'gu_cd': str, 'cell_id': str})
        cls.pub = _public_cells()

    def test_frame_reuse(self):                      # 구역 집합 = 공개 칸 파일 구역 집합(25개 구)
        self.assertEqual(set(zip(self.real['gu_cd'], self.real['cell_id'])), set(zip(self.pub['gu_cd'], self.pub['cell_id'])))
        self.assertEqual(len(self.real), len(self.pub)); self.assertEqual(self.real['gu_cd'].nunique(), 25)

    def test_order_matches_idx(self):                # 구마다 ln(idx60) − Σwhy/100 범위 ≤ 0.012, 쌍별 순서 일치
        d = self.pub.merge(self.real, on=['gu_cd', 'cell_id'], validate='one_to_one')
        d['s'] = d[COLS[2:]].sum(axis=1)
        for g, gd in d.groupby('gu_cd'):
            r = np.log(gd['idx60'].to_numpy()) - gd['s'].to_numpy() / 100
            self.assertLessEqual(float(np.ptp(r)), TOL, g)
            o = np.argsort(gd['idx60'].to_numpy(), kind='stable')
            idx, s = gd['idx60'].to_numpy()[o], gd['s'].to_numpy()[o]
            k = np.searchsorted(idx * math.exp(TOL), idx, side='left')     # b < k ⇔ idx_b × exp(0.012) < idx_a
            pref = np.maximum.accumulate(s)
            bad = [i for i in range(len(idx)) if k[i] > 0 and s[i] < pref[k[i] - 1]]
            self.assertEqual(bad, [], g)


if __name__ == '__main__':
    unittest.main()
