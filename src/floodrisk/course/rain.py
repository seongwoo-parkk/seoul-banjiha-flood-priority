"""강우: 10분 강우 읽기, 뾰족값 제거, 불량 강우계 제외, 창 최대 60분 합, 거리 제곱 역가중 보간(IDW).

설계 결정 D2: scripts/panel/03_build_analysis.py 29–54·56–80행의 논리를 복사했다(03은 고치지 않는다).
이름만 바꾸고 상수와 조건식은 그대로 두었다. 함수마다 03의 원본 행을 적는다. 같은 논리라는 근거는
tests/course/test_rain_equiv.py(패널 rain60 2022·2025를 0.005mm 안으로 재현)다.

03과 다른 점(계산 결과를 바꾸지 않는다)
- 원자료 경로를 config [paths] raw에서 얻는다(03은 sys.argv의 root). 폴더를 만들지 않는다.
- IDW는 강우계 좌표·값을 인자로 받는 순수 함수다. 강우계 코드 → 값 대응과 결측 강우계 제외는 event_rain60이 한다.
- remove_spikes는 입력 표를 복사한 뒤 고친다(호출자의 표를 바꾸지 않는다). 열 순서대로 돌며 고친 값을
  다음 강우계의 이웃 중앙값이 보는 점은 03과 같다.

판정 R38(03에 없는 선택 경로): event_rain60(..., gauge_window=[g0, g1))는 불량 강우계 판정을 패널 사건 창에서
하고, 그 강우계 집합으로 프리셋 창의 최대 60분 합을 낸다. 같은 사건의 학습 rain60과 프리셋이 한 강우계 집합을
쓰고, 정점 뒤 관측이 끊긴 강우계(2022-08-08 동작구 2101·2102)가 짧은 창의 결측 비율로 빠지지 않게 한다.
gauge_window=None(기본)은 03 그대로다.
"""
from __future__ import annotations

import glob
import io
import os
import re
import zipfile
from collections.abc import Iterable

import geopandas as gpd
import numpy as np
import pandas as pd

from floodrisk.config import path

_RAIN_DIR = "seoul_rain_10min"      # 서울시 강우량 정보(10분), 연도 zip 또는 월 CSV
_GAUGE_DIR = "seoul_rain_gauge"     # 서울시 강우량계 위치정보(EPSG:5181) zip


def _raw_dir(name: str) -> str:
    return str(path("raw", name, mkdir=False))


def rain_sources(year: int, months: Iterable[int]) -> list[str]:
    """read_rain_10min(year, months)가 여는 원자료 파일(연도 zip과 월 CSV)의 경로. 실행 기록의 입력 sha256용."""
    d = _raw_dir(_RAIN_DIR)
    csvs = [p for mth in months for p in glob.glob(os.path.join(d, f"*{year}년{mth:02d}월.csv"))]
    return sorted({*glob.glob(os.path.join(d, f"*{year}*.zip")), *csvs})


def gauge_source() -> str:
    """강우계 위치 zip 경로(03:43)."""
    return glob.glob(os.path.join(_raw_dir(_GAUGE_DIR), "*.zip"))[0]


def read_rain_10min(year: int, months: Iterable[int]) -> pd.DataFrame:
    """03:29–42. year의 월 CSV(연도 zip 안의 것과 낱개 파일)를 읽고 t = 자료수집 시각 앞 16자를 붙인다.

    t를 만들 수 없는 행을 빼고 (강우량계 코드, t) 중복은 처음 읽은 행을 남긴다.
    """
    months = list(months)
    d = _raw_dir(_RAIN_DIR)
    frames = []
    for zp in glob.glob(os.path.join(d, f"*{year}*.zip")):
        with zipfile.ZipFile(zp) as z:
            for n in z.namelist():
                m = re.search(rf"{year}\D*?(\d{{1,2}})\D*\.csv$", n)
                if m and int(m.group(1)) in months:
                    frames.append(pd.read_csv(io.BytesIO(z.read(n)), encoding="cp949"))
    for mth in months:
        for p in glob.glob(os.path.join(d, f"*{year}년{mth:02d}월.csv")):
            frames.append(pd.read_csv(p, encoding="cp949"))
    df = pd.concat(frames, ignore_index=True)
    df["t"] = pd.to_datetime(df["자료수집 시각"].astype(str).str[:16], format="%Y-%m-%d %H:%M", errors="coerce")
    return df.dropna(subset=["t"]).drop_duplicates(["강우량계 코드", "t"])


def load_gauges() -> gpd.GeoDataFrame:
    """03:43–45. 강우계 위치: 열 code(int64), geometry. EPSG:5181을 지정한 뒤 5179로 바꾼다."""
    stn = gpd.read_file(f"zip://{gauge_source()}", encoding="cp949").set_crs(5181, allow_override=True).to_crs(5179)
    stn["code"] = stn.GAUGE_CODE.astype("int64")
    return stn[["code", "geometry"]]


def nearest_gauges(codes: list[int], gauges: gpd.GeoDataFrame) -> dict[int, list[int]]:
    """03:65–67. 위치가 있는 강우계마다 자신을 뺀 가까운 5곳(codes 순서를 지킨 안정 정렬)."""
    loc = gauges.set_index("code").geometry
    codes = [c for c in codes if c in loc.index]
    return {int(c): [int(k) for k in sorted(codes, key=lambda k: loc[c].distance(loc[k]))[1:6]] for c in codes}


def remove_spikes(
    piv: pd.DataFrame, near: dict, thr: float = 20.0, quiet: float = 1.0, ratio: float = 0.2
) -> tuple[pd.DataFrame, dict[int, int]]:
    """03:68–72. 고립된 10분 뾰족값을 NaN으로 바꾼다.

    s ≥ thr이고 앞뒤 칸이 quiet 미만(결측은 0)이며 가까운 5곳의 중앙값이 ratio·s 미만이면 뾰족값이다.
    near에 있는 강우계를 열 순서대로 돌며 제거 결과를 바로 반영한다(뒤 강우계의 이웃 중앙값이 앞 강우계의
    제거 결과를 본다). 돌려주는 dict는 {강우계 코드: 제거한 칸 수}(제거가 있는 강우계만).
    """
    piv = piv.copy()
    spikes = {}
    for c in [c for c in piv.columns if c in near]:
        s = piv[c]; prv = s.shift(1).fillna(0); nxt = s.shift(-1).fillna(0); nb = piv[near[c]].median(axis=1)
        m = (s >= thr) & (prv < quiet) & (nxt < quiet) & (nb < ratio * s)
        if m.any(): spikes[int(c)] = int(m.sum()); piv.loc[m, c] = np.nan
    return piv, spikes


def drop_bad_gauges(
    piv: pd.DataFrame, spikes: dict[int, int], max_spikes: int = 3, max_missing: float = 0.2
) -> tuple[pd.DataFrame, list[int]]:
    """03:73–76. 뾰족값이 max_spikes 이상이거나 결측 비율이 max_missing을 넘는 강우계를 뺀다."""
    faulty = [c for c, k in spikes.items() if k >= max_spikes]
    miss = piv.isna().mean()
    drop = sorted(set(faulty) | set(int(c) for c in miss[miss > max_missing].index))
    piv = piv.drop(columns=[c for c in piv.columns if int(c) in drop])
    return piv, drop


def window_max60(piv: pd.DataFrame) -> pd.Series:
    """03:77–78. 강우계별 창 안 최대 60분 합(10분 6칸이 모두 있을 때만 합한다)."""
    return piv.rolling(6, min_periods=6).sum().max()


def idw(gx, gy, gv, px, py, chunk: int = 20000) -> np.ndarray:
    """03:47–54. 거리 제곱 역가중 보간. d²는 1e-6 아래로 내리지 않는다. chunk개 점씩 계산한다."""
    res = np.empty(len(px))
    for i in range(0, len(px), chunk):
        d2 = (px[i:i+chunk, None] - gx[None]) ** 2 + (py[i:i+chunk, None] - gy[None]) ** 2
        w = 1.0 / np.maximum(d2, 1e-6); res[i:i+chunk] = (w * gv).sum(1) / w.sum(1)
    return res


def kept_gauges(piv: pd.DataFrame, near: dict) -> tuple[list[int], list[int], dict[int, int]]:
    """03:68–76의 불량 강우계 판정만 한다: 뾰족값 제거 → drop_bad_gauges. (남는 코드, 빠지는 코드, 뾰족값)."""
    piv, spikes = remove_spikes(piv, near)
    piv, drop = drop_bad_gauges(piv, spikes)
    return [int(c) for c in piv.columns], drop, spikes


def event_max60(
    piv: pd.DataFrame, near: dict, keep: Iterable[int] | None = None
) -> tuple[pd.Series, dict[int, int], list[int]]:
    """03:68–78. 뾰족값 제거 후 강우계를 고르고 창 최대 60분 합을 낸다. (max60, 뾰족값, 뺀 강우계).

    keep이 None이면 03 그대로 이 창에서 drop_bad_gauges로 판정한다. keep이 있으면(판정 R38) 그 강우계 집합만
    남긴다. 뾰족값 제거는 어느 경우든 이 창의 자료에 한다.
    """
    piv, spikes = remove_spikes(piv, near)
    if keep is None:
        piv, drop = drop_bad_gauges(piv, spikes)
    else:
        keep = {int(c) for c in keep}
        drop = sorted(int(c) for c in piv.columns if int(c) not in keep)
        piv = piv.drop(columns=[c for c in piv.columns if int(c) not in keep])
    return window_max60(piv), spikes, drop


def panel_rain_window(start: pd.Timestamp, end: pd.Timestamp) -> tuple[pd.Timestamp, pd.Timestamp]:
    """03:57. 패널 사건 기록 창(첫 날·끝 날)에서 패널 rain60의 창 [첫 날 − 1일, 끝 날 + 2일)을 만든다."""
    return pd.Timestamp(start) - pd.Timedelta(days=1), pd.Timestamp(end) + pd.Timedelta(days=2)


def _window_piv(t0: pd.Timestamp, t1: pd.Timestamp) -> pd.DataFrame:
    """03:58–62. 창 [t0, t1)의 10분 강우를 (시각 × 강우계) 표로 만들고 10분 격자로 다시 색인한다."""
    months = sorted(set(pd.date_range(t0, t1, freq="D").month))
    df = read_rain_10min(t0.year, months)
    e = df[(df.t >= t0) & (df.t < t1)]
    piv = e.pivot_table(index="t", columns="강우량계 코드", values="10분우량", aggfunc="first")
    return piv.reindex(pd.date_range(piv.index.min(), piv.index.max(), freq="10min"))


def _q(s: pd.Series, qs: list[float]) -> dict[str, float]:
    """03:83의 분위 dict(소수 1자리). JSON에 그대로 쓰도록 키를 문자열로 둔다."""
    return {str(k): float(v) for k, v in s.quantile(qs).round(1).items()}


def _fmt(t: pd.Timestamp) -> str:
    return t.strftime("%Y-%m-%d %H:%M")


def event_rain60(
    t0: pd.Timestamp, t1: pd.Timestamp, px, py,
    gauge_window: tuple[pd.Timestamp, pd.Timestamp] | None = None,
) -> tuple[np.ndarray, dict]:
    """03:56–80. 창 [t0, t1)의 강우계별 최대 60분 합을 점 (px, py)(EPSG:5179)에 IDW로 보간한다.

    자료수집 시각 앞 16자 t로 t0 ≤ t < t1인 행만 쓴다. 월 목록은 pd.date_range(t0, t1).month, 연도는 t0의 연도다.
    gauge_window가 None이면 03 그대로 같은 창에서 불량 강우계를 판정한다(동치 시험의 경로).
    gauge_window = [g0, g1)이면(판정 R38) 불량 강우계 판정(결측 비율·뾰족값 횟수)을 그 창에서 하고, 남은 강우계
    집합으로 [t0, t1)의 최대 60분 합을 낸다. 뾰족값 제거는 [t0, t1) 자료에도 한다. 남은 강우계라도 [t0, t1)에
    10분 6칸이 이어진 자료가 없으면 최대가 없어 보간에서 빠진다(gauges_no_max60).

    정보 dict(값은 모두 JSON 기본형)
    - window: [t0, t1), 'YYYY-MM-DD HH:MM'
    - gauge_rule: 'event_window'(03, 같은 창) | 'wave_window'(R38), gauge_window: 판정 창 [g0, g1)
    - gauges_data: [t0, t1) 자료의 강우계 수, gauges_used: 보간에 쓴 강우계 수
    - gauges_kept: 판정 뒤 [t0, t1)에 남은 코드, gauges_dropped: 판정 창에서 빠진 코드
    - gauges_no_max60: 남은 집합에 있으나 [t0, t1)에서 최대 60분 합이 없는 코드(자료가 아예 없는 강우계 포함)
    - spikes_removed: [t0, t1)에서 뺀 뾰족값 {코드: 칸 수}, gauge_window_spikes: 판정 창의 뾰족값 {코드: 칸 수}
    - gauge_max60_q(0·0.5·1 분위), unit_rain60_q(0·0.5·0.9·1 분위)
    """
    t0, t1 = pd.Timestamp(t0), pd.Timestamp(t1)
    gauges = load_gauges()
    piv = _window_piv(t0, t1)
    keep = None
    if gauge_window is not None:
        g0, g1 = pd.Timestamp(gauge_window[0]), pd.Timestamp(gauge_window[1])
        gw = _window_piv(g0, g1)
        keep, gdrop, gsp = kept_gauges(gw, nearest_gauges(list(gw.columns), gauges))
    mx, spikes, drop = event_max60(piv, nearest_gauges(list(piv.columns), gauges), keep)
    if gauge_window is None:
        g0, g1, gdrop, gsp = t0, t1, drop, spikes
    v = gauges.code.map(mx); ok = v.notna().to_numpy()
    gx, gy, gv = gauges.geometry.x.to_numpy()[ok], gauges.geometry.y.to_numpy()[ok], v.to_numpy(float)[ok]
    v60 = idw(gx, gy, gv, np.asarray(px, dtype=float), np.asarray(py, dtype=float))
    kept = [int(c) for c in mx.index]
    absent = set() if keep is None else set(keep) - set(kept)
    info = {
        "window": [_fmt(t0), _fmt(t1)],
        "gauge_rule": "event_window" if gauge_window is None else "wave_window",
        "gauge_window": [_fmt(g0), _fmt(g1)],
        "gauges_data": int(piv.shape[1]),
        "gauges_used": int(ok.sum()),
        "gauges_kept": kept,
        "gauges_dropped": [int(c) for c in gdrop],
        "gauges_no_max60": sorted(absent | {int(c) for c in mx.index[mx.isna()]}),
        "spikes_removed": {str(c): k for c, k in spikes.items()},
        "gauge_window_spikes": {str(c): k for c, k in gsp.items()},
        "gauge_max60_q": _q(mx, [0, .5, 1]),
        "unit_rain60_q": _q(pd.Series(v60), [0, .5, .9, 1]),
    }
    return v60, info
