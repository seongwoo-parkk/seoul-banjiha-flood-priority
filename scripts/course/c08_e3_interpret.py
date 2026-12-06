"""c08: E3 해석 — 서비스 모형 G1의 SHAP 주효과, 묶음별 평균 |SHAP|, 층 안 순열 중요도, 정적 조건 사이 상호작용 몫.

usage: py scripts\\course\\c08_e3_interpret.py

입력: G1 설정(reports/course/e2/selection.json), 겹 배정(gu_folds.json), 전체 재적합 모델 g1_full.txt(SHAP),
겹 모델 g1_{nl}_{mcs}_fold{k}.txt(순열 중요도, 겹밖 예측이 e2_oof.parquet와 같은지 먼저 확인), 학습 행(data.train_frame).

출력(공개 가능, reports/course/e3/)
- shap_curves.json: 특성별 분위수 40구간 곡선(x_mid, mean, q10, q90, n). ld1011의 x_mid는 m로 바꾼다
- shap_abs_mean.csv(group, mean_abs), perm_importance.csv(group, drop_mean, drop_sd)
- interaction.json: {"share": 유효숫자 4자리, "n": 3000, "apr_year_monotone": bool}
- run_log.json, 그림 reports/course/fig/e3_shap_main.png
- SHAP 기준값(expected_value)과 필지별 SHAP 값은 어느 산출물에도 쓰지 않는다. 인쇄는 집계만 한다.

기대값 근거: SHAP 표본 양성 9,094 = b_models_out.txt 1행 겹별 양성 합(c02 FOLD_POS) + 음성 SHAP_NEG_N.
상호작용 몫 검토자 값 0.344는 대조만 하고 단언하지 않는다.
"""
from __future__ import annotations

import json
import time

import numpy as np
import pandas as pd

from floodrisk.course import data, e2, e3, features
from floodrisk.course.cv import fold_index, make_gu_folds
from floodrisk.course.figures import main_effects_png
from floodrisk.course.models import FEATURES, AdditiveGBM, AdditiveLogit
from floodrisk.course.settings import RAIN_FIXED, RAIN_GRID, SHAP_NEG_N, proc, rep

N_POS = 9094                      # b_models_out.txt 1행 합(2642 + 2451 + 1538 + 1798 + 665)
NBINS, NBINS_MONO = 40, 10        # 주효과 곡선 구간 수, 사용승인 연도 단조 판정(십분위)
N_INTER = 3000                    # 상호작용 몫 표본 행 수
REVIEW_SHARE = 0.344              # 검토자 값(단언하지 않는다)

t0 = time.time()
train = data.train_frame(features.unit_static())
folds = json.loads(rep("e2", "gu_folds.json").read_text(encoding="utf-8"))
assert folds == make_gu_folds(train), "gu_folds.json이 현재 학습 행의 겹 배정과 다르다"
fold = fold_index(train, folds)
sel = json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))
cfg = {k: int(sel["g1_best"][k]) for k in e2.G1_KEYS}
it = cfg["n_estimators"]

# 겹 모델: 저장 파일이 E2 겹밖 점수(60mm 고정)를 그대로 재현하는지 확인한 뒤 순열 중요도에 쓴다
fold_paths = {k: e2.g1_model_path(cfg["num_leaves"], cfg["min_child_samples"], k) for k in sorted(set(fold.tolist()))}
models = {k: AdditiveGBM.load(p) for k, p in fold_paths.items()}
key = e2.g1_key(cfg)
oof = pd.read_parquet(proc("e2_oof.parquet"), columns=["unit_id", "wave", "fold", key])
assert (oof["unit_id"].to_numpy() == train["unit_id"].to_numpy()).all(), "e2_oof 행 순서가 학습 행과 다르다"
assert (oof["wave"].to_numpy() == train["wave"].to_numpy()).all(), "e2_oof 행 순서가 학습 행과 다르다"
assert (oof["fold"].to_numpy() == fold).all(), "e2_oof 겹 번호가 현재 겹 배정과 다르다"
d_oof = max(float(np.abs(m.predict_proba1(train[fold == k].assign(rain60=RAIN_FIXED), num_iteration=it)
                         - oof[key].to_numpy()[fold == k]).max()) for k, m in models.items())
del oof
print(f"{'OK  ' if d_oof == 0.0 else 'FAIL'} 겹 모델 {len(models)}개({key}) 겹밖 예측 대 e2_oof: max|Δp| = {d_oof}")
assert d_oof == 0.0, "저장된 겹 모델이 E2 겹밖 점수를 재현하지 않는다"

# SHAP: 전체 재적합 G1, 양성 전부 + 음성 SHAP_NEG_N
g1 = AdditiveGBM.load(proc("models", "g1_full.txt"))
assert (g1.num_leaves, g1.min_child_samples, g1.n_estimators) == (cfg["num_leaves"], cfg["min_child_samples"], it), \
    "g1_full.txt 설정이 selection.json g1_best와 다르다"
assert tuple(g1.features) == FEATURES, "g1_full.txt 특성 순서가 FEATURES와 다르다"
S = e3.shap_sample(train)
n_pos = int(S["y"].sum())
ok = n_pos == N_POS and len(S) - n_pos == SHAP_NEG_N
print(f"{'OK  ' if ok else 'FAIL'} SHAP 표본 {len(S):,}행 = 양성 {n_pos:,} + 음성 {len(S) - n_pos:,} "
      f"(기대 {N_POS:,} + {SHAP_NEG_N:,})")
assert ok, "SHAP 표본 구성이 기대와 다르다"
phi = e3.shap_values(g1, S)
d_add = float(np.abs(phi.sum(1) + g1.expected_raw() - g1.predict_raw(S)).max())   # 기준값은 메모리에서만 쓴다
print(f"{'OK  ' if d_add < 1e-6 else 'FAIL'} SHAP 가법성(합 + 기준값 = 로그 오즈): max|Δ| = {d_add:.2e}")
assert d_add < 1e-6, "SHAP 합이 모형 로그 오즈와 맞지 않는다"
print(f"[e3] SHAP ({time.time() - t0:.0f}s)")

curves = {}
for j, f in enumerate(FEATURES):
    c = e3.bin_curve(S[f].to_numpy(float), phi[:, j], nbins=NBINS)
    if f == "ld1011":
        c["x_mid"] = np.expm1(c["x_mid"])                       # log1p(m) → m
    curves[f] = {col: [round(float(v), 6) for v in c[col]] for col in ("x_mid", "mean", "q10", "q90")}
    curves[f]["n"] = [int(v) for v in c["n"]]
shap_json = {"scale": "SHAP 로그 오즈(기준값 제외)", "model": "G1 g1_full", "n_sample": int(len(S)), "nbins": NBINS,
             "x_mid": "구간 안 특성 값 평균(ld1011은 m)", "curves": curves}
if sel["service_model"] == "L1":                                # L1 강우 부분효과(60mm 대비 로그 오즈, 정적 특성은 표본 중앙값)
    l1 = AdditiveLogit.from_json(json.loads(proc("models", "l1_full.json").read_text(encoding="utf-8")))
    grid = pd.DataFrame({f: np.full(len(RAIN_GRID), float(S[f].median())) for f in FEATURES}).assign(rain60=RAIN_GRID)
    ref = float(l1.decision_function(grid.iloc[[0]].assign(rain60=RAIN_FIXED))[0])
    shap_json["l1_rain"] = {"rain60": [float(r) for r in RAIN_GRID],
                            "logit_vs_60": [round(float(v) - ref, 6) for v in l1.decision_function(grid)]}
rep("e3", "shap_curves.json").write_text(json.dumps(shap_json, ensure_ascii=False, indent=2), encoding="utf-8")

abs_mean = pd.DataFrame([{"group": g, "mean_abs": float(np.abs(phi[:, [FEATURES.index(c) for c in cols]].sum(1)).mean())}
                         for g, cols in e3.GROUPS.items()], columns=["group", "mean_abs"])
abs_mean.to_csv(rep("e3", "shap_abs_mean.csv"), index=False, encoding="utf-8", float_format="%.6f")

share = e3.interaction_share(g1, S, n=N_INTER)
apr = e3.bin_curve(S["apr_year"].to_numpy(float), phi[:, FEATURES.index("apr_year")], nbins=NBINS_MONO)
apr_mono = e3.monotone(apr["mean"].to_numpy())
inter = {"share": float(f"{share:.4g}"), "n": int(min(N_INTER, len(S))), "apr_year_monotone": apr_mono}
rep("e3", "interaction.json").write_text(json.dumps(inter, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"[e3] 상호작용 몫 ({time.time() - t0:.0f}s)")
del phi

main_effects_png(curves, rep("fig", "e3_shap_main.png"))

perm = e3.perm_importance(train, folds, cfg, models=models)
perm.to_csv(rep("e3", "perm_importance.csv"), index=False, encoding="utf-8", float_format="%.6f")
print(f"[e3] 순열 중요도 ({time.time() - t0:.0f}s)")

# 인쇄: 집계만
print("묶음별 중요도: 평균 |SHAP|(로그 오즈, SHAP 표본), 층 안 AUC 평균 감소(겹밖·실제 강우, "
      f"{e3.PERM_REPEATS}회 평균 ± 표준편차)")
for r in abs_mean.merge(perm, on="group", validate="one_to_one").itertuples(index=False):
    print(f"  {r.group:<14} mean|SHAP| {r.mean_abs:.4f}   AUC drop {r.drop_mean:.4f} ± {r.drop_sd:.4f}")
flag = "OK  " if abs(share - REVIEW_SHARE) <= 0.01 else "WARN"
print(f"interaction share = {share:.4f} ({flag} 검토자 값 {REVIEW_SHARE}와 대조, 단언하지 않음; 무작위 {inter['n']:,}행)")
print(f"apr_year monotone = {apr_mono} (SHAP 십분위 {len(apr)}구간 평균: "
      + ", ".join(f"{v:+.3f}" for v in apr["mean"]) + ")")

outputs = [f"reports/course/e3/{n}" for n in ("shap_curves.json", "shap_abs_mean.csv", "perm_importance.csv",
                                              "interaction.json")] + ["reports/course/fig/e3_shap_main.png"]
data.write_run_log_with_panel(
    "e3",
    inputs=[proc("unit_static.parquet"), rep("e2", "selection.json"), rep("e2", "gu_folds.json"), proc("e2_oof.parquet"),
            proc("models", "g1_full.txt"), *fold_paths.values()],
    extra={
        "script": "scripts/course/c08_e3_interpret.py",
        "outputs": outputs,
        "service_model": sel["service_model"],
        "g1_best": cfg,
        "n_shap": int(len(S)),
        "shap_neg_n": SHAP_NEG_N,
        "nbins": NBINS,
        "perm_repeats": e3.PERM_REPEATS,
        "fold_models_match_e2_oof": d_oof == 0.0,
        "interaction": inter,
        "interaction_review_value": REVIEW_SHARE,
        "seconds": int(time.time() - t0),
    },
)
print(f"wrote {', '.join(outputs)}, reports/course/e3/run_log.json ({time.time() - t0:.0f}s)")
