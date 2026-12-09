// 위경도 거리·100m 칸 경계·점-다각형 판정(순수 모듈, DOM·Leaflet 없음).
// 브라우저에 proj4가 없으므로 등장방형 근사를 쓴다(D13). 서울 범위(30km)에서 오차 0.5% 미만.
// 좌표는 데이터 계약대로 ll = [lat, lng](EPSG:4326)이다.

const R_KM = 6371.0088; // 지구 평균 반지름
const KM_PER_DEG_LAT = 111.19508; // 위도 1° 길이(= R_KM·π/180)
const HALF_CELL_KM = 0.05; // 100m 칸의 반 변
const RAD = Math.PI / 180;

// 두 점 사이 거리(km). 경도 차에 두 점 평균 위도의 cos을 곱한다.
export function distKm(a, b) {
  const x = (b[1] - a[1]) * RAD * Math.cos(((a[0] + b[0]) / 2) * RAD);
  const y = (b[0] - a[0]) * RAD;
  return R_KM * Math.hypot(x, y);
}

// 점 ll이 사각형 bounds [[남, 서], [북, 동]](Leaflet bounds 순서) 안에 있는지. 경계 위는 안으로 본다. 숫자가 아니면 false.
export function inBounds(ll, bounds) {
  const [[s, w], [n, e]] = bounds;
  return ll[0] >= s && ll[0] <= n && ll[1] >= w && ll[1] <= e;
}

// 고리 하나가 점 (x, y)를 감싸는지(반직선 교차 수가 홀수). ring은 GeoJSON 좌표 [[x, y], …]다.
function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// 점 ll이 GeoJSON 도형(Polygon·MultiPolygon) 안에 있는지. 도형 좌표는 GeoJSON 순서 [lng, lat]이다.
// 다각형마다 짝홀 규칙을 쓴다: 바깥 고리 안이고 구멍(안쪽 고리) 밖이면 안이다. MultiPolygon은 조각 하나라도 안이면 안이다.
// 경계 위의 점은 어느 쪽으로도 판정될 수 있다. 숫자가 아닌 점, 다른 도형 종류, 좌표가 없는 도형은 false.
export function inPolygon(ll, geometry) {
  const [lat, lng] = Array.isArray(ll) ? ll : [];
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Array.isArray(geometry?.coordinates)) return false;
  let polygons = [];
  if (geometry.type === 'Polygon') polygons = [geometry.coordinates];
  else if (geometry.type === 'MultiPolygon') polygons = geometry.coordinates;
  return polygons.some((rings) => rings.reduce((inside, ring) => inside !== ringContains(ring, lng, lat), false));
}

// 점 ll이 GeoJSON 피처 모음(예: gu.geojson 25개 구 = 서울)의 어느 피처 안에 있는지. 피처가 없으면 false.
export function inFeatures(ll, collection) {
  const features = Array.isArray(collection?.features) ? collection.features : [];
  return features.some((f) => inPolygon(ll, f?.geometry));
}

// 칸 중심 ll에서 ±50m 사각형 [[남, 서], [북, 동]](Leaflet bounds 순서).
export function cellBounds(ll) {
  const dLat = HALF_CELL_KM / KM_PER_DEG_LAT;
  const dLng = HALF_CELL_KM / (KM_PER_DEG_LAT * Math.cos(ll[0] * RAD));
  return [[ll[0] - dLat, ll[1] - dLng], [ll[0] + dLat, ll[1] + dLng]];
}

const CELL_M = 100; // 칸 id 격자 간격(m)

/**
 * 칸 묶음의 바깥 둘레 선분(③ 점검 범위 테두리, map.tierCellLayer의 merged). 이웃은 칸 id(데이터 계약 `^\d+00_\d+00$`,
 * EPSG:5179 동향_북향 m)로 찾고, 이웃 칸이 묶음 밖인 변만 낸다. 선분 끝점은 그 칸의 cellBounds 모서리다.
 * 칸마다 북·남·동·서 순서다. 대각선으로만 닿은 칸은 이웃이 아니다.
 * @param {{id: string, ll: number[]}[]} cells
 * @returns {number[][][]} [[[lat, lng], [lat, lng]], …]
 */
export function outlineSegments(cells) {
  const ids = new Set(cells.map((c) => c.id));
  const segs = [];
  for (const c of cells) {
    const [x, y] = c.id.split('_').map(Number);
    const [[s, w], [n, e]] = cellBounds(c.ll);
    if (!ids.has(`${x}_${y + CELL_M}`)) segs.push([[n, w], [n, e]]);
    if (!ids.has(`${x}_${y - CELL_M}`)) segs.push([[s, w], [s, e]]);
    if (!ids.has(`${x + CELL_M}_${y}`)) segs.push([[s, e], [n, e]]);
    if (!ids.has(`${x - CELL_M}_${y}`)) segs.push([[s, w], [n, w]]);
  }
  return segs;
}

// 칸 목록 전체를 덮는 사각형 [[남, 서], [북, 동]](칸마다 cellBounds의 합집합. ③ 지도를 공개 칸 범위에 맞출 때 쓴다).
// ll이 숫자 두 개가 아닌 칸은 건너뛰고, 쓸 칸이 없으면 null.
export function cellsBounds(cells) {
  let s = Infinity;
  let w = Infinity;
  let n = -Infinity;
  let e = -Infinity;
  for (const c of cells) {
    const ll = c?.ll;
    if (!Array.isArray(ll) || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) continue;
    const [[cs, cw], [cn, ce]] = cellBounds(ll);
    s = Math.min(s, cs);
    w = Math.min(w, cw);
    n = Math.max(n, cn);
    e = Math.max(e, ce);
  }
  return s === Infinity ? null : [[s, w], [n, e]];
}
