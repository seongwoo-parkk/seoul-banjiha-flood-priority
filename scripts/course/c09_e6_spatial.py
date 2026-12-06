"""c09: E6 공간 축소판 — 2025 잔차 등급·잔차 LISA·MAUP(F3, 계획 Task 15 수정).

자료 격리(D3): 2025 동별 기록 수는 E1이 낸 proc('e1_dong_2025.parquet')에서만 읽는다(라벨 파일을 열지 않는다).
E_d = 서비스 모형(rep('e2', 'selection.json'))에 E1 입력 (b)와 같은 사건 창 강우 proc('event_rain.parquet')의
rain_e1_2025를 넣은 필지 p̂(scenario.predict_rain)의 동 합. 비공개다.

출력
- 공개(reports/course/e6/): moran.json {"resid": {I, p, n, islands}}, maup.csv(e6.maup_table, ORACLE cap10 포함),
  resid_class.csv(adm_cd2, class: 예보 9개 구 공개 동 중 kE ≥ 1), lisa_resid.csv(adm_cd2, lisa: 공개 동 중 계산 대상),
  run_log.json. 잔차 원값(r, kE)·기록 수·예측 합은 공개 파일에 쓰지 않는다.
- 그림(reports/course/fig/): e6_maup.png, e6_resid.png, e6_lisa.png(배경지도 없음)
- 비공개(data/processed/course/e6/residuals.parquet): 9개 구 동의 o, e, k_g, kE, r, keep, class, lisa

인쇄: 섬 수, 잔차 Moran's I·p, 대상 동 수, 등급별 공개 동 수, MAUP 표(공개 집계). 동 단위 행은 인쇄하지 않는다.
"""
from __future__ import annotations

import json
import time

import numpy as np
import pandas as pd

from floodrisk.config import raw
from floodrisk.course import data, e6, features, indicators, scenario
from floodrisk.course.figures import LISA_COLORS, RESID_COLORS, class_choropleth, maup_png
from floodrisk.course.settings import DONG_MIN_P4, FORECAST_GU, LISA_PERM, SEED, proc, rep

N_DONG_9GU = 143                                               # 예보 9개 구 P4 동 수(c04 EXPECT_9GU forecast9_n_dong)
FIG_MAX_BYTES = 400 * 1024                                     # 데이터 계약: assets/fig/*.png 각 ≤ 400 KB
FORBIDDEN_TEXT = ("unit_id", "pnu")
RAW_COLS = {"r", "kE", "k_g", "o", "e", "rec2025", "n_p4", "expected"}
RESID_COLS, LISA_COLS = ["adm_cd2", "class"], ["adm_cd2", "lisa"]
RESID_LABELS = {"under": "과소 예측(r > 2)\n기록이 예측보다 많음", "normal": "보통",
                "over": "과대 예측(r < -2)\n기록이 예측보다 적음"}   # 맑은 고딕에 U+2212가 없어 그림에는 ASCII 빼기를 쓴다
LISA_LABELS = {"HH": "높음-높음", "HL": "높음-낮음", "LH": "낮음-높음", "LL": "낮음-낮음", "ns": "유의하지 않음"}

t0 = time.time()
asserted: dict[str, bool] = {}


def log(msg: str) -> None:
    print(f"[e6] {msg} ({time.time() - t0:.0f}s)", flush=True)


def check(name: str, ok: bool, msg: str) -> None:
    asserted[name] = bool(ok)
    print(f"{'OK  ' if ok else 'FAIL'} {msg}", flush=True)


# --- E_d: 서비스 모형 × 2025 사건 창 강우(비공개) ---
static = features.unit_static()
service = e6.service_model()
model = scenario.load_service_model()
model_file = proc("models", "g1_full.txt" if service == "G1" else "l1_full.json")
rain_col = scenario.PRESET_COLS["p2025"]                       # rain_e1_2025(E1 입력 (b)와 같은 창)
rain = pd.read_parquet(proc("event_rain.parquet"), columns=["unit_id", rain_col]).set_index("unit_id")[rain_col]
if not rain.index.is_unique:
    raise ValueError("사건 강우 표에 같은 필지가 두 번 있다")
r_i = rain.reindex(static["unit_id"].to_numpy()).to_numpy(float)
if np.isnan(r_i).any():
    raise ValueError("사건 강우가 없는 필지가 있다")
p_i = scenario.predict_rain(model, static, r_i)
expect_d = pd.Series(p_i).groupby(static["adm_cd2"].astype(str).to_numpy()).sum()
log(f"서울 P4 {len(static)}필지, 서비스 모형 {service}, 사건 강우 {rain_col}")

# --- 9개 구 동: 관측(E1 산출)·예측 합 ---
s9 = static[static["gu"].isin(FORECAST_GU)].astype({"adm_cd2": str, "sgg": str})
d = s9.groupby("adm_cd2").agg(sgg=("sgg", "first"), gu=("gu", "first"), n_p4=("unit_id", "size"), n_sgg=("sgg", "nunique"))
obs = pd.read_parquet(proc("e1_dong_2025.parquet")).astype({"adm_cd2": str}).set_index("adm_cd2")
d = d.join(obs[["n_p4", "rec2025"]].rename(columns={"n_p4": "n_e1"}), how="left")
d["e"] = expect_d.reindex(d.index).to_numpy(float)
check("dong_9gu", len(d) == N_DONG_9GU and set(d["gu"]) == set(FORECAST_GU) and (d["n_sgg"] == 1).all(),
      f"예보 9개 구 P4 동 {len(d)}개(기대 {N_DONG_9GU}), 구 {d['gu'].nunique()}개, 동마다 구 하나")
check("obs_join", bool(d["rec2025"].notna().all() and (d["n_p4"] == d["n_e1"]).all() and d["e"].notna().all()),
      "모든 동이 e1_dong_2025에 있고 P4 필지 수가 같으며 예측 합이 있다")
facts = json.loads(proc("e1_story_facts.json").read_text(encoding="utf-8"))
check("obs_total", int(d["rec2025"].sum()) == int(facts["rec2025_total"]),
      "9개 구 동 기록 합 = E1 서울 기록 합(c04 단언과 같은 관계, 값은 인쇄하지 않음)")

res = e6.residuals(d["rec2025"].to_numpy(float), d["e"].to_numpy(float), d["sgg"].to_numpy())
res.index = d.index
g_o, g_ke = d["rec2025"].groupby(d["sgg"]).sum(), res["kE"].groupby(d["sgg"]).sum()
check("recalibrated", bool(np.allclose(g_o.to_numpy(float), g_ke.reindex(g_o.index).to_numpy(float), rtol=0, atol=1e-9)),
      "구마다 Σ kE = Σ 기록(재보정)")
d = d.join(res)
d["class"] = e6.resid_class(d["r"].to_numpy())
public = d["n_p4"] >= DONG_MIN_P4

# --- 잔차 LISA(9개 구 keep 동, 비공개 동 포함, 섬 제외) ---
dongs = indicators.seoul_dongs()                                # EPSG:5179, 426개
lisa_t, moran = e6.lisa_resid(d.reset_index()[["adm_cd2", "r", "keep"]], dongs)
d["lisa"] = lisa_t.set_index("adm_cd2")["lisa"].reindex(d.index)
check("lisa_n", moran["n"] + moran["islands"] == int(d["keep"].sum()) and moran["n"] == len(lisa_t),
      f"LISA 대상 {moran['n']} + 섬 {moran['islands']} = keep 동 {int(d['keep'].sum())}")
log(f"LISA·Moran 순열 {LISA_PERM}회(seed {SEED})")

# --- MAUP(새 계산 없음) ---
maup = e6.maup_table(model=service)
check("maup_rows", len(maup) == 8 and maup[["cap10", "oracle_cap10"]].notna().all().all(),
      f"MAUP {len(maup)}행(2 사건 × 2 입력 × 2 단위), ORACLE cap10 빈 칸 {int(maup['oracle_cap10'].isna().sum())}개")

# --- 공개 산출물 ---
out = rep("e6")
rc = d.loc[public & d["keep"], ["class"]].reset_index()[RESID_COLS].sort_values("adm_cd2")
li = d.loc[public & d["lisa"].notna(), ["lisa"]].reset_index()[LISA_COLS].sort_values("adm_cd2")
paths = {"moran.json": out / "moran.json", "maup.csv": out / "maup.csv",
         "resid_class.csv": out / "resid_class.csv", "lisa_resid.csv": out / "lisa_resid.csv"}
paths["moran.json"].write_text(json.dumps({"resid": {"I": round(moran["I"], 6), "p": round(moran["p"], 6),
                                                     "n": moran["n"], "islands": moran["islands"]}},
                                          ensure_ascii=False, indent=2), encoding="utf-8")
maup.to_csv(paths["maup.csv"], index=False, encoding="utf-8", float_format="%.6f")
rc.to_csv(paths["resid_class.csv"], index=False, encoding="utf-8")
li.to_csv(paths["lisa_resid.csv"], index=False, encoding="utf-8")
priv = proc("e6", "residuals.parquet")
d.reset_index()[["adm_cd2", "sgg", "n_p4", "rec2025", "e", "k_g", "kE", "r", "keep", "class", "lisa"]].rename(
    columns={"rec2025": "o"}).to_parquet(priv, index=False)

# --- 그림 ---
sgg9 = set(d["sgg"])
g9 = dongs[dongs["sgg"].isin(sgg9)].copy()
context = dongs[["sgg", "geometry"]].dissolve(by="sgg")
g9["cls"] = g9["adm_cd2"].map(rc.set_index("adm_cd2")["class"])
g9["lisa"] = g9["adm_cd2"].map(li.set_index("adm_cd2")["lisa"])
na = f"표시 안 함\n(P4 {DONG_MIN_P4}필지 미만·\n보정 예측 1건 미만·없음)"
moran_txt = f"전역 Moran's I {moran['I']:.3f}(순열 {LISA_PERM}회 p {moran['p']:.3f}, 대상 동 {moran['n']}개, 이웃 없는 동 {moran['islands']}개 제외)"
figs = [
    maup_png(maup, rep("fig", "e6_maup.png")),
    class_choropleth(
        g9, "cls", rep("fig", "e6_resid.png"), "2025 잔차 등급: 예보 9개 구 행정동", colors=RESID_COLORS, labels=RESID_LABELS,
        subtitle=(f"2025.8.13 사건 창 강우를 넣은 {service}의 동별 예측 합을 구마다 2025 기록 합에 맞춘 뒤 표준화한 잔차의 등급(원값 비공개).\n"
                  f"{moran_txt}. 기록과의 연관이며 인과가 아님. 회색 가는 선: 9개 구 밖."),
        na_label=na, context=context),
    class_choropleth(
        g9, "lisa", rep("fig", "e6_lisa.png"), "2025 잔차 LISA 군집: 예보 9개 구 행정동", colors=LISA_COLORS, labels=LISA_LABELS,
        subtitle=(f"행 표준화 queen 인접, 순열 {LISA_PERM}회, 유의 수준 0.05.\n"
                  f"{moran_txt}. 회색 가는 선: 9개 구 밖."),
        na_label=f"표시 안 함\n(P4 {DONG_MIN_P4}필지 미만·\n보정 예측 1건 미만·\n이웃 없음·없음)", context=context),
]
log("공개 산출물·그림 작성")

# --- 다시 읽어 확인 ---
names = {p.name for p in out.iterdir() if p.is_file()} - {"run_log.json"}
check("public_files", names == set(paths), f"reports/course/e6 파일 {sorted(names)}")
back_rc = pd.read_csv(paths["resid_class.csv"], dtype={"adm_cd2": str})
back_li = pd.read_csv(paths["lisa_resid.csv"], dtype={"adm_cd2": str})
check("public_cols", list(back_rc.columns) == RESID_COLS and list(back_li.columns) == LISA_COLS
      and not (RAW_COLS & set(pd.read_csv(paths["maup.csv"]).columns)),
      "resid_class.csv = adm_cd2, class / lisa_resid.csv = adm_cd2, lisa / maup.csv에 원값 열 없음")
pub_keep = set(d.index[public & d["keep"]])
check("public_rows", set(back_rc["adm_cd2"]) == pub_keep and set(back_li["adm_cd2"]) <= pub_keep,
      f"resid_class {len(back_rc)}행 = 공개 동 중 kE ≥ 1, lisa_resid {len(back_li)}행 ⊆ 그 동")
check("moran_keys", set(json.loads(paths["moran.json"].read_text(encoding="utf-8"))) == {"resid"}
      and set(json.loads(paths["moran.json"].read_text(encoding="utf-8"))["resid"]) == {"I", "p", "n", "islands"},
      "moran.json = {resid: {I, p, n, islands}}")
texts = [p.read_text(encoding="utf-8").lower() for p in paths.values()]
check("no_identifiers", not any(t in s for s in texts for t in FORBIDDEN_TEXT), "공개 파일에 unit_id·pnu 없음")
sizes = {f.name: f.stat().st_size for f in figs}
check("fig_size", all(v <= FIG_MAX_BYTES for v in sizes.values()),
      "그림 " + ", ".join(f"{k} {v / 1024:.0f} KB" for k, v in sizes.items()) + f" (각 ≤ {FIG_MAX_BYTES // 1024} KB)")
failed = [k for k, ok in asserted.items() if not ok]

# --- 인쇄: 집계만 ---
print(f"섬(이웃 없는 동) {moran['islands']}개")
print(f"잔차 전역 Moran's I {moran['I']:.4f}, p_sim {moran['p']:.4f} (순열 {LISA_PERM}회)")
print(f"대상 동: 9개 구 {len(d)}개 중 kE ≥ 1 {int(d['keep'].sum())}개, LISA 대상 {moran['n']}개; "
      f"공개(P4 {DONG_MIN_P4}필지 이상) 잔차 등급 {len(rc)}개, LISA {len(li)}개")
print("공개 잔차 등급 동 수: " + ", ".join(f"{k} {int((rc['class'] == k).sum())}" for k in RESID_COLORS))
print("공개 LISA 등급 동 수: " + ", ".join(f"{k} {int((li['lisa'] == k).sum())}" for k in LISA_COLORS))
print("MAUP(공개 집계)")
print(maup.to_string(index=False, float_format=lambda v: f"{v:.4f}"))

data.write_run_log_with_panel(
    "e6",
    inputs=[proc("unit_static.parquet"), proc("event_rain.parquet"), model_file, rep("e2", "selection.json"),
            proc("e1_dong_2025.parquet"), proc("e1_story_facts.json"), rep("e1", "summary.csv"),
            rep("e2", "capture_2022_summary.csv"), raw("admdong", "HangJeongDong_ver20220701.geojson")],
    extra={
        "script": "scripts/course/c09_e6_spatial.py",
        "outputs": [f"reports/course/e6/{n}" for n in paths] + [f"reports/course/fig/{f.name}" for f in figs],
        "private_outputs": ["data/processed/course/e6/residuals.parquet"],
        "service_model": service,
        "rain": f"event_rain.parquet {rain_col}(E1 입력 (b)와 같은 사건 창)",
        "resid_thr": e6.RESID_THR, "ke_min": e6.KE_MIN, "lisa_perm": LISA_PERM, "lisa_alternative": e6.LISA_ALTERNATIVE,
        "alpha": e6.ALPHA, "seed": SEED,
        "moran_resid": {"I": round(moran["I"], 6), "p": round(moran["p"], 6), "n": moran["n"], "islands": moran["islands"]},
        "n_dong_9gu": int(len(d)), "n_keep": int(d["keep"].sum()), "n_public_resid": int(len(rc)),
        "n_public_lisa": int(len(li)),
        "checks": asserted,
        "seconds": int(time.time() - t0),
    },
)
assert not failed, f"단언 실패: {failed}"
print(f"wrote reports/course/e6/{{{','.join(paths)},run_log.json}}, reports/course/fig/{{{','.join(f.name for f in figs)}}}, "
      f"data/processed/course/e6/residuals.parquet ({time.time() - t0:.0f}s)")
