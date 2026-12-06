"""서비스 모형 적재·예측과 서비스용 강우 표(강우 반응 표·프리셋 표·강우 표·칸 다수 동).

값 정의(데이터 계약 v1.0, D5·D6·D17)
- idx_u(r) = (u 안 P4 필지 p̂_i(r)의 평균) / P_ref. P_ref = 서울 P4 필지 전체 p̂_i(60)의 평균(p_ref)
- preset_idx_u(p) = (u 안 p̂_i(r_i^p)의 평균) / P_ref. r_i^p는 필지의 사건 창 rain60(Task 8)이다
- rain_u(p) = u 안 r_i^p의 평균(mm, 소수 1자리)
- 단위 u: 동은 adm_cd2, 칸은 (sgg, cell_id)(D17). 칸의 동은 필지 최다 동, 동률이면 작은 adm_cd2
절대 p̂와 P_ref는 반환값과 proc()에만 둔다. 공개 파일(reports/, web/)에는 쓰지 않는다.
"""
from __future__ import annotations

import json

import numpy as np
import pandas as pd
from scipy.special import expit

from floodrisk.course.models import AdditiveGBM, AdditiveLogit
from floodrisk.course.settings import RAIN_FIXED, RAIN_GRID, proc, rep

LEVEL_COLS: list[str] = [f"k{i}" for i in range(len(RAIN_GRID))]   # idx[k] = RAIN_GRID[k]의 값
_i60 = np.flatnonzero(RAIN_GRID == RAIN_FIXED)
if len(_i60) != 1:
    raise ValueError(f"RAIN_GRID에 RAIN_FIXED({RAIN_FIXED})가 한 번 들어 있어야 한다")
K60: str = LEVEL_COLS[int(_i60[0])]                                # 60mm 열(k10)
PRESET_COLS: dict[str, str] = {"p2022": "rain_pre_2022", "p2025": "rain_e1_2025"}   # 프리셋 id → event_rain 열


def load_service_model() -> AdditiveGBM | AdditiveLogit:
    """E2 선택(rep('e2', 'selection.json'))의 서비스 모형. G1은 AdditiveGBM.load로만 읽는다(판정 R31)."""
    name = json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))["service_model"]
    if name == "G1":
        return AdditiveGBM.load(proc("models", "g1_full.txt"))
    if name == "L1":
        return AdditiveLogit.from_json(json.loads(proc("models", "l1_full.json").read_text(encoding="utf-8")))
    raise ValueError(f"서비스 모형은 G1 또는 L1이어야 한다: {name!r}")


def predict_uniform(model: AdditiveGBM | AdditiveLogit, static: pd.DataFrame, r: float) -> np.ndarray:
    """모든 필지에 같은 rain60 = r을 넣은 p̂(static 행 순서)."""
    return model.predict_proba1(static.assign(rain60=float(r)))


def predict_rain(model: AdditiveGBM | AdditiveLogit, static: pd.DataFrame, rain: np.ndarray) -> np.ndarray:
    """필지마다 rain60 = rain[i]를 넣은 p̂(static 행 순서)."""
    rain = np.asarray(rain, dtype=float)
    if rain.shape != (len(static),) or not np.isfinite(rain).all():
        raise ValueError("rain은 static 행 수와 같은 길이의 유한 값이어야 한다")
    return model.predict_proba1(static.assign(rain60=rain))


def group_mean(values: np.ndarray, keys: np.ndarray) -> pd.DataFrame:
    """키별 행 수와 평균: 열 key, n, mean(키 오름차순). 2차원 값이면 mean 칸마다 열 평균 배열이 든다."""
    v = np.asarray(values, dtype=float)
    k = np.asarray(keys)
    if v.ndim not in (1, 2) or v.shape[0] != len(k):
        raise ValueError("values는 1·2차원이고 첫 차원이 keys 길이와 같아야 한다")
    uniq, inv = np.unique(k, return_inverse=True)
    n = np.bincount(inv, minlength=len(uniq))
    if v.ndim == 1:
        mean = np.bincount(inv, weights=v, minlength=len(uniq)) / n
    else:
        sums = np.column_stack([np.bincount(inv, weights=v[:, j], minlength=len(uniq)) for j in range(v.shape[1])])
        mean = list(sums / n[:, None])
    return pd.DataFrame({"key": uniq, "n": n, "mean": mean})


def _unit_mean(static: pd.DataFrame, keys: list[str], values: np.ndarray) -> tuple[pd.DataFrame, np.ndarray]:
    """(keys 열 + n 표, 단위 평균 행렬). 행은 keys 오름차순이다."""
    keys = list(keys)
    if static[keys].isna().any().any():
        raise ValueError(f"단위 키에 빈 값이 있다: {keys}")
    grp = static.groupby(keys, sort=True)
    g = group_mean(values, grp.ngroup().to_numpy())        # ngroup 번호 = 키 오름차순 순번
    table = grp.size().reset_index(name="n")
    if not np.array_equal(table["n"].to_numpy(), g["n"].to_numpy()):
        raise ValueError("단위 행 수가 맞지 않는다")
    v = np.asarray(values)
    mean = np.vstack(g["mean"].to_numpy()) if v.ndim == 2 else g["mean"].to_numpy(float)[:, None]
    return table, mean


def _raw(model: AdditiveGBM | AdditiveLogit, X: pd.DataFrame) -> np.ndarray:
    """로그 오즈. G1은 predict_raw, L1은 decision_function."""
    if isinstance(model, AdditiveGBM):
        if not model.additive:
            raise ValueError("강우 고속 경로는 가법 모형(rain60 상호작용 없음)에만 쓴다")
        return model.predict_raw(X)
    if isinstance(model, AdditiveLogit):
        return model.decision_function(X)
    raise TypeError(f"지원하지 않는 모형: {type(model).__name__}")


def p_ref(model: AdditiveGBM | AdditiveLogit, static: pd.DataFrame) -> float:
    """P_ref = static 필지 전체(서울 P4)의 균일 RAIN_FIXED(60mm) 평균 p̂. proc('pref.json')에만 쓴다."""
    return float(np.mean(predict_uniform(model, static, RAIN_FIXED)))


def curve_table(model: AdditiveGBM | AdditiveLogit, static: pd.DataFrame, keys: list[str], ref: float) -> pd.DataFrame:
    """강우 반응 표: keys 열 + n + k0…k22(idx = 단위 평균 p̂(RAIN_GRID[k]) / ref). 키 오름차순.

    가법 고속 경로: raw_i(r) = raw_i(60) + (F(r) − F(60)). F 차이는 static 첫 행 하나로 구한다.
    """
    keys = list(keys)
    raw60 = _raw(model, static.assign(rain60=RAIN_FIXED))
    row = static.iloc[[0]]
    f = _raw(model, row.loc[row.index.repeat(len(RAIN_GRID))].assign(rain60=RAIN_GRID))
    f60 = _raw(model, row.assign(rain60=RAIN_FIXED))[0]
    p = expit(raw60[:, None] + (f - f60)[None, :])
    table, mean = _unit_mean(static, keys, p)
    return pd.concat([table, pd.DataFrame(mean / ref, columns=LEVEL_COLS)], axis=1)


def _event_rain(static: pd.DataFrame, rain: pd.DataFrame) -> dict[str, np.ndarray]:
    """프리셋 id → static 행 순서의 필지 사건 강우."""
    r = rain.set_index("unit_id")[list(PRESET_COLS.values())]
    if not r.index.is_unique:
        raise ValueError("사건 강우 표에 같은 단위가 두 번 있다")
    r = r.reindex(static["unit_id"].to_numpy())
    if r.isna().any().any():
        raise ValueError("사건 강우가 없는 필지가 있다")
    return {pid: r[col].to_numpy(float) for pid, col in PRESET_COLS.items()}


def preset_table(model: AdditiveGBM | AdditiveLogit, static: pd.DataFrame, rain: pd.DataFrame, keys: list[str],
                 ref: float) -> pd.DataFrame:
    """프리셋 정확값 표: keys 열 + p2022, p2025(preset_idx = 단위 평균 p̂(r_i^p) / ref, D6). 키 오름차순."""
    keys = list(keys)
    ev = _event_rain(static, rain)
    p = np.column_stack([predict_rain(model, static, ev[pid]) for pid in PRESET_COLS])
    table, mean = _unit_mean(static, keys, p)
    return pd.concat([table[keys], pd.DataFrame(mean / ref, columns=list(PRESET_COLS))], axis=1)


def rain_table(static: pd.DataFrame, rain: pd.DataFrame, keys: list[str]) -> pd.DataFrame:
    """프리셋 강우 표: keys 열 + p2022, p2025(단위 평균 rain60, mm, 소수 1자리). 키 오름차순."""
    keys = list(keys)
    ev = _event_rain(static, rain)
    table, mean = _unit_mean(static, keys, np.column_stack([ev[pid] for pid in PRESET_COLS]))
    return pd.concat([table[keys], pd.DataFrame(np.round(mean, 1), columns=list(PRESET_COLS))], axis=1)


def cell_major(static: pd.DataFrame) -> pd.DataFrame:
    """칸 다수 동(D17): 열 sgg, cell_id, adm_cd2, n. (sgg, cell_id)마다 필지 최다 동(동률이면 작은 adm_cd2).

    n은 그 칸의 P4 필지 수(최다 동의 필지 수가 아니다).
    """
    c = static.groupby(["sgg", "cell_id", "adm_cd2"]).size().reset_index(name="c")
    top = (c.sort_values(["sgg", "cell_id", "c", "adm_cd2"], ascending=[True, True, False, True])
           .drop_duplicates(["sgg", "cell_id"])[["sgg", "cell_id", "adm_cd2"]])
    n = c.groupby(["sgg", "cell_id"])["c"].sum().rename("n").reset_index()
    out = top.merge(n, on=["sgg", "cell_id"], how="inner", validate="one_to_one")
    return out.sort_values(["sgg", "cell_id"]).reset_index(drop=True)
