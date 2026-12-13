// 거리 사진 순수 도우미(web/js/street.js, 로드뷰 Task 5a) 시험.
// - streetLinks(ll): 카카오맵 로드뷰·구글 스트리트뷰 공식 링크 꼴, 좌표 = cell.ll(구역 가운데) 소수 5자리
// - coneSvg(panDeg): 로드뷰가 바라보는 방향 부채꼴(0° = 북, 시계 방향). 지도 표지(Task 5b)가 쓴다
// - RV_STATES: 미니 창 상태 이름(Task 5b의 data-rv-state 값)
// - fallbackHtml(ll, reason): 로드뷰를 띄우지 못할 때 한 줄 안내 + 새 창 링크 2개(target _blank, rel noopener noreferrer)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetLinks, coneSvg, RV_STATES, fallbackHtml, STREET_KINDS, STREET_LABELS, STREET_NOTE, RV_TEXT } from '../../web/js/street.js';
import { isFormalLine } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';

const KAKAO = 'https://map.kakao.com/link/roadview/';
const GOOGLE = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=';
// 담당자 탭 금지어(view_panel.test와 같은 목록). 예외는 고정 문구 "침수 확률 아님"뿐이다
const BANNED = /점수|구 평균|서울 평균|배수|위험도|상대 위험|확률|모형값|조건 유사도|영향도|평균의 [\d.]+배|때문/;

test('streetLinks: Kakao roadview and Google Street View URLs, character for character, 5 decimals', () => {
  assert.deepEqual(streetLinks([37.6, 126.9]), {
    kakao: 'https://map.kakao.com/link/roadview/37.60000,126.90000',
    google: 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.60000%2C126.90000',
  });
  // 6자리 이상은 5자리로 반올림(구역 가운데 좌표)
  assert.deepEqual(streetLinks([37.5665123, 126.9779876]), {
    kakao: `${KAKAO}37.56651,126.97799`,
    google: `${GOOGLE}37.56651%2C126.97799`,
  });
  assert.deepEqual(Object.keys(streetLinks([37.6, 126.9])), [...STREET_KINDS]);
  assert.deepEqual([...STREET_KINDS], ['kakao', 'google']);
  // 좌표를 모르면 null(링크를 만들지 않는다)
  for (const ll of [null, undefined, [], [37.6], [NaN, 126.9], [37.6, Infinity], ['37.6', '126.9'], [91, 126.9], [37.6, 181]]) {
    assert.equal(streetLinks(ll), null, JSON.stringify(ll));
  }
});

// coneSvg의 부채꼴 path "M0 0L x1 y1 A r r 0 0 1 x2 y2Z"(SVG 좌표: y가 아래로). 두 끝의 가운데 방향 = 바라보는 방향
const conePath = (svg) => {
  const m = svg.match(/<path d="M0 0L(-?[\d.]+) (-?[\d.]+)A(\d+) (\d+) 0 0 1 (-?[\d.]+) (-?[\d.]+)Z"/);
  assert.ok(m, svg);
  const [x1, y1, rx, ry, x2, y2] = m.slice(1).map(Number);
  return { x1, y1, rx, ry, x2, y2 };
};
const headingOf = ({ x1, y1, x2, y2 }) => ((Math.atan2(x1 + x2, -(y1 + y2)) * 180) / Math.PI + 360) % 360;   // 0° = 북(위), 시계 방향
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;

test('coneSvg: a sector pointing north at 0°, east at 90°, clockwise; angles wrap; non-finite = north', () => {
  const n = conePath(coneSvg(0));
  assert.ok(n.x1 < 0 && n.x2 > 0 && n.y1 < 0 && n.y2 < 0 && near(n.y1, n.y2, 0.01), JSON.stringify(n));   // 위(북)를 향함, 왼쪽 → 오른쪽(시계 방향)
  assert.equal(coneSvg(0).match(/<path d="[^"]+"/)[0], '<path d="M0 0L-9 -15.59A18 18 0 0 1 9 -15.59Z"');
  const e = conePath(coneSvg(90));
  assert.ok(e.x1 > 0 && e.x2 > 0 && e.y1 < 0 && e.y2 > 0 && near(e.x1, e.x2, 0.01), JSON.stringify(e));   // 오른쪽(동)을 향함, 위 → 아래(시계 방향)
  for (const [pan, want] of [[0, 0], [45, 45], [90, 90], [180, 180], [270, 270], [450, 90], [-90, 270], [359.5, 359.5]]) {
    assert.ok(near(headingOf(conePath(coneSvg(pan))), want) || near(headingOf(conePath(coneSvg(pan))), want - 360), `${pan}`);
  }
  for (const bad of [NaN, Infinity, undefined, null, 'x']) assert.equal(coneSvg(bad), coneSvg(0), String(bad));
  // -0 표기 없음, 한 요소짜리 SVG(화면 읽기 프로그램이 읽지 않음)
  for (const pan of [0, 90, 180, 270]) assert.ok(!/(^|[^\d])-0([^.\d]|$)/.test(coneSvg(pan)), coneSvg(pan));
  const svg = coneSvg(30);
  assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
  assert.match(svg, /aria-hidden="true"/);
  assert.equal(svg.split('<path ').length - 1, 1);
});

test('RV_STATES: the five mini window states in order, frozen', () => {
  assert.deepEqual([...RV_STATES], ['idle', 'loading', 'ready', 'none', 'error']);
  assert.ok(Object.isFrozen(RV_STATES));
});

// 링크(<a …>) 여는 태그 목록
const anchors = (html) => [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
const textOf = (html) => html.replace(/<[^>]+>/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean);

test('fallbackHtml: one notice line and the two new-window links (target _blank, rel noopener noreferrer)', () => {
  const ll = [37.6, 126.9];
  const links = streetLinks(ll);
  for (const [reason, line] of [['none', '이 구역 근처 로드뷰 없음'], ['error', '로드뷰를 불러오지 못함']]) {
    const html = fallbackHtml(ll, reason);
    assert.equal(RV_TEXT[reason], line);
    assert.deepEqual(textOf(html), [line, STREET_LABELS.kakao, STREET_LABELS.google], reason);
    const as = anchors(html);
    assert.equal(as.length, 2, reason);
    for (const a of as) {
      assert.match(a, / target="_blank"/);
      assert.match(a, / rel="noopener noreferrer"/);
    }
    // 주소는 속성 값으로 이스케이프(& → &amp;)
    assert.ok(as[0].includes(`href="${links.kakao}"`), as[0]);
    assert.ok(as[1].includes('href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=37.60000%2C126.90000"'), as[1]);
    assert.match(as[0], /data-rv-link="kakao"/);
    assert.match(as[1], /data-rv-link="google"/);
    assert.ok(!html.includes('data-street-link'));                          // 카드 링크 표지(smoke가 셈)와 겹치지 않는다
    assert.match(html, new RegExp(`data-rv-reason="${reason}"`));
  }
  // 모르는 이유는 'error' 안내, 좌표를 모르면 안내 한 줄뿐(링크 없음)
  assert.equal(fallbackHtml(ll, 'other'), fallbackHtml(ll, 'error'));
  const bare = fallbackHtml(null, 'none');
  assert.deepEqual(textOf(bare), ['이 구역 근처 로드뷰 없음']);
  assert.equal(anchors(bare).length, 0);
});

test('street wording: every screen line is formal (isFormalLine), free of internal codes and banned words', () => {
  assert.deepEqual({ ...STREET_LABELS }, { kakao: '카카오 로드뷰', google: '구글 스트리트뷰' });
  assert.equal(STREET_NOTE, '외부 지도(새 창) · 구역 가운데 좌표 · 특정 건물 지목 아님');
  const lines = [...Object.values(STREET_LABELS), STREET_NOTE, ...Object.values(RV_TEXT)];
  assert.equal(lines.length, 5);
  for (const s of lines) {
    assert.ok(isFormalLine(s), s);
    assert.ok(!INTERNAL_RE.test(s), s);
    assert.ok(!BANNED.test(s), s);
  }
  for (const s of textOf(fallbackHtml([37.6, 126.9], 'none') + fallbackHtml([37.6, 126.9], 'error'))) assert.ok(isFormalLine(s), s);
});
