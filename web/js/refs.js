// ⑧ 참고문헌(#s10, 서비스 소개·검증 탭 끝). 화면 v3 Task 7(설계 docs/superpowers/specs/2026-12-06-screen-v3-design.md 6.5).
// - 묶음 다섯 개: 관련 선행 연구 · 방법 · 자료 · 보도·정책 자료 · 디자인 참고. 항목은 APA 7판(한국어 문헌도 같은 꼴)
// - 학술 문헌 서지 = 컨트롤러 확인 서지(controller-verified list, 2026-12-07: Crossref·DOI·출판사 대조, 3편 브라우저 재확인).
//   거기 없는 칸(NeurIPS 쪽 등)은 비운다. parksong2023은 한글 학술지명 미확인 → 영문 학술지명. tai2025 첫 저자 = Vuong Tai, C.
//   Openshaw 출판 연도는 출처 상충(1983·1984) → 통용 연도 1984와 시리즈 표기(장부 판정 4)
// - 자료 = data/raw/*/_source.json과 README 데이터 출처 표의 이름·번호·주소·접근일. 발행 연도 기록이 없으면 n.d., 기준월·기준일·판 이름이
//   있으면 그 해. 접근일 기록이 없으면(OpenStreetMap) 접속일을 적지 않는다
// - 보도·정책 자료 = 화면 ①②의 출처 링크 6개(index.html의 출처 클래스 링크). 원문 제목·사이트 이름 = 컨트롤러가 링크한 원문 페이지에서 확인
//   (2026-12-07, 확인 서지 재확인 절. 사이트의 백틱 표기는 원문 작은따옴표 ‘ ’로). 날짜·수정 표기는 화면 표기 그대로(원문 날짜는 따로 확인 안 함)
// - 디자인 참고 = 컨트롤러가 2026-12-06 화면 측정 때 직접 접속한 주소, 발행 연도 기록 없음 → n.d.
// - used(근거로 씀) = 이 서비스에 쓴 기법·자료의 출처, 관련 선행 연구는 근거 기록이 있는 것만(설계 6.5 규칙 1). 관련 선행 연구: 음정인·김형규(2024) =
//   docs/논점_근거.md 1절(취약성 지수 ≠ 실제 피해 → 발생 가능성 항)·설계 v1 4장 P4 정의 타당성, 임재빈·정기성(2025) = 논점_근거.md 2절(동 단위 집계 →
//   100m 검증, MAUP). 나머지 선행 연구는 관련 연구(이은석 2020 = 논점_근거.md 5절 "참고", Tai 2025·Lee & Kim 2021 = decisions.md 선행 연구 점검).
//   방법: LightGBM·SHAP·순열 중요도·LISA·MAUP·AUC·구 단위 묶음 교차검증 = 설계 v4, Moran's I = 설계 v2·12-06 화면 설계, 입지계수 = 설계 v2(수업 지표 LQ),
//   IDW = decisions D16, FABDEM = D7, Horn 경사 = D18, 자연 스플라인(Harrell 2015) = 설계 v4 기준 통계 모형(매듭 40·60·80·100).
//   자료 = README 데이터 출처 표의 "쓰는 곳", 보도 = 화면 ①② 문장의 출처, 디자인 참고 = 설계 6.1 브이월드식 화면
// - 묶음 안 순서: 한국어 문헌(첫 저자 가나다) → 영어 문헌(알파벳), 같은 첫 저자는 연도 순(n.d. 먼저), 같은 저자·연도는 제목·날짜 순
// - 화면: 맨 위 안내 상자 + 묶음별 넓은 상자(view_evidence.slide). 항목은 매달린 들여쓰기 목록의 li 하나(smoke가 페이지 HTML에서 항목 표지를 센다),
//   DOI·URL은 새 창 링크, used면 "근거로 씀" 꼬리표. 안내 문장은 명사형 개조식(isSlideLine), 인용 항목만 APA 마침표
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/refs.test.js, smoke_all.ps1의 항목 수).
import { esc } from './tablehtml.js';
import { slide } from './view_evidence.js';

const freeze = (r) => Object.freeze({ ...r, authors: Object.freeze([...r.authors]) });
const group = (title, read, refs) => Object.freeze({ title, read: Object.freeze(read), refs: Object.freeze(refs.map(freeze)) });

const SEOUL_DATA = '서울 열린데이터광장';
// 보도·정책 자료의 사이트 이름(refs-verified.md 재확인 절: news.seoul.go.kr 분야별 누리집, mediahub.seoul.go.kr = 내 손안에 서울)
const SEOUL_HOUSING = '서울특별시 주택분야 누리집';
const SEOUL_ENV = '서울특별시 환경분야 누리집';
const MY_SEOUL = '내 손안에 서울';

/**
 * 참고문헌 묶음. Ref = { authors, year, title, kind, container?, volume?, issue?, pages?, article?(논문 번호), doi?, url?, used?: true,
 * publisher?, edition?, series?, ident?(데이터셋 번호·판), desc?(대괄호 설명), date?(월. 일.), modified?(수정일), accessed?, note? }.
 */
export const REF_GROUPS = Object.freeze([
  group('관련 선행 연구', [
    '서울 반지하 침수 연구 · 침수 피해 예측·로지스틱 회귀 연구',
    '근거로 씀 = 이 서비스 논점의 근거(취약성 지수와 실제 피해의 어긋남, 동 단위 집계와 공간 단위 문제)',
  ], [
    { authors: ['김현일', '한건연'], year: '2019', title: '로지스틱 회귀에 의한 도시 침수발생의 한계강우량 산정', kind: 'article',
      container: '대한토목학회논문집', volume: '39', issue: '6', pages: '713–723', doi: '10.12652/Ksce.2019.39.6.0713' },
    { authors: ['김현일', '한건연', '이재영'], year: '2020', title: 'LSTM 모형과 로지스틱 회귀를 통한 도시 침수 범위의 예측', kind: 'article',
      container: '대한토목학회논문집', volume: '40', issue: '3', pages: '273–283', doi: '10.12652/Ksce.2020.40.3.0273' },
    { authors: ['김홍석', '김충호'], year: '2026', title: '공간지리가중회귀모델을 활용한 서울시 도시침수 피해 지역의 영향 요인 및 공간적 특성 분석', kind: 'article',
      container: '도시설계(한국도시설계학회지)', volume: '27', issue: '1', pages: '5–24', doi: '10.38195/judik.2026.02.27.1.5' },
    { authors: ['박한나', '송재민'], year: '2023', title: '침수피해와 침수취약요인 관계 연구: 피해액과 인명피해를 중심으로', kind: 'article',
      container: 'Journal of Korea Planning Association', volume: '58', issue: '3', pages: '149–166', doi: '10.17208/jkpa.2023.06.58.3.149' },
    { authors: ['박홍봉', '이병주', '노윤진'], year: '2025', title: '서울시 침수 위험 분석 및 사회환경적 요소를 고려한 리스크 관리', kind: 'article',
      container: '국토지리학회지', volume: '59', issue: '2', pages: '139–150', doi: '10.22905/kaopqj.2025.59.2.4' },
    { authors: ['음정인', '김형규'], year: '2024', title: '서울특별시 반지하 가구를 고려한 홍수 취약성 평가', kind: 'article',
      container: '한국기후변화학회지', volume: '15', issue: '1', pages: '35–46', doi: '10.15531/KSCCR.2024.15.1.035', used: true },
    { authors: ['이은석'], year: '2020', title: '건축물 정보를 활용한 도시침수 취약성 진단방법 개발', kind: 'article',
      container: '한국기후변화학회지', volume: '11', issue: '1', pages: '65–75', doi: '10.15531/ksccr.2020.11.1.65' },
    { authors: ['임재빈', '정기성'], year: '2025', title: '서울시 지하층 주택 밀집지역 분포와 공간적 상관관계 연구: 침수위기지역과 취약가구 거주지역을 중심으로',
      kind: 'article', container: '토지주택연구', volume: '16', issue: '2', pages: '105–120', doi: '10.5804/LHR.2025.16.2.105', used: true },
    { authors: ['최유라'], year: '2025', title: '반지하 주택 침수 영향요인의 공간적 분포 특성 분석: 서울시를 대상으로', kind: 'article',
      container: '토지주택연구', volume: '16', issue: '4', pages: '1–17', doi: '10.5804/LHR.2025.16.4.1' },
    { authors: ['한소라', '임재권', '이혜경'], year: '2023',
      title: 'FVI를 활용한 서울시 개별 반지하 주택의 침수 취약성 분석 및 대응 방안: 물리적 취약성과 사회적 대응력을 중심으로', kind: 'article',
      container: '한국지역개발학회지', volume: '35', issue: '4', pages: '105–126' },
    { authors: ['Lee, J.-Y.', 'Kim, J.-S.'], year: '2021', title: 'Detecting areas vulnerable to flooding using hydrological-topographic factors and logistic regression',
      kind: 'article', container: 'Applied Sciences', volume: '11', issue: '12', article: '5652', doi: '10.3390/app11125652' },
    { authors: ['Spekkers, M. H.', 'Clemens, F. H. L. R.', 'ten Veldhuis, J. A. E.'], year: '2015',
      title: 'On the occurrence of rainstorm damage based on home insurance and weather data', kind: 'article',
      container: 'Natural Hazards and Earth System Sciences', volume: '15', issue: '2', pages: '261–272', doi: '10.5194/nhess-15-261-2015' },
    { authors: ['Vuong Tai, C.', 'Kim, D.', 'Kronenberg, R.', 'Vorobevskii, I.', 'Luong, T. T.'], year: '2025',
      title: 'Beneath the surface: Exploring relationship between pluvial floods and income disparities for residential basements in Seoul, South Korea',
      kind: 'article', container: 'International Journal of Disaster Risk Reduction', volume: '123', article: '105501', doi: '10.1016/j.ijdrr.2025.105501' },
  ]),
  group('방법', [
    '이 서비스에 쓴 기법(예측 모형·해석·공간 통계·지표·검증·강우 보간·지형)의 원 논문과 교재',
    'Openshaw: 출판 연도 출처 상충(1983·1984) → 연구에서 통용되는 1984',
  ], [
    { authors: ['Anselin, L.'], year: '1995', title: 'Local indicators of spatial association—LISA', kind: 'article',
      container: 'Geographical Analysis', volume: '27', issue: '2', pages: '93–115', doi: '10.1111/j.1538-4632.1995.tb00338.x', used: true },
    { authors: ['Breiman, L.'], year: '2001', title: 'Random forests', kind: 'article',
      container: 'Machine Learning', volume: '45', issue: '1', pages: '5–32', doi: '10.1023/A:1010933404324', used: true },
    { authors: ['Hanley, J. A.', 'McNeil, B. J.'], year: '1982', title: 'The meaning and use of the area under a receiver operating characteristic (ROC) curve',
      kind: 'article', container: 'Radiology', volume: '143', issue: '1', pages: '29–36', doi: '10.1148/radiology.143.1.7063747', used: true },
    { authors: ['Harrell, F. E., Jr.'], year: '2015',
      title: 'Regression modeling strategies: With applications to linear models, logistic and ordinal regression, and survival analysis', kind: 'book',
      edition: '2nd ed.', publisher: 'Springer', doi: '10.1007/978-3-319-19425-7', used: true },
    { authors: ['Hawker, L.', 'Uhe, P.', 'Paulo, L.', 'Sosa, J.', 'Savage, J.', 'Sampson, C.', 'Neal, J.'], year: '2022',
      title: 'A 30 m global map of elevation with forests and buildings removed', kind: 'article',
      container: 'Environmental Research Letters', volume: '17', issue: '2', article: '024016', doi: '10.1088/1748-9326/ac4d4f', used: true },
    { authors: ['Horn, B. K. P.'], year: '1981', title: 'Hill shading and the reflectance map', kind: 'article',
      container: 'Proceedings of the IEEE', volume: '69', issue: '1', pages: '14–47', doi: '10.1109/PROC.1981.11918', used: true },
    { authors: ['Isard, W.'], year: '1960', title: 'Methods of regional analysis: An introduction to regional science', kind: 'book',
      publisher: 'MIT Press', used: true },
    { authors: ['Ke, G.', 'Meng, Q.', 'Finley, T.', 'Wang, T.', 'Chen, W.', 'Ma, W.', 'Ye, Q.', 'Liu, T.-Y.'], year: '2017',
      title: 'LightGBM: A highly efficient gradient boosting decision tree', kind: 'paper',
      container: 'Advances in Neural Information Processing Systems', volume: '30',
      url: 'https://proceedings.neurips.cc/paper_files/paper/2017/hash/6449f44a102fde848669bdd9eb6b76fa-Abstract.html', used: true },
    { authors: ['Lundberg, S. M.', 'Lee, S.-I.'], year: '2017', title: 'A unified approach to interpreting model predictions', kind: 'paper',
      container: 'Advances in Neural Information Processing Systems', volume: '30',
      url: 'https://proceedings.neurips.cc/paper_files/paper/2017/hash/8a20a8621978632d76c43dfd28b67767-Abstract.html', used: true },
    { authors: ['Moran, P. A. P.'], year: '1950', title: 'Notes on continuous stochastic phenomena', kind: 'article',
      container: 'Biometrika', volume: '37', issue: '1/2', pages: '17–23', doi: '10.1093/biomet/37.1-2.17', used: true },
    { authors: ['Openshaw, S.'], year: '1984', title: 'The modifiable areal unit problem', kind: 'book',
      series: 'Concepts and Techniques in Modern Geography No. 38', publisher: 'Geo Books', used: true },
    { authors: ['Roberts, D. R.', 'Bahn, V.', 'Ciuti, S.', 'Boyce, M. S.', 'Elith, J.', 'Guillera-Arroita, G.', 'Hauenstein, S.', 'Lahoz-Monfort, J. J.',
      'Schröder, B.', 'Thuiller, W.', 'Warton, D. I.', 'Wintle, B. A.', 'Hartig, F.', 'Dormann, C. F.'], year: '2017',
      title: 'Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure', kind: 'article',
      container: 'Ecography', volume: '40', issue: '8', pages: '913–929', doi: '10.1111/ecog.02881', used: true },
    { authors: ['Shepard, D.'], year: '1968', title: 'A two-dimensional interpolation function for irregularly-spaced data', kind: 'paper',
      container: 'Proceedings of the 1968 23rd ACM National Conference', pages: '517–524', publisher: 'ACM', doi: '10.1145/800186.810616', used: true },
  ]),
  group('자료', [
    '저자 = 제공 기관 · 괄호 = 데이터셋 번호·판',
    '접속 = README 데이터 출처 표의 접근일 · n.d. = 발행 연도 기록 없음',
  ], [
    { authors: ['국토교통부'], year: '2026', title: '건축물대장 표제부·층별개요', ident: '전국, 기준월 2026-10', desc: '데이터셋', kind: 'dataset',
      publisher: '건축HUB', url: 'https://www.hub.go.kr/portal/opn/lps/idx-lgcpt-pvsn-srvc-list.do', accessed: '2026-11-21', used: true },
    { authors: ['국토교통부'], year: '2026', title: 'GIS건물통합정보', ident: 'AL_D010, 서울특별시 전체데이터, 기준일 2026-11-09', desc: '데이터셋', kind: 'dataset',
      publisher: 'V-World', url: 'https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?dsId=18', accessed: '2026-11-24', used: true },
    { authors: ['서울특별시'], year: 'n.d.', title: '서울시 강우량 정보 (10분)', ident: 'OA-1168', desc: '데이터셋', kind: 'dataset',
      publisher: SEOUL_DATA, url: 'https://data.seoul.go.kr/dataList/OA-1168/F/1/datasetView.do', accessed: '2026-11-21, 2026-11-24', used: true },
    { authors: ['서울특별시'], year: 'n.d.', title: '서울시 강우량계 위치정보', ident: 'OA-1168', desc: '데이터셋', kind: 'dataset',
      publisher: SEOUL_DATA, url: 'https://data.seoul.go.kr/dataList/OA-1168/F/1/datasetView.do', accessed: '2026-11-21', used: true },
    { authors: ['서울특별시'], year: 'n.d.', title: '서울시 국민기초생활보장 수급자(2020 이후) 통계', ident: 'DT201004O1100342020', desc: '데이터셋', kind: 'dataset',
      publisher: SEOUL_DATA, url: 'https://data.seoul.go.kr/dataList/DT201004O1100342020/S/2/datasetView.do', accessed: '2026-11-24', used: true },
    { authors: ['서울특별시'], year: 'n.d.', title: '서울시 주민등록인구(내국인 각 세별/동별)', ident: 'DT201004O020029', desc: '데이터셋', kind: 'dataset',
      publisher: SEOUL_DATA, url: 'https://data.seoul.go.kr/dataList/DT201004O020029/S/2/datasetView.do', accessed: '2026-11-21', used: true },
    { authors: ['서울특별시'], year: 'n.d.', title: '서울시 침수흔적도', ident: 'OA-15636', desc: '데이터셋', kind: 'dataset',
      publisher: SEOUL_DATA, url: 'https://data.seoul.go.kr/dataList/OA-15636/F/1/datasetView.do', accessed: '2026-11-21', used: true },
    { authors: ['OpenStreetMap contributors'], year: 'n.d.', title: 'OpenStreetMap', desc: '배경지도 타일', kind: 'dataset',
      url: 'https://www.openstreetmap.org/copyright', used: true },
    { authors: ['University of Bristol'], year: 'n.d.', title: 'FABDEM V1-2 (buildings/forests removed)', desc: '데이터셋', kind: 'dataset',
      url: 'https://data.bris.ac.uk/data/dataset/s5hqmjcdj8yo2ibzi9b4ew3sn', accessed: '2026-11-21', used: true },
    { authors: ['vuski'], year: '2022', title: '행정동 경계 (vuski/admdongkor)', ident: 'ver20220701', desc: '데이터셋', kind: 'dataset',
      publisher: 'GitHub', url: 'https://github.com/vuski/admdongkor', accessed: '2026-11-21', used: true },
  ]),
  group('보도·정책 자료', [
    '제목·사이트 = 링크한 원문 페이지와 대조(2026-12-07)',
    '날짜 = 화면 ①②의 출처 표기 · 수정 = 게시일이 아니라 수정일',
  ], [
    { authors: ['데일리안'], year: '2025', date: '8. 13.', title: '서울 호우경보 발령…9개 자치구 침수예보·동부간선 양방향 통제', kind: 'news',
      url: 'https://www.dailian.co.kr/news/view/1535470', used: true },
    { authors: ['서울특별시'], year: '2023', date: '3. 10.', modified: true, title: '전국 최초 ‘침수 예·경보제’ 시행… ‘동행파트너’가 약자대피 지원',
      kind: 'news', container: SEOUL_ENV, url: 'https://news.seoul.go.kr/env/archives/522983', used: true },
    { authors: ['서울특별시'], year: '2023', date: '5. 16.', modified: true, title: '‘여름 오기 전까지’ 서울시, 반지하 전수조사 및 침수방지시설 설치',
      kind: 'news', container: SEOUL_HOUSING, url: 'https://news.seoul.go.kr/citybuild/archives/520374', used: true },
    { authors: ['서울특별시'], year: '2024', date: '6. 17.', title: '[설명자료] 「서울 ‘반지하 물막이판’ 완비? 작년 추산보다 1만가구 부족」보도 관련',
      kind: 'news', container: MY_SEOUL, url: 'https://mediahub.seoul.go.kr/archives/2011473', used: true },
    { authors: ['서울특별시'], year: '2026', date: '4. 8.', modified: true, title: '서울시 풍수해대책', kind: 'news',
      container: SEOUL_ENV, url: 'https://news.seoul.go.kr/env/archives/204', used: true },
    { authors: ['서울특별시'], year: '2026', date: '5. 21.', title: '골목길 침수까지 AI로 감시…서울시 풍수해 안전망 가동', kind: 'news',
      container: MY_SEOUL, url: 'https://mediahub.seoul.go.kr/archives/2018238', used: true },
  ]),
  group('디자인 참고', [
    '화면 구성·색만 참고 · 브이월드 그림·아이콘·글꼴 파일은 쓰지 않음',
  ], [
    { authors: ['국토교통부'], year: 'n.d.', title: '브이월드 지도서비스', kind: 'web',
      url: 'https://map.vworld.kr/map/maps.do', accessed: '2026-12-06', note: '화면 구성·색만 참고', used: true },
  ]),
]);

/** 맨 위 안내 상자: 형식·꼬리표 뜻(lines), 보는 법(read). */
export const REFS_INTRO = Object.freeze({
  lines: Object.freeze([
    'APA 7판 형식 · 한국어 문헌도 같은 꼴(저자, 연도, 제목, 학술지, 권(호), 쪽, DOI)',
    '근거로 씀 = 이 서비스에 쓴 기법·자료의 출처 · 관련 선행 연구는 근거 기록(논점·설계 문서)이 있는 것만',
    '꼬리표 없음 = 관련 연구(이 서비스의 선택에 쓴 기록 없음)',
  ]),
  read: Object.freeze([
    '학술 문헌 서지 = 원문 대조 값(DOI 페이지·Crossref·출판사·학술 DB, DOI 없는 책 2권은 Open Library·학술 서지 목록) · 확인하지 못한 항목(쪽 등)은 비움',
    '묶음 안 순서 = 한국어 문헌(가나다) → 영어 문헌(알파벳)',
    'DOI·URL = 새 창으로 열림',
  ]),
});

const HANGUL = /[가-힣]/;
const endDot = (s) => (/[.?!]$/.test(s) ? s : `${s}.`);
// 기울인 제목 + 뒤 덧붙임(판·번호·설명). 덧붙임이 없고 제목이 이미 ?·!·.로 끝나면 마침표를 더하지 않는다(APA)
const titleBlock = (italic, raw, after) => `${italic}${after}${after || !/[.?!]$/.test(raw) ? '.' : ''}`;

// 저자 목록: 한국어 이름은 쉼표로 잇고, 영어 이름은 APA 7판(둘 이상이면 마지막 앞에 "&", 21명 이상이면 19명 · . . . · 마지막)
function authorList(authors) {
  const a = authors.map(String);
  if (a.length <= 1 || HANGUL.test(a[0])) return a.join(', ');
  if (a.length <= 20) return `${a.slice(0, -1).join(', ')}, & ${a[a.length - 1]}`;
  return `${a.slice(0, 19).join(', ')}, . . . ${a[a.length - 1]}`;
}

// 학술지·연속 간행 학술대회: 학술지명·권은 기울임, 호는 괄호, 쪽 또는 논문 번호(Article n)
function journalPart(r) {
  const vol = r.volume ? `, <i>${esc(r.volume)}</i>${r.issue ? `(${esc(r.issue)})` : ''}` : '';
  const loc = r.pages ? `, ${esc(r.pages)}` : r.article ? `, Article ${esc(r.article)}` : '';
  return `<i>${esc(r.container)}</i>${vol}${loc}.`;
}

/**
 * APA 7판 항목 하나(HTML 문자열). 학술지명·권, 책·데이터셋·웹 제목은 <i>, 나머지 글자는 이스케이프한다.
 * DOI가 있으면 https://doi.org/ 링크, 없으면 URL 링크(둘 다 새 창). 접속일·비고는 링크 뒤 괄호.
 * @param {object} r REF_GROUPS 항목 꼴(Ref)
 */
export function apa(r) {
  const parts = [endDot(esc(authorList(r.authors))), `(${esc(r.year)}${r.date ? `. ${esc(r.date)}` : ''}${r.modified ? ' 수정' : ''}).`];
  const italicTitle = `<i>${esc(r.title)}</i>`;
  if (r.kind === 'article' || (r.kind === 'paper' && r.volume)) parts.push(endDot(esc(r.title)), journalPart(r));
  else if (r.kind === 'paper') {
    parts.push(endDot(esc(r.title)), `In <i>${esc(r.container)}</i>${r.pages ? ` (pp. ${esc(r.pages)})` : ''}.`);
    if (r.publisher) parts.push(endDot(esc(r.publisher)));
  } else if (r.kind === 'book') {
    parts.push(titleBlock(italicTitle, r.title, r.edition ?? r.series ? ` (${esc(r.edition ?? r.series)})` : ''));
    if (r.publisher) parts.push(endDot(esc(r.publisher)));
  } else {
    // 데이터셋·웹 페이지·뉴스 사이트 기사: 단독 저작이라 제목 기울임, 그 뒤 번호·판(괄호)과 설명(대괄호), 사이트·발행처
    parts.push(titleBlock(italicTitle, r.title, `${r.ident ? ` (${esc(r.ident)})` : ''}${r.desc ? ` [${esc(r.desc)}]` : ''}`));
    for (const s of [r.container, r.publisher]) if (s) parts.push(endDot(esc(s)));
  }
  const href = r.doi ? `https://doi.org/${r.doi}` : r.url;
  if (href) parts.push(`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(href)}</a>`);
  const tail = [r.accessed ? `${r.accessed} 접속` : '', r.note ?? ''].filter(Boolean);
  return parts.join(' ') + (tail.length ? ` (${esc(tail.join(', '))})` : '');
}

const USED_TAG = ' <span class="ref-used">근거로 씀</span>';

/**
 * 참고문헌 절 HTML: 맨 위 안내 상자 → 묶음별 넓은 상자(⑧-1 …). 항목마다 <li data-ref="<묶음 번호>-<항목 번호>">, used면 "근거로 씀" 꼬리표.
 * @param {ReadonlyArray<{title: string, read?: string[], refs: object[]}>} [groups]
 */
export function refsHtml(groups = REF_GROUPS) {
  const intro = slide({ title: '형식과 꼬리표', kind: 'key', wide: true,
    body: `<ul class="ev-keys">${REFS_INTRO.lines.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`, read: REFS_INTRO.read });
  const boxes = groups.map((g, gi) => slide({ no: `⑧-${gi + 1}`, title: g.title, wide: true, read: g.read ?? [],
    body: `<ul class="ref-list">${g.refs.map((r, i) => `<li data-ref="${gi + 1}-${i + 1}">${apa(r)}${r.used ? USED_TAG : ''}</li>`).join('')}</ul>` }));
  return `<div class="slides">${[intro, ...boxes].join('')}</div>`;
}

/**
 * 참고문헌 절을 그린다(처음 한 번, main.js createShell). 내용은 자료와 무관한 고정 목록이다.
 * @param {{querySelector: Function}} root 절 요소(#s10). 안의 [data-bib-body] 자리를 채운다
 */
export function initRefs(root) {
  const body = root?.querySelector('[data-bib-body]');
  if (!body) throw new Error(`#${root?.id}에 참고문헌 자리([data-bib-body])가 없다`);
  body.innerHTML = refsHtml();
}
