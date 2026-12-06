"""과제 트랙 모형: 특성 목록, 기준 모형 L1(가법 로지스틱), 서비스 모형 G1·G2(LightGBM), 단순 지수.

L1은 JSON, G1·G2는 LightGBM 텍스트로 저장한다(D10, 피클 없음).
"""
from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd
from scipy.special import expit
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

from floodrisk.course.settings import L1_PARAMS, SEED, SPLINE_KNOTS
from floodrisk.course.splines import natural_cubic_basis

FEATURES: tuple[str, ...] = ('rain60', 'rel_elev', 'slope_c', 'apr_year', 'grnd', 'lunits', 'ld1011')
STATIC: tuple[str, ...] = FEATURES[1:]
REF_FEATURES: tuple[str, ...] = ('rain60', 'rel_elev', 'slope_cell', 'bldg_age', 'grnd', 'lunits', 'ld1011')  # e_alt 재현용


def _check_features(features: Sequence[str]) -> tuple[str, ...]:
    """첫 특성은 rain60이어야 한다(스플라인·단조·상호작용 제약이 0번 열을 강우로 본다)."""
    features = tuple(features)
    if features[0] != 'rain60':
        raise ValueError(f"features[0]은 'rain60'이어야 한다: {features[0]!r}")
    return features


class AdditiveLogit:
    """L1: logit p = f(rain60) + Σ β_j·정적_j. f는 자연 3차 스플라인(D9), 정적 특성은 원값 선형항이다.

    설계 행렬 [natural_cubic_basis(rain60), 정적 원값]을 fit에 넘긴 행으로만 표준화한다.
    """

    def __init__(self, knots: Sequence[float] = SPLINE_KNOTS, C: float = L1_PARAMS['C'],
                 max_iter: int = L1_PARAMS['max_iter'], features: Sequence[str] = FEATURES):
        self.knots = tuple(float(k) for k in knots)
        self.C = C
        self.max_iter = max_iter
        self.features = _check_features(features)

    def _design(self, X: pd.DataFrame) -> np.ndarray:
        rain = natural_cubic_basis(X[self.features[0]].to_numpy(float), self.knots)
        return np.hstack([rain, X[list(self.features[1:])].to_numpy(float)])

    def fit(self, X: pd.DataFrame, y: np.ndarray) -> AdditiveLogit:
        B = self._design(X)
        scaler = StandardScaler().fit(B)
        lr = LogisticRegression(C=self.C, solver='lbfgs', max_iter=self.max_iter)
        lr.fit(scaler.transform(B), np.asarray(y))
        self.scaler_mean_ = scaler.mean_
        self.scaler_scale_ = scaler.scale_
        self.coef_ = lr.coef_.ravel()
        self.intercept_ = float(lr.intercept_[0])
        return self

    def decision_function(self, X: pd.DataFrame) -> np.ndarray:
        """로그 오즈. 저장된 표준화 값과 계수만 쓰므로 from_json으로 읽은 모형과 같은 값을 낸다."""
        Z = (self._design(X) - self.scaler_mean_) / self.scaler_scale_
        return Z @ self.coef_ + self.intercept_

    def predict_proba1(self, X: pd.DataFrame) -> np.ndarray:
        return expit(self.decision_function(X))

    def to_json(self) -> dict:
        return {
            'knots': list(self.knots),
            'C': self.C,
            'max_iter': self.max_iter,
            'features': list(self.features),
            'scaler_mean': self.scaler_mean_.tolist(),
            'scaler_scale': self.scaler_scale_.tolist(),
            'coef': self.coef_.tolist(),
            'intercept': self.intercept_,
        }

    @classmethod
    def from_json(cls, d: dict) -> AdditiveLogit:
        m = cls(knots=d['knots'], C=d['C'], max_iter=d['max_iter'], features=d['features'])
        m.scaler_mean_ = np.asarray(d['scaler_mean'], dtype=float)
        m.scaler_scale_ = np.asarray(d['scaler_scale'], dtype=float)
        m.coef_ = np.asarray(d['coef'], dtype=float)
        m.intercept_ = float(d['intercept'])
        return m


class AdditiveGBM:
    """LightGBM 이진 분류.

    additive=True(G1): rain60 단조 증가, 상호작용 제약 [[0], [1..p−1]]로 logit = F(rain60) + G(정적).
    additive=False(G2): 두 제약 모두 없다.
    """

    def __init__(self, num_leaves: int, min_child_samples: int, n_estimators: int, learning_rate: float = 0.05,
                 additive: bool = True, features: Sequence[str] = FEATURES, seed: int = SEED):
        self.num_leaves = num_leaves
        self.min_child_samples = min_child_samples
        self.n_estimators = n_estimators
        self.learning_rate = learning_rate
        self.additive = additive
        self.features = _check_features(features)
        self.seed = seed
        self.booster: lgb.Booster | None = None

    def _matrix(self, X: pd.DataFrame) -> np.ndarray:
        return X[list(self.features)].to_numpy(float)

    def fit(self, X: pd.DataFrame, y: np.ndarray) -> AdditiveGBM:
        p = len(self.features)
        constraints = (
            {'monotone_constraints': [1] + [0] * (p - 1), 'interaction_constraints': [[0], list(range(1, p))]}
            if self.additive else {}
        )
        clf = lgb.LGBMClassifier(
            num_leaves=self.num_leaves, min_child_samples=self.min_child_samples, n_estimators=self.n_estimators,
            learning_rate=self.learning_rate, objective='binary', deterministic=True, force_col_wise=True,
            num_threads=4, verbose=-1, random_state=self.seed, **constraints,
        )
        clf.fit(self._matrix(X), np.asarray(y), feature_name=list(self.features))
        self.booster = clf.booster_
        return self

    def predict_proba1(self, X: pd.DataFrame, num_iteration: int | None = None) -> np.ndarray:
        return self.booster.predict(self._matrix(X), num_iteration=num_iteration, raw_score=False)

    def predict_raw(self, X: pd.DataFrame, num_iteration: int | None = None) -> np.ndarray:
        """로그 오즈(raw score)."""
        return self.booster.predict(self._matrix(X), num_iteration=num_iteration, raw_score=True)

    def expected_raw(self) -> float:
        """Booster를 넘긴 shap.TreeExplainer의 expected_value(로그 오즈). 절대 확률로 읽히므로 공개 산출물에 쓰지 않는다."""
        import shap  # 무거운 의존성이라 쓸 때만 불러온다

        return float(np.ravel(shap.TreeExplainer(self.booster).expected_value)[-1])

    # 파일 읽기·쓰기는 파이썬이 한다. LightGBM C++ 파일 입출력(save_model, Booster(model_file=…))은
    # Windows에서 비ASCII 경로(이 PC의 저장소 폴더와 %TEMP% 폴더 경로에 한글이 들어 있다)를 열지 못한다.
    # 내용은 save_model이 쓰는 LightGBM 텍스트와 같다(끝 pandas_categorical 줄의 줄바꿈만 LF).
    def save(self, path: Path) -> None:
        Path(path).write_bytes(self.booster.model_to_string().encode('utf-8'))

    @classmethod
    def load(cls, path: Path) -> AdditiveGBM:
        booster = lgb.Booster(model_str=Path(path).read_bytes().decode('utf-8'))
        p = booster.params
        m = cls(p['num_leaves'], p['min_data_in_leaf'], p['num_iterations'], learning_rate=p['learning_rate'],
                additive=bool(p.get('interaction_constraints')), features=booster.feature_name(), seed=p['seed'])
        m.booster = booster
        return m


def score_L0(df: pd.DataFrame) -> np.ndarray:
    """L0 = −slope_c(평탄할수록 높다)."""
    return -df['slope_c'].to_numpy(float)


def score_I1(df: pd.DataFrame, by: str | list[str]) -> np.ndarray:
    """I1 = −(rank_pct(slope_c) + rank_pct(ld1011)). 순위는 by 안에서 method='average'로 매긴다."""
    g = df.groupby(by)
    pct = g['slope_c'].rank(method='average', pct=True) + g['ld1011'].rank(method='average', pct=True)
    return -pct.to_numpy(float)


def score_H1011d(df: pd.DataFrame) -> np.ndarray:
    """H1011d = −ld1011(2010–11 침수흔적에 가까울수록 높다, E2 참고용)."""
    return -df['ld1011'].to_numpy(float)
