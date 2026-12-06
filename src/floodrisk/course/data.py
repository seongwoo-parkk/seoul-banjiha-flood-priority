"""패널 적재와 라벨 격리.

패널 파일에 접근하는 유일한 모듈이다. 패널 폴더·파일 이름과 경로 상수(_PANEL_DIR, _PANEL_LONG,
_PANEL_BASE, _UNIT_KEY, _UNIT_TERRAIN, _OUTCOME_VARIANTS)는 이 파일에만 적는다. 경로 객체·경로 문자열은
모듈 밖에 내지 않는다. 실행 기록에 패널 입력을 남길 때는 write_run_log_with_panel을 쓴다(정적 검사
tests/course/test_data_guard.py).

라벨 y는 `_read_labels`로만 읽는다. 호출자는 `load_labels`(2020–24)와 `e1._labels_2025`뿐이다.
다른 함수는 y 없이 읽는다(`_read_long`이 usecols의 y를 거부한다).
"""
from __future__ import annotations

import json
from collections.abc import Iterable
from pathlib import Path

import pandas as pd

from floodrisk.config import path
from floodrisk.course import runlog

TRAIN_WAVES: tuple[int, ...] = (2020, 2022, 2023, 2024)
_EVENT_WAVE = 2025  # 검증 사건. 라벨은 e1에서만 읽는다

_PANEL_DIR = path("interim", "bldg_panel_2026-11-24", mkdir=False)
_PANEL_LONG = _PANEL_DIR / "panel_long.csv.gz"
_PANEL_BASE = _PANEL_DIR / "panel_base_P4.csv.gz"  # 좌표 x·y만 읽는다. 사건별 라벨 열은 읽지 않는다
_UNIT_KEY = _PANEL_DIR / "unit_key.csv.gz"
_UNIT_TERRAIN = _PANEL_DIR / "unit_terrain.csv.gz"
# 2025 행이 있다. 라벨이므로 이 Task에서는 읽지 않는다. 읽게 되면 2025를 load_labels와 같은 관문으로 막는다
_OUTCOME_VARIANTS = path("interim", "outcome_variants_2026-11-27", "outcome_variants.csv.gz", mkdir=False)

_DTYPE = {"adm_cd2": str, "sgg": str}
_CHUNK = 250_000
_STATIC_2025_COLS = ["unit_id", "wave", "bldg_age", "grnd", "units", "p65", "pbasic"]
_UNIT_COLS = [
    "unit_id", "x5179", "y5179", "adm_cd2", "sgg", "gu", "rel_elev", "slope_cell",
    "apr_year", "grnd", "units", "p65", "pbasic",
]


def _run_log_inputs() -> list[Path]:
    """load_units()가 읽는 패널 원자료(실행 기록의 입력 sha256용, load_unit_pnu의 단위 키 포함). 이 모듈 밖에서 부르지 않는다."""
    return [_UNIT_KEY, _PANEL_BASE, _PANEL_LONG, _UNIT_TERRAIN]


def write_run_log_with_panel(step: str, inputs: Iterable[Path], extra: dict) -> Path:
    """runlog.write_run_log(step, [패널 원자료 4개, *inputs], extra)를 부르고 실행 기록 경로를 돌려준다.

    패널 경로를 스크립트에 넘기지 않고 실행 기록에 남기려고 둔다.
    """
    return runlog.write_run_log(step, [*_run_log_inputs(), *inputs], extra)


def panel_input_sha256() -> dict[str, str]:
    """패널 원자료 4개의 {파일 이름: sha256}(model_meta.json용). 폴더 경로는 내지 않는다."""
    return {p.name: runlog.sha256(p) for p in _run_log_inputs()}


def _waves(waves: Iterable[int]) -> tuple[int, ...]:
    return tuple(int(w) for w in waves)


def _read_long(usecols: list[str], waves: Iterable[int] | None = None) -> pd.DataFrame:
    """패널 긴 표를 청크로 읽는다. 라벨 y는 받지 않는다."""
    if "y" in usecols:
        raise ValueError("라벨 y는 _read_labels로만 읽는다")
    keep = None if waves is None else _waves(waves)
    dtype = {c: t for c, t in _DTYPE.items() if c in usecols}
    parts = []
    for ch in pd.read_csv(_PANEL_LONG, usecols=usecols, dtype=dtype, chunksize=_CHUNK):
        parts.append(ch if keep is None else ch[ch["wave"].isin(keep)])
    return pd.concat(parts, ignore_index=True)


def load_static_2025() -> pd.DataFrame:
    """wave 2025 행의 정적 열(2025 사건 직전 값). usecols에 y가 없다."""
    s = _read_long(_STATIC_2025_COLS, waves=[_EVENT_WAVE])
    if not s["unit_id"].is_unique:
        raise ValueError("wave 2025 행에 unit_id 중복")
    return s.reset_index(drop=True)


def load_units() -> pd.DataFrame:
    """unit_id마다 한 행인 정적 표."""
    key = pd.read_csv(_UNIT_KEY, usecols=["unit_id", "pnu"], dtype={"pnu": str})
    xy = pd.read_csv(_PANEL_BASE, usecols=["pnu", "x", "y"], dtype={"pnu": str}).rename(
        columns={"x": "x5179", "y": "y5179"}
    )
    u = key.merge(xy, on="pnu", how="left", validate="one_to_one").drop(columns="pnu")
    if u[["x5179", "y5179"]].isna().any().any():
        raise ValueError("좌표가 없는 단위가 있다")

    inv = ["adm_cd2", "sgg", "gu", "rel_elev", "apr_year"]
    long = _read_long(["unit_id", "wave", "rel_elev", "bldg_age", "adm_cd2", "gu", "sgg"])
    long["apr_year"] = long["wave"] - long["bldg_age"]  # D8: 시점 불변
    n_val = long.groupby("unit_id")[inv].nunique(dropna=False)
    if not (n_val["apr_year"] == 1).all():
        raise ValueError("apr_year = wave − bldg_age가 단위마다 하나가 아니다")
    if not (n_val == 1).all().all():
        raise ValueError(f"시점 불변이어야 할 열이 단위 안에서 바뀐다: {list(n_val.columns[(n_val > 1).any()])}")
    first = long.drop_duplicates("unit_id")[["unit_id", *inv]]

    terrain = pd.read_csv(_UNIT_TERRAIN, usecols=["unit_id", "slope_cell"])
    s25 = load_static_2025()[["unit_id", "grnd", "units", "p65", "pbasic"]]

    u = (
        u.merge(first, on="unit_id", how="inner", validate="one_to_one")
        .merge(terrain, on="unit_id", how="inner", validate="one_to_one")
        .merge(s25, on="unit_id", how="inner", validate="one_to_one")
    )
    if len(u) != len(key):
        raise ValueError(f"단위 수 불일치: key {len(key)}, 병합 {len(u)}")
    return u[_UNIT_COLS].sort_values("unit_id").reset_index(drop=True)


def load_unit_pnu() -> pd.DataFrame:
    """unit_id마다 한 행인 [unit_id, pnu](pnu는 19자리 문자열).

    100m 칸 소재지 라벨(address.cell_address, c11)에서 표제부와 맞추는 데만 쓴다. 필지 식별자이므로 인쇄·로그·공개 파일에 쓰지 않는다.
    """
    key = pd.read_csv(_UNIT_KEY, usecols=["unit_id", "pnu"], dtype={"pnu": str})
    if not key["unit_id"].is_unique or not key["pnu"].is_unique:
        raise ValueError("unit_id·pnu가 단위마다 하나가 아니다")
    if not key["pnu"].map(lambda s: isinstance(s, str) and len(s) == 19 and s.isascii() and s.isdigit()).all():
        raise ValueError("19자리 숫자가 아닌 pnu가 있다")      # pyarrow 문자열 정규식(match_substring_regex)이 없는 환경이라 str.fullmatch를 쓰지 않는다
    return key[["unit_id", "pnu"]].sort_values("unit_id").reset_index(drop=True)


def load_panel_rain(waves: Iterable[int]) -> pd.DataFrame:
    """패널 넓은 창 rain60: [unit_id, wave, rain60]."""
    return _read_long(["unit_id", "wave", "rain60"], waves=waves)


def wave_window(wave: int) -> tuple[pd.Timestamp, pd.Timestamp]:
    """패널 사건 기록 창(wave_windows.json의 첫 날·끝 날, 둘 다 포함). 시각만 돌려주고 경로는 내지 않는다.

    패널 rain60의 창은 이 값에 03:57 규칙을 적용한 것이다(rain.panel_rain_window).
    """
    w = json.loads((_PANEL_DIR / "wave_windows.json").read_text(encoding="utf-8"))[str(int(wave))]
    return pd.Timestamp(w[0]), pd.Timestamp(w[1])


def load_labels(waves: Iterable[int]) -> pd.DataFrame:
    """학습 사건 라벨 [unit_id, wave, y]. 2025는 파일을 열기 전에 거부한다."""
    waves = _waves(waves)
    if _EVENT_WAVE in waves:
        raise ValueError("2025 라벨은 load_labels로 읽지 않는다(E1 전용)")
    return _read_labels(waves)


def _read_labels(waves: Iterable[int]) -> pd.DataFrame:
    """라벨 읽기의 유일한 진입점. 요청 사건 밖의 행은 청크 안에서 버린다."""
    keep = _waves(waves)
    parts = []
    for ch in pd.read_csv(_PANEL_LONG, usecols=["unit_id", "wave", "y"], chunksize=_CHUNK):
        parts.append(ch[ch["wave"].isin(keep)])
    return pd.concat(parts, ignore_index=True)


def train_frame(static: pd.DataFrame) -> pd.DataFrame:
    """2020–24 학습 행: 정적 열 + wave, y, rain60, strat(=gu_wave), bldg_age(=wave − apr_year)."""
    lab = load_labels(TRAIN_WAVES)
    rain = load_panel_rain(TRAIN_WAVES)
    ev = lab.merge(rain, on=["unit_id", "wave"], how="inner", validate="one_to_one")
    df = static.merge(ev, on="unit_id", how="inner", validate="one_to_many")
    if len(df) != len(static) * len(TRAIN_WAVES):
        raise ValueError(f"학습 행 수 불일치: {len(df)} != {len(static)} × {len(TRAIN_WAVES)}")
    df["strat"] = df["gu"] + "_" + df["wave"].astype(str)
    df["bldg_age"] = df["wave"] - df["apr_year"]
    return df
