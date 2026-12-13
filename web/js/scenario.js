// 시나리오 계산(순수 모듈, DOM·Leaflet 없음).
// 브라우저 안에서 비 분포 입력 → 표 보간 → 상대 위험 → 점검량 배분을 계산한다. 서버 쪽 순위 계산은 없다.
// 값은 데이터 계약을 따른다: idx[k]는 levels[k](10–120mm, 5mm 23단계)의 값, preset_idx·rain은 프리셋 정확값.
// 실황 프리셋은 preset_idx를 그대로 쓰고, 표 보간(ln idx 선형)은 구별 예보·가상 호우에만 쓴다(D6).
// 담당자 탭의 강우 선택(강우 미적용·기상청 예보·예보 가정(시연)·과거 호우 재현·가상 강우 집중)은 cellIdx·cellRainMm·rainScenarioName이 맡는다(F11).
import { distKm } from './geo.js';

// 가상 호우 설정(임시값, 근거 없음. README 한계 절에 "임시값"으로 적는다)
export const STORM = { baseMm: 10, peak: { min: 20, max: 120, step: 5, def: 80 }, radius: { min: 1, max: 10, step: 0.5, def: 3 } };

const LEVELS = Array.from({ length: 23 }, (_, k) => 10 + 5 * k); // meta.levels와 같다(V7). scenarioNotes의 입력 점검용
export const DEFAULT_GU_MM = 60; // 구별 예보 기본값(defaultMm 자체가 숫자가 아닐 때)
const UNIFORM_MM = 0.5; // 구 안 균일 판정: 선택 구 동 강우의 최대 − 최소 < 0.5mm(임시값)
const ABOVE_MM = 80; // 이 값을 넘는 강우는 학습 자료가 드물다
export const PRIORITY_PCT = 20; // 우선 칸: 동 안 상대 위험 상위 20%(올림, 최소 1. 임시값). 화면 ④ 범례 문구도 이 값을 쓴다
const BUDGET_EPS = 1e-9; // 점검량 배분에서 무시할 부동소수 잔여(P4 필지 단위)

// 표 보간. levels 사이는 ln idx를 선형 보간하고, 표 범위 밖은 끝값을 쓴다. 표의 단계 위에서는 idx[k] 그대로다.
export function interpIdx(idx, levels, mm) {
  const last = levels.length - 1;
  if (mm <= levels[0]) return idx[0];
  if (mm >= levels[last]) return idx[last];
  let k = 0;
  while (levels[k + 1] <= mm) k += 1;
  const t = (mm - levels[k]) / (levels[k + 1] - levels[k]);
  if (t === 0) return idx[k];
  return Math.exp(Math.log(idx[k]) + t * (Math.log(idx[k + 1]) - Math.log(idx[k])));
}

// 가상 호우 강우(mm) = 바탕 + (강도 − 바탕)·2^(−(d/R)²). 반경 R은 중심 강우와 바탕 강우의 중간이 되는 거리다.
export function stormRain(ll, storm) {
  const d = distKm(storm.center, ll);
  return STORM.baseMm + (storm.peakMm - STORM.baseMm) * 2 ** (-((d / storm.radiusKm) ** 2));
}

// 숫자와 숫자 문자열만 값으로 본다. 빈칸·공백·문자·null은 NaN이다(Number('')이 0이 되는 것을 막는다).
function toNumber(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '') return Number(v);
  return NaN;
}

// v를 [lo, hi] 안의 유한 수로 만든다. 숫자가 아니면 def와 'invalid_input', 범위 밖이면 끝값과 'clamped'를 남긴다.
function fixValue(v, lo, hi, def, notes) {
  let x = toNumber(v);
  if (!Number.isFinite(x)) { notes.add('invalid_input'); x = def; }
  if (x < lo || x > hi) { notes.add('clamped'); x = Math.min(hi, Math.max(lo, x)); }
  return x;
}

// 비 입력을 계산 가능한 값으로 정리한다(Review Focus 4).
// - 구별 예보: 빈칸·문자는 defaultMm, 강우 표 범위(levels 처음–끝) 밖은 끝값
// - 가상 호우: 강도·반경을 STORM 범위로 자르고, 숫자가 아니면 기본값. 중심은 서울 밖이어도 그대로 받는다
// - 프리셋: 바꾸지 않는다
export function normalizeInput(input, levels) {
  const notes = new Set();
  let out = input;
  if (input.kind === 'gu') {
    const lo = levels[0];
    const hi = levels[levels.length - 1];
    const defaultMm = fixValue(input.defaultMm, lo, hi, DEFAULT_GU_MM, notes);
    const mmByGu = {};
    for (const [gu, v] of Object.entries(input.mmByGu ?? {})) mmByGu[gu] = fixValue(v, lo, hi, defaultMm, notes);
    out = { ...input, mmByGu, defaultMm };
  } else if (input.kind === 'storm') {
    const { peak, radius } = STORM;
    out = {
      ...input,
      peakMm: fixValue(input.peakMm, peak.min, peak.max, peak.def, notes),
      radiusKm: fixValue(input.radiusKm, radius.min, radius.max, radius.def, notes),
    };
  }
  return { input: out, notes: [...notes] };
}

// 단위 하나(dong_table 동 또는 cells 칸)의 idx와 강우. input은 normalizeInput을 거친 값이어야 한다.
// 칸 행에는 gu_cd가 없으므로 동 코드 앞 5자리를 구 코드로 쓴다(실자료 384개 동·12,184칸 모두 adm_cd2 앞 5자리 = gu_cd).
export function unitIdx(unit, input, levels) {
  if (input.kind === 'preset') return { idx: unit.preset_idx[input.id], rain: unit.rain[input.id] };
  let rain;
  if (input.kind === 'storm') rain = stormRain(unit.ll, input);
  else if (input.kind === 'gu') rain = input.mmByGu[unit.gu_cd ?? unit.dong.slice(0, 5)] ?? input.defaultMm;
  else throw new RangeError(`unknown rain input kind: ${input.kind}`);
  return { idx: interpIdx(unit.idx, levels, rain), rain };
}

// 동별 상대 위험 = idx ÷ ref. ref는 같은 시나리오의 n_p4 가중 평균 idx이고,
// base 'gu'면 자기 구 동들, 'seoul'이면 넘겨받은 모든 동(dong_table의 공개 동)으로 구한다.
export function relativeRisk(dongs, input, levels, base = 'gu') {
  if (base !== 'gu' && base !== 'seoul') throw new RangeError(`unknown base: ${base}`);
  const inp = normalizeInput(input, levels).input;
  const keyOf = (d) => (base === 'seoul' ? 'seoul' : d.gu_cd);
  const vals = dongs.map((d) => unitIdx(d, inp, levels));
  const sums = new Map(); // key -> [Σ n_p4·idx, Σ n_p4]
  dongs.forEach((d, i) => {
    const s = sums.get(keyOf(d)) ?? [0, 0];
    s[0] += d.n_p4 * vals[i].idx;
    s[1] += d.n_p4;
    sums.set(keyOf(d), s);
  });
  const out = new Map();
  dongs.forEach((d, i) => {
    const [wIdx, w] = sums.get(keyOf(d));
    const ref = wIdx / w;
    out.set(d.adm_cd2, { idx: vals[i].idx, rain: vals[i].rain, rr: vals[i].idx / ref, ref });
  });
  return out;
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// 선택 구 동의 순위. rr 내림차순, 동점은 adm_cd2 오름차순. rank는 1부터 차례로 매긴다.
export function rankGu(rr, dongs, gu_cd) {
  return dongs
    .filter((d) => d.gu_cd === gu_cd && rr.has(d.adm_cd2))
    .map((d) => ({ adm_cd2: d.adm_cd2, rr: rr.get(d.adm_cd2).rr }))
    .sort((a, b) => b.rr - a.rr || byCode(a.adm_cd2, b.adm_cd2))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

// 점검량 배분. 점검 필지 수 = share × (ranked의 P4 필지 합). 순위대로 동 전체를 배정하고,
// 남은 양이 동 하나보다 작으면 그 동에 비율(0–1)로 배정한 뒤 멈춘다. 값은 동별 점검 비율이다.
export function allocateBudget(ranked, share) {
  let left = share * ranked.reduce((s, r) => s + r.n_p4, 0);
  const out = new Map();
  for (const r of ranked) {
    if (!(left > BUDGET_EPS)) break;
    if (r.n_p4 <= left + BUDGET_EPS) {
      out.set(r.adm_cd2, 1);
      left -= r.n_p4;
    } else {
      out.set(r.adm_cd2, left / r.n_p4);
      break;
    }
  }
  return out;
}

// 칸별 상대 위험. ref는 그 구의 분모(relativeRisk가 낸 ref)다.
export function cellRisk(cells, input, levels, ref) {
  const inp = normalizeInput(input, levels).input;
  const out = new Map();
  for (const c of cells) {
    const { idx, rain } = unitIdx(c, inp, levels);
    out.set(c.id, { idx, rain, rr: idx / ref });
  }
  return out;
}

// 그 동 칸 중 rr 상위 20%(올림, 최소 1)를 우선 구역으로 고른다. 동점은 id 오름차순.
export function priorityCells(risk, cells, dong) {
  const own = cells
    .filter((c) => c.dong === dong && risk.has(c.id))
    .sort((a, b) => risk.get(b.id).rr - risk.get(a.id).rr || byCode(a.id, b.id));
  const n = Math.max(1, Math.ceil((own.length * PRIORITY_PCT) / 100));
  return new Set(own.slice(0, n).map((c) => c.id));
}

// 담당자 탭 강우 선택(F11). rain은 {kind:'none'}(강우 미적용), 프리셋 {kind:'preset', id}, 가상 호우 {kind:'storm', …},
// 기상청 예보 {kind:'forecast', mode:'h24'|'all'}, 예보 가정(시연) {kind:'fxassume', mm:40|60} 중 하나다.
// 강우 미적용이면 순위는 표의 60mm 단계 idx로 매긴다. 구별 예보('gu')는 담당자 탭에서 쓰지 않으므로 받지 않는다.
// 가상 호우의 강도·반경 정리(normalizeInput)는 부르는 쪽이 한다.
// 예보·예보 가정의 구역 강우는 화면이 그리기 직전에 붙이는 rain.mmById(구역 id → mm, forecast.idwMm 보간값)를 쓴다. 값이 없으면
// RangeError(빠진 구역을 조용히 다른 값으로 채우지 않는다). idx는 표 보간이다(10mm 미만은 지금처럼 10mm 단계).
export const OFFICIAL_RAIN_MM = 60;
const PRESET_NAMES = { p2022: '과거 호우 재현 2022.8.8', p2025: '과거 호우 재현 2025.8.13' };
const STORM_NAME = '가상 강우 집중';
// all(12-13 사용자 결정, 기본): 1시간 단위 단기예보 약 3일 + 4–7일 뒤 중기예보 비 올 가능성(담당자 탭 금지어 "확률"을 피해 "강수확률" 대신 이 말)
const FORECAST_NAMES = { h24: '기상청 예보 앞으로 24시간', all: '기상청 예보 앞으로 3일(4–7일은 비 올 가능성)' };
const ASSUME_NAMES = { 40: '예보 가정(시연): 이틀 뒤 시간당 40mm', 60: '예보 가정(시연): 이틀 뒤 시간당 60mm' };

const unknownRain = (rain) => new RangeError(`unknown rain choice: ${rain?.kind}`);
const isForecastKind = (rain) => rain.kind === 'forecast' || rain.kind === 'fxassume';

// 예보·예보 가정 구역의 강우(mm). mmById가 없거나 그 구역 값이 유한한 수가 아니면 RangeError
function forecastMm(cell, rain) {
  const mm = rain.mmById instanceof Map ? rain.mmById.get(cell.id) : undefined;
  if (typeof mm !== 'number' || !Number.isFinite(mm)) throw new RangeError(`no forecast rain for cell ${cell.id}`);
  return mm;
}

// 칸 하나의 idx(순위에 쓰는 값)
export function cellIdx(cell, rain, levels) {
  if (rain.kind === 'none') {
    const k = levels.indexOf(OFFICIAL_RAIN_MM);
    if (k < 0) throw new RangeError(`levels have no ${OFFICIAL_RAIN_MM} mm step`);
    return cell.idx[k];
  }
  if (rain.kind === 'preset') return cell.preset_idx[rain.id];
  if (rain.kind === 'storm') return interpIdx(cell.idx, levels, stormRain(cell.ll, rain));
  if (isForecastKind(rain)) return interpIdx(cell.idx, levels, forecastMm(cell, rain));
  throw unknownRain(rain);
}

// 칸 하나의 강우(mm). 강우 미적용이면 null이다.
export function cellRainMm(cell, rain) {
  if (rain.kind === 'none') return null;
  if (rain.kind === 'preset') return cell.rain[rain.id];
  if (rain.kind === 'storm') return stormRain(cell.ll, rain);
  if (isForecastKind(rain)) return forecastMm(cell, rain);
  throw unknownRain(rain);
}

// 문안의 강우 시나리오 이름. 강우 미적용이면 null이다(문안에 시나리오 줄을 넣지 않는다).
// 기상청 예보는 이름 뒤에 발표 표기(rain.baseLabel, 예: "7일 5시 발표")를 ' · '로 붙인다. 예보 가정은 발표가 없으므로 붙이지 않는다
export function rainScenarioName(rain) {
  if (rain.kind === 'none') return null;
  if (rain.kind === 'preset') {
    if (!Object.hasOwn(PRESET_NAMES, rain.id)) throw new RangeError(`unknown preset: ${rain.id}`);
    return PRESET_NAMES[rain.id];
  }
  if (rain.kind === 'storm') return STORM_NAME;
  if (rain.kind === 'forecast') {
    if (!Object.hasOwn(FORECAST_NAMES, rain.mode)) throw new RangeError(`unknown forecast mode: ${rain.mode}`);
    return rain.baseLabel ? `${FORECAST_NAMES[rain.mode]} · ${rain.baseLabel}` : FORECAST_NAMES[rain.mode];
  }
  if (rain.kind === 'fxassume') {
    if (!Object.hasOwn(ASSUME_NAMES, rain.mm)) throw new RangeError(`unknown assumed forecast: ${rain.mm}`);
    return ASSUME_NAMES[rain.mm];
  }
  throw unknownRain(rain);
}

const ISSUE_RE = /^\d{4}-\d{2}-(\d{2})T(\d{2}):\d{2}\+09:00$/;

/** 예보 발표 시각(서버 base, 'YYYY-MM-DDTHH:00+09:00') → 발표 표기 "D일 H시 발표". 꼴이 다르면 null. */
export function forecastBaseLabel(base) {
  const m = typeof base === 'string' ? base.match(ISSUE_RE) : null;
  return m ? `${Number(m[1])}일 ${Number(m[2])}시 발표` : null;
}

// 화면 알림 코드. input은 정리 전 원래 입력을 넘긴다('clamped'·'invalid_input'은 normalizeInput의 notes를 이어받는다).
export function scenarioNotes(input, rr, dongs, gu_cd) {
  const notes = [];
  const rains = dongs.filter((d) => d.gu_cd === gu_cd && rr.has(d.adm_cd2)).map((d) => rr.get(d.adm_cd2).rain);
  if (rains.length > 0 && Math.max(...rains) - Math.min(...rains) < UNIFORM_MM) notes.push('uniform_in_gu');
  if (rains.some((r) => r > ABOVE_MM)) notes.push('above80');
  notes.push(...normalizeInput(input, LEVELS).notes);
  if (input.kind === 'storm') notes.push('virtual');
  return notes;
}
