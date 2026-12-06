"""E3 해석: G1 SHAP 주효과, 층 안 순열 중요도, 정적 조건 사이 상호작용 몫.

- SHAP은 shap.TreeExplainer(model.booster)의 로그 오즈 척도다. 기준값(expected_value)은 공개 산출물에 쓰지 않는다.
- G1은 interaction_constraints = [[rain60], [정적 6개]]다. 강우 곡선만 정확한 주효과이고, 정적 조건끼리는
  상호작용이 허용되어 정적 조건의 SHAP에는 상호작용 몫이 섞인다(interaction_share).
- 순열 중요도는 겹밖 행·실제 강우·층(strat = gu_wave) 안 AUC 평균(E2 C1 지표의 층 구성)의 감소량이다.
- shap은 무거운 의존성이라 쓰는 함수 안에서 불러온다(export가 PERM_REPEATS만 읽는다).
"""
from __future__ import annotations

import warnings

import numpy as np
import pandas as pd

from floodrisk.course import cv, e2
from floodrisk.course.models import AdditiveGBM
from floodrisk.course.settings import SEED, SHAP_NEG_N

GROUPS: dict[str, list[str]] = {
    '강우': ['rain60'], '상대고도': ['rel_elev'], '경사': ['slope_c'], '2010–11 흔적 거리': ['ld1011'],
    '규모·연식': ['apr_year', 'grnd', 'lunits'],
}
PERM_REPEATS: int = 5


def shap_sample(train: pd.DataFrame, n_neg: int = SHAP_NEG_N, seed: int = SEED) -> pd.DataFrame:
    """양성(y = 1) 전부와 음성 n_neg행(무작위, 비복원). 행 순서는 train 순서를 따른다."""
    y = train['y'].to_numpy()
    pos, neg = np.flatnonzero(y == 1), np.flatnonzero(y == 0)
    if n_neg > len(neg):
        raise ValueError(f'음성 {len(neg)}행 < n_neg {n_neg}')
    pick = np.random.default_rng(seed).choice(neg, size=n_neg, replace=False)
    return train.iloc[np.sort(np.r_[pos, pick])].reset_index(drop=True)


def _explainer(model: AdditiveGBM):
    import shap

    return shap.TreeExplainer(model.booster)


def _class1(v) -> np.ndarray:
    """shap 출력이 클래스별 목록이거나 마지막 축이 클래스면 양성 클래스 쪽을 고른다."""
    return np.asarray(v[-1] if isinstance(v, list) else v)


def shap_values(model: AdditiveGBM, X: pd.DataFrame) -> np.ndarray:
    """(n, p) SHAP, 로그 오즈 척도, 열 순서 = model.features.

    이진 LightGBM이면 shap 0.54는 LightGBM pred_contrib(2차원)를 그대로 (n, p)로 돌려주면서 '출력이 목록으로
    바뀌었다'는 안내 경고만 낸다(shap/explainers/_tree.py 569–607행). 그 경고 하나만 끈다.
    """
    with warnings.catch_warnings():
        warnings.filterwarnings('ignore', message='LightGBM binary classifier with TreeExplainer shap values output',
                                category=UserWarning)
        phi = _class1(_explainer(model).shap_values(X[list(model.features)].to_numpy(float)))
    if phi.ndim == 3:
        phi = phi[..., -1]
    return phi


def bin_curve(x: np.ndarray, phi: np.ndarray, nbins: int = 40) -> pd.DataFrame:
    """x의 분위수 구간별 SHAP 요약: x_mid(구간 안 x 평균), mean, q10, q90, n.

    경계는 np.quantile(x, 0…1, nbins + 1)에서 같은 값을 하나로 합친 것이다. 구간은 오른쪽 닫힘(첫 구간은 양 끝 닫힘)이고
    빈 구간은 싣지 않는다. 동점이 많은 특성은 구간이 nbins보다 적다.
    """
    x, phi = np.asarray(x, dtype=float), np.asarray(phi, dtype=float)
    edges = np.unique(np.quantile(x, np.linspace(0.0, 1.0, nbins + 1)))
    b = np.searchsorted(edges[1:-1], x, side='left')
    g = pd.DataFrame({'b': b, 'x': x, 'phi': phi}).groupby('b', sort=True)
    return pd.DataFrame({
        'x_mid': g['x'].mean().to_numpy(), 'mean': g['phi'].mean().to_numpy(),
        'q10': g['phi'].quantile(0.1).to_numpy(), 'q90': g['phi'].quantile(0.9).to_numpy(),
        'n': g.size().to_numpy(),
    })


def permute_within(df: pd.DataFrame, cols: list[str], by: str, rng: np.random.Generator) -> pd.DataFrame:
    """by 층 안에서 한 순열을 cols 전체에 같이 적용한 사본(묶음 안 특성의 결합 보존). 다른 열·색인은 그대로다."""
    codes = pd.factorize(df[by])[0]
    order = np.argsort(codes, kind='stable')                      # 층별로 모은 원래 위치
    shuffled = np.lexsort((rng.random(len(df)), codes))           # 같은 층 묶음 안에서 무작위로 섞은 위치
    out = df.copy()
    for c in cols:
        v = df[c].to_numpy()
        new = v.copy()
        new[order] = v[shuffled]
        out[c] = new
    return out


def perm_importance(train: pd.DataFrame, folds: dict[str, int], cfg: dict,
                    groups: dict[str, list[str]] = GROUPS, repeats: int = PERM_REPEATS, seed: int = SEED,
                    models: dict[int, AdditiveGBM] | None = None) -> pd.DataFrame:
    """묶음별 층 안 순열 중요도: group, drop_mean, drop_sd(반복 간 표준편차, ddof=1).

    - 겹 k의 모델로 겹 k 행(겹밖)을 실제 강우로 예측해 겹밖 점수를 모으고, E2 strata_table(층 안 AUC, 양성
      STRATA_MIN_POS 이상 층)의 평균을 구한다. 감소량 = 원래 평균 − 묶음을 층 안에서 섞은 뒤 평균.
    - models가 없으면 겹마다 e2.fit_g1(cfg)로 학습한다. 있으면 그 모델(예: 저장된 겹 모델)을 쓴다.
      예측은 num_iteration = cfg['n_estimators']다.
    - 층은 구 × 사건이고 겹은 구 단위라 층 하나는 한 겹 안에 있다. 그래서 전체 행을 층 안에서 섞은 뒤 겹별로 예측한다.
    """
    fold = cv.fold_index(train, folds)
    ks = sorted(set(fold.tolist()))
    it = int(cfg['n_estimators'])
    if models is None:
        models = {k: e2.fit_g1(train[fold != k], int(cfg['num_leaves']), int(cfg['min_child_samples']), it) for k in ks}
    feats = list(dict.fromkeys(f for k in ks for f in models[k].features))
    base = train[[*feats, 'strat', 'y']]

    def mean_auc(d: pd.DataFrame) -> float:
        s = np.full(len(d), np.nan)
        for k in ks:
            te = fold == k
            s[te] = models[k].predict_proba1(d[te], num_iteration=it)
        return float(e2.strata_table(d, s)['auc'].mean())

    ref = mean_auc(base)
    rng = np.random.default_rng(seed)
    rows = []
    for g, cols in groups.items():
        drops = np.array([ref - mean_auc(permute_within(base, cols, 'strat', rng)) for _ in range(repeats)])
        rows.append({'group': g, 'drop_mean': float(drops.mean()),
                     'drop_sd': float(drops.std(ddof=1)) if repeats > 1 else float('nan')})
    return pd.DataFrame(rows, columns=['group', 'drop_mean', 'drop_sd'])


def interaction_share(model: AdditiveGBM, X: pd.DataFrame, n: int = 3000, seed: int = SEED) -> float:
    """정적 조건 사이 상호작용 몫 = 정적 특성 쌍의 비대각 |Φ_jk| 합 ÷ 정적 특성 |Φ_jk| 전체 합(대각 포함).

    X에서 무작위 min(n, len(X))행(비복원)의 shap_interaction_values를 쓴다. rain60은 뺀다.
    """
    idx = np.sort(np.random.default_rng(seed).choice(len(X), size=min(n, len(X)), replace=False))
    M = X.iloc[idx][list(model.features)].to_numpy(float)
    iv = _class1(_explainer(model).shap_interaction_values(M))
    if iv.ndim == 4:
        iv = iv[..., -1]
    s = [i for i, f in enumerate(model.features) if f != 'rain60']
    A = np.abs(iv[:, s][:, :, s])
    total = float(A.sum())
    diag = float(np.trace(A, axis1=1, axis2=2).sum())
    return (total - diag) / total


def monotone(mean: np.ndarray) -> bool:
    """차분이 모두 0 이상이거나 모두 0 이하이면 True."""
    d = np.diff(np.asarray(mean, dtype=float))
    return bool((d >= 0).all() or (d <= 0).all())
