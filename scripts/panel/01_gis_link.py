"""Link GIS building polygons (AL_D010) to building-register residential/P4 sets by PNU.
Writes building points (EPSG:5179) to interim; prints aggregates only."""
import sys, os, json
import numpy as np, pandas as pd, geopandas as gpd, pyogrio
pd.options.future.infer_string = False
shp, root, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(outdir, exist_ok=True)
cols = ['A1', 'A2', 'A3', 'A8', 'A9', 'A13', 'A19', 'A24', 'A25', 'A26', 'A27']
g = pyogrio.read_dataframe(shp, columns=cols)
out = {'gis_n': len(g), 'crs': str(g.crs)}
g['pt'] = g.geometry.representative_point()
pt = gpd.GeoSeries(g['pt'], crs=g.crs).to_crs(5179)
g['x'] = pt.x.round(1); g['y'] = pt.y.round(1)
g['area'] = g.geometry.area.round(1)
d = pd.DataFrame(g.drop(columns=['geometry', 'pt']))
d = d.rename(columns={'A1': 'gis_id', 'A2': 'pnu', 'A3': 'bjd', 'A8': 'use_cd', 'A9': 'use_nm', 'A13': 'apr_date', 'A19': 'bld_id', 'A24': 'bld_nm', 'A25': 'dong_nm', 'A26': 'fl_up', 'A27': 'fl_ug'})
d['pnu'] = d.pnu.astype(str).str.strip()
out['pnu_len19'] = int((d.pnu.str.len() == 19).sum())
out['fl_ug_gt0'] = int((pd.to_numeric(d.fl_ug, errors='coerce') > 0).sum())
out['use_cd_top'] = ascii(d.use_cd.value_counts().head(8).to_dict())
out['apr_date_missing'] = int(d.apr_date.isna().sum() + (d.apr_date.astype(str).str.len() < 8).sum())
# register sets
b = pd.read_csv(os.path.join(root, r'data\interim\prototype_2026-11-21\b2_resid_buildings_pnu.csv'), dtype=str)
b['P4'] = b.P4 == 'True'
res_p = set(b.pnu.dropna()); p4_p = set(b.loc[b.P4, 'pnu'].dropna())
gp = set(d.pnu)
out['resid_parcels'] = len(res_p); out['resid_parcels_in_gis'] = len(res_p & gp)
out['P4_parcels'] = len(p4_p); out['P4_parcels_in_gis'] = len(p4_p & gp)
# buildings per parcel on each side
nb_reg = b.dropna(subset=['pnu']).groupby('pnu').size(); nb_gis = d.groupby('pnu').size()
m = pd.DataFrame({'reg': nb_reg, 'gis': nb_gis}).dropna()
mp4 = m[m.index.isin(p4_p)]
out['P4_parcels_reg1_gis1'] = int(((mp4.reg == 1) & (mp4.gis == 1)).sum())
out['P4_parcels_reg_eq_gis'] = int((mp4.reg == mp4.gis).sum())
out['P4_parcels_gis_gt_reg'] = int((mp4.gis > mp4.reg).sum())
out['P4_parcels_gis_lt_reg'] = int((mp4.gis < mp4.reg).sum())
# does A19 look like register pk?
out['bld_id_in_reg_pk'] = int(d.bld_id.astype(str).isin(set(b.pk)).sum())
d.to_parquet(os.path.join(outdir, 'gis_bldg_points.parquet'), index=False) if False else d.to_csv(os.path.join(outdir, 'gis_bldg_points.csv.gz'), index=False, compression='gzip')
print(json.dumps(out, ensure_ascii=True, indent=1))
