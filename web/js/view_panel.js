// 화면 ③ 구역 상세 패널(F14). view_scenario.js가 지도·목록을 그린 뒤 같은 단계로 부른다(state.cell이 있으면 연다).
// - 행(dl > div[data-panel-row]): 관할 · 점검 단계(크게) · 구 내 순위 · 구역 조건(구 내 위치) · [구역 강우] · 거주 현황 · 현장 확인 · 산정 근거.
//   구역 강우 줄은 강우 시나리오 적용 중에만 구역 조건 바로 다음에 들어간다
// - 구역 조건은 cell_info(ctx.loadCellInfo, 구별 캐시)에서 온다. 받지 못했거나(404·실패) 그 칸 항목이 없으면 실패 한 줄(INFO_FAIL)을 쓰고
//   제목은 "{행정동} 일원"이다(Review Focus 3). 거주 현황 첫 줄의 세대 수는 units가 있을 때만 쓴다
// - 점검 순위를 매기지 못한 그리기(view_scenario.tierModel의 tiers null, F12 가드)는 점검 단계·구 내 순위 대신 안내 한 줄을 보이고
//   구역 문안 복사를 끈다(던지지 않는다)
// - state.cell이 지금 구의 공개 구역(cells)에 없으면 조용히 닫는다(오류 없음)
// - 단추: 구역 문안 복사(report.zoneReport, view_list.copyOut: 막히면 대체 글상자), 닫기(setState({cell: null})). Esc로도 닫는다.
//   열면 패널 제목으로 초점을 옮기고, 닫기·Esc로 닫으면 연 요소(지도·목록 항목)로 초점을 돌린다(그 요소가 다시 그려졌으면 같은 표지의 새 요소)
// - 패널 내용이 바뀌면(다른 구역·강우·점검 범위) 앞선 복사 알림과 대체 글상자를 걷는다(F13 검토 이월)
// - 패널은 cell_info를 받은 뒤 그린다. 그 그리기 오류는 onError(main.js renderFailed → 오류 띠)로 보낸다(F16)
// - 자리: 넓은 화면은 오른쪽 패널 칸의 고정 안내 바로 아래(지도·범례·지도 출처란을 가리지 않고, 고정 안내를 첫 화면 밖으로 밀지 않는다),
//   좁은 화면(900px 이하)은 화면 아래 시트(main.css).
//   좁은 화면에서 열 때 보던 지도의 아래 끝(지도 출처란)이 시트에 가리면 지도를 시트 위로 올린다(F16)
// 담당자 탭 문구 규칙: 항목은 명사형 개조식, 알림은 합니다체 한 문장. 금지어를 쓰지 않는다(예외 "침수 확률 아님", "구역 평균").
import { zoneTitle, elevText, zoneReport, FIELD_CHECKS, TRACE_CAVEAT } from './report.js';
import { percentileInGu, tierLabel } from './tiers.js';
import { cellRainMm, rainScenarioName } from './scenario.js';
import { BADGES, copyOut, dongIndex, dongRow, throwLater } from './view_list.js';

// ---- 고정 문구(계획 F14) ----
export const LABELS = Object.freeze({
  dong: '관할', tier: '점검 단계', rank: '구 내 순위', cond: '구역 조건 (구 내 위치)', rain: '구역 강우', home: '거주 현황', checks: '현장 확인', basis: '산정 근거',
});
export const SUB_LABELS = Object.freeze({ elev: '상대고도', slope: '경사', bldg: '건축물', trace: '과거 침수흔적' });
export const PANEL_BASIS = '강우·지형·건축물 조건과 2010·2011년 침수흔적 거리를 2020–2024년 서울시 침수흔적도(대부분 2022년 8월 호우, 피해 신청 기록 포함)에 학습한 AI 모형의 구 내 상대 순위(침수 확률 아님). 강우 시나리오 미적용 시 강우를 뺀 조건으로 결정';
export const INFO_FAIL = '구역 조건 자료를 불러오지 못했습니다.';
export const NO_TIER_NOTICE = '일부 구역의 값을 계산하지 못해 이번 화면에는 점검 단계와 구 내 순위를 표시하지 않습니다.';
export const PANEL_BUTTONS = Object.freeze({ copy: '구역 문안 복사', close: '닫기' });
const BADGE_TAIL = '(동 전체 기준)';
const NARROW = '(max-width: 900px)'; // main.css 하단 시트 분기점과 같다
const SHEET_GAP = 4; // 좁은 화면에서 지도 아래 끝과 시트 사이 여백(px)

// ---- 순수 도우미(node 테스트 대상) ----

const traceText = (d) => (d === 0 ? `2010·2011년 침수흔적도 안 (${TRACE_CAVEAT})` : `2010·2011년 침수흔적도에서 약 ${d}m (${TRACE_CAVEAT})`);

/**
 * 구역 상세 패널의 글자.
 * @param {{cell: {id: string, n_p4: number, ll: number[]}, tier: {tier: string, rank: number, total: number} | null,
 *   info: object | null, guValues: {elev: number[], slope: number[]}, dongRow: {hdong: string, top65: boolean, topBasic: boolean},
 *   gu: string, rain: object}} p
 *   tier가 null이면 순위를 매기지 못한 그리기(F12 가드), info는 그 칸의 cell_info 항목(없으면 null), guValues는 고른 구에서
 *   cell_info 항목이 있는 모든 칸의 elev_m·slope_deg, gu는 구 이름(문안 머리), rain은 상태의 강우 시나리오
 * @returns {{title: string, rows: Array<[string, string | string[]]>, checks: string[], basis: string, report: string | null,
 *   notice: string | null}} report는 tier가 null이면 null(복사 없음), notice는 그때의 안내 한 줄
 */
export function panelModel({ cell, tier, info, guValues, dongRow: dong, gu, rain }) {
  const z = info ?? null;
  const road = z?.road ?? null;
  const bjd = z?.bjd ?? null;
  const units = Number.isFinite(z?.units) ? z.units : null;
  const elevPct = z ? percentileInGu(guValues.elev, z.elev_m, 'asc') : null;
  const cond = z
    ? [
      `${SUB_LABELS.elev}: ${elevText(z.elev_m)}(구 내 낮은 순 상위 ${elevPct}%)`,
      `${SUB_LABELS.slope}: ${z.slope_deg.toFixed(1)}° (구 내 완만한 순 상위 ${percentileInGu(guValues.slope, z.slope_deg, 'asc')}%)`,
      `${SUB_LABELS.bldg}: 사용승인 ${z.apr_year}년 · 지상 ${z.grnd}층 · ${z.units_mean}세대 (구역 평균)`,
      `${SUB_LABELS.trace}: ${traceText(z.d1011_m)}`,
    ]
    : INFO_FAIL;
  const homes = `반지하 주택 ${cell.n_p4}곳(필지 기준)`;
  const home = [
    units === null ? homes : `${homes} · 해당 건물 전체 ${units}세대(반지하 세대 수 자료 없음)`,
    ...(dong.top65 ? [`${BADGES.top65}${BADGE_TAIL}`] : []),
    ...(dong.topBasic ? [`${BADGES.topBasic}${BADGE_TAIL}`] : []),
  ];
  const mm = cellRainMm(cell, rain); // 적용 안 함이면 null
  const rows = [[LABELS.dong, `${dong.hdong} 주민센터`]];
  if (tier) rows.push([LABELS.tier, tierLabel(tier.tier)], [LABELS.rank, `${tier.rank} / ${tier.total}`]);
  rows.push([LABELS.cond, cond]);
  if (Number.isFinite(mm)) rows.push([LABELS.rain, `시간당 ${Math.round(mm)}mm(시나리오)`]);
  rows.push([LABELS.home, home], [LABELS.checks, [...FIELD_CHECKS]], [LABELS.basis, PANEL_BASIS]);
  const report = tier
    ? zoneReport({ gu, road, bjd, hdong: dong.hdong, tierLabel: tierLabel(tier.tier), rank: tier.rank, total: tier.total, info: z, elevPct,
      n_p4: cell.n_p4, units, scenario: rainScenarioName(rain) })
    : null;
  return { title: zoneTitle({ road, bjd, hdong: dong.hdong }), rows, checks: [...FIELD_CHECKS], basis: PANEL_BASIS, report, notice: tier ? null : NO_TIER_NOTICE };
}

// ---- 화면 ----

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  e.append(...children);
  return e;
}

// 값 칸 꾸밈: 점검 단계는 크게, 산정 근거는 작게, 구역 조건 실패 한 줄은 흐리게
function valueClass(label, value) {
  if (label === LABELS.tier) return 'zp-tier';
  if (label === LABELS.basis) return 'zp-basis';
  if (label === LABELS.cond && value === INFO_FAIL) return 'zp-fail';
  return '';
}

function rowEl([label, value]) {
  const dd = el('dd', { class: valueClass(label, value) });
  if (Array.isArray(value)) dd.append(el('ul', {}, ...value.map((t) => el('li', { text: t }))));
  else dd.textContent = value;
  return el('div', { class: 'zp-row', 'data-panel-row': label }, el('dt', { text: label }), dd);
}

/**
 * @param {HTMLElement} root 절 #s3
 * @param {object} ctx data.loadCore의 Ctx(dongs·geo·loadCellInfo)
 * @param {(patch: object) => void} setState
 * @param {(e: Error) => void} [onError] cell_info를 받은 뒤 그리다 난 오류(받기 실패가 아니라 그리기 결함). 기본 view_list.throwLater
 * @returns {{render: (args: {gu: string, guName: string, cells: object[], tiers: Map | null, cell: string | null, rain: object,
 *   budget: number}) => void, clear: () => void}}
 */
export function initPanel(root, ctx, setState, onError = throwLater) {
  const $ = (sel) => root.querySelector(sel);
  const panel = $('#zone-panel');
  const title = $('#zone-panel-title');
  const notice = $('#zone-panel-notice');
  const rowsBox = $('#zone-panel-rows');
  const copyBtn = $('#zone-copy');
  const closeBtn = $('#zone-close');
  const status = $('#zone-copy-status');
  const fallback = $('#zone-copy-fallback');
  const dongs = dongIndex(ctx);
  const valuesOf = new WeakMap(); // cell_info 맵 → 구 값(guValues). 구별 캐시 맵이라 같은 구는 한 번만 센다
  let token = 0; // 늦게 도착한 cell_info로 앞선 구역을 그리지 않는다
  let shown = null; // 지금 보이는 구역 {id, sig, report}
  let trigger = null; // 패널을 연 요소 {el, key}(닫을 때 초점을 돌린다)

  // ---- 고정 문구·단추(한 번) ----
  copyBtn.textContent = PANEL_BUTTONS.copy;
  closeBtn.textContent = PANEL_BUTTONS.close;
  copyBtn.addEventListener('click', () => { if (shown?.report) copyOut(shown.report, status, fallback); });
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || panel.hidden || root.hidden) return;
    e.preventDefault();
    close();
  });

  // 숨긴다(초점은 옮기지 않는다). 구가 바뀌어 닫힐 때 앞선 여는 요소를 다음 열기에 물려주지 않는다
  function hide() {
    token += 1;
    shown = null;
    trigger = null;
    panel.hidden = true;
    root.classList.remove('zone-open');
    status.textContent = '';
    fallback.hidden = true;
  }

  // 닫기 단추·Esc: 바로 숨기고 연 요소로 초점을 돌린 뒤 상태에서 구역을 뺀다
  function close() {
    const back = trigger;
    hide();
    const target = back?.el.isConnected ? back.el : back?.key && root.querySelector(`[data-focus-key="${CSS.escape(back.key)}"]`);
    target?.focus();
    setState({ cell: null });
  }

  function guValuesOf(info, cells) {
    if (!info) return { elev: [], slope: [] };
    if (!valuesOf.has(info)) {
      const own = cells.map((c) => info[c.id]).filter(Boolean);
      valuesOf.set(info, { elev: own.map((v) => v.elev_m), slope: own.map((v) => v.slope_deg) });
    }
    return valuesOf.get(info);
  }

  function draw({ guName, cells, tiers, cell, rain, budget }, info) {
    const model = panelModel({
      cell, tier: tiers?.get(cell.id) ?? null, info: info?.[cell.id] ?? null, guValues: guValuesOf(info, cells),
      dongRow: dongRow(dongs, cell.dong), gu: guName, rain,
    });
    const sig = JSON.stringify([cell.id, rain, budget, model]);
    const opening = shown?.id !== cell.id;
    if (sig !== shown?.sig) {
      title.textContent = model.title;
      notice.textContent = model.notice ?? '';
      notice.hidden = model.notice === null;
      rowsBox.replaceChildren(...model.rows.map(rowEl));
      copyBtn.disabled = model.report === null;
      // 내용이 바뀌었으니 앞선 구역의 복사 알림·대체 글상자를 걷는다
      status.textContent = '';
      fallback.hidden = true;
    }
    shown = { id: cell.id, sig, report: model.report };
    panel.hidden = false;
    root.classList.add('zone-open');
    if (opening) {
      const a = document.activeElement;
      if (a && a !== document.body && !panel.contains(a)) trigger = { el: a, key: a.dataset?.focusKey ?? null };
      title.focus();
      keepMapAboveSheet();
    }
  }

  // 좁은 화면(하단 시트)에서 패널을 열 때 보던 지도의 아래 끝(지도 출처란)이 시트에 가리면 지도 아래 끝을 시트 바로 위로 올린다
  // (F16 390×844 캡처: 해시로 연 첫 화면에서 시트가 지도 전부를 가렸다. 출처란을 화면 밖으로 밀지 않는다는 OSM 표기 조건도 지킨다).
  // 지도가 화면 밖이거나(아래 목록에서 연 경우) 아래 끝이 이미 시트 위에 있으면 움직이지 않는다
  function keepMapAboveSheet() {
    if (!globalThis.matchMedia?.(NARROW).matches) return;
    const map = root.querySelector('#map');
    if (typeof map?.getBoundingClientRect !== 'function') return;
    const r = map.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= globalThis.innerHeight) return;
    const hidden = r.bottom - panel.getBoundingClientRect().top;
    if (hidden > 0) globalThis.scrollBy(0, hidden + SHEET_GAP);
  }

  /** 지도·목록을 그린 뒤 부른다. 구역이 없거나 지금 구의 공개 구역이 아니면 조용히 닫는다. */
  function render(args) {
    const t = ++token;
    const cell = args.cell ? args.cells.find((c) => c.id === args.cell) : undefined;
    if (!cell) {
      hide();
      return;
    }
    // 받지 못하면(404 null·거부) 구역 조건 실패 한 줄로 그린다. 거부는 data.js가 캐시하지 않아 다음 그리기에서 다시 받는다.
    // 그리기 오류는 onError로 보낸다(F16: 이 그리기는 render가 끝난 뒤라 main.js의 render 거부 경로를 타지 않는다)
    ctx.loadCellInfo(args.gu).then((info) => info ?? null, () => null).then((info) => {
      if (t === token) draw({ ...args, cell }, info);
    }).catch(onError);
  }

  /** 칸 파일을 받는 중이거나 받지 못했을 때·구가 바뀔 때: 앞선 구역 패널을 남기지 않는다. */
  function clear() {
    hide();
  }

  return { render, clear };
}
