"""c06: 웹 데이터 계약 v1.3 내보내기(web/data/의 작성자, D16. 예외 생성물 둘: rain_rate.json = c14, kma_grids.json = c15).

usage: py scripts\\course\\c06_export_web.py [--out web\\data] [--synthetic]

- c11(reports/course/web/cell_info.csv)과 c17(reports/course/web/cell_why.csv)을 먼저 실행한다. cell_info/{gu}.json은 이 두 표에서
  만든다(구역 조건 몫 why = 계약 1.3, 파일별 contract 값은 export.contract_for).
- export.write_all이 계약 파일 전부와 web/assets/fig/*.png(FIGURES에 있는 그림만)를 쓴다. 쓰기 전에 순위 일치
  (Review Focus 1), 기록 가림 범위 검사(판정 R49·R54(a)), 계약 크기 예산(export.budget_problems)을 메모리에서 보고,
  하나라도 걸리면 아무것도 쓰지 않고 멈춘다.
- 파일별 바이트를 계약 크기 예산(tests/web/contract.js BUDGETS와 같은 값)과 함께 인쇄한다.
- 사건별 가림 수("1–4"·"가림")와 R49 추가 가림 수, 30필지 미만 동 집계(reports/course/data/excluded_small_dong.json)를
  인쇄한다. 인쇄·실행 기록에는 개수·집계만 적는다.
- --synthetic: E2가 늦을 때만 쓰는 비상 경로(synthetic: true, 시험·최종 배포 관문은 거부한다).
"""
from __future__ import annotations

import argparse
import time
from pathlib import Path

from floodrisk.config import ROOT, raw
from floodrisk.course import data, export
from floodrisk.course.settings import proc, rep

t0 = time.time()
ap = argparse.ArgumentParser()
ap.add_argument("--out", default="web/data")
ap.add_argument("--synthetic", action="store_true")
args = ap.parse_args()
out = Path(args.out)
if not out.is_absolute():
    out = ROOT / out

info: dict = {}
sizes = export.write_all(out, synthetic=args.synthetic, info=info)   # 예산 초과면 쓰기 전에 ValueError

problems = export.budget_problems(sizes)
print(f"{'파일':<30}{'바이트':>12}{'예산':>12}")
GROUPED = ("cells/", "cell_info/")
for rel in sorted(sizes):
    if not rel.startswith(GROUPED):
        print(f"{rel:<30}{sizes[rel]:>12,}{(export.budget_for(rel) or 0):>12,}")
cell_sizes = [v for r, v in sizes.items() if r.startswith("cells/")]
info_sizes = [v for r, v in sizes.items() if r.startswith("cell_info/")]
first = sum(sizes[r] for r in export.FIRST_SCREEN)
for label, value, cap in (("cells 합계", sum(cell_sizes), export.CELLS_TOTAL_BUDGET),
                          ("cell_info 합계", sum(info_sizes), export.CELL_INFO_TOTAL_BUDGET),
                          ("첫 화면 합계", first, export.FIRST_SCREEN_BUDGET)):
    print(f"{label:<30}{value:>12,}{cap:>12,}")
print(f"예산 검사: {'OK' if not problems else problems}")
print(f"cells 파일 {len(cell_sizes)}개, 최대 {max(cell_sizes):,} 바이트(파일당 예산 {export.CELL_FILE_BUDGET:,}); "
      f"칸 P4 5곳 이상 {info['cells']['n_ge5']:,}개 중 표시 {info['cells']['n_shown']:,}개, 구 최대 {info['cells']['max_per_gu']}개")
ci = info["cell_info"]
print(f"cell_info 파일 {len(info_sizes)}개, 최대 {max(info_sizes):,} 바이트(파일당 예산 {export.CELL_INFO_FILE_BUDGET:,}); "
      f"칸 {ci['n_cells']:,}개 중 도로명 {ci['n_road']:,}, 법정동만 {ci['n_bjd_only']:,}, 둘 다 없음 {ci['n_none']:,}, "
      f"조건 몫 why {ci['n_why']:,}")

print("기록 가림(사건별): 동 '1–4'·'가림', 구 '1–4'·'가림', 서울 가림 여부, R49 추가 가림")
for w, s in info["records"].items():
    print(f"  {w}: 동 {s['dong_small']}·{s['dong_secondary']} (공개 동 {s['n_dong_public']}, 비공개 동 {s['n_dong_hidden']}),"
          f" 구 {s['gu_small']}·{s['gu_secondary']}, 서울 가림 {s['seoul_masked']}, 다른 파일 공개 구 {s['known_gu']}"
          f"(공개 동 합 공개 {s['public_sum_gu']}), R49 범위 검사 노출 {s['r49_exposed_before']} → 추가 가림 {s['r49_extra_masks']}")
if not args.synthetic:
    print(f"순위 일치 검사(Review Focus 1): 위반 {len(info['rank_check'])}건")
ex = info["excluded"]
print(f"30필지 미만 동: {ex['n_dong_excluded']}개({ex['n_p4_excluded']}필지, 서울 P4의 {ex['share_p4_excluded']:.4%}), "
      f"공개 동 {ex['n_dong_public']}개, 다수 동이 빠지는 동인 칸 {ex['n_cells_excluded_dong']}개")
print(f"evidence: {', '.join(info['evidence'])}; 복사하지 않은 그림(FIGURES 밖): {info['figures_unlisted']}")
print(f"e7(강우 시나리오): 비공개 칸 표 {info['e7']['table']}(inputs의 tables/*.parquet)에서 공개 칸 {info['e7']['n_cells_public']:,}개,"
      f" 구 {info['e7']['n_gu']}개 집계")

data.write_run_log_with_panel(
    "web",
    inputs=[proc("unit_static.parquet"), *sorted(proc("tables").glob("*.parquet")), proc("e1_dong_2025.parquet"),
            proc("e1_rankings.parquet"), proc("e1_story_facts.json"), *sorted(rep("e1").glob("*.csv")),
            *sorted(rep("e1").glob("*.json")), *sorted(rep("e2").glob("*.csv")), *sorted(rep("e2").glob("*.json")),
            *sorted(rep("e3").glob("*.csv")), *(p for p in (rep("e3", "interaction.json"),) if p.exists()),
            *sorted(rep("e4").glob("*.csv")), rep("e5", "dong_indicators.csv"),
            *(p for p in (rep("e5", "validity.csv"),) if p.exists()),
            *sorted(rep("e6").glob("*.csv")), *(p for p in (rep("e6", "moran.json"),) if p.exists()),
            rep("web", "cell_info.csv"), rep("web", "cell_why.csv"),
            *sorted(rep("fig", n) for n in export.FIGURES if rep("fig", n).exists()),
            raw("admdong", "HangJeongDong_ver20220701.geojson")],
    extra={
        "script": "scripts/course/c06_export_web.py",
        "out": out.relative_to(ROOT).as_posix() if out.is_relative_to(ROOT) else out.name,
        "synthetic": bool(args.synthetic),
        "sizes": {r: int(v) for r, v in sorted(sizes.items())},
        "budget_problems": problems,
        "records_masking": info["records"],
        "rank_check_violations": info.get("rank_check"),
        "cells": info["cells"],
        "cell_info": info["cell_info"],
        "excluded_small_dong": info["excluded"],
        "evidence": info["evidence"],
        # e7 입력은 비공개 proc 칸 표(cell_curve, 위 inputs의 tables/*.parquet에 이미 있다). 경로를 따로 적지 않고 집계 수만 적는다
        "e7": info["e7"],
        "figures_unlisted": info["figures_unlisted"],
        "seconds": int(time.time() - t0),
    },
)
print(f"wrote {len(sizes)} files ({time.time() - t0:.0f}s)")
