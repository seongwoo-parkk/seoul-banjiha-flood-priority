// 자료 적재(DOM·Leaflet 없음). 데이터 계약 파일을 불러와 화면이 쓰는 Ctx로 묶는다.
// base는 state.resolveDataBase가 정한 폴더다(기본 'data/'. localhost에서만 `?data=/경로/`).
// 첫 화면 파일(meta·dong.geojson·gu.geojson·dong_table·records·story)은 함께 불러오고, 100m 칸과 구역 조건(cell_info)은
// 구를 고를 때 구별로 불러와 캐시한다.

const LEVELS = Array.from({ length: 23 }, (_, k) => 10 + 5 * k); // 계약 levels: 10, 15, …, 120
const CONTRACT = /^1\.\d+$/; // 계약 주판 1
const GU_CD = /^\d{5}$/;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * meta.json 점검. 오류가 있으면 화면을 그리지 않고 오류 띠를 띄운다. 경고는 띠만 띄운다.
 * @returns {{errors: string[], warnings: string[]}}
 */
export function checkMeta(meta) {
  const errors = [];
  const warnings = [];
  if (!isObj(meta)) return { errors: ['meta.json이 객체가 아니다(contract·levels를 읽을 수 없다).'], warnings };
  if (typeof meta.contract !== 'string' || !CONTRACT.test(meta.contract)) {
    errors.push(`자료 계약 판이 1.x가 아니다(contract ${JSON.stringify(meta.contract) ?? 'undefined'}).`);
  }
  const lv = meta.levels;
  if (!Array.isArray(lv) || lv.length !== LEVELS.length || !lv.every((v, k) => v === LEVELS[k])) {
    errors.push('강우 단계가 없거나 계약(10–120mm, 5mm 간격 23단계)과 다르다(levels).');
  }
  if (meta.synthetic === true) warnings.push('합성 자료(synthetic): 실제 자료가 아니다. 화면의 값은 시험용이다.');
  return { errors, warnings };
}

const NOT_FOUND = 404;

// HTTP 오류는 상태 코드를 status에 담아 던진다(선택 파일의 404만 '없음'으로 보기 위해).
async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw Object.assign(new Error(`${url}: HTTP ${res.status}`), { status: res.status });
  return res.json();
}

// 선택 파일: 404면 undefined, 그 밖의 실패(서버 오류·네트워크·깨진 JSON)는 그대로 던진다.
function getOptionalJson(url) {
  return getJson(url).catch((e) => {
    if (e.status === NOT_FOUND) return undefined;
    throw e;
  });
}

/**
 * 첫 화면 자료를 불러온다. 파일 하나라도 못 받으면 그 파일 이름과 상태 코드로 거부된다. indicators.json은 없어도 된다(404만).
 * @param {string} base 자료 폴더('/'로 끝난다)
 * @returns {Promise<{meta, geo, gu, dongs: Map<string, object>, geoCodes: Set<string>, records, story, indicators?,
 *   loadCells: (gu_cd: string) => Promise<object[]>, loadCellInfo: (gu_cd: string) => Promise<object | null>}>}
 */
export async function loadCore(base) {
  const [meta, geo, gu, table, records, story, indicators] = await Promise.all([
    getJson(`${base}meta.json`),
    getJson(`${base}dong.geojson`),
    getJson(`${base}gu.geojson`),
    getJson(`${base}dong_table.json`),
    getJson(`${base}records.json`),
    getJson(`${base}story.json`),
    getOptionalJson(`${base}indicators.json`),
  ]);
  const dongs = new Map((table.dongs ?? []).map((d) => [d.adm_cd2, d]));
  const geoCodes = new Set((geo.features ?? []).map((f) => f.properties?.adm_cd2));

  // 구별 파일 하나를 한 번만 받는 함수. 실패한 요청은 캐시에서 빼서 다시 시도할 수 있게 한다. 5자리가 아닌 구 코드는 받지 않고 거부한다.
  function perGu(folder, read) {
    const cache = new Map();
    return (gu_cd) => {
      if (typeof gu_cd !== 'string' || !GU_CD.test(gu_cd)) return Promise.reject(new RangeError(`bad gu code: ${gu_cd}`));
      if (!cache.has(gu_cd)) {
        const p = read(`${base}${folder}/${gu_cd}.json`);
        p.catch(() => cache.delete(gu_cd));
        cache.set(gu_cd, p);
      }
      return cache.get(gu_cd);
    };
  }

  // 100m 칸(cells/{gu}.json의 cells 배열)
  const loadCells = perGu('cells', (url) => getJson(url).then((doc) => doc.cells));
  // 구역 조건(cell_info/{gu}.json의 cells 맵 id → {road, bjd, units, elev_m, slope_deg, apr_year, grnd, units_mean, d1011_m}. Ruling 1).
  // 파일이 없으면(404) null이고 그 결과도 캐시한다. 그 밖의 실패(서버 오류·네트워크·깨진 JSON)는 거부한다
  const loadCellInfo = perGu('cell_info', (url) => getOptionalJson(url).then((doc) => (doc === undefined ? null : doc.cells)));

  return { meta, geo, gu, dongs, geoCodes, records, story, indicators, loadCells, loadCellInfo };
}
