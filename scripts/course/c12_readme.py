"""c12: 공개 README(public_overlay/README.md)의 생성 블록을 채운다.

usage: py scripts\\course\\c12_readme.py [--readme public_overlay/README.md]

- 채우는 블록(GENERATED): sources, run_steps, indicators, perf, crs, limits, implications. 블록 안은 실행할 때마다 다시 쓴다.
- 나머지 블록(urls, goal, run, service, scope, ai, license)은 README에서 직접 고친다. 이 스크립트는 그 블록을 바꾸지 않고
  비어 있지 않은지만 본다. 빈 블록이 있으면 종료 코드 1.
- 읽는 것: reports/course/e1·e2의 공개 집계, data/raw/<자료>/_source.json(메타데이터만, 원자료 파일은 열지 않는다),
  indicators.CARDS, publish.LIMITS·IMPLICATIONS, export.CRS_TEXT·표시 이름, scripts/course/run_all.ps1.
- 결과는 한계 다음에 적는다. E1(2025) 포착 값은 L1·L0·I1·H2024, 포착 곡선 면적, 집계 3종(예보 9개 구 합계(기록 가중),
  예보 9개 구 평균, 은평구 제외 합계(기록 가중))과 함께 싣는다. E2(2022)는 H2024를 빼고 그 이유를 적는다(설계 §5.2 ⑤).
- 이용 조건은 F0 확인분(sources_verified.md "열린데이터광장 이용 조건" 행)과 11-28 확정분(FABDEM, OSM), 12-07 예보 설계
  3·6.4의 기상청 예보(공공누리 제1유형 출처표시, API_SOURCES)만 적고, 나머지는 "확인 필요"로 둔다.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import pandas as pd

from floodrisk.config import ROOT, path
from floodrisk.course import export, publish
from floodrisk.course.indicators import CARDS
from floodrisk.course.settings import PRESETS, SIGN_MIN_RECORDS, VAL22_MIN_POS, rep

GENERATED: tuple[str, ...] = ("sources", "run_steps", "indicators", "perf", "crs", "limits", "implications")
_BLOCK = re.compile(r"<!-- BEGIN:([\w-]+) -->(.*?)<!-- END:\1 -->", re.S)

# --- 데이터 출처 ---
# 공개 코드(scripts/course, scripts/panel 01–05, src/floodrisk/course)가 읽는 원자료. 값: (기관·ID 앞부분, 쓰는 곳, 이용 조건)
_SEOUL_TERMS = "열린데이터광장 이용약관(출처 표시, 서울특별시 공공데이터 명시)"
SOURCES: dict[str, tuple[str, str, str]] = {
    "seoul_flood_trace": ("서울특별시", "침수 기록(2020·2022–2025), 2010·2011 흔적 거리(신뢰성 논란이 있는 자료)",
                          f"이용허락범위 제한 없음, {_SEOUL_TERMS}"),
    "building_register": ("국토교통부 건축HUB", "P4 선정, 사용승인 연도·지상 층수·세대수", "확인 필요"),
    "gis_building": ("국토교통부 V-World", "건물 위치(필지 연결)", "확인 필요"),
    "fabdem": ("University of Bristol(Hawker et al. 2022)", "상대 고도·경사", "CC BY-NC-SA 4.0(비상업)"),
    "admdong": ("vuski/admdongkor(GitHub)", "행정동 경계(ver20220701)", "확인 필요"),
    "seoul_rain_10min": ("서울특별시", "기록 창 안 최대 60분 강우", f"{_SEOUL_TERMS}. 데이터셋 이용허락범위 확인 필요"),
    "seoul_rain_gauge": ("서울특별시", "강우량계 위치(강우 보간)", f"{_SEOUL_TERMS}. 데이터셋 이용허락범위 확인 필요"),
    "seoul_resident_pop_age": ("서울특별시", "지표 카드: 65세 이상 인구 비율", f"{_SEOUL_TERMS}. 데이터셋 이용허락범위 확인 필요"),
    "seoul_basic_livelihood": ("서울특별시", "지표 카드: 기초생활수급자 비율",
                               f"{_SEOUL_TERMS}. 데이터셋 이용허락범위 확인 필요"),
    "mois_household_size": ("행정안전부", "패널 03의 동 세대원수 변수(과제 모형 특성 아님)", "확인 필요"),
}
_ID_FROM_NAME = {"gis_building": "AL_D010", "admdong": "ver20220701"}       # _source.json에 id 키가 없는 자료
_URL_OVERRIDE = {"admdong": "https://github.com/vuski/admdongkor"}         # url 키가 <ver> 자리표시 주소라 저장소 주소를 쓴다

# 예보 Task 7: 기상청 예보(공공데이터포털 오픈 API). 내려받은 원자료(data/raw/<자료>/_source.json)가 없어 행을 여기에 적는다(파일 자료 행 뒤).
# 출처: 설계 docs/superpowers/specs/2026-12-07-forecast-backend-design.md 3(단기예보 15084084, 공공누리 제1유형(출처표시), 중기예보 15059468),
# 6.4(README 데이터 출처 = 기상청 단기·중기예보, 공공누리 제1유형 출처표시), 6.5(활용신청 서비스 이름). 접근일 = 로컬 실호출 확인일
_KOGL1 = "공공누리 제1유형(출처표시)"
API_SOURCES: tuple[dict[str, str], ...] = (
    {"자료": "기상청_단기예보 조회서비스(단기예보 getVilageFcst, 1시간 강수량)", "기관·ID": "기상청 · data.go.kr 15084084",
     "쓰는 곳": "담당자 탭 기상청 예보 시나리오(격자별 최대 1시간 강수량, 서버 함수가 중계)",
     "URL": "https://www.data.go.kr/data/15084084/openapi.do", "접근일": "2026-12-07", "이용 조건": _KOGL1},
    {"자료": "기상청_중기예보 조회서비스(중기육상예보 getMidLandFcst)", "기관·ID": "기상청 · data.go.kr 15059468",
     "쓰는 곳": "담당자 탭 기상청 예보 앞으로 3일(4–7일은 비 올 가능성) 시나리오의 4–7일 뒤 강수확률·날씨(서버 함수가 중계)",
     "URL": "https://www.data.go.kr/data/15059468/openapi.do", "접근일": "2026-12-07", "이용 조건": _KOGL1},
)

TERMS = """\
이용 조건(확인한 조건만 적고, 나머지는 "확인 필요"로 둡니다)
- 서울 열린데이터광장: 서울시 침수흔적도(OA-15636)의 이용허락범위는 제한 없음입니다([데이터셋 페이지](https://data.seoul.go.kr/dataList/OA-15636/S/1/datasetView.do)). 이용약관 제11조는 저작자와 출처를 표시하는 조건으로 자유 이용을 허락하고, 제10조③은 이용 결과물에 서울특별시 공공데이터를 썼음을 밝히도록 합니다([이용약관](https://data.seoul.go.kr/etc/accessTerms.do)). 이 저장소의 결과물은 서울특별시 공공데이터를 이용했습니다. 다른 열린데이터광장 자료의 데이터셋별 이용허락범위는 확인 필요입니다.
- FABDEM V1-2: CC BY-NC-SA 4.0(비상업). Hawker et al. (2022), Environmental Research Letters 17, 024016. 이 저장소의 데이터 파생물이 CC BY-NC-SA 4.0인 이유입니다.
- 배경지도: © OpenStreetMap contributors. 지도 데이터는 ODbL이며 고지는 [OpenStreetMap 저작권 페이지](https://www.openstreetmap.org/copyright)를 따릅니다. 타일 이용은 [OSMF Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)를 따릅니다.
- 기상청 단기예보·중기예보(공공데이터포털): 공공누리 제1유형(출처표시). 출처는 이 표와 서비스 화면 ⑥-5 "기상청 예보 입력", 화면 바닥글 자료 출처에 표시합니다. 예보 원자료는 저장소에 두지 않고, 서버 함수가 받아 필요한 값만 화면에 넘깁니다([서비스 구조](#서비스-구조)).
- 건축물대장(건축HUB), GIS건물통합정보(V-World), 행정동 경계(vuski/admdongkor), 행정안전부 세대수 자료: 이용 조건 확인 필요.
- 자세한 내용: `DATA_LICENSE.md`"""

# --- 근거 없이 정한 설정값(README 목록 제목과 같은 말, 후속 수정 G4-a) ---
# 11-28 계획 "설계 결정과 근거" 끝 목록 + 12-06 계획 F11 점검 단계 비율(LIMITS 12). 값은 web/js와 같다.
# 감사 M-5(12-06): F12·F15에서 화면에서 빠진 값(우선 칸, 구 안 균일 판정)은 목록에서 뺐다. 상대 위험 색 구간은
# ③ 지표 그림(e5_flq60.png)과 노트북 02가 figures.RISK_BINS로 쓰므로 남긴다(재검토 N-1).
# 예보 Task 7(설계 6.7, 컨트롤러 판정 3): 예보 권고 단계의 제안 점검 범위 10·20%(web/js/forecast.js actionLevel budget)를 넣는다.
# 단계 경계 30·50mm는 기상청 단기예보 강수량 구간 경계(30.0~50.0mm, 50.0mm 이상)를 따르므로 근거 없는 값으로 두지 않고 그 근거를 적는다.
# 30mm 이상 두 구간의 계산값(40·60, functions/_lib/kma.js parsePcp)은 구간 가운데·열린 구간에 정한 값이라 함께 적는다
PROVISIONAL: tuple[tuple[str, str], ...] = (
    ("가상 호우", "바탕 10mm, 강도 20–120mm(기본 80, 간격 5), 반경 1–10km(기본 3, 간격 0.5), 식 base + (peak − base)·2^(−(d/R)²)"),
    ("점검 단계", "구 안 100m 구역을 반지하 주택 누적 비율 5·10·20%에서 최우선·우선·차순위로 나눔"),
    ("색 구간", "상대 위험 0.5·0.8·1.25·2·3(③ 지표 그림·노트북 02), 강우 30·50·70·90·110mm"),
    ("잔차 등급", "±2"),
    ("G1 격자 동률 허용", "0.0005"),
    ("지도 이동 범위", "SEOUL_BOUNDS = [[37.38, 126.70], [37.75, 127.25]](서울 경계에 약 0.05° 여유), 최소 줌 10"),
    ("예보 권고 단계의 제안 점검 범위", "사전 연락 권고 = 상위 10%, 사전 점검·연락 권고 = 상위 20%(점검 단계 비율 10·20%를 그대로 씀)."
     " 단계 경계 30·50mm는 근거 있음: 기상청 단기예보 강수량 구간 경계(30.0~50.0mm, 50.0mm 이상)와 같음"),
    ("예보 30mm 이상 구간의 계산값", "30.0~50.0mm → 40mm(구간 가운데), 50.0mm 이상 → 60mm"),
)

# --- 성능 표 ---
E1_SCOPES: tuple[str, ...] = ("pooled9", "mean9", "excl_eunpyeong_pooled")     # 표시 규칙: 집계 3종
E1_RANKERS: dict[str, str] = {"G1": "G1 서비스 모형", "L1": "L1 가법 로지스틱", "L0": "L0 경사 지수",
                              "I1": "I1 경사·흔적 거리 지수", "H2024": "H2024 2020–24 기록 이력"}
E1_METRICS: dict[str, str] = {"aucc": "면적", "cap05": "5%", "cap10": "10%", "cap20": "20%"}
E2_MODELS: dict[str, str] = {"L0": "L0 경사 지수", "I1": "I1 경사·흔적 거리 지수", "H1011d": "H1011d 2010–11 흔적 거리",
                             "L1": "L1 가법 로지스틱", "G1": "G1 서비스 모형", "G2": "G2 LightGBM(제약 없음)",
                             "ORACLE": "ORACLE 관측 기록 상한"}
E2_METRICS: dict[str, str] = {"aucc": "면적", "cap10": "10%", "cap20": "20%"}
E2_RAIN: dict[str, str] = {"60": "60mm", "act": "실제 강우"}
PARCEL_RANKERS: dict[str, str] = {"G1": "G1 서비스 모형", "L1": "L1 가법 로지스틱", "L0": "L0 경사 지수",
                                  "I1": "I1 경사·흔적 거리 지수", "H1011": "H1011 2010–11 침수흔적 안",
                                  "H2024": "H2024 2020–24 기록 이력", "DENS": "DENS P4 밀도", "RAIN": "RAIN 사건 강우"}
PARCEL_COLS: dict[str, str] = {"auc": "AUC", "prauc": "PR-AUC", "auc_rain60": "AUC(사건 강우 60mm 이상 필지)",
                               "rec10": "상위 10% 재현율", "rec20": "상위 20% 재현율"}
PERF_LIMITS: tuple[int, ...] = (2, 3, 4, 6, 8, 9, 10, 11, 15)                 # 성능 절 앞에 다시 싣는 LIMITS 번호(1부터)


def f3(v: float) -> str:
    return f"{float(v):.3f}"


def _read_csv(p: Path) -> pd.DataFrame:
    return pd.read_csv(p, encoding="utf-8", dtype={"rain_mode": str})


def _source_meta(name: str) -> dict:
    return json.loads(path("raw", name, "_source.json", mkdir=False).read_text(encoding="utf-8-sig"))


def _first_url(meta: dict) -> str:
    for key in ("page", "url"):
        m = re.search(r"https?://\S+", str(meta.get(key, "")))
        if m:
            return m.group(0)
    raise ValueError("URL 없음")


def sources_block() -> str:
    rows = []
    for name, (agency, use, terms) in SOURCES.items():
        meta = _source_meta(name)
        sid = str(meta.get("id") or _ID_FROM_NAME.get(name, ""))
        dates = [str(meta["accessed"])] + [str(meta[k])[:10] for k in ("accessed_2",) if k in meta]
        url = _URL_OVERRIDE.get(name) or _first_url(meta)
        rows.append({"자료": meta["dataset"], "기관·ID": f"{agency} · {sid}" if sid else agency, "쓰는 곳": use,
                     "URL": url, "접근일": ", ".join(dates), "이용 조건": terms})
    rows += [dict(r) for r in API_SOURCES]
    return publish.md_table(pd.DataFrame(rows)) + "\n\n" + TERMS


def run_steps_block(run_all: Path) -> str:
    steps = [m.group(1).strip() for line in run_all.read_text(encoding="utf-8-sig").splitlines()
             if not line.lstrip().startswith("#") and (m := re.search(r'py\.ps1"\s+(.+)$', line))]
    if not steps:
        raise ValueError("run_all.ps1에서 실행 줄을 찾지 못했다")
    return (f"`scripts/course/run_all.ps1` 실행 순서({len(steps)}단계)\n\n"
            + "\n".join(f"{i}. `py {s}`" for i, s in enumerate(steps, 1)))


def indicators_block() -> str:
    out = []
    for c in CARDS:
        out.append(f"### {c['name']}(`{c['id']}`)\n\n- 식: `{c['formula']}`\n- 단위: {c['unit']}\n- 시점: {c['time']}\n"
                   f"- 출처: {c['source']}\n- 해석: {c['interpretation']}")
    return "\n\n".join(out)


def _window(key: str) -> str:
    s, e = PRESETS[key]
    return f"{s:%Y-%m-%d %H:%M} – {e:%m-%d %H:%M}"


def e2_selection_part(src: Path) -> str:
    sel = json.loads((src / "selection.json").read_text(encoding="utf-8"))
    grid, ev = _read_csv(src / "g1_grid.csv"), _read_csv(src / "event_out.csv")
    m, cmp, rule = sel["mean_auc_60"], sel["comparison"], sel["rule"]
    service = sel["service_model"]
    t = pd.DataFrame([{"모형": E2_MODELS.get(k, k), "층 안 AUC 평균(60mm 고정)": f"{v:.4f}",
                       "L0보다 높은 층 수": sel["wins_vs_L0"].get(k, ""), "I1보다 높은 층 수": sel["wins_vs_I1"].get(k, "")}
                      for k, v in m.items()])
    g_min, n_beat = float(grid["mean_auc"].min()), int((grid["mean_auc"] > m["L1"]).sum())
    grid_txt = (f"G1 격자 {len(grid)}개 설정이 모두 L1보다 높습니다(최저 {g_min:.4f}, L1 {m['L1']:.4f})."
                if n_beat == len(grid) else
                f"G1 격자 {len(grid)}개 설정 중 {n_beat}개가 L1({m['L1']:.4f})보다 높습니다(최저 {g_min:.4f}).")
    e22 = ev[ev["held_wave"] == 2022].set_index("model")["auc"]
    ev_txt = ("사건 빼기(참고, 검정력 없음): 2022를 빼고 학습한 모형과 지수의 2022 서울 전체 AUC는 "
              + ", ".join(f"{k} {f3(e22[k])}" for k in ("G1", "L1", "G2", "L0", "I1", "H1011d"))
              + "입니다. 작은 사건에서 학습한 강우 효과가 2022에서 뒤집힌 결과입니다.")
    return (f"### 서비스 모형 선택(E2, 2020–24 구 단위 교차검증)\n\n"
            f"선택 규칙: G1과 L1의 층 안 AUC 평균 차가 짝 SE의 {rule['se_mult']:g}배를 넘고 G1이 {rule['min_wins']}개 층 이상에서"
            f" 높으면 G1을 씁니다. 결과: 차 {cmp['diff_mean']:.4f}, 짝 SE {cmp['paired_se']:.4f}, {cmp['wins']}승"
            f" {cmp['losses']}패({cmp['n']}개 층) → {service}. {grid_txt}\n\n"
            + publish.md_table(t)
            + f"\n\n층은 2020–24 구 × 사건 중 기록 {sel['strata_min_pos']}건 이상인 {sel['n_strata']}개입니다. 겹밖 예측의 강우는"
            f" 60mm로 고정했습니다. {ev_txt}")


def e2_capture_part(src: Path) -> str:
    cap = _read_csv(src / "capture_2022_summary.csv")
    allr = cap[cap["regime"] == "all"]
    n_gu = {r: int(cap.loc[cap["regime"] == r, "n_gu"].iloc[0]) for r in ("all", "claim", "city")}
    tables = []
    for unit in ("dong", "cell"):
        rows = []
        for model, lab in E2_MODELS.items():
            row = {"모형": lab}
            for mode, mlab in E2_RAIN.items():
                r = allr[(allr["unit"] == unit) & (allr["rain_mode"] == mode) & (allr["model"] == model)]
                if len(r) != 1:
                    raise ValueError(f"E2 capture 행 없음: {unit} {mode} {model}")
                row.update({f"{mlab} {v}": f3(r[k].iloc[0]) for k, v in E2_METRICS.items()})
            rows.append(row)
        tables.append(f"#### {export.UNIT_LABEL[unit]}\n\n" + publish.md_table(pd.DataFrame(rows)))
    return ("### 2022 겹밖 포착(E2, 구 평균)\n\n"
            f"H2024(2020–24 기록 이력)는 2022 기록을 포함하므로 2022 검증 표에서 뺐습니다. 2022 기록 {VAL22_MIN_POS}건 이상 구"
            f" {n_gu['all']}개의 구별 겹밖 포착 값을 평균했습니다. 면적 = 포착 곡선 면적(AUCC), 10%·20% = 구 안 순위로 P4 필지"
            f" 10%·20%를 점검할 때 찾는 2022 기록 비율입니다. 60mm = 겹밖 예측의 강우를 60mm로 고정, 실제 강우 = 사건 강우."
            f" 라벨 체계별 값(가구 신청 기록 구 {n_gu['claim']}개, 시 조사 기록 구 {n_gu['city']}개)은"
            " `reports/course/e2/capture_2022_summary.csv`에 있습니다. ORACLE은 관측 기록으로 매긴 상한입니다.\n\n"
            + "\n\n".join(tables))


def _claims(res: dict) -> list[str]:
    out = []
    for unit, by_inp in res.items():
        for inp, d in by_inp.items():
            head = f"{export.UNIT_LABEL[unit]} · {export.INPUT_LABEL[inp]}"
            n = len(d["gu_used"])
            out.append(f"{head} · 무작위 대비: {d['claims']['random']}(Z {d['Z']:.2f}, p_perm {d['p_perm']:.4f}, "
                       f"판정 구 {n}개 중 + 부호 {d['signs_vs_random'].count(1)}개)")
            for idx, lab in export.INDEX_LABEL.items():
                s = d["signs_vs_index"][idx]
                out.append(f"{head} · {lab} 대비: {d['claims'][idx]}(판정 구 {n}개 중 {d['service_model']}이 높은 구 "
                           f"{s.count(1)}개, 낮은 구 {s.count(-1)}개, 기준 {d['need']}개)")
    return out


def e1_part(src: Path) -> str:
    summary = _read_csv(src / "summary.csv")
    tests = json.loads((src / "tests.json").read_text(encoding="utf-8"))
    res = tests["results"]
    cb = res["cell"]["b"]
    used, signs = cb["gu_used"], cb["signs_vs_index"]["L0"]
    pooled = summary[(summary["scope"] == "pooled9") & (summary["unit"] == "cell") & (summary["input"] == "b")]
    a_g1, a_l0 = (float(pooled.loc[pooled["ranker"] == r, "aucc"].iloc[0]) for r in (cb["service_model"], "L0"))
    eun = "은평구" in used and signs[used.index("은평구")] < 0
    both = (f"입력 (b) 100m 칸의 판정 문장 '{cb['claims']['L0']}'(경사 지수 L0 대비)는 판정 구 {len(used)}개 중"
            f" {signs.count(1)}개 구의 부호에 근거합니다. 같은 입력의 예보 9개 구 합계(기록 가중) 포착 곡선 면적은"
            f" {cb['service_model']} {f3(a_g1)}, L0 {f3(a_l0)}입니다." + (" 은평구에서는 방향이 반대입니다." if eun else "")
            + " 두 결과를 함께 적습니다.")
    tables = []
    for unit in ("dong", "cell"):
        rows = []
        for scope in E1_SCOPES:
            for rk, rlab in E1_RANKERS.items():
                row = {"범위": export.SCOPE_LABEL[scope], "순위": rlab}
                for inp in ("a", "b"):
                    r = summary[(summary["scope"] == scope) & (summary["unit"] == unit) & (summary["input"] == inp)
                                & (summary["ranker"] == rk)]
                    if len(r) != 1:
                        raise ValueError(f"E1 summary 행 없음: {scope} {unit} {inp} {rk}")
                    row.update({f"({inp}) {v}": f3(r[k].iloc[0]) for k, v in E1_METRICS.items()})
                rows.append(row)
        tables.append(f"#### {export.UNIT_LABEL[unit]}\n\n" + publish.md_table(pd.DataFrame(rows)))
    n_gu = int(summary.loc[summary["scope"] == "mean9", "n_gu"].iloc[0])
    return ("### 2025 검증(E1)\n\n"
            "판정 문장\n\n" + "\n".join(f"- {c}" for c in _claims(res)) + f"\n\n{both}\n\n"
            f"판정 방법: {tests['method'].rstrip('.')}.\n\n"
            f"(a) = 구 전체 60mm 균일 강우, (b) = 2025.8.13 실황 강우({_window('p2025')}). 면적 = 포착 곡선 면적(AUCC),"
            " 5%·10%·20% = 구 안 순위로 P4 필지 5%·10%·20%를 점검할 때 찾는 2025 기록 비율입니다. 합계는 구별 값을 기록 수로"
            f" 가중한 값, 평균은 기록이 있는 구 {n_gu}개의 단순 평균입니다. 구별 값(2025 기록 {SIGN_MIN_RECORDS}건 이상 구)과"
            " 은평구 단독·은평구 제외 평균, 관측 기록 상한(ORACLE)은 `reports/course/e1/`에 있습니다. "
            + export.RANKER_NOTE + "\n\n" + "\n\n".join(tables))


def parcel_part(src: Path) -> str:
    p = _read_csv(src / "parcel_2025.csv").set_index("ranker")
    rows = [{"순위": lab, **{v: f3(p.loc[rk, k]) for k, v in PARCEL_COLS.items()}} for rk, lab in PARCEL_RANKERS.items()]
    return ("### 2025 필지 지표(E1, 입력 (b))\n\n"
            f"서울 P4 {export.N_TOTAL_P4:,}필지. 모형 확률의 절대 수준은 보정하지 않았습니다. 필지 AUC는 사건 강우만으로 매긴"
            " 순위(RAIN)와 함께 읽습니다.\n\n" + publish.md_table(pd.DataFrame(rows)))


def perf_block() -> str:
    lim = "\n".join(f"- (한계 {i}) {publish.LIMITS[i - 1]}" for i in PERF_LIMITS)
    head = f"결과를 읽기 전에 아래 한계를 먼저 봅니다(전체는 [한계](#한계)).\n\n{lim}"
    return "\n\n".join([head, e2_selection_part(rep("e2")), e2_capture_part(rep("e2")), e1_part(rep("e1")),
                        parcel_part(rep("e1"))])


def limits_block() -> str:
    lim = "\n".join(f"{i}. {s}" for i, s in enumerate(publish.LIMITS, 1))
    # 후속 수정 G4-a: 목록을 가리키는 제목·문장은 한계 12와 같은 말("근거 없이 정한 설정값")로 쓴다(항목은 이름 — 값)
    prov = "\n".join(f"- {k} — {v}" for k, v in PROVISIONAL)
    return (f"{lim}\n\n### 근거 없이 정한 설정값 목록\n\n문헌·자료 근거 없이 정한 설정값입니다(한계 12). 계약과 화면에 그대로"
            f" 씁니다.\n\n{prov}")


def implications_block() -> str:
    return "\n".join(f"{i}. {s}" for i, s in enumerate(publish.IMPLICATIONS, 1))


def build_blocks() -> dict[str, str]:
    return {"sources": sources_block(), "run_steps": run_steps_block(ROOT / "scripts" / "course" / "run_all.ps1"),
            "indicators": indicators_block(), "perf": perf_block(), "crs": f"- {export.CRS_TEXT}",
            "limits": limits_block(), "implications": implications_block()}


def empty_blocks(text: str) -> list[str]:
    """내용이 공백뿐인 블록 id. 짝이 맞지 않는 표시(한쪽만 있음, 두 번 이상, END가 BEGIN보다 앞)의 id도 넣는다."""
    found = {m.group(1): m.group(2) for m in _BLOCK.finditer(text)}
    begins = re.findall(r"<!-- BEGIN:([\w-]+) -->", text)
    ends = re.findall(r"<!-- END:([\w-]+) -->", text)
    unpaired = ((set(begins) ^ set(ends)) | {b for b in begins + ends if (begins + ends).count(b) > 2}
                | (set(begins) - set(found)))
    return sorted({k for k, v in found.items() if not v.strip()} | unpaired)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--readme", default=str(ROOT / "public_overlay" / "README.md"))
    readme = Path(ap.parse_args().readme)
    blocks = build_blocks()
    if tuple(blocks) != GENERATED:
        sys.exit(f"생성 블록 목록이 GENERATED와 다르다: {tuple(blocks)}")
    publish.fill_blocks(readme, blocks)
    text = readme.read_bytes().decode("utf-8")
    ids = [m.group(1) for m in _BLOCK.finditer(text)]
    bad = empty_blocks(text)
    print(f"블록 {len(ids)}개(생성 {len(GENERATED)}개, 직접 작성 {len(ids) - len(GENERATED)}개), 빈 블록 {len(bad)}개")
    if bad:
        sys.exit(f"빈 블록 또는 짝이 맞지 않는 블록: {bad}")
    print(f"README 갱신: {readme.relative_to(ROOT).as_posix() if readme.is_relative_to(ROOT) else readme.name}")


if __name__ == "__main__":
    main()
