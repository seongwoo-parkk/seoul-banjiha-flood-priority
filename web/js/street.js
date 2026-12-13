// 거리 사진 순수 도우미(DOM 없음, node 시험 대상. 로드뷰 Task 5a).
// - 구역 카드(view_panel.js)의 새 창 링크 2개와 로드뷰 미니 창(Task 5b)이 함께 쓴다. 키가 필요 없다(공식 링크 꼴).
// - 좌표 = 구역 가운데(cell.ll = [위도, 경도], 100m 구역 중심, 이미 공개된 값) 소수 5자리. 특정 건물을 가리키지 않는다.
// - 링크는 새 창(target _blank)이고 rel noopener noreferrer로 연 쪽 창과 주소를 넘기지 않는다.
import { esc } from './tablehtml.js';

/** 링크 순서(카드·되돌림 공통): 카카오맵 로드뷰 → 구글 스트리트뷰 */
export const STREET_KINDS = Object.freeze(['kakao', 'google']);
export const STREET_LABELS = Object.freeze({ kakao: '카카오 로드뷰', google: '구글 스트리트뷰' });
/** 구역 카드 링크 아래 안내 한 줄 */
export const STREET_NOTE = '외부 지도(새 창) · 구역 가운데 좌표 · 특정 건물 지목 아님';
/** 로드뷰 미니 창 상태(Task 5b의 data-rv-state 값): 대기 → 받는 중 → 보임 | 근처 로드뷰 없음 | 불러오기 실패 */
export const RV_STATES = Object.freeze(['idle', 'loading', 'ready', 'none', 'error']);
/** 미니 창을 띄우지 못할 때 한 줄 안내(그 뒤에 새 창 링크 2개) */
export const RV_TEXT = Object.freeze({ none: '이 구역 근처 로드뷰 없음', error: '로드뷰를 불러오지 못함' });

const KAKAO_ROADVIEW = 'https://map.kakao.com/link/roadview/';
const GOOGLE_PANO = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=';
const NEW_WINDOW = 'target="_blank" rel="noopener noreferrer"';

const coord = (v, lim) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;

/**
 * 구역 가운데 좌표의 거리 사진 링크.
 * @param {number[]} ll [위도, 경도]
 * @returns {{kakao: string, google: string} | null} 좌표가 숫자 두 개(위도 ±90, 경도 ±180 안)가 아니면 null
 */
export function streetLinks(ll) {
  if (!Array.isArray(ll) || !coord(ll[0], 90) || !coord(ll[1], 180)) return null;
  const lat = ll[0].toFixed(5);
  const lng = ll[1].toFixed(5);
  return { kakao: `${KAKAO_ROADVIEW}${lat},${lng}`, google: `${GOOGLE_PANO}${lat}%2C${lng}` };
}

const CONE_R = 18;       // 부채꼴 반지름(px, 그림 상자 40×40 가운데가 촬영 위치)
const CONE_HALF = 30;    // 부채꼴 반각(°) = 시야 60°
// 소수 2자리, -0 없음
const num = (v) => {
  const r = Math.round(v * 100) / 100;
  return String(r === 0 ? 0 : r);
};
// 방위각(0° = 북, 시계 방향) → SVG 좌표(y가 아래로)의 반지름 끝점
const tip = (deg) => {
  const a = (deg * Math.PI) / 180;
  return `${num(CONE_R * Math.sin(a))} ${num(-CONE_R * Math.cos(a))}`;
};

/**
 * 로드뷰가 바라보는 방향 부채꼴(지도 표지용 SVG 글자). 가운데(0, 0) = 촬영 위치, 0° = 북(위), 시계 방향.
 * 색은 currentColor(표지를 감싼 요소의 CSS color). 숫자가 아니면 0°(북).
 * @param {number} panDeg 카카오 Roadview viewpoint.pan(°)
 * @returns {string}
 */
export function coneSvg(panDeg) {
  const p = typeof panDeg === 'number' && Number.isFinite(panDeg) ? ((panDeg % 360) + 360) % 360 : 0;
  const d = `M0 0L${tip(p - CONE_HALF)}A${CONE_R} ${CONE_R} 0 0 1 ${tip(p + CONE_HALF)}Z`;
  return '<svg xmlns="http://www.w3.org/2000/svg" class="rv-cone" viewBox="-20 -20 40 40" width="40" height="40" aria-hidden="true" focusable="false">'
    + `<path d="${d}" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1"/></svg>`;
}

/**
 * 로드뷰 미니 창을 띄우지 못할 때의 내용: 한 줄 안내 + 새 창 링크 2개(카카오 로드뷰·구글 스트리트뷰). 좌표를 모르면 안내만.
 * 링크 표지는 data-rv-link(카드 링크의 data-street-link와 따로 센다).
 * @param {number[]} ll [위도, 경도]
 * @param {'none' | 'error'} reason none = 근처 로드뷰 없음, 그 밖 = 불러오기 실패
 * @returns {string}
 */
export function fallbackHtml(ll, reason) {
  const why = reason === 'none' ? 'none' : 'error';
  const links = streetLinks(ll);
  const as = links
    ? STREET_KINDS.map((k) => ` <a class="rv-link" href="${esc(links[k])}" ${NEW_WINDOW} data-rv-link="${k}">${esc(STREET_LABELS[k])}</a>`).join('')
    : '';
  return `<p class="rv-fallback" data-rv-reason="${why}"><span class="rv-fallback-text">${esc(RV_TEXT[why])}</span>${as}</p>`;
}
