// 기상청 예보 강우(순수 모듈, DOM·Leaflet 없음). 담당자 탭 강우 시나리오 "기상청 예보"·"예보 가정(시연)"이 쓴다.
// - 서버(functions/api/forecast.js)의 격자 묶음 16개를 동시에 받아 합친다. 서버 응답에는 위경도가 없으므로 web/data/kma_grids.json의
//   격자 중심(coords)과 (nx, ny)로 결합한다. 묶음 하나라도 실패하거나, 좌표 없는 격자·빠진 격자·숫자가 아닌 값이 있으면 전체 실패(닫힌 쪽).
// - 같은 서버 주소는 페이지 안에서 10분 동안 한 번만 받는다(서버 응답 Cache-Control max-age=600과 같은 길이). 실패는 60초 동안 같은 실패로
//   다시 쓰고 그 뒤 다시 받는다(최종 수정 D2).
// - 시간 제한(12-13 rf-review I1, 기본 화면이 예보를 기다리게 되어): 단기예보 묶음 16개 전체 10초, 중기예보 3초. 넘으면 요청을 끊고
//   "예보 서버 응답 시간 초과"로 실패한다(위 60초 실패 기억도 같다)
// - 100m 구역 강우 = 격자 중심 32개 모두의 거리 제곱 역가중(IDW, p = 2). 거리는 geo.distKm(위도 보정 등장방형). 결과는 격자 값 범위 안(Ruling 11).
// - 권고 단계(설계 6.7, 최종 수정 A Ruling 22): 구를 덮는 예보 격자(구 안 구역마다 가장 가까운 격자)의 원 예보값 최대 M < 30 평상,
//   30 ≤ M < 50 사전 연락 권고(제안 범위 10%), M ≥ 50 사전 점검·연락 권고(20%). 보간값은 구 안 순위에만 쓴다(view_scenario.applyForecast).
// - 시각 nowKst = 한국 벽시계 시각을 UTC 필드에 담은 Date(kstOf). 서버(functions/_lib/kma.js)와 같은 약속이다.
// 실패 이유(ForecastError.reason)는 화면 상태 줄 "예보를 불러오지 못했습니다(이유)"에 그대로 들어가므로 쉬운 우리말 고정 문장만 쓴다.
import { distKm } from './geo.js';
import { isContractRecord } from './format.js';

export const FORECAST_PARTS = 16;
// 브라우저 쪽 시간 제한(12-13 rf-review I1): 단기예보 묶음 16개 전체 10초, 중기예보 3초. 넘으면 요청을 끊고(AbortController) 실패(REASON.timeout)
export const FORECAST_TIMEOUT_MS = 10 * 1000;
export const MIDTERM_TIMEOUT_MS = 3 * 1000;
const REUSE_MS = 10 * 60 * 1000;
const FAIL_KEEP_MS = 60 * 1000;
const IDW_P = 2;
const SAME_POINT_KM = 1e-9;
const MODES = ['h24', 'all'];
const ASSUME_RAW = Object.freeze({ 40: '30.0~50.0mm', 60: '50.0mm 이상' });   // 예보 가정(시연) 값 = 기상청 30mm 이상 두 구간의 변환값
const ASSUME_DAYS = 2;
const ASSUME_HOUR = 15;

// 서버 오류 문장(functions/_lib/kma.js MSG)만 화면 이유로 옮긴다. 그 밖의 글자는 보이지 않는다
const SERVER_REASONS = new Set(['예보 키가 설정되지 않음', '묶음 번호가 올바르지 않음', '기상청 예보 자료 없음', '기상청 응답 시간 초과',
  '기상청 연결 실패', '기상청 응답 오류']);
const REASON = Object.freeze({
  unreachable: '예보 서버에 연결되지 않음',
  server: '예보 서버 응답 오류',
  unreadable: '예보 서버 응답을 읽지 못함',
  shape: '예보 자료 모양이 맞지 않음',
  noCoords: '예보 격자 위치 없음',
  timeout: '예보 서버 응답 시간 초과',
});

export class ForecastError extends Error {
  /** @param {string} reason 화면에 보이는 이유(쉬운 우리말 고정 문장) */
  constructor(reason) {
    super(reason);
    this.name = 'ForecastError';
    this.reason = reason;
  }
}

/** 실제 시각 → 한국 벽시계 시각(UTC 필드로 읽는 Date). */
export const kstOf = (now) => new Date(now.getTime() + 9 * 3600e3);

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const gridKey = (g) => `${g.nx},${g.ny}`;
const byGrid = (a, b) => a.nx - b.nx || a.ny - b.ny;

// 시간 제한(12-13 rf-review I1): load(signal)이 ms 안에 끝나지 않으면 REASON.timeout으로 실패하고 요청을 끊는다(AbortController).
// fetch가 신호를 무시하거나 본문 읽기가 멈춰도 경주(race)로 끝낸다. 늦게 온 응답은 이미 정해진 결과를 바꾸지 않는다. 끝나면 타이머를 정리한다
function timed(load, ms) {
  const ctl = new AbortController();
  let timer;
  const expired = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new ForecastError(REASON.timeout));
      ctl.abort();
    }, ms);
  });
  return Promise.race([load(ctl.signal), expired]).finally(() => clearTimeout(timer));
}

// 서버 JSON 하나. 실패는 ForecastError(이유)로 바꾼다. signal = 시간 제한의 끊기 신호(timed)
async function getJson(fetchFn, url, signal) {
  let res;
  try {
    res = await fetchFn(url, { signal });
  } catch {
    throw new ForecastError(REASON.unreachable);
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    if (body && SERVER_REASONS.has(body.error)) throw new ForecastError(body.error);
    throw new ForecastError(res.status === 404 ? REASON.unreachable : REASON.server);
  }
  if (body === null || typeof body !== 'object') throw new ForecastError(REASON.unreadable);
  return body;
}

// fetchFn별·주소별로 한 번만 받는다(10분). 실패한 약속은 실패 시각부터 FAIL_KEEP_MS(60초) 같은 실패로 다시 쓰고 그 뒤 다시 받는다
// (최종 수정 D2, Ruling 24: 예보는 서울 전체 하나라 실패 중 구·모드·③④를 바꿀 때마다 묶음 16개를 다시 받지 않게)
const memo = new WeakMap();
function reuse(fetchFn, key, load) {
  if (!memo.has(fetchFn)) memo.set(fetchFn, new Map());
  const m = memo.get(fetchFn);
  const hit = m.get(key);
  if (hit && Date.now() - hit.at < (hit.failed ? FAIL_KEEP_MS : REUSE_MS)) return hit.promise;
  const entry = { promise: load(), at: Date.now(), failed: false };
  m.set(key, entry);
  entry.promise.catch(() => { entry.failed = true; entry.at = Date.now(); });
  return entry.promise;
}

const okCell = (c) => c && isNum(c.mm) && c.mm >= 0;

/**
 * 예보 묶음 16개를 동시에 받아 격자 32개로 합친다. 주소에 묶음 수 parts를 싣는다(Ruling 34: 8묶음 시절 브라우저 캐시 응답과 다른 주소).
 * @param {typeof fetch} fetchFn
 * @param {string} base 서버 주소('/api/forecast')
 * @param {{nx: number, ny: number, lat: number, lng: number}[]} coords web/data/kma_grids.json의 grids
 * @returns {Promise<{base: string, grids: {nx, ny, lat, lng, h24: {mm, raw, at}, all: {mm, raw, at, until}}[], unparsed: number}>}
 *   base = 묶음 가운데 가장 이른 발표 시각(묶음마다 캐시 시점이 달라 발표가 섞일 수 있다)
 */
export function fetchForecast(fetchFn = fetch, base = '/api/forecast', coords) {
  if (!Array.isArray(coords) || coords.length === 0) return Promise.reject(new ForecastError(REASON.noCoords));
  return reuse(fetchFn, base, () => timed(async (signal) => {
    const parts = await Promise.all(Array.from({ length: FORECAST_PARTS }, (_, k) => getJson(fetchFn, `${base}?parts=${FORECAST_PARTS}&part=${k}`, signal)));
    const where = new Map(coords.map((c) => [gridKey(c), c]));
    const seen = new Set();
    const grids = [];
    let unparsed = 0;
    const bases = [];
    for (const p of parts) {
      if (!Array.isArray(p.grids) || typeof p.base !== 'string') throw new ForecastError(REASON.shape);
      bases.push(p.base);
      unparsed += isNum(p.unparsed) ? p.unparsed : 0;
      for (const g of p.grids) {
        if (!okCell(g?.h24) || !okCell(g?.all)) throw new ForecastError(REASON.shape);
        const c = where.get(gridKey(g));
        if (!c) throw new ForecastError(REASON.noCoords);
        if (seen.has(gridKey(g))) throw new ForecastError(REASON.shape);
        seen.add(gridKey(g));
        grids.push({ nx: g.nx, ny: g.ny, lat: c.lat, lng: c.lng, h24: g.h24, all: g.all });
      }
    }
    if (seen.size !== where.size) throw new ForecastError(REASON.shape);   // 격자 32개 모두(빠진 격자로 보간하지 않는다)
    return { base: bases.sort()[0], grids: grids.sort(byGrid), unparsed };
  }, FORECAST_TIMEOUT_MS));
}

/**
 * 중기예보 4–7일 뒤 오전·오후 강수 가능성·날씨.
 * @returns {Promise<{tmFc: string, days: {date: string, am: {pop, wf}, pm: {pop, wf}}[]}>}
 */
export function fetchMidterm(fetchFn = fetch, base = '/api/midterm') {
  return reuse(fetchFn, base, () => timed(async (signal) => {
    const body = await getJson(fetchFn, base, signal);
    if (typeof body.tmFc !== 'string' || !Array.isArray(body.days)) throw new ForecastError(REASON.shape);
    return { tmFc: body.tmFc, days: body.days };
  }, MIDTERM_TIMEOUT_MS));
}

/**
 * 구역 중심 ll = [lat, lng]의 예보 강우(mm). 격자 중심 위의 점은 그 격자 값, 그 밖은 거리 제곱 역가중 평균.
 * 결과는 쓴 격자 값의 [최소, 최대] 안으로 자른다(Ruling 11: 서울 전체 40mm면 어디서나 정확히 40. 부동소수 오차로 구간 경계 바로 아래로 떨어지지 않게).
 */
export function idwMm(ll, grids, mode) {
  if (!MODES.includes(mode)) throw new RangeError(`unknown forecast mode: ${mode}`);
  if (!Array.isArray(grids) || grids.length === 0) throw new RangeError('no forecast grids');
  let num = 0;
  let den = 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (const g of grids) {
    const v = g[mode].mm;
    const d = distKm(ll, [g.lat, g.lng]);
    if (d < SAME_POINT_KM) return v;
    const w = 1 / d ** IDW_P;
    num += w * v;
    den += w;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return Math.min(hi, Math.max(lo, num / den));
}

/** 구역 중심에서 가장 가까운 예보 격자(같은 거리면 앞의 것). */
export function nearestGrid(ll, grids) {
  let best = null;
  let bestD = Infinity;
  for (const g of grids) {
    const d = distKm(ll, [g.lat, g.lng]);
    if (d < bestD) { best = g; bestD = d; }
  }
  return best;
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * 예보 가정(시연): 서울 전체 격자에 같은 1시간 강수량 mm(40 또는 60)과 그 기상청 원문 구간을 넣은 가짜 예보. 시각 = 이틀 뒤 15시.
 * 발표 시각이 없으므로 base = null.
 */
export function syntheticForecast(mm, grids, nowKst) {
  if (typeof mm !== 'number' || !Object.hasOwn(ASSUME_RAW, mm)) throw new RangeError(`assumed forecast must be the number 40 or 60: ${mm}`);   // Ruling 11: 문자열 '40'도 거부
  if (!Array.isArray(grids) || grids.length === 0) throw new RangeError('no forecast grids');
  const t = new Date(Date.UTC(nowKst.getUTCFullYear(), nowKst.getUTCMonth(), nowKst.getUTCDate() + ASSUME_DAYS, ASSUME_HOUR));
  const at = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(ASSUME_HOUR)}:00+09:00`;
  const raw = ASSUME_RAW[mm];
  return {
    base: null,
    grids: grids.map((g) => ({ nx: g.nx, ny: g.ny, lat: g.lat, lng: g.lng, h24: { mm, raw, at }, all: { mm, raw, at, until: at } })),
  };
}

const ACTIONS = [
  { min: 50, level: 'inspect', label: '사전 점검·연락 권고', budget: 0.2 },
  { min: 30, level: 'contact', label: '사전 연락 권고', budget: 0.1 },
  { min: -Infinity, level: 'normal', label: '평상', budget: null },
];

/** 구를 덮는 예보 격자의 최대 1시간 비(원 예보값, mm) → 권고 단계 {level, label, budget}. budget = 제안 점검 범위(0.1 = 상위 10%). */
export function actionLevel(maxMm) {
  if (!isNum(maxMm)) throw new RangeError(`max forecast rain must be a number: ${maxMm}`);
  const a = ACTIONS.find((x) => maxMm >= x.min);
  return { level: a.level, label: a.label, budget: a.budget };
}

/** 예보 강우가 이보다 적으면(구를 덮는 예보 격자 최대 mm) 기본 순위로 줄 세운다(view_scenario.applyForecast, Review Focus 4). */
export const TINY_FORECAST_MM = 10;
// 보이는 값이 넘지 않을 경계(mm): 기본 순위·사전 연락·사전 점검 경계 10·30·50과 강도 안내 구간 경계 20·40·60·80(예보 Task 6, Ruling 18.
// rain_rate.json bins의 경계와 같다. tests/web/view_scenario.test.js가 생성 파일 경계와 맞춰 본다)
const SHOWN_EDGES = [TINY_FORECAST_MM, 20, 30, 40, 50, 60, 80];

/**
 * 화면에 보이는 강우(mm): 소수 1자리. 반올림이 단계·강도 구간 경계를 넘기면(29.96 → 30, 39.96 → 40) 경계 바로 아래(29.9, 39.9)로 둔다.
 * ③ 예보 알림(view_scenario)과 구역 상세의 구역 강우(view_panel, 최종 수정 D3)가 같이 쓴다.
 */
export function shownMm(x) {
  let d = Math.round(x * 10) / 10;
  for (const t of SHOWN_EDGES) if (x < t && d >= t) d = Math.round((t - 0.1) * 10) / 10;
  return d;
}

/** 강도 구간 이름(rain_rate.json bins의 lo·hi, 열린 쪽은 null): "20mm 미만", "40–50mm", "80mm 이상". ⑥ 구간표와 같은 이름을 쓴다 */
export const binLabel = (lo, hi) => (lo === null ? `${hi}mm 미만` : hi === null ? `${lo}mm 이상` : `${lo}–${hi}mm`);

/** 기록 비율(0–1) → % 숫자 글자(% 기호 없음): 1% 미만은 유효숫자 2자리(0.074), 1% 이상은 소수 1자리(12.6). 작은 비율이 0.1로 뭉개지지 않게 */
export function ratePct(x) {
  const p = x * 100;
  return String(p >= 1 ? Math.round(p * 10) / 10 : Number(p.toPrecision(2)));
}

const ROUND_EPS = 1e-9; // 부동소수 끝자리(0.017 → 17.000000000000004) 때문에 한 단계 더 올리지 않게
/**
 * 비율 상한(rate_max, 0–1) → % 숫자 글자: ratePct와 같은 자릿수로 올림(보이는 상한이 참 상한보다 작아지지 않게). 0.000168 → "0.017".
 * 수정 1회차(Ruling 20): 2차 가림 칸은 이 값에 "이하"를 붙여서만 보인다
 */
export function ratePctMax(x) {
  const p = x * 100;
  if (!(p > 0)) return '0';
  if (p >= 1) return String(Math.ceil(p * 10 - ROUND_EPS) / 10);
  const unit = 10 ** (Math.floor(Math.log10(p)) - 1);
  return String(Number((Math.ceil(p / unit - ROUND_EPS) * unit).toPrecision(2)));
}

// 공개 기록 수(0 | 5 이상 정수, format.isContractRecord 중 숫자)이고 비율이 숫자인 칸만 비율을 말할 수 있다
const publicRate = (b) => isContractRecord(b?.k) && typeof b.k === 'number' && isNum(b.rate);

/**
 * 강도 안내: 1시간 비 mm가 든 구간(아래 경계 포함)의 과거 기록 비율(rain_rate.json, 학습 자료 2020·2022·2023·2024).
 * @returns {{bin: string, n: number, k: number|string, rate: number|null, share2022: number|null, masked: boolean, years: number[]|null,
 *   rate_max: number|null, top: {bin: string, rate: number}|null} | null}
 *   masked = 기록 수를 가린 칸("1–4"·2차 가림) 또는 비율이 없는 칸(n 0)이다. years = 자료의 학습 사건 연도(사본, 없으면 null. Task 6:
 *   강도 안내 줄의 연도 표기에 쓴다). 수정 1회차: rate_max = 2차 가림 칸의 비율 상한(자료 그대로, 없으면 null. Ruling 20),
 *   top = 비교점(공개 비율이 가장 높은 구간, 같으면 앞 구간. 없으면 null. Ruling 19). 자료가 없거나 맞는 구간이 없으면 null.
 */
export function rateFor(mm, rainRate) {
  if (!isNum(mm) || !Array.isArray(rainRate?.bins)) return null;
  const b = rainRate.bins.find((x) => (x.lo === null || mm >= x.lo) && (x.hi === null || mm < x.hi));
  if (!b) return null;
  const masked = typeof b.k !== 'number' || b.rate === null;
  const years = Array.isArray(rainRate.years) ? [...rainRate.years] : null;
  const best = rainRate.bins.filter(publicRate).reduce((a, x) => (a && a.rate >= x.rate ? a : x), null);
  const top = best ? { bin: binLabel(best.lo, best.hi), rate: best.rate } : null;
  const rate_max = isNum(b.rate_max) ? b.rate_max : null;
  return { bin: binLabel(b.lo, b.hi), n: b.n, k: b.k, rate: b.rate, share2022: b.share2022, masked, years, rate_max, top };
}
