"""E6 공간 축소판: 2025 잔차 등급·잔차 LISA·MAUP(동 대 100m 칸).

자료 격리(D3): 이 모듈은 2025 라벨을 읽지 않는다. 동별 2025 기록 수는 E1이 낸 proc('e1_dong_2025.parquet')만
쓴다(c09가 읽어 residuals에 넘긴다).

잔차(계획 Task 15, F3)
- E_d = 서비스 모형에 E1 입력 (b)와 같은 2025.8.13 사건 창 rain60(proc('event_rain.parquet')의 rain_e1_2025)을 넣은
  필지 p̂의 동 합(비공개).
- 구마다 수준을 다시 맞춘다: k_g = Σ_g o / Σ_g E, kE = k_g·E, r = (o − kE)/√kE. keep = kE ≥ 1.
  k_g와 잔차 Moran's I는 예보 9개 구의 모든 동(비공개 동 포함)으로 계산한다.
- 등급: r > 2 'under'(과소 예측: 기록이 예측보다 많다), r < −2 'over'(과대 예측), 나머지 'normal'.
- r·kE·o·E 원값은 proc()에만 둔다. 공개 파일에는 등급만 쓴다.

LISA(F3): 대상을 FLQ_서울60에서 잔차로 바꿨다. 9개 구의 keep 동, 행 표준화 queen 가중(섬 제외),
esda.Moran_Local(permutations=LISA_PERM, seed=SEED). 공개는 P4 30필지 이상 동의 등급만 한다.

MAUP: 새 계산 없이 rep('e1', 'summary.csv')(2025, pooled9)와 rep('e2', 'capture_2022_summary.csv')(2022 겹밖,
regime all)에서 같은 서비스 모형의 상위 10% 포착을 동과 100m 칸으로 나란히 놓고, 같은 단위·입력의 ORACLE
(관측 기록으로 매긴 완벽한 순위의 상한) cap10을 함께 싣는다. 원자료에 ORACLE 행이 없으면 빈 값으로 둔다.
"""
from __future__ import annotations

import json
from pathlib import Path

import esda
import geopandas as gpd
import numpy as np
import pandas as pd
from libpysal.weights import Queen, W

from floodrisk.course.settings import LISA_PERM, SEED, VAL22_MIN_POS, rep

RESID_THR = 2.0
KE_MIN = 1.0
ALPHA = 0.05
LISA_ALTERNATIVE = "directed"                                       # esda 2.10 기본 동작. 다음 주요 판에서 기본값이 바뀐다고 예고됨
ORACLE = "ORACLE"
LISA_Q: dict[int, str] = {1: "HH", 2: "LH", 3: "LL", 4: "HL"}       # esda 사분면(geoda_quads=False)
UNIT_LABEL: dict[str, str] = {"dong": "동", "cell": "100m 칸"}
INPUT_LABEL: dict[str, str] = {"a": "60mm 균일", "b": "실제 강우", "60": "60mm 균일", "act": "실제 강우"}
SCOPE_2025 = "예보 9개 구 합계(기록 가중)"                             # e1 summary scope pooled9
SCOPE_2022 = f"2022 기록 {VAL22_MIN_POS}건 이상 구 평균"               # e2 capture_2022_summary regime all
MAUP_COLS: list[str] = ["wave", "input", "unit", "model", "scope", "n_gu", "cap10", "oracle_cap10"]


def residuals(o: np.ndarray, e: np.ndarray, gu: np.ndarray) -> pd.DataFrame:
    """구별 재보정 잔차: 열 k_g, kE, r, keep(위치 순서 그대로).

    k_g = Σ_g o / Σ_g e(넘겨받은 행 전부), kE = k_g·e, r = (o − kE)/√kE. kE = 0이면 r은 NaN이다. keep = kE ≥ 1.
    """
    o = np.asarray(o, dtype=float)
    e = np.asarray(e, dtype=float)
    gu = np.asarray(gu)
    if not (len(o) == len(e) == len(gu)) or not (np.isfinite(o).all() and np.isfinite(e).all()) or (e < 0).any():
        raise ValueError("o·e·gu는 같은 길이이고 o·e는 유한하며 e ≥ 0이어야 한다")
    d = pd.DataFrame({"g": gu, "o": o, "e": e})
    tot = d.groupby("g")[["o", "e"]].transform("sum")
    k = np.divide(tot["o"].to_numpy(), tot["e"].to_numpy(), out=np.zeros(len(d)), where=tot["e"].to_numpy() > 0)
    ke = k * e
    r = np.divide(o - ke, np.sqrt(ke), out=np.full(len(d), np.nan), where=ke > 0)
    return pd.DataFrame({"k_g": k, "kE": ke, "r": r, "keep": ke >= KE_MIN})


def resid_class(r: np.ndarray, thr: float = RESID_THR) -> np.ndarray:
    """r > thr → 'under'(과소 예측), r < −thr → 'over'(과대 예측), 그 밖(NaN 포함) → 'normal'."""
    r = np.asarray(r, dtype=float)
    return np.where(r > thr, "under", np.where(r < -thr, "over", "normal")).astype(object)


def lisa_classes(q: np.ndarray, p: np.ndarray, alpha: float = ALPHA) -> np.ndarray:
    """q 1→HH, 2→LH, 3→LL, 4→HL. p ≥ alpha이면 'ns'."""
    q = np.asarray(q).astype(int)
    p = np.asarray(p, dtype=float)
    if len(q) != len(p) or not set(np.unique(q)) <= set(LISA_Q):
        raise ValueError("q는 1–4이고 p와 길이가 같아야 한다")
    return np.where(p < alpha, [LISA_Q[int(v)] for v in q], "ns").astype(object)


def queen_weights(gdf: gpd.GeoDataFrame, id_col: str) -> tuple[W, list]:
    """행 표준화 queen 가중과 뺀 섬(이웃이 없는 단위) id 목록. 섬은 W에 넣지 않는다. W 순서는 gdf 행 순서다."""
    g = gdf.reset_index(drop=True)
    if g[id_col].duplicated().any():
        raise ValueError(f"{id_col}에 같은 값이 두 번 있다")
    w = Queen.from_dataframe(g, ids=id_col, silence_warnings=True)
    islands = list(w.islands)
    if islands:                                                     # 섬은 이웃이 없으므로 빼도 다른 단위의 이웃은 그대로다
        g = g[~g[id_col].isin(islands)].reset_index(drop=True)
        w = Queen.from_dataframe(g, ids=id_col, silence_warnings=True)
        if w.islands:
            raise ValueError("섬을 뺀 뒤에도 섬이 남았다")
    w.transform = "R"
    return w, islands


def lisa_resid(res: pd.DataFrame, gdf: gpd.GeoDataFrame) -> tuple[pd.DataFrame, dict]:
    """잔차 LISA: (adm_cd2, lisa 표, {I, p, n, islands}).

    res 열 adm_cd2, r, keep(예보 9개 구 동. 비공개 동도 넣는다). keep 동만 쓰고 gdf(EPSG:5179 동 경계, adm_cd2)와
    맞춘다. 행 표준화 queen 가중, 섬은 뺀다(islands = 뺀 섬 동 수). 표는 섬을 뺀 대상 동(n개)이다.
    지역: esda.Moran_Local(permutations=LISA_PERM, seed=SEED), 전역: esda.Moran(permutations=LISA_PERM)의 I와 p_sim.
    지역 p는 esda 2.10 기본값과 같은 'directed'(접힌 한쪽 조건부 순열 p)를 명시해 고정한다(LISA_ALTERNATIVE).
    esda.Moran은 numpy 전역 난수를 쓰므로 SEED로 두었다가 원래 상태로 돌린다.
    """
    d = res.loc[res["keep"].astype(bool), ["adm_cd2", "r"]].astype({"adm_cd2": str})
    if d["adm_cd2"].duplicated().any() or not np.isfinite(d["r"].to_numpy(float)).all():
        raise ValueError("keep 동의 adm_cd2가 겹치거나 r이 유한하지 않다")
    g = gdf[["adm_cd2", "geometry"]].astype({"adm_cd2": str}).merge(d, on="adm_cd2", how="inner", validate="one_to_one")
    if len(g) != len(d):
        raise ValueError(f"경계가 없는 keep 동이 있다: {len(d) - len(g)}개")
    w, islands = queen_weights(gpd.GeoDataFrame(g, geometry="geometry", crs=gdf.crs), "adm_cd2")
    y = g.set_index("adm_cd2").loc[list(w.id_order), "r"].to_numpy(float)
    lm = esda.Moran_Local(y, w, permutations=LISA_PERM, seed=SEED, alternative=LISA_ALTERNATIVE)
    state = np.random.get_state()
    np.random.seed(SEED)
    try:
        mi = esda.Moran(y, w, permutations=LISA_PERM)
    finally:
        np.random.set_state(state)
    t = pd.DataFrame({"adm_cd2": list(w.id_order), "lisa": lisa_classes(lm.q, lm.p_sim)})
    return t, {"I": float(mi.I), "p": float(mi.p_sim), "n": int(w.n), "islands": int(len(islands))}


def service_model() -> str:
    """E2 선택 결과(rep('e2', 'selection.json'))의 서비스 모형 이름."""
    return json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))["service_model"]


def maup_table(e1_summary: Path | None = None, e2_capture: Path | None = None, model: str | None = None) -> pd.DataFrame:
    """MAUP 표(MAUP_COLS): 같은 순위 모형의 상위 10% 포착률(cap10)을 동과 100m 칸으로 비교한다. 새 계산은 없다.

    - 2025: e1_summary(기본 rep('e1', 'summary.csv'))의 scope pooled9, 입력 a(60mm 균일)·b(실제 강우)
    - 2022: e2_capture(기본 rep('e2', 'capture_2022_summary.csv'))의 regime all, rain_mode 60·act(겹밖 예측)
    - model: 기본은 E2 선택 서비스 모형(rep('e2', 'selection.json')). oracle_cap10 = 같은 사건·단위·입력의 ORACLE cap10
      (원자료에 행이 없으면 NaN). unit·input·scope는 화면 표기(한국어)다.
    """
    model = model or service_model()
    s = pd.read_csv(e1_summary or rep("e1", "summary.csv"), encoding="utf-8", dtype={"input": str})
    c = pd.read_csv(e2_capture or rep("e2", "capture_2022_summary.csv"), encoding="utf-8", dtype={"rain_mode": str})
    s = s[s["scope"] == "pooled9"].rename(columns={"ranker": "model"})
    c = c[c["regime"] == "all"].rename(columns={"rain_mode": "input"})
    parts = []
    for wave, t, scope in ((2025, s, SCOPE_2025), (2022, c, SCOPE_2022)):
        key = ["unit", "input"]
        m = t[t["model"] == model][[*key, "model", "n_gu", "cap10"]]
        o = t[t["model"] == ORACLE][[*key, "cap10"]].rename(columns={"cap10": "oracle_cap10"})
        if m.duplicated(key).any() or o.duplicated(key).any():
            raise ValueError(f"{wave} 원자료에 같은 단위·입력 행이 두 번 있다")
        parts.append(m.merge(o, on=key, how="left", validate="one_to_one").assign(wave=wave, scope=scope))
    out = pd.concat(parts, ignore_index=True)
    if missing := sorted(set(out["unit"]) - set(UNIT_LABEL)) + sorted(set(out["input"]) - set(INPUT_LABEL)):
        raise ValueError(f"알 수 없는 단위·입력: {missing}")
    out["_u"] = out["unit"].map({"dong": 0, "cell": 1})
    out["_i"] = out["input"].map({"a": 0, "60": 0, "b": 1, "act": 1})
    out = out.sort_values(["wave", "_i", "_u"], ascending=[False, True, True])
    out = out.assign(unit=out["unit"].map(UNIT_LABEL), input=out["input"].map(INPUT_LABEL))
    return out[MAUP_COLS].astype({"wave": int, "n_gu": int}).reset_index(drop=True)
