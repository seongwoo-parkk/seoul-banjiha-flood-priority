"""과제 트랙 설정 상수와 경로.

값은 config/project.toml 의 [course]·[course.g1]·[course.g2]·[course.l1] 절에서만 읽는다.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from floodrisk.config import CFG, path

_C = CFG["course"]


def _window(key: str) -> tuple[pd.Timestamp, pd.Timestamp]:
    start, end = _C[key]
    return pd.Timestamp(start), pd.Timestamp(end)


SEED: int = _C["seed"]

FORECAST_GU: tuple[str, ...] = tuple(_C["forecast_gu_2025"])
CLAIM_GU_2022: tuple[str, ...] = tuple(_C["claim_gu_2022"])
PILOT_GU: str = _C["pilot_gu"]

DONG_MIN_P4: int = _C["dong_min_p4"]
CELL_MIN_P4: int = _C["cell_min_p4"]
MASK_RANGE: tuple[int, int] = tuple(_C["mask_range"])
STRATA_MIN_POS: int = _C["strata_min_pos"]
VAL22_MIN_POS: int = _C["val22_min_pos"]
SIGN_MIN_RECORDS: int = _C["sign_min_records"]
BUDGETS: tuple[float, ...] = tuple(_C["budgets"])

RAIN_FIXED: float = float(_C["rain_fixed_mm"])
_r_start, _r_stop, _r_step = _C["rain_grid_mm"]  # [시작, 끝(포함), 간격] mm
RAIN_GRID: np.ndarray = np.arange(_r_start, _r_stop + 1, _r_step, dtype=float)
SPLINE_KNOTS: tuple[float, ...] = tuple(_C["spline_knots"])
SLOPE_CLIP_Q: float = _C["slope_clip_q"]

N_PERM: int = _C["n_perm"]
LISA_PERM: int = _C["lisa_perm"]
SHAP_NEG_N: int = _C["shap_neg_n"]

WIN_E1_2025: tuple[pd.Timestamp, pd.Timestamp] = _window("window_e1_2025")
WIN_PRE_2022: tuple[pd.Timestamp, pd.Timestamp] = _window("window_preset_2022")
PRESETS: dict[str, tuple[pd.Timestamp, pd.Timestamp]] = {
    "p2022": WIN_PRE_2022,
    "p2025": WIN_E1_2025,
}

SELECT_SE_MULT: float = _C["select_se_mult"]
SELECT_MIN_WINS: int = _C["select_min_wins"]

G1_GRID: dict = dict(_C["g1"])
G2_PARAMS: dict = dict(_C["g2"])
L1_PARAMS: dict = dict(_C["l1"])


def proc(*parts: str) -> Path:
    """data/processed/course/... (비공개, git 제외)."""
    return path("course_proc", *parts)


def rep(*parts: str) -> Path:
    """reports/course/... (공개 가능한 집계)."""
    return path("course_rep", *parts)
