// 화면 진입점(index.html의 type="module" 스크립트).
// 자료를 불러와 상단 탭 막대·하위 내비, 오류·합성 띠, 바닥글 출처, 화면을 붙이고 URL 해시가 바뀌면 다시 그린다.
// 첫 화면을 그린 뒤(자료 오류로 못 그린 경우도) body[data-ready="1"]을 건다. smoke가 이것을 기다린다.
// 탭(state.TABS): 담당자용 = s3 점검 순위·s4 동별 현황, 서비스 소개·검증 = s1 s2 s7 s8 s5 s9 s6(화면 번호 ①–⑦).
// 절 s1·s2는 view_story.js(상태와 무관해 처음 한 번 그린다), s3은 view_scenario.js, s4는 view_dong.js가 그린다.
// 분석 절 view_evidence.EVIDENCE_SECTIONS(s7·s8·s5·s9·s6)는 처음 들어갈 때 view_evidence.js가 evidence를 한 번 받아 그린다
// (ctx.base = 자료 폴더. s6 한계·시사점은 받는 파일 없이 목록만 그린다).
// ④는 ③과 같은 상태(구·강우 시나리오·점검 범위)로 같은 단계 계산을 한다(F15. F12 호환 계산 입력은 뺐다).
// 화면은 setState(patch)로 상태를 바꾼다: 새 해시가 지금과 다르면 해시를 바꾸고(hashchange → 다시 그리기),
// 같으면 바로 다시 그린다. 어느 쪽이든 같은 draw를 거친다.
import { DEFAULT_STATE, TABS, tabOf, parseHash, toHash, resolveDataBase } from './state.js';
import { checkMeta, loadCore } from './data.js';
import { newAttributions } from './format.js';
import { initScenario } from './view_scenario.js';
import { initDongCard } from './view_dong.js';
import { initStory } from './view_story.js';
import { initEvidence, EVIDENCE_SECTIONS } from './view_evidence.js';

const byId = (id) => document.getElementById(id);

function cell(tag, text) {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}

// 띠 하나에 줄들을 쓴다. 줄이 없으면 숨긴다.
function setBand(id, lines) {
  const band = byId(id);
  band.replaceChildren(...lines.map((t) => cell('p', t)));
  band.hidden = lines.length === 0;
}

// 바닥글 출처 목록(index.html에 정적으로 있다)에 meta.attribution 중 출처 이름이 바닥글(FABDEM 문장 포함)에 아직 없는 문구만 덧붙인다.
function appendAttribution(items) {
  const list = byId('attribution');
  const foot = list.closest('footer') ?? list;
  for (const t of newAttributions(foot.textContent, items)) list.append(cell('li', t));
}

// 현재 탭·절 표시(aria-current="page"). CSS도 이 속성으로 현재 링크를 칠한다.
function markCurrent(a, current) {
  if (current) a.setAttribute('aria-current', 'page');
  else a.removeAttribute('aria-current');
}

// 탭 막대와 하위 내비. 탭 링크는 그 탭의 첫 절로, 하위 내비 링크는 제 절로 가며 지금 고른 구·비 상황을 이어 간다
// (index.html의 href는 JS가 없을 때의 대체값). 현재 탭의 하위 내비만 보인다.
function renderNav(state) {
  const tab = tabOf(state.section);
  for (const a of document.querySelectorAll('#tabs a[data-tab]')) {
    a.href = hashOf({ ...state, section: TABS[a.dataset.tab][0] });
    markCurrent(a, a.dataset.tab === tab);
  }
  for (const nav of document.querySelectorAll('nav[data-tab-nav]')) nav.hidden = nav.dataset.tabNav !== tab;
  for (const a of document.querySelectorAll('nav[data-tab-nav] a[data-section]')) {
    a.href = hashOf({ ...state, section: a.dataset.section });
    markCurrent(a, a.dataset.section === state.section);
  }
}

// 상태 → 해시. toHash는 알 수 없는 비 입력에서 RangeError를 던지므로 그때는 기본 비 입력으로 쓴다.
function hashOf(state) {
  try {
    return toHash(state);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    return toHash({ ...state, rain: { ...DEFAULT_STATE.rain } });
  }
}

function createShell(ctx, setState) {
  // ①②: 그리기 오류는 그대로 던진다(boot의 catch → renderFailed. 첫 draw 전이라 오류 띠가 남는다)
  initStory(document.querySelector('main'), ctx);
  // ③ 목록·구역 상세 패널이 cell_info를 받은 뒤 그리다 난 오류도 같은 renderFailed로 보낸다(F16. render가 끝난 뒤의 오류다)
  const scenario = initScenario(byId('s3'), ctx, setState, renderFailed);
  const dongCard = initDongCard(byId('s4'), ctx, setState);

  function render(state) {
    for (const sec of document.querySelectorAll('main > section')) sec.hidden = sec.id !== state.section;
    renderNav(state);
    // 본문 안 화면 이동 링크(② 빈틈 → 점검 순위 s3). 내비처럼 지금 고른 구·비 상황을 이어 간다(href="#s3"은 JS가 없을 때의 대체값)
    for (const a of document.querySelectorAll('main a[data-goto]')) a.href = hashOf({ ...state, section: a.dataset.goto });
    // ③: 절을 보인 뒤에 그린다(지도 크기). render는 async라 그리기 오류는 모두 거부된 Promise로 와서 renderFailed를 탄다
    // (draw가 오류 띠를 걷은 뒤에 도착하므로 띠가 남는다). 칸 파일 받기 실패는 절 안에 적고 거부하지 않는다
    if (state.section === 's3') scenario.render(state).catch(renderFailed);
    // ④: 동기 부분의 오류는 draw의 catch로 간다. 칸을 받은 뒤의 그리기 오류는 거부된 Promise로 와서 같은 renderFailed를 탄다
    // (draw가 오류 띠를 걷은 뒤에 도착하므로 띠가 남는다). 칸 파일 받기 실패는 카드 안에 적고 거부하지 않는다
    if (state.section === 's4') dongCard.show(state.dong, state).catch(renderFailed);
    else dongCard.hide();
    // 발표용 분석 절: 첫 방문에만 evidence를 받는다(다시 들어오면 같은 Promise). 404는 절 안 안내, 그리기 오류는 오류 띠
    if (EVIDENCE_SECTIONS.includes(state.section)) initEvidence(byId(state.section), ctx).catch(renderFailed);
  }

  return { render };
}

// 화면 그리기 실패는 코드 결함이다. 오류 띠를 띄우고, 같은 오류를 비동기로 다시 던져 잡히지 않은 예외로 남긴다
// (콘솔·CDP Runtime.exceptionThrown에 보이게 해서 smoke가 실패하게 한다).
function renderFailed(e) {
  setBand('error-band', [`화면을 그리지 못했습니다(${e.message}).`]);
  setTimeout(() => { throw e; });
}

// 자료 적재 실패(파일 없음·네트워크)와 계약 불일치는 예상할 수 있는 상황이라 오류 띠만 띄운다. 절은 index.html에서 숨겨 둔 채로 둔다.
export async function boot() {
  try {
    let ctx;
    try {
      const base = resolveDataBase(location.search, location.hostname);
      ctx = await loadCore(base);
      ctx.base = base; // 절별로 나중에 받는 파일(evidence)의 폴더
    } catch (e) {
      setBand('error-band', [`자료를 불러오지 못했습니다(${e.message}).`]);
      return;
    }
    const { errors, warnings } = checkMeta(ctx.meta);
    setBand('warning-band', warnings);
    if (errors.length) {
      setBand('error-band', errors);
      return;
    }
    try {
      appendAttribution(ctx.meta.attribution);
      let state = null; // 마지막으로 그린 상태
      let shell = null;
      const draw = () => {
        try {
          state = parseHash(location.hash, ctx.meta);
          shell.render(state);
          setBand('error-band', []); // 앞선 그리기 실패의 띠를 걷는다
        } catch (e) {
          renderFailed(e);
        }
      };
      const setState = (patch) => {
        const next = hashOf({ ...state, ...patch });
        if (next === location.hash) draw();
        else location.hash = next;
      };
      shell = createShell(ctx, setState);
      window.addEventListener('hashchange', draw);
      draw();
    } catch (e) {
      renderFailed(e);
    }
  } finally {
    document.body.dataset.ready = '1';
  }
}

boot();
