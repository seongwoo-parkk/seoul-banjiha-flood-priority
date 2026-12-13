// 로드뷰 미니 창(로드뷰 Task 5b, 계획 docs/superpowers/plans/2026-12-12-explain-rank.md). ③ 담당자 탭 넓은 화면(901px 이상)에서 구역을 고르면
// 지도(#map) 오른쪽 아래(확대·축소 단추·출처란·띠 범례 위) 작은 창(320×200)에 구역 가운데에서 가장 가까운 카카오 로드뷰를 띄운다.
// - 계기: view_scenario가 구역 카드를 그리는 자리(panel.render 바로 뒤)에서 sync(cell | null). 카드가 숨으면(닫기·Esc·구 변경·구역 없는 그리기)
//   view_panel onHide → sync(null)로 창·지도 표지를 함께 닫는다(Esc 차례: 용어 풀이 창 → 카드와 로드뷰 창)
// - sync(cell): 바로 창을 보이고 data-rv-state="loading". 실제 키 받기·카카오 호출은 뒤따름 지연 400ms(그 안에 다른 구역이면 앞 구역 호출 없음).
//   같은 구역 다시 그리기(점검 범위·강우 변경)는 아무것도 하지 않는다. 구역 id → panoId(근처 없음 = null)를 세션 동안 기억한다(같은 구역 재호출 없음)
// - SDK: 첫 실제 호출에만 /api/kakao-key(서버 환경 변수 KAKAO_JS_KEY. 브라우저용 공개 키, 카카오에 등록한 도메인에서만 동작) → 카카오 가이드 방식
//   script(https://dapi.kakao.com/v2/maps/sdk.js, appkey·autoload=false) → kakao.maps.load(cb). 실패는 'error'(새 창 링크). 10초 초과·kakao 없음은
//   세션 동안 기억하고, 키 받기 실패·503·script 오류는 다음 선택이 다시 시도한다(아래 다시 시도). 잡히지 않은 Promise 거부를 남기지 않는다.
//   키는 script 주소에만 들어간다(로그·오류 글자에 없음)
// - RoadviewClient.getNearestPanoId(위치, 50m, cb) → panoId 있으면 Roadview(세션에 하나, 다음 구역은 setPanoId), 없으면 'none'.
//   카카오가 준비된 뒤 3초 안에 초기화 완료(첫 사진 = init, 그 뒤 사진 = panoid_changed)가 없으면 'error'(빈 창 방지).
//   'none'·'error' → street.fallbackHtml(한 줄 안내 + 새 창 링크 2개)
// - 단추(오른쪽 위 둥근 어두운 원): ⤢ 크게 보기(aria-pressed, 지도 폭·높이 50%) ↔ 작게(어느 쪽이든 카드 다시 두기), ✕ 닫기 = 창·지도 표지만
//   닫는다(카드는 열린 채, 창이 장애물에서 빠지므로 카드를 다시 두어 기하가 허락하면 범례를 비킴: Task 7 발견·Ruling 33, Review Focus 3 우선. 초점은 카드 제목).
//   ✕로 닫은 구역은 같은 구역 다시 그리기로는 다시 열지 않고, 지도·목록에서 다시 고르면(pick) 기억한 panoId로 다시 연다
// - 지도 표지(marker = map.roadviewMarker): 촬영 위치 점 + 바라보는 방향 부채꼴(street.coneSvg). 사진이 보인 뒤 position_changed·
//   viewpoint_changed로 갱신하고, 다른 구역·닫기·실패 때 지운다
// - 겹침(Ruling 24 개정): 작은 창은 카드 자리 계산의 단단한 장애물, 크게 보기는 무른 장애물(obstacles의 soft: true, 범례보다 앞 순서).
//   카드가 비키지 못해 겹치면 두 크기 모두 창이 카드 위(main.css z-index 1015 > 카드 1010)라 창 안 카카오 로고·저작권 표시가 가리지 않는다.
//   고른 구역이 창 사각형(여백 = 칸 반 폭 + 8px) 안이면 지도를 왼쪽·위 중 덜 움직이는 쪽으로 그만큼 옮긴다(panMap, view_panel과 같은 방식)
// - 다시 시도(검토 Minor 2·3, Ruling 27, 사용자 행동에서만·시계로는 하지 않음): 키 받기 실패·503·SDK script 오류면 SDK를 비워 다음 구역 선택이
//   다시 받는다(실패한 script는 지워 문서의 SDK script는 늘 하나 이하, 키 받기는 시도마다 한 번). 3초 문 뒤라도 같은 열기의 init이 오면 'ready'.
//   'error'인 구역을 다시 고르면(pick) 기억한 panoId로 다시 연다(getNearestPanoId 다시 부르지 않음)
// - 창 아래 위치(Step 4 실측 결함 (c)): 고정 120px 대신 bottomOf()(view_scenario가 잰 확대·축소 단추·띠 범례 위 끝 → rvBottom)로 그 위에 둔다.
//   창 사각형은 열기·크기 바꾸기·measure()(지도 크기·범례 변경) 때만 잰다(지도 이동 중 매 프레임 묻는 obstacles는 레이아웃을 읽지 않는다)
// - 같은 사진 판정(Step 4 실측 결함 (a)): 카카오 getPanoId()는 불러오기 전에도 요청한 값을 돌려주므로, init·panoid_changed 때 기록한
//   "실제로 불러온 panoId"만 믿는다. setPanoId 없이 바로 'ready'는 불러온 panoId = 마지막 요청(requested) = 이 열기일 때만이고(수정 3회차),
//   마지막 요청을 아직 불러오지 않은 Roadview(진행 중·3초 문에 걸려 멈춤)는 다음 열기에서 새로 만들어 앞 요청의 늦은 이벤트가 상태·표지를 바꾸지 못한다
// - 창 안의 누르기·끌기·휠은 Leaflet 지도로 번지지 않는다(지도 끌기·확대·강우 중심 옮기기 없음). 카카오 로고·저작권 표시는 가리지 않는다
// - 좁은 화면(900px 이하)에서는 아무것도 하지 않고, 넓은 화면에서 연 창은 좁아지면 닫는다
// 모듈 최상위에서 DOM을 건드리지 않는다(node 시험 tests/web/roadview.test.js).
import { esc } from './tablehtml.js';
import { fallbackHtml } from './street.js';

export const RV_DELAY_MS = 400; // 뒤따름 지연(구역을 빠르게 바꾸는 동안 카카오를 부르지 않는다)
export const RV_INIT_MS = 3000; // 카카오 준비 뒤 사진 초기화를 기다리는 시간
export const RV_SDK_MS = 10000; // 키 받기 + SDK 받기 + kakao.maps.load를 기다리는 시간
export const RV_RADIUS_M = 50; // 구역 가운데에서 찾는 로드뷰 반경(m)
export const RV_FLOOR_GAP = 12; // 창 아래 끝과 확대·축소 단추·띠 범례 위 끝 사이(px)
/** 창 고정 글자: 창 이름 · 받는 중 · 크게 보기 단추 · 닫기 단추 */
export const RV_UI = Object.freeze({ label: '구역 가운데 로드뷰', loading: '로드뷰 불러오는 중', enlarge: '크게 보기', close: '닫기' });

const KEY_PATH = '/api/kakao-key';
const SDK_URL = 'https://dapi.kakao.com/v2/maps/sdk.js';
const NARROW = '(max-width: 900px)'; // main.css 하단 시트 분기점과 같다
const ZONE_MARGIN = 8; // 고른 구역과 창 사이 여백(px, 칸 반 폭에 더한다)
const STOP = Object.freeze(['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu']);
const NO_MARKER = Object.freeze({ set() {}, remove() {} });

/**
 * 고른 구역이 창 사각형(여백 포함) 안이면 지도를 옮길 양(px). 왼쪽(dx)·위(dy) 중 덜 움직이는 쪽. 밖이거나 자리를 모르면 null.
 * view_scenario.panMap(dx, dy)에 그대로 준다(지도 내용은 거꾸로 움직여 구역이 창 왼쪽·위 여백 끝에 온다).
 * @param {{x: number, y: number} | null} pt 구역의 지도 안 화면 좌표
 * @param {{x: number, y: number, w: number, h: number} | null} rect 창 사각형(지도 안 px)
 * @param {number} [margin]
 * @returns {{dx: number, dy: number} | null}
 */
export function panOutOf(pt, rect, margin = ZONE_MARGIN) {
  if (!pt || !rect) return null;
  const left = rect.x - margin;
  const top = rect.y - margin;
  if (!(pt.x > left && pt.x < rect.x + rect.w + margin && pt.y > top && pt.y < rect.y + rect.h + margin)) return null;
  const dx = pt.x - left;
  const dy = pt.y - top;
  return dx <= dy ? { dx, dy: 0 } : { dx: 0, dy };
}

/**
 * 창의 CSS bottom(지도 안쪽 아래 끝에서 px): 확대·축소 단추 묶음 위 끝과 지도 위에 뜬 띠 범례 위 끝 중 높은 쪽보다 RV_FLOOR_GAP 위
 * (Step 4 실측 결함 (c): 고정 120px은 1200×800·1280×800에서 높이 134px 띠 범례의 위 39px를 덮었다). 출처란은 단추 아래라 함께 비킨다.
 * 소수는 올린다. 지도 아래 끝을 모르거나 잰 위 끝이 하나도 없으면 null(main.css 기본 120px)
 * @param {{mapBottom: number, zoomTop: number | null, stripTop: number | null}} m 같은 좌표계(페이지 px)의 지도 안쪽 아래 끝·단추 위 끝·띠 위 끝
 * @returns {number | null}
 */
export function rvBottom({ mapBottom, zoomTop, stripTop }) {
  const tops = [zoomTop, stripTop].filter(Number.isFinite);
  if (!Number.isFinite(mapBottom) || tops.length === 0) return null;
  return Math.ceil(mapBottom - Math.min(...tops)) + RV_FLOOR_GAP;
}

// p가 ms 안에 끝나지 않으면 거부. p의 늦은 거부도 여기서 받는다(잡히지 않은 거부가 남지 않는다)
function within(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('roadview timeout')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

// 다음 구역 선택에서 다시 시도해도 되는 실패(키 받기 실패·503, SDK script 오류. 검토 Minor 3, Ruling 27)
const retryable = (message) => Object.assign(new Error(message), { retry: true });

// 키 받기(시도마다 한 번) → SDK script(가이드 방식) → kakao.maps.load. 오류 글자에 키를 넣지 않는다.
// script 오류면 그 script를 문서에서 지운다(다시 시도해도 문서의 SDK script는 늘 하나 이하). script는 받았는데 kakao가 없거나 load가 던지면
// 다시 시도하지 않는다(같은 script를 다시 넣게 되므로)
function loadSdk() {
  return Promise.resolve()
    .then(() => fetch(KEY_PATH, { headers: { Accept: 'application/json' } }))
    .then((r) => {
      if (!r.ok) throw new Error(`roadview key ${r.status}`);
      return r.json();
    })
    .then((body) => {
      const key = body?.key;
      if (typeof key !== 'string' || key === '') throw new Error('roadview key missing');
      return key;
    })
    .catch(() => { throw retryable('roadview key failed'); })
    .then((key) => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.onload = () => {
        try {
          const maps = globalThis.kakao?.maps;
          if (typeof maps?.load !== 'function') throw new Error('roadview sdk missing');
          maps.load(() => resolve(globalThis.kakao));
        } catch (e) {
          reject(e);
        }
      };
      s.onerror = () => {
        s.remove?.();
        reject(retryable('roadview sdk failed'));
      };
      s.async = true;
      s.src = `${SDK_URL}?appkey=${encodeURIComponent(key)}&autoload=false`;
      document.head.append(s);
    }));
}

/**
 * @param {HTMLElement} box #rv-mini(지도 #map 안. 자식 .rv-view·.rv-msg·.rv-size·.rv-close)
 * @param {{marker?: {set: (ll: number[], pan: number) => void, remove: () => void}, anchorOf?: (id: string) => ({x: number, y: number, r?: number} | null),
 *   panMap?: (dx: number, dy: number) => void, onLayout?: () => void, onClosed?: () => void}} [deps]
 *   marker = 지도 표지, anchorOf·panMap = view_scenario의 구역 자리·지도 옮기기, onLayout = 창이 열리거나 크기가 바뀌거나 ✕로 닫혀 장애물이 달라졌을 때
 *   카드 다시 두기, onClosed = ✕로 닫고 카드를 다시 둔 뒤(초점을 카드로 돌린다)
 * @returns {{sync: (cell: {id: string, ll: number[]} | null) => void, pick: (id: string) => void, avoid: () => void, measure: () => void,
 *   obstacles: () => Array<{x: number, y: number, w: number, h: number, soft?: boolean}>}} obstacles = 작은 창 [사각형](단단한 장애물),
 *   크게 보기 [{...사각형, soft: true}](무른 장애물), 닫힘 []
 */
export function initRoadview(box, {
  marker = NO_MARKER, anchorOf = () => null, panMap = () => {}, onLayout = () => {}, onClosed = () => {}, bottomOf = () => null,
} = {}) {
  const view = box.querySelector('.rv-view');
  const msg = box.querySelector('.rv-msg');
  const sizeBtn = box.querySelector('.rv-size');
  const closeBtn = box.querySelector('.rv-close');
  const memo = new Map(); // 구역 id → panoId | null(50m 안에 없음). 세션 동안
  let sdk = null; // 카카오 SDK Promise(성공은 세션 동안, 다시 시도해도 되는 실패면 null로 돌려 다음 선택이 다시 받는다)
  let client = null; // RoadviewClient
  let rv = null; // Roadview(정상이면 세션에 하나. 초기화되지 않았거나 불러오기가 끝나지 않은 채 다음 열기가 오면 새로 만든다)
  let rvInit = false; // 지금 Roadview의 첫 사진 init이 왔는가(그 뒤 사진은 panoid_changed로 본다)
  // 지금 Roadview가 실제로 불러온 panoId(init·panoid_changed가 왔을 때의 값). 카카오 getPanoId()는 불러오기 전에도 요청한 값을 돌려주므로
  // "같은 사진이면 바로 'ready'"는 이 값만 본다(Step 4 실측 결함 (a): 그 값을 믿어 B를 고르고 A의 사진으로 'ready'가 됐다)
  let shownPano = null;
  // 지금 Roadview에 마지막으로 setPanoId한 panoId. 불러온 panoId(shownPano)와 다르면 그 요청이 진행 중이거나 끝나지 않았다(수정 3회차)
  let requested = null;
  let token = 0; // 열기·닫기마다 늘린다. 늦게 온 응답·이벤트를 버린다
  let waiting = null; // 사진을 기다리는 열기 {t: token, pano}(3초 문이 'error'로 바꿔도 남아, 늦은 init이 'ready'로 되살린다)
  let cur = null; // 창이 보이는 구역 {id, ll}
  let dismissed = null; // ✕로 닫은 구역 id(다시 고르거나 다른 구역·카드 닫힘이면 지운다)
  let retry = null; // 'error'인 지금 구역을 사용자가 다시 골랐다(pick) → 다음 sync가 다시 연다(시계로는 다시 시도하지 않는다)
  let state = 'idle';
  let big = false;
  let rect = null; // 창 사각형(지도 안 px). 열기·크기 바꾸기·measure 때만 잰다
  let timer = null; // 뒤따름 지연
  let gate = null; // 초기화 3초 문

  box.setAttribute('aria-label', RV_UI.label);
  sizeBtn.setAttribute('aria-label', RV_UI.enlarge);
  sizeBtn.setAttribute('aria-pressed', 'false');
  closeBtn.setAttribute('aria-label', RV_UI.close);
  for (const type of STOP) box.addEventListener(type, (e) => e.stopPropagation());
  sizeBtn.addEventListener('click', toggle);
  // ✕: 창·지도 표지만 닫는다(카드는 열린 채). 창이 장애물에서 빠지므로 카드를 다시 두고(창 때문에 덮던 범례를 이제 비킬 수 있으면 비킴,
  // Task 7 발견·Ruling 33), 그다음 초점을 카드 제목으로 돌린다(onClosed, 동작 그대로)
  closeBtn.addEventListener('click', () => {
    if (!cur) return;
    dismissed = cur.id;
    close();
    onLayout();
    onClosed();
  });
  globalThis.matchMedia?.(NARROW)?.addEventListener?.('change', (e) => { if (e.matches && cur) close(); });

  const narrow = () => globalThis.matchMedia?.(NARROW)?.matches === true;

  function setState(s) {
    state = s;
    box.setAttribute('data-rv-state', s);
  }

  // 창 아래 위치(bottomOf → rvBottom: 확대·축소 단추·띠 범례 위)를 정한 뒤 창 사각형을 잰다. 열기·크기 바꾸기·relayout 때만 부른다
  function measure() {
    const b = cur && !box.hidden ? bottomOf() : null;
    box.style.bottom = Number.isFinite(b) ? `${b}px` : '';
    box.style.maxHeight = Number.isFinite(b) ? `calc(100% - ${b + 10}px)` : '';
    const r = cur && !box.hidden ? { x: box.offsetLeft, y: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight } : null;
    rect = r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0 ? r : null;
  }

  // 지도 크기·범례 배치가 바뀐 뒤(view_scenario 지도 resize): 다시 재고, 창 사각형이 바뀌었으면 카드를 다시 둔다
  function relayout() {
    if (!cur) return;
    const before = JSON.stringify(rect);
    measure();
    if (JSON.stringify(rect) !== before) onLayout();
  }

  function avoid() {
    if (!cur || !rect) return;
    const pt = anchorOf(cur.id);
    const d = panOutOf(pt, rect, (pt?.r ?? 0) + ZONE_MARGIN);
    if (d) panMap(d.dx, d.dy);
  }

  function clearTimers() {
    clearTimeout(timer);
    clearTimeout(gate);
    timer = null;
    gate = null;
  }

  function close() {
    token += 1;
    clearTimers();
    waiting = null;
    retry = null;
    const was = cur !== null;
    cur = null;
    big = false;
    box.classList.remove('rv-big');
    sizeBtn.setAttribute('aria-pressed', 'false');
    box.hidden = true;
    setState('idle');
    msg.innerHTML = '';
    rect = null;
    if (was) marker.remove();
  }

  function open(cell) {
    token += 1;
    const t = token;
    clearTimers();
    waiting = null;
    retry = null;
    if (cur) marker.remove();
    cur = { id: cell.id, ll: cell.ll };
    setState('loading');
    msg.innerHTML = `<span class="rv-wait">${esc(RV_UI.loading)}</span>`;
    box.hidden = false;
    measure();
    onLayout();
    avoid();
    timer = setTimeout(() => {
      timer = null;
      run(cell, t);
    }, RV_DELAY_MS);
  }

  // 뒤따름 지연 뒤 실제 호출: SDK(성공할 때까지 선택마다 한 번 시도) → 3초 문 → 기억한 panoId 또는 getNearestPanoId.
  // 키 받기 실패·503·SDK script 오류는 sdk를 비워 다음 구역 선택(또는 같은 구역 다시 고르기)이 다시 받는다(검토 Minor 3, Ruling 27).
  // 시간 초과(script가 아직 받는 중일 수 있음)·kakao 없음은 기억한다(문서에 SDK script를 둘 넣지 않는다)
  function run(cell, t) {
    if (!sdk) {
      const attempt = within(loadSdk(), RV_SDK_MS);
      sdk = attempt;
      attempt.catch((e) => { if (e?.retry && sdk === attempt) sdk = null; });
    }
    sdk.then((kakao) => {
      if (t !== token) return;
      // 3초 문: 'error'로 바꾸되 기다림(waiting)은 남겨, 이 열기의 늦은 init이 오면 'ready'로 되살린다(검토 Minor 2, Ruling 27).
      // 요청한 사진이 끝나지 않은 Roadview는 requested ≠ shownPano로 남아 다음 열기에서 새로 만든다(Step 4 실측 결함 (a))
      gate = setTimeout(() => { if (t === token && state === 'loading') fail('error', true); }, RV_INIT_MS);
      const pos = new kakao.maps.LatLng(cell.ll[0], cell.ll[1]);
      if (memo.has(cell.id)) {
        show(kakao, memo.get(cell.id), pos, t);
        return;
      }
      client ??= new kakao.maps.RoadviewClient();
      client.getNearestPanoId(pos, RV_RADIUS_M, (pano) => {
        memo.set(cell.id, pano ?? null);
        if (t !== token) return;
        try {
          show(kakao, pano ?? null, pos, t);
        } catch {
          fail('error');
        }
      });
    }).catch(() => { if (t === token) fail('error'); });
  }

  function show(kakao, pano, pos, t) {
    if (t !== token) return;
    if (pano === null) {
      fail('none');
      return;
    }
    // 다음 Roadview는 버리고 새로 만든다(이 열기가 새 init을 기다리고, 버린 것의 늦은 이벤트는 무시): 첫 사진 init이 오지 않은 것, 마지막 요청을
    // 아직 불러오지 않은 것(진행 중이거나 3초 문에 걸려 멈춤). 실측(2026-12-12, 같은 Roadview에서 A 보임 → B 요청 → A 요청): 곧바로면 A 요청이
    // 무시되어 B로 끝나고, 50ms 뒤면 B가 취소되고, 150ms 이상이면 B 이벤트가 먼저 온다. 같은 Roadview에서는 이벤트가 어느 요청의 것인지 가릴 수 없다
    const pending = requested !== null && String(requested) !== String(shownPano);
    if (rv && (!rvInit || pending)) {
      rv = null;
      view.replaceChildren();
    }
    if (!rv) {
      const inst = new kakao.maps.Roadview(view);
      rv = inst;
      rvInit = false;
      shownPano = null;
      requested = null;
      const on = (type, fn) => kakao.maps.event.addListener(inst, type, () => { if (inst === rv) fn(); });
      // 불러오기 이벤트 때의 panoId를 "실제로 불러온 값"으로 기록한다(기다리는 열기가 없어도: 닫은 뒤 끝난 불러오기)
      const seen = () => { shownPano = inst.getPanoId?.() ?? waiting?.pano ?? null; };
      on('init', () => {
        rvInit = true;
        seen();
        loaded();
      });
      on('panoid_changed', () => {
        if (!rvInit) return;
        seen();
        loaded();
      });
      on('position_changed', follow);
      on('viewpoint_changed', follow);
    } else rv.relayout?.();
    waiting = { t, pano };
    // 바로 'ready'(setPanoId 없이)는 불러온 사진 = 마지막 요청 = 이 열기의 panoId일 때만(진행 중인 다른 요청이 없을 때. 수정 3회차)
    if (shownPano !== null && String(shownPano) === String(pano) && String(requested) === String(pano)) {
      loaded();
      return;
    }
    requested = pano;
    rv.setPanoId(pano, pos);
  }

  // 기다리던 사진이 보였다(실제로 불러온 panoId가 이 열기의 panoId): 'ready', 받는 중 글자·되돌림 링크를 걷고 지도 표지를 둔다.
  // 3초 문이 'error'로 바꾼 같은 열기도 되살린다
  function loaded() {
    if (waiting === null || waiting.t !== token || !(state === 'loading' || state === 'error')) return;
    if (String(shownPano) !== String(waiting.pano)) return;
    waiting = null;
    clearTimeout(gate);
    gate = null;
    setState('ready');
    msg.innerHTML = '';
    follow();
  }

  // 지도 표지 = 지금 사진의 촬영 위치 + 바라보는 방향(viewpoint.pan)
  function follow() {
    if (state !== 'ready' || !cur || !rv) return;
    const p = rv.getPosition?.();
    const ll = [p?.getLat?.(), p?.getLng?.()];
    if (!ll.every(Number.isFinite)) return;
    marker.set(ll, rv.getViewpoint?.()?.pan);
  }

  // keepWaiting: 3초 문에서만 참(이 열기의 늦은 init이 오면 loaded가 'ready'로 되살린다)
  function fail(reason, keepWaiting = false) {
    if (!cur) return;
    clearTimeout(gate);
    gate = null;
    if (!keepWaiting) waiting = null;
    setState(reason);
    msg.innerHTML = fallbackHtml(cur.ll, reason);
    marker.remove();
  }

  // ⤢: 작게 ↔ 크게(지도 폭·높이 50%). 작은 창은 단단한 장애물, 크게 보기는 무른 장애물(카드가 비킬 수 있을 때만 비킴, Ruling 24 개정).
  // 두 크기 모두 겹치면 창이 카드 위(main.css). 장애물이 바뀌므로 어느 쪽이든 카드를 다시 둔다
  function toggle() {
    if (!cur) return;
    big = !big;
    box.classList.toggle('rv-big', big);
    sizeBtn.setAttribute('aria-pressed', String(big));
    measure();
    rv?.relayout?.();
    onLayout();
    if (big) avoid();
  }

  /** 구역 카드와 같은 구역(없으면 null)으로 창을 맞춘다. */
  function sync(cell) {
    if (!cell) {
      dismissed = null;
      if (cur) close();
      return;
    }
    if (narrow()) {
      if (cur) close();
      return;
    }
    if (dismissed !== null && dismissed !== cell.id) dismissed = null;
    if (dismissed === cell.id) return;
    if (cur?.id === cell.id && retry !== cell.id) return; // 같은 구역 다시 그리기는 아무것도 하지 않는다
    open(cell);
  }

  /**
   * 지도·목록에서 구역을 골랐다(사용자 행동). 같은 구역을 다시 고르면 ✕로 닫은 창을 다시 열고, 그 구역이 'error'면 다시 시도한다
   * (기억한 panoId로 다시 열기, 비운 SDK면 다시 받기. 검토 Minor 2·3, Ruling 27). 'none'·'ready'·'loading'은 그대로다
   */
  function pick(id) {
    if (dismissed === id) dismissed = null;
    if (cur?.id === id && state === 'error') retry = id;
  }

  return { sync, pick, avoid, measure: relayout, obstacles: () => (!cur || !rect ? [] : [big ? { ...rect, soft: true } : rect]) };
}
