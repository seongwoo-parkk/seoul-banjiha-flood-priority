"""Audit of the panel preprocessing (01_gis_link, 02_panel_base, 03_build_analysis). Aggregates only.
usage: python -I 04_audit_preprocess.py <project_root> <extracted_flood_dir>"""
import sys, os, re, io, glob, json, zipfile
import numpy as np, pandas as pd, geopandas as gpd
pd.options.future.infer_string = False
root, floodx = sys.argv[1], sys.argv[2]
P = os.path.join(root, r'data\interim\bldg_panel_2026-11-24'); itm = os.path.join(root, r'data\interim\prototype_2026-11-21'); raw = os.path.join(root, 'data', 'raw')
WAVES = [2020, 2022, 2023, 2024, 2025]
A = {}
L = pd.read_csv(os.path.join(P, 'panel_long.csv.gz'), dtype={'adm_cd2': str, 'purp': str, 'sgg': str})
U = pd.read_csv(os.path.join(P, 'panel_base_P4.csv.gz'), dtype={'pnu': str, 'adm_cd2': str, 'apr_max': str, 'apr_min': str, 'purp': str})
K = pd.read_csv(os.path.join(P, 'unit_key.csv.gz'), dtype={'pnu': str})
# ---------------- 1. structure
A['1_structure'] = {
    'rows': len(L), 'units': int(L.unit_id.nunique()), 'rows_per_unit': L.groupby('unit_id').size().value_counts().to_dict(),
    'dup_unit_wave': int(L.duplicated(['unit_id', 'wave']).sum()), 'y_values': sorted(L.y.unique().tolist()),
    'pnu_unique_in_key': bool(K.pnu.is_unique), 'na_share': L.isna().mean().round(5)[lambda s: s > 0].to_dict(),
    'units_dong_changes_across_waves': int((L.groupby('unit_id').adm_cd2.nunique() > 1).sum())}
# ---------------- 2. labels: spatial (used) vs PNU match
ADDR = re.compile(r'(?:동|가|리)\s*(산)?\s*(\d{1,4})(?:\s*-\s*(\d{1,4}))?(?!\d)')
def mkpnu(adm, addr):
    adm = str(adm).split('.')[0]
    if not isinstance(addr, str) or len(adm) != 10: return ''
    m = ADDR.search(addr)
    return '' if not m else adm + ('2' if m.group(1) else '1') + m.group(2).zfill(4) + (m.group(3) or '0').zfill(4)
recs = []
for s in glob.glob(os.path.join(floodx, 'fx_*', '*.shp')):
    fy = int(re.search(r'fx_(\d{4})', s).group(1))
    if fy not in WAVES + [2018, 2019]: continue
    g = gpd.read_file(s, ignore_geometry=True).dropna(axis=1, how='all')
    nm = g['F_DISA_NM'].astype(str) if 'F_DISA_NM' in g else pd.Series('', index=g.index)
    yr = nm.str.extract(r'^(20\d\d)\s*년')[0].astype(float).fillna(fy).astype(int)
    typ = g['TYPE'].astype(str) if 'TYPE' in g else pd.Series('NA', index=g.index)
    addr = g[[c for c in g.columns if c.startswith('피해위치')][0]] if any(c.startswith('피해위치') for c in g.columns) else g['F_ZONE_NM']
    dcol = [c for c in g.columns if c.startswith('피해일시')] or ['F_SAT_YMD']
    dt = g[dcol[0]].astype(str).str.replace(r'[^0-9]', '', regex=True).str[:8]
    pn = pd.Series([mkpnu(a, z) for a, z in zip(g.ADM_CD, addr)], index=g.index)
    recs.append(pd.DataFrame({'yr': yr, 'type': typ, 'date': dt, 'pnu': pn, 'addr_parsed': pn != ''}))
R = pd.concat(recs, ignore_index=True)
R['housing'] = (R['type'] == 'NA') | R['type'].str.contains('주택')
R.loc[(R.yr == 2025) & (R.date.str[:6] != '202508'), 'housing'] = False
lab = {}
for w in WAVES:
    sel = R[(R.yr == w) & R.housing]
    p_set = set(sel.pnu[sel.pnu != ''])
    pn_lab = U.pnu.isin(p_set)
    sp_lab = U[f'y{w}'] == 1
    lab[w] = {'records': len(sel), 'addr_parse_rate': round(float(sel.addr_parsed.mean()), 4),
              'spatial_pos': int(sp_lab.sum()), 'pnu_pos': int(pn_lab.sum()), 'both': int((sp_lab & pn_lab).sum()),
              'spatial_only': int((sp_lab & ~pn_lab).sum()), 'pnu_only': int((~sp_lab & pn_lab).sum())}
A['2_labels_spatial_vs_pnu'] = lab
# ---------------- 3. rain inputs
def read_rain(year, months):
    frames = []
    for zp in glob.glob(os.path.join(raw, 'seoul_rain_10min', f'*{year}*.zip')):
        with zipfile.ZipFile(zp) as z:
            for n in z.namelist():
                m = re.search(rf'{year}\D*?(\d{{1,2}})\D*\.csv$', n)
                if m and int(m.group(1)) in months: frames.append(pd.read_csv(io.BytesIO(z.read(n)), encoding='cp949'))
    for mth in months:
        for p in glob.glob(os.path.join(raw, 'seoul_rain_10min', f'*{year}년{mth:02d}월.csv')): frames.append(pd.read_csv(p, encoding='cp949'))
    df = pd.concat(frames, ignore_index=True)
    df['t'] = pd.to_datetime(df['자료수집 시각'].astype(str).str[:16], format='%Y-%m-%d %H:%M', errors='coerce')
    return df
win = json.load(open(os.path.join(P, 'wave_windows.json')))
rain = {}
for w in WAVES:
    t0 = pd.Timestamp(win[str(w)][0]) - pd.Timedelta(days=1); t1 = pd.Timestamp(win[str(w)][1]) + pd.Timedelta(days=2)
    df = read_rain(w, sorted(set(pd.date_range(t0, t1, freq='D').month)))
    e = df[(df.t >= t0) & (df.t < t1)]
    minute = e.t.dt.minute % 10
    dupl = int(e.duplicated(['강우량계 코드', 't']).sum())
    piv = e.drop_duplicates(['강우량계 코드', 't']).pivot_table(index='t', columns='강우량계 코드', values='10분우량', aggfunc='first')
    grid = pd.date_range(piv.index.min(), piv.index.max(), freq='10min')
    off = len(set(piv.index) - set(grid))
    miss = piv.reindex(grid).isna().mean()
    r60 = piv.reindex(grid).rolling(6, min_periods=6).sum().max()
    bad = miss[miss > 0.2]
    rain[w] = {'records': len(e), 'unparsed_time': int(df.t.isna().sum()), 'minute_mod10': minute.value_counts().to_dict(), 'dup_code_time': dupl,
               'off_grid_timestamps': off, 'gauges': int(piv.shape[1]), 'gauges_missing_gt20pct': {str(k): round(float(v), 3) for k, v in bad.items()},
               'max60_of_those': {str(k): float(r60[k]) for k in bad.index}, 'max60_median_all': float(r60.median()),
               'negative_values': int((e['10분우량'] < 0).sum()), 'max10': float(e['10분우량'].max())}
A['3_rain'] = rain
# ---------------- 4. building variables
px = pd.read_csv(os.path.join(itm, 'b2_proxy_buildings.csv'), dtype=str)
px = px[(px.P4 == 'True') & px.pnu.isin(set(U.pnu))]
for c in ['hhld', 'fmly', 'grnd', 'ugrnd']: px[c] = pd.to_numeric(px[c], errors='coerce')
px['purp2'] = px.purp.str[:2]
A['4_building'] = {
    'hhld_zero_share_by_purp': px.groupby('purp2').hhld.apply(lambda s: round(float((s.fillna(0) == 0).mean()), 3)).to_dict(),
    'fmly_zero_share_by_purp': px.groupby('purp2').fmly.apply(lambda s: round(float((s.fillna(0) == 0).mean()), 3)).to_dict(),
    'both_zero_share': round(float(((px.hhld.fillna(0) == 0) & (px.fmly.fillna(0) == 0)).mean()), 4),
    'both_positive_share': round(float(((px.hhld.fillna(0) > 0) & (px.fmly.fillna(0) > 0)).mean()), 4),
    'ugrnd_zero_share': round(float((px.ugrnd.fillna(0) == 0).mean()), 4),
    'bldg_age_q': L[L.wave == 2022].bldg_age.quantile([0, .01, .5, .99, 1]).to_dict(),
    'apr_year_lt_1900': int((pd.to_numeric(U.apr_max.str[:4], errors='coerce') < 1900).sum()),
    'grnd_q': L[L.wave == 2022].grnd.quantile([0, .5, .99, 1]).to_dict(), 'ugrnd_q': L[L.wave == 2022].ugrnd.quantile([0, .5, .99, 1]).to_dict(),
    'hhld_q': L[L.wave == 2022].hhld.quantile([0, .25, .5, .99, 1]).to_dict(), 'rel_elev_q': L[L.wave == 2022].rel_elev.quantile([0, .01, .5, .99, 1]).round(2).to_dict()}
# ---------------- 5. dong covariates
dl = L.groupby(['wave', 'adm_cd2'])[['p65', 'p1hh', 'pbasic']].first().reset_index()
rg = dl.groupby('wave')[['p65', 'p1hh', 'pbasic']].agg(['min', 'max']).round(4)
rg.columns = [f'{a}_{b}' for a, b in rg.columns]
A['5_dong'] = {'ranges': rg.to_dict(),
               'na_dongs': dl[dl[['p65', 'p1hh', 'pbasic']].isna().any(axis=1)].groupby('wave').adm_cd2.apply(list).to_dict(),
               'year_to_year_abs_change_p95': dl.sort_values('wave').groupby('adm_cd2')[['p65', 'p1hh', 'pbasic']].diff().abs().quantile(.95).round(4).to_dict()}
age = pd.read_csv(os.path.join(itm, 'dong_age_2022.csv'), dtype={'adm_cd': str})
A['5_dong']['age2022_pop_total_sum'] = int(age.pop_total.sum()); A['5_dong']['age2022_match'] = age['match'].value_counts().to_dict()
# ---------------- 6. spatial assignment
gis = pd.read_csv(os.path.join(P, 'gis_bldg_points.csv.gz'), dtype={'pnu': str})
nb = gis.groupby('pnu').size()
A['6_spatial'] = {'units_on_multi_gis_parcels': int(U.pnu.map(nb).gt(1).sum()), 'units_without_dong_dropped': int(U.adm_cd2.isna().sum())}
print(json.dumps(A, ensure_ascii=True, indent=1, default=str))
