// 기상청 단기·중기예보 중계(Cloudflare Pages Functions). 순수 함수와 핸들러. fetch·캐시·현재 시각은 주입받는다(Node 시험).
// - 키는 환경변수(KMA_SERVICE_KEY, 중기는 KMA_MID_SERVICE_KEY가 있으면 그것)에만 있다. 응답·오류 문장·로그에 키와 요청 주소를 넣지 않는다:
//   오류 응답은 고정 문장 + 짧은 코드(영숫자·밑줄)만 쓰고, fetch 오류 문장이나 기상청 응답 문장은 옮기지 않는다.
// - 시각: now = 실제 시각(Date). nowKst = 한국 벽시계 시각을 UTC 필드에 담은 Date(kstOf). 서버 시간대에 기대지 않는다.
// - 단기예보 발표 02·05·08·11·14·17·20·23시, 제공 = 발표 + 10분. 중기육상예보 18시 1회, 18:10부터 쓴다고 본다.
import { GRIDS } from './grids.js';

export const PARTS = 16;                                      // 배포 점검(Ruling 32): 묶음당 격자 2개(요청 하나의 처리량 절반)
export const FETCH_TIMEOUT_MS = 8000;
const VILAGE = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';
const MIDLAND = 'https://apis.data.go.kr/1360000/MidFcstInfoService/getMidLandFcst';
const MID_REG = '11B00000';                                   // 서울·인천·경기
const ROWS = 1000;
const MAX_PAGES = 2;
const BASE_HOURS = [2, 5, 8, 11, 14, 17, 20, 23];
const READY_MIN = 10;
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const KST_MS = 9 * HOUR;
const MIN_CACHE_S = 60;                                       // 앞 발표로 물러선 응답도 1분은 캐시(바로 다시 부르지 않게)
const SOURCE = '기상청 단기예보(공공데이터포털)';
const MID_SOURCE = '기상청 중기예보(공공데이터포털)';
const MSG = {
  noKey: '예보 키가 설정되지 않음',
  badPart: '묶음 번호가 올바르지 않음',
  noData: '기상청 예보 자료 없음',
  timeout: '기상청 응답 시간 초과',
  network: '기상청 연결 실패',
  upstream: '기상청 응답 오류',
};

const pad = (n) => String(n).padStart(2, '0');
const ymd = (t) => `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`;
const isoKst = (t) => `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}+09:00`;
const isoDate = (t) => isoKst(t).slice(0, 10);
const wall = (date, hhmm = '0000') => new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6, 8), +hhmm.slice(0, 2), +hhmm.slice(2, 4)));
const dayStart = (t) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));

/** 실제 시각 → 한국 벽시계 시각(UTC 필드로 읽는 Date). */
export const kstOf = (now) => new Date(now.getTime() + KST_MS);

/** 1시간 강수량 원문 → mm. 강수없음·'-'·빈 값 0, 1mm 미만 0.5, 'N.Nmm' N, 30.0~50.0mm 40, 50.0mm 이상 60, 그 밖 null(모르는 값). */
export function parsePcp(s) {
  const v = String(s ?? '').trim();
  if (v === '' || v === '-' || v === '강수없음') return 0;
  if (/^1(\.0)?\s*mm\s*미만$/.test(v)) return 0.5;
  if (/^30(\.0)?\s*~\s*50(\.0)?\s*mm$/.test(v)) return 40;
  if (/^50(\.0)?\s*mm\s*이상$/.test(v)) return 60;
  const m = v.match(/^(\d+(?:\.\d+)?)\s*mm$/);
  return m ? Number(m[1]) : null;
}

/** 지금 쓸 수 있는 가장 최근 단기예보 발표. 발표 + 10분 전이면 앞 발표, 오늘 02:10 전이면 전날 23시. */
export function latestBase(nowKst) {
  const mins = nowKst.getUTCHours() * 60 + nowKst.getUTCMinutes();
  const ready = BASE_HOURS.filter((h) => h * 60 + READY_MIN <= mins);
  if (ready.length) return { date: ymd(nowKst), time: `${pad(ready.at(-1))}00` };
  return { date: ymd(new Date(dayStart(nowKst).getTime() - DAY)), time: '2300' };
}

/** 한 단계 앞 발표. */
export function previousBase(base) {
  const h = +base.time.slice(0, 2);
  const i = BASE_HOURS.indexOf(h);
  if (i > 0) return { date: base.date, time: `${pad(BASE_HOURS[i - 1])}00` };
  return { date: ymd(new Date(wall(base.date).getTime() - DAY)), time: '2300' };
}

/** 이 발표 다음 발표의 제공 시각(다음 발표 + 10분), 실제 시각. 캐시 만료에 쓴다. */
export function nextExpiry(base) {
  const h = +base.time.slice(0, 2);
  const i = BASE_HOURS.indexOf(h);
  const next = i < BASE_HOURS.length - 1 ? wall(base.date, `${pad(BASE_HOURS[i + 1])}00`) : new Date(wall(base.date, '0200').getTime() + DAY);
  return new Date(next.getTime() + READY_MIN * 60e3 - KST_MS);
}

/**
 * 한 격자의 예보 item 배열 → 1시간 강수량 최대 두 개.
 * - PCP 행만, 예보 시각 순. 1시간 간격 구간 = 맨 앞부터 1시간씩 이어지는 행(그 뒤 3시간 간격 정성 코드 구간은 버린다).
 * - 지금 시각이 든 시간부터 센다(지난 시각 행은 넣지 않음). h24 = 그로부터 24시간 안, all = 1시간 간격 구간 끝까지(until = 마지막 1시간 행).
 * - 모르는 원문은 그 행을 빼고 unparsed에 센다. 같은 값이면 이른 시각. 행이 없으면 mm·raw·at = null.
 */
export function gridMaxima(items, nowKst) {
  const rows = (items ?? []).filter((it) => it && it.category === 'PCP' && it.fcstDate && it.fcstTime)
    .map((it) => ({ t: wall(String(it.fcstDate), String(it.fcstTime).padStart(4, '0')), raw: String(it.fcstValue ?? '') }))
    .sort((a, b) => a.t - b.t);
  let end = rows.length;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].t - rows[i - 1].t !== HOUR) { end = i; break; }
  }
  const hourly = rows.slice(0, end);
  const from = Date.UTC(nowKst.getUTCFullYear(), nowKst.getUTCMonth(), nowKst.getUTCDate(), nowKst.getUTCHours());
  const to24 = from + DAY;
  const empty = () => ({ mm: null, raw: null, at: null });
  const h24 = empty();
  const all = { ...empty(), until: hourly.length ? isoKst(hourly.at(-1).t) : null };
  let unparsed = 0;
  for (const r of hourly) {
    if (r.t.getTime() < from) continue;
    const mm = parsePcp(r.raw);
    if (mm === null) { unparsed++; continue; }
    const at = isoKst(r.t);
    if (r.t.getTime() < to24 && (h24.mm === null || mm > h24.mm)) Object.assign(h24, { mm, raw: r.raw, at });
    if (all.mm === null || mm > all.mm) Object.assign(all, { mm, raw: r.raw, at });
  }
  return { h24, all, unparsed };
}

/** 지금 쓸 수 있는 가장 최근 중기예보 발표(18시) 'YYYYMMDD1800'. 18:10 전이면 전날. */
export function latestMidTmFc(nowKst) {
  const mins = nowKst.getUTCHours() * 60 + nowKst.getUTCMinutes();
  const day = mins >= 18 * 60 + READY_MIN ? dayStart(nowKst) : new Date(dayStart(nowKst).getTime() - DAY);
  return `${ymd(day)}1800`;
}

const previousTmFc = (tmFc) => `${ymd(new Date(wall(tmFc.slice(0, 8)).getTime() - DAY))}1800`;
const midExpiry = (tmFc) => new Date(wall(tmFc.slice(0, 8), '1800').getTime() + DAY + READY_MIN * 60e3 - KST_MS);

/**
 * 중기육상예보 item → 오늘 기준 4–7일 뒤 날짜별 오전·오후 강수확률(pop, %)·날씨(wf).
 * 필드 번호 n = 발표일 기준 n일 뒤(rnSt{n}Am·Pm, wf{n}Am·Pm). 8일 뒤부터는 하루 한 값(rnSt{n}, wf{n})이라 오전·오후에 같이 쓴다.
 */
export function midDays(item, tmFc, todayKst) {
  const today = dayStart(todayKst);
  const lag = Math.round((today - wall(tmFc.slice(0, 8))) / DAY);
  const num = (v) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const str = (v) => (v === undefined || v === null || v === '' ? null : String(v));
  const half = (n, ap) => ({
    pop: num(item?.[`rnSt${n}${ap}`] ?? item?.[`rnSt${n}`]),
    wf: str(item?.[`wf${n}${ap}`] ?? item?.[`wf${n}`]),
  });
  const out = [];
  for (let k = 4; k <= 7; k++) {
    const n = k + lag;
    out.push({ date: isoDate(new Date(today.getTime() + k * DAY)), am: half(n, 'Am'), pm: half(n, 'Pm') });
  }
  return out;
}

class UpstreamError extends Error {
  constructor(code, kind = 'upstream') {
    super(kind);
    this.code = /^[A-Za-z0-9_]{1,40}$/.test(String(code)) ? String(code) : 'BAD_RESPONSE';
    this.kind = kind;
  }
}

const JSON_TYPE = 'application/json; charset=utf-8';
const reply = (body, status = 200, cacheControl = 'public, max-age=600') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': JSON_TYPE, 'Cache-Control': cacheControl } });
const fail = (status, body) => reply(body, status, 'no-store');
const failUpstream = (e) => fail(502, { error: MSG[e.kind] ?? MSG.upstream, code: e.code });

// 공공데이터포털 키는 '인코딩'(이미 %xx) 또는 '디코딩' 꼴로 받는다. 디코딩 꼴이면 주소에 넣을 때 인코딩한다
const keyParam = (key) => (/%[0-9A-Fa-f]{2}/.test(key) ? key : encodeURIComponent(key));

// fetch + 본문 읽기 전체에 시간 제한. 중단 신호를 듣지 않는 fetch도 시간이 지나면 TIMEOUT으로 끝낸다
async function getBody(fetchFn, url, timeoutMs) {
  const ac = new AbortController();
  let timer;
  const expire = new Promise((_, reject) => { timer = setTimeout(() => { ac.abort(); reject(new UpstreamError('TIMEOUT', 'timeout')); }, timeoutMs); });
  let res;
  let text;
  try {
    [res, text] = await Promise.race([
      (async () => { const r = await fetchFn(url, { signal: ac.signal, headers: { Accept: 'application/json' } }); return [r, await r.text()]; })(),
      expire,
    ]);
  } catch (e) {
    if (e instanceof UpstreamError) throw e;
    throw new UpstreamError(ac.signal.aborted ? 'TIMEOUT' : 'NETWORK', ac.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new UpstreamError(`HTTP_${res.status}`);
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    const m = text.match(/<(?:returnReasonCode|resultCode)>\s*([A-Za-z0-9_]{1,40})\s*</);   // 공공데이터포털 XML 오류 응답
    throw new UpstreamError(m ? m[1] : 'BAD_RESPONSE');
  }
  const code = String(doc?.response?.header?.resultCode ?? '');
  if (code === '03') throw new UpstreamError('03', 'noData');
  if (code !== '00') throw new UpstreamError(code || 'BAD_RESPONSE');
  return doc.response.body ?? {};
}

const itemsOf = (body) => {
  const it = body?.items?.item;
  return Array.isArray(it) ? it : it ? [it] : [];
};

// 한 격자의 PCP 행. totalCount가 한 쪽(1000행)을 넘으면 2쪽까지
async function gridItems(fetchFn, key, base, g, timeoutMs) {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const q = `serviceKey=${keyParam(key)}&pageNo=${page}&numOfRows=${ROWS}&dataType=JSON&base_date=${base.date}&base_time=${base.time}&nx=${g.nx}&ny=${g.ny}`;
    const body = await getBody(fetchFn, `${VILAGE}?${q}`, timeoutMs);
    out.push(...itemsOf(body).filter((it) => it?.category === 'PCP'));
    if (!(Number(body.totalCount) > page * ROWS)) break;
  }
  return out;
}

// ---- 캐시(Task 2 수정 1회차, Ruling 12) ----
// 캐시에는 시각과 무관한 기상청 자료만 둔다. 단기: 발표·묶음별 격자 PCP 행 [예보 시각 'YYYYMMDDHHmm', 원문](3시간 정성 코드 행 포함,
// gridMaxima가 1시간 간격 구간을 다시 가린다). 중기: 발표별 item(강수 가능성·날씨 필드만). h24·all(지금 시간부터)과 4–7일 뒤(오늘 날짜부터)는
// 캐시 적중이든 아니든 요청마다 계산한다. 캐시 키·저장본에 키와 요청 주소는 없다. 키의 c= 표지는 저장본 꼴이 바뀌면 함께 바꾼다
// (Ruling 33: 묶음 8개 → 16개로 묶음별 저장본의 격자가 바뀌어 rows2. 8묶음 시절 rows1 저장본은 읽지 않는다)
const CACHE_FORM = 'rows2';
const packRows = (items) => items
  .filter((it) => it && it.category === 'PCP' && it.fcstDate && it.fcstTime)
  .map((it) => [`${it.fcstDate}${String(it.fcstTime).padStart(4, '0')}`, String(it.fcstValue ?? '')]);
const unpackRows = (rows) => rows.map(([t, raw]) => ({ category: 'PCP', fcstDate: t.slice(0, 8), fcstTime: t.slice(8, 12), fcstValue: raw }));
const isRow = (r) => Array.isArray(r) && r.length === 2 && typeof r[0] === 'string' && /^\d{12}$/.test(r[0]) && typeof r[1] === 'string';
const okForecastPayload = (p) => typeof p?.base === 'string' && Array.isArray(p.grids)
  && p.grids.every((g) => Number.isInteger(g?.nx) && Number.isInteger(g?.ny) && Array.isArray(g.rows) && g.rows.every(isRow));
const MID_FIELD = /^(regId|rnSt\d+(Am|Pm)?|wf\d+(Am|Pm)?)$/;
const okMidPayload = (p) => typeof p?.tmFc === 'string' && /^\d{8}1800$/.test(p.tmFc) && p.item !== null && typeof p.item === 'object';

// 묶음 하나의 기상청 자료(시각과 무관): { base(ISO), grids: [{ nx, ny, rows }] }
async function partRows(fetchFn, key, base, grids, timeoutMs) {
  const lists = await Promise.all(grids.map((g) => gridItems(fetchFn, key, base, g, timeoutMs)));
  return { base: isoKst(wall(base.date, base.time)), grids: grids.map((g, i) => ({ nx: g.nx, ny: g.ny, rows: packRows(lists[i]) })) };
}

// 지금 시각의 응답 본문. 지금 시간부터 1시간 행이 없는 격자가 있으면 NO_PCP(502)
function forecastBody(payload, part, nowKst) {
  let unparsed = 0;
  const grids = payload.grids.map((g) => {
    const m = gridMaxima(unpackRows(g.rows), nowKst);
    if (m.h24.mm === null || m.all.mm === null) throw new UpstreamError('NO_PCP', 'noData');
    unparsed += m.unparsed;
    return { nx: g.nx, ny: g.ny, h24: m.h24, all: m.all };
  });
  return { base: payload.base, part, grids, unparsed, source: SOURCE };
}

// ---- 기상청 하루 호출 한도 보호와 일시 실패 대비(최종 수정 B, 보안 검토 I1·화면 검토 I4) ----
// - 캐시 키의 출처는 고정 문자열이다(요청 주소의 출처가 아니다): 배포별 주소·사용자 지정 도메인이 따로 캐시를 만들어 호출을 곱하지 않게.
//   Cloudflare 캐시는 데이터 센터마다 따로다(어쩔 수 없음)
// - 같은 isolate 안에서 같은 키를 동시에 채우는 요청은 진행 중인 약속 하나를 나눠 쓴다(발표 직후 몰린 요청이 기상청을 한 번만 부르게)
// - 기상청 실패(UpstreamError)는 같은 키에 실패 표지(종류·코드만)를 FAIL_CACHE_S(60초) 둔다: 그동안 그 묶음·발표는 기상청을 부르지 않는다
// - 단기예보 묶음마다 마지막 정상 자료를 LAST_GOOD_S(6시간) 따로 둔다. 새 발표 받기가 실패·시간 초과하면 발표 시각이 6시간 안인 그 자료를
//   발표 시각(base)과 함께 돌려준다(화면 표지가 이전 발표 시각을 보인다. 브라우저 캐시는 1분). 없으면 502
// - 캐시 쓰기는 최선 노력이다(쓰기 실패가 정상 자료를 오류로 바꾸지 않는다)
const CACHE_ORIGIN = 'https://seoul-banjiha-flood-priority.pages.dev';
const FAIL_CACHE_S = 60;
const LAST_GOOD_S = 6 * 3600;
const LAST_GOOD_MAX_MS = LAST_GOOD_S * 1000;
const inflight = new Map();
const cacheReq = (path) => new Request(`${CACHE_ORIGIN}/__kma/${path}`);

// 최종 재검토 N1(Ruling 31): 나눠 쓰는 채우기의 기다림 상한 = 2 × timeoutMs + 2000ms('03' 뒤 앞 발표로 다시 받는 두 차례를 덮는다)
const waitBound = (timeoutMs) => 2 * timeoutMs + 2000;

// 약속을 ms까지만 기다린다. 넘으면 UpstreamError TIMEOUT(기존 실패 길: 단기는 최근 정상 자료 또는 502, 중기는 502). 끝나면 타이머를 지운다
function within(promise, ms) {
  let timer;
  const expire = new Promise((_, reject) => { timer = setTimeout(() => reject(new UpstreamError('TIMEOUT', 'timeout')), ms); });
  return Promise.race([promise, expire]).finally(() => clearTimeout(timer));
}

// 진행 중인 채우기를 키마다 하나만 둔다(끝나면 지운다). 최종 재검토 N1(Ruling 31):
// - 새 채우기는 waitUntil에 거부하지 않는 꼴로 등록한다: 시작한 요청의 연결이 끊겨도 채우기가 취소되지 않게(Workers는 끊긴 요청의 일을 취소하고,
//   waitUntil은 응답·연결 끊김 뒤 30초까지 늘린다)
// - 기다리는 요청은 모두 상한(boundMs)까지만 기다린다. 상한보다 오래된 항목은 멈춘 것으로 보고 버린 뒤 새로 채운다(멈춘 약속이 키를 막지 않게)
function shared(key, fill, { waitUntil = null, boundMs }) {
  const t = Date.now();
  let entry = inflight.get(key);
  if (!entry || t - entry.at >= boundMs) {
    const fresh = { at: t, promise: null };
    fresh.promise = fill().finally(() => { if (inflight.get(key) === fresh) inflight.delete(key); });
    inflight.set(key, fresh);
    if (waitUntil) waitUntil(fresh.promise.catch(() => {}));
    entry = fresh;
  }
  return within(entry.promise, boundMs);
}

// 캐시 저장본(JSON). 없거나 읽지 못하면 null(받아 오기로 간다)
async function cachedJson(cache, key) {
  if (!cache) return null;
  const hit = await cache.match(key);
  if (!hit) return null;
  try {
    return await hit.json();
  } catch {
    return null;
  }
}

async function put(cache, key, text, maxAge) {
  if (!cache) return;
  try {
    await cache.put(key, new Response(text, { headers: { 'Content-Type': JSON_TYPE, 'Cache-Control': `public, max-age=${maxAge}` } }));
  } catch {
    // 최선 노력(보안 검토 m3): 캐시에 못 써도 받은 자료는 돌려준다
  }
}

const ttlUntil = (expiresAt, now) => Math.max(MIN_CACHE_S, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
const okFailMark = (p) => p !== null && typeof p?.fail === 'object' && Object.hasOwn(MSG, p.fail?.kind) && /^[A-Za-z0-9_]{1,40}$/.test(String(p.fail?.code));
const markFailure = (cache, key, e) => put(cache, key, JSON.stringify({ fail: { kind: e.kind, code: e.code } }), FAIL_CACHE_S);

// 캐시 키의 자료 또는 실패를 한 번 채운다: 받으면 저장(+ onGood), 기상청 실패면 실패 표지를 두고 그 실패를 던진다
async function fillOnce(cache, key, fetchPayload, ttlOf, onGood) {
  let payload;
  try {
    payload = await fetchPayload();
  } catch (e) {
    if (e instanceof UpstreamError) await markFailure(cache, key, e);
    throw e;
  }
  const text = JSON.stringify(payload);
  await put(cache, key, text, ttlOf(payload));
  if (onGood) await onGood(text);
  return payload;
}

/**
 * GET /api/forecast?parts=16&part=k → { base, part, grids: [{ nx, ny, h24, all }], unparsed, source }.
 * parts = 묶음 수(Ruling 34): 서버 PARTS와 다르거나 없으면 묶음 번호 오류와 같은 400(8묶음 시절 브라우저 캐시 응답 ?part=k와 섞이지 않게).
 * waitUntil = Pages Functions 문맥의 ctx.waitUntil(없으면 등록하지 않음, 시험)
 */
export async function handleForecast({ url, env, fetchFn, cache, now, timeoutMs = FETCH_TIMEOUT_MS, waitUntil = null }) {
  if (url.searchParams.get('parts') !== String(PARTS)) return fail(400, { error: MSG.badPart });
  const p = url.searchParams.get('part');
  if (p === null || !/^(0|[1-9][0-9]?)$/.test(p) || +p >= PARTS) return fail(400, { error: MSG.badPart });   // 앞자리 0·부호·소수·공백 거부
  const part = +p;
  const key = env?.KMA_SERVICE_KEY;
  if (!key) return fail(503, { error: MSG.noKey });
  const nowKst = kstOf(now);
  const latest = latestBase(nowKst);
  const cacheKey = cacheReq(`forecast?part=${part}&base=${latest.date}${latest.time}&c=${CACHE_FORM}`);
  const lastKey = cacheReq(`forecast-last?part=${part}&c=${CACHE_FORM}`);
  try {
    const hit = await cachedJson(cache, cacheKey);
    if (okForecastPayload(hit)) return reply(forecastBody(hit, part, nowKst));   // 적중해도 지금 시간부터 다시 계산한다
    let failure = okFailMark(hit) ? new UpstreamError(hit.fail.code, hit.fail.kind) : null;
    if (!failure) {
      try {
        const grids = GRIDS.filter((g) => g.part === part);
        let base = latest;
        const payload = await shared(cacheKey.url, () => fillOnce(cache, cacheKey, async () => {
          let rows;
          try {
            rows = await partRows(fetchFn, key, base, grids, timeoutMs);
          } catch (e) {
            if (!(e instanceof UpstreamError && e.code === '03')) throw e;
            base = previousBase(latest);                         // 발표 직후 아직 자료가 없으면 한 단계 앞 발표로 1회
            rows = await partRows(fetchFn, key, base, grids, timeoutMs);
          }
          forecastBody(rows, part, nowKst);                       // NO_PCP면 저장하지 않고 실패로
          return rows;
        }, () => ttlUntil(nextExpiry(base), now), (text) => put(cache, lastKey, text, LAST_GOOD_S)), { waitUntil, boundMs: waitBound(timeoutMs) });
        return reply(forecastBody(payload, part, nowKst));
      } catch (e) {
        if (!(e instanceof UpstreamError)) throw e;
        failure = e;
      }
    }
    const last = await cachedJson(cache, lastKey);            // 이 묶음의 최근 정상 자료(6시간 안 발표만)
    if (okForecastPayload(last) && now.getTime() - Date.parse(last.base) <= LAST_GOOD_MAX_MS) {
      return reply(forecastBody(last, part, nowKst), 200, `public, max-age=${FAIL_CACHE_S}`);
    }
    return failUpstream(failure);
  } catch (e) {
    return failUpstream(e instanceof UpstreamError ? e : new UpstreamError('INTERNAL'));
  }
}

async function midItem(fetchFn, key, tmFc, timeoutMs) {
  const q = `serviceKey=${keyParam(key)}&pageNo=1&numOfRows=10&dataType=JSON&regId=${MID_REG}&tmFc=${tmFc}`;
  const item = itemsOf(await getBody(fetchFn, `${MIDLAND}?${q}`, timeoutMs)).find((it) => it?.regId === MID_REG);
  if (!item) throw new UpstreamError('NO_ITEM', 'noData');
  return item;
}

/** GET /api/midterm → { tmFc, days: [{ date, am: {pop, wf}, pm: {pop, wf} }], source }(오늘 기준 4–7일 뒤). */
export async function handleMidterm({ url, env, fetchFn, cache, now, timeoutMs = FETCH_TIMEOUT_MS, waitUntil = null }) {
  const key = env?.KMA_MID_SERVICE_KEY || env?.KMA_SERVICE_KEY;
  if (!key) return fail(503, { error: MSG.noKey });
  const nowKst = kstOf(now);
  const latest = latestMidTmFc(nowKst);
  const cacheKey = cacheReq(`midterm?tmFc=${latest}&c=${CACHE_FORM}`);
  // 지금 시각의 응답 본문: 4–7일 뒤는 오늘 날짜부터 센다
  const midBody = (p) => ({ tmFc: isoKst(wall(p.tmFc.slice(0, 8), '1800')), days: midDays(p.item, p.tmFc, nowKst), source: MID_SOURCE });
  try {
    const hit = await cachedJson(cache, cacheKey);
    if (okMidPayload(hit)) return reply(midBody(hit));        // 적중해도 오늘 날짜로 다시 계산한다
    if (okFailMark(hit)) return failUpstream(new UpstreamError(hit.fail.code, hit.fail.kind));   // 실패 표지(60초): 기상청을 부르지 않는다
    const payload = await shared(cacheKey.url, () => fillOnce(cache, cacheKey, async () => {
      let tmFc = latest;
      let item;
      try {
        item = await midItem(fetchFn, key, tmFc, timeoutMs);
      } catch (e) {
        if (!(e instanceof UpstreamError && e.code === '03')) throw e;
        tmFc = previousTmFc(latest);
        item = await midItem(fetchFn, key, tmFc, timeoutMs);
      }
      return { tmFc, item: Object.fromEntries(Object.entries(item).filter(([k]) => MID_FIELD.test(k))) };
    }, (p) => ttlUntil(midExpiry(p.tmFc), now)), { waitUntil, boundMs: waitBound(timeoutMs) });
    return reply(midBody(payload));
  } catch (e) {
    return failUpstream(e instanceof UpstreamError ? e : new UpstreamError('INTERNAL'));
  }
}
