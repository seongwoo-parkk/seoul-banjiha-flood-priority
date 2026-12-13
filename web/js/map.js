// 지도(Leaflet 1.9.4, 전역 L). index.html이 고전 <script>로 vendor/leaflet-1.9.4/leaflet.js를 이 모듈보다 먼저 불러온다.
// 배경지도 설정은 basemap.js 한 곳에 있다. 타일이 실패하면 경계만 보이는 것이 기본 동작이다(D14, Review Focus 5).
import { BASEMAP, SEOUL_BOUNDS } from './basemap.js';
import { cellBounds, outlineSegments } from './geo.js';
import { coneSvg } from './street.js';
import { DONG_LINE_COLOR, GU_LINE_COLOR, STORM_LINE_COLOR, PRIO_LINE_COLOR, HALO_LINE_COLOR, TIER_OTHER_LINE_COLOR, SELECTED_LINE_COLOR } from './colors.js';

export const CENTER = [37.5665, 126.978]; // 서울시청(가상 호우 기본 중심의 대체값으로도 쓴다)
const ZOOM = 11;
const TILE_ERRORS_OFF = 3; // 타일 오류가 이만큼 나면 배경지도를 내리고 경계만 보인다(D14)
const TILES_OFF_TEXT = '배경지도를 불러오지 못해 경계선만 표시합니다.';

// 선 스타일(색은 colors.js). 배경 타일이 없어도 읽히도록 동 경계는 가는 회색 선, 구 경계는 굵게 그린다.
// 칸 채움 불투명도는 밝은 OSM 배경 위에서도 밝은 색이 배경과 구별되도록 높게 둔다. 채움 색은 부르는 쪽(colors.js)이 정한다.
const DONG_LINE = { color: DONG_LINE_COLOR, weight: 1, opacity: 1, fill: false };
const GU_LINE = { color: GU_LINE_COLOR, weight: 2.5, opacity: 1, fill: false };
const CELL_BASE = { color: DONG_LINE_COLOR, weight: 0.5, opacity: 1, fillOpacity: 0.85 };
const STORM_LINE = { color: STORM_LINE_COLOR, weight: 2, dashArray: '6 4', fill: false };
// 그 외 칸 테두리(화면 v3 수정 1회차): 칸 기본 선(CELL_BASE 0.5px #666) 대신 1px 진회색. 옅은 배경지도 위에서 그 외 칸이 바탕에
// 묻히지 않게 한다. view_scenario.tierStyle이 그 외 칸 스타일의 line으로 주고 tierCellLayer가 칸 기본 선 위에 덮어쓴다
export const CELL_OTHER_LINE = Object.freeze({ color: TIER_OTHER_LINE_COLOR, weight: 1 });

// 이중선 테두리(③·④ 점검 범위 안 구역 SCOPE_LINE·SCOPE_LINE_DONG, 지금 화면에서 쓰지 않는 cellLayer의 먼저 볼 구역 CELL_PRIO): 흰 바깥선(halo) 위에 검은 선.
// 흰 선이 검은 선 양쪽으로 haloPad px씩 보여 가장 진한 채움(#084594) 위에서도, 밝은 채움 위에서도 테두리가 보인다. 범례 표본도 이 값으로 그린다.
export const DOUBLE_LINE = Object.freeze({ color: PRIO_LINE_COLOR, halo: HALO_LINE_COLOR, haloPad: 2 });
export const PARTIAL_DASH = '6 4'; // 점선 범례 표본(view_scenario.doubleLineSwatch의 dashed)
export const CELL_PRIO = Object.freeze({ color: PRIO_LINE_COLOR, weight: 2.5 }); // cellLayer의 먼저 볼 구역 검은 선(지금 화면에서 쓰지 않는다. ④는 F15에서 뺐다)
// ③ 점검 범위 안 구역 테두리(F12, 굵기는 F16 캡처로 정하고 화면 v3 수정 1회차에서 다시 정함). ③은 공개 칸 범위에 0.25 단위 줌으로 맞추며
// (view_scenario FIT_CELLS), 은평구 100m 구역 한 변은 1536×864에서 약 6.6px(줌 13), 같은 화면에서 가상 강우 집중 입력을 열면 약 4.7px(줌 12.5),
// 1920×1080에서 약 7.9px(줌 13.25)이다. 25개 구 중 가장 작은 경우는 공개 칸이 넓게 퍼진 서초구의 1536×864 입력 연 화면(줌 12, 약 3.3px)이다.
// 선은 칸 경계 가운데에 그려져 칸 안쪽으로 전체 폭의 절반씩 들어온다. 처음에는 칸마다 전체 폭 1.75px(검은 선 0.75 + 흰 바깥선 2 × 0.5)를
// 그렸으나 위험 색을 진한 파랑으로 바꾼 뒤(화면 v3) 6.6px 구역에서 테두리로 보이지 않고 칸이 더 진해 보이기만 했다(시각 검토 Important 2).
// 그래서 검은 선 1.25 + 흰 바깥선 2 × 0.75 = 2.75px로 굵히고, 칸마다가 아니라 범위 안 구역 묶음의 바깥 둘레 하나로 그린다(merged,
// geo.outlineSegments). 칸마다 2.75px를 두르면 6.6px 구역의 가운데 약 3.9px에만 색이 남아 최우선·우선이 구별되지 않았다(2026-12-07 캡처).
// 둘레로 그리면 묶음 안쪽 구역은 색이 그대로 보이고, 둘레 구역만 바깥쪽 약 1.4px가 선에 덮인다. 홀로 떨어진 범위 안 구역은 네 변이 다 그려져
// 칸마다 그릴 때와 같다(가장 작은 3.3px 구역에서는 색이 약 0.5px만 남는다. 그 화면은 확대해서 본다).
// 그 외 칸 테두리(CELL_OTHER_LINE 1px)보다 굵다. ③ 범례 표본(view_scenario.doubleLineSwatch)도 이 굵기다
export const SCOPE_LINE = Object.freeze({ color: PRIO_LINE_COLOR, weight: 1.25, haloPad: 0.75, merged: true });
// ④ 동 안 지도의 점검 범위 안 구역 테두리(최종 검토 Minor 6). ④는 동 하나에 맞춰 100m 구역 한 변이 수십 px이라 ③의 1.75px 선은 가는 흰 윤곽으로
// 읽힌다. 전체 폭 = 검은 선 2 + 흰 바깥선 2 × 1 = 4px(칸 안쪽으로 2px). ④ 범례 표본도 이 값이다
export const SCOPE_LINE_DONG = Object.freeze({ color: PRIO_LINE_COLOR, weight: 2, haloPad: 1 });

// ③ 구역 상세를 연 구역 표시(화면 v3 Task 4 수정 1회차 Important 1: 1920×1080의 8px 구역은 촘촘한 구역들 사이에서 어느 것을 열었는지 알 수 없었다).
// 주황(SELECTED_LINE_COLOR = --vw-point) 3px 선을 흰 바깥선(양쪽 1px씩) 위에 칸 범위 그대로 그린다. view_scenario가 모든 칸·경계·범위 선 위에 얹고
// 구역을 닫거나 구를 바꾸면(칸을 다시 그릴 때) 걷는다
export const SELECTED_LINE = Object.freeze({ color: SELECTED_LINE_COLOR, weight: 3, halo: HALO_LINE_COLOR, haloPad: 1 });

/**
 * 구역 상세를 연 구역의 겹층 [흰 바깥선, 주황 선]. 채움·클릭이 없다(아래 칸이 클릭을 받는다).
 * class는 zone-sel-halo·zone-sel: 칸(cell)·점검 범위 표지를 달지 않는다(smoke 개수와 path.cell 순서가 그대로다)
 * @param {{ll: number[]}} cell
 */
export function selectedCellLayer(cell) {
  const common = { opacity: 1, fill: false, interactive: false };
  const b = cellBounds(cell.ll);
  return L.layerGroup([
    L.rectangle(b, { ...common, color: SELECTED_LINE.halo, weight: SELECTED_LINE.weight + 2 * SELECTED_LINE.haloPad, className: 'zone-sel-halo' }),
    L.rectangle(b, { ...common, color: SELECTED_LINE.color, weight: SELECTED_LINE.weight, className: 'zone-sel' }),
  ]);
}

// 겹쳐 그릴 두 선 스타일 [흰 바깥선, 검은 선]. 둘 다 채움·클릭이 없다(아래 동·칸의 말풍선과 클릭이 그대로 작동한다).
function doubleLineStyles(weight, dashArray = null, haloPad = DOUBLE_LINE.haloPad) {
  const common = { opacity: 1, fill: false, interactive: false, lineJoin: 'round' };
  return [
    { ...common, color: DOUBLE_LINE.halo, weight: weight + 2 * haloPad, dashArray: null },
    { ...common, color: DOUBLE_LINE.color, weight, dashArray },
  ];
}

// 칸 테두리 겹층: 고른 칸마다 흰 바깥선 사각형을 모두 그린 뒤 검은 선 사각형을 그린다(이웃 칸의 흰 선이 검은 선을 덮지 않게).
// 사각형 하나에 class 하나(haloClass·lineClass)를 단다. 채움·클릭이 없다.
function cellOutlines(cells, weight, haloPad, haloClass, lineClass) {
  const [halo, line] = doubleLineStyles(weight, null, haloPad);
  return [
    ...cells.map((c) => L.rectangle(cellBounds(c.ll), { ...halo, className: haloClass })),
    ...cells.map((c) => L.rectangle(cellBounds(c.ll), { ...line, className: lineClass })),
  ];
}

/**
 * 서울 지도. 이동은 SEOUL_BOUNDS 안으로 묶고 최소 줌은 10이다(D18). 벡터는 SVG로 그린다.
 * 줌은 0.25 단위로 맞추고(fitBounds가 정수 줌으로 내려 범위보다 훨씬 넓게 보이지 않게, 최종 검토 Important 1) 단추·휠은 0.5씩 움직인다.
 * 확대·축소 단추는 오른쪽 아래 세로 묶음이다(화면 v3 §6.1 브이월드식 지도 주변. 모양은 main.css .leaflet-control-zoom).
 * Leaflet은 아래쪽 모서리의 조작 단추를 모서리 칸 맨 앞에 넣으므로 단추 묶음은 지도 출처란(오른쪽 아래) 위에 쌓이고 겹치지 않는다.
 * 왼쪽 아래는 ③ 범례 카드 자리다(main.css .map-legend)
 * @param {HTMLElement} el
 * @param {{tiles: boolean}} opts tiles가 참이면 OSM 배경지도를 붙인다
 */
export function createMap(el, { tiles } = {}) {
  const m = L.map(el, {
    center: CENTER,
    zoom: ZOOM,
    minZoom: BASEMAP.options.minZoom,
    maxZoom: BASEMAP.options.maxZoom,
    maxBounds: SEOUL_BOUNDS,
    maxBoundsViscosity: 1,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    zoomControl: false,
    renderer: L.svg(),
  });
  L.control.zoom({ position: 'bottomright' }).addTo(m);
  if (tiles) addBasemap(m);
  return m;
}

// 타일을 내리고 안내를 띄운다. 실패하는 타일 서버에 더 요청하지 않도록 층을 지운다(OSM 정책: 서비스 보장 없음).
// 출처란의 OSM 표기는 층을 지운 뒤에도 그대로 둔다(출처란을 비우거나 숨기지 않는다. 바닥글 표기와도 같다).
function tilesOff(m, layer) {
  m.removeLayer(layer);
  m.attributionControl?.addAttribution(BASEMAP.options.attribution);
  document.body.classList.add('tiles-off');
  let note = document.getElementById('tiles-notice');
  if (!note) {
    note = document.createElement('p');
    note.id = 'tiles-notice';
    m.getContainer().before(note);
  }
  note.textContent = TILES_OFF_TEXT;
  note.hidden = false;
}

/**
 * OSM 표준 타일 층. 출처란(오른쪽 아래)에 BASEMAP.options.attribution이 붙는다.
 * tileerror가 3회 나면 body.tiles-off와 안내 "배경지도를 불러오지 못해 경계선만 표시합니다."
 * @returns {L.TileLayer}
 */
export function addBasemap(m) {
  const layer = L.tileLayer(BASEMAP.url, BASEMAP.options);
  let errors = 0;
  layer.on('tileerror', () => {
    errors += 1;
    if (errors === TILE_ERRORS_OFF) tilesOff(m, layer);
  });
  return layer.addTo(m);
}

/** 구 경계(굵은 선, 채움 없음, 클릭 없음). @param {object} gu gu.geojson 또는 그 피처 */
export function guOutline(gu) {
  return L.geoJSON(gu, { style: GU_LINE, interactive: false });
}

/** 동 경계(가는 회색 선, 채움 없음, 클릭 없음). ③ 100m 구역 지도에서 동의 위치를 보이는 데 쓴다. @param {object} geo dong.geojson */
export function dongOutline(geo) {
  return L.geoJSON(geo, { style: DONG_LINE, interactive: false });
}

/**
 * 가상 호우 손잡이: 끌 수 있는 중심 표지와 반경 원(반경 = 중심 강우와 바탕 강우의 중간이 되는 거리).
 * 끌기를 마치면 onMove([lat, lng]). bringToFront()는 반경 원을 다른 벡터(동·구 경계) 위로 올린다
 * (부르는 쪽이 동·구 층을 앞으로 올린 뒤 마지막에 부른다. 표지는 표지 창에 있어 늘 벡터 위다).
 * @param {{center: number[], radiusKm: number}} storm
 */
export function stormHandle(m, storm, onMove) {
  const marker = L.marker(storm.center, { draggable: true, autoPan: false, title: '가상 집중호우 중심' }).addTo(m);
  const circle = L.circle(storm.center, { ...STORM_LINE, radius: storm.radiusKm * 1000, interactive: false }).addTo(m);
  marker.on('drag', () => circle.setLatLng(marker.getLatLng()));
  marker.on('dragend', () => {
    const ll = marker.getLatLng();
    onMove([ll.lat, ll.lng]);
  });
  return {
    set(s) {
      marker.setLatLng(s.center);
      circle.setLatLng(s.center).setRadius(s.radiusKm * 1000);
    },
    bringToFront() {
      circle.bringToFront();
    },
    remove() {
      marker.remove();
      circle.remove();
    },
  };
}

/**
 * 로드뷰 미니 창(roadview.js, 로드뷰 Task 5b)의 지도 표지: 촬영 위치 점(.rv-pos) + 로드뷰가 바라보는 방향 부채꼴(street.coneSvg, 0° = 북).
 * 40×40 div 표지의 가운데가 촬영 위치다. 클릭·키보드가 없다(아래 칸이 클릭을 받는다). 색은 main.css .rv-marker(주황 = 연 구역 테두리 색).
 * set(ll, pan)은 처음이면 표지를 만들고, 그 뒤에는 자리를 옮기고 부채꼴만 다시 그린다. remove()는 표지를 지운다(없으면 아무것도 하지 않는다)
 * @param {object} m Leaflet 지도
 * @returns {{set: (ll: number[], pan: number) => void, remove: () => void}}
 */
export function roadviewMarker(m) {
  let mk = null;
  const html = (pan) => `<span class="rv-pos"></span>${coneSvg(pan)}`;
  return {
    set(ll, pan) {
      if (!mk) {
        const icon = L.divIcon({ className: 'rv-marker', html: html(pan), iconSize: [40, 40], iconAnchor: [20, 20] });
        mk = L.marker(ll, { icon, interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(m);
        return;
      }
      mk.setLatLng(ll);
      const el = mk.getElement?.();
      if (el) el.innerHTML = html(pan);
    },
    remove() {
      mk?.remove();
      mk = null;
    },
  };
}

/**
 * 100m 칸 층. 칸마다 사각형 하나(class "cell", 먼저 볼 구역은 "cell prio"). 먼저 볼 구역 테두리는 모든 칸 위에 이중선
 * (흰 바깥선 "prio-halo" 다음 검은 선 "prio-line", 채움·클릭 없음)으로 겹친다. 그래서 이웃 칸 채움이 테두리를 덮지 않는다.
 * tip(id)가 글자를 주면 그 칸에 말풍선을 단다(마우스를 올리거나 누르면 보인다).
 * @param {{id: string, ll: number[]}[]} cells
 * @param {(id: string) => object} style
 * @param {Set<string>} prio
 * @param {(id: string) => string} [tip]
 */
export function cellLayer(cells, style, prio, tip) {
  const rects = cells.map((c) => {
    const r = L.rectangle(cellBounds(c.ll), { ...CELL_BASE, ...style(c.id), className: prio.has(c.id) ? 'cell prio' : 'cell' });
    const text = tip?.(c.id);
    if (text) {
      const span = document.createElement('span');
      span.textContent = text;
      r.bindTooltip(span, { sticky: true });
    }
    return r;
  });
  const top = cells.filter((c) => prio.has(c.id));
  return L.layerGroup([...rects, ...cellOutlines(top, CELL_PRIO.weight, DOUBLE_LINE.haloPad, 'prio-halo', 'prio-line')]);
}

/**
 * ③ 점검 순위 100m 칸 층(F12). 칸마다 사각형 하나(class "cell <단계>", 단계가 없으면 "cell", 점검 범위 안이면 끝에 " in-scope").
 * 누르면 onClick(id). class "in-scope"가 달린 경로 수 = 범위 안 칸 수다(smoke가 센다).
 * 칸 선은 CELL_BASE이고, style(id).line(그 외 칸의 CELL_OTHER_LINE)이 있으면 그 선 색·굵기로 바꾼다.
 * 점검 범위 안 칸(style(id).border)의 굵은 테두리는 칸 스타일로 그리지 않고, 모든 칸 위에 겹층(흰 바깥선 "scope-halo" 다음
 * 검은 선 "scope-line", 채움·클릭 없음)으로 따로 그린다. 이웃 칸 채움이 테두리를 덮지 않게 하기 위해서다.
 * scopeLine.merged(③)이면 범위 안 칸 묶음의 바깥 둘레만 흰 선 경로 1개·검은 선 경로 1개로 그리고(geo.outlineSegments),
 * 아니면(④) 범위 안 칸마다 사각형을 그린다.
 * 부르는 쪽이 cells를 지도에 더하고, 동·구 경계를 앞으로 올린 뒤 scope를 더한다(테두리가 경계선 위에 오게).
 * @param {{id: string, ll: number[]}[]} cells
 * @param {(id: string) => {fillColor: string, tier?: string, border: boolean, line?: {color: string, weight: number}}} style
 * @param {(id: string) => void} onClick
 * @param {{weight: number, haloPad: number, merged?: boolean}} [scopeLine] 테두리 굵기·모양. 기본 SCOPE_LINE(③), ④는 SCOPE_LINE_DONG
 * @returns {{cells: L.LayerGroup, scope: L.LayerGroup}}
 */
export function tierCellLayer(cells, style, onClick, scopeLine = SCOPE_LINE) {
  const styles = new Map(cells.map((c) => [c.id, style(c.id)]));
  const rects = cells.map((c) => {
    const s = styles.get(c.id);
    const cls = `${s.tier ? `cell ${s.tier}` : 'cell'}${s.border ? ' in-scope' : ''}`;
    const r = L.rectangle(cellBounds(c.ll), { ...CELL_BASE, ...s.line, fillColor: s.fillColor, className: cls });
    r.on('click', () => onClick(c.id));
    return r;
  });
  const bordered = cells.filter((c) => styles.get(c.id).border);
  let outline = [];
  if (!scopeLine.merged) outline = cellOutlines(bordered, scopeLine.weight, scopeLine.haloPad, 'scope-halo', 'scope-line');
  else if (bordered.length > 0) {
    const segs = outlineSegments(bordered);
    const [halo, line] = doubleLineStyles(scopeLine.weight, null, scopeLine.haloPad);
    outline = [L.polyline(segs, { ...halo, className: 'scope-halo' }), L.polyline(segs, { ...line, className: 'scope-line' })];
  }
  return { cells: L.layerGroup(rects), scope: L.layerGroup(outline) };
}
