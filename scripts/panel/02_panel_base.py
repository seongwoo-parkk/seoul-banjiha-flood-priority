"""Building(parcel) x event panel base for Seoul basement-residential parcels.
Units: parcels with >=1 P4 building (basement residential floor, register), linked to GIS footprints.
Labels: point-in-polygon of unit point in that year's flood-trace polygons (housing records where TYPE exists),
        plus PNU match as a cross-check. Levels: unit -> admin dong (ver20220701) -> gu.
Prints aggregates only."""
import sys, os, re, glob, json
import numpy as np, pandas as pd, geopandas as gpd
pd.options.future.infer_string = False
root, floodx, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
YEARS = [2020, 2022, 2023, 2024, 2025]
FIRST_EVENT = '20200728'   # start of the first 2020 event ("2020년 7.28~8.11 호우"); 2018 dropped by user decision
out = {}
# ---- units
px = pd.read_csv(os.path.join(root, r'data\interim\prototype_2026-11-21\b2_proxy_buildings.csv'), dtype=str)
px['P4'] = px.P4 == 'True'
p4 = px[px.P4 & px.pnu.notna()].copy()
p4['useapr'] = p4.useapr.fillna('').str.strip()
grp = p4.groupby('pnu').agg(n_p4=('pk', 'size'), apr_min=('useapr', 'min'), apr_max=('useapr', 'max'),
                            hhld=('hhld', lambda s: pd.to_numeric(s, errors='coerce').sum()),
                            ugrnd_max=('ugrnd', lambda s: pd.to_numeric(s, errors='coerce').max()),
                            grnd_max=('grnd', lambda s: pd.to_numeric(s, errors='coerce').max()),
                            purp=('purp', 'first'))
out['P4_parcels'] = len(grp)
ok8 = grp.apr_max.str.len() == 8
grp['balanced'] = ok8 & (grp.apr_max <= FIRST_EVENT)
out['P4_parcels_apr_valid'] = int(ok8.sum()); out['P4_parcels_balanced_since_2018'] = int(grp.balanced.sum())
gis = pd.read_csv(os.path.join(outdir, 'gis_bldg_points.csv.gz'), dtype={'pnu': str, 'gis_id': str})
gis = gis.sort_values('area', ascending=False).drop_duplicates('pnu')           # largest footprint per parcel
u = grp.join(gis.set_index('pnu')[['x', 'y', 'area', 'gis_id']], how='inner')
out['P4_parcels_with_coords'] = len(u); out['balanced_with_coords'] = int(u.balanced.sum())
U = gpd.GeoDataFrame(u.reset_index(), geometry=gpd.points_from_xy(u.x, u.y), crs=5179)
# ---- levels: admin dong ver20220701
dg = gpd.read_file(os.path.join(root, r'data\raw\admdong\HangJeongDong_ver20220701.geojson'))
code = [c for c in dg.columns if c.lower() in ('adm_cd', 'adm_cd2')]
dg = dg[dg['sido'].astype(str) == '11'] if 'sido' in dg.columns else dg[dg[code[0]].astype(str).str.startswith('11')]
dg = dg.to_crs(5179)
keep = [c for c in ['adm_cd', 'adm_cd2', 'adm_nm', 'sgg', 'sggnm'] if c in dg.columns]
U = gpd.sjoin(U, dg[keep + ['geometry']], how='left', predicate='within').drop(columns='index_right')
out['dongs_seoul'] = len(dg); out['units_without_dong'] = int(U[keep[0]].isna().sum())
# ---- flood records by year
recs = []
for s in glob.glob(os.path.join(floodx, 'fx_*', '*.shp')):
    fy = int(re.search(r'fx_(\d{4})', s).group(1))
    g = gpd.read_file(s)
    if g.crs is None or g.crs.to_epsg() != 5179: g = g.set_crs(5179, allow_override=True) if g.crs is None else g.to_crs(5179)
    g = g.dropna(axis=1, how='all')
    nm = g['F_DISA_NM'].astype(str) if 'F_DISA_NM' in g else pd.Series('', index=g.index)
    yr = nm.str.extract(r'^(20\d\d)\s*년')[0].astype(float).fillna(fy).astype(int)
    typ = g['TYPE'].astype(str) if 'TYPE' in g else pd.Series('NA', index=g.index)
    lay = g['layer'].astype(str) if 'layer' in g else pd.Series('NA', index=g.index)
    dcol = [c for c in g.columns if c.startswith('피해일시')] or (['F_SAT_YMD'] if 'F_SAT_YMD' in g else [])
    dt = (g[dcol[0]].astype(str).str.replace(r'[^0-9]', '', regex=True).str[:8]) if dcol else pd.Series('', index=g.index)
    recs.append(gpd.GeoDataFrame({'file_yr': fy, 'yr': yr, 'type': typ, 'layer': lay, 'date': dt}, geometry=g.geometry.values, crs=5179))
R = pd.concat(recs, ignore_index=True)
R = gpd.GeoDataFrame(R, geometry='geometry', crs=5179)
R['geometry'] = R.geometry.make_valid()
R['has_type'] = R['type'] != 'NA'
R['housing'] = (~R['has_type']) | R['type'].str.contains('주택')
R['claim'] = R['layer'].str.contains('재난지원금')
out['housing_records_by_year'] = {int(k): int(v) for k, v in R[R['yr'].isin(YEARS) & R['housing']].groupby('yr').size().items()}
# record dates per year (housing records) -> rain windows; 2025 restricted to August (rain files only for 2025-08)
H = R[R['yr'].isin(YEARS) & R['housing']].copy()
H['ym'] = H['date'].str[:6]
out['housing_records_by_month'] = {int(y): g['ym'].value_counts().sort_index().to_dict() for y, g in H.groupby('yr')}
R['keep'] = True
R.loc[(R['yr'] == 2025) & (R['date'].str[:6] != '202508'), 'keep'] = False
win = {}
for y, g in H[H.index.isin(R.index[R['keep']])].groupby('yr'):
    d = pd.to_datetime(g['date'], format='%Y%m%d', errors='coerce').dropna()
    d = d[d.dt.year == y]
    win[int(y)] = [str(d.min().date()), str(d.max().date()), int(len(d)), int(g['date'].eq('').sum())]
out['rain_windows_from_record_dates'] = win
json.dump(win, open(os.path.join(outdir, 'wave_windows.json'), 'w'))
out['records_by_year'] = {int(k): int(v) for k, v in R[R.yr.isin(YEARS)].groupby('yr').size().items()}
def label(sel, name):
    j = gpd.sjoin(U[['pnu', 'geometry']], R.loc[sel, ['geometry']], how='inner', predicate='within')
    U[name] = U.pnu.isin(set(j.pnu)).astype(int)
for y in YEARS:
    sel = (R['yr'] == y) & R['housing'] & R['keep']
    label(sel, f'y{y}')
    if y == 2022:
        label(sel & R['claim'], 'y2022_claim')
# ---- summaries
B = U[U.balanced]
cols = [f'y{y}' for y in YEARS] + ['y2022_claim']
summ = {}
for c in cols:
    s = {'pos_all_units': int(U[c].sum()), 'pos_balanced': int(B[c].sum()), 'rate_balanced': round(float(B[c].mean()), 5)}
    d = B.groupby(keep[0])[c].agg(['size', 'sum']); s['dongs_with_pos'] = int((d['sum'] > 0).sum())
    gname = 'sgg' if 'sgg' in B.columns else keep[-1]
    gg = B.groupby(gname)[c].sum(); s['gu_with_pos'] = int((gg > 0).sum()); s['top3gu_share'] = round(float(gg.nlargest(3).sum() / max(1, gg.sum())), 3)
    summ[c] = s
out['labels'] = summ
B2 = B[[f'y{y}' for y in YEARS]]
out['balanced_units'] = len(B); out['units_pos_any'] = int((B2.sum(axis=1) > 0).sum()); out['units_pos_2plus'] = int((B2.sum(axis=1) >= 2).sum())
dsz = B.groupby(keep[0]).size(); out['dong_units_q'] = dsz.quantile([0, .1, .5, .9, 1]).to_dict(); out['dongs_used'] = int(len(dsz))
gname = 'sgg' if 'sgg' in B.columns else keep[-1]
out['gu_used'] = int(B[gname].nunique())
U.drop(columns='geometry').to_csv(os.path.join(outdir, 'panel_base_P4.csv.gz'), index=False, compression='gzip')
print(json.dumps(out, ensure_ascii=True, indent=1, default=str))
