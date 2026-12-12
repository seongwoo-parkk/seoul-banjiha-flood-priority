"""c15: 기상청 단기예보 5 km 격자 목록(예보 Task 1). 서비스 100m 구역을 덮는 격자와 묶음 번호를 생성 파일 두 개로 쓴다.

usage: py scripts\\course\\c15_kma_grids.py

- 격자 변환 = 기상청 단기예보 격자(람베르트 정각원추도법) 공식. 상수: 지구 반지름 RE 6371.00877 km, 격자 간격 GRID 5.0 km,
  표준위도 SLAT1 30·SLAT2 60, 기준점 경도 OLON 126·위도 OLAT 38, 기준점 격자 XO 43·YO 136. 서울시청(37.5663, 126.9779) = (60, 127).
- 서비스 구역 = web/data/cells/*.json 칸의 중심(ll = [위도, 경도]). 칸 중심이 하나라도 든 격자를 모두 쓴다(12-07 기준 32개).
- 묶음: PARTS = 16. 격자를 (nx, ny) 오름차순으로 늘어놓고 앞에서부터 같은 수씩 나눈다(32개 → 2개씩). 예보 함수 한 번이
  묶음 하나를 맡아 바깥 호출 수를 묶는다. 격자 수가 PARTS로 나누어떨어지지 않으면 파일을 쓰지 않고 종료 코드 1
  (묶음당 호출 상한을 다시 정해야 한다).
- 출력(생성물, 손으로 고치지 않는다): functions/_lib/grids.js(GRIDS = [{ nx, ny, part }]),
  web/data/kma_grids.json({ contract, note, grids: [{ nx, ny, lat, lng }] }, lat·lng = 격자 중심 소수 5자리).
  UTF-8(BOM 없음), LF. tests/course/test_kma_grids.py가 두 파일이 이 스크립트 출력과 바이트까지 같은지 본다.
- 표준 라이브러리만 쓴다. 칸 수·격자 수만 인쇄한다.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CELLS = ROOT / "web" / "data" / "cells"
OUT_JS = ROOT / "functions" / "_lib" / "grids.js"
OUT_JSON = ROOT / "web" / "data" / "kma_grids.json"
PARTS = 16                                                     # 배포 점검(Ruling 32): 요청 하나의 처리량을 줄이려고 8 → 16
CONTRACT = "1.2"                                               # web/data 계약 판(floodrisk.course.export.CONTRACT와 같은 값)
NOTE = ("생성물: scripts/course/c15_kma_grids.py가 만든다. 손으로 고치지 않는다. "
        "기상청 단기예보 5 km 격자 중심(위도·경도 소수 5자리), 서비스 100m 구역을 덮는 격자")

RE, GRID, SLAT1, SLAT2, OLON, OLAT, XO, YO = 6371.00877, 5.0, 30.0, 60.0, 126.0, 38.0, 43, 136
_D = math.pi / 180
_RE = RE / GRID
_S1, _S2, _OLON, _OLAT = SLAT1 * _D, SLAT2 * _D, OLON * _D, OLAT * _D
_SN = math.log(math.cos(_S1) / math.cos(_S2)) / math.log(math.tan(math.pi / 4 + _S2 / 2) / math.tan(math.pi / 4 + _S1 / 2))
_SF = math.tan(math.pi / 4 + _S1 / 2) ** _SN * math.cos(_S1) / _SN
_RO = _RE * _SF / math.tan(math.pi / 4 + _OLAT / 2) ** _SN


def latlon_to_grid(lat: float, lon: float) -> tuple[int, int]:
    """위경도(도) → 기상청 격자 (nx, ny). 격자 중심에서 반 칸 안이면 그 격자(반올림)."""
    ra = _RE * _SF / math.tan(math.pi / 4 + lat * _D / 2) ** _SN
    theta = lon * _D - _OLON
    if theta > math.pi:
        theta -= 2 * math.pi
    if theta < -math.pi:
        theta += 2 * math.pi
    theta *= _SN
    return math.floor(ra * math.sin(theta) + XO + 0.5), math.floor(_RO - ra * math.cos(theta) + YO + 0.5)


def grid_to_latlon(nx: int, ny: int) -> tuple[float, float]:
    """기상청 격자 (nx, ny) → 격자 중심 위경도(도)."""
    xn, yn = nx - XO, _RO - ny + YO
    ra = math.copysign(math.hypot(xn, yn), _SN)
    alat = 2 * math.atan((_RE * _SF / ra) ** (1 / _SN)) - math.pi / 2
    if xn == 0:
        theta = 0.0
    elif yn == 0:
        theta = math.copysign(math.pi / 2, xn)
    else:
        theta = math.atan2(xn, yn)
    return alat / _D, (theta / _SN + _OLON) / _D


def service_grids(cells_dir: Path = CELLS) -> list[tuple[int, int]]:
    """칸 파일(cells/*.json)의 칸 중심이 든 격자, (nx, ny) 오름차순."""
    out = set()
    for f in sorted(Path(cells_dir).glob("*.json")):
        out.update(latlon_to_grid(lat, lng) for lat, lng in (c["ll"] for c in json.loads(f.read_text(encoding="utf-8"))["cells"]))
    return sorted(out)


def assign_parts(grids: list[tuple[int, int]], parts: int = PARTS) -> list[tuple[int, int, int]]:
    """(nx, ny) 오름차순으로 같은 수씩 묶음 번호 0…parts-1. 나누어떨어지지 않으면 ValueError."""
    grids = sorted(grids)
    if not grids or len(grids) % parts:
        raise ValueError(f"격자 {len(grids)}개는 묶음 {parts}개로 나누어떨어지지 않는다")
    per = len(grids) // parts
    return [(nx, ny, i // per) for i, (nx, ny) in enumerate(grids)]


def render_js(rows: list[tuple[int, int, int]]) -> str:
    n, per = len(rows), sum(1 for r in rows if r[2] == 0)
    head = [
        "// 생성물: scripts/course/c15_kma_grids.py가 만든다. 손으로 고치지 않는다.",
        f"// 기상청 단기예보 5 km 격자(nx, ny) {n}개 = 서비스 100m 구역 중심(web/data/cells/*.json)을 덮는 격자.",
        f"// part = 묶음 번호 0–{max(r[2] for r in rows)}: (nx, ny) 오름차순으로 {per}개씩. 예보 함수 한 번이 묶음 하나를 맡는다.",
        "export const GRIDS = Object.freeze([",
    ]
    body = [f"  {{ nx: {nx}, ny: {ny}, part: {p} }}," for nx, ny, p in rows]
    return "\n".join(head + body + ["].map(Object.freeze));", ""])


def render_json(grids: list[tuple[int, int]]) -> str:
    """한 줄에 격자 하나(바뀐 곳이 diff에 보이게). 값 = 격자 중심 소수 5자리."""
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    rows = []
    for nx, ny in sorted(grids):
        lat, lng = grid_to_latlon(nx, ny)
        rows.append(dump({"nx": nx, "ny": ny, "lat": round(lat, 5), "lng": round(lng, 5)}))
    return (f'{{"contract":{dump(CONTRACT)},"note":{dump(NOTE)},"grids":[\n' + ",\n".join(rows) + "\n]}\n")


def main() -> int:
    n_cells = sum(len(json.loads(f.read_text(encoding="utf-8"))["cells"]) for f in CELLS.glob("*.json"))
    grids = service_grids(CELLS)
    try:
        rows = assign_parts(grids)
    except ValueError as e:
        print(f"c15 실패: {e}", file=sys.stderr)
        return 1
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_bytes(render_js(rows).encode("utf-8"))
    OUT_JSON.write_bytes(render_json(grids).encode("utf-8"))
    print(f"c15: 칸 {n_cells:,}개 → 격자 {len(grids)}개, 묶음 {PARTS}개 × {len(grids) // PARTS}개")
    return 0


if __name__ == "__main__":
    sys.exit(main())
