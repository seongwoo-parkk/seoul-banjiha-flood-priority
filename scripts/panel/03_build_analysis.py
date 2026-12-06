"""Long panel (unit x wave) for the 3-level model: rain (IDW of gauge max-60min within wave window),
topography (FABDEM rel_elev of the 100 m cell), building attributes, dong covariates (p65, p1hh, pbasic).
Writes panel_long.csv.gz (unit_id only, no PNU) + unit_key.csv.gz (unit_id<->pnu, internal). Aggregates printed."""
import sys, os, re, io, glob, json, zipfile
import numpy as np, pandas as pd, geopandas as gpd
pd.options.future.infer_string = False
root, outdir = sys.argv[1], sys.argv[2]
raw = os.path.join(root, 'data', 'raw'); itm = os.path.join(root, r'data\interim\prototype_2026-11-21')
WAVES = [2020, 2022, 2023, 2024, 2025]
out = {}
U = pd.read_csv(os.path.join(outdir, 'panel_base_P4.csv.gz'), dtype={'pnu': str, 'adm_cd': str, 'adm_cd2': str, 'sgg': str, 'apr_min': str, 'apr_max': str, 'purp': str})
U = U[U.balanced & U.adm_cd2.notna()].reset_index(drop=True)
# [audit 2026-11-24] invalid approval dates (00000000, 0987xxxx, 1006xxxx, 11111111 ...) passed the string filter; zero above-ground floors
apr_y = pd.to_numeric(U.apr_max.str[:4], errors='coerce')
bad_apr = ~(U.apr_max.str.len() == 8) | (apr_y < 1900) | apr_y.isna()
bad_grnd = U.grnd_max.fillna(0) <= 0
out['excluded_bad_apr'] = int(bad_apr.sum()); out['excluded_grnd0'] = int((bad_grnd & ~bad_apr).sum())
U = U[~bad_apr & ~bad_grnd].reset_index(drop=True)
# [audit] dwelling units = hhld (공동주택 세대) + fmly (단독·다가구 가구); hhld alone is 0 for 99.6% of 단독 P4 buildings
px = pd.read_csv(os.path.join(itm, 'b2_proxy_buildings.csv'), dtype=str, usecols=['pnu', 'P4', 'hhld', 'fmly'])
px = px[(px.P4 == 'True') & px.pnu.isin(set(U.pnu))]
px['units'] = pd.to_numeric(px.hhld, errors='coerce').fillna(0) + pd.to_numeric(px.fmly, errors='coerce').fillna(0)
U['units'] = U.pnu.map(px.groupby('pnu').units.sum()).fillna(0)
out['units_zero_share'] = round(float((U.units == 0).mean()), 4)
U['unit_id'] = np.arange(1, len(U) + 1)
out['units'] = len(U)
win = json.load(open(os.path.join(outdir, 'wave_windows.json')))
# ---------------- rain
def read_rain(year, months):
    frames = []
    for zp in glob.glob(os.path.join(raw, 'seoul_rain_10min', f'*{year}*.zip')):
        with zipfile.ZipFile(zp) as z:
            for n in z.namelist():
                m = re.search(rf'{year}\D*?(\d{{1,2}})\D*\.csv$', n)
                if m and int(m.group(1)) in months:
                    frames.append(pd.read_csv(io.BytesIO(z.read(n)), encoding='cp949'))
    for mth in months:
        for p in glob.glob(os.path.join(raw, 'seoul_rain_10min', f'*{year}년{mth:02d}월.csv')):
            frames.append(pd.read_csv(p, encoding='cp949'))
    df = pd.concat(frames, ignore_index=True)
    df['t'] = pd.to_datetime(df['자료수집 시각'].astype(str).str[:16], format='%Y-%m-%d %H:%M', errors='coerce')
    return df.dropna(subset=['t']).drop_duplicates(['강우량계 코드', 't'])
stn_zip = glob.glob(os.path.join(raw, 'seoul_rain_gauge', '*.zip'))[0]
stn = gpd.read_file(f'zip://{stn_zip}', encoding='cp949').set_crs(5181, allow_override=True).to_crs(5179)
stn['code'] = stn.GAUGE_CODE.astype('int64')
ux, uy = U.x.to_numpy(float), U.y.to_numpy(float)
def idw(vals):
    v = stn.code.map(vals); ok = v.notna().to_numpy()
    sx, sy, sv = stn.geometry.x.to_numpy()[ok], stn.geometry.y.to_numpy()[ok], v.to_numpy(float)[ok]
    res = np.empty(len(ux))
    for i in range(0, len(ux), 20000):
        d2 = (ux[i:i+20000, None] - sx[None]) ** 2 + (uy[i:i+20000, None] - sy[None]) ** 2
        w = 1.0 / np.maximum(d2, 1e-6); res[i:i+20000] = (w * sv).sum(1) / w.sum(1)
    return res, int(ok.sum())
rain = {}; rstat = {}
for w in WAVES:
    t0 = pd.Timestamp(win[str(w)][0]) - pd.Timedelta(days=1); t1 = pd.Timestamp(win[str(w)][1]) + pd.Timedelta(days=2)
    months = sorted(set(pd.date_range(t0, t1, freq='D').month))
    df = read_rain(w, months)
    e = df[(df.t >= t0) & (df.t < t1)]
    piv = e.pivot_table(index='t', columns='강우량계 코드', values='10분우량', aggfunc='first')
    piv = piv.reindex(pd.date_range(piv.index.min(), piv.index.max(), freq='10min'))
    # [audit] isolated 10-min spikes: >=20 mm with ~0 in the slots before/after and in the 5 nearest gauges -> NaN;
    # a gauge with >=3 such spikes in the window is treated as faulty for that wave; gauges missing >20% of slots are dropped
    loc = stn.set_index('code').geometry
    codes = [c for c in piv.columns if c in loc.index]
    near = {c: sorted(codes, key=lambda k: loc[c].distance(loc[k]))[1:6] for c in codes}
    spikes = {}
    for c in codes:
        s = piv[c]; prv = s.shift(1).fillna(0); nxt = s.shift(-1).fillna(0); nb = piv[near[c]].median(axis=1)
        m = (s >= 20) & (prv < 1) & (nxt < 1) & (nb < 0.2 * s)
        if m.any(): spikes[int(c)] = int(m.sum()); piv.loc[m, c] = np.nan
    faulty = [c for c, k in spikes.items() if k >= 3]
    miss = piv.isna().mean()
    drop = sorted(set(faulty) | set(int(c) for c in miss[miss > 0.2].index))
    piv = piv.drop(columns=[c for c in piv.columns if int(c) in drop])
    r60 = piv.rolling(6, min_periods=6).sum()
    mx = r60.max(); tot = piv.sum(min_count=1)
    v60, n60 = idw(mx); vtot, _ = idw(tot)
    rain[w] = (v60, vtot)
    rstat[w] = {'window': [str(t0.date()), str((t1 - pd.Timedelta(days=1)).date())], 'gauges_data': int(piv.shape[1] + len(drop)), 'gauges_used': n60,
                'spikes_removed': spikes, 'gauges_dropped': drop,
                'gauge_max60_q': mx.quantile([0, .5, 1]).round(1).to_dict(), 'unit_rain60_q': pd.Series(v60).quantile([0, .5, .9, 1]).round(1).to_dict(),
                'missing_share_max_kept': round(float(piv.isna().mean().max()), 3)}
out['rain'] = rstat
# ---------------- topography
fab = pd.read_csv(os.path.join(itm, 'dem_fab_cellstats.csv'))
cid = (np.floor(U.x / 100) * 100).astype(int).astype(str) + '_' + (np.floor(U.y / 100) * 100).astype(int).astype(str)
U['rel_elev'] = cid.map(fab.set_index('cell_id').rel_elev); U['dem'] = cid.map(fab.set_index('cell_id').dem_mean)
out['rel_elev_missing'] = int(U.rel_elev.isna().sum())
# ---------------- dong covariates
def norm(s):
    s = str(s).strip().replace('·', '.').replace(' ', '')
    return re.sub(r'제(\d)', r'\1', s)
# later names -> ver20220701 names. [audit] 상일제1·2동 already exist in ver20220701 (codes 1174052500/600), so no 상일 mapping
XW = {'개포3동': '일원2동', '신설동': '용신동', '용두동': '용신동'}
U['dong'] = U.adm_nm.astype(str).str.split().str[-1].map(norm)
U['gu'] = U.sggnm.astype(str)
dkey = U[['adm_cd2', 'gu', 'dong']].drop_duplicates()
def to_key(df, gu_col, dong_col, code_col=None):
    df = df.copy(); df['dong_n'] = df[dong_col].map(norm).replace({k: v for k, v in XW.items()})
    df['gu'] = df[gu_col].astype(str).str.strip()
    m = df.merge(dkey, left_on=['gu', 'dong_n'], right_on=['gu', 'dong'], how='left')
    if code_col is not None:
        bycode = df[code_col].astype(str).str[:10].map(dkey.set_index('adm_cd2').index.to_series())
        m['adm_cd2'] = m['adm_cd2'].fillna(pd.Series(bycode.values, index=m.index))
    return m
def agg_rate(m, num, den):
    g = m.dropna(subset=['adm_cd2']).groupby('adm_cd2')[[num, den]].sum(min_count=1)
    return (g[num] / g[den]).rename(None), g[den]
dv = {}
AGE = {2020: 'dong_age_2022.csv', 2022: 'dong_age_2022.csv', 2023: 'dong_age_202204.csv', 2024: 'dong_age_202404.csv', 2025: 'dong_age_202504.csv'}
HH = {2020: '20220228', 2022: '20220731', 2023: '20230630', 2024: '20240630', 2025: '20250731'}
BL = {2020: '2020', 2022: '2021', 2023: '2022', 2024: '2023', 2025: '2024'}
bl_path = glob.glob(os.path.join(raw, 'seoul_basic_livelihood', '*.csv'))[0]
blr = pd.read_csv(bl_path, encoding='utf-8-sig', header=None, skiprows=3, dtype=str)
yrs = pd.read_csv(bl_path, encoding='utf-8-sig', header=None, nrows=1, dtype=str).iloc[0].tolist()
blr.columns = ['gu', 'dong'] + [f'{y}_{k}' for y, k in zip(yrs[2:], ['hh', 'pp'] * 6)]
blr['gu'] = blr.gu.ffill()
blr = blr[(blr.dong != '소계') & (blr.gu != '합계') & (blr.gu != '본청')]
cov = {}
for w in WAVES:
    a = pd.read_csv(os.path.join(itm, AGE[w]), dtype={'adm_cd': str})
    am = to_key(a, 'gu_nm', 'adm_nm', 'adm_cd')
    p65, pop = agg_rate(am, 'pop_65plus', 'pop_total')
    h = pd.read_csv(glob.glob(os.path.join(raw, 'mois_household_size', f'*_{HH[w]}.csv'))[0], encoding='cp949', dtype={'행정기관코드': str})
    h = h[h['시도명'] == '서울특별시']
    hm = to_key(h, '시군구명', '읍면동명', '행정기관코드')
    p1, _ = agg_rate(hm, '1인세대', '전체세대수')
    b = blr[['gu', 'dong', f'{BL[w]}_pp']].copy(); b['pp'] = pd.to_numeric(b[f'{BL[w]}_pp'].str.replace(',', ''), errors='coerce')
    bm = to_key(b, 'gu', 'dong')
    bp = bm.dropna(subset=['adm_cd2']).groupby('adm_cd2').pp.sum(min_count=1)
    # [audit] years that still report the undivided 상일동: give both 상일제1·2동 the undivided rate
    sp = ['1174052500', '1174052600']
    whole = b.loc[(b.gu == '강동구') & (b.dong.map(norm) == '상일동'), 'pp'].sum(min_count=1)
    if pd.notna(whole) and bp.reindex(sp).isna().all() and pop.reindex(sp).notna().all():
        for c in sp: bp.loc[c] = whole * pop[c] / pop.reindex(sp).sum()
    pb = bp / pop
    cov[w] = pd.DataFrame({'p65': p65, 'p1hh': p1, 'pbasic': pb})
    out[f'dong_cov_{w}'] = {'dongs_in_panel': int(dkey.adm_cd2.nunique()), 'p65_ok': int(cov[w].p65.reindex(dkey.adm_cd2).notna().sum()),
                           'p1hh_ok': int(cov[w].p1hh.reindex(dkey.adm_cd2).notna().sum()), 'pbasic_ok': int(cov[w].pbasic.reindex(dkey.adm_cd2).notna().sum()),
                           'unmatched_bl_names': ascii(bm[bm.adm_cd2.isna()][['gu', 'dong_n']].head(8).values.tolist()), 'n_unmatched_bl': int(bm.adm_cd2.isna().sum())}
# ---------------- long panel
rows = []
for w in WAVES:
    d = pd.DataFrame({'unit_id': U.unit_id, 'wave': w, 'y': U[f'y{w}'].astype(int), 'rain60': rain[w][0].round(2), 'raintot': rain[w][1].round(1),
                      'rel_elev': U.rel_elev.round(2), 'dem': U.dem.round(1),
                      'bldg_age': w - pd.to_numeric(U.apr_max.str[:4], errors='coerce'), 'n_p4': U.n_p4, 'grnd': U.grnd_max, 'ugrnd': U.ugrnd_max,
                      'hhld': U.hhld, 'units': U.units, 'purp': U.purp, 'foot_area': U.area, 'adm_cd2': U.adm_cd2, 'gu': U.gu, 'sgg': U.sgg})
    c = cov[w].reindex(U.adm_cd2.values).reset_index(drop=True)
    d = pd.concat([d.reset_index(drop=True), c.round(5)], axis=1)
    rows.append(d)
L = pd.concat(rows, ignore_index=True)
L.to_csv(os.path.join(outdir, 'panel_long.csv.gz'), index=False, compression='gzip', encoding='utf-8')
U[['unit_id', 'pnu']].to_csv(os.path.join(outdir, 'unit_key.csv.gz'), index=False, compression='gzip')
out['long_rows'] = len(L); out['y_by_wave'] = L.groupby('wave').y.sum().to_dict()
out['na_share'] = L.isna().mean().round(4)[lambda s: s > 0].to_dict()
dl = L.groupby(['wave', 'adm_cd2'])[['p65', 'p1hh', 'pbasic']].first()
out['dong_cov_corr'] = dl.corr().round(3).to_dict()
out['rain60_y_corr_by_wave'] = {int(w): round(float(g.rain60.corr(g.y)), 3) for w, g in L.groupby('wave')}
print(json.dumps(out, ensure_ascii=True, indent=1, default=str))
