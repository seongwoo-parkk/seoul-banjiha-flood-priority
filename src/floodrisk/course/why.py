"""100m 공개 구역의 조건별 몫 why(계약 1.3 cell_info): 구역 값의 구역 단위 섀플리 분해(b′).

정의(2026-12-12 설명 개편, 팀원 A 제안 ② "b′ 정의")
- 필지 SHAP φ_ij = 서비스 모형 G1(LightGBM)의 pred_contrib(로그 오즈 척도). 입력은 정적 조건 6개(WHY_ORDER)와
  rain60 = RAIN_FIXED(60mm 균일)로 e3.shap_values와 같은 값이다. G1은 상호작용 제약 [[rain60], [정적 6개]]라
  60mm 균일에서 강우 기여는 모든 필지에 같은 상수다(cell_shares가 확인한다).
- 구 g의 기준 = 그 구 공개 구역(export.public_cells) 필지의 φ 평균 φ̄_gj. D_ij = φ_ij − φ̄_gj, L̄_g = 같은 필지 로그 오즈 평균.
- 구역 c의 가치 함수 v_c(S) = ln(구역 필지 평균 expit(L̄_g + Σ_{j∈S} D_ij)). 몫 = v_c의 섀플리 값(조건 6개, 64조합 정확 계산).
- 성질: Σ몫 = v_c(전체) − v_c(∅) = ln(구역 p̂ 평균) − ln expit(L̄_g). 둘째 항은 구 안에서 같으므로 구 안 Σ몫 순서 = 구역 값(idx 60mm)
  순서이고, exp(Σ몫) = 구역 값 ÷ "조건 몫이 모두 구 평균인 경우"의 값이다. 조건끼리의 상호작용 몫은 섀플리 규칙으로 나뉘어 담긴다.
- 공개 값 why = round_preserving(몫)(ln × 100 정수, 구역마다 합 보존). L̄_g·v_c(∅)·필지 φ·기준값(expected_value)·P_ref는
  반환·저장·인쇄하지 않는다(공개 파일에는 구 평균 조건 대비 상대값만 간다).
"""
from __future__ import annotations

from math import factorial

import numpy as np
import pandas as pd
from scipy.special import expit

from floodrisk.course.models import FEATURES, STATIC
from floodrisk.course.settings import RAIN_FIXED

WHY_ORDER: tuple[str, ...] = STATIC                         # 화면 순서: 상대 고도, 경사, 사용승인 연도, 지상 층수, 세대 수, 흔적 거리
WHY_COLS: tuple[str, ...] = tuple(f"why_{j}" for j in range(len(WHY_ORDER)))
OUT_COLS: tuple[str, ...] = ("gu_cd", "cell_id", *WHY_COLS)  # reports/course/web/cell_why.csv 열(정수 why만)
RAIN_TOL = 1e-9                                             # 강우 기여의 필지 간 범위 상한(G1 가법 구조 확인)
EFF_TOL = 1e-9                                              # Σ몫 = v(전체) − v(∅) 확인 허용치


def _shapley(L_bar: np.ndarray, D: np.ndarray, inv: np.ndarray, n_zone: int) -> np.ndarray:
    """구역마다 v(S) = ln(구역 필지 평균 expit(L_bar_i + Σ_{j∈S} D_ij))의 섀플리 값 (n_zone, p). 모든 부분집합(2^p)을 정확히 계산한다.

    L_bar: 필지별 기준 로그 오즈(n,), D: 필지 × 조건(n, p), inv: 필지의 구역 번호 0…n_zone−1(n,).
    Σ몫 = v(전체) − v(∅)를 EFF_TOL로 확인하고, 어긋나면 ValueError.
    """
    D = np.asarray(D, dtype=float)
    n, p = D.shape
    cnt = np.bincount(inv, minlength=n_zone)
    if len(L_bar) != n or len(inv) != n or (cnt == 0).any():
        raise ValueError("_shapley: 필지 수가 맞지 않거나 필지가 없는 구역이 있다")
    V = np.empty((1 << p, n_zone))
    for s in range(1 << p):
        bits = np.array([(s >> j) & 1 for j in range(p)], dtype=float)
        V[s] = np.log(np.bincount(inv, weights=expit(L_bar + D @ bits), minlength=n_zone) / cnt)
    w = [factorial(k) * factorial(p - k - 1) / factorial(p) for k in range(p)]
    out = np.zeros((n_zone, p))
    for j in range(p):
        for s in range(1 << p):
            if not (s >> j) & 1:
                out[:, j] += w[bin(s).count("1")] * (V[s | (1 << j)] - V[s])
    if np.abs(out.sum(1) - (V[-1] - V[0])).max() > EFF_TOL:
        raise ValueError("_shapley: Σ몫이 v(전체) − v(∅)와 다르다")
    return out


def zone_shapley(L_bar: float, D: np.ndarray) -> np.ndarray:
    """구역 하나(필지 × 조건 D, 구 기준 로그 오즈 L_bar)의 조건별 몫(길이 p, ln 단위)."""
    D = np.atleast_2d(np.asarray(D, dtype=float))
    return _shapley(np.full(len(D), float(L_bar)), D, np.zeros(len(D), dtype=int), 1)[0]


def round_preserving(x) -> np.ndarray:
    """몫(ln) × 100의 합 보존 정수 반올림. 1차원(조건 p개) 또는 2차원(구역 × p, 행마다)을 받는다.

    행마다 T = round(100 × Σx)(0.5는 올림)를 먼저 정하고, 100x를 모두 내림한 뒤 소수 부분이 큰 순서로 1씩 올려 합을 T로 맞춘다.
    소수 부분이 같으면 앞 열(WHY_ORDER 앞 순서)이 먼저 올림을 받는다. 결과는 정수(int64, -0 없음)이고 원소마다 |why − 100x| < 1.
    유한하지 않은 값은 ValueError.
    """
    a = np.asarray(x, dtype=float)
    if a.ndim not in (1, 2) or not np.isfinite(a).all():
        raise ValueError("round_preserving: 1·2차원 유한 값이어야 한다")
    m = np.atleast_2d(a)
    y = 100.0 * m
    f = np.floor(y)
    r = (np.floor(100.0 * m.sum(axis=1) + 0.5) - f.sum(axis=1)).astype(int)   # 올림을 받을 원소 수
    if (r < 0).any() or (r > m.shape[1]).any():
        raise ValueError("round_preserving: 올림 수가 0…p 밖이다")
    order = np.argsort(-(y - f), axis=1, kind="stable")                       # 소수 부분 큰 순, 동률은 앞 열
    rank = np.empty_like(order)
    np.put_along_axis(rank, order, np.broadcast_to(np.arange(m.shape[1]), m.shape), axis=1)
    out = (f + (rank < r[:, None])).astype(np.int64)
    return out[0] if a.ndim == 1 else out


def cell_shares(static: pd.DataFrame, booster, frame: pd.DataFrame) -> pd.DataFrame:
    """공개 구역마다 반올림 전 조건별 몫(ln) 표 [gu_cd, cell_id, why_0…why_5](실수, (gu_cd, cell_id) 오름차순).

    static: 필지 표(열 sgg, cell_id, WHY_ORDER). booster: G1 LightGBM Booster(feature_name() = FEATURES, predict(…, pred_contrib=True)).
    frame: export.public_cells(static) 결과 [sgg, cell_id, n_p4](n ≥ 5·공개 동 조건이 이미 걸린 공개 구역 틀).
    구 기준(φ̄_g, L̄_g)은 그 구 frame 구역 필지로만 구한다. 구역 필지 수가 frame n_p4와 다르거나, frame 구역에 필지가 없거나,
    강우 기여가 필지마다 다르면(가법 구조가 아님) ValueError. 공개 파일에는 to_why로 반올림한 정수만 쓴다.
    """
    if missing := [c for c in ("sgg", "cell_id", *WHY_ORDER) if c not in static.columns]:
        raise ValueError(f"cell_shares: static 열이 없다 {missing}")
    if list(booster.feature_name()) != list(FEATURES):
        raise ValueError("cell_shares: 모형 특성 순서가 FEATURES와 다르다")
    fr = frame[["sgg", "cell_id", "n_p4"]].astype({"sgg": str, "cell_id": str})
    if fr.empty or fr.duplicated(["sgg", "cell_id"]).any():
        raise ValueError("cell_shares: frame이 비었거나 같은 구역이 두 번 있다")
    want = dict(zip(fr["sgg"] + "|" + fr["cell_id"], fr["n_p4"].astype(int)))
    key = (static["sgg"].astype(str) + "|" + static["cell_id"].astype(str)).to_numpy()
    keep = np.isin(key, list(want))
    sub = static.loc[keep]
    zones, inv = np.unique(key[keep], return_inverse=True)
    cnt = np.bincount(inv, minlength=len(zones))
    if set(zones) != set(want) or any(int(c) != want[z] for z, c in zip(zones, cnt)):
        raise ValueError("cell_shares: frame 구역의 필지 수가 static과 다르다(필지가 없는 구역 포함)")

    X = sub.assign(rain60=RAIN_FIXED)[list(FEATURES)].to_numpy(float)
    C = np.asarray(booster.predict(X, pred_contrib=True), dtype=float)
    if C.shape != (len(X), len(FEATURES) + 1):
        raise ValueError(f"cell_shares: pred_contrib 모양 {C.shape}")
    if float(np.ptp(C[:, 0])) > RAIN_TOL:
        raise ValueError("cell_shares: 60mm 균일 강우 기여가 필지마다 다르다(가법 구조가 아니다)")
    L, phi = C.sum(axis=1), C[:, 1:1 + len(WHY_ORDER)]
    _, ginv = np.unique(sub["sgg"].astype(str).to_numpy(), return_inverse=True)
    ng = np.bincount(ginv)
    L_bar = (np.bincount(ginv, weights=L) / ng)[ginv]
    base = np.column_stack([np.bincount(ginv, weights=phi[:, j]) / ng for j in range(phi.shape[1])])[ginv]
    sh = _shapley(L_bar, phi - base, inv, len(zones))
    gu, cid = zip(*(z.split("|", 1) for z in zones))
    out = pd.DataFrame({"gu_cd": list(gu), "cell_id": list(cid), **{c: sh[:, j] for j, c in enumerate(WHY_COLS)}})
    return out.sort_values(["gu_cd", "cell_id"]).reset_index(drop=True)


def to_why(shares: pd.DataFrame) -> pd.DataFrame:
    """cell_shares 표 → 같은 행의 why 표 [gu_cd, cell_id, why_0…why_5](round_preserving 정수, reports/course/web/cell_why.csv 꼴)."""
    w = round_preserving(shares[list(WHY_COLS)].to_numpy(float))
    return pd.DataFrame({"gu_cd": shares["gu_cd"].to_numpy(), "cell_id": shares["cell_id"].to_numpy(),
                         **{c: w[:, j] for j, c in enumerate(WHY_COLS)}})


def cell_why(static: pd.DataFrame, booster, frame: pd.DataFrame) -> pd.DataFrame:
    """공개 구역마다 why(정수 6개) 표 [gu_cd, cell_id, why_0…why_5] = to_why(cell_shares(static, booster, frame))."""
    return to_why(cell_shares(static, booster, frame))
