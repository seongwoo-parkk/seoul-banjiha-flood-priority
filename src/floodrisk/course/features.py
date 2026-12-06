"""단위 정적 특성: 100m 칸 id, 2010–11 침수흔적 거리, 캐시 표 unit_static.

흔적 거리 논리는 docs/superpowers/work/review2/d_feats.py 33–47행을 따른다. 압축 안 shp는
임시 폴더 대신 data/interim/flood_trace_2010_2011/에 ASCII 이름으로 영구 추출한다.
"""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd

from floodrisk.config import CELL_M, CRS, path, raw
from floodrisk.course.data import load_units
from floodrisk.course.settings import SLOPE_CLIP_Q, proc

_TRACE_PARTS = ("dbf", "shx", "prj", "shp")  # shp를 마지막에 쓴다


def cell_id(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """칸 좌하단 좌표 id f"{x0}_{y0}"(x0 = floor(x/100)·100, config [grid] 규칙)."""
    x0 = (np.floor(np.asarray(x, dtype=float) / CELL_M) * CELL_M).astype(np.int64)
    y0 = (np.floor(np.asarray(y, dtype=float) / CELL_M) * CELL_M).astype(np.int64)
    return np.array([f"{a}_{b}" for a, b in zip(x0.tolist(), y0.tolist())], dtype=object)


def trace_zip(year: int) -> Path:
    """data/raw/seoul_flood_trace/의 해당 연도 침수흔적도 압축 파일."""
    found = sorted(raw("seoul_flood_trace").glob(f"{year}*.zip"))
    if len(found) != 1:
        raise FileNotFoundError(f"{year}년 침수흔적도 압축 파일이 1개가 아니다: {len(found)}개")
    return found[0]


def extract_traces(years: tuple[int, ...] = (2010, 2011)) -> list[Path]:
    """trace_{yr}.{shp,shx,dbf,prj}를 data/interim/flood_trace_2010_2011/에 추출한다. 이미 있으면 건너뛴다."""
    out_dir = path("interim", "flood_trace_2010_2011")
    shps = []
    for yr in years:
        target = {ext: out_dir / f"trace_{yr}.{ext}" for ext in _TRACE_PARTS}
        if not all(p.exists() for p in target.values()):
            with zipfile.ZipFile(trace_zip(yr)) as z:
                for ext in _TRACE_PARTS:
                    members = [i for i in z.infolist() if i.filename.lower().endswith(f".{ext}")]
                    if len(members) != 1:
                        raise ValueError(f"{yr}년 압축 안 .{ext}가 1개가 아니다: {len(members)}개")
                    target[ext].write_bytes(z.read(members[0]))
        shps.append(target["shp"])
    return shps


def _read_traces(shp_paths: list[Path]) -> gpd.GeoDataFrame:
    polys = []
    for p in shp_paths:
        g = gpd.read_file(p, columns=[])
        g = g.set_crs(CRS) if g.crs is None else g.to_crs(CRS)
        polys.append(g[["geometry"]])
    h = gpd.GeoDataFrame(pd.concat(polys, ignore_index=True), geometry="geometry", crs=CRS)
    h["geometry"] = h.geometry.make_valid()
    return h[h.geometry.notna() & ~h.geometry.is_empty]


def hist_distance(units: pd.DataFrame, shp_paths: list[Path]) -> pd.DataFrame:
    """단위 좌표에서 가장 가까운 흔적 도형까지 거리(m): [unit_id, d1011_m, in1011]."""
    h = _read_traces(shp_paths)
    pts = gpd.GeoDataFrame(
        {"unit_id": units["unit_id"].to_numpy()},
        geometry=gpd.points_from_xy(units["x5179"], units["y5179"]),
        crs=CRS,
    )
    j = gpd.sjoin_nearest(pts, h, how="left", distance_col="d").drop_duplicates("unit_id")
    d = units["unit_id"].map(j.set_index("unit_id")["d"]).to_numpy(dtype=float)
    if np.isnan(d).any():
        raise ValueError("흔적 거리를 얻지 못한 단위가 있다")
    return pd.DataFrame({
        "unit_id": units["unit_id"].to_numpy(),
        "d1011_m": d,
        "in1011": (d == 0).astype(int),
    })


def unit_static(rebuild: bool = False) -> pd.DataFrame:
    """load_units() + cell_id, d1011_m, in1011, ld1011, slope_c, lunits. 캐시 proc('unit_static.parquet')."""
    out = proc("unit_static.parquet")
    if out.exists() and not rebuild:
        return pd.read_parquet(out)
    u = load_units()
    u["cell_id"] = cell_id(u["x5179"].to_numpy(), u["y5179"].to_numpy())
    u = u.merge(hist_distance(u, extract_traces()), on="unit_id", how="left", validate="one_to_one")
    u["ld1011"] = np.log1p(u["d1011_m"])
    clip = float(u["slope_cell"].quantile(SLOPE_CLIP_Q))  # D8: 전체 단위, 라벨 없이
    u["slope_c"] = u["slope_cell"].clip(upper=clip)
    u["lunits"] = np.log1p(u["units"])
    u.to_parquet(out, index=False)
    meta = {"slope_clip_q": SLOPE_CLIP_Q, "slope_clip": clip, "n_units": int(len(u))}
    proc("unit_static_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    return u
