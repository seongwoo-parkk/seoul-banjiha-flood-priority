"""c02: E2 구 겹 교차검증(2020–24), 서비스 모형 선택, 2022 겹밖 검증·참고 표·전체 재적합.

usage
  py scripts\\course\\c02_e2_models.py                       본 실행: 격자·L1·G2·지수, 선택
  py scripts\\course\\c02_e2_models.py --ref-ealt            검토 수치 재현(REF_FEATURES G1(300, 15, 100)과 지수)
  py scripts\\course\\c02_e2_models.py --check-determinism   선택 설정으로 겹 0 재학습, max|Δp| == 0 확인
  py scripts\\course\\c02_e2_models.py --report              본 보고: 2022 포착 표, 겹 묶음·사건 빼기 표, 전체 재적합
  py scripts\\course\\c02_e2_models.py --ref-ealt --report   포착 표 재현 점검(e2_oof_ref_ealt.parquet, 단위 하한 없이)

출력
- 공개 가능(reports/course/e2/): gu_folds.json, strata.csv(양성 30건 이상 층만), strata_auc_60.csv,
  g1_grid.csv, selection.json, run_log.json(본 실행·본 보고)
- 공개 가능(--report): reports/course/e2/{capture_2022_summary.csv(regime 평균·승수만), fold_pooled.csv,
  event_out.csv, model_meta.json, summary.json}, reports/course/env_freeze.txt
- 비공개(data/processed/course/): e2_oof.parquet(본 실행), e2_oof_ref_ealt.parquet(--ref-ealt),
  models/g1_{nl}_{mcs}_fold{k}.txt, models/g1_full.txt·l1_full.json·e2/capture_2022.csv(--report)
  - 구별 포착 표 capture_2022.csv는 비공개다(판정 R37). 포착값이 k/N(구 기록 수 N)이라 정확한 기록 수를 되살린다

기대값 근거: docs/superpowers/work/review2/b_models_out.txt 1행(겹별 양성), e_alt_out.txt 4·12–14행
(층 14개, 층 안 AUC 평균 60mm), 포착 재현은 e_alt_out.txt 17·25·38·51·56·64·77·90행, c_units_out.txt 4·6행.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
from importlib import metadata

import numpy as np
import pandas as pd

from floodrisk.course import data, e2, features
from floodrisk.course.cv import fold_index, make_gu_folds
from floodrisk.course.models import AdditiveGBM, AdditiveLogit, score_L0
from floodrisk.course.settings import G1_GRID, MASK_RANGE, RAIN_FIXED, STRATA_MIN_POS, VAL22_MIN_POS, proc, rep

FOLD_POS = [2642, 2451, 1538, 1798, 665]                       # b_models_out.txt 1행
N_STRATA = 14                                                  # e_alt_out.txt 3행
INDEX_AUC = {"L0": 0.619, "H1011d": 0.636, "I1": 0.655}        # e_alt_out.txt 12–14행
INDEX_TOL = 0.0005
REF_G1_AUC, REF_G1_TOL = 0.701, 0.005                          # e_alt_out.txt 4행(단언하지 않는다)
N_GU_2022 = 13                                                 # 2022 양성 50건 이상 겹밖 구(e_alt_out.txt 16행)
# 2022 겹밖 13개 구 평균, 60mm. 검토 수치는 동점 병합·단위 하한 없이 계산했다
CAP_REF = {                                                    # (unit, model, 지표): 기대값
    ("dong", "L0", "aucc"): 0.553, ("dong", "L0", "cap10"): 0.151, ("dong", "L0", "cap20"): 0.279,  # e_alt_out 25·38·51행
    ("cell", "L0", "aucc"): 0.610, ("cell", "L0", "cap10"): 0.199, ("cell", "L0", "cap20"): 0.346,  # e_alt_out 64·77·90행
    ("dong", "ORACLE", "cap10"): 0.259, ("cell", "ORACLE", "cap10"): 0.623,                         # c_units_out 4·6행
}
CAP_TOL = 0.001
CAP_REF_G1 = {("dong", "G1", "aucc"): 0.568, ("cell", "G1", "aucc"): 0.647}   # e_alt_out 17·56행(단언하지 않는다)
CAP_REF_G1_TOL = 0.01

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
mode = ap.add_mutually_exclusive_group()
mode.add_argument("--ref-ealt", action="store_true", help="검토 수치 재현(e_alt.py 설정)")
mode.add_argument("--check-determinism", action="store_true", help="선택 설정으로 겹 0 재학습 후 max|Δp| 확인")
ap.add_argument("--report", action="store_true",
                help="2022 포착 표·참고 표·전체 재적합(--ref-ealt와 함께 쓰면 포착 표 재현 점검만)")
args = ap.parse_args()
if args.report and args.check_determinism:
    ap.error("--report는 --check-determinism과 함께 쓰지 않는다")

t0 = time.time()
train = data.train_frame(features.unit_static())
assert train["strat"].notna().all(), "strat이 비어 있는 학습 행이 있다"
folds = make_gu_folds(train)
fold = fold_index(train, folds)
y = train["y"].to_numpy()


def check_index_means(scores: dict[str, np.ndarray]) -> dict[str, float]:
    """지수의 층 안 AUC 평균을 인쇄하고 검토 수치와 대조해 단언한다(지수는 모형과 무관하게 결정적이다)."""
    out = {}
    for k, e in INDEX_AUC.items():
        v = float(e2.strata_table(train, scores[k])["auc"].mean())
        ok = abs(v - e) <= INDEX_TOL
        print(f"{'OK  ' if ok else 'FAIL'} 층 안 AUC 평균(60mm) {k}: {v:.5f} (기대 {e} ± {INDEX_TOL})")
        assert ok, f"지수 {k} 값이 검토 수치와 다르다: 자료 결합이나 지표 코드를 점검한다"
        out[k] = v
    return out


def read_oof(name: str, cols: list[str]) -> pd.DataFrame:
    """비공개 겹밖 점수 표 proc(name)을 읽고 행 순서(unit_id, wave)와 겹 번호가 학습 행과 같은지 단언한다."""
    oof = pd.read_parquet(proc(name), columns=["unit_id", "wave", "fold", *cols])
    assert (oof["unit_id"].to_numpy() == train["unit_id"].to_numpy()).all(), f"{name} 행 순서가 학습 행과 다르다"
    assert (oof["wave"].to_numpy() == train["wave"].to_numpy()).all(), f"{name} 행 순서가 학습 행과 다르다"
    assert (oof["fold"].to_numpy() == fold).all(), f"{name} 겹 번호가 현재 겹 배정과 다르다"
    return oof


# 로컬 절대 경로 흔적: file: URL, 드라이브 문자 경로(https:// 제외), UNC, POSIX 절대 경로
_LOCAL_PATH = re.compile(r"file:|(?<![A-Za-z])[A-Za-z]:[\\/]|\\\\|(^|\s)/", re.M)


def env_freeze() -> str:
    """현재 파이썬의 pip freeze. 로컬 절대 경로(`이름 @ file:///…`, `-e 경로`)는 <local>로 바꾼다."""
    r = subprocess.run([sys.executable, "-m", "pip", "freeze"], capture_output=True, text=True, encoding="utf-8",
                       check=True)
    lines = []
    for line in r.stdout.splitlines():
        if " @ " in line and _LOCAL_PATH.search(line.split(" @ ", 1)[1]):
            name = line.split(" @ ", 1)[0].strip()
            try:
                line = f"{name} @ <local>  # {metadata.version(name)}"
            except metadata.PackageNotFoundError:
                line = f"{name} @ <local>"
        elif line.startswith("-e ") and _LOCAL_PATH.search(line[3:]):
            line = "-e <local>"
        lines.append(line)
    text = "\n".join(lines) + "\n"
    assert not _LOCAL_PATH.search(text), "env_freeze에 로컬 경로가 남았다"
    return text


if args.check_determinism:
    sel = json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))
    cfg = {k: sel["g1_best"][k] for k in ("num_leaves", "min_child_samples", "n_estimators")}
    key = e2.g1_key(cfg)
    oof = pd.read_parquet(proc("e2_oof.parquet"), columns=["unit_id", "wave", key, "L1_60"])
    assert (oof["unit_id"].to_numpy() == train["unit_id"].to_numpy()).all(), "e2_oof 행 순서가 학습 행과 다르다"
    assert (oof["wave"].to_numpy() == train["wave"].to_numpy()).all(), "e2_oof 행 순서가 학습 행과 다르다"
    te = fold == 0
    held = train[te].assign(rain60=RAIN_FIXED)
    m = e2.fit_g1(train[~te], cfg["num_leaves"], cfg["min_child_samples"], max(G1_GRID["n_estimators"]))
    p = m.predict_proba1(held, num_iteration=cfg["n_estimators"])
    saved = AdditiveGBM.load(e2.g1_model_path(cfg["num_leaves"], cfg["min_child_samples"], 0))
    d_oof = float(np.abs(p - oof[key].to_numpy()[te]).max())
    d_file = float(np.abs(p - saved.predict_proba1(held, num_iteration=cfg["n_estimators"])).max())
    print(f"G1 {key} 겹 0 재학습: 겹 행 {int(te.sum())}, max|Δp| 대 e2_oof = {d_oof}, 대 저장 겹 모델 = {d_file}")
    assert d_oof == 0.0 and d_file == 0.0, "G1 겹 0 재학습 결과가 저장값과 다르다"
    if sel["service_model"] == "L1":
        d_l1 = float(np.abs(e2.fit_l1(train[~te]).predict_proba1(held) - oof["L1_60"].to_numpy()[te]).max())
        print(f"L1 겹 0 재학습: max|Δp| 대 e2_oof = {d_l1}")
        assert d_l1 == 0.0, "L1 겹 0 재학습 결과가 저장값과 다르다"
    print(f"결정성 확인 끝 ({time.time() - t0:.0f}s)")
    raise SystemExit(0)

# 겹 배정과 층 구성(모든 실행 공통)
rep("e2", "gu_folds.json").write_text(json.dumps(folds, ensure_ascii=False, indent=2), encoding="utf-8")
fold_pos = [int(y[fold == k].sum()) for k in range(len(FOLD_POS))]
print(f"{'OK  ' if fold_pos == FOLD_POS else 'FAIL'} 겹별 양성 {fold_pos} (기대 {FOLD_POS}), "
      f"겹별 구 수 {[sum(v == k for v in folds.values()) for k in range(len(FOLD_POS))]}")
assert fold_pos == FOLD_POS, "겹별 양성이 검토 배정과 다르다"
strata = e2.strata_table(train, score_L0(train))[["stratum", "n", "pos"]]
print(f"{'OK  ' if len(strata) == N_STRATA else 'FAIL'} 양성 {STRATA_MIN_POS}건 이상 층 {len(strata)}개 (기대 {N_STRATA})")
assert len(strata) == N_STRATA, "층 수가 검토 수치와 다르다"

if args.report and args.ref_ealt:
    # 포착 표 재현 점검: REF_FEATURES G1(300, 15, 100) 겹밖 점수. 그 G1 열은 본 격자 G1과 섞지 않는다
    ref = {m: e2.g1_key(e2.REF_G1, m) for m in e2.RAIN_MODES}
    oof = read_oof("e2_oof_ref_ealt.parquet", ["L0", "I1", "H1011d", *ref.values()])
    scores = {k: oof[k].to_numpy() for k in ("L0", "I1", "H1011d")}
    scores.update({f"G1_{m}": oof[k].to_numpy() for m, k in ref.items()})
    cap = e2.capture_2022(train, scores, min_n={"dong": 1, "cell": 1})
    n_gu = int(cap["gu"].nunique())
    print(f"{'OK  ' if n_gu == N_GU_2022 else 'FAIL'} 2022 양성 {VAL22_MIN_POS}건 이상 겹밖 구 {n_gu}개 (기대 {N_GU_2022})")
    mean = cap[cap["rain_mode"] == "60"].groupby(["unit", "model"])[list(e2.CAP_METRICS)].mean()
    print("2022 겹밖 구 평균(60mm, 단위 하한 없음, 동점 병합 곡선 D4. 검토 수치는 병합 없이 계산)")
    fails = []
    for (unit, model, met), e in CAP_REF.items():
        v = float(mean.loc[(unit, model), met])
        ok = abs(v - e) <= CAP_TOL
        fails += [] if ok else [(unit, model, met)]
        print(f"{'OK  ' if ok else 'FAIL'} {unit} {model} {met}: {v:.5f} (기대 {e} ± {CAP_TOL})")
    for (unit, model, met), e in CAP_REF_G1.items():
        v = float(mean.loc[(unit, model), met])
        flag = "OK  " if abs(v - e) <= CAP_REF_G1_TOL else "WARN"
        print(f"{flag} {unit} G1(300, 15, 100) REF_FEATURES {met}: {v:.5f} (참고 {e} ± {CAP_REF_G1_TOL}, 단언하지 않음)")
    assert n_gu == N_GU_2022, "2022 겹밖 구 수가 검토 수치와 다르다"
    assert not fails, f"포착 재현 실패: {fails}"
    print(f"포착 재현 점검 끝 ({time.time() - t0:.0f}s)")
    raise SystemExit(0)

if args.report:
    sel = json.loads(rep("e2", "selection.json").read_text(encoding="utf-8"))
    g1_cfg = {k: int(sel["g1_best"][k]) for k in e2.G1_KEYS}
    g1 = {m: e2.g1_key(g1_cfg, m) for m in e2.RAIN_MODES}
    oof = read_oof("e2_oof.parquet", ["L0", "I1", "H1011d", "L1_60", "L1_act", *g1.values(), "G2_60", "G2_act"])
    scores = {k: oof[k].to_numpy() for k in ("L0", "I1", "H1011d", "L1_60", "L1_act")}
    scores.update({f"G1_{m}": oof[k].to_numpy() for m, k in g1.items()})   # G1 = selection.json g1_best
    scores.update({k: oof[k].to_numpy() for k in ("G2_60", "G2_act")})
    del oof

    cap = e2.capture_2022(train, scores)
    n_gu = int(cap["gu"].nunique())
    print(f"{'OK  ' if n_gu == N_GU_2022 else 'FAIL'} 2022 양성 {VAL22_MIN_POS}건 이상 겹밖 구 {n_gu}개 (기대 {N_GU_2022})")
    assert n_gu == N_GU_2022, "2022 겹밖 구 수가 검토 수치와 다르다"
    cap.to_csv(proc("e2", "capture_2022.csv"), index=False, encoding="utf-8", float_format="%.6f")   # 비공개(R37)
    cs = e2.capture_summary(cap)
    cs.to_csv(rep("e2", "capture_2022_summary.csv"), index=False, encoding="utf-8", float_format="%.6f")
    # 공개 폴더 점검(R37): 구별 포착 파일이 없고, 포착 지표가 든 공개 표에는 gu 열이 없으며 요약은 regime 행만이다
    assert not rep("e2", "capture_2022.csv").exists(), "구별 포착 표가 공개 폴더에 있다"
    for f in sorted(rep("e2").glob("*.csv")):
        cols = set(pd.read_csv(f, nrows=0, encoding="utf-8").columns)
        assert not (cols & set(e2.CAP_METRICS) and "gu" in cols), f"공개 {f.name}에 구별 포착값이 있다"
    pub = pd.read_csv(rep("e2", "capture_2022_summary.csv"), encoding="utf-8")
    assert "gu" not in pub.columns and set(pub["regime"]) <= set(e2.REGIMES), "capture_2022_summary.csv가 regime 요약이 아니다"
    print(f"OK   공개 포착 표는 regime 요약({sorted(set(pub['regime']))})만, 구별 표는 비공개 "
          f"data/processed/course/e2/capture_2022.csv")
    print(f"[e2] 2022 포착 표 ({time.time() - t0:.0f}s)")

    fp = e2.fold_pooled(train, scores, folds)
    fp.to_csv(rep("e2", "fold_pooled.csv"), index=False, encoding="utf-8", float_format="%.6f")
    eo = e2.event_out(train, g1_cfg)
    lo, hi = MASK_RANGE
    assert not eo["pos"].between(lo, hi).any(), "뺀 사건의 서울 기록 수가 가림 구간이라 event_out을 공개하지 않는다"
    eo.to_csv(rep("e2", "event_out.csv"), index=False, encoding="utf-8", float_format="%.6f")

    e2.refit_full(train, g1_cfg)
    g1_full = AdditiveGBM.load(proc("models", "g1_full.txt"))
    l1_full = AdditiveLogit.from_json(json.loads(proc("models", "l1_full.json").read_text(encoding="utf-8")))
    for name, p in (("g1_full", g1_full.predict_proba1(train)), ("l1_full", l1_full.predict_proba1(train))):
        assert np.isfinite(p).all() and ((p > 0) & (p < 1)).all(), f"{name} 다시 읽은 모형의 예측이 (0, 1) 밖이다"
    print(f"[e2] 전체 재적합·저장·다시 읽기 확인 ({time.time() - t0:.0f}s)")

    summ = e2.summary()
    assert summ["service_model"] == sel["service_model"], "summary.json의 service_model이 selection.json과 다르다"
    rep("env_freeze.txt").write_text(env_freeze(), encoding="utf-8")

    # 인쇄: 집계만(구별 기록 수·식별자 없음)
    show = cs[cs["regime"] == "all"]
    for (unit, rm), t in show.groupby(["unit", "rain_mode"], sort=False):
        print(f"capture 2022 all {unit} {rm}mm" if rm == "60" else f"capture 2022 all {unit} 실제 강우")
        for _, r in t.iterrows():
            print(f"  {r['model']:<7} aucc {r['aucc']:.3f} cap10 {r['cap10']:.3f} cap20 {r['cap20']:.3f} | "
                  f"wins vs L0 {r['aucc_wins_L0']}/{r['cap10_wins_L0']}/{r['cap20_wins_L0']}, "
                  f"vs I1 {r['aucc_wins_I1']}/{r['cap10_wins_I1']}/{r['cap20_wins_I1']} (of {r['n_gu']})")
    for model, s in summ["fold_pooled"].items():
        print(f"fold pooled {model:<7} AUC {s['auc_mean']:.4f} ± {s['auc_se']:.4f}, "
              f"PR-AUC {s['prauc_mean']:.4f} ± {s['prauc_se']:.4f}")
    print(eo.to_string(index=False, float_format=lambda v: f"{v:.4f}"))
    print(f"refit: train rows {summ['n_train_rows']}, positives {summ['n_pos']}, waves {summ['train_waves']}, "
          f"G1 {g1_cfg}, service_model {summ['service_model']}")

    prev_log = rep("e2", "run_log.json")
    prev = json.loads(prev_log.read_text(encoding="utf-8")) if prev_log.exists() else None
    if prev is None:
        cv_run = None
    elif prev["extra"].get("mode") == "report":
        cv_run = prev["extra"].get("cv_run")          # 앞선 본 보고 기록이면 그 안의 교차검증 기록을 잇는다
    else:
        cv_run = {k: prev[k] for k in ("time", "git_head", "extra")}
    outputs = [f"reports/course/e2/{n}" for n in ("capture_2022_summary.csv", "fold_pooled.csv",
                                                  "event_out.csv", "model_meta.json", "summary.json")]
    data.write_run_log_with_panel(
        "e2",
        inputs=[proc("unit_static.parquet"), proc("e2_oof.parquet")],
        extra={
            "script": "scripts/course/c02_e2_models.py --report",
            "mode": "report",
            "outputs": [*outputs, "reports/course/env_freeze.txt"],
            "service_model": sel["service_model"],
            "g1_best": g1_cfg,
            "n_gu_2022": n_gu,
            "capture_min_n": dict(e2.CAPTURE_MIN_N),
            "seconds": int(time.time() - t0),
            "cv_run": cv_run,                         # 교차검증 본 실행의 실행 기록(시각, git HEAD, extra)
        },
    )
    print(f"wrote {', '.join(outputs)}, reports/course/env_freeze.txt, reports/course/e2/run_log.json, "
          f"data/processed/course/{{e2/capture_2022.csv,models/g1_full.txt,models/l1_full.json}} "
          f"({time.time() - t0:.0f}s)")
    raise SystemExit(0)

if args.ref_ealt:
    scores = e2.run_cv(train, folds, ref_ealt=True)
    check_index_means(scores)
    key = e2.g1_key(e2.REF_G1)
    v = float(e2.strata_table(train, scores[key])["auc"].mean())
    flag = "OK  " if abs(v - REF_G1_AUC) <= REF_G1_TOL else "WARN"
    print(f"{flag} 층 안 AUC 평균(60mm) G1(300, 15, 100) REF_FEATURES: {v:.5f} (참고 {REF_G1_AUC} ± {REF_G1_TOL}, 단언하지 않음)")
    oof = pd.DataFrame({"unit_id": train["unit_id"].to_numpy(), "wave": train["wave"].to_numpy(), "fold": fold, **scores})
    oof.to_parquet(proc("e2_oof_ref_ealt.parquet"), index=False)
    print(f"wrote data/processed/course/e2_oof_ref_ealt.parquet ({time.time() - t0:.0f}s)")
    raise SystemExit(0)

# 본 실행
scores = e2.run_cv(train, folds)
index_means = check_index_means(scores)
sel = e2.select(train, scores)
g1_cfg = {k: sel["g1_best"][k] for k in ("num_leaves", "min_child_samples", "n_estimators")}

gw = [s.rsplit("_", 1) for s in strata["stratum"].astype(object)]
strata.insert(1, "gu", [g for g, _ in gw])
strata.insert(2, "wave", [int(w) for _, w in gw])
strata.to_csv(rep("e2", "strata.csv"), index=False, encoding="utf-8")
e2.strata_auc_60(train, scores, g1_cfg).to_csv(rep("e2", "strata_auc_60.csv"), index=False, encoding="utf-8",
                                               float_format="%.6f")
e2.g1_grid(train, scores).to_csv(rep("e2", "g1_grid.csv"), index=False, encoding="utf-8", float_format="%.6f")
rep("e2", "selection.json").write_text(json.dumps(sel, ensure_ascii=False, indent=2), encoding="utf-8")
oof = pd.DataFrame({"unit_id": train["unit_id"].to_numpy(), "wave": train["wave"].to_numpy(), "fold": fold, **scores})
oof.to_parquet(proc("e2_oof.parquet"), index=False)

g, c = sel["g1_best"], sel["comparison"]
print(f"g1_best: leaves {g['num_leaves']}, mcs {g['min_child_samples']}, trees {g['n_estimators']}, "
      f"mean AUC {g['mean_auc']:.4f} (최고 {g['best_mean_auc']:.4f}, 허용 {g['tol']} 안 {g['n_within_tol']}개)")
print("mean AUC(60mm): " + ", ".join(f"{k} {v:.4f}" for k, v in sel["mean_auc_60"].items()))
print(f"G1 대 L1: diff {c['diff_mean']:.4f}, paired SE {c['paired_se']:.4f}, wins {c['wins']}/{c['n']}, "
      f"losses {c['losses']} → service_model {sel['service_model']}")
print(f"wins vs L0: {sel['wins_vs_L0']}")
print(f"wins vs I1: {sel['wins_vs_I1']}")

data.write_run_log_with_panel(
    "e2",
    inputs=[proc("unit_static.parquet")],
    extra={
        "script": "scripts/course/c02_e2_models.py",
        "outputs": [f"reports/course/e2/{n}" for n in
                    ("gu_folds.json", "strata.csv", "strata_auc_60.csv", "g1_grid.csv", "selection.json")],
        # 겹별·전체 기록 수는 공개 파일에 적지 않는다(구·사건 기록 수의 가린 값을 차분으로 되살릴 수 있다)
        "n_train_rows": int(len(train)),
        "fold_pos_matches_review": fold_pos == FOLD_POS,
        "n_strata": int(len(strata)),
        "index_mean_auc_60": index_means,
        "g1_best": g1_cfg,
        "service_model": sel["service_model"],
        "seconds": int(time.time() - t0),
    },
)
print(f"wrote reports/course/e2/{{gu_folds.json,strata.csv,strata_auc_60.csv,g1_grid.csv,selection.json,run_log.json}}, "
      f"data/processed/course/e2_oof.parquet ({time.time() - t0:.0f}s)")
