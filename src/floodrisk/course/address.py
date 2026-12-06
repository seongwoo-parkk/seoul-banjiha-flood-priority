"""100m 칸 소재지 라벨(도로명·법정동)과 구역 조건(칸 평균) 계산(계약 1.2 cell_info).

- 표제부 한 행의 필지 고유번호 = 시군구 5 + 법정동 5 + 대지구분(0 → 1 일반, 1 → 2 산) + 번 4 + 지 4.
- 칸 법정동은 칸 안 필지의 최빈값, 칸 도로명은 서로 다른 필지 수가 가장 많은 도로명이다(그 수가 min_pnu 이상일 때만).
  동점이면 사전순 첫째다. 표제부와 맞는 필지가 없으면 둘 다 None이다.
- 라벨은 도로명·법정동 이름만 쓴다. 번지 숫자는 싣지 않는다(has_number_token으로 검사한다).
- 필지 식별자는 이 모듈과 data.load_unit_pnu 안에서만 쓴다. 반환 표에는 칸 키와 라벨·칸 평균만 있다.
"""
from __future__ import annotations

import re

import numpy as np
import pandas as pd

PLAT_CODE: dict[str, str] = {"0": "1", "1": "2"}     # 대지구분 → 필지 고유번호 11번째 자리(일반 1, 산 2)
SEOUL = "서울특별시"
_PAREN = re.compile(r"\([^)]*\)")
_ROAD = re.compile(r"[가-힣0-9]+(로|길)")
_BJD = re.compile(r"[가-힣0-9]+(동|가)")
_NUMBER = re.compile(r"\d+(-\d+)?(번지)?")
_SPLIT = re.compile(r"[\s()]+")
FACT_COLS: tuple[str, ...] = ("units", "elev_m", "slope_deg", "apr_year", "grnd", "units_mean", "d1011_m")


def pnu_from_title(sgg: str, bjd: str, plat: str, bun: str, ji: str) -> str | None:
    """표제부 시군구·법정동 코드, 대지구분, 번, 지 → 19자리 필지 고유번호. 대지구분이 0·1이 아니면 None."""
    p = PLAT_CODE.get(str(plat).strip())
    if p is None:
        return None
    return f"{str(sgg).strip()}{str(bjd).strip()}{p}{str(bun).strip().zfill(4)}{str(ji).strip().zfill(4)}"


def _after_gu(addr: str | None) -> list[str]:
    """괄호 부분을 지운 주소의 공백 토큰 중 '서울특별시' 다음 '구'로 끝나는 토큰 뒤의 토큰들. 구 토큰이 없으면 빈 목록."""
    if not isinstance(addr, str) or not addr.strip():
        return []
    toks = _PAREN.sub(" ", addr).split()
    start = toks.index(SEOUL) + 1 if SEOUL in toks else 0
    for i in range(start, len(toks)):
        if toks[i].endswith("구"):
            return toks[i + 1:]
    return []


def road_name(addr: str | None) -> str | None:
    """도로명 대지위치 → 도로명(구 토큰 다음에 처음 나오는 '…로'·'…길' 토큰). 없으면 None."""
    return next((t for t in _after_gu(addr) if _ROAD.fullmatch(t)), None)


def bjd_name(jibun_addr: str | None) -> str | None:
    """지번 대지위치 → 법정동 이름(구 토큰 다음에 처음 나오는 '…동'·'…가' 토큰). 없으면 None."""
    return next((t for t in _after_gu(jibun_addr) if _BJD.fullmatch(t)), None)


def has_number_token(label: str) -> bool:
    """공백·괄호로 나눈 토큰 가운데 번지 숫자 모양(403, 403-1, 403번지)이 있으면 True."""
    return any(_NUMBER.fullmatch(t) for t in _SPLIT.split(str(label)) if t)


def _top(pairs: pd.DataFrame, col: str, min_n: int) -> pd.DataFrame:
    """칸마다 서로 다른 필지 수가 가장 많은 col 값(동점이면 사전순 첫째). 그 수가 min_n 미만인 칸은 빠진다."""
    p = pairs.dropna(subset=[col]).drop_duplicates(["sgg", "cell_id", "pnu", col])
    n = p.groupby(["sgg", "cell_id", col], as_index=False).size()
    n = n.sort_values(["sgg", "cell_id", "size", col], ascending=[True, True, False, True], kind="mergesort")
    top = n.drop_duplicates(["sgg", "cell_id"], keep="first")
    return top.loc[top["size"] >= min_n, ["sgg", "cell_id", col]]


def cell_address(units: pd.DataFrame, title: pd.DataFrame, min_pnu: int = 3) -> pd.DataFrame:
    """칸 소재지 라벨. units 열 sgg, cell_id, pnu(필지마다 한 행), title 열 pnu, road, bjd(표제부 행마다 한 행).

    반환 열 sgg, cell_id, road, bjd(units의 모든 칸, (sgg, cell_id) 오름차순). 값이 없으면 None.
    bjd: 칸 안 필지의 법정동 최빈값(필지마다 한 번 센다). road: 서로 다른 필지 수가 가장 많은 도로명, 그 수가 min_pnu 이상일 때만.
    """
    keys = units[["sgg", "cell_id"]].drop_duplicates().sort_values(["sgg", "cell_id"]).reset_index(drop=True)
    t = title[["pnu", "road", "bjd"]].astype(object).where(title[["pnu", "road", "bjd"]].notna(), None)
    pairs = units[["sgg", "cell_id", "pnu"]].merge(t[t["pnu"].notna()], on="pnu", how="inner")
    out = (keys.merge(_top(pairs, "road", min_pnu), on=["sgg", "cell_id"], how="left", validate="one_to_one")
           .merge(_top(pairs, "bjd", 1), on=["sgg", "cell_id"], how="left", validate="one_to_one"))
    return out.astype(object).where(out.notna(), None)[["sgg", "cell_id", "road", "bjd"]]


def cell_facts(us: pd.DataFrame) -> pd.DataFrame:
    """features.unit_static()을 (sgg, cell_id)로 묶은 구역 조건(칸 평균). 열 sgg, cell_id, *FACT_COLS.

    units = 세대수 합, elev_m = 상대 고도 평균(정수), slope_deg = 경사(slope_c, 99백분위 절단) 평균(소수 1자리),
    apr_year·grnd·units_mean = 평균(정수), d1011_m = 2010–11 침수흔적 거리 평균을 10m 단위로 반올림. 반올림은 round(짝수 쪽)다.
    """
    need = ["sgg", "cell_id", "units", "rel_elev", "slope_c", "apr_year", "grnd", "d1011_m"]
    if missing := [c for c in need if c not in us.columns]:
        raise ValueError(f"cell_facts: 열이 없다 {missing}")
    if us[need].isna().any().any():
        raise ValueError(f"cell_facts: 빈 값이 있는 열 {[c for c in need if us[c].isna().any()]}")
    g = us.groupby(["sgg", "cell_id"], as_index=False, sort=True).agg(
        units=("units", "sum"), elev=("rel_elev", "mean"), slope=("slope_c", "mean"), apr=("apr_year", "mean"),
        grnd_m=("grnd", "mean"), units_m=("units", "mean"), d=("d1011_m", "mean"))
    return pd.DataFrame({
        "sgg": g["sgg"].astype(str), "cell_id": g["cell_id"].astype(str),
        "units": g["units"].round().astype("int64"),
        "elev_m": np.round(g["elev"]).astype("int64"),
        "slope_deg": np.round(g["slope"], 1),
        "apr_year": np.round(g["apr"]).astype("int64"),
        "grnd": np.round(g["grnd_m"]).astype("int64"),
        "units_mean": np.round(g["units_m"]).astype("int64"),
        "d1011_m": (np.round(g["d"] / 10) * 10).astype("int64"),
    })
