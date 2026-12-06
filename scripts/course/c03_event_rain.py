"""c03: 실황 프리셋 두 창의 필지별 사건 강우(rain60)를 다시 계산한다.

창(데이터 계약 프리셋 id)
- p2025 = WIN_E1_2025(2025-08-13 00:00 – 08-14 12:00) → 열 rain_e1_2025
- p2022 = WIN_PRE_2022(2022-08-08 00:00 – 08-09 12:00, 결정(메인 세션)) → 열 rain_pre_2022
계산은 rain.event_rain60(03_build_analysis.py 56–80행 복사, D2)이다. 창 끝은 배타다.
강우계 집합(판정 R38): 불량 강우계 판정(결측 비율 0.2, 뾰족값 3회)은 같은 사건의 패널 rain60 창
(data.wave_window → rain.panel_rain_window, 03:57)에서 하고, 그 집합으로 프리셋 창의 최대 60분 합을 낸다.
뾰족값 제거는 프리셋 창 자료에도 한다.

출력
- 비공개: data/processed/course/event_rain.parquet — unit_id, rain_e1_2025, rain_pre_2022
- 공개 가능(집계만): reports/course/rain/event_rain.json — 프리셋별 정보 dict, 예보 9개 구의 동 평균 rain60
  범위(P4 30필지 이상 동). 비교용으로 패널 rain60(2025 넓은 창)의 같은 범위를 함께 적는다.
- reports/course/rain/run_log.json

기대값 근거: 계획 Task 8 Step 5(사용 강우계 48개 중 40개 이상), 설계안 v4 44행(패널 창 기준 동 평균 범위
서대문 40–86, 강서 40–80, 노원 38–83, 마포 31–77mm).
"""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from floodrisk.course import data, features
from floodrisk.course.rain import event_rain60, gauge_source, panel_rain_window, rain_sources
from floodrisk.course.settings import DONG_MIN_P4, FORECAST_GU, PRESETS, proc, rep

COLUMNS = {"p2025": "rain_e1_2025", "p2022": "rain_pre_2022"}
WAVE = {"p2025": 2025, "p2022": 2022}                          # 프리셋과 같은 사건의 패널 wave(판정 R38)
MIN_GAUGES_USED = 40                                           # 계획 Task 8 Step 5
V4_RANGE = {"서대문구": (40, 86), "강서구": (40, 80), "노원구": (38, 83), "마포구": (31, 77)}   # 설계안 v4 44행
GAUGE_RULE_NOTE = ("판정 R38: 불량 강우계 판정(결측 비율 > 0.2, 뾰족값 3회 이상)은 같은 사건의 패널 rain60 창(gauge_window)에서 하고,"
                   " 남은 강우계로 프리셋 창의 최대 60분 합을 IDW한다. 뾰족값 제거는 프리셋 창 자료에도 한다")

us = features.unit_static()
px, py = us["x5179"].to_numpy(), us["y5179"].to_numpy()
gauge_windows = {pid: panel_rain_window(*data.wave_window(WAVE[pid])) for pid in COLUMNS}   # 03:57 규칙

out = pd.DataFrame({"unit_id": us["unit_id"].to_numpy()})
info = {}
for pid, col in COLUMNS.items():
    t0, t1 = PRESETS[pid]
    assert gauge_windows[pid][0] <= t0 and t1 <= gauge_windows[pid][1], f"{pid}: 판정 창이 프리셋 창을 덮지 않는다"
    out[col], info[pid] = event_rain60(t0, t1, px, py, gauge_window=gauge_windows[pid])
out.to_parquet(proc("event_rain.parquet"), index=False)

# 예보 9개 구의 동 평균 rain60 범위. 공개 규칙대로 P4 30필지 이상 동만 쓴다
panel = data.load_panel_rain([2025]).set_index("unit_id")["rain60"]
r = us[["adm_cd2", "gu"]].assign(
    **{pid: out[col].to_numpy() for pid, col in COLUMNS.items()},
    panel_2025=panel.reindex(us["unit_id"]).to_numpy(),
)
n_dong = r.groupby("adm_cd2").size()
dm = r[r["adm_cd2"].map(n_dong) >= DONG_MIN_P4].groupby(["gu", "adm_cd2"])[[*COLUMNS, "panel_2025"]].mean()
ranges = {}
for gu in FORECAST_GU:
    g = dm.loc[gu]
    ranges[gu] = {"n_dong": int(len(g))} | {
        k: [round(float(g[k].min()), 1), round(float(g[k].max()), 1)] for k in ("p2025", "p2022", "panel_2025")
    }

checks = {pid: {"gauges_used": info[pid]["gauges_used"], "gauges_data": info[pid]["gauges_data"],
                "ok": info[pid]["gauges_used"] >= MIN_GAUGES_USED} for pid in COLUMNS}
summary = {
    "gauge_rule_note": GAUGE_RULE_NOTE,
    "presets": {pid: info[pid] for pid in COLUMNS},
    "columns": COLUMNS,
    "dong_min_p4": DONG_MIN_P4,
    "forecast_gu_dong_mean_rain60_range_mm": ranges,
    "panel_2025_note": f"panel_2025 = 패널 rain60, 2025 넓은 창 {info['p2025']['gauge_window']}(끝 배타, 03:57 규칙)",
    "v4_range_mm_panel_window": {gu: list(v) for gu, v in V4_RANGE.items()},
    "checks": {"min_gauges_used": MIN_GAUGES_USED, "presets": checks},
}
rep("rain", "event_rain.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

for pid in COLUMNS:
    c = checks[pid]
    i = info[pid]
    print(f"{'OK  ' if c['ok'] else 'FAIL'} {pid} {i['window']}: 사용 강우계 {c['gauges_used']}개"
          f"(자료 {c['gauges_data']}개, 기준 {MIN_GAUGES_USED}개 이상)")
    print(f"     판정 {i['gauge_rule']} {i['gauge_window']}: 제외 {i['gauges_dropped']}, 판정 창 뾰족값 {i['gauge_window_spikes']},"
          f" 남은 {len(i['gauges_kept'])}개 중 최대 60분 없음 {i['gauges_no_max60']}, 프리셋 창 뾰족값 {i['spikes_removed']}")
    print(f"     강우계 최대 60분 분위 {info[pid]['gauge_max60_q']}, 필지 rain60 분위 {info[pid]['unit_rain60_q']}")
print(f"예보 9개 구 동 평균 rain60 범위(mm, P4 {DONG_MIN_P4}필지 이상 동): p2025 | p2022 | 패널 2025 넓은 창 | v4")
for gu, v in ranges.items():
    v4 = "–".join(map(str, V4_RANGE[gu])) if gu in V4_RANGE else "-"
    print(f"  {gu}({v['n_dong']}개 동): {v['p2025'][0]}–{v['p2025'][1]} | {v['p2022'][0]}–{v['p2022'][1]}"
          f" | {v['panel_2025'][0]}–{v['panel_2025'][1]} | {v4}")

data.write_run_log_with_panel(
    "rain",
    inputs=[proc("unit_static.parquet"),   # 판정 창이 프리셋 창을 덮으므로 판정 창의 원자료를 적는다
            *(Path(p) for pid in COLUMNS
              for p in rain_sources(gauge_windows[pid][0].year, sorted(set(pd.date_range(*gauge_windows[pid]).month)))),
            Path(gauge_source())],
    extra={"script": "scripts/course/c03_event_rain.py", "summary": "reports/course/rain/event_rain.json",
           "presets": {pid: info[pid] for pid in COLUMNS}, "checks": checks},
)
failed = [pid for pid, c in checks.items() if not c["ok"]]
assert not failed, f"사용 강우계 {MIN_GAUGES_USED}개 미만: {failed}"
print("wrote data/processed/course/event_rain.parquet, reports/course/rain/event_rain.json, reports/course/rain/run_log.json")
