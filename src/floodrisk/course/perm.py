"""구 안 순열 검정(포착 곡선 AUCC, Stouffer 결합)과 판정 문장.

- 관측 통계 T는 metrics.capture_curve·aucc로 구한다(동점 병합, D4).
- 귀무 분포는 구마다 단위 순서를 B회 무작위로 섞어 얻는다. 무작위 키에는 동점이 없으므로
  같은 사다리꼴 면적을 행렬로 한꺼번에 계산한다(_aucc_rows). 두 계산이 같다는 것은 테스트로 확인한다.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from floodrisk.course.metrics import aucc, capture_curve

TOL = 1e-12   # p의 비교 허용치. sd가 이 값 이하인 구는 순서 정보가 없다(모든 순서의 AUCC가 같다)


def _aucc_rows(n: np.ndarray, y: np.ndarray, order: np.ndarray) -> np.ndarray:
    """order의 각 행(단위 순서)대로 점검할 때의 AUCC. 동점이 없는 순서 전용."""
    B = order.shape[0]
    nb, yb = n[order], y[order]
    x = np.c_[np.zeros(B), np.cumsum(nb, 1)] / n.sum(); c = np.c_[np.zeros(B), np.cumsum(yb, 1)] / y.sum()
    return (np.diff(x, axis=1) * (c[:, 1:] + c[:, :-1]) / 2).sum(1)


def perm_test(tables: dict[str, pd.DataFrame], n_perm: int, seed: int) -> tuple[pd.DataFrame, dict]:
    """구 안 순열 검정. 각 표는 한 구의 적격 단위(n, y, s)이고 y.sum() > 0이다.

    구별: T, mu·sd(ddof=1, T_b에서), z = (T − mu)/sd, p = (1 + #{T_b ≥ T − 1e-12}) / (B + 1).
    합침: Z = Σ z_g / √G, 귀무 Z_b = Σ (T_gb − mu_g)/sd_g / √G(같은 회차 b),
          p_perm = (1 + #{Z_b ≥ Z − 1e-12}) / (B + 1).
    sd ≤ TOL인 구는 T = mu이므로 z = 0으로 두고 Z_b에도 0으로 더한다(0으로 나누지 않는다).
    n_perm < 2, 유한하지 않은 n·y·s, 유한하지 않은 T·sd는 ValueError로 거부한다(조용한 p를 내지 않는다).
    """
    if not tables:
        raise ValueError("perm_test: 구가 없다")
    if n_perm < 2:
        raise ValueError(f"perm_test: n_perm은 2 이상이어야 한다(sd, ddof=1). 받은 값 {n_perm}")
    rng = np.random.default_rng(seed)
    B = n_perm
    rows, zb_sum = [], np.zeros(B)
    for gu, t in tables.items():
        n, y, s = (t[k].to_numpy(dtype=float) for k in ("n", "y", "s"))
        if not (np.isfinite(n).all() and np.isfinite(y).all() and np.isfinite(s).all()):
            raise ValueError(f"perm_test: 구 {gu!r}의 n·y·s에 유한하지 않은 값(NaN·inf)이 있다")
        T = aucc(*capture_curve(n, y, s))
        order = np.argsort(rng.random((B, len(n))), axis=1)
        T_b = _aucc_rows(n, y, order)
        mu, sd = float(T_b.mean()), float(T_b.std(ddof=1))
        if not (np.isfinite(T) and np.isfinite(sd)):
            raise ValueError(f"perm_test: 구 {gu!r}의 T 또는 sd가 유한하지 않다(T={T}, sd={sd})")
        if sd <= TOL:
            z = 0.0
        else:
            z = (T - mu) / sd
            zb_sum += (T_b - mu) / sd
        p = (1 + int((T_b >= T - TOL).sum())) / (B + 1)
        rows.append((gu, T, mu, sd, z, p))
    g = pd.DataFrame(rows, columns=["gu", "T", "mu", "sd", "z", "p"])
    G = len(g)
    Z = float(g["z"].sum() / np.sqrt(G))
    Z_b = zb_sum / np.sqrt(G)
    p_perm = (1 + int((Z_b >= Z - TOL).sum())) / (B + 1)
    return g, {"Z": Z, "p_perm": p_perm, "G": G}


def _count(signs: list[int]) -> tuple[int, int]:
    """+1 개수와 −1 개수. 0(동률)은 어느 쪽에도 세지 않는다."""
    if any(v not in (-1, 0, 1) for v in signs):
        raise ValueError("claims: 부호 목록은 +1/0/−1만 받는다")
    return sum(v == 1 for v in signs), sum(v == -1 for v in signs)


def claims(p_combined: float, signs_vs_random: list[int], signs_vs_index: dict[str, list[int]],
           alpha: float = 0.05, need: int = 4) -> dict[str, str]:
    """판정 문장. 부호 목록은 판정 구 순서의 +1/0/−1이다.

    need는 호출하는 쪽이 ceil(0.8 × 판정 구 수)로 정해 넘긴다(쟁점 5. 판정 구가 5개면 4).
    """
    pos, _ = _count(signs_vs_random)
    better = p_combined < alpha and pos > len(signs_vs_random) / 2
    out = {"random": "무작위보다 낫다" if better else "무작위와 구별되지 않음"}
    for k, signs in signs_vs_index.items():
        wins, losses = _count(signs)
        out[k] = "지수보다 낫다" if wins >= need else "지수가 더 낫다" if losses >= need else "구별되지 않음"
    return out
