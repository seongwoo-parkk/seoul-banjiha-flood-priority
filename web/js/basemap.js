// 배경지도 설정(순수 모듈, Leaflet을 참조하지 않는다. node 테스트 대상).
// 배경지도의 주소·줌·출처 표기는 이 파일 한 곳에 둔다(D18). 브이월드로 돌아가면 이 파일만 고친다(Task 19 원안).
// OSMF Tile Usage Policy를 따른다(Global Constraints 배경지도 절).
// - 정책이 지정한 HTTPS 주소 하나만 쓴다. HTTP 주소와 a.·b.·c. 같은 다른 하위 도메인({s})은 쓰지 않는다
// - 출처란(지도 오른쪽 아래)에 저작권 페이지 링크를 단다. 이 링크가 ODbL 고지를 겸한다
// - 최대 줌 19는 Leaflet 1.9.4 예제 값이다(정책 원문에는 줌 상한이 없다)

export const TILE_HOST = 'https://tile.openstreetmap.org';

export const BASEMAP = Object.freeze({
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  options: Object.freeze({
    minZoom: 10,
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }),
});

// 지도 이동 범위 [[남위, 서경], [북위, 동경]](Leaflet maxBounds). 서울 경계에 약 0.05° 여유. 임시값(근거 없음)
export const SEOUL_BOUNDS = [[37.38, 126.70], [37.75, 127.25]];
