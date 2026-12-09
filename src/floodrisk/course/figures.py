"""그림 전용 모듈(쟁점 6: 계산 없음). 글꼴은 맑은 고딕, 배경지도 타일은 쓰지 않는다(OSM 타일 정책).

색(dataviz 스킬 기본 팔레트)
- 상대 위험은 발산 색이다: 파랑 ↔ 빨강, 가운데 구간(0.8–1.25)은 중립 회색 #efefef.
- 파랑은 팔레트 순차 단계 250·550이다. 빨강은 팔레트 빨강(#ec4647)의 OKLCH 색상각에 파랑 단계 250·550·700의
  명도·채도를 맞춰 계산했다(대칭 구간 0.5–0.8 ↔ 1.25–2, < 0.5 ↔ 2–3이 같은 명도, ≥ 3은 한 단계 더 진하다).
- 구간 경계 0.5·0.8·1.25·2·3은 계획의 임시값이다.
- SHAP 주효과 그림(main_effects_png)은 칸마다 계열이 하나라 범례 없이 순차 파랑 450(선)·150(띠)만 쓴다.
- 등급 지도(class_choropleth: 잔차 등급·LISA)는 위 발산 색의 단계를 그대로 쓴다. 기록이 예측보다 많은 쪽·높음-높음은
  빨강, 반대쪽은 파랑, 보통·유의하지 않음은 중립 회색이다(RESID_COLORS, LISA_COLORS).
- MAUP 막대그림(maup_png)은 범주 색 1번 파랑(동)·2번 주황(100m 칸)이다(검증기: 인접 쌍 CVD ΔE 26.6, 정상 시각 35.2,
  주황은 흰 바탕 대비 2.88:1이라 막대 끝 값 표시와 evidence 표로 보완한다). ORACLE 상한은 같은 색 옅은 막대다.

그림 안 글자(Part 1 잔여 R5, 12-07 사용자 결정 "그림 글자 다시 그리기"): 팀 안 코드(G1·ORACLE·P4·FLQ_서울60·100m 칸 …) 대신 화면 표기
(web/js/labels.js TERM_LABELS)를 쓰고, 표준 기법 이름(MAUP·LISA·SHAP·Moran's I)은 쉬운 우리말 이름 뒤 괄호로 쓴다. 자료 값(모형 코드 G1,
단위 '100m 칸')은 그대로 받고 그릴 때만 MODEL_NAMES·UNIT_NAMES로 바꾼다. 지도 그림 3장의 제목·부제·범례 글자도 이 모듈이 정한다
(flq60_png·resid_png·lisa_png: c05·c09와 scripts/course/c16_figures.py가 같은 글자로 그린다). 색·구성·자료 값은 바꾸지 않았다.
"""
from __future__ import annotations

import math
import os
from pathlib import Path

import geopandas as gpd
import matplotlib as mpl
import pandas as pd
from matplotlib import font_manager
from matplotlib.colors import BoundaryNorm, ListedColormap
from matplotlib.figure import Figure
from matplotlib.patches import Patch

from floodrisk.course.settings import DONG_MIN_P4, LISA_PERM

RISK_BINS: tuple[float, ...] = (0.5, 0.8, 1.25, 2.0, 3.0)          # 임시값(상대 위험 색 구간)
RISK_COLORS: tuple[str, ...] = ("#1b64be", "#84b9f3", "#efefef", "#ee9b94", "#af3535", "#721c1d")
RISK_LABELS: tuple[str, ...] = ("< 0.5", "0.5–0.8", "0.8–1.25", "1.25–2", "2–3", "≥ 3")
_NA_FILL, _NA_EDGE = "#ffffff", "#c2c2c2"                           # 값 없는 동: 채우지 않고 기준선 회색 테두리
_INK, _INK2, _SURFACE = "#191919", "#666666", "#ffffff"             # 본문 글자, 보조 글자, 그림 바탕
_GRID, _AXIS = "#e7e7e7", "#c2c2c2"                                  # 격자 가는 선, 기준선·축
_LINE, _BAND = "#257de0", "#b6d5f8"                                  # 단일 계열: 순차 파랑 450(선), 150(10–90 띠)
_DPI = 150
# 등급 지도 색(발산 색 단계 재사용): 키 → 색. 범례 순서는 이 사전 순서다
RESID_COLORS: dict[str, str] = {"under": "#af3535", "normal": "#efefef", "over": "#1b64be"}
LISA_COLORS: dict[str, str] = {"HH": "#af3535", "HL": "#ee9b94", "LH": "#84b9f3", "LL": "#1b64be", "ns": "#efefef"}
_UNIT_COLORS: dict[str, str] = {"동": "#257de0", "100m 칸": "#f47230"}   # 범주 색 1·2번(MAUP). 키 = maup.csv unit 값
_GHOST_ALPHA = 0.22                                                   # ORACLE 상한 막대(같은 색 옅은 칠)
# 그림에 쓰는 화면 표기(web/js/labels.js TERM_LABELS·TITLE_LABELS와 같은 말)
MODEL_NAMES: dict[str, str] = {"G1": "AI 모형", "L1": "기준 통계 모형(로지스틱)"}
UNIT_NAMES: dict[str, str] = {"동": "동", "100m 칸": "100m 구역"}
ORACLE_NAME = "실제 기록 기준 상한"
# SHAP 주효과 그림의 특성 이름(화면 표기). rain60은 고정 표기 "기록 창 안 최대 60분 강우", 흔적 거리는 화면과 같은 이름(최종 검토 C11)
EFFECT_LABELS: dict[str, str] = {
    "rain60": "기록 창 안 최대 60분 강우(mm)", "rel_elev": "상대고도(m)", "slope_c": "경사(°)",
    "apr_year": "사용승인 연도", "grnd": "지상 층수", "lunits": "건물 세대수(로그 눈금)", "ld1011": "2010·2011년 침수흔적 거리(m)",
}
SHAP_AXIS = "점수 기여도(로그 오즈)"
# 잔차 등급·LISA 범례(c09에서 옮김). 맑은 고딕에 U+2212가 없어 그림에는 ASCII 빼기를 쓴다
RESID_LABELS: dict[str, str] = {"under": "과소 예측(r > 2)\n기록이 예측보다 많음", "normal": "보통",
                                "over": "과대 예측(r < -2)\n기록이 예측보다 적음"}
LISA_LABELS: dict[str, str] = {"HH": "높음-높음", "HL": "높음-낮음", "LH": "낮음-높음", "LL": "낮음-낮음", "ns": "유의하지 않음"}


def use_korean_font() -> str:
    """맑은 고딕(Windows 글꼴 폴더의 malgun.ttf)을 등록하고 rcParams에 건다. 글꼴 파일 경로를 돌려준다."""
    p = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts" / "malgun.ttf"
    if not p.exists():
        raise FileNotFoundError(f"맑은 고딕 글꼴이 없다: {p}")
    font_manager.fontManager.addfont(str(p))
    mpl.rcParams["font.family"] = font_manager.FontProperties(fname=str(p)).get_name()
    mpl.rcParams["axes.unicode_minus"] = False                      # 맑은 고딕에 유니코드 빼기 기호가 없다
    return str(p)


def dong_choropleth(gdf: gpd.GeoDataFrame, value: str, out: Path, title: str, *,
                    subtitle: str = "", na_label: str = "값 없음") -> Path:
    """동 단위 상대 위험 단계 구분도(RISK_BINS·RISK_COLORS). value가 빈 동은 채우지 않고 테두리만 그린다.

    gdf에 sgg 열이 있으면 구 경계를 덧그린다. out(PNG)을 쓰고 그 경로를 돌려준다.
    """
    use_korean_font()
    out = Path(out)
    fig = Figure(figsize=(8.0, 6.0), dpi=_DPI, facecolor=_SURFACE)
    ax = fig.add_axes((0.02, 0.02, 0.70, 0.80))
    ax.set_axis_off()
    has = gdf[value].notna()
    if (~has).any():
        gdf[~has].plot(ax=ax, facecolor=_NA_FILL, edgecolor=_NA_EDGE, linewidth=0.4)
    cmap = ListedColormap(list(RISK_COLORS))
    norm = BoundaryNorm([float("-inf"), *RISK_BINS, float("inf")], cmap.N)
    gdf[has].plot(ax=ax, column=value, cmap=cmap, norm=norm, edgecolor=_SURFACE, linewidth=0.3)
    if "sgg" in gdf.columns:
        gdf[["sgg", "geometry"]].dissolve(by="sgg").boundary.plot(ax=ax, color=_INK2, linewidth=0.6)
    ax.set_aspect("equal")

    # 범례는 위에서 아래로 높은 구간 → 낮은 구간, 맨 아래에 값 없음
    handles = [Patch(facecolor=c, edgecolor="none", label=lab) for c, lab in zip(RISK_COLORS, RISK_LABELS)][::-1]
    handles.append(Patch(facecolor=_NA_FILL, edgecolor=_NA_EDGE, linewidth=0.8, label=na_label))
    fig.legend(handles=handles, loc="center left", bbox_to_anchor=(0.73, 0.42), frameon=False, fontsize=9,
               labelcolor=_INK2, handlelength=1.6, handleheight=1.1, title="배(평균 = 1)",
               title_fontproperties={"size": 9})
    fig.text(0.03, 0.96, title, fontsize=13, color=_INK, ha="left", va="top")
    if subtitle:
        fig.text(0.03, 0.905, subtitle, fontsize=8.5, color=_INK2, ha="left", va="top", linespacing=1.4)
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out, dpi=_DPI, facecolor=_SURFACE)
    return out


def _effect_panel(ax, k: str, c: dict) -> None:
    """주효과 한 칸: 0 기준선, 10–90 띠, 평균 선, 축 꾸밈. 'ld1011'(m)은 symlog, 'lunits'(log1p)는 세대수 눈금."""
    ax.axhline(0.0, color=_AXIS, linewidth=0.8, zorder=1)
    ax.fill_between(c["x_mid"], c["q10"], c["q90"], color=_BAND, linewidth=0, zorder=2)
    ax.plot(c["x_mid"], c["mean"], color=_LINE, linewidth=1.5, zorder=3)
    if k == "ld1011":
        ax.set_xscale("symlog", linthresh=10.0)
        ticks = [t for t in (0, 10, 100, 1000, 10000) if t <= max(c["x_mid"]) * 1.5]
        ax.set_xticks(ticks)
        ax.set_xticklabels([f"{t:,}" for t in ticks])
    elif k == "lunits":
        ticks = [t for t in (1, 3, 10, 30, 100, 300, 1000) if math.log1p(t) <= max(c["x_mid"]) * 1.05]
        ax.set_xticks([math.log1p(t) for t in ticks])
        ax.set_xticklabels([str(t) for t in ticks])
    ax.set_title(EFFECT_LABELS.get(k, k), loc="left", fontsize=9, color=_INK, pad=5)
    ax.grid(axis="y", color=_GRID, linewidth=0.6, zorder=0)
    ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color(_AXIS)
    ax.tick_params(colors=_INK2, labelsize=7.5, length=2.5)


def main_effects_png(curves: dict, out: Path) -> Path:
    """SHAP 주효과 그림. out(PNG)을 쓰고 그 경로를 돌려준다.

    - curves: {특성: {"x_mid", "mean", "q10", "q90"}}(e3.bin_curve 열, ld1011의 x_mid는 m). 선은 구간 평균 SHAP,
      띠는 구간 안 10–90백분위다.
    - 왼쪽 큰 칸은 rain60(정확한 주효과, 자기 세로축), 오른쪽 3열 칸들은 나머지(정적 조건, 세로축 공유)다.
      강우 범위가 정적 조건보다 몇 배 커서 한 축에 두면 정적 조건 곡선의 모양이 보이지 않는다. 부제에 눈금 차이를 적는다.
    - SHAP 기준값은 받지도 그리지도 않는다.
    """
    use_korean_font()
    out = Path(out)
    rest = [k for k in curves if k != "rain60"]
    nrow = max(1, -(-len(rest) // 3))
    h = 2.3 * nrow + 1.2                                             # 그림 높이(인치): 칸 줄 + 제목·부제 1.2
    fig = Figure(figsize=(10.0, h), dpi=_DPI, facecolor=_SURFACE)
    outer = fig.add_gridspec(1, 2, width_ratios=[1.25, 3.0], left=0.065, right=0.985, bottom=0.075, top=1 - 1.2 / h,
                             wspace=0.17)
    inner = outer[0, 1].subgridspec(nrow, 3, wspace=0.1, hspace=0.6)
    if "rain60" in curves:
        ax = fig.add_subplot(outer[0, 0])
        _effect_panel(ax, "rain60", curves["rain60"])
        ax.set_ylabel(SHAP_AXIS, fontsize=8, color=_INK2)
        ax.text(0.97, 0.04, "정확한 주효과\n(강우와 정적 조건 사이 상호작용 없음)", transform=ax.transAxes, fontsize=7.5,
                color=_INK2, ha="right", va="bottom", linespacing=1.4)        # 곡선이 왼쪽 아래 → 오른쪽 위라 오른쪽 아래가 빈다
    ref = None
    for i, k in enumerate(rest):
        ax = fig.add_subplot(inner[i // 3, i % 3], sharey=ref)
        if ref is None:
            ref = ax
        _effect_panel(ax, k, curves[k])
        if i % 3 == 0:
            ax.set_ylabel(SHAP_AXIS, fontsize=8, color=_INK2)
        else:
            ax.tick_params(labelleft=False)
    fig.text(0.065, 1 - 0.16 / h, f"{MODEL_NAMES['G1']} 점수 기여도(SHAP) 주효과: 특성 값 구간별 평균(선)과 10–90백분위(띠)", fontsize=12,
             color=_INK, ha="left", va="top")
    # 화면 글의 "칸"은 구·호우 칸만 뜻한다(최종 검토 C12). 작은 그림 칸은 "그림"(⑤-7 그림 색 줄과 같은 말)
    fig.text(0.065, 1 - 0.46 / h, "강우 곡선만 정확한 주효과 · 정적 조건 곡선에는 정적 조건 사이 상호작용 몫이 섞임 · "
             "2020–24 침수 기록과의 연관(인과·절대 확률 아님)\n세로축: 왼쪽 강우 그림과 오른쪽 정적 조건 그림의 눈금이 다름"
             "(정적 조건 그림끼리는 같음)", fontsize=7.5, color=_INK2, ha="left", va="top", linespacing=1.5)
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out, dpi=_DPI, facecolor=_SURFACE)
    return out


def class_choropleth(gdf: gpd.GeoDataFrame, value: str, out: Path, title: str, *, colors: dict[str, str],
                     labels: dict[str, str], subtitle: str = "", na_label: str = "표시 안 함",
                     context: gpd.GeoDataFrame | None = None) -> Path:
    """동 단위 등급 지도. value(colors의 키)가 빈 동은 채우지 않고 테두리만 그린다.

    gdf에 sgg 열이 있으면 그 구 경계를 진하게 덧그린다. context(구 경계, 다른 구 포함)를 넘기면 가는 회색 선으로
    먼저 그려 위치를 보인다. 범례는 colors 순서 + 맨 아래 na_label. out(PNG)을 쓰고 그 경로를 돌려준다.
    """
    use_korean_font()
    out = Path(out)
    if bad := sorted(set(gdf[value].dropna()) - set(colors)):
        raise ValueError(f"색이 없는 등급: {bad}")
    fig = Figure(figsize=(8.0, 6.0), dpi=_DPI, facecolor=_SURFACE)
    ax = fig.add_axes((0.02, 0.02, 0.70, 0.80))
    ax.set_axis_off()
    if context is not None:
        context.boundary.plot(ax=ax, color=_AXIS, linewidth=0.5)
    has = gdf[value].notna()
    if (~has).any():
        gdf[~has].plot(ax=ax, facecolor=_NA_FILL, edgecolor=_NA_EDGE, linewidth=0.4)
    for k, c in colors.items():
        part = gdf[gdf[value] == k]
        if len(part):
            part.plot(ax=ax, facecolor=c, edgecolor=_SURFACE, linewidth=0.3)
    if "sgg" in gdf.columns:
        gdf[["sgg", "geometry"]].dissolve(by="sgg").boundary.plot(ax=ax, color=_INK2, linewidth=0.6)
    ax.set_aspect("equal")
    handles = [Patch(facecolor=c, edgecolor="none", label=labels[k]) for k, c in colors.items()]
    handles.append(Patch(facecolor=_NA_FILL, edgecolor=_NA_EDGE, linewidth=0.8, label=na_label))
    fig.legend(handles=handles, loc="center left", bbox_to_anchor=(0.73, 0.42), frameon=False, fontsize=8.5,
               labelcolor=_INK2, handlelength=1.6, handleheight=1.1, labelspacing=0.9)
    fig.text(0.03, 0.96, title, fontsize=13, color=_INK, ha="left", va="top")
    if subtitle:
        fig.text(0.03, 0.905, subtitle, fontsize=8.5, color=_INK2, ha="left", va="top", linespacing=1.4)
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out, dpi=_DPI, facecolor=_SURFACE)
    return out


def maup_png(maup: pd.DataFrame, out: Path) -> Path:
    """MAUP 막대그림: 묶음(사건 · 입력)마다 동·100m 칸의 상위 10% 포착률 막대와 그 뒤 ORACLE 상한 옅은 막대.

    maup 열: wave, input, unit('동'|'100m 칸'), model, scope, cap10, oracle_cap10(빈 값이면 옅은 막대를 그리지 않는다).
    묶음 순서는 maup 행 순서다(e6.maup_table: 2025 → 2022, 60mm 균일 → 실제 강우). out(PNG)을 쓰고 경로를 돌려준다.
    """
    use_korean_font()
    out = Path(out)
    if bad := sorted(set(maup["unit"]) - set(_UNIT_COLORS)):
        raise ValueError(f"알 수 없는 단위: {bad}")
    groups = list(dict.fromkeys(zip(maup["wave"], maup["input"])))
    units = [u for u in _UNIT_COLORS if u in set(maup["unit"])]
    step, gap = 1.0, 0.9                                              # 막대 간격, 묶음 사이 추가 간격(제목 줄)
    fig = Figure(figsize=(8.0, 5.4), dpi=_DPI, facecolor=_SURFACE)
    ax = fig.add_axes((0.15, 0.10, 0.80, 0.66))
    y, ticks, tick_labels, heads = gap, [], [], []
    for wave, inp in groups:
        heads.append((y - 0.75, f"{wave} · {inp}"))
        for u in units:
            r = maup[(maup["wave"] == wave) & (maup["input"] == inp) & (maup["unit"] == u)]
            if r.empty:
                y += step
                continue
            r = r.iloc[0]
            c = _UNIT_COLORS[u]
            if pd.notna(r["oracle_cap10"]):
                ax.barh(y, float(r["oracle_cap10"]), height=0.62, color=c, alpha=_GHOST_ALPHA, linewidth=0, zorder=2)
                ax.text(float(r["oracle_cap10"]) + 0.008, y, f"상한 {float(r['oracle_cap10']) * 100:.1f}%", va="center",
                        ha="left", fontsize=7.5, color=_INK2, zorder=4)
            ax.barh(y, float(r["cap10"]), height=0.30, color=c, linewidth=0, zorder=3)
            ax.text(float(r["cap10"]) + 0.008, y, f"{float(r['cap10']) * 100:.1f}%", va="center", ha="left",
                    fontsize=8, color=_INK, zorder=4)                 # 막대 끝 값(옅은 상한 막대 위에 놓여도 읽힌다)
            ticks.append(y)
            tick_labels.append(UNIT_NAMES[u])
            y += step
        y += gap
    ax.set_ylim(y - gap + 0.2, -0.2)
    ax.set_yticks(ticks)
    ax.set_yticklabels(tick_labels)
    for hy, text in heads:
        ax.text(-0.01, hy, text, transform=ax.get_yaxis_transform(), ha="right", va="center", fontsize=9, color=_INK)
    ax.set_xlim(0, 1.0)
    ax.set_xticks([0, 0.2, 0.4, 0.6, 0.8, 1.0])
    ax.set_xticklabels(["0%", "20%", "40%", "60%", "80%", "100%"])
    ax.grid(axis="x", color=_GRID, linewidth=0.6, zorder=0)
    ax.set_axisbelow(True)
    for s in ("top", "right", "bottom"):
        ax.spines[s].set_visible(False)
    ax.spines["left"].set_color(_AXIS)
    ax.tick_params(axis="y", colors=_INK2, labelsize=8.5, length=0, pad=4)
    ax.tick_params(axis="x", colors=_INK2, labelsize=8, length=0)
    model = "·".join(dict.fromkeys(MODEL_NAMES.get(m, m) for m in maup["model"].astype(str)))
    handles = [Patch(facecolor=_UNIT_COLORS[u], edgecolor="none", label=f"{model} {UNIT_NAMES[u]}") for u in units]
    handles.append(Patch(facecolor=_INK2, alpha=_GHOST_ALPHA, edgecolor="none", label=f"{ORACLE_NAME}(같은 색 옅은 막대)"))
    fig.legend(handles=handles, loc="upper left", bbox_to_anchor=(0.15, 0.835), ncol=3, frameon=False, fontsize=8.5,
               labelcolor=_INK2, handlelength=1.6, handleheight=1.0, columnspacing=1.6)
    fig.text(0.03, 0.965, f"공간 단위 문제(MAUP): 같은 {model} 순위의 상위 10% 포착률, 동 대 100m 구역", fontsize=12.5, color=_INK,
             ha="left", va="top")
    scopes = " · ".join(f"{w}: {s}" for w, s in dict.fromkeys(zip(maup["wave"], maup["scope"])))
    fig.text(0.03, 0.915, "구 안 순위대로 반지하 주택 필지 10%를 점검할 때 찾는 기록 비율. 옅은 막대는 관측 기록으로 매긴 완벽한 순위의 상한"
             f"({ORACLE_NAME}).\n{scopes}. 집계 방식이 달라 사건끼리는 비교하지 않음. 기록과의 연관(인과 아님).",
             fontsize=7.8, color=_INK2, ha="left", va="top", linespacing=1.5)
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out, dpi=_DPI, facecolor=_SURFACE)
    return out


# --- 지도 그림 3장(글자를 여기서 정한다: c05·c09·c16이 같은 글자로 그린다) ---

def flq60_png(gdf: gpd.GeoDataFrame, out: Path) -> Path:
    """③-5 입지 민감도 단계 구분도(e5_flq60.png). gdf: 서울 행정동 경계 + flq_seoul60(공개 동만 값)."""
    return dong_choropleth(
        gdf, "flq_seoul60", out, "입지 민감도(서울 60mm 기준): 서울 평균 대비 동 상대 위험",
        subtitle=("가상 시나리오: 서울 전체 기록 창 안 최대 60분 강우 60mm 균일. 서울 평균 = 반지하 주택 30곳 이상 동 필지.\n"
                  "2020–24 침수 기록과의 연관이며 절대 확률이 아님. 필지 ≠ 가구."),
        na_label=f"표시 안 함\n(반지하 주택 {DONG_MIN_P4}곳 미만·없음)")


def moran_text(moran: dict) -> str:
    """잔차 전역 Moran's I 한 줄(moran.json resid: I, p, n, islands)."""
    return (f"전역 공간 자기상관(Moran's I) {moran['I']:.3f}(순열 {LISA_PERM}회 p {moran['p']:.3f}, 대상 동 {moran['n']}개, "
            f"이웃 없는 동 {moran['islands']}개 제외)")


def resid_png(gdf: gpd.GeoDataFrame, out: Path, *, model: str, moran: dict, context: gpd.GeoDataFrame) -> Path:
    """④-3 2025 잔차 등급 지도(e6_resid.png). gdf: 예보 9개 구 행정동 + cls(RESID_COLORS 키), model: 서비스 모형 코드."""
    return class_choropleth(
        gdf, "cls", out, "2025 잔차 등급: 예보 9개 구 행정동", colors=RESID_COLORS, labels=RESID_LABELS,
        subtitle=(f"2025.8.13 사건 창 강우를 넣은 {MODEL_NAMES.get(model, model)}의 동별 예측 합을 구마다 2025 기록 합에 맞춘 뒤"
                  f" 표준화한 잔차(r)의 등급(원값 비공개).\n{moran_text(moran)}.\n"   # 풀어 쓴 이름이 길어 둘째 줄이 그림 밖으로 나가 셋째 줄로
                  "기록과의 연관이며 인과가 아님. 회색 가는 선: 9개 구 밖."),
        na_label=f"표시 안 함\n(반지하 주택 {DONG_MIN_P4}곳 미만·\n보정 예측 1건 미만·없음)", context=context)


def lisa_png(gdf: gpd.GeoDataFrame, out: Path, *, moran: dict, context: gpd.GeoDataFrame) -> Path:
    """④-4 2025 잔차 국지 공간 군집 지도(e6_lisa.png). gdf: 예보 9개 구 행정동 + lisa(LISA_COLORS 키)."""
    return class_choropleth(
        gdf, "lisa", out, "2025 잔차 국지 공간 군집(LISA): 예보 9개 구 행정동", colors=LISA_COLORS, labels=LISA_LABELS,
        subtitle=f"행 표준화 queen 인접, 순열 {LISA_PERM}회, 유의 수준 0.05.\n{moran_text(moran)}. 회색 가는 선: 9개 구 밖.",
        na_label=f"표시 안 함\n(반지하 주택 {DONG_MIN_P4}곳 미만·\n보정 예측 1건 미만·\n이웃 없음·없음)", context=context)
