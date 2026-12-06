"""실행 기록: 시각, 패키지 판, 씨앗, 입력 sha256, git HEAD."""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
from datetime import datetime
from importlib import metadata
from pathlib import Path

from floodrisk.config import ROOT
from floodrisk.course.settings import SEED, rep

GIT = Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "portable" / "git" / "cmd" / "git.exe"
PACKAGES = (
    "numpy", "pandas", "pyarrow", "geopandas", "scikit-learn", "lightgbm",
    "shap", "esda", "libpysal", "matplotlib",
)


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _versions() -> dict[str, str | None]:
    out: dict[str, str | None] = {"python": sys.version.split()[0]}
    for name in PACKAGES:
        try:
            out[name] = metadata.version(name)
        except metadata.PackageNotFoundError:
            out[name] = None
    return out


def _git_head() -> str | None:
    try:
        r = subprocess.run(
            [str(GIT), "-C", str(ROOT), "rev-parse", "HEAD"],
            capture_output=True, text=True, timeout=30,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    head = r.stdout.strip()
    return head if r.returncode == 0 and head else None


def _rel(p: Path) -> str:
    """저장소 안 경로는 저장소 기준 상대 경로로 적는다(로컬 절대 경로를 기록에 남기지 않는다)."""
    p = Path(p).resolve()
    try:
        return p.relative_to(ROOT).as_posix()
    except ValueError:
        return p.as_posix()


def write_run_log(step: str, inputs: list[Path], extra: dict) -> Path:
    """rep(step, 'run_log.json')에 실행 기록을 쓰고 그 경로를 돌려준다."""
    out = rep(step, "run_log.json")
    log = {
        "step": step,
        "time": datetime.now().astimezone().isoformat(timespec="seconds"),
        "packages": _versions(),
        "seed": SEED,
        "inputs": [{"path": _rel(p), "sha256": sha256(p)} for p in inputs],
        "git_head": _git_head(),
        "extra": extra,
    }
    out.write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
    return out
