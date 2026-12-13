// 화면 진입점(index.html의 type="module" 스크립트).
// 자료를 불러와 상단 탭 막대·하위 내비, 오류·합성 띠, 바닥글 출처, 화면을 붙이고 URL 해시가 바뀌면 다시 그린다.
// 첫 화면을 그린 뒤(자료 오류로 못 그린 경우도) body[data-ready="1"]을 건다. smoke가 이것을 기다린다.
// 탭(state.TABS): 담당자용 = s3 점검 순위·s4 동별 현황, 서비스 소개·검증 = s1 s2 s7 s8 s5 s9 s6 s10(화면 번호 ①–⑧),
// 수업 대응 = s11 하나(하위 내비 없음: 그 탭의 하위 내비가 index.html에 없어 renderNav가 하위 내비를 모두 숨긴다).
// 절 s1·s2는 view_story.js, s10은 refs.js, s11은 view_course.js(셋 다 상태와 무관해 처음 한 번 그린다), s3은 view_scenario.js, s4는 view_dong.js가 그린다.
// 분석 절 view_evidence.EVIDENCE_SECTIONS(s7·s8·s5·s9·s6)는 처음 들어갈 때 view_evidence.js가 evidence를 한 번 받아 그린다
// (ctx.base = 자료 폴더. s6 한계·시사점은 받는 파일 없이 목록만 그린다).
// 용어 단추(glossary.js, 설명 Task 6b)는 s11(처음 한 번), 분석 절(그린 뒤), 담당자 탭 흐름도 접힌 상자 #s3-how에만 단다.
// ④는 ③과 같은 상태(구·강우 시나리오·점검 범위)로 같은 단계 계산을 한다(F15. F12 호환 계산 입력은 뺐다).
// 화면은 setState(patch)로 상태를 바꾼다: 새 해시가 지금과 다르면 해시를 바꾸고(popstate·hashchange → 다시 그리기),
// 같으면 바로 다시 그린다. 어느 쪽이든 같은 draw를 거친다.
// 앱 안 이동(화면 안 해시 링크·탭·하위 내비를 누름, setState)으로 보이는 절이 바뀌면 맨 위로 올리고, 상자 번호 링크(data-goto-slide)로
// 왔으면 그 절을 그린 뒤 그 상자를 보인다(최종 검토 A2). 기록 이동(뒤로·앞으로)에서는 스크롤을 건드리지 않는다(후속 수정 G1):
// popstate에서 바로 그 절을 그려, 브라우저가 그 기록의 스크롤 위치를 되살릴 때 그 절이 이미 보이게 한다.
import { DEFAULT_STATE, TABS, tabOf, parseHash, toHash, resolveDataBase, scrollOnRender, plainClick, sectionOfHref } from './state.js';
import { checkMeta, loadCore } from './data.js';
import { newAttributions } from './format.js';
import { initScenario } from './view_scenario.js';
import { initDongCard } from './view_dong.js';
import { initStory } from './view_story.js';
import { initEvidence, EVIDENCE_SECTIONS } from './view_evidence.js';
import { initCourse } from './view_course.js';
import { initRefs } from './refs.js';
import { attachTerms, setTermLinks } from './glossary.js';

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
  // ⑧ 참고문헌(s10): 고정 APA 목록(바깥 링크만 있어 상태와 무관하다)
  initRefs(byId('s10'));
  // 수업 대응(s11): 고정 문장 표. 위치 링크는 아래 render의 data-goto 처리가 지금 상태의 해시로 고쳐 쓴다
  initCourse(byId('s11'));
  // 용어 단추(설명 Task 6b, glossary.js): 붙이는 자리는 수업 대응 절, 분석 절(그린 뒤, 아래 render), 담당자 탭 흐름도 접힌 상자(#s3-how)뿐이다.
  // 담당자 탭 그 밖의 영역(#s3·#s4 본문, 구역 카드)에는 걸지 않는다(카드는 색 근거의 "계산 방법" 단추 하나, view_panel.js)
  attachTerms(byId('s11'));
  // ③ 목록·구역 상세 패널이 cell_info를 받은 뒤 그리다 난 오류도 같은 renderFailed로 보낸다(F16. render가 끝난 뒤의 오류다)
  const scenario = initScenario(byId('s3'), ctx, setState, renderFailed);
  attachTerms(byId('s3-how')); // 흐름도 6단계는 initScenario → initPanel이 채운 뒤다
  const dongCard = initDongCard(byId('s4'), ctx, setState);

  // 본문 안 화면 이동 링크(② 빈틈 → 점검 순위 s3, 수업 대응 위치 링크, ③-6 → ⑧ 참고문헌). 내비처럼 지금 고른 구·비 상황을 이어 간다
  // (href="#s3"은 JS가 없을 때의 대체값)
  const retarget = (state) => {
    for (const a of document.querySelectorAll('main a[data-goto]')) a.href = hashOf({ ...state, section: a.dataset.goto });
  };
  let current = null; // 마지막으로 그린 상태(늦게 끝난 evidence 적재가 옛 상태로 고쳐 쓰지 않게)
  // 용어 풀이 창의 자세히 보기 링크도 지금 고른 구·강우 시나리오를 이어 간다(창을 열 때 주소를 만든다)
  setTermLinks((section) => hashOf({ ...(current ?? DEFAULT_STATE), section }));
  let shownSection = null; // 마지막으로 보인 절(최종 검토 A2)
  // 앱 안 이동으로 가려던 절(화면 안 해시 링크·탭·하위 내비를 누름, 화면의 setState). 다음 그리기에서 쓰고 잊는다.
  // 기록 이동(뒤로·앞으로)에는 이것이 없어 스크롤을 건드리지 않는다(후속 수정 G1, state.scrollOnRender)
  let intended = null;
  // 상자 번호 링크(data-goto-slide, 수업 대응 위치 링크 "③-6 …")를 누르면 {절, 상자}를 기억했다가 그 절의 상자가 그려진 뒤 보인다
  let pendingSlide = null;
  // 수정키·가운데 단추 누르기(새 탭·새 창)는 이 창의 이동이 아니라 기억하지 않는다(후속 수정 m5, state.plainClick)
  document.addEventListener('click', (e) => {
    if (!plainClick(e)) return;
    const a = e.target?.closest?.('a[href^="#"]');
    if (!a) return;
    intended = sectionOfHref(a.getAttribute('href'));
    // 용어 풀이 창(<main> 밖 dialog)의 상자 번호 링크도 같다
    if (a.closest('main, #term-dialog') && a.dataset.gotoSlide) pendingSlide = { section: a.dataset.goto, slide: a.dataset.gotoSlide };
  });
  // 사용자가 스스로 움직인 횟수(휠·터치 이동·키). 상자를 맞춘 뒤 움직였으면 지연 그림 뒤의 두 번째 맞춤을 하지 않는다(후속 수정 m5)
  let userInput = 0;
  for (const type of ['wheel', 'touchmove', 'keydown']) window.addEventListener(type, () => { userInput += 1; }, { passive: true });
  // 기억한 상자가 지금 절에 그려져 있으면 그 상자를 화면 위로 보이고 잊는다. 아직 없으면(분석 절 evidence 적재 중) 기다린다.
  // 상자 앞의 그림(지연 적재 PNG)이 나중에 들어오면 상자가 아래로 밀리므로, 그 그림을 바로 받게 하고 다 받은 뒤(최대 3초) 한 번 더 맞춘다
  const revealSlide = (state) => {
    const p = pendingSlide;
    if (!p || p.section !== state.section) return;
    const sec = byId(state.section);
    const box = sec?.querySelector(`[data-slide="${CSS.escape(p.slide)}"]`);
    if (!box) return;
    pendingSlide = null;
    box.scrollIntoView({ block: 'start' });
    const before = [...sec.querySelectorAll('img')].filter((img) => !img.complete && (box.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_PRECEDING));
    if (!before.length) return;
    for (const img of before) img.loading = 'eager';
    const loaded = before.map((img) => new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));
    const seen = userInput;
    Promise.race([Promise.all(loaded), new Promise((r) => { setTimeout(r, 3000); })]).then(() => {
      if (current?.section === state.section && userInput === seen) box.scrollIntoView({ block: 'start' });
    });
  };

  function render(state) {
    current = state;
    for (const sec of document.querySelectorAll('main > section')) sec.hidden = sec.id !== state.section;
    renderNav(state);
    retarget(state);
    // 앱 안 이동으로 절이 바뀌면 맨 위에서 시작한다(앞선 절의 스크롤 위치가 남아 본문 링크가 새 절 한가운데에 닿지 않게). 기록 이동·같은 절 안의
    // 상태 변화(구·강우 시나리오·점검 범위·구역)에는 스크롤하지 않는다. 다른 절로 가면 기억한 상자 링크는 잊는다
    if (scrollOnRender(shownSection, state.section, intended) === 'top') window.scrollTo(0, 0);
    intended = null;
    shownSection = state.section;
    if (pendingSlide && pendingSlide.section !== state.section) pendingSlide = null;
    revealSlide(state); // ①②·수업 대응·참고문헌처럼 이미 그려진 절의 상자
    // ③: 절을 보인 뒤에 그린다(지도 크기). render는 async라 그리기 오류는 모두 거부된 Promise로 와서 renderFailed를 탄다
    // (draw가 오류 띠를 걷은 뒤에 도착하므로 띠가 남는다). 칸 파일 받기 실패는 절 안에 적고 거부하지 않는다
    if (state.section === 's3') scenario.render(state).catch(renderFailed);
    // ④: 동기 부분의 오류는 draw의 catch로 간다. 칸을 받은 뒤의 그리기 오류는 거부된 Promise로 와서 같은 renderFailed를 탄다
    // (draw가 오류 띠를 걷은 뒤에 도착하므로 띠가 남는다). 칸 파일 받기 실패는 카드 안에 적고 거부하지 않는다
    if (state.section === 's4') dongCard.show(state.dong, state).catch(renderFailed);
    else dongCard.hide();
    // 발표용 분석 절: 첫 방문에만 evidence를 받는다(다시 들어오면 같은 Promise). 404는 절 안 안내, 그리기 오류는 오류 띠.
    // 첫 방문에는 절 본문(③-6의 ⑧ 링크 등)이 retarget 뒤에 생기므로 그린 뒤 한 번 더 고쳐 쓴다. 상자 번호 링크로 왔으면 그 상자를 보인다.
    // 용어 단추(설명 Task 6b)는 절을 그린 뒤 단다(다시 들어와도 같은 결과. 적재 실패 뒤 다시 그린 본문에도 단다)
    if (EVIDENCE_SECTIONS.includes(state.section)) {
      initEvidence(byId(state.section), ctx).then(() => { attachTerms(byId(state.section)); retarget(current); if (current === state) revealSlide(state); })
        .catch(renderFailed);
    }
  }

  // 화면이 setState로 다른 절에 갈 때(④ 동 지도 구역 → ③)도 앱 안 이동이다
  const intend = (section) => { intended = section; };
  return { render, intend };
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
      let drawn = null; // 마지막으로 그린 해시(popstate에서 그린 해시를 뒤따르는 hashchange가 다시 그리지 않게)
      let shell = null;
      const draw = () => {
        try {
          drawn = location.hash;
          state = parseHash(location.hash, ctx.meta);
          shell.render(state);
          setBand('error-band', []); // 앞선 그리기 실패의 띠를 걷는다
        } catch (e) {
          renderFailed(e);
        }
      };
      const setState = (patch) => {
        const next = hashOf({ ...state, ...patch });
        shell?.intend({ ...state, ...patch }.section);
        if (next === location.hash) draw();
        else location.hash = next;
      };
      shell = createShell(ctx, setState);
      // 기록 이동(뒤로·앞으로)은 popstate에서 바로 그린다: 브라우저는 popstate 다음에 그 기록의 스크롤 위치를 되살리므로 그때 그 절이 보여야
      // 위치가 맞다(앞 절이 짧으면 되살린 위치가 잘린다). 해시 링크를 누를 때도 popstate가 먼저 오면 여기서 그린다.
      // 뒤따르는 hashchange는 이미 그린 해시면 건너뛰고, popstate가 없는 경우만 그린다
      window.addEventListener('popstate', draw);
      window.addEventListener('hashchange', () => { if (location.hash !== drawn) draw(); });
      draw();
    } catch (e) {
      renderFailed(e);
    }
  } finally {
    document.body.dataset.ready = '1';
  }
}

boot();
