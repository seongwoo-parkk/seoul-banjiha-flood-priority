"""c01: 단위 정적 특성 표 unit_static을 만들고 집계로 점검한다.

출력
- data/processed/course/unit_static.parquet, unit_static_meta.json(비공개, 필지 단위)
- reports/course/data/unit_static_summary.json(집계만), reports/course/data/run_log.json

기대값 근거: docs/superpowers/work/review2/d_feats_out.txt 2–4행(흔적 도형 수, 흔적 안 필지,
거리 분위), 계획 D8(slope 절단 14.71), 데이터 계약(P4 5곳 이상 칸 12,178개 — cell_id 기준,
30필지 이상 동 384개).
"""
from __future__ import annotations

import json

import geopandas as gpd

from floodrisk.course import data, features
from floodrisk.course.settings import CELL_MIN_P4, DONG_MIN_P4, proc, rep

YEARS = (2010, 2011)
QS = (0.25, 0.5, 0.75, 0.95)

us = features.unit_static(rebuild=True)
shps = features.extract_traces(YEARS)
meta = json.loads(proc("unit_static_meta.json").read_text(encoding="utf-8"))

# 기대값 12,178은 cell_id만으로 묶은 수다(구 경계를 걸친 칸을 한 번 센다). D17 단위 (sgg, cell_id)로는
# 경계 칸을 구마다 따로 세므로 수가 다르다. 그 수는 점검하지 않고 함께 기록한다.
n_cell = us.groupby("cell_id").size()
n_cell_d17 = us.groupby(["sgg", "cell_id"]).size()
n_dong = us.groupby("adm_cd2").size()
dq = us["d1011_m"].quantile(list(QS))

values = {
    "n_units": int(len(us)),
    "trace_features_2010": int(len(gpd.read_file(shps[0], columns=[]))),
    "trace_features_2011": int(len(gpd.read_file(shps[1], columns=[]))),
    "in1011_n": int(us["in1011"].sum()),
    "in1011_share": round(float(us["in1011"].mean()), 4),
    "d1011_q25_m": round(float(dq[0.25]), 1),
    "d1011_q50_m": round(float(dq[0.5]), 1),
    "d1011_q75_m": round(float(dq[0.75]), 1),
    "d1011_q95_m": round(float(dq[0.95]), 1),
    "slope_clip": round(float(meta["slope_clip"]), 4),
    "cells_p4_ge_min_by_cell_id": int((n_cell >= CELL_MIN_P4).sum()),
    "dong_p4_ge_min": int((n_dong >= DONG_MIN_P4).sum()),
    "dong_total": int(len(n_dong)),
}
recorded = {"cells_p4_ge_min_by_sgg_cell": int((n_cell_d17 >= CELL_MIN_P4).sum())}  # D17 단위, 점검 대상 아님
# (기대값, 허용 오차)
expected = {
    "n_units": (207142, 0),
    "trace_features_2010": (10565, 0),
    "trace_features_2011": (9627, 0),
    "in1011_n": (9675, 0),
    "in1011_share": (0.0467, 0),
    "d1011_q25_m": (27, 1),
    "d1011_q50_m": (64, 1),
    "d1011_q75_m": (150, 1),
    "d1011_q95_m": (1019, 1),
    "slope_clip": (14.71, 0.01),
    "cells_p4_ge_min_by_cell_id": (12178, 0),
    "dong_p4_ge_min": (384, 0),
    "dong_total": (403, 0),
}
checks = {
    k: {"value": values[k], "expected": e, "tol": t, "ok": bool(abs(values[k] - e) <= t)}
    for k, (e, t) in expected.items()
}
summary = {
    "slope_clip_q": meta["slope_clip_q"],
    "cell_min_p4": CELL_MIN_P4,
    "dong_min_p4": DONG_MIN_P4,
    "checks": checks,
    "recorded": recorded,
}
out = rep("data", "unit_static_summary.json")
out.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

for k, c in checks.items():
    print(f"{'OK  ' if c['ok'] else 'FAIL'} {k}: {c['value']} (기대 {c['expected']} ± {c['tol']})")
for k, v in recorded.items():
    print(f"INFO {k}: {v}")
failed = [k for k, c in checks.items() if not c["ok"]]
assert not failed, f"집계 점검 실패: {failed}"

# runlog.write_run_log를 data를 거쳐 부른다(패널 원자료 4개가 입력 앞에 붙는다. 경로는 스크립트에 오지 않는다)
data.write_run_log_with_panel(
    "data",
    inputs=[features.trace_zip(yr) for yr in YEARS],
    extra={"script": "scripts/course/c01_unit_static.py", "summary": "reports/course/data/unit_static_summary.json",
           "values": values, "recorded": recorded},
)
print("wrote reports/course/data/unit_static_summary.json, reports/course/data/run_log.json")
