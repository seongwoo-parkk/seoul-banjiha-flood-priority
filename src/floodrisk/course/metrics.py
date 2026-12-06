"""평가 지표 핵심: 층 안 AUC, 짝 비교, 단위 집계, 동점 병합 포착 곡선(D4)."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score


def strata_auc(y: np.ndarray, score: np.ndarray, strata: np.ndarray, min_pos: int) -> pd.DataFrame:
    """층마다 AUC. 양성이 min_pos 미만이거나 음성이 0인 층은 뺀다. 동점 쌍은 0.5로 센다."""
    y, score, strata = np.asarray(y), np.asarray(score), np.asarray(strata)
    rows = []
    for k in np.unique(strata):
        m = strata == k
        n, pos = int(m.sum()), int(y[m].sum())
        if pos < min_pos or n - pos == 0:
            continue
        rows.append((k, n, pos, float(roc_auc_score(y[m], score[m]))))
    return pd.DataFrame(rows, columns=["stratum", "n", "pos", "auc"])


def paired_compare(a: np.ndarray, b: np.ndarray) -> dict:
    """같은 겹·층의 두 지표 a, b를 짝지어 비교한다. wins·losses는 엄격 부등호로 센다."""
    a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    d = a - b
    n = len(d)
    return {
        "diff_mean": float(d.mean()),
        "paired_se": float(d.std(ddof=1) / np.sqrt(n)),
        "wins": int((a > b).sum()),
        "losses": int((a < b).sum()),
        "n": n,
    }


def prefer_complex(cmp: dict, se_mult: float, min_wins: int) -> bool:
    """복잡한 쪽(a)을 고르는 조건: 평균 차이가 se_mult·짝 SE를 넘고 이긴 수가 min_wins 이상."""
    return bool(cmp["diff_mean"] > se_mult * cmp["paired_se"] and cmp["wins"] >= min_wins)


def unit_table(df: pd.DataFrame, unit: str | list[str], score: str, min_n: int) -> pd.DataFrame:
    """단위별 n(행 수), y(기록 합), s(점수 평균). n >= min_n인 단위만 남긴다."""
    t = df.groupby(unit, as_index=False).agg(n=(score, "size"), y=("y", "sum"), s=(score, "mean"))
    return t[t["n"] >= min_n].reset_index(drop=True)


def capture_curve(n, y, s) -> tuple[np.ndarray, np.ndarray]:
    """점수 내림차순 포착 곡선 (x = 누적 점검 비율, c = 누적 기록 비율).

    점수가 같은 단위는 한 블록으로 합친다(D4). 블록 안은 직선으로 이어지므로 비례 배분이 된다.
    """
    n, y, s = np.asarray(n, dtype=float), np.asarray(y, dtype=float), np.asarray(s, dtype=float)
    if y.sum() == 0:
        raise ValueError("capture_curve: 기록이 0건이라 포착 비율을 정의할 수 없다")
    order = np.argsort(-s, kind="mergesort"); s_, n_, y_ = s[order], n[order], y[order]
    start = np.r_[True, ~np.isclose(s_[1:], s_[:-1], rtol=1e-12, atol=0.0)]   # 동점 블록 시작
    bid = np.cumsum(start) - 1
    nb, yb = np.bincount(bid, weights=n_), np.bincount(bid, weights=y_)
    x = np.r_[0.0, np.cumsum(nb)] / nb.sum(); c = np.r_[0.0, np.cumsum(yb)] / yb.sum()
    return x, c


def capture_at(x: np.ndarray, c: np.ndarray, budget: float) -> float:
    """점검 비율 budget에서의 포착 비율(선형 보간)."""
    return float(np.interp(budget, x, c))


def aucc(x: np.ndarray, c: np.ndarray) -> float:
    """포착 곡선 아래 면적(사다리꼴)."""
    return float(np.trapezoid(c, x))


def resample_curve(x: np.ndarray, c: np.ndarray, step: float = 0.05) -> np.ndarray:
    """budget 0, step, …, 1에서의 포착값(기본 21개)."""
    k = int(round(1 / step))
    return np.interp(np.linspace(0.0, 1.0, k + 1), x, c)


def pooled(values: np.ndarray, weights: np.ndarray) -> float:
    """가중 평균."""
    return float(np.average(np.asarray(values, dtype=float), weights=np.asarray(weights, dtype=float)))
