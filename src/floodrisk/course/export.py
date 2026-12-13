"""웹 데이터 계약 v1.3 파일 작성(web/data/의 작성자, D16), 순위 일치 검사, 기록 가림 범위 검사.

- web/data/에서 이 모듈이 쓰지 않는 생성물은 둘뿐이다(예보 Task 1·6): web/data/rain_rate.json(scripts/course/c14_rain_rate.py,
  강우 구간별 과거 기록 비율), web/data/kma_grids.json(scripts/course/c15_kma_grids.py, 기상청 예보 격자 중심. c06이 쓴 cells/를 읽는다).
  write_all은 두 파일을 지우거나 고치지 않는다.

- 계약: 모든 JSON 최상위에 "contract"(쟁점 3, F10), UTF-8(BOM 없음), ensure_ascii=False, separators=(',', ':').
  1.2는 칸에 n_p4를 더하고 cell_info/{gu}.json(칸 소재지 라벨·구역 조건, rep('web', 'cell_info.csv'))을 더했다.
  1.3은 cell_info 구역에 조건별 몫 why(정수 6개, rep('web', 'cell_why.csv') = c17, floodrisk.course.why)를 더했다.
  파일마다의 contract 값은 contract_for: 자료 묶음 판인 meta.json과 꼴이 1.3에서 바뀐 cell_info/는 CONTRACT(1.3), 나머지 파일은
  1.2 꼴 그대로라 CONTRACT_BASE(1.2)를 그대로 싣는다(칸 파일 cells/*.json 바이트가 바뀌지 않는다). 화면은 meta의 1.x만 본다.
- 값 정밀도: idx·preset_idx 유효숫자 4자리(round_sig), 강우 소수 1자리, ll 소수 5자리.
- 공개 파일에는 절대 p̂·P_ref·예상 건수·필지 식별자를 쓰지 않는다. 칸에는 P4 필지 수 n_p4(정수 ≥ 5)만 싣고 기록 수는 쓰지 않는다(V4).
- 상류 열 이름은 여기서 계약 키로 바꾼다(판정 R11): rec2025 → records 값, n → n_p4, pre_p2022 → preset_idx.p2022,
  rain_p2022 → rain.p2022, lat·lng → ll, E1 by_gu의 Y → n_rec("기록 수").
- E1 evidence에는 oe(Σy/Σp̂)를 싣지 않고(판정 R53), ORACLE 요약 행은 pooled9·mean9에만 싣는다(판정 R54(b)).
- 기록 수(records.json)는 Task 12 mask_records로 가린 뒤 범위 검사(판정 R49, bounds_exposed)로 더 가린다.
- 순위 일치(Review Focus 1): 2025 실황 프리셋 동 순서 = E1 입력 (b) 순서, 60mm 균일 idx 순서 = 입력 (a) 순서.
- 구·서울 평균은 공개 동(P4 30필지 이상)으로만 구한다(쟁점 9). 빠지는 동·필지 수를
  reports/course/data/excluded_small_dong.json에 쓴다(판정 R16).
"""
from __future__ import annotations

import json
import math
import shutil
from datetime import date
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
import shapely.geometry
from pyproj import Transformer

from floodrisk.config import CELL_M, CRS
from floodrisk.course import data, features, indicators, why
from floodrisk.course.disclosure import (
    MASK_SECONDARY, MASK_SMALL, _donor, _known_fallback, mask_records, mask_value, recoverable_cells,
)
from floodrisk.course.e3 import PERM_REPEATS
from floodrisk.course.models import FEATURES
from floodrisk.course.scenario import K60, LEVEL_COLS
from floodrisk.course.settings import (
    CELL_MIN_P4, CLAIM_GU_2022, DONG_MIN_P4, FORECAST_GU, LISA_PERM, MASK_RANGE, PRESETS, RAIN_FIXED, RAIN_GRID,
    SHAP_NEG_N, SIGN_MIN_RECORDS, STRATA_MIN_POS, VAL22_MIN_POS, proc, rep,
)

CONTRACT = "1.3"                                               # 자료 묶음 판(meta.json, 화면 data.js가 읽는다)과 cell_info 꼴 판
CONTRACT_BASE = "1.2"                                          # 1.3에서 꼴이 바뀌지 않은 파일의 판(c14 rain_rate·c15 kma_grids도 1.2)
PRESET_IDS: tuple[str, ...] = tuple(PRESETS)                   # ('p2022', 'p2025')
PRESET_LABELS: dict[str, str] = {"p2022": "2022.8.8 실황", "p2025": "2025.8.13 실황"}
I60: int = LEVEL_COLS.index(K60)                               # idx[10] = 60mm
N_TOTAL_P4 = 207_142
SEOUL_DONGS, N_GU = 426, 25
TOL_M = 10.0                                                   # 경계 단순화 허용치(m, EPSG:5179)
EVENT_WAVE = 2025
TRAIN_WAVES: tuple[int, ...] = data.TRAIN_WAVES
CURVE_GRID = np.linspace(0.0, 1.0, 21)
FORBIDDEN_KEYS = frozenset({"pnu", "unit_id", "x", "y", "yy", "p_hat", "prob", "n_flood", "expected", "count"})
FACT_KEYS: tuple[str, ...] = ("rec2025_total", "forecast9_share_2025", "top5_2022_rec2025", "history_list_capture_2025",
                              "eunpyeong_share_2025", "forecast9_n_dong", "forecast9_n_p4")
RECORD_FACTS = frozenset({"rec2025_total", "top5_2022_rec2025"})   # 기록 수 키는 mask_value를 거친다
MODEL_LABELS = {"G1": "단조·강우 가법 LightGBM(G1)", "L1": "가법 로지스틱(L1)"}
ATTRIBUTION: tuple[str, ...] = (
    "FABDEM(CC BY-NC-SA 4.0, Hawker et al. 2022)",
    "행정동 경계(vuski/admdongkor ver20220701)",
    "서울 열린데이터광장",
    "배경지도: © OpenStreetMap contributors",
)
CRS_TEXT = "좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)"   # 고정 문장(web/index.html #crs와 같다)
MAX_EXTRA_MASKS = 1000                                          # 판정 R49 추가 가림 상한(사건당)
RAIN_HIGH_MM = 80.0                                             # E2 한계 문장: 이 값을 넘는 rain60에서 나온 기록의 사건·구
# 계약 크기 예산(바이트, 1 KB = 1000 B, tests/web/contract.js BUDGETS와 같은 값). 쓰기 전에 메모리에서 본다
KB, MIB = 1000, 1024 * 1024
HARD_LIMIT = 25 * MIB                                           # 모든 파일 25 MiB 미만(Cloudflare Pages)
BUDGETS: dict[str, int] = {"meta.json": 10 * KB, "dong.geojson": 300 * KB, "gu.geojson": 100 * KB,
                           "dong_table.json": 250 * KB, "records.json": 60 * KB, "story.json": 10 * KB,
                           "indicators.json": 20 * KB}
CELL_FILE_BUDGET, CELLS_TOTAL_BUDGET = 300 * KB, 4000 * KB
CELL_INFO_FILE_BUDGET, CELL_INFO_TOTAL_BUDGET = 200 * KB, 2500 * KB
EVIDENCE_BUDGET, FIGURE_BUDGET, FIRST_SCREEN_BUDGET = 100 * KB, 400 * KB, 700 * KB
CELL_INFO_KEYS: tuple[str, ...] = ("road", "bjd", "units", "elev_m", "slope_deg", "apr_year", "grnd", "units_mean", "d1011_m")
CELL_INFO_INTS: tuple[str, ...] = ("units", "elev_m", "apr_year", "grnd", "units_mean", "d1011_m")
CELL_INFO_WHY = "why"                                          # 계약 1.3 선택 키: 구역 조건 몫 정수 6개(why.WHY_ORDER 순서), CELL_INFO_KEYS 뒤
FIRST_SCREEN: tuple[str, ...] = ("meta.json", "dong.geojson", "gu.geojson", "dong_table.json", "records.json", "story.json")

_TO_LL = Transformer.from_crs(CRS, "EPSG:4326", always_xy=True)


def contract_for(rel: str) -> str:
    """out(web/data) 기준 상대 경로(또는 파일 이름) 파일의 contract 값: meta.json·cell_info/는 CONTRACT, 나머지는 CONTRACT_BASE."""
    return CONTRACT if rel == "meta.json" or rel.startswith("cell_info/") else CONTRACT_BASE


def budget_for(rel: str) -> int | None:
    """out(web/data) 기준 상대 경로의 파일별 예산. 그림은 '../assets/fig/<이름>'. 예산이 없으면 None."""
    if rel in BUDGETS:
        return BUDGETS[rel]
    if rel.startswith("cells/"):
        return CELL_FILE_BUDGET
    if rel.startswith("cell_info/"):
        return CELL_INFO_FILE_BUDGET
    if rel.startswith("evidence/"):
        return EVIDENCE_BUDGET
    if rel.startswith("../assets/fig/"):
        return FIGURE_BUDGET
    return None


def budget_problems(sizes: dict[str, int]) -> list[str]:
    """{상대 경로: 바이트}의 계약 크기 예산 위반(파일별, 25 MiB, 칸 합계, cell_info 합계, 첫 화면 합계). 빈 목록이면 통과."""
    out = [f"{r} {b} ≥ 25 MiB" for r, b in sizes.items() if b >= HARD_LIMIT]
    out += [f"{r} {b} > {budget_for(r)}" for r, b in sizes.items() if budget_for(r) is not None and b > budget_for(r)]
    cells = sum(b for r, b in sizes.items() if r.startswith("cells/"))
    info = sum(b for r, b in sizes.items() if r.startswith("cell_info/"))
    first = sum(sizes.get(r, 0) for r in FIRST_SCREEN)
    if cells > CELLS_TOTAL_BUDGET:
        out.append(f"cells 합계 {cells} > {CELLS_TOTAL_BUDGET}")
    if info > CELL_INFO_TOTAL_BUDGET:
        out.append(f"cell_info 합계 {info} > {CELL_INFO_TOTAL_BUDGET}")
    if first > FIRST_SCREEN_BUDGET:
        out.append(f"첫 화면 합계 {first} > {FIRST_SCREEN_BUDGET}")
    return out


# --- 값 다듬기 ---

def round_sig(x: float | np.ndarray, k: int = 4) -> float | list[float]:
    """유효숫자 k자리 반올림. 배열(목록)이면 1차원 float 목록을 돌려준다. 유한하지 않은 값은 ValueError."""
    if isinstance(x, (np.ndarray, list, tuple)):
        return [round_sig(float(v), k) for v in np.asarray(x, dtype=float).ravel()]
    v = float(x)
    if not math.isfinite(v):
        raise ValueError(f"round_sig: 유한하지 않은 값 {v}")
    if v == 0.0:
        return 0.0
    return round(v, k - 1 - math.floor(math.log10(abs(v))))


def _ll(lat: float, lng: float) -> list[float]:
    return [round(float(lat), 5), round(float(lng), 5)]


def _series(r: dict) -> dict:
    """한 단위의 idx·preset_idx·rain 계약 값(입력 열 k0…k22, pre_p…, rain_p…)."""
    return {
        "idx": round_sig(np.array([r[k] for k in LEVEL_COLS], dtype=float)),
        "preset_idx": {p: round_sig(r[f"pre_{p}"]) for p in PRESET_IDS},
        "rain": {p: round(float(r[f"rain_{p}"]), 1) for p in PRESET_IDS},
    }


# --- 동·칸 표 ---

def dong_rows(t: pd.DataFrame) -> list[dict]:
    """동 표 합본 → 계약 dong_table.dongs(n_p4 < DONG_MIN_P4인 동은 뺀다, adm_cd2 오름차순)."""
    need = ["adm_cd2", "sgg", "dong", "n_p4", "area_km2", "lat", "lng", *LEVEL_COLS,
            *(f"pre_{p}" for p in PRESET_IDS), *(f"rain_{p}" for p in PRESET_IDS), "p65", "pbasic", "top_p65", "top_pbasic"]
    if missing := [c for c in need if c not in t.columns]:
        raise ValueError(f"dong_rows: 열이 없다 {missing}")
    keep = t[t["n_p4"] >= DONG_MIN_P4].sort_values("adm_cd2")
    return [{
        "adm_cd2": str(r["adm_cd2"]), "gu_cd": str(r["sgg"]), "dong": str(r["dong"]), "n_p4": int(r["n_p4"]),
        "area_km2": round_sig(r["area_km2"]), "ll": _ll(r["lat"], r["lng"]), **_series(r),
        "p65": round_sig(r["p65"]), "pbasic": round_sig(r["pbasic"]),
        "top_p65": bool(r["top_p65"]), "top_pbasic": bool(r["top_pbasic"]),
    } for r in keep.to_dict("records")]


def cell_rows(t: pd.DataFrame, shown: set[str]) -> dict[str, list[dict]]:
    """칸 표 → {gu_cd: 계약 cells}. n ≥ CELL_MIN_P4이고 다수 동 adm_cd2 ∈ shown인 칸만.

    키는 정확히 일곱 개(V4, 계약 1.2): id, dong, ll, idx, preset_idx, rain, n_p4(칸 P4 필지 수 = 입력 열 n, 정수).
    """
    keep = t[(t["n"] >= CELL_MIN_P4) & t["adm_cd2"].isin(set(shown))].sort_values(["sgg", "cell_id"])
    out: dict[str, list[dict]] = {}
    for r in keep.to_dict("records"):
        out.setdefault(str(r["sgg"]), []).append(
            {"id": str(r["cell_id"]), "dong": str(r["adm_cd2"]), "ll": _ll(r["lat"], r["lng"]), **_series(r),
             "n_p4": int(r["n"])})
    return out


def read_cell_info(p: Path) -> pd.DataFrame:
    """c11이 쓴 rep('web', 'cell_info.csv'): gu_cd·id·road·bjd는 문자열(빈 칸은 빈 문자열), 나머지는 숫자."""
    return pd.read_csv(p, encoding="utf-8", dtype={"gu_cd": str, "id": str, "road": str, "bjd": str}, keep_default_na=False)


def read_cell_why(p: Path) -> pd.DataFrame:
    """c17이 쓴 rep('web', 'cell_why.csv')(열 why.OUT_COLS = gu_cd, cell_id, why_0…why_5). gu_cd·cell_id는 문자열, why는 정수.

    파일이 없으면 FileNotFoundError(c17을 먼저 실행), 열이 다르거나 why가 정수가 아니면 ValueError.
    """
    if not Path(p).exists():
        raise FileNotFoundError("reports/course/web/cell_why.csv가 없다: scripts/course/c17_cell_why.py를 먼저 실행한다")
    t = pd.read_csv(p, encoding="utf-8", dtype={"gu_cd": str, "cell_id": str})
    if list(t.columns) != list(why.OUT_COLS):
        raise ValueError(f"read_cell_why: 열이 {list(why.OUT_COLS)}가 아니다: {list(t.columns)}")
    if not all(pd.api.types.is_integer_dtype(t[c]) for c in why.WHY_COLS):
        raise ValueError("read_cell_why: why 열이 정수가 아니다")
    return t


def cell_info_docs(info: pd.DataFrame, cells: dict[str, list[dict]], why_table: pd.DataFrame | None = None) -> dict[str, dict]:
    """cell_info 표(열 gu_cd, id, *CELL_INFO_KEYS) → {gu_cd: 계약 cell_info 본문 {"gu_cd", "cells": {id: {CELL_INFO_KEYS[, why]}}}}.

    구마다 id 집합이 칸 파일(cell_rows 결과)과 같아야 한다(V13). 다르면 ValueError. road·bjd의 빈 값은 null,
    CELL_INFO_INTS는 정수, slope_deg는 소수 1자리. 칸 순서는 칸 파일과 같다.
    why_table(read_cell_why 결과)을 넘기면 구역마다 CELL_INFO_KEYS 뒤에 why(파이썬 정수 6개 목록, 계약 1.3)를 싣는다.
    why_table의 (gu_cd, cell_id) 집합도 칸 파일과 같아야 하고(빠짐·남음·중복이면 ValueError), 넘기지 않으면 1.2 꼴 그대로다.
    """
    if missing := [c for c in ("gu_cd", "id", *CELL_INFO_KEYS) if c not in info.columns]:
        raise ValueError(f"cell_info_docs: 열이 없다 {missing}")
    if info.duplicated(["gu_cd", "id"]).any():
        raise ValueError("cell_info_docs: 같은 (gu_cd, id)가 두 번 있다")
    want = {(g, c["id"]) for g, cs in cells.items() for c in cs}
    have = set(zip(info["gu_cd"].astype(str), info["id"].astype(str)))
    if want != have:
        raise ValueError(f"cell_info_docs: 칸 파일과 칸이 다르다(표에 없음 {len(want - have)}개, 표에만 있음 {len(have - want)}개)")
    shares: dict[tuple[str, str], list[int]] | None = None
    if why_table is not None:
        keys = list(zip(why_table["gu_cd"].astype(str), why_table["cell_id"].astype(str)))
        if len(set(keys)) != len(keys) or set(keys) != want:
            raise ValueError(f"cell_info_docs: why 표 구역이 칸 파일과 다르다(표에 없음 {len(want - set(keys))}개, "
                             f"표에만 있음 {len(set(keys) - want)}개, 중복 {len(keys) - len(set(keys))}개)")
        shares = {k: [int(v) for v in row] for k, row in zip(keys, why_table[list(why.WHY_COLS)].to_numpy())}

    def text(v) -> str | None:
        return None if v is None or (isinstance(v, float) and math.isnan(v)) or str(v) == "" else str(v)

    rows = {(str(r["gu_cd"]), str(r["id"])): r for r in info.to_dict("records")}
    out: dict[str, dict] = {}
    for g, cs in cells.items():
        body = {}
        for c in cs:
            r = rows[(g, c["id"])]
            body[c["id"]] = {"road": text(r["road"]), "bjd": text(r["bjd"]),
                             **{k: (int(r[k]) if k in CELL_INFO_INTS else round(float(r[k]), 1))
                                for k in CELL_INFO_KEYS[2:]},
                             **({CELL_INFO_WHY: shares[(g, c["id"])]} if shares is not None else {})}
        out[g] = {"gu_cd": g, "cells": body}
    return out


def curve_series(rec: dict) -> dict:
    """rep('e1', 'curves.json') 레코드 → 계약 series {label: ranker, points: [[budget, capture] × 21]}."""
    b, c = np.asarray(rec["budget"], dtype=float), np.asarray(rec["capture"], dtype=float)
    if b.shape != CURVE_GRID.shape or c.shape != CURVE_GRID.shape or not np.allclose(b, CURVE_GRID, atol=1e-9):
        raise ValueError(f"curve_series: 21점 5% 격자가 아니다 ({rec.get('ranker')})")
    return {"label": str(rec["ranker"]),
            "points": [[round(float(x), 2), round(float(y), 4)] for x, y in zip(CURVE_GRID, c)]}


# --- 순위 일치(Review Focus 1) ---

_RANK_VALUE = {"a": lambda d: d["idx"][I60], "b": lambda d: d["preset_idx"]["p2025"]}


def check_rank_consistency(table: dict, rankings: pd.DataFrame, service: str) -> list[str]:
    """계약 dong_table의 구 안 동 순서가 E1 순위(unit='dong', ranker=service)와 같은지 본다. 빈 목록이면 통과.

    입력 a는 idx[10](60mm 균일), b는 preset_idx['p2025']로 비교한다. E1 점수 내림차순으로 놓았을 때 계약 값이
    늘지 않아야 한다. 반올림 뒤 값이 같은 동끼리 자리가 바뀐 것만 허용한다(E1 점수가 같은 동 묶음 안 순서는 묻지 않는다).
    rankings에 있는 구의 동 집합이 dong_table의 그 구 동 집합과 다르면 그것도 위반이다.
    """
    dongs = {str(d["adm_cd2"]): d for d in table["dongs"]}
    rk = rankings[(rankings["unit"] == "dong") & (rankings["ranker"] == service)]
    if rk.empty:
        return [f"E1 순위에 unit='dong', ranker={service!r} 행이 없다"]
    errs: list[str] = []
    for (inp, sgg), g in rk.groupby(["input", "sgg"], sort=True):
        if inp not in _RANK_VALUE:
            errs.append(f"{sgg} 입력 {inp}: 비교할 계약 값이 없다")
            continue
        keys = [str(k) for k in g["unit_key"]]
        in_gu = {a for a, d in dongs.items() if str(d["gu_cd"]) == str(sgg)}
        if missing := sorted(set(keys) - set(dongs)):
            errs.append(f"{sgg} 입력 {inp}: E1 동 {missing}이 dong_table에 없다")
        if extra := sorted(in_gu - set(keys)):
            errs.append(f"{sgg} 입력 {inp}: dong_table 동 {extra}이 E1 순위에 없다")
        sub = g[[k in dongs for k in keys]].assign(v=lambda s: [_RANK_VALUE[inp](dongs[str(k)]) for k in s["unit_key"]])
        sub = sub.sort_values("score", ascending=False, kind="mergesort")
        blocks = [b["v"].to_numpy(float) for _, b in sub.groupby("score", sort=False)]
        bad = sum(1 for hi, lo in zip(blocks, blocks[1:]) if hi.min() < lo.max())
        if bad:
            errs.append(f"{sgg} 입력 {inp}: E1 순위와 계약 값 순서가 인접 {bad}곳에서 어긋난다(반올림 동률 밖)")
    return errs


# --- 기록 가림 범위 검사(판정 R49) ---

def _interval(v: int | str, code: str, floor5: set[str] | frozenset[str], cap: int) -> tuple[int, int]:
    """표시 값의 범위. "1–4" = [1, 4], "가림" = [5, cap](5 이상 기증·가린 합계, floor5) 또는 [0, cap], 정수는 그 값."""
    if not isinstance(v, str):
        return int(v), int(v)
    if v == MASK_SMALL:
        return MASK_RANGE[0], MASK_RANGE[1]
    if v == MASK_SECONDARY:
        return (MASK_RANGE[1] + 1 if code in floor5 else 0), cap
    raise ValueError(f"알 수 없는 표시 값 {v!r}")


def bounds_exposed(seoul_total: int, gu: dict[str, int | str], dong: dict[str, dict[str, int | str]],
                   hidden_by_gu: dict[str, set[str] | frozenset[str]], known_totals: dict[str, int],
                   floor5: set[str] | frozenset[str],
                   public_sums: dict[str, int] | None = None) -> list[tuple[str, str, str]]:
    """한 사건의 공개 값에서 범위를 써서 하나로 정해지는 가린 값 목록(판정 R49). 빈 목록이면 안전하다.

    seoul_total: 서울 참합계(다른 공개 파일에 있으므로 아는 값). gu: 구 코드 → 구 표시 값. dong: 구 코드 → {공개 동: 표시 값}.
    hidden_by_gu: 구 코드 → 비공개 동. known_totals: 다른 곳에 공개된 구 참합계. floor5: 참값이 5 이상인 "가림" 코드.
    public_sums: 구 코드 → 다른 곳에 공개된 그 구 공개 동 합(판정 R54(a), 2025 E1 by_gu 동 기록 수). 이 구는 공개 동 관계
      (공개 동 합 = 그 값, 비공개 동 항 없음)와 비공개 동 합 = 구 합계 − 그 값을 쓴다.
    범위: "1–4" ∈ [1, 4], "가림" ∈ [5, 서울 합계](floor5) 또는 [0, 서울 합계], 비공개 동 합 ≥ 0.
    관계 S(서울 = Σ 구)와 G(구 = Σ 공개 동 + Σ 비공개 동)는 나무 구조이고 정수 구간의 합은 구간이므로,
    구마다 가능한 합계 구간 A_g → 서울 관계로 좁힌 F_g → 구 안 미지값 구간을 차례로 구하면 정확하다.
    정해진다고 보는 것: 가린 구 합계(그 구 관계만으로 정해지면 (g, 'gu', g), 서울 관계로 정해지면 ('seoul', 'gu', g)),
    가린 공개 동 (g, 'dong', d), 비공개 동 하나의 값이 1–4로 정해지는 경우 (g, 'hidden', h).
    순서는 관계 S, 구 코드 오름차순의 G(합계, 동 키 오름차순, 비공개 동)다. 값이 서로 맞지 않으면 ValueError.
    """
    S = int(seoul_total)
    public_sums = public_sums or {}
    A: dict[str, tuple[int, int]] = {}
    parts: dict[str, tuple[int, list[tuple[str | None, int, int]], list[str]]] = {}
    for g in sorted(gu):
        vals = dong.get(g, {})
        P = sum(int(v) for v in vals.values() if not isinstance(v, str))
        unk: list[tuple[str | None, int, int]] = [(d, *_interval(v, d, floor5, S))
                                                  for d, v in sorted(vals.items()) if isinstance(v, str)]
        hid = sorted(hidden_by_gu.get(g, ()))
        t = (int(known_totals[g]),) * 2 if g in known_totals else _interval(gu[g], g, floor5, S)
        if g in public_sums:                                   # 공개 동 합이 공개된 구: 공개 동 관계에 비공개 동 여유가 없다
            ps = int(public_sums[g])
            if not P + sum(u[1] for u in unk) <= ps <= P + sum(u[2] for u in unk):
                raise ValueError(f"bounds_exposed: 관계 {g}의 공개 동 값이 공개 동 합과 맞지 않는다")
            a = (max(t[0], ps), min(t[1], ps + (S if hid else 0)))
        else:
            if hid:
                unk.append((None, 0, S))
            a = (max(t[0], P + sum(u[1] for u in unk)), min(t[1], P + sum(u[2] for u in unk)))
        if a[0] > a[1]:
            raise ValueError(f"bounds_exposed: 관계 {g}의 값이 서로 맞지 않는다")
        A[g], parts[g] = a, (P, unk, hid)
    lo_all, hi_all = sum(a[0] for a in A.values()), sum(a[1] for a in A.values())
    if not lo_all <= S <= hi_all:
        raise ValueError(f"bounds_exposed: 서울 합계 {S}가 구 범위 [{lo_all}, {hi_all}]와 맞지 않는다")
    seoul_items: list[tuple[str, str, str]] = []
    gu_items: list[tuple[str, str, str]] = []
    for g, a in A.items():
        f = (max(a[0], S - (hi_all - a[1])), min(a[1], S - (lo_all - a[0])))
        if isinstance(gu[g], str) and g not in known_totals and f[0] == f[1]:
            if a[0] == a[1]:
                gu_items.append((g, "gu", g))              # 그 구 관계만으로 정해진다
            else:
                seoul_items.append(("seoul", "gu", g))     # 서울 관계를 거쳐 정해진다
        P, unk, hid = parts[g]
        rel = (int(public_sums[g]),) * 2 if g in public_sums else f   # 미지값(과 공개 정수)의 합이 놓이는 구간
        lo_sum, hi_sum = sum(u[1] for u in unk), sum(u[2] for u in unk)
        for code, lo, hi in unk:
            r = (max(lo, rel[0] - P - (hi_sum - hi)), min(hi, rel[1] - P - (lo_sum - lo)))
            if r[0] != r[1]:
                continue
            if code is not None:
                gu_items.append((g, "dong", code))
            elif len(hid) == 1 and MASK_RANGE[0] <= r[0] <= MASK_RANGE[1]:
                gu_items.append((g, "hidden", hid[0]))
        if g in public_sums and hid:                            # 비공개 동 합 = 구 합계 − 공개 동 합
            r = (max(0, f[0] - rel[0]), min(S, f[1] - rel[0]))
            if r[0] == r[1] and len(hid) == 1 and MASK_RANGE[0] <= r[0] <= MASK_RANGE[1]:
                gu_items.append((g, "hidden", hid[0]))
    return seoul_items + gu_items


def _floor5(gu: dict[str, int | str], dong: dict[str, dict[str, int | str]], truth: dict[str, int]) -> set[str]:
    """참값이 5 이상인 "가림" 코드(5 이상 기증 값과 가린 합계)."""
    lo = MASK_RANGE[1] + 1
    out = {g for g, v in gu.items() if v == MASK_SECONDARY and truth[g] >= lo}
    return out | {d for vals in dong.values() for d, v in vals.items() if v == MASK_SECONDARY and truth[d] >= lo}


def _candidates(rel: str, gu: dict[str, int | str], dong: dict[str, dict[str, int | str]],
                known: frozenset[str]) -> list[tuple[str, ...]]:
    """관계 rel에서 더 가릴 후보(앞에서부터): ('gu', g) 또는 ('dong', g, d).

    1. Task 12 규칙(disclosure._until_safe): 관계 S는 known이 아닌 5 이상 공개 구 중 가장 작은 것, 관계 G는 5 이상 공개 동 중
       가장 작은 것, 없으면 known 구는 _known_fallback, known이 아닌 구는 구 합계(아직 가리지 않았을 때).
    2. 1에 대상이 없거나 1로 풀리지 않을 때(범위 하한으로 정해지는 경우, 예: 합계 "1–4"에 "1–4" 동 넷): 키가 가장 작은
       "1–4"를 "가림"으로 넓히고(R50 known 구 대체와 같은 방식), 다음으로 가장 작은 공개 값(0 포함)을 가린다.
    서울 합계와 known 구 합계는 다른 파일에 공개돼 있어 가려도 보호가 되지 않으므로 고르지 않는다.
    """
    out: list[tuple[str, ...]] = []
    if rel == "seoul":
        vals, skip, wrap = gu, known, (lambda k: ("gu", k))
        first = _donor(gu, known)
    else:
        vals, skip, wrap = dong.get(rel, {}), frozenset(), (lambda k: ("dong", rel, k))
        first = _donor(vals)
        if first is None and rel in known:
            first = _known_fallback(vals)
    if first is not None:
        out.append(wrap(first))
    if rel != "seoul" and rel not in known and not isinstance(gu[rel], str):
        out.append(("gu", rel))
    small = sorted(k for k, v in vals.items() if v == MASK_SMALL and k not in skip)
    public = sorted((v, k) for k, v in vals.items() if not isinstance(v, str) and k not in skip)
    if small:
        out.append(wrap(small[0]))
    if public:
        out.append(wrap(public[0][1]))
    return list(dict.fromkeys(out))


def _apply(act: tuple[str, ...], gu: dict[str, int | str], dong: dict[str, dict[str, int | str]]) -> None:
    if act[0] == "gu":
        gu[act[1]] = MASK_SECONDARY
    else:
        dong[act[1]][act[2]] = MASK_SECONDARY


def mask_bounds_safe(seoul_total: int, gu: dict[str, int | str], dong: dict[str, dict[str, int | str]],
                     hidden_by_gu: dict[str, set[str] | frozenset[str]], known_totals: dict[str, int],
                     truth: dict[str, int], public_sums: dict[str, int] | None = None) -> int:
    """bounds_exposed가 빌 때까지 한 값씩 더 가리고(gu·dong 제자리 수정) 더 가린 횟수를 돌려준다(판정 R49).

    truth: 구 코드·동 코드 → 참값("가림"의 5 이상 하한 판단에 쓴다). public_sums: bounds_exposed와 같다(판정 R54(a)).
    후보는 정해진 값들의 관계(나온 순서)마다 _candidates 순서로 늘어놓는다. 정해지는 값의 수를 줄이는 첫 후보를
    가리고, 줄이는 후보가 없으면 첫 후보(Task 12 규칙의 대상이 있으면 그것)를 가린다. 값을 "가림"으로 바꾸기만 하므로
    끝난다. 후보가 없거나 MAX_EXTRA_MASKS번 뒤에도 남으면 ValueError.
    """
    known = frozenset(known_totals)
    n = 0
    while items := bounds_exposed(seoul_total, gu, dong, hidden_by_gu, known_totals, _floor5(gu, dong, truth),
                                  public_sums):
        if n == MAX_EXTRA_MASKS:
            raise ValueError(f"mask_bounds_safe: {MAX_EXTRA_MASKS}번 가려도 정해지는 값이 남는다: {items[:5]}")
        acts = list(dict.fromkeys(a for r in dict.fromkeys(i[0] for i in items) for a in _candidates(r, gu, dong, known)))
        if not acts:
            raise ValueError(f"mask_bounds_safe: 더 가릴 값이 없다: {items[:5]}")
        chosen = acts[0]
        for a in acts:
            g2, d2 = dict(gu), {k: dict(v) for k, v in dong.items()}
            _apply(a, g2, d2)
            if len(bounds_exposed(seoul_total, g2, d2, hidden_by_gu, known_totals, _floor5(g2, d2, truth),
                                  public_sums)) < len(items):
                chosen = a
                break
        _apply(chosen, gu, dong)
        n += 1
    return n


# --- 기록 수(records.json) ---

def record_counts(static: pd.DataFrame, labels: pd.DataFrame, dong2025: pd.DataFrame,
                  published: set[str]) -> pd.DataFrame:
    """mask_records 입력: 열 sgg, adm_cd2, wave, n_rec, published(P4 필지가 있는 모든 동).

    2020–24는 load_labels(TRAIN_WAVES)의 필지 기록을 동으로 합하고, 2025는 E1 집계(e1_dong_2025.parquet)를 쓴다.
    """
    lab = labels.merge(static[["unit_id", "adm_cd2", "sgg"]], on="unit_id", how="inner", validate="many_to_one")
    if len(lab) != len(labels) or len(lab) != len(static) * len(TRAIN_WAVES):
        raise ValueError(f"record_counts: 라벨 행 {len(labels)}이 필지 {len(static)} × 사건 {len(TRAIN_WAVES)}와 맞지 않는다")
    c = lab.groupby(["sgg", "adm_cd2", "wave"], as_index=False)["y"].sum().rename(columns={"y": "n_rec"})
    c25 = dong2025[["sgg", "adm_cd2", "rec2025"]].rename(columns={"rec2025": "n_rec"}).assign(wave=EVENT_WAVE)
    out = pd.concat([c, c25], ignore_index=True).astype({"sgg": str, "adm_cd2": str, "wave": int, "n_rec": int})
    per_wave = out.groupby("wave")["adm_cd2"].apply(frozenset)
    if per_wave.nunique() != 1:
        raise ValueError("record_counts: 사건마다 동 집합이 다르다")
    return out.assign(published=out["adm_cd2"].isin(set(published)))


def records_doc(counts: pd.DataFrame, known_gu: dict[int, set[str]], seoul_public: dict[int, int],
                public_sums: dict[int, dict[str, int]] | None = None) -> tuple[dict, dict[str, dict]]:
    """계약 records.json 본문과 사건별 가림 요약.

    mask_records(Task 12)로 가린 뒤, 사건마다 bounds_exposed로 범위 검사를 하고 정해지는 값이 있으면 mask_bounds_safe로
    더 가린다(판정 R49). 서울 합계는 seoul_public(다른 공개 파일 값)과 같아야 하고, 검사에서 아는 값으로 쓴다.
    public_sums: 사건 → {구 코드: 다른 곳에 공개된 그 구 공개 동 합}(판정 R54(a)). 참 공개 동 합과 같아야 하고,
    범위 검사에서 비공개 동 여유 없는 관계로 쓴다.
    마지막에 Task 12 recoverable_cells와 범위 검사가 모두 비었는지 다시 확인한다.
    """
    body = mask_records(counts, known_gu)
    info: dict[str, dict] = {}
    for w in body["waves"]:
        k, cw = str(w), counts[counts["wave"] == w]
        tot = cw.groupby("sgg")["n_rec"].sum()
        S = int(cw["n_rec"].sum())
        if w in seoul_public and int(seoul_public[w]) != S:
            raise ValueError(f"records_doc: {w} 서울 합계가 다른 공개 파일 값과 다르다")
        pub, hid = cw[cw["published"]], cw[~cw["published"]]
        ps = {g: int(v) for g, v in (public_sums or {}).get(w, {}).items()}
        pub_tot = pub.groupby("sgg")["n_rec"].sum()
        if bad := sorted(g for g, v in ps.items() if int(pub_tot.get(g, -1)) != v):
            raise ValueError(f"records_doc: {w} 공개 동 합이 다른 공개 파일 값과 다른 구 {bad}")
        gu = {g: body["gu"][g][k] for g in tot.index}
        dong = {g: {d: body["dong"][d][k] for d in pub.loc[pub["sgg"] == g, "adm_cd2"]} for g in gu}
        hidden = {g: frozenset(hid.loc[hid["sgg"] == g, "adm_cd2"]) for g in gu}
        known = {g: int(tot[g]) for g in sorted(known_gu.get(w, ()))}
        truth = {**{g: int(v) for g, v in tot.items()}, **{d: int(v) for d, v in zip(cw["adm_cd2"], cw["n_rec"])}}
        first = bounds_exposed(S, gu, dong, hidden, known, _floor5(gu, dong, truth), ps)
        extra = mask_bounds_safe(S, gu, dong, hidden, known, truth, ps)
        for g, v in gu.items():
            body["gu"][g][k] = v
        for vals in dong.values():
            for d, v in vals.items():
                body["dong"][d][k] = v
        left = recoverable_cells(body["seoul"][k], gu, dong, hidden, known)
        if left or bounds_exposed(S, gu, dong, hidden, known, _floor5(gu, dong, truth), ps):
            raise ValueError(f"records_doc: {w} 가림 뒤에도 정해지는 값이 남는다: {left[:5]}")
        dv = [v for vals in dong.values() for v in vals.values()]
        info[k] = {
            "n_dong_public": len(dv), "n_dong_hidden": int(len(hid)),
            "dong_small": dv.count(MASK_SMALL), "dong_secondary": dv.count(MASK_SECONDARY),
            "gu_small": list(gu.values()).count(MASK_SMALL), "gu_secondary": list(gu.values()).count(MASK_SECONDARY),
            "seoul_masked": isinstance(body["seoul"][k], str), "known_gu": len(known), "public_sum_gu": len(ps),
            "r49_exposed_before": len(first), "r49_extra_masks": extra,
        }
    return {"contract": contract_for("records.json"), **body}, info


# --- 경계 ---

@lru_cache(maxsize=1)
def _boundary_cached() -> pd.DataFrame:
    g = indicators.seoul_dongs()                                # EPSG:5179, adm_cd2, sgg, name, geometry(426개)
    names = _gu_names()
    if missing := sorted(set(g["sgg"]) - set(names)):
        raise ValueError(f"구 이름이 없는 구 코드: {missing}")
    return g.assign(gu_cd=g["sgg"], gu=g["sgg"].map(names), dong=g["name"])[["adm_cd2", "gu_cd", "gu", "dong", "geometry"]]


def _boundary():
    return _boundary_cached().copy()


@lru_cache(maxsize=1)
def _gu_names() -> dict[str, str]:
    """구 코드 → 구 이름(unit_static의 sgg·gu, 25개)."""
    p = features.unit_static()[["sgg", "gu"]].drop_duplicates()
    if len(p) != N_GU or p["sgg"].duplicated().any():
        raise ValueError(f"구 코드·이름 짝이 {N_GU}개가 아니다: {len(p)}")
    return {str(s): str(n) for s, n in zip(p["sgg"], p["gu"])}


def _round_coords(c):
    if isinstance(c[0], (int, float)):
        return [round(float(c[0]), 5), round(float(c[1]), 5)]
    return [_round_coords(v) for v in c]


def _features(gdf, props: list[str], tol_m: float) -> list[dict]:
    """EPSG:5179에서 simplify(tol_m, preserve_topology=True) → 4326, 좌표 소수 5자리(COORDINATE_PRECISION=5와 같다)."""
    geom = gdf.geometry.simplify(tol_m, preserve_topology=True).to_crs("EPSG:4326")
    out = []
    for r, g in zip(gdf[props].to_dict("records"), geom):
        m = shapely.geometry.mapping(g)
        out.append({"type": "Feature", "properties": {k: str(r[k]) for k in props},
                    "geometry": {"type": m["type"], "coordinates": _round_coords(m["coordinates"])}})
    return out


def dong_geojson(tol_m: float = TOL_M) -> dict:
    """서울 426개 동 경계. 속성 {adm_cd2, gu_cd, gu, dong}."""
    b = _boundary().sort_values("adm_cd2")
    return {"contract": contract_for("dong.geojson"), "type": "FeatureCollection",
            "features": _features(b, ["adm_cd2", "gu_cd", "gu", "dong"], tol_m)}


def gu_geojson() -> dict:
    """25개 구 경계(원 동 경계를 구로 dissolve한 뒤 단순화). 속성 {gu_cd, gu}."""
    g = _boundary().dissolve(by=["gu_cd", "gu"], as_index=False).sort_values("gu_cd")
    return {"contract": contract_for("gu.geojson"), "type": "FeatureCollection", "features": _features(g, ["gu_cd", "gu"], TOL_M)}


# --- evidence ---

UNIT_LABEL = {"dong": "동", "cell": "100m 칸"}
INPUT_LABEL = {"a": "(a) 60mm 균일", "b": "(b) 2025 실황 강우"}
SCOPE_LABEL = {"pooled9": "예보 9개 구 합계(기록 가중)", "mean9": "예보 9개 구 평균", "eunpyeong": "은평구 단독",
               "excl_eunpyeong_pooled": "은평구 제외 합계(기록 가중)", "excl_eunpyeong_mean": "은평구 제외 평균"}
INDEX_LABEL = {"L0": "경사 지수(L0)", "I1": "경사·흔적 거리 지수(I1)"}
ORACLE_SCOPES: tuple[str, ...] = ("pooled9", "mean9")         # 판정 R54(b): ORACLE 요약 행을 싣는 scope(e1.PUBLIC_ORACLE_SCOPES와 같다)
MODEL_COLS = {"L0": "L0 경사 지수", "I1": "I1 경사·흔적 거리 지수", "H1011d": "H1011d 2010–11 흔적 거리",
              "L1": "L1 가법 로지스틱", "G1": "G1 단조·강우 가법 LightGBM", "G2": "G2 LightGBM(제약 없음)"}
RANKER_NOTE = ("순위: G1 서비스 모형, L1 가법 로지스틱, L0 경사 지수, I1 경사·흔적 거리 지수, H1011 2010–11 침수흔적 안, "
               "H2024 2020–24 기록 이력, DENS P4 밀도, RAIN 사건 강우, ORACLE 관측 기록으로 매긴 상한(비교 기준선).")
FIGURES: dict[str, tuple[str, str, str]] = {   # 파일 → (evidence 이름, alt, caption). 없는 그림은 복사만 한다
    "e5_flq60.png": (
        "e2", "서울 행정동 입지 민감도 단계 구분도",
        "입지 민감도(FLQ_서울60): 서울 전체 기록 창 안 최대 60분 강우 60mm 균일 가상 시나리오에서 E2 선택 서비스 모형 G1의 "
        "동 상대 위험(서울 평균 = 1, P4 30필지 이상 동만 표시). 2020–24 침수 기록과의 연관이며 절대 확률이 아니다. 필지 ≠ 가구.",
    ),
    "e3_shap_main.png": (
        "e3", "서비스 모형 G1 특성 7개의 SHAP 주효과 곡선",
        "G1 SHAP 주효과: 특성 값 분위수 구간별 평균 SHAP(로그 오즈, 띠는 구간 안 10–90백분위). 강우 곡선만 정확한 주효과다."
        " 정적 조건끼리는 상호작용이 허용되어(interaction_constraints = [[강우], [정적 조건 6개]]) 정적 조건 곡선에는 상호작용 몫이"
        " 섞여 있다. 2020–24 침수 기록과의 연관이며 인과나 절대 확률이 아니다. 필지 ≠ 가구.",
    ),
    "e6_maup.png": (
        "e6", "동과 100m 칸의 상위 10% 포착률 막대그림(2025·2022, ORACLE 상한 포함)",
        "MAUP: 같은 서비스 모형 G1로 구 안 순위를 매기고 P4 필지 10%를 점검할 때 찾는 기록 비율을 동과 100m 칸으로 비교했다."
        " 옅은 막대는 관측 기록으로 매긴 완벽한 순위(ORACLE)의 상한이다. 2025는 예보 9개 구 합계(기록 가중), 2022는 겹밖 예측의"
        " 구 평균이다. 기록과의 연관이며 인과가 아니다.",
    ),
    "e6_resid.png": (
        "e6", "예보 9개 구 행정동의 2025 잔차 등급 지도",
        "2025 잔차 등급: 2025.8.13 사건 창 강우를 넣은 G1의 동별 예측 합을 구마다 2025 기록 합에 맞춘 뒤 표준화한 잔차의 등급"
        "(과소 예측 r > 2, 과대 예측 r < −2, 나머지 보통). 잔차 원값은 공개하지 않는다. P4 30필지 미만 동과 보정 예측 1건 미만 동은"
        " 표시하지 않는다.",
    ),
    "e6_lisa.png": (
        "e6", "예보 9개 구 행정동의 2025 잔차 LISA 군집 지도",
        f"2025 잔차의 국지적 공간 자기상관(LISA): 행 표준화 queen 인접, 순열 {LISA_PERM}회, 유의 수준 0.05. 높음-높음은 잔차가 큰 동이"
        " 잔차가 큰 동에 둘러싸인 경우다. P4 30필지 미만 동, 보정 예측"
        " 1건 미만 동, 이웃이 없는 동은 표시하지 않는다.",
    ),
}
RESID_LABEL: dict[str, str] = {"under": "과소 예측", "over": "과대 예측", "normal": "보통"}
LISA_LABEL: dict[str, str] = {"HH": "높음-높음", "LL": "낮음-낮음", "HL": "높음-낮음", "LH": "낮음-높음", "ns": "유의하지 않음"}
E6_FILES: tuple[str, ...] = ("maup.csv", "resid_class.csv", "lisa_resid.csv", "moran.json")
E6_FIGURES: tuple[str, ...] = ("e6_maup.png", "e6_resid.png", "e6_lisa.png")


def _window_text(start: pd.Timestamp, end: pd.Timestamp) -> str:
    return f"{start:%Y-%m-%d %H:%M} – {end:%m-%d %H:%M}"


def _cell(v):
    """표 칸 값: 정수는 int, 실수는 유효숫자 4자리, 빈 값은 null, 나머지는 문자열."""
    if v is None or v is pd.NA:
        return None
    if isinstance(v, (bool, np.bool_)):
        return bool(v)
    if isinstance(v, (int, np.integer)):
        return int(v)
    if isinstance(v, (float, np.floating)):
        return round_sig(v) if math.isfinite(v) else None
    return str(v)


def _read(p: Path) -> pd.DataFrame:
    return pd.read_csv(p, encoding="utf-8", dtype_backend="numpy_nullable")


def _table(tid: str, title: str, df: pd.DataFrame, columns: dict[str, str], note: str) -> dict:
    """evidence 표 하나. 정수 dtype 열(사건 연도·건수·구 수 등)에는 "int": true를 단다. 화면(tablehtml.js)은 이 열만 정수로 쓰고
    나머지 숫자 열은 소수 3자리로 쓴다(실수 지표의 1.0이 JSON에서 정수 1로 읽혀도 1.000으로 보이게)."""
    if missing := [c for c in columns if c not in df.columns]:
        raise ValueError(f"표 {tid}: 열이 없다 {missing}")
    rows = [{k: _cell(r[k]) for k in columns} for r in df.to_dict("records")]
    cols = [{"key": k, "label": v, **({"int": True} if pd.api.types.is_integer_dtype(df[k].dtype) else {})}
            for k, v in columns.items()]
    return {"id": tid, "title": title, "columns": cols, "rows": rows, "note": note}


def _limits(*items: str) -> str:
    return "한계: " + " ".join(items)


_LIMIT_ASSOC = "순위·지표는 기록과의 연관이며 인과를 뜻하지 않는다. 필지는 가구가 아니다."


def e1_doc(src: Path, gu_codes: dict[str, str], eunpyeong_share: float) -> dict:
    """E1(2025 검증) evidence: 표 by_gu(기록 20건 이상 구)·summary·parcel_2025, 판정 문장, 포착 곡선(curve_series)."""
    by_gu = _read(src / "by_gu.csv").rename(columns={"Y": "n_rec"})
    summary, parcel = _read(src / "summary.csv"), _read(src / "parcel_2025.csv")
    # 판정 R54(b): ORACLE(상한)은 pooled9·mean9 요약에만. 판정 R53: 필지 지표의 oe는 아래 열 목록에 넣지 않는다
    summary = summary[(summary["ranker"] != "ORACLE") | summary["scope"].isin(ORACLE_SCOPES)].reset_index(drop=True)
    curves = json.loads((src / "curves.json").read_text(encoding="utf-8"))
    res = json.loads((src / "tests.json").read_text(encoding="utf-8"))["results"]
    disp = {"unit": UNIT_LABEL, "input": INPUT_LABEL}
    w = _window_text(*PRESETS["p2025"])
    limits = _limits("2025 기록은 서울시 침수흔적도의 재난지원금·풍수해보험금 접수 위치이며 반지하 가구 피해의 대용값이다.",
                     f"입력 (b) 강우 창({w})은 학습 강우 창과 다르다.",
                     "정적 특성은 건축물대장 2026-10 등 사건 뒤 시점 값을 포함한다.", _LIMIT_ASSOC)
    # 입력 (b) 칸: 판정 문장과 합계 포착 면적을 함께 적는다(어느 한쪽만 내세우지 않는다)
    cb = res["cell"]["b"]
    used, signs = cb["gu_used"], cb["signs_vs_index"]["L0"]
    pooled = summary[(summary["scope"] == "pooled9") & (summary["unit"] == "cell") & (summary["input"] == "b")]
    a_g1, a_l0 = (float(pooled.loc[pooled["ranker"] == r, "aucc"].iloc[0]) for r in (cb["service_model"], "L0"))
    eun = "은평구" in used and signs[used.index("은평구")] < 0
    both = (f"입력 (b) 100m 칸의 판정 문장 '{cb['claims']['L0']}'(경사 지수 L0 대비)는 판정 구 {len(used)}개 중 "
            f"{signs.count(1)}개 구의 부호에 근거한다. 같은 입력의 예보 9개 구 합계(기록 가중) 포착 곡선 면적: "
            f"{cb['service_model']} {a_g1:.3f}, L0 {a_l0:.3f}."
            + (f" 2025 기록의 {eunpyeong_share * 100:.0f}%를 차지하는 은평구에서 방향이 반대다." if eun else "")
            + " 두 결과를 함께 적는다.")
    metric_cols = {"aucc": "포착 곡선 면적", "cap05": "상위 5% 포착률", "cap10": "상위 10% 포착률", "cap20": "상위 20% 포착률"}
    tables = [
        _table("by_gu", "구별 E1 결과(2025 기록 20건 이상 구)", by_gu.replace(disp),
               {"gu": "구", "unit": "단위", "input": "입력", "ranker": "순위", "n_rec": "기록 수", "n_units": "단위 수",
                **metric_cols, "z": "구별 z"},
               f"{limits} 구별 표는 2025 기록 {SIGN_MIN_RECORDS}건 이상 구만 싣는다(나머지 구는 합계·평균에만 들어간다)."
               " 기록 수는 그 구 적격 단위(동 P4 30필지 이상, 칸 P4 5곳 이상) 안의 기록 수다. 구별 z는 구 안 순열 검정 값이다."
               f" 구별 포착 곡선은 판정 문장이 비교하는 순위({cb['service_model']}·L0·I1)만 싣고, 다른 순위의 구별 값은 이 표에 있다. "
               + RANKER_NOTE),
        _table("summary", "합계·평균·은평 단독·은평 제외", summary.replace({**disp, "scope": SCOPE_LABEL}),
               {"scope": "범위", "unit": "단위", "input": "입력", "ranker": "순위", "n_gu": "구 수", **metric_cols},
               f"{both} 합계는 구별 값을 기록 수로 가중한 값, 평균은 기록이 있는 구의 단순 평균이다."
               " ORACLE(관측 기록으로 매긴 상한)은 합계·평균 행에만 싣는다."),
        _table("parcel_2025", "2025 서울 필지 지표(입력 (b))", parcel,
               {"ranker": "순위", "auc": "AUC", "prauc": "PR-AUC", "auc_rain60": "AUC(사건 강우 60mm 이상 필지)",
                "rec05": "상위 5% 재현율", "prec05": "상위 5% 정밀도", "rec10": "상위 10% 재현율", "prec10": "상위 10% 정밀도",
                "rec20": "상위 20% 재현율", "prec20": "상위 20% 정밀도",
                "f1_05": "F1(5%)", "f1_10": "F1(10%)", "f1_20": "F1(20%)"},
               f"서울 P4 {N_TOTAL_P4:,}필지. 모형 확률의 절대 수준은 보정하지 않았다."),
    ]
    claims = []
    for unit, by_inp in res.items():
        for inp, d in by_inp.items():
            head = f"{UNIT_LABEL[unit]}·입력 {INPUT_LABEL[inp]}"
            n = len(d["gu_used"])
            claims.append({"id": f"{unit}_{inp}_random",
                           "text": f"{head}·무작위 대비: {d['claims']['random']}(Z {d['Z']:.2f}, p_perm {d['p_perm']:.4f}, "
                                   f"판정 구 {n}개 중 + 부호 {d['signs_vs_random'].count(1)}개)"})
            for idx, lab in INDEX_LABEL.items():
                s = d["signs_vs_index"][idx]
                claims.append({"id": f"{unit}_{inp}_{idx}",
                               "text": f"{head}·{lab} 대비: {d['claims'][idx]}(판정 구 {n}개 중 {d['service_model']}이 높은 구 "
                                       f"{s.count(1)}개, 낮은 구 {s.count(-1)}개, 기준 {d['need']}개)"})
    # 크기 예산(evidence 각 100 KB): pooled9 곡선은 모든 순위, 구별 곡선은 판정 문장이 비교하는 순위(서비스 모형·지수)만 싣는다
    gu_rankers = {cb["service_model"], *INDEX_LABEL}
    groups: dict[tuple[str, str, str], list[dict]] = {}
    for r in curves:
        if r["scope"] == "pooled9" or r["ranker"] in gu_rankers:
            groups.setdefault((r["unit"], r["input"], r["scope"]), []).append(r)
    out_curves = []
    for (unit, inp, scope), recs in groups.items():
        sid = "pooled9" if scope == "pooled9" else gu_codes[scope]
        out_curves.append({"id": f"{unit}_{inp}_{sid}",
                           "title": f"포착 곡선(점검 비율 → 기록 포착 비율): {SCOPE_LABEL.get(scope, scope)} · "
                                    f"{UNIT_LABEL[unit]} · 입력 {INPUT_LABEL[inp]}",
                           "series": [curve_series(r) for r in recs]})
    return {"tables": tables, "curves": out_curves, "claims": claims, "figures": []}


def e2_doc(src: Path, records_share_2022: float, high_rain_gu: dict[int, int]) -> dict:
    """E2(2020–24 겹밖 검증) evidence: 표 strata_auc_60·selection·capture_2022_summary·fold_pooled·event_out.

    records_share_2022: 2020–24 기록 중 2022 비율. high_rain_gu: 사건 → rain60 > RAIN_HIGH_MM 기록이 있는 구 수(한계 문장).
    """
    sel = json.loads((src / "selection.json").read_text(encoding="utf-8"))
    grid, strata = _read(src / "g1_grid.csv"), _read(src / "strata_auc_60.csv")
    cap, fold, ev = _read(src / "capture_2022_summary.csv"), _read(src / "fold_pooled.csv"), _read(src / "event_out.csv")
    service, cmp, m = sel["service_model"], sel["comparison"], sel["mean_auc_60"]
    n_folds = int(sum(str(f) not in ("mean", "se") for f in fold.loc[fold["model"] == fold["model"].iloc[0], "fold"]))
    high = ", ".join(f"{w}({n}개 구)" for w, n in sorted(high_rain_gu.items()))
    limits = _limits(f"학습 침수 기록의 {records_share_2022 * 100:.1f}%가 2022 한 사건이다.",
                     f"2022 남부 6개 구({'·'.join(g.removesuffix('구') for g in CLAIM_GU_2022)}) 라벨은 가구 신청 기록이고,"
                     " 나머지는 시 조사 기록이다.",
                     f"rain60은 기록 창 안 최대 60분 강우다. rain60 {RAIN_HIGH_MM:g}mm 초과 필지의 침수 기록이 나온 사건: {high}.",
                     "G1 격자 선택과 L1 비교는 같은 겹밖 값으로 이루어졌다.", _LIMIT_ASSOC)
    g_min, n_beat = float(grid["mean_auc"].min()), int((grid["mean_auc"] > m["L1"]).sum())
    grid_note = (f"G1 격자 {len(grid)}개 설정이 모두 L1보다 높다(최저 {g_min:.4f}, L1 {m['L1']:.4f}). 격자 선택의 낙관 편향으로"
                 " 선택이 뒤집히지 않는다." if n_beat == len(grid) else
                 f"G1 격자 {len(grid)}개 설정 중 {n_beat}개가 L1({m['L1']:.4f})보다 높다(최저 {g_min:.4f}).")
    rule = (f"선택 규칙: G1과 L1의 층 안 AUC 평균 차가 짝 SE의 {sel['rule']['se_mult']:g}배를 넘고 G1이 "
            f"{sel['rule']['min_wins']}개 층 이상에서 높으면 G1을 쓴다.")
    sel_rows = pd.DataFrame([{"model": k, "mean_auc_60": v, "wins_vs_L0": sel["wins_vs_L0"].get(k),
                              "wins_vs_I1": sel["wins_vs_I1"].get(k)} for k, v in m.items()]
                            ).astype({"wins_vs_L0": "Int64", "wins_vs_I1": "Int64"})   # 층 수(정수, 자기 자신은 빈 칸)
    e22 = ev[ev["held_wave"] == 2022].set_index("model")
    lo, hi = float(e22["strata_auc_mean"].min()), float(e22["strata_auc_mean"].max())
    ev_note = (f"2022를 빼고 학습한 모형의 2022 서울 전체 AUC: L1 {e22.loc['L1', 'auc']:.3f}, G2 {e22.loc['G2', 'auc']:.3f}, "
               f"G1 {e22.loc['G1', 'auc']:.3f}. 작은 사건에서 학습한 강우 효과가 2022에서 뒤집힌 결과다. 같은 경우 층 안 AUC 평균은 "
               f"{lo:.2f}–{hi:.2f} 범위다. 사건 하나를 빼고 나머지 사건 전체로 학습한 참고 표이며 검정력이 없다.")
    regime = {"all": "전체", "claim": "가구 신청 기록 구(남부 6개 구)", "city": "시 조사 기록 구"}
    wins = {f"{met}_wins_{ref}": f"{lab} {ref} 대비 승수" for ref in ("L0", "I1")
            for met, lab in (("aucc", "면적"), ("cap10", "10%"), ("cap20", "20%"))}
    tables = [
        _table("strata_auc_60", "층(구 × 사건) 안 AUC: 겹밖 예측, rain60 = 60mm 고정", strata,
               {"gu": "구", "wave": "사건", **MODEL_COLS},
               f"{limits} 층은 2020–24 구 × 사건 중 기록 {sel['strata_min_pos']}건 이상인 {sel['n_strata']}개다."
               f" 구 단위 {n_folds}겹 교차검증의 겹밖 예측이다."),
        _table("selection", "서비스 모형 선택(층 안 AUC 평균, 60mm 고정)", sel_rows,
               {"model": "모형", "mean_auc_60": "층 안 AUC 평균", "wins_vs_L0": "L0보다 높은 층 수",
                "wins_vs_I1": "I1보다 높은 층 수"},
               f"{rule} 결과: 차 {cmp['diff_mean']:.4f}, 짝 SE {cmp['paired_se']:.4f}, {cmp['wins']}승 {cmp['losses']}패"
               f"({cmp['n']}개 층) → {service}. {grid_note}"),
        _table("capture_2022_summary", "2022 겹밖 동·칸 포착(라벨 체계별 구 평균)",
               cap.replace({"regime": regime, "unit": UNIT_LABEL, "rain_mode": {"60": "60mm 고정", "act": "실제 강우"}}),
               {"regime": "라벨 체계", "unit": "단위", "rain_mode": "강우", "model": "모형", "n_gu": "구 수",
                "aucc": "포착 곡선 면적", "cap10": "상위 10% 포착률", "cap20": "상위 20% 포착률", **wins},
               f"2022 기록 {VAL22_MIN_POS}건 이상 구의 구별 포착 값을 라벨 체계별로 평균했다. 승수는 L0·I1보다 값이 큰 구 수다."
               " ORACLE은 관측 기록으로 매긴 상한이며 곡선에는 싣지 않는다. 구별 표는 공개하지 않는다."),
        _table("fold_pooled", "겹 묶음 AUC·PR-AUC(실제 강우, 참고)", fold.replace({"fold": {"mean": "평균", "se": "표준오차"}}),
               {"model": "모형", "fold": "겹", "auc": "AUC", "prauc": "PR-AUC"},
               "겹마다 그 겹의 겹밖 행(모든 사건)을 묶어 계산했다. 표준오차 = 겹 간 표준편차 ÷ √겹 수."),
        _table("event_out", "사건 빼기(참고)", ev,
               {"held_wave": "뺀 사건", "model": "모형", "n": "필지 수", "pos": "기록 수", "auc": "서울 전체 AUC",
                "prauc": "PR-AUC", "strata_auc_mean": "층 안 AUC 평균(60mm)"}, ev_note),
    ]
    claims = [{"id": "selection",
               "text": f"서비스 모형: {MODEL_LABELS.get(service, service)}. 2020–24 층 안 AUC 평균 {m[service]:.4f}, "
                       f"L1 {m['L1']:.4f}, 차 {cmp['diff_mean']:.4f}(짝 SE {cmp['paired_se']:.4f}), "
                       f"{cmp['n']}개 층 중 {cmp['wins']}개에서 높음."}]
    return {"tables": tables, "curves": [], "claims": claims, "figures": []}


def e3_doc(src: Path) -> dict:
    """E3(G1 해석) evidence: 표 shap_abs_mean·perm_importance, 문서 note(주효과·상호작용 몫·사용승인 연도 단조 여부), 그림 1장.

    읽는 파일: shap_abs_mean.csv, perm_importance.csv, interaction.json. SHAP 기준값은 어느 파일에도 없다.
    """
    shap_t, perm = _read(src / "shap_abs_mean.csv"), _read(src / "perm_importance.csv")
    inter = json.loads((src / "interaction.json").read_text(encoding="utf-8"))
    limits = _limits("라벨은 서울시 침수흔적도 기록이며 반지하 가구 피해의 대용값이다.",
                     "정적 특성은 건축물대장 2026-10 등 사건 뒤 시점 값을 포함한다.",
                     "학습 침수 기록 대부분이 2022 한 사건이다.", _LIMIT_ASSOC)
    note = ("강우 곡선만 정확한 주효과다. G1은 강우와 정적 조건 사이 상호작용을 막고(interaction_constraints = [[강우], [정적 조건 6개]])"
            " 정적 조건끼리는 허용하므로, 정적 조건 곡선과 묶음 값에는 다른 정적 조건과의 상호작용 몫이 섞여 있다."
            f" 정적 조건 SHAP 상호작용 값(절댓값) 가운데 정적 조건 사이 상호작용 몫은 {inter['share'] * 100:.0f}%다"
            f"(SHAP 표본 무작위 {int(inter['n']):,}행)."
            f" 사용승인 연도의 SHAP 십분위 평균은 {'단조다' if inter['apr_year_monotone'] else '단조가 아니다'}."
            " 중요도와 곡선은 2020–24 침수 기록과의 연관이며 인과를 뜻하지 않는다.")
    tables = [
        _table("shap_abs_mean", "특성 묶음별 평균 |SHAP|(G1, 로그 오즈)", shap_t, {"group": "특성 묶음", "mean_abs": "평균 |SHAP|"},
               f"{limits} SHAP 표본은 2020–24 학습 행 중 침수 기록 전부와 기록 없는 행 무작위 {SHAP_NEG_N:,}행이다."
               " 묶음 값은 행마다 묶음 안 특성의 SHAP을 더한 뒤 절댓값을 평균했다. 로그 오즈 척도이며 절대 확률이 아니다."),
        _table("perm_importance", "층 안 순열 중요도(겹밖 예측, 실제 강우)", perm,
               {"group": "특성 묶음", "drop_mean": "층 안 AUC 평균 감소", "drop_sd": "반복 간 표준편차"},
               "구 단위 5겹 교차검증의 겹 모델로 겹밖 행을 실제 강우로 예측했다. 층(구 × 사건) 안에서 묶음 특성을 한 순열로 함께"
               f" 섞은 뒤 층 안 AUC 평균(기록 {STRATA_MIN_POS}건 이상 층)이 줄어든 값을 {PERM_REPEATS}회 반복해 평균했다."),
    ]
    _, alt, caption = FIGURES["e3_shap_main.png"]
    return {"tables": tables, "curves": [], "claims": [], "note": note,
            "figures": [{"src": "assets/fig/e3_shap_main.png", "alt": alt, "caption": caption}]}


def e4_doc(src: Path) -> dict | None:
    """E4(반복 침수) evidence: 표 e4_repeat. repeat_table.csv(Task 15)와 e4_2025.csv(Task 10) 중 있는 것을 합친다."""
    files = [p for p in (src / "repeat_table.csv", src / "e4_2025.csv") if p.exists()]
    if not files:
        return None
    t = (pd.concat([_read(p) for p in files], ignore_index=True)
         .drop_duplicates(["wave", "thr", "group"], keep="first").sort_values(["wave", "thr", "group"], ascending=[True, True, False]))
    waves = ", ".join(str(w) for w in sorted(t["wave"].unique()))
    note = (_limits("서울 전체를 강우 구간 × 2022 기록 여부로 나눈 표로 위치 정보가 없어 1–4건 가림을 적용하지 않는다.",
                    "강우 구간은 패널 사건 창 기준 rain60(기록 창 안 최대 60분 강우)으로 나눈다.",
                    "2022 라벨은 남부 6개 구가 가구 신청 기록, 나머지 구가 시 조사 기록이고, 2025는 재난지원금·풍수해보험금 접수 기록이라 기록 체계가 다르다.",
                    "비율은 기록과의 연관이며 인과를 뜻하지 않는다. 필지는 가구가 아니다.")
            + f" 구간은 Clopper–Pearson 95%다. 수록 사건: {waves}.")
    cols = {"wave": "사건", "thr": "강우 구간(mm 이상)", "zone": "구간 필지 수", "pos": "구간 기록 수", "group": "2022 기록",
            "k": "기록 필지 수", "n": "필지 수", "rate": "기록 비율", "lo": "95% 하한", "hi": "95% 상한"}
    tab = _table("e4_repeat", "반복 침수: 강우 구간별 2022 기록 필지의 이후 사건 기록 비율",
                 t.replace({"group": {"y22=1": "있음", "y22=0": "없음"}}), cols, note)
    return {"tables": [tab], "curves": [], "claims": [], "figures": []}


E5_FILES: tuple[str, ...] = ("validity.csv",)


def e5_doc(src: Path) -> dict:
    """E5(지표) evidence: 표 indicator_validity(validity.csv의 label·rho·n_dong). 화면 ③ 지표가 쓴다.

    rho는 FLQ_서울60과 동 특성의 Spearman 순위 상관이다(indicators.validity). 2022 기록률은 학습 사건이라 표본 안 값이다.
    """
    val = _read(src / "validity.csv")
    tab = _table("indicator_validity", "지표 타당성: FLQ_서울60과 동 특성의 Spearman 순위 상관(공개 동)", val,
                 {"label": "동 특성", "rho": "Spearman ρ", "n_dong": "동 수"},
                 "2022 기록률 상관은 학습 사건이라 표본 안 값이다.")
    return {"tables": [tab], "curves": [], "claims": [], "figures": []}


E7_RATIO_FROM: int = 60                                         # 비율 표 시작(= 분모 강우, RAIN_FIXED와 같은 60mm)
E7_PAIRS: tuple[tuple[int, int], ...] = ((40, 80), (60, 100))     # 구 안 순서 비교 강우 쌍


def e7_doc(cell_curve: pd.DataFrame, levels: list[int], shown: set) -> dict:
    """E7(강우 시나리오 분석, 화면 ⑥) evidence: 표 rain_ratio·uniform_invariance. 공개 칸만 쓴다.

    cell_curve: 칸 강우 반응 표(열 sgg, n, adm_cd2(다수 동), k0…k(len(levels)−1)). write_all은 비공개 proc 표
      cell_curve.parquet에 다수 동을 붙인 칸 합본(_cell_frame)을 넘긴다. idx(r) = 칸 평균 p̂(r) / P_ref이고 P_ref는 상수라
      비율 idx(r)/idx(60)에 절대값이 남지 않는다.
    levels: 강우 단계(mm, k열 순서). shown: 공개 동 adm_cd2. 공개 칸 = n ≥ CELL_MIN_P4이고 다수 동 ∈ shown(cell_rows와 같다).
    rain_ratio: r = 60, 65, …, 120마다 공개 칸 idx(r)/idx(60)의 중앙값·25·75백분위(유효숫자 4자리).
    uniform_invariance: 강우 쌍(40↔80, 60↔100)마다 구별 공개 칸 idx의 스피어만 순위상관(평균 순위의 피어슨)의 최솟값·중앙값.
    칸 식별자·칸별 값은 싣지 않는다.
    """
    col = {int(r): f"k{i}" for i, r in enumerate(levels)}
    need = ["sgg", "n", "adm_cd2", *col.values()]
    if missing := [c for c in need if c not in cell_curve.columns]:
        raise ValueError(f"e7_doc: 열이 없다 {missing}")
    if E7_RATIO_FROM not in col or any(r not in col for p in E7_PAIRS for r in p):
        raise ValueError(f"e7_doc: 강우 단계 {levels}에 {E7_RATIO_FROM}mm 또는 비교 강우가 없다")
    pub = cell_curve[(cell_curve["n"] >= CELL_MIN_P4) & cell_curve["adm_cd2"].isin(set(shown))]
    if pub.empty:
        raise ValueError("e7_doc: 공개 칸이 없다")
    base = pub[col[E7_RATIO_FROM]].to_numpy(float)
    ratio = pd.DataFrame([{"r": r, **dict(zip(("median", "q25", "q75"),
                                              np.quantile(pub[col[r]].to_numpy(float) / base, [0.5, 0.25, 0.75])))}
                          for r in sorted(col) if r >= E7_RATIO_FROM])
    inv_rows = []
    for a, b in E7_PAIRS:
        rho = pd.Series({g: d[col[a]].rank().corr(d[col[b]].rank()) for g, d in pub.groupby("sgg", sort=True)}, dtype=float)
        if rho.isna().any():
            raise ValueError(f"e7_doc: {a}↔{b} 순위상관을 구할 수 없는 구 {sorted(rho[rho.isna()].index)}")
        inv_rows.append({"pair": f"{a}↔{b}", "min": float(rho.min()), "median": float(rho.median())})
    n_cell, n_gu = len(pub), int(pub["sgg"].nunique())
    lim = _limits("구 전체에 같은 강우를 넣은 가상 시나리오이며 실제 호우는 구 안에서도 고르지 않다.",
                  f"시간당 {RAIN_HIGH_MM:g}mm를 넘는 학습 기록은 2022 한 사건뿐이라 그 이상 강우의 값은 불확실하다.", _LIMIT_ASSOC)
    tables = [
        _table("rain_ratio", "구 전체 동일 강우에서 100m 칸 지수의 60mm 대비 비율(공개 칸)", ratio,
               {"r": "강우(mm)", "median": "중앙값", "q25": "25백분위", "q75": "75백분위"},
               f"{lim} 칸 지수 idx(r)는 칸 안 반지하 주택 AI 예측값 평균을 서울 기준값으로 나눈 상대값이고, 비율 idx(r)/idx(60)의 분포를"
               f" 공개 칸(P4 {CELL_MIN_P4}곳 이상, 공개 동) {n_cell:,}개로 구했다. 강우는 기록 창 안 최대 60분 강우다."
               " 서비스 모형(LightGBM)의 강우 효과는 계단 모양이라 이웃한 강우 값의 비율이 같을 수 있다."),
        _table("uniform_invariance", "구 전체 동일 강우에서 구 안 100m 칸 순서의 안정성(스피어만 순위상관)", pd.DataFrame(inv_rows),
               {"pair": "비교 강우(mm)", "min": "최솟값", "median": "중앙값"},
               f"구마다 공개 칸의 지수를 두 강우 값에서 비교한 스피어만 순위상관을 구하고, 공개 칸이 있는 {n_gu}개 구의 최솟값과 중앙값을"
               " 적었다. 1이면 구 안 순서가 같다."),
    ]
    return {"tables": tables, "curves": [], "claims": [], "figures": []}


def _named(t: pd.DataFrame, col: str, labels: dict[str, str], names: pd.DataFrame, what: str) -> pd.DataFrame:
    """adm_cd2 표에 구·동 이름을 붙이고 col 등급을 화면 표기(labels)로 바꾼 class 열을 더한다. adm_cd2 순서."""
    if bad := sorted(set(t[col]) - set(labels)):
        raise ValueError(f"{what}: 알 수 없는 등급 {bad}")
    d = t.merge(names[["adm_cd2", "gu", "dong"]].astype({"adm_cd2": str}), on="adm_cd2", how="left", validate="one_to_one")
    if d[["gu", "dong"]].isna().any().any():
        raise ValueError(f"{what}: 경계 이름이 없는 동이 있다")
    return d.assign(**{"class": d[col].map(labels)}).sort_values("adm_cd2").reset_index(drop=True)


def e6_doc(src: Path, names: pd.DataFrame | None = None) -> dict:
    """E6(공간 축소판) evidence: 표 maup·resid_class·lisa_resid, 문서 note(잔차 원값 비공개·Moran's I·지형 주석·좌표계), 그림 3장.

    읽는 파일(E6_FILES): maup.csv, resid_class.csv(adm_cd2, class), lisa_resid.csv(adm_cd2, lisa), moran.json.
    잔차 원값(r, kE)·기록 수·예측 합은 어느 파일에도 없다. names(adm_cd2, gu, dong)가 없으면 동 경계(_boundary)에서 이름을 쓴다.
    """
    maup = _read(src / "maup.csv")
    rc = pd.read_csv(src / "resid_class.csv", encoding="utf-8", dtype={"adm_cd2": str, "class": str})
    li = pd.read_csv(src / "lisa_resid.csv", encoding="utf-8", dtype={"adm_cd2": str, "lisa": str})
    m = json.loads((src / "moran.json").read_text(encoding="utf-8"))["resid"]
    names = _boundary()[["adm_cd2", "gu", "dong"]] if names is None else names
    rc = _named(rc, "class", RESID_LABEL, names, "resid_class")
    li = _named(li, "lisa", LISA_LABEL, names, "lisa_resid")
    limits = _limits("공간분석은 2025년 예보 9개 구의 동 단위 결과다.",
                     "2025 기록은 서울시 침수흔적도의 재난지원금·풍수해보험금 접수 위치이며 반지하 가구 피해의 대용값이다.",
                     "정적 특성은 건축물대장 2026-10 등 사건 뒤 시점 값을 포함한다.", _LIMIT_ASSOC)
    # 결론 문구는 실행 기록의 p로 고른다(값이 바뀌어도 문장이 결과와 어긋나지 않게)
    verdict = ("잔차의 공간 군집은 뚜렷하지 않다" if m["p"] >= 0.05 else
               "잔차가 비슷한 동끼리 모이는 경향이 있다(유의 수준 0.05)")
    moran = (f"잔차 전역 Moran's I {m['I']:.3f}(순열 {LISA_PERM}회 p {m['p']:.3f})로 {verdict}."
             f" 대상은 보정 예측 1건 이상인 동 {int(m['n'])}개(섬 {int(m['islands'])}개 제외)다.")
    svc = "·".join(dict.fromkeys(maup["model"].astype(str)))       # maup_table은 서비스 모형 행을 싣는다
    note = (f"잔차는 2025.8.13 사건 창 강우(E1 입력 (b)와 같은 창)를 넣은 서비스 모형 {svc}의 동별 예측 합을 구마다 2025 기록 합에"
            " 맞춘 뒤(구 보정 계수 = 구 기록 합 ÷ 구 예측 합) r = (기록 − 보정 예측) ÷ √보정 예측으로 표준화한 값이다."
            " 잔차 원값과 예측 합은 공개하지 않고 등급만 싣는다. r > 2는 과소 예측(기록이 예측보다 많음), r < −2는 과대 예측,"
            " 나머지는 보통이다. 보정 계수는 P4 30필지 미만 동을 포함한 9개 구의 모든 동으로, Moran's I와 LISA는 그중 보정 예측"
            " 1건 이상인 동으로 계산했고, 표와 지도에는 P4 30필지 이상 동만 싣는다. "
            + moran
            + f" LISA는 같은 잔차에 행 표준화 queen 인접을 써서 구했다(순열 {LISA_PERM}회, 유의 수준 0.05)."
            " 결과는 기록과의 연관이며 인과를 뜻하지 않는다. "
            + CRS_TEXT)
    tables = [
        _table("maup", "MAUP: 동 대 100m 칸 상위 10% 포착률(같은 서비스 모형)", maup,
               {"wave": "사건", "input": "입력", "unit": "단위", "model": "순위", "scope": "집계", "n_gu": "구 수",
                "cap10": "상위 10% 포착률", "oracle_cap10": "ORACLE 상한(상위 10%)"},
               f"{limits} 새 계산 없이 E1(2025)·E2(2022 겹밖) 요약 표에서 옮겼다. 상위 10% 포착률은 구 안에서 단위를 순위대로"
               " 점검해 P4 필지 10%를 점검할 때 찾는 기록 비율이다. 2025는 예보 9개 구 합계(구별 값을 기록 수로 가중),"
               f" 2022는 2022 기록 {VAL22_MIN_POS}건 이상 구의 단순 평균이라 두 사건의 집계 방식이 다르므로 같은 사건·입력 안에서"
               " 동과 100m 칸을 비교한다. ORACLE은 관측 기록으로 매긴 완벽한 순위의 상한이며 단위가 작을수록 상한도 높다."),
        _table("resid_class", "2025 잔차 등급(예보 9개 구, 공개 동)", rc, {"gu": "구", "dong": "동", "class": "등급"},
               "등급만 싣는다(잔차 원값 비공개). 과소 예측 r > 2(기록이 예측보다 많음), 과대 예측 r < −2, 나머지 보통."
               f" P4 {DONG_MIN_P4}필지 이상이고 보정 예측 1건 이상인 동."),
        _table("lisa_resid", "2025 잔차 LISA 군집(예보 9개 구, 공개 동)", li, {"gu": "구", "dong": "동", "class": "등급"},
               "높음-높음·낮음-낮음은 잔차가 비슷한 동끼리 모인 군집, 높음-낮음·낮음-높음은 주변과 반대인 동이다."
               f" 유의 수준 0.05(순열 {LISA_PERM}회). P4 {DONG_MIN_P4}필지 이상 동 중 계산 대상(보정 예측 1건 이상, 이웃 있음)인 동."),
    ]
    figures = [{"src": f"assets/fig/{f}", "alt": FIGURES[f][1], "caption": FIGURES[f][2]} for f in E6_FIGURES]
    return {"tables": tables, "curves": [], "claims": [], "note": note, "figures": figures}


# --- 쓰기 ---

def _forbidden(node, where: str = "") -> list[str]:
    if isinstance(node, dict):
        out = [f"{where}.{k}" for k in node if k in FORBIDDEN_KEYS]
        return out + [p for k, v in node.items() for p in _forbidden(v, f"{where}.{k}")]
    if isinstance(node, list):
        return [p for i, v in enumerate(node) for p in _forbidden(v, f"{where}[{i}]")]
    return []


def _encode(name: str, obj: dict) -> bytes:
    """계약 JSON 바이트(contract_for(name) 값의 contract 키를 맨 앞에, UTF-8 BOM 없음, 압축 구분자). 금지 키가 있으면 ValueError.

    name은 out(web/data) 기준 상대 경로(write_all) 또는 파일 이름(write_evidence)이다.
    """
    doc = {"contract": contract_for(name), **{k: v for k, v in obj.items() if k != "contract"}}
    if bad := _forbidden(doc):
        raise ValueError(f"{name}: 금지 키 {bad[:5]}")
    return json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def _write_bytes(path: Path, b: bytes) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b)
    return len(b)


def _write_json(path: Path, obj: dict) -> int:
    """계약 JSON 하나를 쓰고 바이트 수를 돌려준다."""
    return _write_bytes(path, _encode(path.name, obj))


def write_evidence(name: str, obj: dict, out: Path) -> int:
    """out/evidence/{name}.json을 쓰고 바이트 수를 돌려준다."""
    return _write_json(Path(out) / "evidence" / f"{name}.json", obj)


def _dong_frame(static: pd.DataFrame, t: dict[str, pd.DataFrame], ind: pd.DataFrame) -> pd.DataFrame:
    """dong_rows 입력(403개 동 합본). p65·pbasic·취약 표시는 공개 동 지표(rep('e5'))에서 가져온다."""
    pre = t["dong_preset"].rename(columns={p: f"pre_{p}" for p in PRESET_IDS})
    rain = t["dong_rain"].rename(columns={p: f"rain_{p}" for p in PRESET_IDS})
    xy = static.groupby("adm_cd2", as_index=False).agg(sgg=("sgg", "first"), mx=("x5179", "mean"), my=("y5179", "mean"))
    lng, lat = _TO_LL.transform(xy["mx"].to_numpy(), xy["my"].to_numpy())
    b = _boundary()
    geo = pd.DataFrame({"adm_cd2": b["adm_cd2"], "gu": b["gu"], "dong": b["dong"], "area_km2": b.geometry.area / 1e6})
    d = (t["dong_curve"].rename(columns={"n": "n_p4"})
         .merge(pre, on="adm_cd2", how="inner", validate="one_to_one")
         .merge(rain, on="adm_cd2", how="inner", validate="one_to_one")
         .merge(xy.assign(lat=lat, lng=lng)[["adm_cd2", "sgg", "lat", "lng"]], on="adm_cd2", how="inner", validate="one_to_one")
         .merge(geo, on="adm_cd2", how="left", validate="one_to_one")
         .merge(ind[["adm_cd2", "n_p4", "p65", "pbasic", "top_p65", "top_pbasic"]].rename(columns={"n_p4": "n_ind"}),
                on="adm_cd2", how="left", validate="one_to_one"))
    if len(d) != len(t["dong_curve"]) or d[["gu", "dong", "area_km2"]].isna().any().any():
        raise ValueError("동 합본: 동 표·경계가 맞지 않는다")
    pub = d["n_p4"] >= DONG_MIN_P4
    if set(d.loc[pub, "adm_cd2"]) != set(ind["adm_cd2"]) or not (d.loc[pub, "n_p4"] == d.loc[pub, "n_ind"]).all():
        raise ValueError("동 합본: 공개 동 지표(dong_indicators.csv)의 동·필지 수가 동 표와 다르다")
    return d.drop(columns="n_ind")


def _cell_frame(t: dict[str, pd.DataFrame]) -> pd.DataFrame:
    """cell_rows 입력(모든 (sgg, cell_id) 칸). ll은 칸 중심(x0 + 50, y0 + 50)을 4326으로 바꾼 값."""
    key = ["sgg", "cell_id"]
    c = (t["cell_curve"]
         .merge(t["cell_preset"].rename(columns={p: f"pre_{p}" for p in PRESET_IDS}), on=key, how="inner", validate="one_to_one")
         .merge(t["cell_rain"].rename(columns={p: f"rain_{p}" for p in PRESET_IDS}), on=key, how="inner", validate="one_to_one")
         .merge(t["cell_major"][[*key, "adm_cd2"]], on=key, how="inner", validate="one_to_one"))
    if len(c) != len(t["cell_curve"]):
        raise ValueError("칸 합본: 칸 표의 키가 맞지 않는다")
    x0, y0 = zip(*((int(a), int(b)) for a, b in (str(s).split("_") for s in c["cell_id"])))
    lng, lat = _TO_LL.transform(np.asarray(x0, dtype=float) + CELL_M / 2, np.asarray(y0, dtype=float) + CELL_M / 2)
    return c.assign(lat=lat, lng=lng)


TABLES: tuple[str, ...] = ("dong_curve", "dong_preset", "dong_rain", "cell_curve", "cell_preset", "cell_rain", "gu_rain",
                           "cell_major")


def _tables() -> dict[str, pd.DataFrame]:
    """비공개 proc('tables', '<이름>.parquet') 표(TABLES)."""
    return {n: pd.read_parquet(proc("tables", f"{n}.parquet")) for n in TABLES}


def _dong_indicators() -> pd.DataFrame:
    return pd.read_csv(rep("e5", "dong_indicators.csv"), dtype={"adm_cd2": str, "sgg": str})


def public_cells(static: pd.DataFrame) -> pd.DataFrame:
    """공개 칸 [sgg, cell_id, n_p4]((sgg, cell_id) 오름차순). write_all과 같은 경로(_dong_frame → dong_rows로 공개 동,
    _cell_frame → cell_rows)로 구하므로 칸 파일 cells/{gu}.json의 칸과 같다. c11(cell_info.csv)이 쓴다."""
    t = _tables()
    shown = {d["adm_cd2"] for d in dong_rows(_dong_frame(static, t, _dong_indicators()))}
    cells = cell_rows(_cell_frame(t), shown)
    return pd.DataFrame([(g, c["id"], c["n_p4"]) for g, cs in cells.items() for c in cs], columns=["sgg", "cell_id", "n_p4"])


def _synthetic(d: pd.DataFrame, c: pd.DataFrame, static: pd.DataFrame) -> None:
    """비상 경로(E2가 늦을 때): idx = 2^(−z(동 평균 slope_c))·exp(0.05·(r − 60)). 칸은 다수 동의 z를 쓴다. 제자리 수정."""
    m = static.groupby("adm_cd2")["slope_c"].mean()
    f = 2.0 ** (-(m - m.mean()) / m.std(ddof=0))
    for t in (d, c):
        s = t["adm_cd2"].map(f).to_numpy(float)
        t[LEVEL_COLS] = s[:, None] * np.exp(0.05 * (RAIN_GRID - RAIN_FIXED))[None, :]
        for p in PRESET_IDS:
            t[f"pre_{p}"] = s * np.exp(0.05 * (t[f"rain_{p}"].to_numpy(float) - RAIN_FIXED))


def _known_gu(gu_codes: dict[str, str]) -> dict[int, set[str]]:
    """사건 → 구 합계가 다른 공개 파일에 있는 구 코드: 2020–24는 E2 strata.csv 층, 2025는 E1 by_gu.csv 구(모두 20건 이상)."""
    strata = _read(rep("e2", "strata.csv"))
    known = {int(w): {gu_codes[str(g)] for g in s["gu"]} for w, s in strata.groupby("wave")}
    known[EVENT_WAVE] = {gu_codes[str(g)] for g in _read(rep("e1", "by_gu.csv"))["gu"].unique()}
    return known


def _public_dong_sums(gu_codes: dict[str, str]) -> dict[int, dict[str, int]]:
    """사건 → {구 코드: 공개된 그 구 공개 동 기록 합}(판정 R54(a)). 2025 E1 by_gu.csv의 단위 동 Y(n_rec)는 적격 동
    (P4 30필지 이상 = 공개 동)의 기록 합이고 순위·입력과 무관하게 구마다 하나다."""
    bg = _read(rep("e1", "by_gu.csv"))
    ys = bg[bg["unit"] == "dong"].groupby("gu")["Y"].unique()
    if (ys.map(len) != 1).any():
        raise ValueError("E1 by_gu.csv: 같은 구의 동 Y가 순위·입력마다 다르다")
    return {EVENT_WAVE: {gu_codes[str(g)]: int(v[0]) for g, v in ys.items()}}


def write_all(out: Path, synthetic: bool = False, info: dict | None = None) -> dict[str, int]:
    """계약 파일 전부를 out(web/data)에 쓰고 {out 기준 상대 경로: 바이트}를 돌려준다. 그림은 '../assets/fig/<이름>'.

    쓰기 전에 모든 문서를 만들고 검사한다: 순위 일치(합성이 아닐 때, 위반이면 ValueError), 기록 가림 범위 검사
    (2025 known 구는 E1 by_gu 동 기록 수 = 공개 동 합 관계, 판정 R54(a)), 금지 키, 계약 크기 예산(budget_problems).
    하나라도 걸리면 아무 파일도 쓰지 않는다. info를 넘기면 가림 요약·순위 검사·칸 수·빠지는 동 수 등 집계를 채운다.
    evidence는 rep()에 산출물이 있는 것(e1, e2, e3, e4, e5, e6)과 e7(칸 강우 반응 표의 공개 칸 집계, e7_doc)을 쓴다.
    cell_info/{gu}.json은 rep('web', 'cell_info.csv')(c11)와 rep('web', 'cell_why.csv')(c17, 계약 1.3 why)에서 만들고,
    둘 중 하나라도 없으면 FileNotFoundError, 칸 파일과 칸 집합이 다르면 ValueError다(V13).
    그림은 FIGURES에 있는 것만 복사한다.
    30필지 미만 동 집계는 rep('data')에 쓴다(판정 R16).
    """
    out = Path(out)
    info = {} if info is None else info
    static = features.unit_static()
    if len(static) != N_TOTAL_P4:
        raise ValueError(f"서울 P4 필지 {len(static)} ≠ {N_TOTAL_P4}")
    t = _tables()
    ind = _dong_indicators()
    service = json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))["service_model"]
    gu_names = _gu_names()
    gu_codes = {v: k for k, v in gu_names.items()}

    dframe, cframe = _dong_frame(static, t, ind), _cell_frame(t)
    if synthetic:
        _synthetic(dframe, cframe, static)
    dongs = dong_rows(dframe)
    table = {"dongs": dongs}
    shown = {d["adm_cd2"] for d in dongs}
    cells = cell_rows(cframe, shown)
    ge5 = int((cframe["n"] >= CELL_MIN_P4).sum())
    info["cells"] = {"n_ge5": ge5, "n_shown": sum(map(len, cells.values())), "n_gu": len(cells),
                     "max_per_gu": max(map(len, cells.values()))}
    ci_path = rep("web", "cell_info.csv")                       # c11이 공개 칸으로 쓴 소재지 라벨·구역 조건(계약 1.2)
    if not ci_path.exists():
        raise FileNotFoundError("reports/course/web/cell_info.csv가 없다: scripts/course/c11_cell_info.py를 먼저 실행한다")
    why_table = read_cell_why(rep("web", "cell_why.csv"))       # c17이 공개 칸으로 쓴 구역 조건 몫(계약 1.3), 없으면 FileNotFoundError
    cell_info = cell_info_docs(read_cell_info(ci_path), cells, why_table)
    ci = [v for d in cell_info.values() for v in d["cells"].values()]
    info["cell_info"] = {"n_cells": len(ci), "n_road": sum(v["road"] is not None for v in ci),
                         "n_bjd_only": sum(v["road"] is None and v["bjd"] is not None for v in ci),
                         "n_none": sum(v["road"] is None and v["bjd"] is None for v in ci),
                         "n_why": sum(CELL_INFO_WHY in v for v in ci)}

    rank_errs: list[str] = []
    if not synthetic:
        rank_errs = check_rank_consistency(table, pd.read_parquet(proc("e1_rankings.parquet")), service)
        info["rank_check"] = rank_errs
        if rank_errs:
            raise ValueError(f"순위 일치 검사 실패(Review Focus 1): {rank_errs[:5]}")

    facts = json.loads(proc("e1_story_facts.json").read_text(encoding="utf-8"))
    ev = _read(rep("e2", "event_out.csv"))
    seoul_public = {int(w): int(p) for w, p in ev.groupby("held_wave")["pos"].first().items()}
    seoul_public[EVENT_WAVE] = int(facts["rec2025_total"])
    labels = data.load_labels(TRAIN_WAVES)
    counts = record_counts(static, labels, pd.read_parquet(proc("e1_dong_2025.parquet")), shown)
    records, rec_info = records_doc(counts, _known_gu(gu_codes), seoul_public, _public_dong_sums(gu_codes))
    info["records"] = rec_info
    train = counts[counts["wave"].isin(TRAIN_WAVES)]
    share22 = float(train.loc[train["wave"] == 2022, "n_rec"].sum() / train["n_rec"].sum())
    hr = (labels[labels["y"] == 1].merge(data.load_panel_rain(TRAIN_WAVES), on=["unit_id", "wave"], how="inner",
                                         validate="one_to_one")
          .merge(static[["unit_id", "gu"]], on="unit_id", how="inner", validate="many_to_one"))
    high_rain_gu = {int(w): int(n) for w, n in hr[hr["rain60"] > RAIN_HIGH_MM].groupby("wave")["gu"].nunique().items()}

    gr = t["gu_rain"]
    story = {"gu_rain": {str(s): {p: round(float(r[p]), 1) for p in PRESET_IDS} for s, r in zip(gr["sgg"], gr.to_dict("records"))},
             "facts": {k: mask_value(int(facts[k])) if k in RECORD_FACTS else
                       (int(facts[k]) if isinstance(facts[k], int) else round_sig(facts[k])) for k in FACT_KEYS}}
    meta = {
        "synthetic": bool(synthetic), "generated": date.today().isoformat(),
        "model": {"id": "synthetic" if synthetic else service,
                  "label": "합성 자료(실제 모형이 아니다)" if synthetic else MODEL_LABELS.get(service, service),
                  "train_waves": list(TRAIN_WAVES), "features": list(FEATURES)},
        "levels": [int(v) for v in RAIN_GRID], "n_total_p4": N_TOTAL_P4,
        "thresholds": {"dong_min_p4": DONG_MIN_P4, "cell_min_p4": CELL_MIN_P4, "mask_min": MASK_RANGE[0], "mask_max": MASK_RANGE[1]},
        "presets": [{"id": p, "label": PRESET_LABELS[p], "window": _window_text(*PRESETS[p])} for p in PRESET_IDS],
        "gu": [{"gu_cd": g, "gu": n, "forecast_2025": n in FORECAST_GU} for g, n in sorted(gu_names.items())],
        "attribution": list(ATTRIBUTION),
    }
    geo = dong_geojson()
    if len(geo["features"]) != SEOUL_DONGS:
        raise ValueError(f"동 경계 {len(geo['features'])}개 ≠ {SEOUL_DONGS}")
    docs: dict[str, dict] = {
        "meta.json": meta, "dong.geojson": geo, "gu.geojson": gu_geojson(), "dong_table.json": table,
        "records.json": records, "story.json": story, "indicators.json": {"cards": indicators.CARDS},
        **{f"cells/{g}.json": {"gu_cd": g, "cells": c} for g, c in cells.items()},
        **{f"cell_info/{g}.json": d for g, d in cell_info.items()},
    }
    if all(rep("e1", n).exists() for n in ("by_gu.csv", "summary.csv", "parcel_2025.csv", "curves.json", "tests.json")):
        docs["evidence/e1.json"] = e1_doc(rep("e1"), gu_codes, float(facts["eunpyeong_share_2025"]))
    if all(rep("e2", n).exists() for n in ("selection.json", "g1_grid.csv", "strata_auc_60.csv",
                                           "capture_2022_summary.csv", "fold_pooled.csv", "event_out.csv")):
        docs["evidence/e2.json"] = e2_doc(rep("e2"), share22, high_rain_gu)
    if rep("e3", "shap_abs_mean.csv").exists():
        docs["evidence/e3.json"] = e3_doc(rep("e3"))
    if (e4 := e4_doc(rep("e4"))) is not None:
        docs["evidence/e4.json"] = e4
    if all(rep("e5", n).exists() for n in E5_FILES):
        docs["evidence/e5.json"] = e5_doc(rep("e5"))
    if all(rep("e6", n).exists() for n in E6_FILES):
        docs["evidence/e6.json"] = e6_doc(rep("e6"))
    # E7: 비공개 proc 표 cell_curve(+ 다수 동)의 공개 칸 집계. 칸 파일(cells/*.json)과 같은 칸·같은 값(합성이면 합성 값)
    docs["evidence/e7.json"] = e7_doc(cframe, [int(v) for v in RAIN_GRID], shown)
    info["e7"] = {"table": "cell_curve", "n_cells_public": info["cells"]["n_shown"], "n_gu": info["cells"]["n_gu"]}
    all_figs = sorted(rep("fig").glob("*.png"))
    figs = [f for f in all_figs if f.name in FIGURES and f"evidence/{FIGURES[f.name][0]}.json" in docs]
    for f in figs:                                              # FIGURES에 있고 그 evidence를 쓰는 그림만 복사·참조한다
        name, alt, caption = FIGURES[f.name]
        entry = {"src": f"assets/fig/{f.name}", "alt": alt, "caption": caption}
        if entry not in docs[f"evidence/{name}.json"]["figures"]:   # e3_doc·e6_doc은 자기 그림을 이미 싣는다
            docs[f"evidence/{name}.json"]["figures"].append(entry)
    info["figures_unlisted"] = [f.name for f in all_figs if f not in figs]

    encoded = {rel: _encode(rel, doc) for rel, doc in docs.items()}          # 금지 키 검사 포함
    sizes = {rel: len(b) for rel, b in encoded.items()} | {f"../assets/fig/{f.name}": f.stat().st_size for f in figs}
    if problems := budget_problems(sizes):                                  # 쓰기 전에 메모리에서 크기 예산을 본다
        raise ValueError(f"계약 크기 예산 초과(아무것도 쓰지 않았다): {problems}")
    for rel, b in encoded.items():
        _write_bytes(out / rel, b)
    fig_dir = out.parent / "assets" / "fig"
    fig_dir.mkdir(parents=True, exist_ok=True)
    for f in figs:
        shutil.copyfile(f, fig_dir / f.name)

    hidden = dframe[dframe["n_p4"] < DONG_MIN_P4]
    excluded = {
        "note": ("P4 30필지 미만 동은 공개 표·화면에서 빼고, 구·서울 평균(기준값)도 P4 30필지 이상 동 필지로만 구한다."
                 " 이 동들의 필지는 구·서울 기록 합계에는 들어간다. 다수 동이 빠지는 동인 100m 칸도 표시하지 않는다."),
        "dong_min_p4": DONG_MIN_P4, "n_dong_boundary": SEOUL_DONGS, "n_dong_with_p4": int(len(dframe)),
        "n_dong_no_p4": SEOUL_DONGS - int(len(dframe)), "n_dong_public": len(dongs), "n_dong_excluded": int(len(hidden)),
        "n_p4_total": N_TOTAL_P4, "n_p4_excluded": int(hidden["n_p4"].sum()),
        "share_p4_excluded": round(float(hidden["n_p4"].sum()) / N_TOTAL_P4, 6),
        "cell_min_p4": CELL_MIN_P4, "n_cells_ge5": ge5, "n_cells_shown": info["cells"]["n_shown"],
        "n_cells_excluded_dong": ge5 - info["cells"]["n_shown"],
    }
    rep("data", "excluded_small_dong.json").write_text(json.dumps(excluded, ensure_ascii=False, indent=2), encoding="utf-8")
    info["excluded"] = excluded
    info["evidence"] = sorted(r for r in docs if r.startswith("evidence/"))
    return sizes
