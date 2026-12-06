"""c05: E5 지표·지표 카드·서비스 표.

E2 선택 서비스 모형(rep('e2', 'selection.json'), G1은 AdditiveGBM.load로만 읽는다)으로 계산한다.

출력
- 비공개 data/processed/course/pref.json: P_ref(서울 P4 필지 전체의 균일 60mm 평균 p̂)
- 비공개 data/processed/course/tables/ (P4 필지가 있는 403개 동·모든 칸. 공개 기준 거르기는 Task 13)
  - dong_curve(adm_cd2)·cell_curve(sgg, cell_id): n, k0…k22 = idx(RAIN_GRID 23단계)
  - dong_preset·cell_preset: p2022, p2025 = preset_idx(필지 사건 강우 정확값, D6)
  - dong_rain·cell_rain·gu_rain(sgg): p2022, p2025 = 평균 rain60(mm, 소수 1자리)
  - cell_major: sgg, cell_id, adm_cd2, n(칸 다수 동, D17)
- 공개 가능 reports/course/e5/: dong_indicators.csv(공개 동 = P4 30필지 이상), indicator_cards.json(cards 7장 +
  dong_indicators.csv 열 설명), validity.csv, run_log.json
- 그림 reports/course/fig/e5_flq60.png(입지 민감도 단계 구분도, 배경지도 없음)

기준 평균(쟁점 9): flq_gu60·flq_seoul60·s_gu60의 구·서울 평균은 공개 동(P4 30필지 이상)의 필지로만 구한다.
idx(dong_curve 등)는 계약대로 P_ref(서울 P4 필지 전체)로 나눈다. 취약 상위 25%의 분위수는 403개 동 전체에서 구한다.
2022 기록률은 타당성 표의 Spearman ρ에만 쓰고 동별 값은 내지 않는다. 인쇄·공개 파일에 절대 p̂·P_ref·필지
식별자를 적지 않는다.
"""
from __future__ import annotations

import json
import time

import numpy as np
import pandas as pd

from floodrisk.config import raw
from floodrisk.course import data, features, indicators, scenario
from floodrisk.course.figures import dong_choropleth
from floodrisk.course.settings import CELL_MIN_P4, DONG_MIN_P4, PILOT_GU, RAIN_FIXED, proc, rep

TOL = 1e-9
DONG_TOTAL, DONG_PUBLIC = 403, 384                              # unit_static_summary.json dong_total·dong_p4_ge_min
CELLS_SEOUL, CELLS_MAX_GU, CELLS_EUN = 12191, 848, 767          # 판정 R32: (sgg, cell_id) 기준, P4 5곳 이상
N_GU = 25
VALIDITY_WAVE = 2022
FIG_MAX_BYTES = 400 * 1024                                      # 데이터 계약: assets/fig/*.png 각 ≤ 400 KB
PUBLIC_COLS = ["adm_cd2", "sgg", "name", "n_p4", "dens_km2", "flq_seoul60", "flq_gu60", "s_gu60",
               "p65", "pbasic", "top_p65", "top_pbasic"]
VALIDITY_COLS = ["var", "label", "rho", "n_dong"]
FORBIDDEN_TEXT = ("unit_id", "pnu", "p_hat", "pref", "p_ref")
DONG, CELL, GU = ["adm_cd2"], ["sgg", "cell_id"], ["sgg"]

t0 = time.time()
asserted: dict[str, bool] = {}


def log(msg: str) -> None:
    print(f"[e5] {msg} ({time.time() - t0:.0f}s)", flush=True)


def check(name: str, ok: bool, msg: str) -> None:
    asserted[name] = bool(ok)
    print(f"{'OK  ' if ok else 'FAIL'} {msg}", flush=True)


# --- 모형·P_ref ---
us = features.unit_static()
rain = pd.read_parquet(proc("event_rain.parquet"))
service = json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))["service_model"]
model = scenario.load_service_model()
model_file = proc("models", "g1_full.txt" if service == "G1" else "l1_full.json")
pref = scenario.p_ref(model, us)
proc("pref.json").write_text(json.dumps({
    "p_ref": pref, "service_model": service, "rain_mm": RAIN_FIXED, "n_p4": int(len(us)),
    "note": "서울 P4 필지 전체의 균일 60mm 평균 p̂(데이터 계약 P_ref). 비공개. idx = 단위 평균 p̂ / p_ref",
}, ensure_ascii=False, indent=2), encoding="utf-8")
log(f"서울 P4 {len(us)}필지, 서비스 모형 {service}, P_ref 작성(proc)")

# --- 서비스 표(비공개) ---
tables = {
    "dong_curve": scenario.curve_table(model, us, DONG, pref),
    "cell_curve": scenario.curve_table(model, us, CELL, pref),
    "dong_preset": scenario.preset_table(model, us, rain, DONG, pref),
    "cell_preset": scenario.preset_table(model, us, rain, CELL, pref),
    "dong_rain": scenario.rain_table(us, rain, DONG),
    "cell_rain": scenario.rain_table(us, rain, CELL),
    "gu_rain": scenario.rain_table(us, rain, GU),
    "cell_major": scenario.cell_major(us),
}
for name, t in tables.items():
    t.to_parquet(proc("tables", f"{name}.parquet"), index=False)
log("서비스 표 8개 작성(proc/tables)")

dc, cc, cm = tables["dong_curve"], tables["cell_curve"], tables["cell_major"]
check("dong_rows", len(dc) == DONG_TOTAL and all(len(tables[k]) == DONG_TOTAL for k in ("dong_preset", "dong_rain")),
      f"동 표 {len(dc)}행(dong_curve·dong_preset·dong_rain, 기대 {DONG_TOTAL}. 내보내기에서 {DONG_PUBLIC}행으로 거른다)")
same_cells = all(tables[k][CELL].equals(cc[CELL]) for k in ("cell_preset", "cell_rain", "cell_major"))
check("cell_rows", same_cells, f"칸 표 {len(cc)}행(cell_curve·cell_preset·cell_rain·cell_major 같은 키·순서)")
elig = cm[cm["n"] >= CELL_MIN_P4].merge(us[["sgg", "gu"]].drop_duplicates(), on="sgg", how="left", validate="many_to_one")
per_gu = elig.groupby("gu").size()
check("cells_eligible", (len(elig), int(per_gu.max()), int(per_gu.get(PILOT_GU, 0))) == (CELLS_SEOUL, CELLS_MAX_GU, CELLS_EUN),
      f"칸 P4 {CELL_MIN_P4}곳 이상 {len(elig)}개, 구 최대 {int(per_gu.max())}({per_gu.idxmax()}), {PILOT_GU} "
      f"{int(per_gu.get(PILOT_GU, 0))} (기대 {CELLS_SEOUL}·{CELLS_MAX_GU}·{CELLS_EUN}, 판정 R32)")
check("gu_rain_rows", len(tables["gu_rain"]) == N_GU, f"구 강우 표 {len(tables['gu_rain'])}행 (기대 {N_GU})")
check("cell_n_matches", np.array_equal(cm["n"].to_numpy(), cc["n"].to_numpy()), "cell_major n = cell_curve n(칸 P4 필지 수)")
K = scenario.LEVEL_COLS
mono = all((np.diff(t[K].to_numpy(), axis=1) >= 0).all() for t in (dc, cc))
check("idx_monotone", mono, f"idx가 강우 {len(K)}단계에서 단위마다 줄지 않는다(동·칸)")
vals = np.concatenate([t[K].to_numpy().ravel() for t in (dc, cc)]
                      + [tables[k][["p2022", "p2025"]].to_numpy().ravel() for k in ("dong_preset", "cell_preset")])
check("idx_positive", bool(np.isfinite(vals).all() and (vals > 0).all()), "idx·preset_idx 모두 유한 양수")
w60 = float((dc[scenario.K60] * dc["n"]).sum() / dc["n"].sum())
check("idx60_mean_one", abs(w60 - 1) <= TOL, f"동 idx({scenario.K60}=60mm)의 서울 N 가중 평균 {w60:.12f} (기대 1 ± {TOL})")

# --- 동 지표(403개 동, 공개 동 384개) ---
area = indicators.dong_area_km2()
dongs = indicators.seoul_dongs().set_index("adm_cd2")
dong_static = us.groupby("adm_cd2").agg(sgg=("sgg", "first"), n_sgg=("sgg", "nunique"), p65=("p65", "first"),
                                        pbasic=("pbasic", "first"), n_p65=("p65", "nunique"),
                                        n_pbasic=("pbasic", "nunique"), slope_c=("slope_c", "mean"))
check("dong_static_constant", bool((dong_static[["n_sgg", "n_p65", "n_pbasic"]] == 1).all().all()),
      "동 안에서 sgg·p65·pbasic이 하나다")
lab = data.load_labels([VALIDITY_WAVE])                         # 2020–24 라벨 관문(2025 거부). 동 기록률 → ρ에만 쓴다
rec = us[["unit_id", "adm_cd2"]].merge(lab[["unit_id", "y"]], on="unit_id", how="left", validate="one_to_one")
if rec["y"].isna().any():
    raise ValueError(f"{VALIDITY_WAVE} 라벨이 없는 필지가 있다")
d = dc[["adm_cd2", "n"]].assign(idx60=dc[scenario.K60].to_numpy()).set_index("adm_cd2")
d = d.join(dong_static[["sgg", "p65", "pbasic", "slope_c"]], how="left")
d["rec22"] = rec.groupby("adm_cd2")["y"].mean()
d["name"] = dongs["name"].reindex(d.index)
d["area_km2"] = area.reindex(d.index)
check("dong_boundary", bool(d[["name", "area_km2"]].notna().all().all()
                            and (dongs["sgg"].reindex(d.index) == d["sgg"]).all()),
      f"동 {len(d)}개 모두 경계 파일(ver20220701)에 있고 구 코드가 같다")
d["dens_km2"] = indicators.density(d["n"], d["area_km2"])
d = d.join(indicators.vuln_top(d))                              # 분위수: 403개 동 전체
pub = d[d["n"] >= DONG_MIN_P4].copy()                           # 기준 평균은 공개 동만(쟁점 9)
ref_seoul = float((pub["n"] * pub["idx60"]).sum() / pub["n"].sum())
pub["flq_seoul60"] = indicators.flq_seoul(pub, ref_seoul, val="idx60")
pub["flq_gu60"] = indicators.flq_within(pub, val="idx60")
pub["s_gu60"] = indicators.s_share(pub, val="idx60")
excluded = d[d["n"] < DONG_MIN_P4]

out = (pub.reset_index().rename(columns={"n": "n_p4"})
       .assign(dens_km2=lambda x: x["dens_km2"].round(1))[PUBLIC_COLS]
       .sort_values("adm_cd2").reset_index(drop=True))
out_path = rep("e5", "dong_indicators.csv")
out.to_csv(out_path, index=False, encoding="utf-8")
cards_path = rep("e5", "indicator_cards.json")
cards_path.write_text(json.dumps({"cards": indicators.CARDS, "columns": indicators.DONG_COLUMNS},
                                 ensure_ascii=False, indent=2), encoding="utf-8")
val = indicators.validity(pub)
val_path = rep("e5", "validity.csv")
val.to_csv(val_path, index=False, encoding="utf-8", float_format="%.4f")

# --- 그림 ---
gdf = indicators.seoul_dongs().merge(out[["adm_cd2", "flq_seoul60"]], on="adm_cd2", how="left")
fig_path = dong_choropleth(
    gdf, "flq_seoul60", rep("fig", "e5_flq60.png"), "입지 민감도(FLQ_서울60): 서울 평균 대비 동 상대 위험",
    subtitle=("가상 시나리오: 서울 전체 기록 창 안 최대 60분 강우 60mm 균일. 서울 평균 = P4 30필지 이상 동 필지.\n"
              "2020–24 침수 기록과의 연관이며 절대 확률이 아님. 필지 ≠ 가구."),
    na_label=f"표시 안 함\n(P4 {DONG_MIN_P4}필지 미만·없음)")
log("공개 산출물 작성(reports/course/e5, reports/course/fig)")

# --- 공개 산출물 다시 읽어 확인 ---
back = pd.read_csv(out_path, dtype={"adm_cd2": str, "sgg": str})
check("public_rows", len(back) == DONG_PUBLIC and (back["n_p4"] >= DONG_MIN_P4).all(),
      f"dong_indicators.csv 공개 동 {len(back)}행 (기대 {DONG_PUBLIC}, 모두 P4 {DONG_MIN_P4}필지 이상)")
check("public_cols", list(back.columns) == PUBLIC_COLS, "dong_indicators.csv 열 = 계획 목록")
wg = back.groupby("sgg").apply(lambda g: (g["n_p4"] * g["flq_gu60"]).sum() / g["n_p4"].sum(), include_groups=False)
check("flq_gu60_mean_one", float((wg - 1).abs().max()) <= TOL and len(wg) == N_GU,
      f"flq_gu60 구 안 N 가중 평균 {N_GU}개 구 모두 1 ± {TOL} (최대 차 {float((wg - 1).abs().max()):.2e}, 구 {len(wg)}개)")
ws = float((back["n_p4"] * back["flq_seoul60"]).sum() / back["n_p4"].sum())
check("flq_seoul60_mean_one", abs(ws - 1) <= TOL, f"flq_seoul60 공개 동 N 가중 평균 {ws:.12f} (기대 1 ± {TOL})")
sg = back.groupby("sgg")["s_gu60"].sum()
check("s_gu60_sum_one", float((sg - 1).abs().max()) <= TOL, f"s_gu60(구 안 위험 점유율 60mm) 구 합 모두 1 ± {TOL}")
cards = json.loads(cards_path.read_text(encoding="utf-8"))["cards"]
check("cards", len(cards) == 7 and [c["id"] for c in cards] == [c["id"] for c in indicators.CARDS],
      f"지표 카드 {len(cards)}장: {', '.join(c['id'] for c in cards)}")
check("share_label", next(c for c in cards if c["id"] == "s_share")["name"] == "구 안 위험 점유율",
      "s_share 카드 이름 '구 안 위험 점유율'(쟁점 4)")
check("validity_cols", list(pd.read_csv(val_path).columns) == VALIDITY_COLS, f"validity.csv 열 = {VALIDITY_COLS}")
texts = [p.read_text(encoding="utf-8").lower() for p in (out_path, cards_path, val_path)]
check("no_identifiers", not any(t in s for s in texts for t in FORBIDDEN_TEXT),
      f"공개 파일에 {', '.join(FORBIDDEN_TEXT)} 없음")
fig_bytes = fig_path.stat().st_size
check("fig_size", fig_bytes <= FIG_MAX_BYTES, f"그림 {fig_path.name} {fig_bytes / 1024:.0f} KB (≤ {FIG_MAX_BYTES // 1024} KB)")
failed = [k for k, ok in asserted.items() if not ok]

# --- 인쇄: 집계만 ---
print(f"동 표 {len(dc)}행 = 공개 {len(pub)} + 30필지 미만 {len(excluded)}개 동({int(excluded['n'].sum())}필지)")
print(f"칸 표 {len(cc)}행(모든 (sgg, cell_id) 칸), 그중 P4 {CELL_MIN_P4}곳 이상 {len(elig)}개")
print(f"기준 비: P_ref(서울 P4 필지 전체) ÷ 공개 동 서울 평균 = {1 / ref_seoul:.6f}"
      " (flq_seoul60 = idx60 × 이 비)")
print(f"취약 1순위(403개 동 Q75 이상): p65 {int(d['top_p65'].sum())}개, pbasic {int(d['top_pbasic'].sum())}개 동;"
      f" 공개 동 중 p65 {int(pub['top_p65'].sum())}개, pbasic {int(pub['top_pbasic'].sum())}개")
print("flq_seoul60 분위(공개 동): " + ", ".join(f"q{int(q * 100)} {back['flq_seoul60'].quantile(q):.3f}"
                                         for q in (0, 0.1, 0.25, 0.5, 0.75, 0.9, 1)))
print("validity.csv (flq_seoul60과의 Spearman ρ, 공개 동)")
print(val.to_string(index=False, float_format=lambda v: f"{v:.4f}"))
print("사례 동 2–3곳은 공유 페이지에서 사용자가 고른다(Task 25)")

data.write_run_log_with_panel(
    "e5",
    inputs=[proc("unit_static.parquet"), proc("event_rain.parquet"), model_file, rep("e2", "selection.json"),
            raw("admdong", "HangJeongDong_ver20220701.geojson")],
    extra={
        "script": "scripts/course/c05_indicators.py",
        "outputs": [f"reports/course/e5/{p.name}" for p in (out_path, cards_path, val_path)]
                   + [f"reports/course/fig/{fig_path.name}"],
        "private_outputs": ["data/processed/course/pref.json"]
                           + [f"data/processed/course/tables/{k}.parquet" for k in tables],
        "service_model": service,
        "reference_note": ("쟁점 9: flq_gu60·flq_seoul60·s_gu60의 구·서울 평균은 공개 동(P4 30필지 이상) 필지로 구한다."
                           " idx는 계약 P_ref(서울 P4 필지 전체)로 나눈다. 취약 분위수는 403개 동 전체"),
        "share_label": "구 안 위험 점유율(쟁점 4)",
        "validity_wave": VALIDITY_WAVE,
        "n_dong": int(len(dc)), "n_dong_public": int(len(pub)), "n_cell": int(len(cc)), "n_cell_eligible": int(len(elig)),
        "checks": asserted,
        "seconds": int(time.time() - t0),
    },
)
assert not failed, f"단언 실패: {failed}"
print(f"wrote reports/course/e5/{{dong_indicators.csv,indicator_cards.json,validity.csv,run_log.json}}, "
      f"reports/course/fig/{fig_path.name}, data/processed/course/{{pref.json,tables/*.parquet}} ({time.time() - t0:.0f}s)")
