"""c16: 그림 5장을 공개 산출물과 행정동 경계 원자료만으로 다시 그린다(새 계산 없음, Part 1 잔여 R5).

usage: py scripts\\course\\c16_figures.py

그림 글자를 바꿀 때 c05·c08·c09(비공개 자료에서 지표·해석·공간 산출물 전체를 다시 계산)를 다시 돌리지 않고, 그 스크립트들이 이미 쓴
공개 산출물에서 같은 그림 함수(floodrisk.course.figures)로 같은 그림을 그린다. 그림의 자료 값은 c05·c08·c09가 그린 것과 같다
(그 스크립트들도 같은 함수를 부른다).

입력(읽기만 한다)
- e5_flq60.png: reports/course/e5/dong_indicators.csv(flq_seoul60) + 행정동 경계(indicators.seoul_dongs)
- e3_shap_main.png: reports/course/e3/shap_curves.json(curves)
- e6_maup.png: e6.maup_table(서비스 모형, reports/course/e1/summary.csv·e2/capture_2022_summary.csv에서 옮김. c09와 같은 호출)
- e6_resid.png·e6_lisa.png: reports/course/e6/resid_class.csv·lisa_resid.csv·moran.json + 행정동 경계(예보 9개 구 = settings.FORECAST_GU)

출력: reports/course/fig/의 다섯 그림, 그리고 web/assets/fig/로 복사(export.FIGURES에 있는 그림만, c06 export.write_all의 복사와 같은
shutil.copyfile). 그림마다 크기 ≤ 400 KB(데이터 계약)를 확인한다. 2025 라벨·필지 단위 자료는 읽지 않는다.
"""
from __future__ import annotations

import json
import shutil

import geopandas as gpd
import pandas as pd

from floodrisk.config import ROOT, raw
from floodrisk.course import e6, export, indicators
from floodrisk.course.figures import flq60_png, lisa_png, main_effects_png, maup_png, resid_png
from floodrisk.course.settings import FORECAST_GU, rep

FIG_MAX_BYTES = 400 * 1024                                      # 데이터 계약: assets/fig/*.png 각 ≤ 400 KB
N_FORECAST_GU = 9


def forecast_sgg(dongs: gpd.GeoDataFrame) -> set[str]:
    """예보 9개 구의 구 코드(sgg). 행정동 경계 원자료의 adm_nm 둘째 낱말(구 이름)로 FORECAST_GU를 찾는다."""
    names = gpd.read_file(raw("admdong", "HangJeongDong_ver20220701.geojson"), columns=["adm_cd2", "adm_nm", "sido"])
    names = names[names["sido"].astype(str) == "11"]
    gu_of = dict(zip(names["adm_cd2"].astype(str), (str(s).split()[1] for s in names["adm_nm"])))
    sgg = set(dongs.loc[dongs["adm_cd2"].map(gu_of).isin(FORECAST_GU), "sgg"])
    if len(sgg) != N_FORECAST_GU:
        raise ValueError(f"예보 구 코드 {len(sgg)}개(기대 {N_FORECAST_GU})")
    return sgg


def main() -> None:
    dongs = indicators.seoul_dongs()                              # EPSG:5179, 426개
    out = pd.read_csv(rep("e5", "dong_indicators.csv"), dtype={"adm_cd2": str, "sgg": str})
    figs = [flq60_png(dongs.merge(out[["adm_cd2", "flq_seoul60"]], on="adm_cd2", how="left"), rep("fig", "e5_flq60.png"))]

    curves = json.loads(rep("e3", "shap_curves.json").read_text(encoding="utf-8"))["curves"]
    figs.append(main_effects_png(curves, rep("fig", "e3_shap_main.png")))

    service = e6.service_model()
    figs.append(maup_png(e6.maup_table(model=service), rep("fig", "e6_maup.png")))
    g9 = dongs[dongs["sgg"].isin(forecast_sgg(dongs))].copy()
    context = dongs[["sgg", "geometry"]].dissolve(by="sgg")
    rc = pd.read_csv(rep("e6", "resid_class.csv"), dtype={"adm_cd2": str})
    li = pd.read_csv(rep("e6", "lisa_resid.csv"), dtype={"adm_cd2": str})
    g9["cls"] = g9["adm_cd2"].map(rc.set_index("adm_cd2")["class"])
    g9["lisa"] = g9["adm_cd2"].map(li.set_index("adm_cd2")["lisa"])
    moran = json.loads(rep("e6", "moran.json").read_text(encoding="utf-8"))["resid"]
    figs.append(resid_png(g9, rep("fig", "e6_resid.png"), model=service, moran=moran, context=context))
    figs.append(lisa_png(g9, rep("fig", "e6_lisa.png"), moran=moran, context=context))

    sizes = {f.name: f.stat().st_size for f in figs}
    if big := {k: v for k, v in sizes.items() if v > FIG_MAX_BYTES}:
        raise ValueError(f"그림 크기 예산 초과: {big}")
    web = ROOT / "web" / "assets" / "fig"
    for f in figs:
        if f.name in export.FIGURES:
            shutil.copyfile(f, web / f.name)
    print("그림 " + ", ".join(f"{k} {v / 1024:.0f} KB" for k, v in sizes.items()) + f" (각 ≤ {FIG_MAX_BYTES // 1024} KB)")
    print(f"wrote reports/course/fig/{{{','.join(f.name for f in figs)}}}, copied to web/assets/fig/ (서비스 모형 {service})")


if __name__ == "__main__":
    main()
