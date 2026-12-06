"""E2 교차검증 도구: 구 단위 겹 배정, 겹밖 예측, G1 격자 선택."""
from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupKFold


def make_gu_folds(train: pd.DataFrame, n_splits: int = 5) -> dict[str, int]:
    """GroupKFold(n_splits).split(train, train.y, train.gu)가 내는 순서대로 gu → 겹 번호(0..n_splits−1).

    GroupKFold(shuffle=False)는 구별 행 수와 정렬된 구 이름으로만 배정하므로 행 순서와 무관하다.
    """
    gu = train["gu"].to_numpy(dtype=object)
    folds: dict[str, int] = {}
    for k, (_, te) in enumerate(GroupKFold(n_splits).split(train, train["y"], gu)):
        for g in np.unique(gu[te]):
            folds[str(g)] = k
    return dict(sorted(folds.items()))


def fold_index(train: pd.DataFrame, folds: dict[str, int]) -> np.ndarray:
    """행마다 겹 번호. 겹이 배정되지 않은 구가 있으면 ValueError."""
    f = train["gu"].map(folds)
    if f.isna().any():
        raise ValueError("겹이 배정되지 않은 구가 있다")
    return f.to_numpy(dtype=int)


def oof_predict(
    train: pd.DataFrame,
    folds: dict[str, int],
    fit: Callable[[pd.DataFrame], Any],
    predict: Callable[[Any, pd.DataFrame, int | None], np.ndarray],
    rain_modes: dict[str, float | None],
    iterations: Sequence[int] | None = None,
) -> dict[str, np.ndarray]:
    """겹마다 겹 안 행으로 fit하고 겹밖 행을 predict한다.

    - 키는 iterations가 없으면 mode, 있으면 f"{mode}@{it}"다.
    - 모드 값이 실수면 겹밖 행의 rain60을 그 값으로 바꾸고, None이면 실제 강우를 쓴다.
    """
    fold = fold_index(train, folds)
    its: list[int | None] = [None] if iterations is None else [int(i) for i in iterations]
    keys = {(mode, it): mode if it is None else f"{mode}@{it}" for mode in rain_modes for it in its}
    out = {key: np.full(len(train), np.nan) for key in keys.values()}
    for k in sorted(set(fold.tolist())):
        te = fold == k
        model = fit(train[~te])
        held = train[te]
        for mode, rain in rain_modes.items():
            X = held if rain is None else held.assign(rain60=float(rain))
            for it in its:
                out[keys[(mode, it)]][te] = predict(model, X, it)
    return out


def select_g1(grid: pd.DataFrame, tol: float = 0.0005) -> dict:
    """최고 mean_auc에서 tol 안인 설정 중 나무 수가 적은 것, 다음으로 잎이 적은 것, 다음으로
    min_child_samples가 큰 것을 고른다.
    """
    best = float(grid["mean_auc"].max())
    near = grid[grid["mean_auc"] >= best - tol - 1e-12]
    pick = near.sort_values(
        ["n_estimators", "num_leaves", "min_child_samples"], ascending=[True, True, False], kind="mergesort"
    ).iloc[0]
    return {
        "num_leaves": int(pick["num_leaves"]),
        "min_child_samples": int(pick["min_child_samples"]),
        "n_estimators": int(pick["n_estimators"]),
        "mean_auc": float(pick["mean_auc"]),
        "best_mean_auc": best,
        "tol": float(tol),
        "n_within_tol": int(len(near)),
    }
