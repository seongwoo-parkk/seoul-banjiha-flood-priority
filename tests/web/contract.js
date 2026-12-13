// 데이터 계약 v1.3 검증기. Part A가 쓴 web/data/와 합성 fixture를 같은 규칙(V1–V13)으로 본다.
// 계약 원문: 계획 "데이터 계약 v1.0" 절 + 쟁점 3(계약 1.1, evidence/e4.json 추가)
// + F10(계약 1.2, 칸 n_p4와 cell_info/<gu>.json 추가) + 구역 조건 몫(계약 1.3, cell_info 구역의 선택 키 why).
// 파일마다 contract는 "1.x"면 된다(꼴이 1.3에서 바뀌지 않은 파일은 1.2를 그대로 싣는다, export.contract_for).
// 오류 문자열은 규칙 번호로 시작한다. 빈 배열이면 통과다.
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const KB = 1000;
const MiB = 1024 * 1024;
const HARD_LIMIT = 25 * MiB; // V9: 모든 파일은 25 MiB 미만(Cloudflare Pages 파일당 한도)

const LEVELS = Array.from({ length: 23 }, (_, k) => 10 + 5 * k); // 10, 15, …, 120
const THRESHOLDS = { dong_min_p4: 30, cell_min_p4: 5, mask_min: 1, mask_max: 4 };
const PRESET_IDS = ['p2022', 'p2025'];
const FORBIDDEN_KEYS = new Set(['pnu', 'unit_id', 'x', 'y', 'yy', 'p_hat', 'prob', 'n_flood', 'expected', 'count']);
const CELL_KEYS = ['id', 'dong', 'll', 'idx', 'preset_idx', 'rain', 'n_p4'];
const CELL_ID = /^\d+00_\d+00$/;
// V13: cell_info/<gu>.json 칸 값 키(소재지 라벨·구역 조건). export.py CELL_INFO_KEYS와 같다.
const CELL_INFO_KEYS = ['road', 'bjd', 'units', 'elev_m', 'slope_deg', 'apr_year', 'grnd', 'units_mean', 'd1011_m'];
// V13 계약 1.3 선택 키: 구역 조건 몫 why = 6개 정수(구 평균 조건 대비 ln 값 × 100, 순서 why.WHY_ORDER). 파일 단위로 모든 구역에
// 있거나 모든 구역에 없다. why가 있는 파일은 contract 1.3 이상이다. -0은 쓰지 않는다
const CELL_INFO_WHY = 'why';
const WHY_LEN = 6;
const contractMinor = (c) => (typeof c === 'string' && /^1\.\d+$/.test(c) ? Number(c.slice(2)) : NaN);
// V13 소재지 라벨 꼴: src/floodrisk/course/address.py의 _ROAD·_BJD를 fullmatch로 쓰는 것과 같다(한글·숫자 낱말 하나)
const ROAD_LABEL = /^[가-힣0-9]+(로|길)$/;
const BJD_LABEL = /^[가-힣0-9]+(동|가)$/;
const APR_YEAR = [1900, 2026];
const NUMBER_TOKEN = /^\d+(-\d+)?(번지)?$/; // address.has_number_token과 같은 번지 숫자 토큰
const DONG_PROPS = ['adm_cd2', 'gu_cd', 'gu', 'dong'];
const SEOUL_DONGS = 426;
const FACT_KEYS = ['rec2025_total', 'forecast9_share_2025', 'top5_2022_rec2025', 'history_list_capture_2025',
  'eunpyeong_share_2025', 'forecast9_n_dong', 'forecast9_n_p4'];
const RECORD_FACTS = ['rec2025_total', 'top5_2022_rec2025']; // story.facts 중 기록 수(Task 13이 mask_value를 거친다)
const MASK = '1\u20134'; // "1–4", en dash U+2013
const HIDDEN = '가림';
const CURVE_POINTS = 21;

const CORE_FILES = ['meta.json', 'dong.geojson', 'gu.geojson', 'dong_table.json', 'records.json', 'story.json'];
const FINAL_FILES = ['evidence/e1.json', 'evidence/e2.json', 'evidence/e3.json', 'evidence/e4.json', 'evidence/e5.json',
  'evidence/e6.json', 'evidence/e7.json', 'indicators.json'];
const FIRST_SCREEN = CORE_FILES; // 첫 화면 적재: meta + dong.geojson + gu.geojson + dong_table + records + story

// 크기 예산(바이트, 1 KB = 1000 B). opts.budgets가 같은 키로 덮어쓴다.
// 파일 경로 키가 먼저이고, 없으면 'cells/*.json'·'cell_info/*.json'·'evidence/*.json' 묶음 키를 쓴다.
const BUDGETS = {
  'meta.json': 10 * KB,
  'dong.geojson': 300 * KB,
  'gu.geojson': 100 * KB,
  'dong_table.json': 250 * KB,
  'cells/*.json': 300 * KB,
  'cells_total': 4000 * KB,
  'cell_info/*.json': 200 * KB,
  'cell_info_total': 2500 * KB,
  'records.json': 60 * KB,
  'story.json': 10 * KB,
  'indicators.json': 20 * KB,
  'evidence/*.json': 100 * KB,
  '../assets/fig/*.png': 400 * KB,
  'first_screen': 700 * KB,
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const arr = (v) => (Array.isArray(v) ? v : []);
const sameSet = (a, b) => a.length === b.length && new Set(a).size === a.length && b.every((k) => a.includes(k));
const okRecord = (v) => v === 0 || (Number.isInteger(v) && v >= 5) || v === MASK || v === HIDDEN;
const showRecord = (v) => JSON.stringify(v);
const cellsMatch = (rel) => rel.match(/^cells\/([^/]+)\.json$/);
const cellInfoMatch = (rel) => rel.match(/^cell_info\/([^/]+)\.json$/);
const isEvidence = (rel) => /^evidence\/[^/]+\.json$/.test(rel);
const isCount = (v) => Number.isInteger(v) && v >= 0;
const hasNumberToken = (s) => s.split(/[\s()]+/).some((t) => t !== '' && NUMBER_TOKEN.test(t));

async function listFiles(root, sub = '') {
  const out = [];
  for (const e of await readdir(sub ? path.join(root, sub) : root, { withFileTypes: true })) {
    const rel = sub ? `${sub}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listFiles(root, rel)));
    else if (e.isFile()) out.push({ rel, size: (await stat(path.join(root, rel))).size });
  }
  return out.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
}

function budgetFor(rel, budgets) {
  if (Object.hasOwn(budgets, rel)) return budgets[rel];
  if (cellsMatch(rel)) return budgets['cells/*.json'];
  if (cellInfoMatch(rel)) return budgets['cell_info/*.json'];
  if (isEvidence(rel)) return budgets['evidence/*.json'];
  return undefined;
}

// V2: 객체 키만 본다(배열 원소는 키가 아니다). 어느 깊이든, GeoJSON properties 안도 포함한다.
function forbiddenPaths(node, where, out) {
  if (Array.isArray(node)) {
    node.forEach((v, i) => { if (v !== null && typeof v === 'object') forbiddenPaths(v, `${where}[${i}]`, out); });
  } else {
    for (const [k, v] of Object.entries(node)) {
      const p = where ? `${where}.${k}` : k;
      if (FORBIDDEN_KEYS.has(k)) out.push([k, p]);
      if (v !== null && typeof v === 'object') forbiddenPaths(v, p, out);
    }
  }
  return out;
}

// V5: idx 길이 23·유한 양수, preset_idx 키 = meta.presets id(V7이 PRESET_IDS와 같게 묶는다)·유한 양수.
function checkSeries(label, who, o, errs) {
  const { idx, preset_idx: pre } = o;
  if (!Array.isArray(idx) || idx.length !== LEVELS.length) {
    errs.push(`V5 ${label}: ${who} idx length ${Array.isArray(idx) ? idx.length : 'n/a'} ≠ ${LEVELS.length}`);
  } else if (!idx.every(isPos)) {
    errs.push(`V5 ${label}: ${who} idx has a value that is not finite positive`);
  }
  if (!isObj(pre) || !sameSet(Object.keys(pre), PRESET_IDS)) {
    errs.push(`V5 ${label}: ${who} preset_idx keys ${isObj(pre) ? Object.keys(pre).join(',') : 'n/a'} ≠ ${PRESET_IDS.join(',')}`);
  } else if (!Object.values(pre).every(isPos)) {
    errs.push(`V5 ${label}: ${who} preset_idx has a value that is not finite positive`);
  }
}

/**
 * @param {string} dir 계약 폴더(web/data/ 또는 fixture)
 * @param {{release?: 'trial'|'final', budgets?: Record<string, number>, requireWhy?: boolean}} [opts]
 *   requireWhy: 모든 cell_info 파일에 why가 있어야 한다(실자료 시험)
 * @returns {Promise<string[]>} 규칙 위반 목록(빈 배열 = 통과)
 */
export async function validateDataDir(dir, opts = {}) {
  const root = path.resolve(dir);
  const webRoot = path.dirname(root); // figures[].src는 web/(계약 폴더의 부모) 기준 상대 경로다
  const release = opts.release || undefined;
  const requireWhy = opts.requireWhy === true;
  const budgets = { ...BUDGETS, ...(opts.budgets ?? {}) };
  const errs = [];

  let files;
  try {
    files = await listFiles(root);
  } catch (e) {
    return [`V10 ${dir}: cannot read data directory (${e.code ?? e.message})`];
  }
  const present = new Set(files.map((f) => f.rel));

  // V9: 파일별 예산, 칸 합계, cell_info 합계, 첫 화면 합계, 모든 파일 25 MiB 미만
  let cellsTotal = 0;
  let cellInfoTotal = 0;
  let firstScreen = 0;
  for (const { rel, size } of files) {
    if (size >= HARD_LIMIT) errs.push(`V9 ${rel}: ${size} bytes, not under 25 MiB`);
    const b = budgetFor(rel, budgets);
    if (b !== undefined && size > b) errs.push(`V9 ${rel}: ${size} bytes > budget ${b}`);
    if (cellsMatch(rel)) cellsTotal += size;
    if (cellInfoMatch(rel)) cellInfoTotal += size;
    if (FIRST_SCREEN.includes(rel)) firstScreen += size;
  }
  if (cellsTotal > budgets.cells_total) errs.push(`V9 cells: total ${cellsTotal} bytes > budget ${budgets.cells_total}`);
  if (cellInfoTotal > budgets.cell_info_total) {
    errs.push(`V9 cell_info: total ${cellInfoTotal} bytes > budget ${budgets.cell_info_total}`);
  }
  if (firstScreen > budgets.first_screen) errs.push(`V9 first screen: total ${firstScreen} bytes > budget ${budgets.first_screen}`);

  // V1(UTF-8 JSON, contract "1.x")·V2(금지 키): 모든 .json·.geojson
  const docs = new Map();
  for (const { rel } of files) {
    if (!/\.(geo)?json$/.test(rel)) continue;
    let text = await readFile(path.join(root, rel), 'utf8');
    if (text.charCodeAt(0) === 0xfeff) {
      errs.push(`V1 ${rel}: starts with a UTF-8 BOM`);
      text = text.slice(1);
    }
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      errs.push(`V1 ${rel}: invalid JSON (${e.message})`);
      continue;
    }
    if (!isObj(doc)) {
      errs.push(`V1 ${rel}: top level is not an object`);
      continue;
    }
    if (typeof doc.contract !== 'string' || !/^1\.\d+$/.test(doc.contract)) {
      errs.push(`V1 ${rel}: contract ${JSON.stringify(doc.contract)} is not "1.x"`);
    }
    for (const [k, p] of forbiddenPaths(doc, '', [])) errs.push(`V2 ${rel}: forbidden key "${k}" at ${p}`);
    docs.set(rel, doc);
  }

  const meta = docs.get('meta.json');
  const dt = docs.get('dong_table.json');
  const rec = docs.get('records.json');
  const story = docs.get('story.json');
  const geo = docs.get('dong.geojson');

  // V7: levels·thresholds·presets id
  if (meta) {
    const lv = meta.levels;
    if (!Array.isArray(lv) || lv.length !== LEVELS.length || !lv.every((v, k) => v === LEVELS[k])) {
      errs.push('V7 meta: levels ≠ 10, 15, …, 120 (23 values)');
    }
    const th = meta.thresholds;
    if (!isObj(th) || !sameSet(Object.keys(th), Object.keys(THRESHOLDS)) ||
        !Object.entries(THRESHOLDS).every(([k, v]) => th[k] === v)) {
      errs.push(`V7 meta: thresholds ${JSON.stringify(th)} ≠ ${JSON.stringify(THRESHOLDS)}`);
    }
    const ids = Array.isArray(meta.presets) ? meta.presets.map((p) => p?.id) : null;
    if (!ids || !sameSet(ids, PRESET_IDS)) errs.push(`V7 meta: presets id ${JSON.stringify(ids)} ≠ ${JSON.stringify(PRESET_IDS)}`);
  }

  // V3: 동 n_p4 ≥ 30 정수, records.dong 키 ⊆ dong_table 동. V5: 동 idx·preset_idx
  const dongGu = new Map();
  const dongs = Array.isArray(dt?.dongs) ? dt.dongs : null;
  if (dt && !dongs) errs.push('V3 dong_table: dongs is not an array');
  for (const d of dongs ?? []) {
    if (!isObj(d)) {
      errs.push(`V3 dong_table: entry ${JSON.stringify(d)} is not an object`);
      continue;
    }
    const id = d.adm_cd2;
    if (!Number.isInteger(d.n_p4)) errs.push(`V3 dong_table: ${id} n_p4 ${JSON.stringify(d.n_p4)} is not an integer`);
    else if (d.n_p4 < THRESHOLDS.dong_min_p4) errs.push(`V3 dong_table: ${id} n_p4 < ${THRESHOLDS.dong_min_p4}`);
    dongGu.set(id, d.gu_cd);
    checkSeries('dong_table', id, d, errs);
  }
  if (dongs && isObj(rec?.dong)) {
    for (const k of Object.keys(rec.dong)) if (!dongGu.has(k)) errs.push(`V3 records: dong ${k} not in dong_table`);
  }

  // V4: 칸 키·id 형식·n_p4(정수 ≥ 5)·동 소속·파일명 구. V5: 칸 idx·preset_idx
  const cellIds = new Map(); // gu → 칸 id 목록(V13)
  for (const [rel, doc] of docs) {
    const m = cellsMatch(rel);
    if (!m) continue;
    const gu = m[1];
    const label = `cells/${gu}`;
    if (doc.gu_cd !== gu) errs.push(`V4 ${label}: gu_cd ${JSON.stringify(doc.gu_cd)} ≠ file name ${gu}`);
    if (!Array.isArray(doc.cells)) {
      errs.push(`V4 ${label}: cells is not an array`);
      continue;
    }
    cellIds.set(gu, doc.cells.map((c) => c?.id));
    for (const c of doc.cells) {
      if (!isObj(c)) {
        errs.push(`V4 ${label}: cell ${JSON.stringify(c)} is not an object`);
        continue;
      }
      const who = `cell ${c.id}`;
      const keys = Object.keys(c);
      if (!sameSet(keys, CELL_KEYS)) errs.push(`V4 ${label}: ${who} keys {${keys.join(',')}} ≠ {${CELL_KEYS.join(',')}}`);
      if (typeof c.id !== 'string' || !CELL_ID.test(c.id)) errs.push(`V4 ${label}: ${who} id does not match ${CELL_ID.source}`);
      if (Object.hasOwn(c, 'n_p4') && !(Number.isInteger(c.n_p4) && c.n_p4 >= THRESHOLDS.cell_min_p4)) {
        errs.push(`V4 ${label}: ${who} n_p4 ${JSON.stringify(c.n_p4)} is not an integer ≥ ${THRESHOLDS.cell_min_p4}`);
      }
      if (dongs) {
        if (!dongGu.has(c.dong)) errs.push(`V4 ${label}: ${who} dong ${c.dong} not in dong_table`);
        else if (dongGu.get(c.dong) !== gu) errs.push(`V4 ${label}: ${who} dong ${c.dong} is in gu ${dongGu.get(c.dong)}, not ${gu}`);
      }
      checkSeries(label, who, c, errs);
    }
  }

  // V6: 기록 값은 0 | 5 이상 정수 | "1–4" | "가림"
  if (rec) {
    for (const group of ['dong', 'gu']) {
      if (!isObj(rec[group])) {
        errs.push(`V6 records: ${group} is not an object`);
        continue;
      }
      for (const [k, waves] of Object.entries(rec[group])) {
        if (!isObj(waves)) {
          errs.push(`V6 records: ${group} ${k} is not an object`);
          continue;
        }
        for (const [w, v] of Object.entries(waves)) {
          if (!okRecord(v)) errs.push(`V6 records: ${group} ${k} ${w} value ${showRecord(v)} is not 0, ≥5, "${MASK}" or "${HIDDEN}"`);
        }
      }
    }
    if (!isObj(rec.seoul)) errs.push('V6 records: seoul is not an object');
    else {
      for (const [w, v] of Object.entries(rec.seoul)) {
        if (!okRecord(v)) errs.push(`V6 records: seoul ${w} value ${showRecord(v)} is not 0, ≥5, "${MASK}" or "${HIDDEN}"`);
      }
    }
  }
  if (isObj(story?.facts)) {
    for (const k of RECORD_FACTS) {
      if (Object.hasOwn(story.facts, k) && !okRecord(story.facts[k])) {
        errs.push(`V6 story: facts.${k} value ${showRecord(story.facts[k])} is not 0, ≥5, "${MASK}" or "${HIDDEN}"`);
      }
    }
  }

  // V8: 동 경계 속성 키, 합성이 아니면 426개
  if (geo) {
    const feats = Array.isArray(geo.features) ? geo.features : null;
    if (!feats) errs.push('V8 dong.geojson: features is not an array');
    for (const f of feats ?? []) {
      const keys = isObj(f?.properties) ? Object.keys(f.properties) : [];
      if (!sameSet(keys, DONG_PROPS)) {
        errs.push(`V8 dong.geojson: feature ${f?.properties?.adm_cd2} properties {${keys.join(',')}} ≠ {${DONG_PROPS.join(',')}}`);
      }
    }
    if (feats && meta?.synthetic !== true && feats.length !== SEOUL_DONGS) {
      errs.push(`V8 dong.geojson: ${feats.length} features ≠ ${SEOUL_DONGS} (not synthetic)`);
    }
  }

  // V10: 필수 파일, 배포판(trial·final)은 합성 금지, final은 evidence 일곱 파일(e1–e7)과 indicators.json
  if (release !== undefined && release !== 'trial' && release !== 'final') {
    errs.push(`V10 release ${JSON.stringify(release)} is not "trial" or "final"`);
  }
  for (const f of CORE_FILES) if (!present.has(f)) errs.push(`V10 missing ${f}`);
  if ((release === 'trial' || release === 'final') && meta && meta.synthetic !== false) {
    errs.push(`V10 meta: synthetic is ${JSON.stringify(meta.synthetic)}, must be false for release ${release}`);
  }
  if (release === 'final') {
    for (const f of FINAL_FILES) if (!present.has(f)) errs.push(`V10 release final: missing ${f}`);
  }

  // V11: 곡선 21점(x = 0, 0.05, …, 1), figures[].src 파일이 web/ 안에 있다(그림 400 KB 예산은 V9)
  for (const [rel, doc] of docs) {
    if (!isEvidence(rel)) continue;
    const label = rel.replace(/\.json$/, '');
    for (const c of arr(doc.curves)) {
      for (const s of arr(c?.series)) {
        const pts = s?.points;
        const ok = Array.isArray(pts) && pts.length === CURVE_POINTS && pts.every((p, i) => Array.isArray(p) && p.length === 2 &&
          typeof p[0] === 'number' && Math.abs(p[0] - i / (CURVE_POINTS - 1)) < 1e-9 && typeof p[1] === 'number' && Number.isFinite(p[1]));
        if (!ok) errs.push(`V11 ${label}: curve ${c?.id} series ${s?.label} is not 21 [x, y] points with x = 0, 0.05, …, 1`);
      }
    }
    for (const fig of arr(doc.figures)) {
      const src = fig?.src;
      const relative = typeof src === 'string' && src !== '' && !/^[a-z][a-z0-9+.-]*:/i.test(src) && !path.isAbsolute(src);
      const file = relative ? path.resolve(webRoot, src) : null;
      const st = file && file.startsWith(webRoot + path.sep) ? await stat(file).catch(() => null) : null;
      if (!st?.isFile()) {
        errs.push(`V11 ${label}: figure src ${JSON.stringify(src)} is not a file inside web/`);
        continue;
      }
      const b = budgets['../assets/fig/*.png'];
      if (st.size > b) errs.push(`V9 ${label}: figure ${src} ${st.size} bytes > budget ${b}`);
    }
  }

  // V12: story.facts 일곱 키
  if (story) {
    const missing = FACT_KEYS.filter((k) => !isObj(story.facts) || !Object.hasOwn(story.facts, k));
    if (missing.length) errs.push(`V12 story: facts missing ${missing.join(', ')}`);
  }

  // V13: cells/<gu>.json마다 cell_info/<gu>.json. 칸 id 집합이 같고, 값 키는 정확히 CELL_INFO_KEYS(+ 선택 키 why)다.
  // road: null 또는 ROAD_LABEL 전체 일치이고 번지 숫자 토큰 없음, bjd: null 또는 BJD_LABEL 전체 일치, units·grnd·units_mean: 0 이상 정수,
  // elev_m: 정수, slope_deg: 0 이상, apr_year: 1900–2026 정수, d1011_m: 0 이상 10의 배수,
  // why(계약 1.3): 파일 안 모든 구역에 있거나 모두 없음, 길이 6 정수 배열(-0 없음), 있으면 파일 contract 1.3 이상
  for (const gu of cellIds.keys()) {
    if (!present.has(`cell_info/${gu}.json`)) errs.push(`V13 cells/${gu}: missing cell_info/${gu}.json`);
  }
  for (const [rel, doc] of docs) {
    const m = cellInfoMatch(rel);
    if (!m) continue;
    const gu = m[1];
    const label = `cell_info/${gu}`;
    if (doc.gu_cd !== gu) errs.push(`V13 ${label}: gu_cd ${JSON.stringify(doc.gu_cd)} ≠ file name ${gu}`);
    if (!isObj(doc.cells)) {
      errs.push(`V13 ${label}: cells is not an object`);
      continue;
    }
    const ids = Object.keys(doc.cells);
    if (!cellIds.has(gu)) errs.push(`V13 ${label}: no cells/${gu}.json`);
    else if (!sameSet(ids, cellIds.get(gu))) errs.push(`V13 ${label}: ids differ from cells/${gu}.json`);
    const nWhy = Object.values(doc.cells).filter((v) => isObj(v) && Object.hasOwn(v, CELL_INFO_WHY)).length;
    if (nWhy > 0 && nWhy < ids.length) errs.push(`V13 ${label}: why on ${nWhy} of ${ids.length} cells (all or none per file)`);
    if (nWhy > 0 && !(contractMinor(doc.contract) >= 3)) {
      errs.push(`V13 ${label}: why needs contract ≥ 1.3, got ${JSON.stringify(doc.contract)}`);
    }
    if (requireWhy && nWhy === 0 && ids.length > 0) errs.push(`V13 ${label}: why missing (required)`);
    for (const [id, v] of Object.entries(doc.cells)) {
      const who = `cell ${id}`;
      if (!isObj(v)) {
        errs.push(`V13 ${label}: ${who} is not an object`);
        continue;
      }
      const keys = Object.keys(v);
      if (!sameSet(keys.filter((k) => k !== CELL_INFO_WHY), CELL_INFO_KEYS)) {
        errs.push(`V13 ${label}: ${who} keys {${keys.join(',')}} ≠ {${CELL_INFO_KEYS.join(',')}} (+ optional ${CELL_INFO_WHY})`);
      }
      const bad = (k) => errs.push(`V13 ${label}: ${who} ${k} ${JSON.stringify(v[k])} is out of contract`);
      if (v.road !== null && !(typeof v.road === 'string' && ROAD_LABEL.test(v.road) && !hasNumberToken(v.road))) bad('road');
      if (v.bjd !== null && !(typeof v.bjd === 'string' && BJD_LABEL.test(v.bjd))) bad('bjd');
      for (const k of ['units', 'grnd', 'units_mean']) if (!isCount(v[k])) bad(k);
      if (!Number.isInteger(v.elev_m)) bad('elev_m');
      if (!(typeof v.slope_deg === 'number' && Number.isFinite(v.slope_deg) && v.slope_deg >= 0)) bad('slope_deg');
      if (!(Number.isInteger(v.apr_year) && v.apr_year >= APR_YEAR[0] && v.apr_year <= APR_YEAR[1])) bad('apr_year');
      if (!(isCount(v.d1011_m) && v.d1011_m % 10 === 0)) bad('d1011_m');
      if (Object.hasOwn(v, CELL_INFO_WHY) && !(Array.isArray(v.why) && v.why.length === WHY_LEN &&
          v.why.every((x) => Number.isInteger(x) && !Object.is(x, -0)))) bad(CELL_INFO_WHY);
    }
  }

  return errs;
}
