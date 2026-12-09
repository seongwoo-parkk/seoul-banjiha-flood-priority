# %% [markdown]
# # 02 동 지표(E5)와 공간 점검(E6: MAUP·잔차·LISA)
#
# **한계와 시점(결과보다 먼저 읽습니다)**
#
# - 지표의 상대 위험(FLQ)은 서비스 모형 G1이 2020–24 침수 기록과의 연관을 학습한 값으로 만든 상대 값입니다. 인과 효과가 아니고, 사건 수준이 모호해 절대 확률은 보정하지 않았습니다. 학습한 침수 기록의 97.6%가 2022년 한 사건에서 나왔습니다.
# - 시점: 정적 특성은 건축물대장 2026년 10월, FABDEM V1-2(Hawker 외, 2022), 2010·2011년 침수흔적도(신뢰성 논란이 있는 자료) 기준입니다. 65세 이상 인구 비율은 2025년 4/4분기 주민등록인구, 기초생활수급자 비율은 2024년 수급자 ÷ 2025년 4/4분기 인구로, 모두 2025.8.13 사건 이후 시점입니다.
# - 인구 지표는 침수 기록과의 연관을 보인 지표가 아니라 점검할 때 함께 보는 동 특성입니다. 필지는 가구가 아닙니다. 공개 표는 P4 30필지 이상 동 384개만 싣습니다.
# - E6은 2025년 예보 9개 구의 동 단위 결과입니다. 2025 기록은 재난지원금·풍수해보험금 접수 기록(위치)이며 반지하 가구 피해의 대용값입니다. 2025년 결과 일부를 설계 과정에서 참고했습니다. 잔차 원값·예측 합·기록 수는 공개 파일에 없고 등급만 읽습니다.
# - MAUP 표의 2025(예보 9개 구 합계, 기록 가중)와 2022(겹밖 예측의 구 평균)는 집계 방식이 달라 사건끼리 비교하지 않습니다. 같은 사건·입력 안에서 동과 100m 칸을 비교합니다.
# - 읽는 자료: 이 노트북은 `reports/course/` 산출물과 모듈 함수(`e6.maup_table` 등)만 부릅니다. 2025 라벨과 필지 단위 표는 읽지도 출력하지도 않습니다. 결과는 모두 기록과의 연관이며 인과를 뜻하지 않습니다.
# - 용어(본문 코드 = 화면 표기): G1 = AI 모형, L1 = 기준 통계 모형, L0 = 경사 지수, I1 = 경사·흔적 거리 지수, ORACLE = 실제 기록 기준 상한, P4 = 반지하 주택 필지, 100m 칸 = 100m 구역

# %%
import json
import warnings
from io import BytesIO

warnings.filterwarnings("ignore", message="IProgress not found")  # tqdm 위젯 경고(경고 본문에 로컬 경로가 찍힌다)

import numpy as np
import pandas as pd
from IPython.display import Image, display

from floodrisk.course import e6, export, figures, indicators
from floodrisk.course.settings import DONG_MIN_P4, LISA_PERM, rep

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 40)
pd.set_option("display.max_colwidth", 120)
pd.set_option("display.float_format", "{:.3f}".format)


def read_json(*parts):
    return json.loads(rep(*parts).read_text(encoding="utf-8"))


def read_csv(*parts, **kw):
    return pd.read_csv(rep(*parts), encoding="utf-8", **kw)


def show_png(*parts):
    """reports/course 아래 그림을 출력에 넣는다(경로는 출력하지 않는다)."""
    display(Image(data=rep(*parts).read_bytes()))


def fmt(df, digits=3):
    return df.map(lambda v: "" if pd.isna(v) else f"{v:.{digits}f}")


# %% [markdown]
# ## 1. 동 지표(E5)
#
# 지표 카드 7장입니다. 모듈 상수 `indicators.CARDS`가 공개 파일 `indicator_cards.json`과 같은지 먼저 확인합니다.

# %%
cards = read_json("e5", "indicator_cards.json")
assert cards["cards"] == indicators.CARDS, "indicator_cards.json과 indicators.CARDS가 다르다"
display(pd.DataFrame([{"id": c["id"], "지표": c["name"], "식": c["formula"], "단위": c["unit"]} for c in indicators.CARDS]))
for c in indicators.CARDS:
    print(f"■ {c['name']}\n  시점: {c['time']}\n  해석: {c['interpretation']}\n")

# %% [markdown]
# 공개 동 표(`dong_indicators.csv`)의 분포입니다. 동 단위 값만 있고 필지 단위 값은 없습니다. 아래는 동별 행이 아니라 요약 통계입니다.

# %%
dong = read_csv("e5", "dong_indicators.csv", dtype={"adm_cd2": str, "sgg": str})
NUM = {"n_p4": "P4 필지 수", "dens_km2": "P4 밀도(필지/km²)", "flq_seoul60": "입지 민감도(서울 평균 = 1)",
       "flq_gu60": "구 안 상대 위험 60mm(구 평균 = 1)", "s_gu60": "구 안 위험 점유율 60mm", "p65": "65세 이상 인구 비율",
       "pbasic": "기초생활수급자 비율"}
print(f"동 {len(dong)}개(P4 {DONG_MIN_P4}필지 이상), 구 {dong['sgg'].nunique()}개, 수록 동의 P4 {int(dong['n_p4'].sum()):,}필지")
display(dong[list(NUM)].describe(percentiles=[0.25, 0.5, 0.75, 0.9]).T.rename(index=NUM))

# %% [markdown]
# 상대 위험 단계별 동 수입니다. 단계 경계(0.5·0.8·1.25·2·3)는 화면 색 구간과 같은 근거 없이 정한 설정값(`figures.RISK_BINS`)입니다.

# %%
bins = [-np.inf, *figures.RISK_BINS, np.inf]
steps = pd.DataFrame({NUM[c]: pd.cut(dong[c], bins, labels=list(figures.RISK_LABELS), right=False)
                      .value_counts().reindex(list(figures.RISK_LABELS), fill_value=0)
                      for c in ("flq_seoul60", "flq_gu60")})
display(steps.rename_axis("단계(배)"))

# %% [markdown]
# 타당성 점검(c05 산출물 `validity.csv`)입니다. 입지 민감도와 동 변수의 Spearman 순위 상관입니다.
#
# - 동 평균 경사는 모형 특성이므로 강한 음의 상관은 구성상 예상되는 결과입니다.
# - 2022 기록률은 학습에 쓴 2022 기록으로 구한 값이라 표본 밖 검증이 아니라 학습 자료 안의 연관입니다.
# - P4 밀도와의 상관이 0에 가까우면 입지 민감도가 밀집도를 다시 적은 값이 아니라는 뜻입니다.

# %%
display(read_csv("e5", "validity.csv").rename(columns={"var": "변수", "label": "설명", "rho": "Spearman ρ", "n_dong": "동 수"}))
rho = dong[["flq_seoul60", "p65", "pbasic"]].corr(method="spearman")["flq_seoul60"].drop("flq_seoul60")
print("참고(공개 동 표에서 계산): 입지 민감도와 인구 지표의 Spearman ρ "
      + ", ".join(f"{NUM[k]} {v:.3f}" for k, v in rho.items()))

# %% [markdown]
# 입지 민감도 단계와 취약 1순위(인구 지표 상위 25%)가 겹치는 동 수입니다. 인구 지표는 침수 기록과의 연관을 보인 지표가 아니므로, 겹침은 점검할 때 함께 볼 동의 규모를 보입니다.

# %%
hi_cut = figures.RISK_BINS[2]
hi = dong["flq_seoul60"].ge(hi_cut).map({True: f"입지 민감도 {hi_cut:g} 이상", False: f"{hi_cut:g} 미만"})
for c, lab in (("top_p65", "65세 이상 인구 비율 상위 25%"), ("top_pbasic", "기초생활수급자 비율 상위 25%")):
    display(pd.crosstab(hi, dong[c].map({True: lab, False: "그 밖"}), margins=True, margins_name="합계").rename_axis(index=None))

# %% [markdown]
# 입지 민감도 지도(c05 산출물)입니다.

# %%
show_png("fig", "e5_flq60.png")

# %% [markdown]
# ## 2. 공간 점검(E6)
#
# 한계: 2025년 예보 9개 구의 동 단위 결과입니다. 2025 기록은 대용값이고, 정적 특성은 사건 뒤 시점 값을 포함합니다.
#
# ### 2.1 MAUP: 동 대 100m 칸
#
# `e6.maup_table`은 새 계산 없이 E1(2025) 합계 표와 E2(2022 겹밖) 구 평균 표에서 같은 순위의 상위 10% 포착률을 동과 100m 칸으로 나란히 놓습니다. 먼저 공개 파일 `maup.csv`(서비스 모형 G1)와 같은지 확인하고, 같은 함수로 기준선 L1·L0·I1·H2024를 더합니다. H2024는 2022 기록을 포함하므로 2022 행에는 없습니다. ORACLE은 관측 기록으로 매긴 완벽한 순위의 상한입니다. 상한 대비 비율은 단순 비율(참고)과 무작위 보정 비율 두 가지로 싣습니다.

# %%
maup = e6.maup_table()
pd.testing.assert_frame_equal(maup, read_csv("e6", "maup.csv"), check_dtype=False)
print(f"e6.maup_table()이 maup.csv와 같습니다(서비스 모형 {e6.service_model()}).")

MODELS = ["G1", "L1", "L0", "I1", "H2024"]
METRIC = "cap10"
b = int(METRIC.removeprefix("cap")) / 100                       # 점검 비율 10% = 무작위 순서의 기대 포착률
key = ["wave", "input", "unit"]
order = maup.set_index(key).index
ext = pd.concat([e6.maup_table(model=m) for m in MODELS], ignore_index=True)
wide = ext.pivot(index=key, columns="model", values=METRIC).reindex(order)[MODELS]
wide["ORACLE"] = maup.set_index(key)[f"oracle_{METRIC}"]
print("상위 10% 포착률")
display(fmt(wide).rename_axis(index=["사건", "입력", "단위"], columns=None))
share = wide[MODELS].div(wide["ORACLE"], axis=0)
print("ORACLE 상한 대비 비율(포착률 ÷ ORACLE) — 참고(무작위 기준 포함, 큰 단위에 유리)")
print(f"무작위 순서도 기록의 {b:.0%}를 찾습니다. 이 기준은 상한이 낮은 동에서 상한의 더 큰 몫이므로, 단순 비율은 동에 유리합니다.")
display(fmt(share).rename_axis(index=["사건", "입력", "단위"], columns=None))
adj = wide[MODELS].sub(b).div(wide["ORACLE"] - b, axis=0)
print(f"무작위 보정 비율((포착률 − {b:.2f}) ÷ (ORACLE − {b:.2f})): 0 = 무작위 순서, 1 = 상한, 음수 = 무작위 순서보다 적게 찾음")
display(fmt(adj).rename_axis(index=["사건", "입력", "단위"], columns=None))

# %%
dong_v, cell_v = (wide.xs(u, level="unit")[MODELS] for u in ("동", "100m 칸"))
diff = cell_v - dong_v
print(f"같은 사건·입력·순위에서 100m 칸의 포착률이 동보다 높은 경우: {int((diff > 0).sum().sum())}/{int(diff.notna().sum().sum())}")
o = maup.drop_duplicates(["wave", "unit"]).set_index(["wave", "unit"])[f"oracle_{METRIC}"]   # ORACLE은 입력과 무관하다
waves = list(dict.fromkeys(maup["wave"]))
print("ORACLE 상한(동 → 100m 칸): " + ", ".join(f"{w} {o[(w, '동')]:.3f} → {o[(w, '100m 칸')]:.3f}" for w in waves))
print(f"상한 중 무작위 기준({b:.2f})의 몫: " + ", ".join(f"{w} 동 {b / o[(w, '동')]:.2f} · 100m 칸 {b / o[(w, '100m 칸')]:.2f}"
                                               for w in waves))
ad, ac = (adj.xs(u, level="unit") for u in ("동", "100m 칸"))
print(f"무작위 보정 비율이 100m 칸에서 더 높은 경우: {int((ac > ad).sum().sum())}/{int((ac - ad).notna().sum().sum())}"
      " (나머지는 동이 같거나 높음)")
print("G1 무작위 보정 비율(동 / 100m 칸): "
      + ", ".join(f"{w}·{i} {ad.loc[(w, i), 'G1']:.3f} / {ac.loc[(w, i), 'G1']:.3f}" for w, i in ad.index))
sd, sc = (share.xs(u, level="unit")["G1"] for u in ("동", "100m 칸"))
print("G1 단순 비율(참고, 동 / 100m 칸): " + ", ".join(f"{w}·{i} {sd[(w, i)]:.3f} / {sc[(w, i)]:.3f}" for w, i in sd.index))

# %% [markdown]
# 단위가 작을수록 상한(ORACLE)도 높아지므로 포착률 차이만으로 단위를 비교하지 않습니다. 단순 상한 대비 비율은 무작위 순서도 찾는 10%가 분자·분모에 함께 들어가 상한이 낮은 큰 단위(동)에 유리하므로 참고로만 두고, 무작위 기준을 뺀 보정 비율을 함께 봅니다. MAUP 그림(c09 산출물)입니다.

# %%
show_png("fig", "e6_maup.png")

# %% [markdown]
# ### 2.2 2025 잔차 등급과 잔차 LISA
#
# - 잔차: 2025.8.13 사건 창 강우(E1 입력 (b)와 같은 창)를 넣은 G1의 동별 예측 합을 구마다 2025 기록 합에 맞춘 뒤, r = (기록 − 보정 예측) ÷ √보정 예측으로 표준화한 값입니다. r > 2는 과소 예측(기록이 예측보다 많음), r < −2는 과대 예측, 나머지는 보통입니다.
# - 공개 파일에는 등급만 있습니다. 보정 예측 1건 미만 동은 계산에서 빠집니다.
# - 전역 Moran's I와 LISA는 행 표준화 queen 인접으로 구했습니다. 전역 지표가 유의하지 않으면 공간 군집이라고 말하지 않습니다.

# %%
m = read_json("e6", "moran.json")["resid"]
verdict = ("잔차의 공간 군집은 뚜렷하지 않습니다" if m["p"] >= 0.05 else
           "잔차가 비슷한 동끼리 모이는 경향이 있습니다(유의 수준 0.05)")
print(f"잔차 전역 Moran's I {m['I']:.3f}(순열 {LISA_PERM}회 p {m['p']:.3f}, 동 {m['n']}개, 섬 {m['islands']}개 제외) → {verdict}.")

rc = read_csv("e6", "resid_class.csv", dtype={"adm_cd2": str})
li = read_csv("e6", "lisa_resid.csv", dtype={"adm_cd2": str})
both = rc.merge(li, on="adm_cd2", how="outer")
both["잔차 등급"] = both["class"].map(export.RESID_LABEL).fillna("등급 없음")
both["LISA"] = both["lisa"].map(export.LISA_LABEL).fillna("계산 대상 아님")
print(f"공개 동(P4 {DONG_MIN_P4}필지 이상) 중 잔차 등급 {len(rc)}개, LISA {len(li)}개")
display(pd.crosstab(both["잔차 등급"], both["LISA"], margins=True, margins_name="합계"))
n_sig = int((li["lisa"] != "ns").sum())
print(f"LISA 유의 동 {n_sig}개는 동마다 따로 검정한 값(다중 비교 보정 없음)입니다. "
      + ("전역 Moran's I가 유의하지 않으므로 공간 군집으로 해석하지 않습니다." if m["p"] >= 0.05 else ""))

# %%
show_png("fig", "e6_resid.png")
show_png("fig", "e6_lisa.png")

# %% [markdown]
# ## 정리
#
# - 입지 민감도는 동 평균 경사와 강한 음의 순위 상관을 보이고, P4 밀도와는 거의 상관이 없습니다. 2022 기록률과의 약한 양의 상관은 학습 자료 안의 연관입니다.
# - MAUP: 같은 사건·입력·순위에서 100m 칸의 상위 10% 포착률이 동보다 높았고, 상한(ORACLE)도 칸에서 높았습니다. 무작위 순서의 기대 포착(점검 비율 10%)을 빼고 상한으로 나눈 보정 비율에서는 칸이 높은 경우와 동이 높은 경우가 섞여 있어, 상한 대비로 어느 단위가 낫다고 말하지 않습니다. G1은 두 사건의 60mm 균일 입력에서 칸의 보정 비율이 높고(2025 동은 무작위 순서보다 적게 찾음), 실제 강우를 넣은 두 설정에서는 두 단위가 비슷합니다. 단순 상한 대비 비율은 무작위 기준이 들어가 큰 단위(동)에 유리하므로 참고로만 둡니다.
# - 2025 잔차의 전역 Moran's I는 유의 수준 0.05에서 유의하지 않아, 잔차에 공간 군집이 있다고 말하지 않습니다. 잔차 등급과 LISA 지도는 점검 참고자료로만 씁니다.
# - 모든 결과는 기록과의 연관이며, 대용 라벨·시점 불일치·2022 한 사건 의존이라는 한계 안에서 읽습니다.
