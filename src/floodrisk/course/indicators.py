"""E5 지표: 구 안 상대 위험(FLQ_구), 입지 민감도(FLQ_서울60), 구 안 위험 점유율(S_u), P4 규모·밀도,
취약 상위 25%, 타당성, 지표 카드 7장.

기준 평균(쟁점 9): 구·서울 평균은 공개 동(P4 30필지 이상)만으로 구한다. 이 모듈의 함수는 넘겨받은 표의 행
전부를 기준으로 쓰므로, 호출자가 공개 동 표를 넘긴다. 구 안 위험 점유율(쟁점 4)은 선택 구 안 비중이고 서울 기준
점유율은 쓰지 않는다. 해석은 "기록과의 연관"이다.
"""
from __future__ import annotations

import geopandas as gpd
import numpy as np
import pandas as pd
from scipy.stats import spearmanr

from floodrisk.config import CRS, raw

_SEOUL_SIDO = "11"

# 지표 카드(계약 indicators.json의 cards). 식·단위 문자열은 계획 Task 11 그대로다.
# 시점 근거: scripts/panel/03_build_analysis.py 112–114행(2025 사건 행: p65 = dong_age_202504 = 주민등록인구
# 원자료 Q202504의 "2025. 4/4", pbasic = 수급자 2024년 인원 ÷ 같은 주민등록인구).
# 모형 정적 특성 시점: 사용승인 연도·지상 층수·세대수 = 건축물대장 2026-10 일괄(scripts/prototype/B/analyze_b2.py 1행
# → b2_proxy_buildings.csv), 상대 고도·경사 = FABDEM V1-2(data/raw/fabdem/_source.json, 지형 기준일은 원자료에 없다),
# 흔적 거리 = 2010·2011년 침수흔적도(features.trace_zip). p65·pbasic은 모형 특성이 아니다.
# 2010–11 침수흔적 거리는 "이력 명단"과 구분해 "명단이 아니라 순서에 쓰는 정보"로 적는다(계획 문구 규칙, v4 §5).
_TRACE_NOTE = "명단이 아니라 순서에 쓰는 정보"
_MODEL_SOURCE = ("E2 선택 서비스 모형 G1(단조·강우 가법 LightGBM, 2020·2022·2023·2024 침수 기록으로 학습)의 필지 예측 p̂. "
                 "특성: 기록 창 안 최대 60분 강우, 상대 고도·경사(FABDEM V1-2, CC BY-NC-SA 4.0), 사용승인 연도·지상 층수·"
                 f"세대수(건축물대장 2026-10), 2010–11 침수흔적 거리(서울시 침수흔적도, {_TRACE_NOTE})")
_STATIC_TIME = ("정적 특성: 사용승인 연도·지상 층수·세대수 건축물대장 기준월 2026-10, 상대 고도·경사 FABDEM V1-2(Hawker 외,"
                f" 2022), 침수흔적 거리 2010·2011년 서울시 침수흔적도({_TRACE_NOTE})")
_P4_SOURCE = "건축물대장 표제부·층별개요(기준월 2026-10): 지하층 용도 주거, 아파트·공관 제외, 사용승인 2022-08-08 이전"
_RISK_NOTE = ("2020–24 침수 기록과의 연관을 학습한 값이며 인과 효과가 아님. 사건 수준이 모호해 절대 확률은 보정하지 않았고"
              " 상대 값만 표시함. P4 필지 단위 값이며 가구 수가 아님(필지 ≠ 가구)")
_POP_NOTE = ("침수 기록과의 연관을 보인 지표가 아니라 점검 시 함께 보는 동 단위 인구 특성. 동 전체 주민등록인구 기준 비율이며"
             " P4 필지 거주자 비율이 아님(필지 ≠ 가구). 위험 지표는 사건 수준이 모호해 절대 확률을 보정하지 않음")
# 강우 시나리오 이름 = 지금 담당자 탭 강우 시나리오 메뉴(web/js/view_scenario.js SCENARIO_OPTIONS, Part 1 잔여 R3). 과거 호우 재현의
# 사건 창은 그대로 적는다(settings.PRESETS)
_SCENARIO_TIME = ("강우: 선택한 시나리오 s(담당자 탭 강우 시나리오: 적용 안 함 = 구 전체 60mm 균일,"
                  " 기상청 예보 앞으로 3일(4–7일은 비 올 가능성)·기상청 예보 앞으로 24시간,"
                  " 예보 가정(시연) 시간당 40·60mm, 과거 호우 재현 2022.8.8·2025.8.13(2022-08-08 00:00–08-09 12:00·2025-08-13 00:00–08-14 12:00),"
                  f" 가상 강우 집중). {_STATIC_TIME}")

CARDS: list[dict] = [
    {
        "id": "flq_gu",
        "name": "구 안 상대 위험",
        "formula": "FLQ_구,u(s) = [Σ_{i∈u} p̂_i(s) / N_u] ÷ [Σ_{i∈g} p̂_i(s) / N_g]",
        "unit": "배(선택 구 평균 = 1)",
        "time": _SCENARIO_TIME,
        "source": f"{_MODEL_SOURCE}. 구 평균(N_g)은 선택 구의 P4 30필지 이상 동 필지로 구함",
        "interpretation": f"선택 구 평균 대비 동의 상대 위험. 1보다 크면 구 평균보다 높음. {_RISK_NOTE}",
    },
    {
        "id": "flq_seoul60",
        "name": "입지 민감도",
        "formula": "FLQ_서울,u = [Σ_{i∈u} p̂_i(60) / N_u] ÷ [Σ_{i∈서울} p̂_i(60) / N]",
        "unit": "배(서울 평균 = 1)",
        "time": f"가상 시나리오: 서울 전체 기록 창 안 최대 60분 강우 60mm 균일. {_STATIC_TIME}",
        "source": f"{_MODEL_SOURCE}. 서울 평균(N)은 P4 30필지 이상 동 필지로 구함",
        "interpretation": ("강우를 서울 전체에 같게 두었을 때 지형·건물·과거 침수흔적(2010–11 침수흔적 거리,"
                           f" {_TRACE_NOTE})만으로 본 동의 상대 위험. 1보다 크면 서울 평균보다 높음. {_RISK_NOTE}"),
    },
    {
        "id": "s_share",
        "name": "구 안 위험 점유율",
        "formula": "S_u(s) = Σ_{i∈u} p̂_i(s) ÷ Σ_{i∈g} p̂_i(s)",
        "unit": "구 안 비중(%)",
        "time": _SCENARIO_TIME,
        "source": f"{_MODEL_SOURCE}. Σ_{{i∈g}}는 선택 구의 P4 30필지 이상 동 필지 합",
        "interpretation": ("현재 시나리오에서 선택 구 위험 합 중 동이 차지하는 몫. 상대 위험과 P4 필지 수를 함께 반영한"
                           f" 점검 규모. 서울 기준 점유율은 쓰지 않음. {_RISK_NOTE}"),
    },
    {
        "id": "p4_count",
        "name": "반지하 주거 필지 수(P4)",
        "formula": "N_u",
        "unit": "필지",
        "time": "건축물대장 기준월 2026-10, 사용승인 2022-08-08 이전 건물",
        "source": f"{_P4_SOURCE}. 행정동 경계 ver20220701(vuski/admdongkor)",
        "interpretation": ("반지하 주거 건물이 있는 필지 수. 한 필지에 여러 가구가 살 수 있어 가구 수가 아님(필지 ≠ 가구)."
                           " 침수 기록과의 연관을 보인 지표가 아닌 규모 지표. 공개 표·화면은 30필지 이상 동만 표시."
                           " 위험 지표는 사건 수준이 모호해 절대 확률을 보정하지 않음"),
    },
    {
        "id": "p4_density",
        "name": "반지하 주거 필지 밀도",
        "formula": "N_u ÷ A_u",
        "unit": "필지/km²(A_u: EPSG:5179 면적)",
        "time": "건축물대장 기준월 2026-10, 행정동 경계 ver20220701",
        "source": f"{_P4_SOURCE}. 행정동 경계 ver20220701(vuski/admdongkor), 면적은 EPSG:5179에서 계산",
        "interpretation": ("동 면적 1km²당 반지하 주거 필지 수. 필지 ≠ 가구. 침수 기록과의 연관을 보인 지표가 아닌 밀집도"
                           " 지표. 위험 지표는 사건 수준이 모호해 절대 확률을 보정하지 않음"),
    },
    {
        "id": "p65",
        "name": "65세 이상 인구 비율",
        "formula": "65세 이상 인구 ÷ 총인구",
        "unit": "비율(취약 1순위 = 서울 동 상위 25%)",
        "time": "2025년 4/4분기 주민등록인구(내국인). 2025.8.13 사건 이후 시점",
        "source": "서울시 주민등록인구(내국인 각 세별/동별, 서울 열린데이터광장 DT201004O020029)",
        "interpretation": ("동 인구 중 65세 이상 비율. P4 필지가 있는 서울 403개 동의 75백분위(선형 보간) 이상을 취약"
                           f" 1순위로 표시. {_POP_NOTE}"),
    },
    {
        "id": "pbasic",
        "name": "기초생활수급자 비율",
        "formula": "기초생활수급자 ÷ 총인구",
        "unit": "비율(취약 1순위 = 서울 동 상위 25%)",
        "time": "수급자 2024년(12월 기준), 총인구 2025년 4/4분기 주민등록인구(내국인)",
        "source": ("서울시 국민기초생활보장 수급자 통계(동별 총 수급자 인원, 서울 열린데이터광장 DT201004O1100342020),"
                   " 서울시 주민등록인구(DT201004O020029)"),
        "interpretation": ("동 인구 중 기초생활수급자 비율. P4 필지가 있는 서울 403개 동의 75백분위(선형 보간) 이상을"
                           f" 취약 1순위로 표시. {_POP_NOTE}"),
    },
]

# 공개 dong_indicators.csv 열 설명(indicator_cards.json의 columns)
DONG_COLUMNS: dict[str, str] = {
    "adm_cd2": "행정동 코드(10자리, ver20220701)",
    "sgg": "구 코드(5자리)",
    "name": "행정동 이름",
    "n_p4": "반지하 주거 필지 수(P4). 30필지 이상 동만 수록",
    "dens_km2": "반지하 주거 필지 밀도(필지/km², 면적 EPSG:5179)",
    "flq_seoul60": "입지 민감도: 서울 균일 60mm 가상 시나리오의 서울 평균 대비 상대 위험(서울 평균 = P4 30필지 이상 동 필지)",
    "flq_gu60": "구 안 상대 위험의 60mm 균일 기준값(구 평균 = 그 구의 P4 30필지 이상 동 필지, N 가중 평균 1)",
    "s_gu60": "구 안 위험 점유율의 60mm 균일 기준값(0–1 비율, 구마다 합 1). 화면은 현재 시나리오의 구 안 위험 점유율을 따로 계산",
    "p65": "65세 이상 인구 비율(2025년 4/4분기 주민등록인구)",
    "pbasic": "기초생활수급자 비율(수급자 2024년 ÷ 2025년 4/4분기 주민등록인구)",
    "top_p65": "취약 1순위(p65가 P4 필지가 있는 403개 동의 75백분위 이상)",
    "top_pbasic": "취약 1순위(pbasic이 P4 필지가 있는 403개 동의 75백분위 이상)",
}

VALIDITY_VARS: dict[str, str] = {
    "dens_km2": "P4 밀도(필지/km²)",
    "slope_c": "동 평균 경사(slope_c, 99백분위 절단)",
    "rec22": "2022 기록률(동 P4 필지 중 2022 침수 기록 비율)",
}


def flq_within(df: pd.DataFrame, val: str = "mean", n: str = "n", by: str = "sgg") -> pd.Series:
    """by 안 상대 위험 = val / (Σ n·val / Σ n). 기준 평균은 df의 by 안 행 전부로 구한다."""
    g = df[by]
    ref = (df[n] * df[val]).groupby(g).transform("sum") / df[n].groupby(g).transform("sum")
    return df[val] / ref


def flq_seoul(df: pd.DataFrame, pref: float, val: str = "mean") -> pd.Series:
    """서울 기준 상대 위험 = val / pref."""
    return df[val] / float(pref)


def s_share(df: pd.DataFrame, val: str = "mean", n: str = "n", by: str = "sgg") -> pd.Series:
    """구 안 위험 점유율 = n·val / Σ n·val(by 안)."""
    w = df[n] * df[val]
    return w / w.groupby(df[by]).transform("sum")


def density(n: pd.Series | np.ndarray, area_km2: pd.Series | np.ndarray) -> pd.Series:
    """밀도 = n / area_km2(위치 순서대로). n이 Series면 그 색인을 쓴다."""
    a = np.asarray(area_km2, dtype=float)
    if np.isnan(a).any() or (a <= 0).any():
        raise ValueError("면적은 양수여야 한다")
    s = n.astype(float) if isinstance(n, pd.Series) else pd.Series(np.asarray(n, dtype=float))
    return s / a


def seoul_dongs() -> gpd.GeoDataFrame:
    """서울 행정동 경계(ver20220701, 426개)를 EPSG:5179로: 열 adm_cd2, sgg, name, geometry."""
    g = gpd.read_file(raw("admdong", "HangJeongDong_ver20220701.geojson"),
                      columns=["adm_cd2", "adm_nm", "sgg", "sido"])
    g = g[g["sido"].astype(str) == _SEOUL_SIDO].to_crs(CRS)
    return gpd.GeoDataFrame({
        "adm_cd2": g["adm_cd2"].astype(str).to_numpy(),
        "sgg": g["sgg"].astype(str).to_numpy(),
        "name": [str(s).split()[-1] for s in g["adm_nm"]],
    }, geometry=g.geometry.to_numpy(), crs=g.crs)


def dong_area_km2() -> pd.Series:
    """서울 행정동 면적(km², EPSG:5179). 색인 adm_cd2."""
    g = seoul_dongs()
    return pd.Series(g.geometry.area.to_numpy() / 1e6, index=pd.Index(g["adm_cd2"].to_numpy(), name="adm_cd2"),
                     name="area_km2")


def vuln_top(d: pd.DataFrame, q: float = 0.75) -> pd.DataFrame:
    """취약 1순위: 열 top_p65, top_pbasic(값 ≥ d 전체의 q 분위수, pandas 선형 보간). 빈 값은 False."""
    return pd.DataFrame({f"top_{c}": d[c] >= d[c].quantile(q) for c in ("p65", "pbasic")}, index=d.index)


def validity(dong: pd.DataFrame) -> pd.DataFrame:
    """flq_seoul60과 VALIDITY_VARS 각 열의 Spearman ρ: 열 var, label, rho, n_dong(둘 다 값이 있는 동 수)."""
    rows = []
    for col, label in VALIDITY_VARS.items():
        pair = dong[["flq_seoul60", col]].dropna()
        rho = spearmanr(pair["flq_seoul60"], pair[col]).statistic
        rows.append({"var": col, "label": label, "rho": float(rho), "n_dong": int(len(pair))})
    return pd.DataFrame(rows)
