# %% [markdown]
# # 01 자료·모형 선택·2025 검증·해석
#
# **한계와 시점(결과보다 먼저 읽습니다)**
#
# - 대용값: 침수 기록은 서울시 침수흔적도의 기록 위치이며 반지하 가구 피해의 대용값입니다. 2022년 기록은 남부 6개 구가 가구 신청 기록, 나머지 구가 서울시 조사 기록입니다. 2025년 기록은 재난지원금·풍수해보험금 접수 기록(위치)입니다.
# - 시점: 모형은 2020·2022·2023·2024년 사건 기록으로 학습했고 2025.8.13 사건으로 검증했습니다. 정적 특성(사용승인 연도·지상 층수·세대수)은 건축물대장 2026년 10월 기준이라 사건 뒤 시점 값이며, 멸실·공가 건물이 섞여 있을 수 있습니다. 2025년 검증의 실제 강우 창(8.13 00시–8.14 12시)은 학습 강우 창과 다릅니다.
# - 구조: 학습한 침수 기록의 97.6%가 2022년 한 사건에서 나왔습니다. 2010·2011년 침수흔적도는 신뢰성 논란이 있는 자료입니다. 2025년 결과 일부를 설계 과정(강우 입력의 역할 포함)에서 참고했습니다. AI 모형 설정 선택과 기준 모형(L1) 비교에 같은 교차검증 값을 썼습니다.
# - 해석: 필지는 가구가 아닙니다. 순위·포착률·중요도는 기록과의 연관이며 인과를 뜻하지 않습니다. 모형의 절대 확률은 보정하지 않았으므로 순위와 포착 비율만 봅니다.
# - 읽는 자료: 이 노트북은 `reports/course/`의 공개 집계와 모듈 상수·함수만 읽습니다. 학습·교차검증·2025 검증·SHAP 계산은 `scripts/course/`의 c01–c09가 했습니다. 2025 라벨과 필지 단위 표는 읽지도 출력하지도 않습니다.
# - 용어(본문 코드 = 화면 표기): G1 = AI 모형, L1 = 기준 통계 모형, L0 = 경사 지수, I1 = 경사·흔적 거리 지수, ORACLE = 실제 기록 기준 상한, P4 = 반지하 주택 필지, 100m 칸 = 100m 구역

# %%
import json
import warnings
from io import BytesIO

warnings.filterwarnings("ignore", message="IProgress not found")  # tqdm 위젯 경고(경고 본문에 로컬 경로가 찍힌다)

import pandas as pd
from IPython.display import Image, display
from matplotlib.figure import Figure

from floodrisk.course import export, figures, publish
from floodrisk.course.settings import PRESETS, SIGN_MIN_RECORDS, STRATA_MIN_POS, VAL22_MIN_POS, rep

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 40)
pd.set_option("display.float_format", "{:.3f}".format)
_ = figures.use_korean_font()                                   # 맑은 고딕(그림 글자)


def read_json(*parts):
    return json.loads(rep(*parts).read_text(encoding="utf-8"))


def read_csv(*parts, **kw):
    return pd.read_csv(rep(*parts), encoding="utf-8", **kw)


def show_png(*parts):
    """reports/course 아래 그림을 출력에 넣는다(경로는 출력하지 않는다)."""
    display(Image(data=rep(*parts).read_bytes()))


def show_fig(fig):
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=110, facecolor="#ffffff")
    display(Image(data=buf.getvalue()))


def fmt(df, cols, digits=3):
    return df.assign(**{c: df[c].map(lambda v: "" if pd.isna(v) else f"{v:.{digits}f}") for c in cols})


# %% [markdown]
# 전체 한계 목록입니다(`publish.LIMITS`, 공개 README의 한계 블록과 같은 문장).

# %%
for i, s in enumerate(publish.LIMITS, 1):
    print(f"{i:2d}. {s}")

# %% [markdown]
# ## 1. 자료와 특성
#
# 분석 단위는 반지하 주거 건물이 있는 필지(P4)입니다. P4는 건축물대장 표제부·층별개요(기준월 2026-10)에서 지하층 용도가 주거이고, 아파트·공관이 아니며, 2022-08-08 이전에 사용승인된 건물의 필지입니다. 아래 표는 c01이 만든 정적 자료의 점검값(`reports/course/data/`)입니다. 모두 서울 전체 집계이고 필지 단위 값은 없습니다.

# %%
CHECK_LABELS = {
    "n_units": "P4 필지 수", "trace_features_2010": "2010 침수흔적 도형 수", "trace_features_2011": "2011 침수흔적 도형 수",
    "in1011_n": "2010·2011 흔적 안 P4 필지 수", "in1011_share": "2010·2011 흔적 안 P4 필지 비율",
    "d1011_q25_m": "흔적 거리 25백분위(m)", "d1011_q50_m": "흔적 거리 중앙값(m)", "d1011_q75_m": "흔적 거리 75백분위(m)",
    "d1011_q95_m": "흔적 거리 95백분위(m)", "slope_clip": "경사 절단값(99백분위, °)",
    "cells_p4_ge_min_by_cell_id": "P4 5곳 이상 100m 칸 수", "dong_p4_ge_min": "P4 30필지 이상 동 수",
    "dong_total": "P4가 있는 동 수",
}
static = read_json("data", "unit_static_summary.json")
checks = pd.DataFrame([{"항목": CHECK_LABELS.get(k, k), "값": f"{v['value']:,g}", "기대값": f"{v['expected']:,g}",
                        "허용 오차": f"{v['tol']:g}", "일치": v["ok"]} for k, v in static["checks"].items()])
display(checks)

small = read_json("data", "excluded_small_dong.json")
print(small["note"])
print(f"공개 동 {small['n_dong_public']}개(P4가 있는 동 {small['n_dong_with_p4']}개 중 {small['n_dong_excluded']}개 제외), "
      f"제외 동의 P4 비율 {small['share_p4_excluded']:.2%}")
print(f"100m 칸 수: 위 표의 {static['checks']['cells_p4_ge_min_by_cell_id']['value']:,}개는 cell_id만으로 센 수(구 경계를 걸친 칸을"
      f" 한 번 셈)입니다. (구, 칸) 단위로 세면 P4 {small['cell_min_p4']}곳 이상 칸은 {small['n_cells_ge5']:,}개이고, 여기서 다수 동이"
      f" 비공개 동(P4 {small['dong_min_p4']}필지 미만)인 칸 {small['n_cells_excluded_dong']}개를 뺀 {small['n_cells_shown']:,}개를"
      " 표시합니다.")

# %% [markdown]
# 모형 특성은 7개입니다. 강우는 기록 창 안 최대 60분 강우(rain60)이고, 나머지 6개는 정적 조건입니다. 2010–11 침수흔적 거리는 이력 명단이 아니라 순서에 쓰는 정보입니다. 서비스 모형 G1은 강우에만 단조 증가 제약을 걸고, 강우와 정적 조건 사이의 상호작용을 막습니다.

# %%
meta = read_json("e2", "model_meta.json")
bp = meta["g1"]["booster_params"]
TRANSFORM = {"slope_c": f"{meta['slope_clip_q'] * 100:.0f}백분위({meta['slope_clip']}°)에서 절단", "lunits": "log1p",
             "ld1011": "log1p"}
feat = pd.DataFrame({"특성": meta["features"], "표기": [figures.EFFECT_LABELS[k] for k in meta["features"]],
                     "변환": [TRANSFORM.get(k, "") for k in meta["features"]],
                     "단조 제약(G1)": ["증가" if c == 1 else "없음" for c in bp["monotone_constraints"]]})
display(feat)
groups = [[meta["features"][i] for i in g] for g in bp["interaction_constraints"]]
print(f"G1 상호작용 묶음: {groups}")
print(f"학습 사건 {meta['train_waves']}, 학습 행 {meta['n_train_rows']:,}(P4 필지 × 사건), 기록 {meta['n_pos']:,}건, "
      f"절대 확률 보정: {'함' if meta['calibrated'] else '안 함'}")

# %% [markdown]
# 사건별 학습 기록 수(서울 합계)와 실황 강우 프리셋입니다. 2022년 한 사건이 학습 기록 대부분을 차지합니다.

# %%
ev = read_csv("e2", "event_out.csv")
per = ev.drop_duplicates("held_wave")[["held_wave", "n", "pos"]].reset_index(drop=True)
per["학습 기록 중 비율"] = per["pos"] / per["pos"].sum()
display(fmt(per.rename(columns={"held_wave": "사건", "n": "P4 필지 수", "pos": "기록 수"}), ["학습 기록 중 비율"]))

Q_LABEL = {"0.0": "최소", "0.5": "중앙값", "0.9": "90백분위", "1.0": "최대"}
rain = read_json("rain", "event_rain.json")["presets"]
display(pd.DataFrame([{"프리셋": export.PRESET_LABELS[k], "창": " – ".join(v["window"]), "사용 강우계": v["gauges_used"],
                       **{f"P4 rain60 {Q_LABEL.get(q, q)}(mm)": x for q, x in v["unit_rain60_q"].items()}}
                      for k, v in rain.items()]))

# %% [markdown]
# ## 2. 서비스 모형 선택(E2, 2020–24 구 단위 교차검증)
#
# 한계: 학습 자료와 같은 기록(2020–24)으로 고른 결과입니다. G1 격자 선택과 L1 비교에 같은 겹밖 값을 썼습니다. 2022 기록은 라벨 체계가 구마다 다릅니다.
#
# 비교 방법
# - 25개 구를 5겹으로 나눠 구 단위로 교차검증했습니다(`gu_folds.json`). 예측은 모두 겹밖 예측입니다.
# - 층은 구 × 사건 가운데 기록이 30건 이상인 것입니다. 층 안 AUC는 겹밖 예측의 강우를 60mm로 고정해 구합니다. 그래서 층 안 순서는 정적 조건만으로 정해집니다.
# - 후보: L0 경사 지수, I1 경사·흔적 거리 지수, H1011d 2010–11 흔적 거리, L1 가법 로지스틱, G1 단조·강우 가법 LightGBM, G2 제약 없는 LightGBM.

# %%
sel = read_json("e2", "selection.json")
t = pd.DataFrame([{"모형": export.MODEL_COLS[k], "층 안 AUC 평균(60mm 고정)": f"{v:.4f}",
                   "L0보다 높은 층 수": sel["wins_vs_L0"].get(k, ""), "I1보다 높은 층 수": sel["wins_vs_I1"].get(k, "")}
                  for k, v in sel["mean_auc_60"].items()])
display(t)
cmp, rule = sel["comparison"], sel["rule"]
passed = cmp["diff_mean"] > rule["se_mult"] * cmp["paired_se"] and cmp["wins"] >= rule["min_wins"]
print(f"선택 규칙: G1과 L1의 층 안 AUC 평균 차가 짝 SE의 {rule['se_mult']:g}배를 넘고 G1이 {rule['min_wins']}개 층 이상에서 높으면 G1")
print(f"결과: 차 {cmp['diff_mean']:.4f}, 짝 SE {cmp['paired_se']:.4f}(×{rule['se_mult']:g} = {rule['se_mult'] * cmp['paired_se']:.4f}), "
      f"{cmp['n']}개 층 중 {cmp['wins']}승 {cmp['losses']}패 → 규칙 {'충족' if passed else '미충족'}, 서비스 모형 {sel['service_model']}")

# %% [markdown]
# 층별 AUC(겹밖 예측, 60mm 고정)입니다. 층 크기(기록 수)는 `strata.csv`의 구 × 사건 합계입니다.

# %%
strata = read_csv("e2", "strata_auc_60.csv").merge(read_csv("e2", "strata.csv")[["stratum", "pos"]], on="stratum")
print(f"층: 구 × 사건 중 기록 {STRATA_MIN_POS}건 이상 {sel['n_strata']}개")
display(strata[["gu", "wave", "pos", "L0", "I1", "H1011d", "L1", "G1", "G2"]].rename(columns={"gu": "구", "wave": "사건", "pos": "기록 수"}))

grid = read_csv("e2", "g1_grid.csv")
display(grid.pivot_table(index=["num_leaves", "min_child_samples"], columns="n_estimators", values="mean_auc").map(lambda v: f"{v:.4f}"))
l1 = sel["mean_auc_60"]["L1"]
print(f"G1 격자 {len(grid)}개 설정 중 L1({l1:.4f})보다 높은 설정 {int((grid['mean_auc'] > l1).sum())}개, "
      f"최저 {grid['mean_auc'].min():.4f}. 선택: {sel['g1_best']['num_leaves']}잎, 최소 표본 {sel['g1_best']['min_child_samples']}, "
      f"나무 {sel['g1_best']['n_estimators']}개(동률 허용 {sel['g1_best']['tol']})")

# %% [markdown]
# 참고 표 두 가지입니다.
# - 겹 묶음 AUC는 겹마다 모든 사건의 겹밖 행을 묶어 계산합니다. 사건 사이의 강우 차이가 그대로 들어가므로, 강우를 쓰는 모형(L1·G1·G2)은 0.94 안팎이고 강우를 쓰지 않는 지수는 낮습니다. 그래서 선택에는 쓰지 않았습니다.
# - 사건 빼기는 사건 하나를 빼고 나머지로 학습한 결과입니다. 검정력이 없습니다.

# %%
fold = read_csv("e2", "fold_pooled.csv")
display(fold[fold["fold"].isin(["mean", "se"])].pivot(index="model", columns="fold", values=["auc", "prauc"])
        .loc[list(export.MODEL_COLS)])
display(ev.pivot(index="model", columns="held_wave", values="auc").loc[list(export.MODEL_COLS)]
        .rename_axis(columns="뺀 사건(서울 전체 AUC)"))
print("2022를 빼면 L1의 2022 AUC가 크게 낮습니다. 작은 사건에서 학습한 강우 효과가 2022에서 뒤집힌 결과입니다.")

# %% [markdown]
# 2022 겹밖 포착입니다. 구 안 순위대로 P4 필지 10%·20%를 점검할 때 찾는 2022 기록 비율과 포착 곡선 면적(AUCC)을, 2022 기록 50건 이상 구 13개의 구 평균으로 봅니다. H2024(2020–24 기록 이력)는 2022 기록을 포함하므로 이 표에서 뺐습니다. ORACLE은 관측 기록으로 매긴 상한입니다.

# %%
cap = read_csv("e2", "capture_2022_summary.csv", dtype={"rain_mode": str})
allr = cap[cap["regime"] == "all"]
E2_ORDER = ["G1", "L1", "L0", "I1", "H1011d", "G2", "ORACLE"]
for unit in ("dong", "cell"):
    t = (allr[allr["unit"] == unit].assign(rain_mode=lambda d: d["rain_mode"].map({"60": "60mm", "act": "실제 강우"}))
         .pivot(index="model", columns="rain_mode", values=["aucc", "cap10", "cap20"]).loc[E2_ORDER])
    print(f"[{export.UNIT_LABEL[unit]}] 2022 기록 {VAL22_MIN_POS}건 이상 구 {int(allr['n_gu'].iloc[0])}개 평균")
    display(t)

# %% [markdown]
# ## 3. 2025 검증(E1 산출물)
#
# 한계: 2025 기록은 재난지원금·풍수해보험금 접수 기록(위치)이며 반지하 가구 피해의 대용값입니다. 입력 (b)의 강우 창은 학습 강우 창과 다릅니다. 정적 특성은 사건 뒤 시점 값을 포함합니다. 2025년 결과 일부를 설계 과정에서 참고했습니다. 기록이 은평구에 몰려 있어 기록 가중 합계는 은평구 결과에 크게 좌우됩니다.
#
# 무엇을 비교하고 어떻게 보고하나
# - 대상: 2025.8.13 호우 예보 9개 구. 구 안에서 동 또는 100m 칸에 순위를 매기고, 순위대로 P4 필지 5·10·20%를 점검할 때 찾는 2025 기록 비율(포착률)과 포착 곡선 면적(AUCC)을 봅니다.
# - 입력: (a) 구 전체 60mm 균일 강우, (b) 2025.8.13 실황 강우.
# - 순위: G1 서비스 모형과 기준선 L1·L0·I1·H2024를 함께 싣습니다.
# - 집계: 예보 9개 구 합계(기록 가중), 예보 9개 구 평균, 은평구 제외 합계(기록 가중).
# - 판정 문장은 구 안 순열 검정과 구별 부호로 정합니다(아래 판정 방법).

# %%
s2025, e2025 = PRESETS["p2025"]
print(f"입력 (b) 강우 창: {s2025:%Y-%m-%d %H:%M} – {e2025:%m-%d %H:%M}")
summary = read_csv("e1", "summary.csv")
E1_SCOPES = ("pooled9", "mean9", "excl_eunpyeong_pooled")
E1_RANKERS = {"G1": "G1 서비스 모형", "L1": "L1 가법 로지스틱", "L0": "L0 경사 지수", "I1": "I1 경사·흔적 거리 지수",
              "H2024": "H2024 2020–24 기록 이력"}
METRICS = {"aucc": "면적", "cap05": "5%", "cap10": "10%", "cap20": "20%"}
for unit in ("dong", "cell"):
    rows = []
    for scope in E1_SCOPES:
        for rk, lab in E1_RANKERS.items():
            row = {"집계": export.SCOPE_LABEL[scope], "순위": lab}
            for inp in ("a", "b"):
                r = summary[(summary["scope"] == scope) & (summary["unit"] == unit) & (summary["input"] == inp)
                            & (summary["ranker"] == rk)]
                assert len(r) == 1, (scope, unit, inp, rk)
                row.update({f"({inp}) {v}": f"{r[k].iloc[0]:.3f}" for k, v in METRICS.items()})
            rows.append(row)
    print(f"[{export.UNIT_LABEL[unit]}]")
    display(pd.DataFrame(rows))
oracle = summary[(summary["scope"] == "pooled9") & (summary["ranker"] == "ORACLE") & (summary["input"] == "a")].set_index("unit")
print("L0·I1·H2024는 강우를 쓰지 않으므로 (a)와 (b)의 값이 같습니다.")
print("관측 기록으로 매긴 상한(ORACLE, 합계) 10% 포착률: "
      + ", ".join(f"{export.UNIT_LABEL[u]} {oracle.loc[u, 'cap10']:.3f}" for u in ("dong", "cell")))

# %% [markdown]
# 구별 기록 수(2025 기록 20건 이상 구, 동 단위 적격 범위)입니다. 기록 가중 합계를 읽을 때 은평구의 몫을 같이 봅니다.

# %%
by_gu = read_csv("e1", "by_gu.csv")
g = by_gu[(by_gu["unit"] == "dong") & (by_gu["input"] == "a") & (by_gu["ranker"] == "G1")][["gu", "Y", "n_units"]]
g = g.assign(share=g["Y"] / g["Y"].sum()).rename(columns={"gu": "구", "Y": "기록 수", "n_units": "동 수", "share": "이 구들 기록 중 비율"})
print(f"2025 기록 {SIGN_MIN_RECORDS}건 이상 구 {len(g)}개")
display(fmt(g, ["이 구들 기록 중 비율"]))

# %% [markdown]
# 판정 문장(`tests.json`)입니다. 무작위 대비 문장은 합친 순열 검정과 부호 과반으로, 지수 대비 문장은 같은 방향 구 수로 정합니다.

# %%
tests = read_json("e1", "tests.json")
print("판정 방법:", tests["method"])
res = tests["results"]
for unit, by_inp in res.items():
    for inp, d in by_inp.items():
        head = f"{export.UNIT_LABEL[unit]} · {export.INPUT_LABEL[inp]}"
        n = len(d["gu_used"])
        print(f"- {head} · 무작위 대비: {d['claims']['random']}(Z {d['Z']:.2f}, p_perm {d['p_perm']:.4f}, "
              f"판정 구 {n}개 중 + 부호 {d['signs_vs_random'].count(1)}개)")
        for idx, lab in export.INDEX_LABEL.items():
            s = d["signs_vs_index"][idx]
            print(f"- {head} · {lab} 대비: {d['claims'][idx]}(판정 구 {n}개 중 {d['service_model']}이 높은 구 {s.count(1)}개, "
                  f"낮은 구 {s.count(-1)}개, 기준 {d['need']}개)")
cb = res["cell"]["b"]
pooled = summary[(summary["scope"] == "pooled9") & (summary["unit"] == "cell") & (summary["input"] == "b")].set_index("ranker")
used, signs = cb["gu_used"], cb["signs_vs_index"]["L0"]
print(f"\n함께 읽을 값: 입력 (b) 100m 칸의 L0 대비 판정 문장('{cb['claims']['L0']}')의 근거는 판정 구 {len(used)}개 중 "
      f"{signs.count(1)}개 구의 부호입니다. 같은 입력의 합계(기록 가중) 포착 곡선 면적은 {cb['service_model']} {pooled.loc[cb['service_model'], 'aucc']:.3f}, "
      f"L0 {pooled.loc['L0', 'aucc']:.3f}입니다."
      + (" 은평구에서는 방향이 반대입니다." if "은평구" in used and signs[used.index("은평구")] < 0 else ""))

# %% [markdown]
# 포착 곡선(예보 9개 구 합계, 기록 가중)입니다. 가로축은 구 안 순위대로 점검한 P4 필지의 누적 비율, 세로축은 그때까지 찾은 2025 기록 비율입니다. 점선은 무작위 순서, 세로 가는 선은 점검 비율 5·10·20%입니다. 곡선 값은 위 표와 같은 산출물(`curves.json`)에서 그립니다.

# %%
curves = read_json("e1", "curves.json")
# 범주 색 1–5번(dataviz 기본 팔레트, 고정 순서). 검증기: 인접 쌍 CVD ΔE 최저 11.8, 정상 시각 20.5.
# 2–5번은 흰 바탕 대비 3:1 미만이라 범례와 위 표(값)로 보완한다.
COLORS = dict(zip(E1_RANKERS, ("#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac")))
INK, INK2, GRID, AXIS = "#191919", "#666666", "#e7e7e7", "#c2c2c2"
fig = Figure(figsize=(10.0, 8.0), facecolor="#ffffff")
axs = fig.subplots(2, 2, sharex=True, sharey=True)
fig.subplots_adjust(left=0.08, right=0.98, bottom=0.08, top=0.83, wspace=0.08, hspace=0.18)
for i, inp in enumerate(("a", "b")):
    for j, unit in enumerate(("dong", "cell")):
        ax = axs[i][j]
        for b in (0.05, 0.10, 0.20):
            ax.axvline(b, color=GRID, linewidth=0.8, zorder=0)
        ax.plot([0, 1], [0, 1], color=AXIS, linewidth=1.0, linestyle=(0, (4, 3)), label="무작위 순서", zorder=1)
        for rk, lab in E1_RANKERS.items():
            r = [c for c in curves if (c["scope"], c["unit"], c["input"], c["ranker"]) == ("pooled9", unit, inp, rk)]
            assert len(r) == 1, (unit, inp, rk)
            ax.plot(r[0]["budget"], r[0]["capture"], color=COLORS[rk], linewidth=2.2 if rk == "G1" else 1.4,
                    label=lab, zorder=3 if rk == "G1" else 2)
        ax.set_title(f"{export.UNIT_LABEL[unit]} · 입력 {export.INPUT_LABEL[inp]}", loc="left", fontsize=10, color=INK)
        ax.set_xlim(0, 1)
        ax.set_ylim(0, 1)
        ax.set_xticks([0, 0.2, 0.4, 0.6, 0.8, 1.0], ["0%", "20%", "40%", "60%", "80%", "100%"])
        ax.set_yticks([0, 0.2, 0.4, 0.6, 0.8, 1.0], ["0%", "20%", "40%", "60%", "80%", "100%"])
        ax.grid(axis="y", color=GRID, linewidth=0.6)
        ax.set_axisbelow(True)
        for s in ("top", "right"):
            ax.spines[s].set_visible(False)
        for s in ("left", "bottom"):
            ax.spines[s].set_color(AXIS)
        ax.tick_params(colors=INK2, labelsize=8, length=2.5)
for ax in axs[1]:
    ax.set_xlabel("점검 비율(구 안 순위대로 점검한 P4 필지 누적 비율)", fontsize=8.5, color=INK2)
for row in axs:
    row[0].set_ylabel("찾은 2025 기록 비율", fontsize=8.5, color=INK2)
handles, labels = axs[0][0].get_legend_handles_labels()
fig.legend(handles, labels, loc="upper left", bbox_to_anchor=(0.075, 0.915), ncol=3, frameon=False, fontsize=8.5,
           labelcolor=INK2, handlelength=2.2, columnspacing=1.6)
fig.text(0.08, 0.985, "2025 포착 곡선: 예보 9개 구 합계(기록 가중)", fontsize=12.5, color=INK, ha="left", va="top")
fig.text(0.08, 0.952, "세로 가는 선 = 점검 비율 5·10·20% · 기록과의 연관(인과·절대 확률 아님) · 값은 위 표에 있음",
         fontsize=8, color=INK2, ha="left", va="top")
show_fig(fig)

# %% [markdown]
# 2025 서울 필지 지표(입력 (b))입니다. 사건 강우만으로 매긴 순위(RAIN)의 필지 AUC가 높으므로, 서울 전체 필지 AUC는 사건 강우의 공간 분포를 많이 반영합니다. 사건 강우 60mm 이상 필지만 본 AUC를 함께 읽습니다.

# %%
PARCEL_RANKERS = {**E1_RANKERS, "H1011": "H1011 2010–11 침수흔적 안", "DENS": "DENS P4 밀도", "RAIN": "RAIN 사건 강우"}
PARCEL_COLS = {"auc": "AUC", "prauc": "PR-AUC", "auc_rain60": "AUC(사건 강우 60mm 이상 필지)", "rec10": "상위 10% 재현율",
               "rec20": "상위 20% 재현율"}
p = read_csv("e1", "parcel_2025.csv").set_index("ranker")
display(pd.DataFrame([{"순위": lab, **{v: f"{p.loc[rk, k]:.3f}" for k, v in PARCEL_COLS.items()}} for rk, lab in PARCEL_RANKERS.items()]))
top = p["auc_rain60"].idxmax()
print(f"서울 P4 {export.N_TOTAL_P4:,}필지. 사건 강우 60mm 이상 필지의 AUC가 가장 높은 순위: {PARCEL_RANKERS[top]} "
      f"({p.loc[top, 'auc_rain60']:.3f}, G1 {p.loc['G1', 'auc_rain60']:.3f})")

# %% [markdown]
# ## 4. G1 해석(E3)
#
# 한계: 라벨은 서울시 침수흔적도 기록이며 반지하 가구 피해의 대용값입니다. 정적 특성은 사건 뒤 시점 값을 포함하고, 학습 기록 대부분이 2022년 한 사건입니다. 중요도와 곡선은 2020–24 침수 기록과의 연관이며 인과가 아닙니다. SHAP 값은 로그 오즈 척도이며 절대 확률이 아닙니다.
#
# 방법
# - 평균 |SHAP|: 2020–24 학습 행 중 침수 기록 전부와 기록 없는 행 일부를 표본으로, 묶음 안 특성의 SHAP을 행마다 더한 뒤 절댓값을 평균합니다.
# - 층 안 순열 중요도: 구 단위 5겹 겹 모델의 겹밖 예측(실제 강우)에서, 층(구 × 사건) 안에서만 묶음 특성을 섞었을 때 층 안 AUC 평균이 줄어든 값입니다. 층 사이 강우 차이는 그대로 두고 층 안 순서에 대한 기여를 잽니다.

# %%
shap_t = read_csv("e3", "shap_abs_mean.csv")
shap_t["묶음 합 중 비율"] = shap_t["mean_abs"] / shap_t["mean_abs"].sum()
perm = read_csv("e3", "perm_importance.csv")
e3 = shap_t.merge(perm, on="group").rename(columns={"group": "특성 묶음", "mean_abs": "평균 |SHAP|(로그 오즈)",
                                                   "drop_mean": "층 안 AUC 평균 감소", "drop_sd": "반복 간 표준편차"})
display(fmt(e3, ["평균 |SHAP|(로그 오즈)", "묶음 합 중 비율", "층 안 AUC 평균 감소", "반복 간 표준편차"], 4))
print("평균 |SHAP| 순서:", " > ".join(shap_t.sort_values("mean_abs", ascending=False)["group"]))
print("층 안 순열 중요도 순서:", " > ".join(perm.sort_values("drop_mean", ascending=False)["group"]))
inter = read_json("e3", "interaction.json")
print(f"정적 조건 SHAP 상호작용 값(절댓값) 가운데 정적 조건 사이 상호작용 몫: {inter['share']:.1%}(무작위 {inter['n']:,}행). "
      f"사용승인 연도 SHAP 십분위 평균: {'단조' if inter['apr_year_monotone'] else '단조 아님(한 방향이 아님)'}")

# %% [markdown]
# SHAP 주효과 그림(c08 산출물)입니다. 강우 곡선만 정확한 주효과이고, 정적 조건 곡선에는 정적 조건 사이 상호작용 몫이 섞여 있습니다.

# %%
show_png("fig", "e3_shap_main.png")

# %% [markdown]
# ## 정리
#
# - 2020–24 구 단위 교차검증의 층 안 AUC로 G1을 서비스 모형으로 골랐습니다. G1은 L1보다 14개 층 중 13개에서 높았지만, 같은 교차검증 값으로 설정 선택과 비교를 함께 했습니다.
# - 2025 검증에서 구 전체 60mm 균일 입력의 동 순위는 무작위·지수와 구별되지 않았습니다. 동 순위의 실황 강우 입력과 100m 칸 순위(두 입력 모두)에서는 무작위 대비 판정 문장이 "무작위보다 낫다"였습니다. 다만 입력 (b) 100m 칸의 기록 가중 합계 곡선 면적은 L0가 G1보다 높아, 판정 문장과 합계 값을 함께 적습니다.
# - 동 단위에서는 H2024(2020–24 기록 이력)의 포착률이 G1보다 높은 집계가 있습니다. 결과는 모두 기록과의 연관이며, 대용 라벨·시점 불일치·2022 한 사건 의존이라는 한계 안에서 읽습니다.
