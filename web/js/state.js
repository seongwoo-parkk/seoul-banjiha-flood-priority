// 화면 상태(순수 모듈, DOM·Leaflet 없음).
// 화면 상태는 URL 해시에 싣는다. `?data=`는 localhost에서만 받는다(D15).
// 해시 문법: #s3/gu=11380/rain=none/budget=5/dong=1138055100/cell=945900_1954300/view=risk_gu
// (절은 SECTIONS 중 하나, 빈 해시는 s3. 순서는 절[/gu]/rain/budget[/dong][/cell]/view)
// - gu: 대상 구. 처음에는 고르지 않은 상태(null)이고 해시에서 뺀다. 없는 구 코드도 null로 연다(2026-12-06 사용자 요청: 고르기 전에는
//   어느 구의 순위도 그리지 않는다)
// - rain(강우 시나리오, F12): none(적용 안 함, 기본) | p2022 | p2025 | storm:<lat>,<lng>,<peak>,<radius>(가상 강우 집중)
//   옛 구별 예보 u<mm>와 모르는 토큰은 none으로 연다(담당자 탭에서 구별 예보 입력을 뺐다)
// - budget: 점검 범위 %(5 최우선까지 · 10 우선까지 · 20 차순위까지). 상태에는 비율(0.05·0.1·0.2)로 둔다
// - cell: 100m 구역 id(<x>00_<y>00). 형식이 맞지 않으면 null
// - view: risk_gu(점검 순위, 기본) | rain(강우 분포). 옛 보기 risk_seoul은 risk_gu로 연다
// 오래되거나 깨진 값(없는 절·구·프리셋, 점검 범위, 깨진 rain, 보기, 동·구역 코드 형식)은 기본값으로 돌아간다(Review Focus 2·4).
import { normalizeInput, STORM } from './scenario.js';

export const VIEWS = ['risk_gu', 'rain'];

// 첫 화면은 담당자용 점검 순위(s3)다(F6). 대상 구 고르지 않음, 강우 시나리오 적용 안 함, 점검 범위 최우선까지(F12)
export const DEFAULT_STATE = Object.freeze({
  section: 's3', gu: null, rain: Object.freeze({ kind: 'none' }), budget: 0.05, dong: null, cell: null, view: 'risk_gu',
});

// 절 id는 옛 해시(#s1–#s6)를 그대로 받도록 유지하고 s7–s9를 더했다(F6). 화면 순서는 TABS가 정한다
export const SECTIONS = Object.freeze(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']);
// 탭 두 개: 담당자용(점검 순위 s3, 동별 현황 s4)과 서비스 소개·검증(수업 서사 순서 ①–⑦)
export const TABS = Object.freeze({
  official: Object.freeze(['s3', 's4']),
  intro: Object.freeze(['s1', 's2', 's7', 's8', 's5', 's9', 's6']),
});

/** 절이 속한 탭. 담당자용 절(s3·s4)이 아니면 'intro'다. */
export function tabOf(section) {
  return TABS.official.includes(section) ? 'official' : 'intro';
}

const BUDGET_BY_PCT = { 5: 0.05, 10: 0.1, 20: 0.2 };
export const NUM = /^-?\d+(?:\.\d+)?$/; // 해시의 숫자는 십진 표기만 받는다(빈칸·지수·16진·Infinity는 깨진 값)
const DONG = /^\d{10}$/; // adm_cd2 10자리. 있는 동인지는 dongStatus가 판정한다
const CELL = /^\d+00_\d+00$/; // 100m 구역 id(데이터 계약 칸 id). 그 구에 있는 구역인지는 화면이 판정한다
export const LL_DIGITS = 5; // 호우 중심을 해시에 쓸 때 소수 자릿수(데이터 계약 ll과 같다)
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
const DATA_PATH = /^\/(?:[\w.-]+\/)*$/; // 같은 출처의 폴더 경로(/로 시작해 /로 끝남, 빈 마디 없음)
const DATA_DEFAULT = 'data/';

const copyDefault = () => ({ ...DEFAULT_STATE, rain: { ...DEFAULT_STATE.rain } });

// 퍼센트 부호화된 마디는 풀고, 잘못된 부호화는 그대로 둔다(던지지 않는다).
function decode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

// 해시의 숫자 하나. 십진 표기가 아니거나 너무 커서 유한하지 않으면(예: 400자리 → Infinity) NaN.
function num(x) {
  const n = NUM.test(x) ? Number(x) : NaN;
  return Number.isFinite(n) ? n : NaN;
}

// 범위 안 값을 슬라이더 간격에 맞춘다(min에서 step 단위로 가장 가까운 값).
const snap = (x, { min, step }) => min + Math.round((x - min) / step) * step;

// rain 값 하나를 강우 시나리오로 읽는다. 모르는 값·깨진 값이면 null(부르는 쪽이 기본값 none을 쓴다).
// 가상 호우는 네 값이 모두 유한한 숫자여야 하고, 강도·반경은 scenario.normalizeInput으로 STORM 범위에 맞춘 뒤
// STORM 간격(강도 5mm, 반경 0.5km)에 맞춘다. 범위로 잘라 값이 바뀌었을 때만 adjusted: true를 붙인다(화면이 범위 밖 알림을 낸다.
// 판정 R56). 범위 안 값을 간격에만 맞춘 경우(예: 87 → 85)는 범위 밖 값이 아니므로 adjusted를 두지 않는다(R56 보완).
// 중심은 서울 밖이어도 그대로 둔다(scenario 모듈이 처리한다).
// 옛 구별 예보 u<mm>는 받지 않는다(null → none. F12 Review Focus 2: 옛 북마크가 오류 띠 없이 열린다).
function parseRain(v, presetIds, levels) {
  if (v === 'none') return { kind: 'none' };
  if (v.startsWith('storm:')) {
    const f = v.slice('storm:'.length).split(',').map(num);
    if (f.length !== 4 || !f.every(Number.isFinite)) return null;
    const [lat, lng, peakMm, radiusKm] = f;
    const st = normalizeInput({ kind: 'storm', center: [lat, lng], peakMm, radiusKm }, levels).input;
    const clamped = st.peakMm !== peakMm || st.radiusKm !== radiusKm;
    const out = { ...st, peakMm: snap(st.peakMm, STORM.peak), radiusKm: snap(st.radiusKm, STORM.radius) };
    return clamped ? { ...out, adjusted: true } : out;
  }
  return presetIds.has(v) ? { kind: 'preset', id: v } : null;
}

// 해시 → 상태. meta는 데이터 계약 meta.json(gu[].gu_cd, presets[].id, levels)이다. 같은 키가 여러 번 오면 마지막 값을 쓴다.
export function parseHash(hash, meta) {
  const guIds = new Set((meta?.gu ?? []).map((g) => g.gu_cd));
  const presetIds = new Set((meta?.presets ?? []).map((p) => p.id));
  const s = copyDefault();
  const parts = String(hash ?? '').replace(/^#/, '').split('/').map(decode);
  parts.forEach((part, i) => {
    const eq = part.indexOf('=');
    if (eq < 0) {
      if (i === 0 && SECTIONS.includes(part)) s.section = part;
      return;
    }
    const key = part.slice(0, eq);
    const v = part.slice(eq + 1);
    if (key === 'gu') s.gu = guIds.has(v) ? v : DEFAULT_STATE.gu;
    else if (key === 'rain') s.rain = parseRain(v, presetIds, meta?.levels) ?? { ...DEFAULT_STATE.rain };
    else if (key === 'budget') s.budget = Object.hasOwn(BUDGET_BY_PCT, v) ? BUDGET_BY_PCT[v] : DEFAULT_STATE.budget;
    else if (key === 'dong') s.dong = DONG.test(v) ? v : DEFAULT_STATE.dong;
    else if (key === 'cell') s.cell = CELL.test(v) ? v : DEFAULT_STATE.cell;
    else if (key === 'view') s.view = VIEWS.includes(v) ? v : DEFAULT_STATE.view; // risk_seoul(폐지)도 기본 risk_gu
  });
  return s;
}

// 강우 시나리오 → 해시 토큰. 구별 예보('gu', 담당자 탭에서 뺐다)와 모르는 종류는 RangeError(main.js가 기본 강우로 대신 쓴다)
function rainToken(rain) {
  if (rain.kind === 'none') return 'none';
  if (rain.kind === 'preset') return rain.id;
  if (rain.kind === 'storm') {
    const [lat, lng] = rain.center.map((x) => Number(x.toFixed(LL_DIGITS)));
    return `storm:${lat},${lng},${rain.peakMm},${rain.radiusKm}`;
  }
  throw new RangeError(`unknown rain input kind: ${rain.kind}`);
}

// 상태 → 해시(정규형). 순서는 절/gu/rain/budget/dong/cell/view이고, gu·dong·cell이 null이면 뺀다.
export function toHash(state) {
  const parts = [state.section, ...(state.gu ? [`gu=${state.gu}`] : []), `rain=${rainToken(state.rain)}`, `budget=${Math.round(state.budget * 100)}`];
  if (state.dong) parts.push(`dong=${state.dong}`);
  if (state.cell) parts.push(`cell=${state.cell}`);
  parts.push(`view=${state.view}`);
  return `#${parts.join('/')}`;
}

// 동 표시 상태. table은 dong_table의 공개 동(P4 30필지 이상), geoCodes는 dong.geojson의 동 코드다.
// 'shown' = 공개 동, 'hidden' = 경계에는 있으나 30필지 미만이라 숨긴 동, 'unknown' = 어느 쪽에도 없는 코드.
export function dongStatus(code, table, geoCodes) {
  if (table.has(code)) return 'shown';
  if (geoCodes.has(code)) return 'hidden';
  return 'unknown';
}

// 자료 폴더. localhost·127.0.0.1에서만 `?data=/경로/`(같은 출처의 폴더 경로)를 받고, 그 밖에는 'data/'다.
export function resolveDataBase(search, hostname) {
  if (!LOCAL_HOSTS.includes(hostname)) return DATA_DEFAULT;
  const p = new URLSearchParams(search).get('data');
  return p !== null && DATA_PATH.test(p) ? p : DATA_DEFAULT;
}
