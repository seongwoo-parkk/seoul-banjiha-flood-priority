"""c13: 분석 노트북 원본(notebooks/NN_*.py, `# %%` 셀 형식)을 .ipynb로 만든다(D11).

usage: py scripts\\course\\c13_build_notebooks.py --execute | --no-exec

- --execute: nbclient.NotebookClient(nb, kernel_name='python3', timeout=1800)로 저장소 루트에서 실행해 출력을 담는다.
  셀 실행 시각은 기록하지 않고(record_timing=False), 바로 이어진 같은 스트림 출력은 하나로 합친다
  (notebook.merge_adjacent_streams). print 출력이 나뉘는 위치는 실행 시점에 따라 달라지므로, 두 처리로 다시 만들어도
  같은 파일이 나오게 한다.
- --no-exec: 출력 없이 변환만 한다. 실행이 실패할 때의 대체이며, 이때 출력은 reports/course/에 있다.
- 실행이 실패한 노트북은 .ipynb를 쓰지 않고 이름과 오류 종류만 출력한다(오류 본문에는 로컬 경로가 들어갈 수 있다).
  하나라도 실패하면 종료 코드 1.
- 노트북 원본은 모듈 함수와 reports/course 산출물만 부른다. 2025 라벨은 읽지 않는다(tests/course/test_data_guard.py가
  notebooks/*.py를 정적 검사한다).
"""
from __future__ import annotations

import argparse
import asyncio
import sys
import tempfile
from pathlib import Path

from floodrisk.config import ROOT
from floodrisk.course.notebook import merge_adjacent_streams, py_to_ipynb, write_ipynb

NB_DIR = ROOT / "notebooks"
KERNEL, TIMEOUT = "python3", 1800


def sources() -> list[Path]:
    return sorted(NB_DIR.glob("[0-9][0-9]_*.py"))


def execute(nb: dict) -> dict:
    from nbclient import NotebookClient
    NotebookClient(nb, kernel_name=KERNEL, timeout=TIMEOUT, record_timing=False,
                   resources={"metadata": {"path": str(ROOT)}}).execute()
    return merge_adjacent_streams(nb)


def main() -> None:
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--execute", action="store_true")
    g.add_argument("--no-exec", action="store_true")
    run = ap.parse_args().execute
    if sys.platform == "win32":                                   # pyzmq는 Proactor 루프의 add_reader가 없다고 경고한다
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    srcs = sources()
    if not srcs:
        sys.exit("notebooks/에 NN_*.py가 없다")
    failed = []
    for src in srcs:
        dst = src.with_suffix(".ipynb")
        with tempfile.TemporaryDirectory() as d:                  # 실행 전 변환본은 임시 폴더에 둔다(실패해도 기존 dst를 덮지 않는다)
            nb = py_to_ipynb(src, Path(d) / dst.name)
        if run:
            try:
                nb = execute(nb)
            except Exception as e:                                # noqa: BLE001 - 노트북마다 실패를 모아 보고한다
                failed.append(src.name)
                print(f"실행 실패: {src.name} ({type(e).__name__})")
                continue
        write_ipynb(nb, dst)
        n_code = sum(c["cell_type"] == "code" for c in nb["cells"])
        n_out = sum(len(c.get("outputs", [])) for c in nb["cells"] if c["cell_type"] == "code")
        print(f"{dst.name}: 셀 {len(nb['cells'])}개(코드 {n_code}개), 출력 {n_out}개{'' if run else ' (실행 안 함)'}")
    if failed:
        sys.exit(f"실행 실패 {len(failed)}개: {failed}")


if __name__ == "__main__":
    main()
