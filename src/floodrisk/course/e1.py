"""E1: 2025.8.13 사건으로 예보 9개 구 안의 동·100m 칸 순서를 비교한다. 2025 라벨 y를 읽는 유일한 모듈(D3).

무엇을 비교하나
- 단위: 동(adm_cd2, P4 30필지 이상), 100m 칸((sgg, cell_id), P4 5곳 이상, D17). 순서는 구마다 따로 매긴다.
- 입력: (a) 구 안 균일 60mm, (b) 8.13 00시–8.14 12시 창으로 다시 계산한 rain60(Task 8 rain_e1_2025).
- 순위: G1, L1, L0, I1(by=gu), H1011(이력 명단), H2024(2020–24 기록 수), DENS(P4 밀도), RAIN((b)만),
  ORACLE(단위 기록률. 상한이며 요약에만 쓴다).

어떻게 보고하나
- 구별 포착 곡선 면적(aucc)과 5·10·20% 포착(동점 병합, D4), 구 안 순열 z(perm.perm_test).
- 요약: 9개 구 합계(기록 가중)·구 단순 평균, 은평 단독, 은평 제외.
- 판정: 서비스 모형의 합친 순열 p와 기록 SIGN_MIN_RECORDS 이상 구(판정 구)의 부호 수.
  perm.claims에 need = ceil(0.8 × 판정 구 수)를 넘긴다(쟁점 5).
- 공개(rep('e1'), 계획 D7, 판정 R44 = 사용자 결정 2026-11-29 "원안 공개"): 구별 표·구별 z·구별 곡선은 기록
  SIGN_MIN_RECORDS 이상 구만, 곡선은 5% 격자 21점, ORACLE은 곡선과 구별 표에 넣지 않고 요약에서는 pooled9·mean9에만
  둔다(판정 R54(b)). 필지 지표의 oe(Σy/Σp̂)는 공개하지 않는다(판정 R53). 1–4건 가림은 화면·기록
  표시 규칙이다. 공개 파일은 임시 폴더에 쓰고 public_problems로 정확히 검사한 뒤 publish로 옮긴다.
  같은 표의 비공개 사본(9개 구 전부, ORACLE·oe 포함)은 proc('e1', ...)에 둔다. 필지 단위 점수·절대 p̂·단위 순위
  점수는 proc()에만 쓴다.
- 해석은 "기록과의 연관"이다.

E4 2025 행(쟁점 1): 2023·2024 행(Task 15)과 같은 정의로 패널 rain60(2025 넓은 창)을 쓴다.
"""
from __future__ import annotations

import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
from scipy.stats import beta
from sklearn.metrics import average_precision_score, roc_auc_score

from floodrisk.config import CRS, raw
from floodrisk.course import data, features
from floodrisk.course.data import TRAIN_WAVES
from floodrisk.course.metrics import aucc, capture_at, capture_curve, pooled, resample_curve, unit_table
from floodrisk.course.models import AdditiveGBM, AdditiveLogit, score_I1, score_L0
from floodrisk.course.perm import claims, perm_test
from floodrisk.course.settings import (
    BUDGETS, CELL_MIN_P4, DONG_MIN_P4, FORECAST_GU, N_PERM, RAIN_FIXED, SEED, SIGN_MIN_RECORDS, proc, rep,
)

EVENT_WAVE = 2025
INPUTS: tuple[str, ...] = ("a", "b")
# 동은 sgg 안에 들어 있으므로 (sgg, adm_cd2) 묶음은 adm_cd2 묶음과 같다. sgg는 순위 파일의 열로 쓰려고 둔다
UNIT_KEYS: dict[str, list[str]] = {"dong": ["sgg", "adm_cd2"], "cell": ["sgg", "cell_id"]}   # 칸은 D17
UNIT_MIN_N: dict[str, int] = {"dong": DONG_MIN_P4, "cell": CELL_MIN_P4}
ORACLE = "ORACLE"
INDEX_RANKERS: tuple[str, ...] = ("L0", "I1")
PROB_RANKERS: tuple[str, ...] = ("G1", "L1")             # 확률을 내는 순위(oe 대상, oe는 비공개 사본에만)
CAP_COLS: dict[str, float] = {f"cap{round(b * 100):02d}": b for b in BUDGETS}   # cap05, cap10, cap20
METRICS: tuple[str, ...] = ("aucc", *CAP_COLS)
BY_GU_COLS: list[str] = ["gu", "unit", "input", "ranker", "Y", "n_units", *METRICS, "z"]
EUNPYEONG = "은평구"
SCOPES: tuple[str, ...] = ("pooled9", "mean9", "eunpyeong", "excl_eunpyeong_pooled", "excl_eunpyeong_mean")
EXPECTED_GU_USED: tuple[str, ...] = ("은평구", "강서구", "서대문구", "도봉구", "강북구")   # v4 E1
ALPHA = 0.05
E4_THRESHOLDS: tuple[int, ...] = (40, 50, 60)
E4_PRIOR_WAVE = 2022
E4_COLS: list[str] = ["wave", "thr", "zone", "pos", "group", "k", "n", "rate", "lo", "hi"]
TOP5_2022_EXPECTED: tuple[str, ...] = ("관악구", "영등포구", "동작구", "구로구", "금천구")   # a_desc_out.txt 68–72행
_GRID = np.linspace(0.0, 1.0, 21)
AUC_RAIN_MIN_MM = 60.0                                   # parcel_metrics auc_rain60: rain_e1_2025 ≥ 60mm 필지
RANKERS_BY_INPUT: dict[str, tuple[str, ...]] = {        # parcel_scores의 ORACLE 외 순위
    "a": ("G1", "L1", "L0", "I1", "H1011", "H2024", "DENS"),
    "b": ("G1", "L1", "L0", "I1", "H1011", "H2024", "DENS", "RAIN"),
}
PARCEL_COLS: list[str] = ["ranker", "auc", "prauc", "auc_rain60",
                          *[f"{p}{k[3:]}" for k in CAP_COLS for p in ("rec", "prec")], "oe",
                          *[f"f1_{k[3:]}" for k in CAP_COLS]]
SUMMARY_COLS: list[str] = ["scope", "unit", "input", "ranker", "n_gu", *METRICS]
# 공개 집합 S1(계획 D7, 판정 R44). public_problems가 정확히 검사한다
PUBLIC_FILES: tuple[str, ...] = ("by_gu.csv", "summary.csv", "parcel_2025.csv", "curves.json", "tests.json")
# 판정 R53: oe(Σy/Σp̂)는 공개하지 않는다(공개 기록 합 ÷ oe = Σp̂ → P_ref·절대 p̂가 되살아난다). 비공개 사본에는 둔다
PUBLIC_PARCEL_COLS: list[str] = [c for c in PARCEL_COLS if c != "oe"]
# 판정 R54(b): ORACLE은 상한선으로 pooled9·mean9 요약에만 낸다(은평 단독·은평 제외 scope에서는 구별 ORACLE 값이 나온다)
PUBLIC_ORACLE_SCOPES: tuple[str, ...] = ("pooled9", "mean9")
CURVE_KEYS: frozenset[str] = frozenset({"scope", "unit", "input", "ranker", "budget", "capture"})
TESTS_KEYS: frozenset[str] = frozenset({"method", "n_perm", "seed", "alpha", "sign_min_records", "results"})
TEST_RESULT_KEYS: frozenset[str] = frozenset({"service_model", "Z", "p_perm", "G", "gu_used", "n_gu_used", "need",
                                              "gu_used_note", "z_by_gu", "signs_vs_random", "signs_vs_index",
                                              "claims"})


# --- 자료 ---

def _labels_2025() -> pd.DataFrame:
    """2025 사건 라벨 [unit_id, y]. data._read_labels([2025])를 부르는 유일한 함수다(D3)."""
    lab = data._read_labels([EVENT_WAVE])
    if set(pd.unique(lab["wave"])) != {EVENT_WAVE} or not lab["unit_id"].is_unique:
        raise ValueError("2025 라벨이 사건 하나·단위당 한 행이 아니다")
    return lab[["unit_id", "y"]].reset_index(drop=True)


def _dong_area_km2() -> pd.Series:
    """서울 행정동(ver20220701) 경계 면적(km², EPSG:5179). 색인 adm_cd2."""
    g = gpd.read_file(raw("admdong", "HangJeongDong_ver20220701.geojson"), columns=["adm_cd2", "sido"])
    g = g[g["sido"].astype(str) == "11"].to_crs(CRS)
    return pd.Series(g.geometry.area.to_numpy() / 1e6, index=g["adm_cd2"].astype(str).to_numpy())


def service_model() -> str:
    """E2 선택 결과(rep('e2', 'selection.json'))의 서비스 모형 이름."""
    return json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))["service_model"]


def load_frame() -> pd.DataFrame:
    """서울 P4 필지마다 한 행.

    unit_static 열 + rain_e1_2025(Task 8) + y(2025 기록) + y22(2022 기록) + h2024(2020–24 기록 사건 수)
    + rain_panel_2025(패널 rain60, 2025 넓은 창. E4 전용) + area_km2(그 필지 동의 경계 면적).
    """
    us = features.unit_static()
    rain = pd.read_parquet(proc("event_rain.parquet"), columns=["unit_id", "rain_e1_2025"])
    h = data.load_labels(TRAIN_WAVES).pivot(index="unit_id", columns="wave", values="y")
    if h.isna().any().any() or sorted(h.columns) != sorted(TRAIN_WAVES):
        raise ValueError("2020–24 라벨이 단위마다 사건 넷이 아니다")
    hist = pd.DataFrame({"unit_id": h.index.to_numpy(), "y22": h[E4_PRIOR_WAVE].to_numpy(int),
                         "h2024": h.sum(axis=1).to_numpy(int)})
    pr = data.load_panel_rain([EVENT_WAVE])[["unit_id", "rain60"]].rename(columns={"rain60": "rain_panel_2025"})
    f = us
    for other in (rain, _labels_2025(), hist, pr):
        f = f.merge(other, on="unit_id", how="inner", validate="one_to_one")
    if len(f) != len(us):
        raise ValueError(f"필지 수 불일치: unit_static {len(us)}, 병합 {len(f)}")
    f["area_km2"] = f["adm_cd2"].astype(str).map(_dong_area_km2()).to_numpy(float)
    if f["area_km2"].isna().any():
        raise ValueError("동 경계 면적이 없는 필지가 있다")
    return f


# --- 순위 점수 ---

def _dens(frame: pd.DataFrame, unit: str) -> np.ndarray:
    """P4 밀도(단위 안에서 상수인 필지 값): 동은 P4/km², 칸은 (sgg, cell_id)의 P4 수."""
    n = frame.groupby(UNIT_KEYS[unit])[UNIT_KEYS[unit][-1]].transform("size").to_numpy(float)
    return n / frame["area_km2"].to_numpy(float) if unit == "dong" else n


def parcel_scores(frame: pd.DataFrame, inp: str) -> dict[str, np.ndarray]:
    """필지 점수(frame 행 순서). 단위 점수는 단위 안 평균이다.

    - G1(proc('models', 'g1_full.txt')), L1(proc('models', 'l1_full.json')): 입력 'a'는 rain60 = 60mm(구 안 균일),
      'b'는 rain60 = rain_e1_2025
    - L0, I1(by='gu'), H1011 = in1011(단위 평균 = 흔적 안 비율), H2024 = 2020–24 기록 사건 수(단위 평균 = 기록률)
    - DENS: 동 P4/km². evaluate·capture_curves는 칸 단위에서 칸 P4 수로 바꿔 쓴다(_dens)
    - RAIN = rain_e1_2025('b'에서만), ORACLE = y(단위 평균 = 단위 기록률, 상한)
    """
    if inp not in INPUTS:
        raise ValueError(f"inp는 {INPUTS} 중 하나다: {inp!r}")
    rain = frame["rain_e1_2025"].to_numpy(float)
    X = frame.assign(rain60=RAIN_FIXED if inp == "a" else rain)
    g1 = AdditiveGBM.load(proc("models", "g1_full.txt"))
    l1 = AdditiveLogit.from_json(json.loads(proc("models", "l1_full.json").read_text(encoding="utf-8")))
    s = {
        "G1": g1.predict_proba1(X),
        "L1": l1.predict_proba1(X),
        "L0": score_L0(frame),
        "I1": score_I1(frame, "gu"),
        "H1011": frame["in1011"].to_numpy(float),
        "H2024": frame["h2024"].to_numpy(float),
        "DENS": _dens(frame, "dong"),
    }
    if inp == "b":
        s["RAIN"] = rain
    s[ORACLE] = frame["y"].to_numpy(float)
    return s


# --- 구별 평가 ---

def gu_tables(frame: pd.DataFrame, score: np.ndarray, unit: str) -> dict[str, pd.DataFrame]:
    """예보 구마다 적격 단위 표(UNIT_KEYS[unit], n, y, s). 순서는 FORECAST_GU다."""
    keys = UNIT_KEYS[unit]
    d = frame[["gu", *keys, "y"]].assign(_s=np.asarray(score, dtype=float))
    d = d[d["gu"].isin(FORECAST_GU)]
    return {gu: unit_table(d[d["gu"] == gu], keys, "_s", UNIT_MIN_N[unit])
            for gu in FORECAST_GU if (d["gu"] == gu).any()}


def _unit_scores(frame: pd.DataFrame, scores: dict[str, np.ndarray], unit: str) -> dict[str, np.ndarray]:
    """DENS를 단위 정의(동 P4/km², 칸 P4 수)로 맞춘 점수 사전."""
    return {**scores, "DENS": _dens(frame, unit)} if "DENS" in scores else scores


def evaluate(frame: pd.DataFrame, scores: dict[str, np.ndarray], unit: str, *, inp: str,
             n_perm: int = N_PERM, seed: int = SEED) -> pd.DataFrame:
    """구별 표: gu, unit, input, ranker, Y, n_units, aucc, cap05, cap10, cap20, z.

    - Y·n_units: 적격 단위(동 30필지, 칸 5곳 이상)의 기록 수·단위 수. Y == 0인 구는 지표와 z가 NaN이다.
    - z: Y > 0인 구로 perm_test(n_perm, seed)를 돌린 구별 z. ORACLE은 검정하지 않는다(NaN).
    """
    rows = []
    for ranker, s in _unit_scores(frame, scores, unit).items():
        tabs = gu_tables(frame, s, unit)
        pos = {g: t for g, t in tabs.items() if t["y"].sum() > 0}
        z = perm_test(pos, n_perm, seed)[0].set_index("gu")["z"].to_dict() if pos and ranker != ORACLE else {}
        for g, t in tabs.items():
            r = {"gu": g, "unit": unit, "input": inp, "ranker": ranker, "Y": int(t["y"].sum()), "n_units": int(len(t))}
            if r["Y"] > 0:
                x, c = capture_curve(t["n"], t["y"], t["s"])
                r.update({"aucc": aucc(x, c), **{k: capture_at(x, c, b) for k, b in CAP_COLS.items()},
                          "z": z.get(g, np.nan)})
            else:
                r.update({m: np.nan for m in (*METRICS, "z")})
            rows.append(r)
    return pd.DataFrame(rows, columns=BY_GU_COLS)


def capture_curves(frame: pd.DataFrame, scores: dict[str, np.ndarray], unit: str, *, inp: str,
                   gus: tuple[str, ...] | set[str] = ()) -> dict[tuple, tuple[np.ndarray, np.ndarray]]:
    """포착 곡선 {(scope, unit, input, ranker): (x, c)}.

    scope 'pooled9'는 Y > 0인 구 곡선의 기록 가중 평균(모든 꺾임점에서 정확하므로 면적 = summarize의 pooled9 aucc),
    gus의 각 구는 그 구 곡선이다.
    """
    out = {}
    for ranker, s in _unit_scores(frame, scores, unit).items():
        cur, w = {}, {}
        for g, t in gu_tables(frame, s, unit).items():
            if t["y"].sum() > 0:
                cur[g], w[g] = capture_curve(t["n"], t["y"], t["s"]), float(t["y"].sum())
        xs = np.unique(np.concatenate([x for x, _ in cur.values()]))
        wv = np.array([w[g] for g in cur])
        cs = np.array([np.interp(xs, *cur[g]) for g in cur])
        out[("pooled9", unit, inp, ranker)] = (xs, wv @ cs / wv.sum())
        out.update({(g, unit, inp, ranker): cur[g] for g in cur if g in gus})
    return out


def summarize(by_gu: pd.DataFrame) -> pd.DataFrame:
    """scope(SCOPES)별 요약. 묶음 키 unit, input, ranker. Y > 0인 구만 쓴다.

    pooled = Σ Y_g·m_g / Σ Y_g, mean = 구 단순 평균. 지표 열은 METRICS 중 입력에 있는 것만 쓴다. n_gu는 쓴 구 수다.
    """
    mets = [m for m in METRICS if m in by_gu.columns]
    rows = []
    for (unit, inp, ranker), t in by_gu.groupby(["unit", "input", "ranker"], sort=False):
        t = t[t["Y"] > 0]
        eun, rest = t[t["gu"] == EUNPYEONG], t[t["gu"] != EUNPYEONG]
        parts = {"pooled9": (t, True), "mean9": (t, False), "eunpyeong": (eun, False),
                 "excl_eunpyeong_pooled": (rest, True), "excl_eunpyeong_mean": (rest, False)}
        for scope, (p, weighted) in parts.items():
            r = {"scope": scope, "unit": unit, "input": inp, "ranker": ranker, "n_gu": int(len(p))}
            for m in mets:
                r[m] = (pooled(p[m], p["Y"]) if weighted else float(p[m].mean())) if len(p) else np.nan
            rows.append(r)
    return pd.DataFrame(rows, columns=["scope", "unit", "input", "ranker", "n_gu", *mets])


def need_for(n_gu_used: int) -> int:
    """지수 판정에 필요한 같은 방향 구 수 ceil(0.8 × 판정 구 수)(쟁점 5). 정수 연산으로 구한다."""
    return -(-4 * n_gu_used // 5)


def service_tables(frame: pd.DataFrame, scores_by_inp: dict[str, dict[str, np.ndarray]], service: str
                   ) -> dict[tuple[str, str], dict[str, pd.DataFrame]]:
    """decide에 넘길 서비스 모형의 구별 단위 표 {(unit, inp): {gu: (n, y, s)}}. Y > 0인 구만 넣는다."""
    return {(unit, inp): {g: t for g, t in gu_tables(frame, scores_by_inp[inp][service], unit).items()
                          if t["y"].sum() > 0}
            for unit in UNIT_KEYS for inp in scores_by_inp}


def decide(by_gu: pd.DataFrame, perm_tables: dict[tuple[str, str], dict[str, pd.DataFrame]],
           service: str | None = None) -> dict:
    """{unit: {inp: 판정}}. service가 없으면 service_model()을 쓴다.

    - perm_test(perm_tables[(unit, inp)], N_PERM, SEED): Z, p_perm, G, 구별 결과(per_gu, 비공개)
    - gu_used: 서비스 모형 행의 Y ≥ SIGN_MIN_RECORDS인 구(Y 내림차순). EXPECTED_GU_USED와 다르면 gu_used_note
    - signs_vs_random: sign(서비스 AUCC − 0.5), signs_vs_index[k]: sign(서비스 AUCC − k AUCC), k ∈ INDEX_RANKERS
    - need = ceil(0.8 × 판정 구 수), claims = perm.claims(p_perm, …, need=need)
    """
    service = service or service_model()
    out: dict = {}
    for (unit, inp), tables in perm_tables.items():
        per_gu, comb = perm_test(tables, N_PERM, SEED)
        b = by_gu[(by_gu["unit"] == unit) & (by_gu["input"] == inp)]
        wide = b.pivot(index="gu", columns="ranker", values="aucc")
        Y = b[b["ranker"] == service].set_index("gu")["Y"]
        T = per_gu.set_index("gu")["T"]
        if not np.allclose(T.to_numpy(float), wide.loc[T.index, service].to_numpy(float), rtol=0, atol=1e-12):
            raise ValueError(f"perm_test의 T가 by_gu의 {service} aucc와 다르다({unit}, {inp})")
        used = [g for g in sorted(Y.index, key=lambda g: (-Y[g], g)) if Y[g] >= SIGN_MIN_RECORDS]
        if not used:
            raise ValueError(f"기록 {SIGN_MIN_RECORDS}건 이상 구가 없어 판정할 수 없다({unit}, {inp})")
        need = need_for(len(used))
        svc = wide[service]
        signs_r = [int(np.sign(svc[g] - 0.5)) for g in used]
        signs_i = {k: [int(np.sign(svc[g] - wide.loc[g, k])) for g in used] for k in INDEX_RANKERS}
        note = None if set(used) == set(EXPECTED_GU_USED) else (
            f"계산한 판정 구 {used}가 v4 E1 기대 {list(EXPECTED_GU_USED)}와 다르다. 계산값을 쓴다")
        out.setdefault(unit, {})[inp] = {
            "service_model": service,
            "Z": float(comb["Z"]), "p_perm": float(comb["p_perm"]), "G": int(comb["G"]),
            "per_gu": [{k: (v if k == "gu" else float(v)) for k, v in r.items()} for r in per_gu.to_dict("records")],
            "gu_used": used, "gu_used_note": note, "n_gu_used": len(used), "need": need,
            "signs_vs_random": signs_r, "signs_vs_index": signs_i,
            "claims": claims(comb["p_perm"], signs_r, signs_i, alpha=ALPHA, need=need),
        }
    return out


# --- 서울 전체 필지 지표·E4 ---

def parcel_metrics(frame: pd.DataFrame, scores: dict[str, np.ndarray]) -> pd.DataFrame:
    """서울 전체 필지 지표(입력 b 점수를 넘긴다). ORACLE은 뺀다.

    열(PARCEL_COLS): ranker, auc, prauc, auc_rain60(rain_e1_2025 ≥ AUC_RAIN_MIN_MM 필지 안), rec05, prec05, rec10,
    prec10, rec20, prec20, oe(Σy/Σp̂, G1·L1만. 수준 배수), 참고 F1(f1_05, f1_10, f1_20).
    재현율은 필지 포착 곡선(동점 병합, D4)의 점검 비율 b 값, 정밀도 = 재현율 × Σy / (b × 필지 수)다.
    """
    y = frame["y"].to_numpy(int)
    N, Ysum = len(y), int(y.sum())
    m60 = frame["rain_e1_2025"].to_numpy(float) >= AUC_RAIN_MIN_MM
    rows = []
    for ranker, s in scores.items():
        if ranker == ORACLE:
            continue
        s = np.asarray(s, dtype=float)
        x, c = capture_curve(np.ones(N), y, s)
        r = {"ranker": ranker, "auc": float(roc_auc_score(y, s)), "prauc": float(average_precision_score(y, s)),
             "auc_rain60": float(roc_auc_score(y[m60], s[m60]))}
        for k, b in CAP_COLS.items():
            rec = capture_at(x, c, b)
            prec = rec * Ysum / (b * N)
            r[f"rec{k[3:]}"], r[f"prec{k[3:]}"] = rec, prec
            r[f"f1_{k[3:]}"] = 2 * rec * prec / (rec + prec) if rec + prec > 0 else 0.0
        r["oe"] = Ysum / float(s.sum()) if ranker in PROB_RANKERS else np.nan
        rows.append(r)
    return pd.DataFrame(rows, columns=PARCEL_COLS)


def _clopper_pearson(k: int, n: int, alpha: float = ALPHA) -> tuple[float, float]:
    """Clopper–Pearson 구간(probe/repeat_probe.py와 같은 식)."""
    lo = float(beta.ppf(alpha / 2, k, n - k + 1)) if k > 0 else 0.0
    hi = float(beta.ppf(1 - alpha / 2, k + 1, n - k)) if k < n else 1.0
    return lo, hi


def e4_rows_2025(frame: pd.DataFrame) -> pd.DataFrame:
    """E4 반복 침수 표의 2025 행(쟁점 1). 열은 Task 15 repeat_table과 같다: wave, thr, zone, pos, group, k, n, rate, lo, hi.

    zone = rain_panel_2025 ≥ thr인 필지 수, pos = 그중 2025 기록 수, group = 2022 기록 여부('y22=1'|'y22=0'),
    k/n = 그 group의 기록 수/필지 수, lo·hi = Clopper–Pearson 95% 구간. n == 0이면 rate·lo·hi는 NaN이다.
    가리지 않는다(쟁점 2: 지리 단위가 아니다).
    """
    y = frame["y"].to_numpy(int)
    prior = frame["y22"].to_numpy(int) == 1
    r = frame["rain_panel_2025"].to_numpy(float)
    rows = []
    for thr in E4_THRESHOLDS:
        zone = r >= thr
        for group, m in (("y22=1", prior), ("y22=0", ~prior)):
            mm = zone & m
            k, n = int(y[mm].sum()), int(mm.sum())
            lo, hi = _clopper_pearson(k, n) if n else (np.nan, np.nan)
            rows.append({"wave": EVENT_WAVE, "thr": thr, "zone": int(zone.sum()), "pos": int(y[zone].sum()),
                         "group": group, "k": k, "n": n, "rate": k / n if n else np.nan, "lo": lo, "hi": hi})
    return pd.DataFrame(rows, columns=E4_COLS)


def top5_2022(frame: pd.DataFrame) -> list[str]:
    """2022 기록 수 상위 5개 구(내림차순)."""
    return frame.groupby("gu")["y22"].sum().sort_values(ascending=False, kind="mergesort").index[:5].tolist()


def story_facts(frame: pd.DataFrame) -> dict:
    """계약 story.facts 일곱 키의 원값(가림 전, 서울 전체 기준)."""
    y = frame["y"].to_numpy(int)
    tot = int(y.sum())
    rec_gu = frame.groupby("gu")["y"].sum()
    in9 = frame["gu"].isin(FORECAST_GU).to_numpy()
    return {
        "rec2025_total": tot,
        "top5_2022_rec2025": int(rec_gu.reindex(top5_2022(frame), fill_value=0).sum()),
        "history_list_capture_2025": float(((y == 1) & (frame["h2024"].to_numpy(int) >= 1)).sum() / tot),
        "forecast9_n_p4": int(in9.sum()),
        "forecast9_n_dong": int(frame.loc[in9, "adm_cd2"].nunique()),
        "forecast9_share_2025": float(y[in9].sum() / tot),
        "eunpyeong_share_2025": float(rec_gu.get(EUNPYEONG, 0) / tot),
    }


# --- 공개·비공개 산출 ---

def public_by_gu(by_gu: pd.DataFrame) -> pd.DataFrame:
    """공개 구별 표: 기록 SIGN_MIN_RECORDS 이상 구만 남긴다(결정(메인 세션), D7). ORACLE은 요약에만 쓰므로 뺀다."""
    return by_gu[(by_gu["Y"] >= SIGN_MIN_RECORDS) & (by_gu["ranker"] != ORACLE)].reset_index(drop=True)


def public_summary(summary: pd.DataFrame) -> pd.DataFrame:
    """공개 요약: ORACLE 행은 PUBLIC_ORACLE_SCOPES(pooled9·mean9)에만 남긴다(판정 R54(b)). 다른 순위는 다섯 scope 그대로."""
    keep = (summary["ranker"] != ORACLE) | summary["scope"].isin(PUBLIC_ORACLE_SCOPES)
    return summary[keep].reset_index(drop=True)


def public_parcel(parcel: pd.DataFrame) -> pd.DataFrame:
    """공개 필지 지표: oe를 뺀 PUBLIC_PARCEL_COLS(판정 R53)."""
    return parcel[PUBLIC_PARCEL_COLS].reset_index(drop=True)


def public_tests(decisions: dict, shown: dict[str, set[str]]) -> dict:
    """공개 판정: 합친 Z·p_perm·G, 판정 구·판정 구 수·need·주, 부호, 판정 문장, 구별 z(shown[unit]의 구만)."""
    return {
        unit: {inp: {
            "service_model": d["service_model"], "Z": d["Z"], "p_perm": d["p_perm"], "G": d["G"],
            "gu_used": d["gu_used"], "n_gu_used": d["n_gu_used"], "need": d["need"], "gu_used_note": d["gu_used_note"],
            "z_by_gu": {r["gu"]: r["z"] for r in d["per_gu"] if r["gu"] in shown.get(unit, set())},
            "signs_vs_random": d["signs_vs_random"], "signs_vs_index": d["signs_vs_index"], "claims": d["claims"],
        } for inp, d in by_inp.items()}
        for unit, by_inp in decisions.items()
    }


_TESTS_METHOD = ("구 안 순열 검정: 구마다 단위 순서를 무작위로 섞어 포착 곡선 면적의 귀무 분포를 얻고 구별 z를 구한다. "
                 "합친 Z = Σ z / √G(기록이 있는 구 G개), p_perm은 같은 회차 합의 순열 분포로 구한다. "
                 f"부호는 기록 {SIGN_MIN_RECORDS}건 이상 구(판정 구)에서 서비스 모형 면적 − 0.5(무작위), "
                 "서비스 모형 면적 − 지수 면적(L0, I1)으로 센다. "
                 f"'무작위보다 낫다'는 p_perm < {ALPHA}이고 + 부호가 과반일 때, 지수 문장은 같은 방향 구가 "
                 "need = ceil(0.8 × 판정 구 수)개 이상일 때 쓴다. 해석은 기록과의 연관이다")


def _tests_doc(results: dict) -> dict:
    return {"method": _TESTS_METHOD, "n_perm": N_PERM, "seed": SEED, "alpha": ALPHA,
            "sign_min_records": SIGN_MIN_RECORDS, "results": results}


def curve_records(curves: dict[tuple, tuple[np.ndarray, np.ndarray]]) -> list[dict]:
    """키 (scope, unit, input, ranker)의 곡선을 5% 격자 21점(resample_curve)으로 바꾼 레코드. ORACLE은 넣지 않는다."""
    budget = [round(float(b), 2) for b in _GRID]
    return [{"scope": sc, "unit": u, "input": i, "ranker": r, "budget": budget,
             "capture": [round(float(v), 6) for v in resample_curve(x, c)]}
            for (sc, u, i, r), (x, c) in curves.items() if r != ORACLE]


def export_public(by_gu: pd.DataFrame, summary: pd.DataFrame, parcel: pd.DataFrame,
                  curves: dict[tuple, tuple[np.ndarray, np.ndarray]], decisions: dict, out: Path) -> list[Path]:
    """공개 집합 S1(PUBLIC_FILES)을 폴더 out에 쓰고 경로 목록을 돌려준다. rep('e1')로는 publish가 옮긴다.

    by_gu.csv = public_by_gu, summary.csv = public_summary(다섯 scope, 두 단위, ORACLE은 pooled9·mean9만),
    parcel_2025.csv = public_parcel(DENS 포함, oe 없음),
    curves.json = pooled9와 기록 SIGN_MIN_RECORDS 이상 구(단위마다 by_gu의 Y)의 곡선(curve_records, ORACLE 없음),
    tests.json = public_tests(+ 방법 설명).
    """
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    pub = public_by_gu(by_gu)
    shown = {u: set(t["gu"]) for u, t in pub.groupby("unit")}
    paths = {n: out / n for n in PUBLIC_FILES}
    for name, t in (("by_gu.csv", pub), ("summary.csv", public_summary(summary)), ("parcel_2025.csv", public_parcel(parcel))):
        t.to_csv(paths[name], index=False, encoding="utf-8", float_format="%.6f")
    keep = {k: v for k, v in curves.items() if k[0] == "pooled9" or k[0] in shown.get(k[1], set())}
    paths["curves.json"].write_text(json.dumps(curve_records(keep), ensure_ascii=False, indent=1), encoding="utf-8")
    paths["tests.json"].write_text(json.dumps(_tests_doc(public_tests(decisions, shown)), ensure_ascii=False, indent=2,
                                              allow_nan=False), encoding="utf-8")
    return list(paths.values())


def public_problems(out: Path, allow_extra: tuple[str, ...] = ()) -> list[str]:
    """폴더 out의 공개 파일이 S1과 정확히 같은지 검사해 어긋난 점을 돌려준다(빈 목록이면 통과).

    파일 집합(PUBLIC_FILES + allow_extra), 각 CSV 열 목록, by_gu의 Y ≥ SIGN_MIN_RECORDS·순위, summary의 scope·단위·순위와
    ORACLE scope(PUBLIC_ORACLE_SCOPES만), parcel 열(PUBLIC_PARCEL_COLS, oe 없음)·순위(DENS 포함),
    curves.json 레코드 키·21점 격자·ORACLE 부재·scope(pooled9 또는 by_gu의 구),
    tests.json 최상위·결과 키, 구별 z·판정 구 = by_gu의 구, need = need_for(판정 구 수), 식별자(unit_id·pnu) 부재.
    """
    out = Path(out)
    names = {f.name for f in out.iterdir() if f.is_file()} - set(allow_extra)
    if names != set(PUBLIC_FILES):
        return [f"파일 {sorted(names)} != {sorted(PUBLIC_FILES)}"]
    p: list[str] = []
    ok_rank = {i: set(r) for i, r in RANKERS_BY_INPUT.items()}
    bg = pd.read_csv(out / "by_gu.csv", encoding="utf-8")
    if list(bg.columns) != BY_GU_COLS:
        p.append(f"by_gu.csv 열 {list(bg.columns)}")
    else:
        if not (bg["Y"] >= SIGN_MIN_RECORDS).all():
            p.append(f"by_gu.csv에 기록 {SIGN_MIN_RECORDS}건 미만 구")
        if set(bg["unit"]) != set(UNIT_KEYS) or set(bg["input"]) != set(INPUTS):
            p.append("by_gu.csv 단위·입력")
        if any(r not in ok_rank.get(i, set()) for i, r in zip(bg["input"], bg["ranker"])):
            p.append("by_gu.csv 순위(ORACLE 또는 미허용)")
    shown = {u: set(bg.loc[bg["unit"] == u, "gu"]) for u in UNIT_KEYS} if "gu" in bg else {}
    sm = pd.read_csv(out / "summary.csv", encoding="utf-8")
    if list(sm.columns) != SUMMARY_COLS:
        p.append(f"summary.csv 열 {list(sm.columns)}")
    elif (set(sm["scope"]) != set(SCOPES) or set(sm["unit"]) != set(UNIT_KEYS)
          or any(r not in ok_rank.get(i, set()) | {ORACLE} for i, r in zip(sm["input"], sm["ranker"]))):
        p.append("summary.csv scope·단위·순위")
    elif not set(sm.loc[sm["ranker"] == ORACLE, "scope"]) <= set(PUBLIC_ORACLE_SCOPES):
        p.append(f"summary.csv ORACLE이 {list(PUBLIC_ORACLE_SCOPES)} 밖 scope에 있다(판정 R54(b))")
    pc = pd.read_csv(out / "parcel_2025.csv", encoding="utf-8")
    if list(pc.columns) != PUBLIC_PARCEL_COLS or set(pc["ranker"]) != ok_rank["b"]:
        p.append(f"parcel_2025.csv 열·순위 {list(pc.columns)} {list(pc.get('ranker', []))}")
    budget = [round(float(b), 2) for b in _GRID]
    for r in json.loads((out / "curves.json").read_text(encoding="utf-8")):
        if (set(r) != CURVE_KEYS or r["budget"] != budget or len(r["capture"]) != len(budget)
                or r["ranker"] not in ok_rank.get(r["input"], set())
                or not (r["scope"] == "pooled9" or r["scope"] in shown.get(r["unit"], set()))):
            p.append(f"curves.json 레코드 {r.get('scope')}/{r.get('unit')}/{r.get('input')}/{r.get('ranker')}")
            break
    tj = json.loads((out / "tests.json").read_text(encoding="utf-8"))
    if set(tj) != TESTS_KEYS or set(tj["results"]) != set(UNIT_KEYS):
        p.append(f"tests.json 최상위 키 {sorted(tj)}")
    else:
        for u, by in tj["results"].items():
            if set(by) != set(INPUTS):
                p.append(f"tests.json {u} 입력 {sorted(by)}")
            for i, d in by.items():
                if (set(d) != TEST_RESULT_KEYS or set(d["z_by_gu"]) != shown.get(u, set())
                        or set(d["gu_used"]) != shown.get(u, set()) or d["n_gu_used"] != len(d["gu_used"])
                        or d["need"] != need_for(d["n_gu_used"]) or set(d["claims"]) != {"random", *INDEX_RANKERS}):
                    p.append(f"tests.json {u}/{i} 결과 키·판정 구·need")
    for n in PUBLIC_FILES:
        text = (out / n).read_text(encoding="utf-8").lower()
        if "unit_id" in text or "pnu" in text:
            p.append(f"{n}에 식별자 문자열")
    return p


def publish(staged: Path) -> list[Path]:
    """staged 폴더의 공개 파일을 public_problems로 검사하고, 통과할 때만 rep('e1')로 옮긴다(같은 이름은 바꿔 쓴다)."""
    problems = public_problems(staged)
    if problems:
        raise ValueError(f"공개 집합 S1 검사 실패: {problems}")
    dest = rep("e1")
    moved = []
    for n in PUBLIC_FILES:
        target = dest / n
        Path(staged, n).replace(target)
        moved.append(target)
    return moved


def _rankings(frame: pd.DataFrame, scores_by_inp: dict[str, dict[str, np.ndarray]]) -> pd.DataFrame:
    """예보 9개 구 적격 단위의 단위 점수(필지 점수 평균): sgg, unit, unit_key, input, ranker, score. ORACLE은 뺀다."""
    parts = []
    for unit, keys in UNIT_KEYS.items():
        for inp, scores in scores_by_inp.items():
            for ranker, s in _unit_scores(frame, scores, unit).items():
                if ranker == ORACLE:
                    continue
                for t in gu_tables(frame, s, unit).values():
                    parts.append(pd.DataFrame({"sgg": t["sgg"].astype(str).to_numpy(), "unit": unit,
                                               "unit_key": t[keys[-1]].astype(str).to_numpy(), "input": inp,
                                               "ranker": ranker, "score": t["s"].to_numpy(float)}))
    return pd.concat(parts, ignore_index=True)


def export_private(frame: pd.DataFrame, scores_by_inp: dict[str, dict[str, np.ndarray]], facts: dict,
                   by_gu: pd.DataFrame, summary: pd.DataFrame, parcel: pd.DataFrame,
                   curves: dict[tuple, tuple[np.ndarray, np.ndarray]], decisions: dict) -> list[Path]:
    """비공개 산출(proc).

    - e1_dong_2025.parquet(모든 동 adm_cd2, sgg, n_p4, rec2025), e1_rankings.parquet, e1_story_facts.json(가림 전 원값).
      구 합계와 가림은 Task 13이 Task 12 함수로 계산한다.
    - proc('e1', ...): 공개 표의 전체판 사본 — by_gu.csv(9개 구 전부, ORACLE 포함), summary.csv, parcel_2025.csv,
      curves.json(기록이 있는 모든 구), tests.json(모든 구의 구별 결과 per_gu 포함)
    """
    dong = (frame.groupby(["adm_cd2", "sgg"], as_index=False)
            .agg(n_p4=("y", "size"), rec2025=("y", "sum")))
    dong = dong.astype({"adm_cd2": str, "sgg": str, "n_p4": int, "rec2025": int})
    paths = [proc("e1_dong_2025.parquet"), proc("e1_rankings.parquet"), proc("e1_story_facts.json")]
    dong.to_parquet(paths[0], index=False)
    _rankings(frame, scores_by_inp).to_parquet(paths[1], index=False)
    paths[2].write_text(json.dumps(facts, ensure_ascii=False, indent=2), encoding="utf-8")
    full = {n: proc("e1", n) for n in ("by_gu.csv", "summary.csv", "parcel_2025.csv", "curves.json", "tests.json")}
    for name, t in (("by_gu.csv", by_gu), ("summary.csv", summary), ("parcel_2025.csv", parcel)):
        t.to_csv(full[name], index=False, encoding="utf-8", float_format="%.6f")
    full["curves.json"].write_text(json.dumps(curve_records(curves), ensure_ascii=False, indent=1), encoding="utf-8")
    full["tests.json"].write_text(json.dumps(_tests_doc(decisions), ensure_ascii=False, indent=2, allow_nan=False),
                                  encoding="utf-8")
    return [*paths, *full.values()]
