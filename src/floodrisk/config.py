"""프로젝트 설정과 경로 헬퍼.

모든 스크립트는 경로를 하드코딩하지 않고 여기서 가져온다.
"""
from __future__ import annotations

import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

with open(ROOT / "config" / "project.toml", "rb") as f:
    CFG = tomllib.load(f)

CRS: str = CFG["project"]["crs"]
CELL_M: int = CFG["grid"]["cell_m"]
EVENTS: dict = CFG["events"]


def path(key: str, *parts: str, mkdir: bool = True) -> Path:
    """config [paths] 의 키 아래 경로를 돌려준다. 디렉터리는 필요하면 만든다."""
    base = ROOT / CFG["paths"][key]
    p = base.joinpath(*parts)
    if mkdir:
        (p if not p.suffix else p.parent).mkdir(parents=True, exist_ok=True)
    return p


def raw(source: str, *parts: str) -> Path:
    """data/raw/<source>/... 경로."""
    return path("raw", source, *parts)
