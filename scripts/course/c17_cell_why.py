"""c17: 100m 공개 구역의 조건별 몫 why(구역 단위 섀플리 b′, 계약 1.3 cell_info).

usage: py scripts\\course\\c17_cell_why.py

- 공개 구역 = export.public_cells(static)(c11·칸 파일 cells/{gu}.json과 같은 규칙: (구, 칸) P4 5곳 이상, 다수 동이 공개 동).
- 서비스 모형 G1(scenario.load_service_model)의 필지 SHAP(LightGBM pred_contrib, 60mm 균일)으로 why.cell_why를 계산한다.
  정의·성질은 src/floodrisk/course/why.py 머리말.
- 확인: 비공개 칸 표(proc('tables', 'cell_curve.parquet'))의 반올림 전 60mm 구역 값으로 구마다 ln(idx60) − Σ몫(반올림 전)이
  상수인지 본다(범위 1e-9 초과면 종료 코드 1). 공개 값(why 정수)의 같은 확인은 tests/course/test_why.py가 공개 칸 파일로 한다.
- 출력: reports/course/web/cell_why.csv(공개 구역만, 열 gu_cd, cell_id, why_0…why_5 정수), reports/course/cell_why/run_log.json.
  c06(export.write_all)이 이 표로 cell_info/{gu}.json에 why를 싣는다. run_all.ps1에서 c11 뒤·c06 앞.
- 인쇄·실행 기록에는 구역·구 수와 집계(범위·최대)만 적는다. 필지 값·P_ref·기준값(expected_value)·L̄_g·v(∅)는 쓰지 않는다.
"""
from __future__ import annotations

import sys
import time

import numpy as np
import pandas as pd

from floodrisk.config import raw
from floodrisk.course import data, export, features, scenario, why
from floodrisk.course.scenario import K60
from floodrisk.course.settings import proc, rep

CONST_TOL = 1e-9                                               # 구 안 ln(idx60) − Σ몫 범위 상한(반올림 전)

t0 = time.time()
static = features.unit_static()
model = scenario.load_service_model()
if not isinstance(model, scenario.AdditiveGBM) or not model.additive:
    print("FAIL 서비스 모형이 가법 G1(LightGBM)이 아니다", flush=True)
    sys.exit(1)
frame = export.public_cells(static)
shares = why.cell_shares(static, model.booster, frame)         # 반올림 전 몫(ln), 이 스크립트 안에서만 쓴다
out = why.to_why(shares)
W = list(why.WHY_COLS)
print(f"공개 구역 {len(out):,}개(구 {out['gu_cd'].nunique()}개), why 범위 {int(out[W].min().min())}–{int(out[W].max().max())}"
      f"(ln × 100)", flush=True)

# --- 확인: 구 안에서 ln(반올림 전 idx60) − Σ몫(반올림 전)이 상수 ---
curve = pd.read_parquet(proc("tables", "cell_curve.parquet"))[["sgg", "cell_id", K60]].astype({"sgg": str, "cell_id": str})
chk = shares.merge(curve.rename(columns={"sgg": "gu_cd"}), on=["gu_cd", "cell_id"], how="left", validate="one_to_one")
if chk[K60].isna().any():
    print("FAIL 칸 표에 없는 공개 구역이 있다", flush=True)
    sys.exit(1)
resid = pd.Series(np.log(chk[K60].to_numpy(float)) - chk[W].sum(axis=1).to_numpy()).groupby(chk["gu_cd"].to_numpy())
spread = float((resid.max() - resid.min()).max())
gap = float(np.abs(out[W].sum(axis=1).to_numpy() / 100 - shares[W].sum(axis=1).to_numpy()).max())
print(f"{'OK  ' if spread <= CONST_TOL else 'FAIL'} 구 안 ln(idx60) − Σ몫 범위 최대 {spread:.2e}(기준 {CONST_TOL:g}), "
      f"|Σwhy/100 − Σ몫| 최대 {gap:.4f}(합 반올림 ≤ 0.005)", flush=True)
if spread > CONST_TOL or gap > 0.005 + 1e-12:
    sys.exit(1)

dst = rep("web", "cell_why.csv")
out.to_csv(dst, index=False, encoding="utf-8", lineterminator="\n")
print(f"wrote {dst.name} ({dst.stat().st_size:,} 바이트, {len(out):,}행) ({time.time() - t0:.0f}s)", flush=True)

data.write_run_log_with_panel(
    "cell_why",
    inputs=[proc("unit_static.parquet"), proc("models", "g1_full.txt"), rep("e2", "selection.json"),
            *(proc("tables", f"{n}.parquet") for n in export.TABLES), rep("e5", "dong_indicators.csv"),
            raw("admdong", "HangJeongDong_ver20220701.geojson")],
    extra={
        "script": "scripts/course/c17_cell_why.py",
        "out": "reports/course/web/cell_why.csv",
        "definition": "구역 단위 섀플리(b′): v_c(S) = ln(구역 필지 평균 expit(L̄_g + Σ_{j∈S} D_ij)), 60mm 균일 G1 pred_contrib, "
                      "구 기준 = 그 구 공개 구역 필지 평균, why = 몫 × 100 합 보존 정수",
        "order": list(why.WHY_ORDER),
        "n_cells_public": int(len(out)),
        "n_gu": int(out["gu_cd"].nunique()),
        "why_range": [int(out[W].min().min()), int(out[W].max().max())],
        "check_gu_const_spread_max": spread,
        "seconds": int(time.time() - t0),
    },
)
print("done", flush=True)
