"""E2: 2020–24 구 겹 교차검증, 서비스 모형 선택(v4 E2 1–4항), 2022 겹밖 검증·참고 표·전체 재적합(5–7항).

C1 지표 = 층(gu × wave) 안 AUC 평균, 겹밖 행의 rain60을 60mm로 고정한 예측(결정(메인 세션)).
점수 키
- 지수: L0, I1(by=strat), H1011d (강우와 무관)
- L1: L1_60, L1_act
- G1 격자: G1_{nl}_{mcs}_{it}_60, G1_{nl}_{mcs}_{it}_act
- G2: G2_60, G2_act
보고 함수(capture_2022, fold_pooled)는 `_60`·`_act`로 끝나는 키를 그 강우 모드로, 나머지 키를 두 모드 공통으로 읽는다.
"""
from __future__ import annotations

import json
import time
from collections.abc import Sequence
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, roc_auc_score

from floodrisk.course import cv, data, runlog
from floodrisk.course.metrics import (
    aucc, capture_at, capture_curve, paired_compare, prefer_complex, strata_auc, unit_table,
)
from floodrisk.course.models import (
    FEATURES, REF_FEATURES, AdditiveGBM, AdditiveLogit, score_H1011d, score_I1, score_L0,
)
from floodrisk.course.settings import (
    CELL_MIN_P4, CLAIM_GU_2022, DONG_MIN_P4, G1_GRID, G2_PARAMS, L1_PARAMS, RAIN_FIXED, SEED,
    SELECT_MIN_WINS, SELECT_SE_MULT, SPLINE_KNOTS, STRATA_MIN_POS, VAL22_MIN_POS, proc, rep,
)

RAIN_MODES: dict[str, float | None] = {"60": RAIN_FIXED, "act": None}   # 키 접미사 _60·_act
REF_G1: dict[str, int] = {"num_leaves": 15, "min_child_samples": 100, "n_estimators": 300}  # e_alt gbm_add
MODELS: tuple[str, ...] = ("L0", "I1", "H1011d", "L1", "G1", "G2")    # strata_auc_60 열 순서
G1_TOL: float = 0.0005   # 임시값: G1 격자 동률 허용


def g1_key(cfg: dict, mode: str = "60") -> str:
    """G1 설정의 점수 키 G1_{nl}_{mcs}_{it}_{mode}."""
    return f"G1_{cfg['num_leaves']}_{cfg['min_child_samples']}_{cfg['n_estimators']}_{mode}"


def g1_model_path(num_leaves: int, min_child_samples: int, fold: int) -> Path:
    """겹 모델 파일 proc('models', 'g1_{nl}_{mcs}_fold{k}.txt')."""
    return proc("models", f"g1_{num_leaves}_{min_child_samples}_fold{fold}.txt")


def fit_g1(d: pd.DataFrame, num_leaves: int, min_child_samples: int, n_estimators: int,
           features: Sequence[str] = FEATURES) -> AdditiveGBM:
    """G1(단조·강우 가법 LightGBM)을 d로 학습한다."""
    m = AdditiveGBM(num_leaves, min_child_samples, n_estimators, learning_rate=G1_GRID["learning_rate"],
                    features=features)
    return m.fit(d, d["y"].to_numpy())


def fit_l1(d: pd.DataFrame) -> AdditiveLogit:
    return AdditiveLogit().fit(d, d["y"].to_numpy())


def fit_g2(d: pd.DataFrame) -> AdditiveGBM:
    m = AdditiveGBM(G2_PARAMS["num_leaves"], G2_PARAMS["min_child_samples"], G2_PARAMS["n_estimators"],
                    learning_rate=G2_PARAMS["learning_rate"], additive=False)
    return m.fit(d, d["y"].to_numpy())


def _predict_gbm(m: AdditiveGBM, X: pd.DataFrame, it: int | None) -> np.ndarray:
    return m.predict_proba1(X, num_iteration=it)


def _predict_l1(m: AdditiveLogit, X: pd.DataFrame, it: int | None) -> np.ndarray:
    return m.predict_proba1(X)


def _held_out_fold(d: pd.DataFrame, folds: dict[str, int]) -> int:
    """학습 행 d에 없는 겹 번호(= 이번 겹밖 겹)."""
    missing = set(folds.values()) - {folds[g] for g in pd.unique(d["gu"])}
    if len(missing) != 1:
        raise ValueError(f"겹밖 겹이 하나가 아니다: {sorted(missing)}")
    return missing.pop()


def _log(msg: str, t0: float) -> None:
    print(f"[e2] {msg} ({time.time() - t0:.0f}s)", flush=True)


def run_cv(train: pd.DataFrame, folds: dict[str, int], ref_ealt: bool = False) -> dict[str, np.ndarray]:
    """겹밖 점수 사전(모듈 설명의 키). ref_ealt=True면 REF_FEATURES의 G1(300, 15, 100)과 지수만 계산한다.

    G1 격자는 겹마다 최대 나무 수로 한 번 학습하고 num_iteration으로 각 나무 수를 읽는다.
    본 실행(ref_ealt=False)은 겹 모델을 g1_model_path(nl, mcs, k)에 저장한다.
    """
    if train["strat"].isna().any():
        raise ValueError("strat이 비어 있는 학습 행이 있다")
    t0 = time.time()
    scores = {"L0": score_L0(train), "I1": score_I1(train, "strat"), "H1011d": score_H1011d(train)}
    if ref_ealt:
        c = REF_G1
        r = cv.oof_predict(
            train, folds,
            lambda d: fit_g1(d, c["num_leaves"], c["min_child_samples"], c["n_estimators"], features=REF_FEATURES),
            _predict_gbm, RAIN_MODES,
        )
        scores.update({g1_key(c, mode): v for mode, v in r.items()})
        _log("G1 ref_ealt", t0)
        return scores

    r = cv.oof_predict(train, folds, fit_l1, _predict_l1, RAIN_MODES)
    scores.update({f"L1_{mode}": v for mode, v in r.items()})
    _log("L1", t0)

    its = [int(i) for i in G1_GRID["n_estimators"]]
    n_max = max(its)
    for nl in G1_GRID["num_leaves"]:
        for mcs in G1_GRID["min_child_samples"]:
            def fit(d: pd.DataFrame, nl: int = nl, mcs: int = mcs) -> AdditiveGBM:
                m = fit_g1(d, nl, mcs, n_max)
                m.save(g1_model_path(nl, mcs, _held_out_fold(d, folds)))
                return m
            r = cv.oof_predict(train, folds, fit, _predict_gbm, RAIN_MODES, iterations=its)
            for it in its:
                cfg = {"num_leaves": nl, "min_child_samples": mcs, "n_estimators": it}
                for mode in RAIN_MODES:
                    scores[g1_key(cfg, mode)] = r[f"{mode}@{it}"]
            _log(f"G1 leaves {nl} mcs {mcs}", t0)

    r = cv.oof_predict(train, folds, fit_g2, _predict_gbm, RAIN_MODES)
    scores.update({f"G2_{mode}": v for mode, v in r.items()})
    _log("G2", t0)
    return scores


def strata_table(train: pd.DataFrame, score: np.ndarray) -> pd.DataFrame:
    """strata_auc(y, score, strat, STRATA_MIN_POS): 양성 30건 이상 층의 stratum, n, pos, auc."""
    return strata_auc(train["y"].to_numpy(), score, train["strat"].to_numpy(dtype=str), STRATA_MIN_POS)


def g1_grid(train: pd.DataFrame, scores: dict[str, np.ndarray]) -> pd.DataFrame:
    """G1 격자 24개 설정의 층 안 AUC 평균(60mm): num_leaves, min_child_samples, n_estimators, mean_auc."""
    rows = []
    for nl in G1_GRID["num_leaves"]:
        for mcs in G1_GRID["min_child_samples"]:
            for it in G1_GRID["n_estimators"]:
                cfg = {"num_leaves": int(nl), "min_child_samples": int(mcs), "n_estimators": int(it)}
                rows.append({**cfg, "mean_auc": float(strata_table(train, scores[g1_key(cfg)])["auc"].mean())})
    return pd.DataFrame(rows, columns=["num_leaves", "min_child_samples", "n_estimators", "mean_auc"])


def strata_auc_60(train: pd.DataFrame, scores: dict[str, np.ndarray], g1_cfg: dict) -> pd.DataFrame:
    """층별 AUC(60mm) 표: stratum, gu, wave, 그리고 MODELS 열. G1은 g1_cfg 설정이다."""
    key = {"L0": "L0", "I1": "I1", "H1011d": "H1011d", "L1": "L1_60", "G1": g1_key(g1_cfg), "G2": "G2_60"}
    cols = {m: strata_table(train, scores[k]).set_index("stratum")["auc"] for m, k in key.items()}
    t = pd.DataFrame(cols)
    if t.isna().any().any():
        raise ValueError("모형마다 층 구성이 다르다")
    t.index = t.index.astype(object)
    gu_wave = [s.rsplit("_", 1) for s in t.index]
    t.insert(0, "wave", [int(w) for _, w in gu_wave])
    t.insert(0, "gu", [g for g, _ in gu_wave])
    return t.rename_axis("stratum").reset_index()


def select(train: pd.DataFrame, scores: dict[str, np.ndarray]) -> dict:
    """selection.json 내용. G1 격자에서 g1_best를 고르고 G1 대 L1 짝 비교 규칙으로 service_model을 정한다."""
    best = cv.select_g1(g1_grid(train, scores), tol=G1_TOL)
    g1_cfg = {k: best[k] for k in ("num_leaves", "min_child_samples", "n_estimators")}
    t = strata_auc_60(train, scores, g1_cfg)
    cmp = paired_compare(t["G1"].to_numpy(), t["L1"].to_numpy())
    use_g1 = prefer_complex(cmp, SELECT_SE_MULT, SELECT_MIN_WINS)
    wins = {ref: {m: int((t[m] > t[ref]).sum()) for m in MODELS if m != ref} for ref in ("L0", "I1")}
    return {
        "metric": "층(gu × wave) 안 AUC 평균, 겹밖 예측의 rain60 = 60mm 고정",
        "strata_min_pos": STRATA_MIN_POS,
        "n_strata": int(len(t)),
        "g1_best": best,
        "mean_auc_60": {m: float(t[m].mean()) for m in MODELS},
        "comparison": {"a": "G1", "b": "L1", **cmp},
        "rule": {"se_mult": SELECT_SE_MULT, "min_wins": SELECT_MIN_WINS, "prefer_complex": use_g1},
        "service_model": "G1" if use_g1 else "L1",
        "wins_vs_L0": wins["L0"],
        "wins_vs_I1": wins["I1"],
    }


# --- 2022 겹밖 검증·참고 표·전체 재적합(v4 E2 5–7항) ---

G1_KEYS: tuple[str, ...] = ("num_leaves", "min_child_samples", "n_estimators")
WAVE_2022: int = 2022
UNITS: dict[str, str | list[str]] = {"dong": "adm_cd2", "cell": ["gu", "cell_id"]}  # 칸 (gu, cell_id) ≡ D17 (sgg, cell_id)
CAPTURE_MIN_N: dict[str, int] = {"dong": DONG_MIN_P4, "cell": CELL_MIN_P4}          # 30필지, 5곳
CAP_METRICS: tuple[str, ...] = ("aucc", "cap10", "cap20")
_CAP_BUDGETS: dict[str, float] = {"cap10": 0.10, "cap20": 0.20}
REGIMES: tuple[str, ...] = ("all", "claim", "city")
WIN_REFS: tuple[str, ...] = ("L0", "I1")


def regime_of(gu: str) -> str:
    """2022 라벨 체계: CLAIM_GU_2022(가구 신청 기록)면 'claim', 아니면 'city'(시 조사 기록)."""
    return "claim" if gu in CLAIM_GU_2022 else "city"


def _model_modes(key: str) -> tuple[str, tuple[str, ...]]:
    """점수 키 → (모델 이름, 강우 모드). `_60`·`_act`로 끝나면 그 모드 하나, 아니면(지수) 두 모드 모두."""
    for mode in RAIN_MODES:
        if key.endswith(f"_{mode}"):
            return key[: -len(mode) - 1], (mode,)
    return key, tuple(RAIN_MODES)


def capture_2022(train: pd.DataFrame, scores: dict[str, np.ndarray],
                 min_n: dict[str, int] = CAPTURE_MIN_N) -> pd.DataFrame:
    """2022 겹밖 구별 포착 표: gu, regime, unit('dong'|'cell'), rain_mode('60'|'act'), model, aucc, cap10, cap20.

    - 대상 구: 2022 양성 VAL22_MIN_POS 이상. scores는 train 행 순서의 겹밖 점수다.
    - 단위: 동 adm_cd2, 칸 (gu, cell_id). 2022 행 수가 min_n[unit] 이상인 단위만 쓴다.
    - 모델 이름은 _model_modes로 읽는다. ORACLE(단위 기록률, 상한)은 여기서 계산해 두 모드에 넣는다.
    - 곡선은 동점 병합 capture_curve(D4), cap10·cap20은 점검 비율 10·20%의 포착 비율이다.
    - 이 표는 비공개다(판정 R37). 곡선이 k/N 계단이라 구별 값이 정확한 기록 수를 되살린다. 공개는 capture_summary뿐이다.
    """
    is22 = train["wave"].to_numpy() == WAVE_2022
    d22 = train.loc[is22, ["gu", "adm_cd2", "cell_id", "y"]].reset_index(drop=True)
    by_mode: dict[str, dict[str, np.ndarray]] = {mode: {} for mode in RAIN_MODES}
    for key, s in scores.items():
        model, modes = _model_modes(key)
        for mode in modes:
            by_mode[mode][model] = np.asarray(s, dtype=float)[is22]
    pos = d22.groupby("gu")["y"].sum()
    rows = []
    for gu in sorted(pos.index[pos >= VAL22_MIN_POS]):
        m = (d22["gu"] == gu).to_numpy()
        d = d22[m]
        for unit, key in UNITS.items():
            oracle = d.groupby(key)["y"].transform("mean").to_numpy(dtype=float)
            for mode in RAIN_MODES:
                for model, s in [*((k, v[m]) for k, v in by_mode[mode].items()), ("ORACLE", oracle)]:
                    t = unit_table(d.assign(_s=s), key, "_s", min_n[unit])
                    x, c = capture_curve(t["n"], t["y"], t["s"])
                    rows.append({"gu": gu, "regime": regime_of(gu), "unit": unit, "rain_mode": mode, "model": model,
                                 "aucc": aucc(x, c), **{k: capture_at(x, c, b) for k, b in _CAP_BUDGETS.items()}})
    return pd.DataFrame(rows, columns=["gu", "regime", "unit", "rain_mode", "model", *CAP_METRICS])


def capture_summary(cap: pd.DataFrame) -> pd.DataFrame:
    """capture_2022 표의 구 평균과 L0·I1 대비 승수(그 기준보다 값이 큰 구 수, 엄격 부등호).

    열: regime(all|claim|city), unit, rain_mode, model, n_gu, aucc, cap10, cap20, {지표}_wins_L0, {지표}_wins_I1.
    기준 모형이 표에 없으면 그 승수는 비운다.
    """
    win_cols = [f"{met}_wins_{ref}" for ref in WIN_REFS for met in CAP_METRICS]
    rows = []
    for regime in REGIMES:
        c = cap if regime == "all" else cap[cap["regime"] == regime]
        for unit in pd.unique(c["unit"]):
            for mode in pd.unique(c["rain_mode"]):
                t = c[(c["unit"] == unit) & (c["rain_mode"] == mode)]
                wide = {met: t.pivot(index="gu", columns="model", values=met) for met in CAP_METRICS}
                for model in pd.unique(t["model"]):
                    r = {"regime": regime, "unit": unit, "rain_mode": mode, "model": model,
                         "n_gu": int(len(wide["aucc"]))}
                    r.update({met: float(wide[met][model].mean()) for met in CAP_METRICS})
                    for ref in WIN_REFS:
                        for met in CAP_METRICS:
                            w = wide[met]
                            r[f"{met}_wins_{ref}"] = int((w[model] > w[ref]).sum()) if ref in w.columns else None
                    rows.append(r)
    return pd.DataFrame(rows, columns=["regime", "unit", "rain_mode", "model", "n_gu", *CAP_METRICS, *win_cols])


def fold_pooled(train: pd.DataFrame, scores: dict[str, np.ndarray], folds: dict[str, int]) -> pd.DataFrame:
    """겹 묶음 AUC·PR-AUC(참고 표): model, fold, auc, prauc.

    - 겹마다 그 겹의 겹밖 행(모든 사건)을 묶어 계산한다. 실제 강우 점수(`_act`)와 지수만 쓴다.
    - 모형마다 fold='mean'(겹 평균)과 fold='se'(겹 간 표준편차(ddof=1)/√겹 수) 행을 붙인다.
    """
    y = train["y"].to_numpy()
    fold = cv.fold_index(train, folds)
    ks = sorted(set(fold.tolist()))
    rows = []
    for key, s in scores.items():
        model, modes = _model_modes(key)
        if "act" not in modes:
            continue
        s = np.asarray(s, dtype=float)
        auc = np.array([roc_auc_score(y[fold == k], s[fold == k]) for k in ks])
        pr = np.array([average_precision_score(y[fold == k], s[fold == k]) for k in ks])
        rows += [{"model": model, "fold": k, "auc": float(a), "prauc": float(p)} for k, a, p in zip(ks, auc, pr)]
        rows.append({"model": model, "fold": "mean", "auc": float(auc.mean()), "prauc": float(pr.mean())})
        se = np.sqrt(len(ks))
        rows.append({"model": model, "fold": "se", "auc": float(auc.std(ddof=1) / se),
                     "prauc": float(pr.std(ddof=1) / se)})
    return pd.DataFrame(rows, columns=["model", "fold", "auc", "prauc"])


def event_out(train: pd.DataFrame, g1_cfg: dict) -> pd.DataFrame:
    """사건 빼기 참고 표(검정력 없음, 표만): held_wave, model, n, pos, auc, prauc, strata_auc_mean.

    - 사건(wave) 하나를 빼고 나머지 사건의 모든 행으로 학습한다. 구 겹은 쓰지 않는다.
    - n, pos: 뺀 사건의 서울 전체 행 수·기록 수
    - auc, prauc: 뺀 사건의 모든 행, 실제 강우 예측
    - strata_auc_mean: 뺀 사건의 층(gu) 안 AUC 평균(양성 STRATA_MIN_POS 이상 층, rain60 = 60mm 고정, C1 지표).
      그런 층이 없으면 NaN
    - 모형은 MODELS(L0, I1, H1011d, L1, G1(g1_cfg), G2). 지수는 학습 없이 같은 행에서 계산한다.
    """
    t0 = time.time()
    rows = []
    for w in sorted(int(v) for v in pd.unique(train["wave"])):
        te = (train["wave"] == w).to_numpy()
        fit_rows, held = train[~te], train[te]
        held60 = held.assign(rain60=RAIN_FIXED)
        fitted = {
            "L1": fit_l1(fit_rows),
            "G1": fit_g1(fit_rows, *(int(g1_cfg[k]) for k in G1_KEYS)),
            "G2": fit_g2(fit_rows),
        }
        index = {"L0": score_L0(held), "I1": score_I1(held, "strat"), "H1011d": score_H1011d(held)}
        y = held["y"].to_numpy()
        for model in MODELS:
            if model in index:
                s_act = s_60 = index[model]
            else:
                s_act, s_60 = fitted[model].predict_proba1(held), fitted[model].predict_proba1(held60)
            st = strata_table(held, s_60)
            rows.append({
                "held_wave": w, "model": model, "n": int(len(held)), "pos": int(y.sum()),
                "auc": float(roc_auc_score(y, s_act)), "prauc": float(average_precision_score(y, s_act)),
                "strata_auc_mean": float(st["auc"].mean()) if len(st) else float("nan"),
            })
        _log(f"사건 빼기 {w}", t0)
    return pd.DataFrame(rows, columns=["held_wave", "model", "n", "pos", "auc", "prauc", "strata_auc_mean"])


_G1_PARAM_KEYS = ("objective", "learning_rate", "num_leaves", "min_child_samples", "num_iterations",
                  "monotone_constraints", "interaction_constraints", "deterministic", "num_threads", "random_state")


def refit_full(train: pd.DataFrame, g1_cfg: dict) -> None:
    """train 전체(2020–24)로 G1(g1_cfg)과 L1을 다시 적합해 저장한다(v4 E2-7). 절대 확률은 보정하지 않는다.

    - 비공개: proc('models', 'g1_full.txt')(AdditiveGBM.save), proc('models', 'l1_full.json')(UTF-8 JSON)
    - 공개 가능: rep('e2', 'model_meta.json') — 특성 순서, slope_clip, 매듭, G1·L1 설정, 학습 행·양성 수,
      패키지 판, SEED, 입력 sha256, 모델 파일 sha256, git HEAD
    - 입력 sha256은 train을 만드는 파일(패널 원자료 4개, unit_static.parquet)의 값이다.
    """
    cfg = {k: int(g1_cfg[k]) for k in G1_KEYS}
    g1 = fit_g1(train, *cfg.values())
    l1 = fit_l1(train)
    g1_path, l1_path = proc("models", "g1_full.txt"), proc("models", "l1_full.json")
    g1.save(g1_path)
    l1_path.write_text(json.dumps(l1.to_json(), ensure_ascii=False, indent=2), encoding="utf-8")

    static_meta = json.loads(proc("unit_static_meta.json").read_text(encoding="utf-8"))
    meta = {
        "features": list(FEATURES),
        "slope_clip": float(static_meta["slope_clip"]),
        "slope_clip_q": float(static_meta["slope_clip_q"]),
        "spline_knots": list(SPLINE_KNOTS),
        "g1": {**cfg, "booster_params": {k: g1.booster.params[k] for k in _G1_PARAM_KEYS}},
        "l1": {"C": float(l1.C), "max_iter": int(l1.max_iter), "knots": list(l1.knots)},
        "calibrated": False,
        "train_waves": sorted(int(v) for v in pd.unique(train["wave"])),
        "n_train_rows": int(len(train)),
        "n_pos": int(train["y"].sum()),
        "packages": runlog._versions(),
        "seed": SEED,
        "inputs_sha256": {**data.panel_input_sha256(), "unit_static.parquet": runlog.sha256(proc("unit_static.parquet"))},
        "model_files_sha256": {g1_path.name: runlog.sha256(g1_path), l1_path.name: runlog.sha256(l1_path)},
        "git_head": runlog._git_head(),
    }
    rep("e2", "model_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")


def _json_ready(v):
    """NaN → None(엄격 JSON), numpy 스칼라 → 파이썬 값."""
    if isinstance(v, (float, np.floating)):
        return None if np.isnan(v) else float(v)
    if isinstance(v, np.integer):
        return int(v)
    return v


def summary() -> dict:
    """rep('e2')의 산출물로 E2 요약을 만들어 rep('e2', 'summary.json')에 쓰고 돌려준다(Task 13·25가 읽는다).

    읽는 파일: selection.json, model_meta.json, capture_2022_summary.csv, fold_pooled.csv, event_out.csv.
    """
    out_dir = rep("e2")
    sel = json.loads((out_dir / "selection.json").read_text(encoding="utf-8"))
    meta = json.loads((out_dir / "model_meta.json").read_text(encoding="utf-8"))
    cs = pd.read_csv(out_dir / "capture_2022_summary.csv", dtype={"rain_mode": str}, encoding="utf-8")
    fp = pd.read_csv(out_dir / "fold_pooled.csv", dtype={"fold": str}, encoding="utf-8")
    eo = pd.read_csv(out_dir / "event_out.csv", encoding="utf-8")

    cap_all = cs[cs["regime"] == "all"]
    cap_mean = {
        unit: {mode: {r["model"]: {met: _json_ready(r[met]) for met in CAP_METRICS}
                      for _, r in t.iterrows()}
               for mode, t in cu.groupby("rain_mode", sort=False)}
        for unit, cu in cap_all.groupby("unit", sort=False)
    }
    stat = fp[fp["fold"].isin(["mean", "se"])].pivot(index="model", columns="fold", values=["auc", "prauc"])
    fold_stat = {
        model: {f"{met}_{s}": _json_ready(stat.loc[model, (met, s)]) for met in ("auc", "prauc") for s in ("mean", "se")}
        for model in pd.unique(fp["model"])
    }
    out = {
        "service_model": sel["service_model"],
        "g1_best": {k: sel["g1_best"][k] for k in G1_KEYS},
        "features": meta["features"],
        "train_waves": meta["train_waves"],
        "n_train_rows": meta["n_train_rows"],
        "n_pos": meta["n_pos"],
        "calibrated": meta["calibrated"],
        "selection": {k: sel[k] for k in ("metric", "strata_min_pos", "n_strata", "mean_auc_60", "comparison", "rule")},
        "capture_2022": {
            "n_gu": {r: int(cs.loc[cs["regime"] == r, "n_gu"].iloc[0]) for r in REGIMES if (cs["regime"] == r).any()},
            "min_n": dict(CAPTURE_MIN_N),
            "mean_all": cap_mean,
        },
        "fold_pooled": fold_stat,
        "event_out": [{k: _json_ready(v) for k, v in r.items()} for r in eo.to_dict(orient="records")],
    }
    (out_dir / "summary.json").write_text(json.dumps(out, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    return out
