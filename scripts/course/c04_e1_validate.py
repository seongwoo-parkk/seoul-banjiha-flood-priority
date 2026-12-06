"""c04: E1 2025 검증 — 예보 9개 구 안에서 동·100m 칸 순서를 비교한다. 2025 라벨은 e1 모듈만 읽는다(D3).

무엇을 비교하나: G1·L1·L0·I1·H1011·H2024·DENS·RAIN((b)만)·ORACLE(상한, 요약만)을 입력 (a) 구 안 균일 60mm,
(b) 다시 계산한 rain60으로, 동(30필지 이상)·칸((sgg, cell_id), 5곳 이상)에서 구별 포착 곡선으로 비교한다.
어떻게 보고하나: 구별 표·9개 구 요약·구 안 순열 검정·판정 문장(e1 모듈 설명).

출력
- 공개 가능(reports/course/e1/, 공개 집합 S1 = 계획 D7, 판정 R44): by_gu.csv(기록 20건 이상 구, ORACLE 제외),
  summary.csv(ORACLE은 pooled9·mean9만, 판정 R54(b)), parcel_2025.csv(oe 없음, 판정 R53),
  curves.json(pooled9와 기록 20건 이상 구, 5% 격자 21점, ORACLE 제외), tests.json,
  run_log.json. 공개 파일은 data/processed/course/e1/staging/에 먼저 쓰고 e1.public_problems로 검사한 뒤 옮긴다
- 공개 가능(reports/course/e4/e4_2025.csv): E4 반복 침수 표 2025 행(쟁점 1. 지리 단위가 아니라 가리지 않는다, 쟁점 2)
- 비공개(data/processed/course/): e1_dong_2025.parquet, e1_rankings.parquet, e1_story_facts.json,
  e1/{by_gu.csv, summary.csv, parcel_2025.csv, curves.json, tests.json}(공개 표의 전체판 사본)

단언(계획 Task 10 Step 4)
- 예보 9개 구 77,782필지, 143개 동, 적격 동 137개(a_desc_out.txt 98–106행 합)
- 2025 기록 9개 구 합 = 서울 합(설계안 v3 §2 "813건 전부"), 은평 비율 0.66 ± 0.01, top5_2022_rec2025 == 0
- 칸 (sgg, cell_id) P4 5곳 이상: 서울 12,191개, 은평 767개(판정 R32, D17)
- 공개 산출이 S1과 정확히 같고(e1.public_problems) 식별자가 없다
기록만: history_list_capture_2025(약 0.059), 판정 문장 12개와 gu_used, E4 2025 행(probe/repeat_out.txt 9행 대조)
"""
from __future__ import annotations

import json
import time

import numpy as np
import pandas as pd

from floodrisk.config import raw
from floodrisk.course import data, e1
from floodrisk.course.settings import CELL_MIN_P4, DONG_MIN_P4, FORECAST_GU, N_PERM, SEED, proc, rep

EXPECT_9GU = {"forecast9_n_p4": 77782, "forecast9_n_dong": 143, "forecast9_n_dong_eligible": 137}   # a_desc_out 98–106
EUN_SHARE, EUN_TOL = 0.66, 0.01                                # 설계안 v3 §2 "은평 16개 동이 기록의 66%"
REC_TOTAL_V3 = 813                                             # 설계안 v3 §2(기록만)
HIST_CAPTURE_V3, HIST_TOL = 0.059, 0.01                        # 설계안 v3 §2 "5.9%"(기록만)
CELLS_SEOUL, CELLS_EUN = 12191, 767                            # 판정 R32: (sgg, cell_id) 기준
E4_EXPECT_60 = {"y22=1": (36, 131), "y22=0": (701, 22997)}     # probe/repeat_out.txt 9행(기록만)
FORBIDDEN_TEXT = ("unit_id", "pnu")

t0 = time.time()


def log(msg: str) -> None:
    print(f"[e1] {msg} ({time.time() - t0:.0f}s)", flush=True)


asserted: dict[str, bool] = {}


def check(name: str, ok: bool, msg: str) -> None:
    asserted[name] = bool(ok)
    print(f"{'OK  ' if ok else 'FAIL'} {msg}", flush=True)


frame = e1.load_frame()
service = e1.service_model()
log(f"서울 P4 {len(frame)}필지, 서비스 모형 {service}")

# --- 대상·이야기 수치 확인 ---
in9 = frame["gu"].isin(FORECAST_GU).to_numpy()
facts = e1.story_facts(frame)
n_dong_elig = int((frame[in9].groupby("adm_cd2").size() >= DONG_MIN_P4).sum())
for k, e in EXPECT_9GU.items():
    v = n_dong_elig if k == "forecast9_n_dong_eligible" else facts[k]
    check(k, v == e, f"{k} {v} (기대 {e})")
rec9 = int(frame.loc[in9, "y"].sum())
check("rec2025_forecast9_eq_seoul", rec9 == facts["rec2025_total"],
      f"2025 기록 9개 구 합 {rec9} = 서울 합 {facts['rec2025_total']} (v3 {REC_TOTAL_V3}건, 기록만)")
check("eunpyeong_share", abs(facts["eunpyeong_share_2025"] - EUN_SHARE) <= EUN_TOL,
      f"은평 비율 {facts['eunpyeong_share_2025']:.4f} (기대 {EUN_SHARE} ± {EUN_TOL})")
top5 = e1.top5_2022(frame)
check("top5_2022_rec2025_zero", facts["top5_2022_rec2025"] == 0,
      f"2022 기록 상위 5개 구 {top5}의 2025 기록 {facts['top5_2022_rec2025']} (기대 0)")
print(f"{'OK  ' if tuple(top5) == e1.TOP5_2022_EXPECTED else 'DIFF'} 상위 5개 구 목록 대조 "
      f"(a_desc_out 68–72행 {list(e1.TOP5_2022_EXPECTED)}, 기록만)")
cells = frame.groupby(["gu", "sgg", "cell_id"]).size()
cells = cells[cells >= CELL_MIN_P4]
cells_gu = cells.groupby(level="gu").size()
check("cells_seoul", len(cells) == CELLS_SEOUL, f"칸(sgg, cell_id) P4 {CELL_MIN_P4}곳 이상 서울 {len(cells)} (기대 {CELLS_SEOUL})")
check("cells_eunpyeong", int(cells_gu.get(e1.EUNPYEONG, 0)) == CELLS_EUN,
      f"은평 {int(cells_gu.get(e1.EUNPYEONG, 0))} (기대 {CELLS_EUN}), 구 최대 {int(cells_gu.max())}")
h = facts["history_list_capture_2025"]
print(f"{'OK  ' if abs(h - HIST_CAPTURE_V3) <= HIST_TOL else 'DIFF'} history_list_capture_2025 {h:.4f} "
      f"(v3 약 {HIST_CAPTURE_V3}, 기록만. 정의: 2025 기록 중 2020–24 기록이 하나라도 있는 필지 비율)")
failed = [k for k, ok in asserted.items() if not ok]
assert not failed, f"단언 실패: {failed}"

# --- 평가 ---
scores = {inp: e1.parcel_scores(frame, inp) for inp in e1.INPUTS}
parts = []
for unit in e1.UNIT_KEYS:
    for inp in e1.INPUTS:
        parts.append(e1.evaluate(frame, scores[inp], unit, inp=inp))
        log(f"구별 평가 {unit} ({inp}), 순열 {N_PERM}회")
by_gu = pd.concat(parts, ignore_index=True)
decisions = e1.decide(by_gu, e1.service_tables(frame, scores, service), service)
log("판정")
for unit, by in decisions.items():                             # by_gu.csv의 z와 tests.json의 z는 같은 순열에서 나온다
    for inp, d in by.items():
        zb = by_gu[(by_gu["unit"] == unit) & (by_gu["input"] == inp) & (by_gu["ranker"] == service)].set_index("gu")["z"]
        assert all(abs(zb[r["gu"]] - r["z"]) < 1e-12 for r in d["per_gu"]), f"구별 z 불일치({unit}, {inp})"
summary = e1.summarize(by_gu)
parcel = e1.parcel_metrics(frame, scores["b"])
curves = {}                                                    # 비공개: 기록이 있는 모든 구와 pooled9
for unit in e1.UNIT_KEYS:
    for inp in e1.INPUTS:
        curves.update(e1.capture_curves(frame, scores[inp], unit, inp=inp, gus=FORECAST_GU))
pooled9 = summary[summary["scope"] == "pooled9"].set_index(["unit", "input", "ranker"])["aucc"]
gap = max(abs(float(np.trapezoid(c, x)) - pooled9[k[1:]]) for k, (x, c) in curves.items() if k[0] == "pooled9")
assert gap < 1e-9, f"pooled9 곡선 면적이 요약 aucc와 다르다(최대 차 {gap})"

staging = proc("e1", "staging")                                # 공개 파일은 여기에 먼저 쓰고 검사한다
staging.mkdir(parents=True, exist_ok=True)
e1.export_public(by_gu, summary, parcel, curves, decisions, out=staging)
problems = e1.public_problems(staging)
check("public_s1_staged", not problems, f"임시 폴더 공개 파일 = S1(열·키·scope·순위·Y ≥ 20·ORACLE 부재·식별자) {problems}")
assert not problems, f"공개 집합 S1 검사 실패: {problems}"
pub_paths = e1.publish(staging)                                # 통과한 파일만 rep('e1')로 옮긴다
e4 = e1.e4_rows_2025(frame)
e4_path = rep("e4", "e4_2025.csv")
e4.to_csv(e4_path, index=False, encoding="utf-8", float_format="%.6f")
priv_paths = e1.export_private(frame, scores, facts, by_gu, summary, parcel, curves, decisions)
log("산출물 작성")

# --- 옮긴 뒤 다시 확인: rep('e1') = S1 + run_log.json, 식별자 부재 ---
names = {p.name for p in rep("e1").iterdir() if p.is_file()} - {"run_log.json"}
check("public_files", names == set(e1.PUBLIC_FILES), f"reports/course/e1 파일 {sorted(names)} = {sorted(e1.PUBLIC_FILES)}")
final = e1.public_problems(rep("e1"), allow_extra=("run_log.json",))
check("public_s1_final", not final, f"reports/course/e1 공개 파일 = S1 {final}")
check("private_full", all(p.exists() for p in priv_paths), "비공개 전체판 사본 data/processed/course/e1/ 작성")
texts = [p.read_text(encoding="utf-8").lower() for p in [*pub_paths, e4_path]]
check("no_identifiers", not any(t in s for s in texts for t in FORBIDDEN_TEXT), "공개 산출물에 unit_id·pnu 없음")
failed = [k for k, ok in asserted.items() if not ok]
assert not failed, f"단언 실패: {failed}"

# --- 인쇄: 집계만(필지 식별자 없음) ---
print("구별 적격 단위 기록 수 Y(단위별, 서비스 모형 행)")
for unit in e1.UNIT_KEYS:
    t = by_gu[(by_gu["unit"] == unit) & (by_gu["input"] == "a") & (by_gu["ranker"] == service)]
    print(f"  {unit}: " + ", ".join(f"{r.gu} {r.Y}({r.n_units}개)" for r in t.itertuples()))
print("pooled9 aucc / cap10 (구 안 순위, 기록 가중)")
for (unit, inp), t in summary[summary["scope"] == "pooled9"].groupby(["unit", "input"], sort=False):
    print(f"  {unit} ({inp}): " + ", ".join(f"{r.ranker} {r.aucc:.3f}/{r.cap10:.3f}" for r in t.itertuples()))
for scope in ("mean9", "eunpyeong", "excl_eunpyeong_pooled"):
    t = summary[(summary["scope"] == scope) & (summary["ranker"] == service)]
    print(f"  {service} {scope}: " + ", ".join(f"{r.unit}({r.input}) {r.aucc:.3f}" for r in t.itertuples()))
print("판정(서비스 모형, 구 안 순열)")
for unit, by in decisions.items():
    for inp, d in by.items():
        print(f"  {unit} ({inp}): Z {d['Z']:.3f}, p_perm {d['p_perm']:.4f}, G {d['G']}, 판정 구 {d['gu_used']} "
              f"({d['n_gu_used']}개, need {d['need']}), 부호 무작위 {d['signs_vs_random']}, "
              f"L0 {d['signs_vs_index']['L0']}, I1 {d['signs_vs_index']['I1']}")
        print(f"    → 무작위: {d['claims']['random']} | L0: {d['claims']['L0']} | I1: {d['claims']['I1']}"
              + (f" | 주: {d['gu_used_note']}" if d["gu_used_note"] else ""))
print("서울 필지 지표(입력 b)")
print(parcel.to_string(index=False, float_format=lambda v: f"{v:.4f}"))
print("E4 2025 행(패널 rain60, 2025 넓은 창)")
print(e4.to_string(index=False, float_format=lambda v: f"{v:.4f}"))
for g, (k, n) in E4_EXPECT_60.items():
    r = e4[(e4["thr"] == 60) & (e4["group"] == g)].iloc[0]
    print(f"{'OK  ' if (r.k, r.n) == (k, n) else 'DIFF'} E4 2025 ≥60mm {g}: {r.k}/{r.n} (repeat_out.txt {k}/{n}, 기록만)")
print("story facts(가림 전, 비공개 파일): " + json.dumps(facts, ensure_ascii=False))

outputs = [f"reports/course/e1/{p.name}" for p in pub_paths] + ["reports/course/e4/e4_2025.csv"]
private = [p.relative_to(proc()).as_posix() for p in priv_paths]
data.write_run_log_with_panel(
    "e1",
    inputs=[proc("unit_static.parquet"), proc("event_rain.parquet"), proc("models", "g1_full.txt"),
            proc("models", "l1_full.json"), rep("e2", "selection.json"),
            raw("admdong", "HangJeongDong_ver20220701.geojson")],
    extra={
        "script": "scripts/course/c04_e1_validate.py",
        "outputs": outputs,
        "public_subset": ("S1(계획 D7, 판정 R44): 구별 표·구별 z·구별 곡선은 기록 20건 이상 구, 곡선 21점, ORACLE 제외."
                          " 요약 ORACLE은 pooled9·mean9만(판정 R54(b)), 필지 지표 oe는 비공개(판정 R53)"),
        "private_outputs": [f"data/processed/course/{p}" for p in private],
        "service_model": service,
        "n_perm": N_PERM,
        "seed": SEED,
        "gu_used": {u: {i: d["gu_used"] for i, d in by.items()} for u, by in decisions.items()},
        "need": {u: {i: d["need"] for i, d in by.items()} for u, by in decisions.items()},
        "e4_rain": "패널 rain60(2025 넓은 창, Task 15 2023·2024 행과 같은 정의)",
        "checks": asserted,                           # 기록 수는 적지 않는다(참·거짓만)
        "seconds": int(time.time() - t0),
    },
)
print(f"wrote {', '.join(outputs)}, reports/course/e1/run_log.json, "
      f"data/processed/course/{{{','.join(private)}}} ({time.time() - t0:.0f}s)")
