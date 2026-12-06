"""Slope for each panel unit from FABDEM V1-2 (30 m, buildings/forests removed).
  1. warp the two FABDEM tiles (EPSG:4326) to EPSG:5179 at 30 m, bilinear
  2. slope in degrees, Horn method (gdaldem default), edges computed
  3. slope_cell = area-weighted mean slope of the 100 m cell holding the unit point (same cell as rel_elev in 03)
     slope_pt   = slope of the 30 m pixel holding the unit point (sensitivity only)
Writes unit_terrain.csv.gz (unit_id, slope_cell, slope_pt). Aggregates printed, no parcel identifiers.
Usage: python -I 05_terrain_slope.py <project root> <panel interim dir>"""
import sys, os, json
import numpy as np, pandas as pd
from osgeo import gdal
gdal.UseExceptions()
pd.options.future.infer_string = False
root, outdir = sys.argv[1], sys.argv[2]
tiles = [os.path.join(root, 'data', 'raw', 'fabdem', f) for f in ('N37E126_FABDEM_V1-2.tif', 'N37E127_FABDEM_V1-2.tif')]
key = pd.read_csv(os.path.join(outdir, 'unit_key.csv.gz'), dtype={'pnu': str})
base = pd.read_csv(os.path.join(outdir, 'panel_base_P4.csv.gz'), dtype={'pnu': str}, usecols=['pnu', 'x', 'y'])
U = key.merge(base.drop_duplicates('pnu'), on='pnu', how='left')
out = {'units': len(U), 'units_without_xy': int(U.x.isna().sum())}

# common extent aligned to 300 m so the 30 m and 100 m grids share edges; 2 km margin for edge effects
pad = 2000
X0 = int(np.floor((U.x.min() - pad) / 300) * 300); Y0 = int(np.floor((U.y.min() - pad) / 300) * 300)
X1 = int(np.ceil((U.x.max() + pad) / 300) * 300); Y1 = int(np.ceil((U.y.max() + pad) / 300) * 300)
out['extent_5179'] = [X0, Y0, X1, Y1]

dem = gdal.Warp('/vsimem/dem30.tif', tiles, dstSRS='EPSG:5179', outputBounds=(X0, Y0, X1, Y1), xRes=30, yRes=30,
                resampleAlg='bilinear', dstNodata=-9999, multithread=True)
dem = None
slp = gdal.DEMProcessing('/vsimem/slope30.tif', '/vsimem/dem30.tif', 'slope', alg='Horn', slopeFormat='degree',
                         computeEdges=True, scale=1.0)
slp = None
s30 = gdal.Open('/vsimem/slope30.tif'); a30 = s30.GetRasterBand(1).ReadAsArray().astype('float64')
nd = s30.GetRasterBand(1).GetNoDataValue()
if nd is not None: a30[a30 == nd] = np.nan
s30 = None
c30 = ((U.x - X0) // 30).astype(int).to_numpy(); r30 = ((Y1 - U.y) // 30).astype(int).to_numpy()
U['slope_pt'] = a30[r30, c30]

# 100 m cells: GDAL 'average' resampling = area-weighted mean of contributing 30 m pixels
s100 = gdal.Warp('/vsimem/slope100.tif', '/vsimem/slope30.tif', outputBounds=(X0, Y0, X1, Y1), xRes=100, yRes=100,
                 resampleAlg='average', multithread=True)
a100 = s100.GetRasterBand(1).ReadAsArray().astype('float64')
nd = s100.GetRasterBand(1).GetNoDataValue()
if nd is not None: a100[a100 == nd] = np.nan
s100 = None
c100 = ((U.x - X0) // 100).astype(int).to_numpy(); r100 = ((Y1 - U.y) // 100).astype(int).to_numpy()
U['slope_cell'] = a100[r100, c100]
for p in ('/vsimem/dem30.tif', '/vsimem/slope30.tif', '/vsimem/slope100.tif'): gdal.Unlink(p)

out['slope_cell_q'] = U.slope_cell.quantile([0, .01, .25, .5, .75, .99, 1]).round(2).to_dict()
out['slope_pt_q'] = U.slope_pt.quantile([0, .01, .25, .5, .75, .99, 1]).round(2).to_dict()
out['nan'] = {'slope_cell': int(U.slope_cell.isna().sum()), 'slope_pt': int(U.slope_pt.isna().sum())}
out['corr_cell_pt'] = round(float(U.slope_cell.corr(U.slope_pt)), 3)
# collinearity check against the terrain variable already in the panel (one wave is enough; terrain is time-invariant)
L = pd.read_csv(os.path.join(outdir, 'panel_long.csv.gz'), usecols=['unit_id', 'wave', 'rel_elev', 'dem'])
L = L[L.wave == 2022].merge(U[['unit_id', 'slope_cell', 'slope_pt']], on='unit_id')
out['corr_with_rel_elev'] = L[['slope_cell', 'slope_pt', 'rel_elev', 'dem']].corr().round(3).to_dict()
U[['unit_id', 'slope_cell', 'slope_pt']].round(3).to_csv(os.path.join(outdir, 'unit_terrain.csv.gz'), index=False, compression='gzip')
out['written'] = 'unit_terrain.csv.gz'
print(json.dumps(out, ensure_ascii=True, indent=1, default=str))
