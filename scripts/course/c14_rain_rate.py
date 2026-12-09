"""c14: 강도 안내 자료(예보 Task 6). 학습 자료의 시간당 최대 강우 구간별 과거 기록 비율을 web/data/rain_rate.json으로 쓴다.

usage: py scripts\\course\\c14_rain_rate.py

- 입력: data.train_frame(features.unit_static())의 rain60·y·wave(학습 사건 2020·2022·2023·2024, 반지하 주택 × 호우 행).
  2025 라벨은 읽지 않는다(data.load_labels가 거부하고 rain_rate.bin_table도 2025 행을 거부한다).
- 집계·가림·파일 꼴은 floodrisk.course.rain_rate(구간 7개, 아래 경계 포함, 기록 수 1–4 1차 가림, 합계로 되살아나는 구간 2차 가림,
  2차 가림 구간의 비율 상한 rate_max). 2차 가림과 상한의 전제(사건별 기록 합계 = 공개 서울 합계, reports/course/e2/event_out.csv pos)를
  먼저 확인하고, 다르면 파일을 쓰지 않고 종료 코드 1.
- 출력(생성물, 손으로 고치지 않는다): web/data/rain_rate.json(UTF-8, BOM 없음, LF, 한 줄에 구간 하나),
  실행 기록 reports/course/rain_rate/run_log.json. 서울 전체 구간 집계만 쓰고 인쇄한다(필지 단위 값 없음).
- tests/course/test_rain_rate.py가 생성 파일의 모양·가림·렌더 결과와의 바이트 일치를 본다.
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

import pandas as pd

from floodrisk.course import data, features, rain_rate
from floodrisk.course.settings import proc, rep

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "web" / "data" / "rain_rate.json"
EVENT_OUT = rep("e2", "event_out.csv")           # 사건별 서울 기록 합계(공개 파일, pos)


def main() -> int:
    t0 = time.time()
    frame = data.train_frame(features.unit_static())[["rain60", "y", "wave"]]
    years = sorted(int(w) for w in frame["wave"].unique())
    if years != list(data.TRAIN_WAVES):
        print(f"c14 실패: 학습 사건이 {list(data.TRAIN_WAVES)}가 아니다: {years}", file=sys.stderr)
        return 1
    # 2차 가림·rate_max의 전제: 사건별 기록 합계 = 다른 곳에 공개된 서울 합계(e2 사건 빼기 표의 pos, export seoul_public과 같은 출처)
    ev = pd.read_csv(EVENT_OUT, usecols=["held_wave", "pos"])
    public_totals = {int(w): int(p) for w, p in ev.groupby("held_wave")["pos"].first().items()}
    try:
        doc = rain_rate.rain_rate_doc(frame, public_totals=public_totals)
    except ValueError as e:
        print(f"c14 실패: {e}", file=sys.stderr)
        return 1
    OUT.write_bytes(rain_rate.render_json(doc).encode("utf-8"))
    print(f"c14: 학습 행 {len(frame):,}개({'·'.join(map(str, years))}), 전체 기록 중 2022년 {doc['share2022_all']}")
    for b in doc["bins"]:
        print(f"  {b['lo']}–{b['hi']}: n {b['n']:,} k {b['k']} rate {b['rate']} share2022 {b['share2022']} rate_max {b['rate_max']}")
    data.write_run_log_with_panel(
        "rain_rate",
        inputs=[proc("unit_static.parquet"), EVENT_OUT],
        extra={"script": "scripts/course/c14_rain_rate.py", "outputs": ["web/data/rain_rate.json"],
               "years": years, "public_totals": {str(w): public_totals[w] for w in years},
               "bins": doc["bins"], "share2022_all": doc["share2022_all"], "seconds": int(time.time() - t0)},
    )
    print(f"wrote web/data/rain_rate.json, reports/course/rain_rate/run_log.json ({time.time() - t0:.0f}s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
