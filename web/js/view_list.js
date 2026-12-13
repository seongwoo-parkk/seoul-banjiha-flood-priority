// 화면 ③ 동 주민센터별 점검 대상(F13). view_scenario.js가 지도를 그린 뒤 같은 단계로 부른다.
// - 표: 칸이 있는 동마다 한 줄(tr[data-dong-row]). 단계별 구역 수(점검 범위와 무관), 점검 범위 안 반지하 주택 수, 동 특성 배지.
//   줄 순서는 tiers.tierCountsByDong(범위 안 반지하 주택 수 내림차순, 동점은 동 코드)
// - 관할 주민센터 칸은 ④ 동별 현황 링크다(a[data-dong-link], F15). href는 부르는 쪽이 준 dongHref(동 코드)로 그릴 때마다 맞춘다
// - 펼침(<details>): 그 동의 점검 범위 안 구역(rank순). 항목은 버튼이고(Enter로도 열린다) 누르면 setState({cell: id})
// - 구역명은 cell_info(road·bjd)로 report.zoneTitle이 만든다. cell_info를 받기 전·받지 못하면 "{행정동} 일원"으로 그리고, 받으면 다시 그린다
//   (받은 구는 이 모듈이 기억해 다음 그리기부터 바로 구역명을 쓴다)
// - 목록 복사(report.dongListTsv), 구 점검 계획 문안 복사(report.guPlanReport), 인쇄(window.print, 인쇄 전용 블록 .print-only)
// - 복사가 막히면(권한 거부·비보안 출처·clipboard 없음) 문안을 읽기 전용 글상자에 선택 상태로 두고 COPY_FAIL을 알린다.
//   목록을 다시 그리면(서명이 바뀌면) 앞선 복사 알림과 글상자를 걷는다(F13 검토 이월)
// - 점검 순위를 매기지 못한 그리기(view_scenario.tierModel의 tiers null)는 범위 안 구역 없이 그리고, 범위 줄(화면·인쇄)을 비우고,
//   복사·인쇄 단추를 끈다(F16)
// - cell_info를 받은 뒤 다시 그리다 난 오류는 onError(main.js renderFailed → 오류 띠)로 보낸다(F16)
// - 동 이름·배지 표(dongIndex·dongRow)와 복사 도우미(copyText·copyOut)는 구역 상세 패널(view_panel.js, F14)도 쓴다
// 인쇄 전용 블록의 고정 글자(머리·머리 아래 줄·고정 안내·범례)는 view_scenario.js가 채우고, 범위 줄·동별 목록은 이 모듈이 채운다.
// 담당자 탭 문구 규칙: 항목은 명사형 개조식, 알림은 합니다체. 금지어(Global Constraints)를 쓰지 않는다.
import { TIERS, inScope, tierLabel, tierCountsByDong } from './tiers.js';
import { zoneTitle, dongListTsv, guPlanReport } from './report.js';

// ---- 고정 문구(계획 F13) ----
export const COPY_OK = '복사했습니다.';
export const COPY_FAIL = '복사하지 못해 문안을 선택 상태로 두었으니 직접 복사하십시오.';
export const LIST_CAPTION = '동 주민센터별 점검 대상';
export const LIST_COLUMNS = Object.freeze(['관할 주민센터', '최우선', '우선', '차순위', '대상 반지하 주택(필지 기준)', '동 특성(동 전체)']);
export const BADGES = Object.freeze({ top65: '고령 인구 비율 높음', topBasic: '기초수급 비율 높음' });
export const BUTTONS = Object.freeze({ copyList: '목록 복사', print: '인쇄', copyPlan: '구 점검 계획 문안 복사' });

const MISSING = '–';
const fmtN = (n) => n.toLocaleString('ko-KR');

// ---- 순수 도우미(node 테스트 대상) ----

/**
 * 동 코드 → 동 표시 정보. 경계 파일(dong.geojson) props를 깔고 그 위에 동 표(ctx.dongs: 공개 동, 배지 top_p65·top_pbasic 포함)를 덮는다.
 * @param {{geo: {features?: object[]}, dongs: Map<string, object>}} ctx
 * @returns {Map<string, {dong?: string, top_p65?: boolean, top_pbasic?: boolean}>}
 */
export function dongIndex(ctx) {
  const dongs = new Map((ctx.geo.features ?? []).map((f) => [f.properties.adm_cd2, f.properties]));
  for (const [code, d] of ctx.dongs) dongs.set(code, d);
  return dongs;
}

/** 동 하나의 이름·배지(동 전체 기준). 표에 없는 동은 코드를 이름으로 쓰고 배지는 없다. */
export function dongRow(dongs, code) {
  const d = dongs.get(code);
  return { hdong: d?.dong ?? code, top65: d?.top_p65 === true, topBasic: d?.top_pbasic === true };
}

/**
 * 동별 점검 대상. rows는 tierCountsByDong의 줄(순서 그대로)에 동 이름·배지·범위 안 구역 항목을 붙인 것이다.
 * tierMap이 null(순위를 매기지 못한 그리기)이면 모든 칸을 그 외로 본다: 동 줄은 모두 있고 범위 안 구역은 없다.
 * @param {{cells: object[], tierMap: Map<string, {tier: string, rank: number}> | null, budgetPct: number,
 *   dongs: Map<string, {dong?: string, top_p65?: boolean, top_pbasic?: boolean}>, info: object | null}} p
 *   dongs는 동 코드 → 동 표 행(이름 dong, 배지 top_p65·top_pbasic). 없는 동은 코드를 이름으로 쓴다.
 *   info는 cell_info의 cells 맵(id → {road, bjd, …}) 또는 null
 * @returns {{rows: Array<{adm_cd2, hdong, t1, t2, t3, cells, p4, top65, topBasic, items: Array<{id, title, tierLabel, rank, n_p4}>}>,
 *   nCells: number, nP4: number}}
 */
export function listModel({ cells, tierMap, budgetPct, dongs, info }) {
  const tiers = tierMap ?? new Map();
  const hdongOf = (code) => dongRow(dongs, code).hdong;
  const items = new Map(); // 동 코드 → 범위 안 구역 항목
  for (const c of cells) {
    const t = tiers.get(c.id);
    if (!t || !inScope(t.tier, budgetPct)) continue;
    const z = info?.[c.id];
    const item = { id: c.id, title: zoneTitle({ road: z?.road ?? null, bjd: z?.bjd ?? null, hdong: hdongOf(c.dong) }), tierLabel: tierLabel(t.tier), rank: t.rank, n_p4: c.n_p4 };
    if (!items.has(c.dong)) items.set(c.dong, []);
    items.get(c.dong).push(item);
  }
  const rows = tierCountsByDong(cells, tiers, budgetPct).map(({ dong, t1, t2, t3, cells: n, p4 }) => {
    const { hdong, top65, topBasic } = dongRow(dongs, dong);
    return { adm_cd2: dong, hdong, t1, t2, t3, cells: n, p4, top65, topBasic, items: (items.get(dong) ?? []).sort((a, b) => a.rank - b.rank) };
  });
  return { rows, nCells: rows.reduce((s, r) => s + r.cells, 0), nP4: rows.reduce((s, r) => s + r.p4, 0) };
}

/**
 * 글자를 클립보드에 쓴다. writeText가 없거나(비보안 출처·옛 브라우저) 거부·예외면 'fallback'(화면이 문안을 선택 상태로 둔다).
 * @returns {Promise<'ok' | 'fallback'>}
 */
export async function copyText(text, clipboard = globalThis.navigator?.clipboard) {
  if (typeof clipboard?.writeText !== 'function') return 'fallback';
  try {
    await clipboard.writeText(text);
    return 'ok';
  } catch {
    return 'fallback';
  }
}

/**
 * 문안을 복사하고 결과를 알린다(목록·구역 상세 패널 공용). 성공하면 COPY_OK와 글상자 숨김, 막히면 읽기 전용 글상자에 문안을 넣어
 * 보이고 초점을 옮겨 전체 선택한 뒤 COPY_FAIL을 알린다.
 * @param {string} text
 * @param {HTMLElement} status 알림 줄(role="status")
 * @param {HTMLTextAreaElement} fallback 대체 글상자
 */
export async function copyOut(text, status, fallback) {
  if ((await copyText(text)) === 'ok') {
    fallback.hidden = true;
    status.textContent = COPY_OK;
    return;
  }
  fallback.value = text;
  fallback.hidden = false;
  fallback.focus();
  fallback.select();
  status.textContent = COPY_FAIL;
}

/** 펼침 목록 항목 글자. */
export const zoneItemText = ({ title, tierLabel: label, rank, n_p4 }) => `${title} · ${label} · 구 내 ${rank}위 · 반지하 주택 ${n_p4}곳`;

/** 인쇄 목록 항목 글자(구 내 순위를 함께 적는다). */
export const printItemText = ({ title, tierLabel: label, rank, n_p4 }) => `${title} · ${label} · 구 내 ${rank}위 · 반지하 주택 ${n_p4}곳`;

/** 표 위·인쇄 머리의 범위 줄. 점검 순위를 매기지 못한 그리기(ranked false)는 빈 글자("0개 구역"이 대상 없음처럼 읽히지 않게). */
export const scopeLine = ({ guName, budgetLabel, nCells, nP4, ranked = true }) => (ranked
  ? `${guName} 점검 범위 ${budgetLabel}: ${fmtN(nCells)}개 구역 · 반지하 주택 ${fmtN(nP4)}곳(필지 기준)`
  : '');

/**
 * 받은 뒤 그리기(비동기)의 오류 기본 처리: 잡히지 않은 예외로 다시 던진다(콘솔·smoke에 보이게).
 * 화면에서는 main.js가 renderFailed(오류 띠)를 onError로 넘긴다(F16).
 */
export function throwLater(e) {
  setTimeout(() => { throw e; });
}

/** 목록 복사 글자: 주민센터(표 줄 순서)별로 범위 안 구역을 rank순으로 적은 TSV. */
export function listTsv(model) {
  return dongListTsv(model.rows.flatMap((r) => r.items.map((it) => ({ hdong: r.hdong, ...it }))));
}

/** 구 점검 계획 문안. scenario는 scenario.rainScenarioName 값(적용 안 함이면 null). */
export function planText({ guName, budgetLabel, scenario, model }) {
  return guPlanReport({ gu: guName, budgetLabel, nCells: model.nCells, nP4: model.nP4, byDong: model.rows, scenario });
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

/**
 * @param {HTMLElement} root 절 #s3
 * @param {object} ctx data.loadCore의 Ctx(dongs·geo·loadCellInfo)
 * @param {(patch: object) => void} setState
 * @param {(e: Error) => void} [onError] cell_info를 받은 뒤 다시 그리다 난 오류(받기 실패가 아니라 그리기 결함). 기본 throwLater
 * @returns {{render: (args: {gu: string, guName: string, cells: object[], tiers: Map | null, budgetPct: number, budgetLabel: string,
 *   scenario: string | null, tag: string | null, cell: string | null, dongHref: (code: string) => string}) => void, clear: () => void}}
 *   dongHref는 동 코드 → ④ 동별 현황 해시(지금 상태를 이어 간다). 첫 그리기(동기)의 오류는 render가 그대로 던진다
 */
export function initList(root, ctx, setState, onError = throwLater) {
  const $ = (sel) => root.querySelector(sel);
  const section = $('#s3-list');
  const table = $('#s3-list-table');
  const status = $('#s3-copy-status');
  const fallback = $('#s3-copy-fallback');
  const buttons = { copyList: $('#s3-copy-list'), print: $('#s3-print'), copyPlan: $('#s3-copy-plan') };
  // 동 이름: 동 표(공개 동, 배지 포함)를 앞에 두고, 동 표에 없는 동은 경계 파일의 이름을 쓴다
  const dongs = dongIndex(ctx);

  const infoByGu = new Map(); // 받은 cell_info(구 → cells 맵 | null). 받지 못한 구는 넣지 않는다(다음 그리기에서 다시 받는다)
  let token = 0; // 늦게 도착한 cell_info로 앞선 그리기를 다시 그리지 않는다
  let last = null; // 마지막으로 그린 목록 {sig, model, guName, budgetLabel, scenario}
  const open = new Set(); // 펼친 동(같은 구 안에서 다시 그려도 펼친 채로 둔다)
  let openGu = null;

  // ---- 고정 문구(한 번) ----
  $('#s3-list-title').textContent = LIST_CAPTION;
  for (const [key, b] of Object.entries(buttons)) b.textContent = BUTTONS[key];

  buttons.copyList.addEventListener('click', () => { if (last) copyOut(listTsv(last.model), status, fallback); });
  buttons.copyPlan.addEventListener('click', () => { if (last) copyOut(planText(last), status, fallback); });
  buttons.print.addEventListener('click', () => globalThis.print());

  function headRow(budgetPct) {
    const off = (k) => (k >= 1 && k <= TIERS.length && !inScope(TIERS[k - 1].key, budgetPct) ? { class: 'tier-off' } : {});
    return el('thead', {}, el('tr', {}, ...LIST_COLUMNS.map((t, k) => el('th', { scope: 'col', ...off(k) }, t))));
  }

  function dongBody(r, budgetPct) {
    const tierCell = (t) => el('td', { class: inScope(t.key, budgetPct) ? 'num' : 'num tier-off' }, String(r[t.key]));
    const badges = [r.top65 && BADGES.top65, r.topBasic && BADGES.topBasic].filter(Boolean).map((t) => el('span', { class: 'badge', text: t }));
    const body = el('tbody', { 'data-dong': r.adm_cd2 },
      el('tr', { 'data-dong-row': r.adm_cd2 },
        el('th', { scope: 'row' }, el('a', { href: '#s4', 'data-dong-link': r.adm_cd2, 'data-focus-key': `l:${r.adm_cd2}`, text: `${r.hdong} 주민센터` })),
        ...TIERS.map(tierCell),
        el('td', { class: 'num', text: `${fmtN(r.p4)}곳` }),
        badges.length ? el('td', {}, ...badges) : el('td', { class: 'muted', text: MISSING })));
    if (r.items.length === 0) return body;
    const details = el('details', {},
      el('summary', { 'data-focus-key': `d:${r.adm_cd2}`, text: `구역 목록 (${fmtN(r.cells)}개 구역)` }),
      el('ul', { class: 'zone-list' }, ...r.items.map((it) => {
        const b = el('button', { type: 'button', 'data-cell': it.id, 'data-focus-key': `c:${it.id}`, text: zoneItemText(it) });
        b.addEventListener('click', () => setState({ cell: it.id }));
        return el('li', { 'data-zone-item': it.id }, b);
      })));
    details.open = open.has(r.adm_cd2);
    details.addEventListener('toggle', () => (details.open ? open.add(r.adm_cd2) : open.delete(r.adm_cd2)));
    body.append(el('tr', { class: 'zone-row' }, el('td', { colspan: String(LIST_COLUMNS.length) }, details)));
    return body;
  }

  function printList(model, scope, tag) {
    $('#s3-print-scope').textContent = scope;
    $('#s3-print-tag').textContent = tag ?? '';
    $('#s3-print-tag').hidden = tag === null;
    $('#s3-print-list').replaceChildren(...model.rows.filter((r) => r.items.length > 0).map((r) => el('section', { class: 'print-dong' },
      el('h3', { text: `${r.hdong} 주민센터 · ${fmtN(r.cells)}개 구역 · 반지하 주택 ${fmtN(r.p4)}곳` }),
      el('ul', {}, ...r.items.map((it) => el('li', { text: printItemText(it) }))))));
  }

  function markSelected(cell) {
    for (const b of table.querySelectorAll('button[data-cell]')) {
      if (b.dataset.cell === cell) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
  }

  function draw(args, info) {
    const { gu, guName, cells, tiers, budgetPct, budgetLabel, scenario, tag, cell, dongHref } = args;
    const model = listModel({ cells, tierMap: tiers, budgetPct, dongs, info });
    const scope = scopeLine({ guName, budgetLabel, nCells: model.nCells, nP4: model.nP4, ranked: tiers !== null });
    const sig = JSON.stringify([gu, scope, tag, tiers === null, model]);
    if (gu !== openGu) {
      open.clear();
      openGu = gu;
    }
    if (sig !== last?.sig) {
      // 다시 그려도 초점(구역 항목·펼침 제목)을 같은 자리에 둔다
      const key = table.contains(document.activeElement) ? document.activeElement.dataset.focusKey : undefined;
      table.replaceChildren(headRow(budgetPct), ...model.rows.map((r) => dongBody(r, budgetPct)));
      if (key) table.querySelector(`[data-focus-key="${key}"]`)?.focus({ preventScroll: true });
      $('#s3-list-scope').textContent = scope;
      printList(model, scope, tag);
      for (const b of Object.values(buttons)) b.disabled = tiers === null;
      // 목록이 바뀌었으니 앞선 목록의 복사 알림·대체 글상자를 걷는다(F13 검토 이월)
      status.textContent = '';
      fallback.hidden = true;
    }
    last = { sig, model, guName, budgetLabel, scenario };
    // ④ 동 링크: 표를 다시 만들지 않은 그리기(강우 시나리오·보기만 바뀜)에서도 지금 상태를 이어 가게 매번 맞춘다
    for (const a of table.querySelectorAll('a[data-dong-link]')) a.href = dongHref(a.dataset.dongLink);
    markSelected(cell);
    section.hidden = false;
  }

  /** 지도를 그린 뒤 부른다. cell_info를 아직 받지 않은 구면 동 이름 제목으로 먼저 그리고, 받으면 다시 그린다. */
  function render(args) {
    const t = ++token;
    if (infoByGu.has(args.gu)) {
      draw(args, infoByGu.get(args.gu));
      return;
    }
    draw(args, null);
    // 받지 못하면 동 이름 제목을 그대로 둔다(구역 상세 패널이 알린다). 받은 뒤 다시 그리다 난 오류는 onError로 보낸다(F16)
    ctx.loadCellInfo(args.gu).then((info) => {
      infoByGu.set(args.gu, info ?? null);
      if (t === token) draw(args, info ?? null);
    }, () => {}).catch(onError);
  }

  /** 칸 파일을 받는 중이거나 받지 못했을 때: 앞선 구의 목록을 남기지 않는다. */
  function clear() {
    token += 1;
    last = null;
    section.hidden = true;
    table.replaceChildren();
    status.textContent = '';
    fallback.hidden = true;
    $('#s3-list-scope').textContent = '';
    $('#s3-print-scope').textContent = '';
    $('#s3-print-tag').hidden = true;
    $('#s3-print-list').replaceChildren();
  }

  return { render, clear };
}
