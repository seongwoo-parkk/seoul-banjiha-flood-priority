// 발표용 분석 절(서비스 소개·검증 탭) ③ 지표(#s7) · ④ 공간분석(#s8) · ⑤ 예측·검증(#s5) · ⑥ 강우 시나리오 분석(#s9)
// · ⑦ 한계·시사점(#s6).
// - 절에 처음 들어갈 때(main.js render) initEvidence가 그 절의 evidence 파일을 한 번만 받아 [data-ev-body] 자리를 채운다.
//   파일이 404면 그 자리에 "준비 중입니다."를 둔다. 그 밖의 적재 실패(서버 오류·네트워크·깨진 JSON)는 절 안에 한 줄로 적고
//   다음 방문 때 다시 받는다. 그리기 오류(코드 결함)는 거부된 Promise로 돌려준다(main.js → renderFailed). ⑦은 받는 파일이 없다
// - 12-06 발표형 개편(설계 docs/superpowers/specs/2026-12-06-intro-slides-design.md): 절은 상자(slide) 쌓기다. 상자 = 제목 줄 +
//   본문(표·그림·카드·목록) + 해설(보는 법·의미). 첫 상자는 한계(slide-limit), 둘째는 핵심(slide-key). 넓은 화면은 두 열(main.css)
// - 화면 고정 문장은 명사형 개조식(마침표 없음, '다'·'요'로 끝나지 않음: isSlideLine). 결과 파일 문장(표 주석·그림 설명·
//   e2 선택 판정·e3 주석)은 "~다." 체 그대로 상자 안 "자료 주석" 접힘(<details class="slide-raw">)에 둔다
// - 해설 "의미"의 수치는 결과 파일 값에서 계산한다(validityMean 등). 자료가 모자라면 그 줄을 뺀다(빈 배열)
// - 절 HTML은 순수 함수(s7Html·s8Html·s5Html·s9Html·s6Html)가 문자열로 만든다. 자료에서 온 글자는 모두 이스케이프한다(tablehtml.esc)
// - evidence 표는 모두 <figure class="ev-table" data-ev="<절 id>">로 감싼다. smoke는 data-ev="s7"처럼 절별로 센다
//   (문서 전체의 <table을 세면 #s3 순위표까지 잡힌다). 그림·지표 카드·곡선·판정 표에는 data-ev를 달지 않는다
// - ⑤는 상자마다 핵심 표 하나만 펼치고 나머지는 <details class="ev-fold">로 접는다(10분 시연). 접힌 표도 DOM에 있다
// - 화면에서는 LISA에서 빠진 동을 '섬' 대신 '이웃 없는 동'으로 쓴다(screenText). 자료 파일 문구는 바꾸지 않는다
// - ORACLE 상한은 maup 표처럼 포착률 옆에 값으로만 둔다. ORACLE 대비 비율을 보이려면 무작위 보정((cap − b) ÷ (ORACLE − b), b = 점검 비율)을 쓴다
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/view_evidence.test.js, F9 S5_TABLE_COUNT).
import { esc, tableHtml } from './tablehtml.js';

export const PLACEHOLDER = '준비 중입니다.';

/** 발표형 개조식 한 줄인가: 비어 있지 않고, 마침표로 끝나지 않고, '다'·'요'(뒤 닫는 괄호 하나 허용)로 끝나지 않는다. */
export function isSlideLine(s) {
  const t = String(s ?? '').trim();
  return t.length > 0 && !/[.。]$/.test(t) && !/(다|요)\)?$/.test(t);
}

// ---- 고정 문장(명사형 개조식, 12-06 발표형 개편. 내용은 F8·F9 브리프와 감사 정정 그대로) ----
export const S7_LIMITS = Object.freeze([
  '지표 값 = AI 모형이 학습한 가중치로 계산한 설명 지표',
  '2022년 기록과의 상관 = 학습에 쓴 사건이라 표본 안 값',
]);
export const S7_LQ = Object.freeze([
  'FLQ = 수업 지표 입지계수(LQ)의 변형',
  '계산: 구역 반지하 주택의 AI 예측값 평균 ÷ 구 또는 서울 전체 평균',
  '기준 = 1, 1보다 크면 기준 지역 평균보다 높음',
]);
export const S7_KEYS = Object.freeze([
  '점검 단계: 구 안 100m 구역을 AI 예측값 평균(구 전체 60mm 균일)으로 줄 세운 뒤, 반지하 주택 누적 비율 5·10·20%에서 최우선·우선·차순위로 나눔',
  'FLQ_서울60: 지형·건축물·과거 침수흔적 조건의 입지 민감도를 보이는 설명 지표',
  'FLQ_구(실제 강우): 2025년 표본 밖 검증에서 무작위보다 나은 순위 지표',
]);
// 감사 M-10(12-06): MAUP 표는 2022년·100m 구역도 비교하므로 범위를 잔차 등급·LISA로 좁히고, ±2 밖 동 수(resid_class 51개 중 24개)를 밝힌다
export const S8_LIMITS = Object.freeze([
  '잔차 등급·LISA: 2025년 예보 9개 구의 동 단위 결과(MAUP 표는 2022년·100m 구역도 비교)',
  '잔차 원값 비공개, 등급만 표시',
  '보정 예측 1건 이상인 동만 대상 → 표본 작음',
  '잔차 = 포아송 가정의 표준화 값, 51개 동 중 24개가 ±2 밖 → 동별 기록이 가정보다 크게 흩어짐',
]);
export const S8_MAUP = '같은 AI 모형도 동 단위에서는 상위 10% 포착 기록이 적고 100m 구역 단위에서 더 많이 포착 → 100m 구역 순위의 근거';
export const S8_LISA = '전역 검정에서 잔차 군집 뚜렷하지 않음 → 국지 등급은 참고용';
export const S8_KEYS = Object.freeze([S8_MAUP, S8_LISA]);

export const S5_LIMITS = Object.freeze([
  '2025년 기록의 66%가 은평구에 집중 → 집계 방식에 따라 결론이 달라짐',
  '대응: 합계·평균·은평구 제외 세 가지 집계를 함께 제시',
]);
export const S5_L1 = '기준 모형 L1: 구별 평균 기준과 2022년 교차검증에서 AI 모형(G1)보다 많이 찾은 경우 있음';
// 핵심 결과 5줄. 2025년 판정(e1 claims)·모형 선택(e2 selection)과 맞는지는 시험이 실자료로 확인한다
export const S5_KEYS = Object.freeze([
  'AI 모형(G1): 2020–2024년 교차검증에서 기준 모형(L1)보다 층 안 AUC 높음(14개 층 중 13개)',
  '100m 구역 + 2025년 8월 13일 실제 강우: 무작위·경사 지수(L0)·경사·흔적 지수(I1)보다 2025년 기록을 많이 찾음(판정 구 5개 중 4–5개에서 높음)',
  '담당자 탭 기본 순위(100m 구역, 구 전체 같은 비): 무작위·경사·흔적 지수보다 많이 찾음, 경사 지수(L0)와는 구별 안 됨',
  '동 단위 + 구 전체 같은 비: 무작위와도 구별 안 됨 → 100m 구역 단위로 순위 산출',
  S5_L1,
]);
// 검증 설계 [항목, 값]. 값은 명사형 꼬리표
export const S5_DESIGN_ITEMS = Object.freeze([
  ['예측 대상', '반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부'],
  ['학습 자료', '침수흔적 안 반지하 주택 9,094곳(2020–2024 연도별 합, 97.6%가 2022년)'],
  ['모형 선택', '자치구 단위 5겹 교차검증(공간 블록)으로 AI 모형 설정 24개 중 하나 선택'],
  ['시험', '학습에 쓰지 않은 2025년 8월 13일 호우(시간 밖)'],
  ['비교 기준', '기준 모형 L1(가법 로지스틱), 단순 지수 L0(경사)·I1(경사·흔적 거리)·H2024(2020–2024 기록 이력), 무작위 순서'],
].map(Object.freeze));
export const S5_EVENT_ITEMS = Object.freeze([
  '2022년 제외 학습: 기준 모형(L1)의 2022년 AUC 0.144로 하락(작은 사건에서 배운 강우 효과가 뒤집힘), 구 안 AUC는 0.61–0.66',
  '같은 시험의 AI 모형(G1) AUC 0.662도 경사·흔적 지수(I1, 0.717)보다 낮음',
]);
export const S5_GRID = 'AI 모형 설정 24개 모두 기준 모형보다 높음 → 설정 선택의 낙관이 결론을 바꾸지 않음';
export const S5_H2024 = 'H2024: 2022년 기록을 포함하므로 2022년 검증에서 제외';
// 최종 검토(12-06): 비교 대상(H2024)과 "같은 점검 규모" 한정어를 줄마다 밝힌다
export const S5_HIST = Object.freeze([
  '동 단위(기록 가중 합계, 같은 점검 규모): 과거 이력 순서(H2024)가 AI 순서와 비슷하거나 나음',
  '100m 구역 단위(기록 가중 합계, 같은 점검 규모): 상위 10·20%와 곡선 면적에서 AI 순서가 H2024보다 많이 찾음',
]);
export const S9_LIMITS = Object.freeze([
  '강우 시나리오 분석 = 2025년 결과를 본 뒤 정리한 것, 은평구가 2025년 기록의 66% 차지',
  '시간당 80mm 초과 학습 기록 = 2022년 한 사건뿐 → 그 이상 강우의 효과 불확실',
]);
export const S9_DONG = '동 단위: 실제 강우를 넣은 순위가 2022·2025년 모두 균일 강우보다 많이 찾음';
// 판정 F9-1: e7 uniform_invariance 실측(60↔100 최솟값 0.9976). 감사 M-1(12-06): 0.997은 표의 두 비교(40↔80, 60↔100)에서만 성립한다
export const S9_MEANING = Object.freeze([
  '구 전체에 같은 비 → 구 안 순서 거의 그대로(표의 두 비교에서 순위상관 0.997 이상)',
  '담당자 탭 기본 순위 = 구 전체 60mm 균일 강우로 고정, 강우와 무관',
  '강우 분포 = 담당자 탭 강우 시나리오 메뉴에서 가정으로만 입력',
]);
// ⑥ 담당자 탭으로 가는 고정 해시(state.toHash 정규형). data-goto를 달지 않는다(main.js가 지금 상태로 고쳐 쓰지 않게)
export const S9_LINKS = Object.freeze([
  { text: '2025.8.13 호우 재현 보기', hash: '#s3/gu=11380/rain=p2025/budget=10/view=risk_gu' },
  { text: '2022.8.8 호우 재현 보기', hash: '#s3/gu=11380/rain=p2022/budget=10/view=risk_gu' },
  { text: '가상 강우 집중 예시 보기', hash: '#s3/gu=11380/rain=storm:37.6176,126.9227,90,3/budget=10/view=risk_gu' },
].map(Object.freeze));

// ⑦ 한계 15개·시사점 3개. src/floodrisk/course/publish.py LIMITS·IMPLICATIONS와 글자 하나까지 같다
// (tests/course/test_publish.py test_limits_match_web가 문장마다 이 파일에서 찾는다. 그래서 문장 하나를 한 줄 글자로 둔다)
export const LIMITS = Object.freeze([
  '강우 값 = 기록 창 안 최대 60분 강우(시간당 최대 강우)',
  '2022년 기록: 남부 6개 구는 가구 신청 기록, 나머지 구는 서울시 조사 기록 · 2025년 기록: 재난지원금·풍수해보험금 접수 기록',
  '학습한 침수 기록의 97.6%가 2022년 한 사건에서 발생',
  '시간당 80mm 초과 강우의 침수 기록 = 2022년 한 사건, 9개 구에서만 발생',
  '2010·2011년 침수흔적도 = 신뢰성 논란이 있는 자료',
  '2025년 결과 일부를 설계 과정(강우 입력의 역할 포함)에서 참고',
  '필지는 가구가 아님 · 반지하 주택 수는 반지하 가구 수가 아님',
  '순위 = 기록과의 연관, 인과를 뜻하지 않음',
  '구 전체 동일 강우: AI 순위가 단순 경사 지수와 구별되지 않거나 낮은 경우 있음(집계 방식에 따라 다름) · 100m 구역 + 실제 강우: 구별 평균·은평구 제외 기준에서 앞서지만 기록 가중 합계의 상위 20%와 곡선 면적에서는 단순 지수가 앞섬',
  '2025년 검증의 실제 강우 창(8.13 00시–8.14 12시)은 학습 강우 창과 다름',
  'AI 모형 설정 선택과 기준 모형(L1) 비교에 같은 교차검증 값 사용',
  '가상 강우 집중, 색 구간, 점검 단계 비율(5·10·20%) 등 일부 값은 근거 없는 임시값(목록은 README)',
  '정적 조건 사이 상호작용 = AI 해석 귀속의 약 34%, 사용승인 연도의 효과는 한 방향이 아님',
  '건축물대장 = 2026년 10월 기준 → 멸실·공가 건물이 섞여 있을 수 있음',
  '기준 모형(가법 로지스틱, L1)이 구별 평균 기준과 2022년 교차검증에서 AI 모형(G1)보다 많이 찾은 경우 있음',
]);
export const IMPLICATIONS = Object.freeze([
  '구 단위 예보만으로는 구 안 순서 미정 → 지형·건축물·과거 침수흔적 조건의 순위로 구 안 순서 보완',
  '동 단위(기록 가중 합계): AI 순서가 과거 이력 순서와 비슷하거나 낮음 · 100m 구역 단위(기록 가중 합계): 상위 10·20%와 곡선 면적에서 이력 순서보다 많이 찾음 → 100m 구역 순위 산출',
  '이 순위: 기존 관리 대상(재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택)을 대체하지 않음 → 그 밖의 구역 순서를 정하는 참고자료',
]);

// 고정 문장(global-constraints CRS_TEXT, web/index.html 바닥글 #crs와 같다)
export const CRS_TEXT = '좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)';

// 포착률 표의 보는 법(⑤ 100m 구역 포착 표, ⑥ 집계 3종 표)
export const PIVOT_READ = Object.freeze([
  '(a) = 구 전체 60mm 균일 강우, (b) = 2025년 8월 13일 실제 강우를 넣은 순위',
  '상위 5·10·20% = 구 안 단위를 순위대로 반지하 주택 누적 비율만큼 점검할 때 찾는 2025년 기록 비율',
  '곡선 면적 = 포착 곡선 아래 면적(무작위 순서 0.5)',
  '순위 방식: G1 AI 모형, L1 기준 모형(가법 로지스틱), L0 경사 지수, I1 경사·흔적 거리 지수, H2024 2020–2024년 기록 이력',
  '합계 = 구별 값을 기록 수로 가중한 값, 평균 = 기록이 있는 구의 단순 평균',
]);
const MATRIX_READ = Object.freeze([
  '행 = 단위 × 강우 입력, 열 = 비교 기준',
  '무작위 대비 수치 = Z·순열 p, 두 지수 대비 수치 = 판정 구 5개 중 G1이 높은 구·낮은 구 수',
  '판정 문장 원문 = 아래 접힌 목록',
]);
const CURVE_READ = Object.freeze([
  '가로축 = 구 안 단위를 순위대로 점검한 반지하 주택 누적 비율, 세로축 = 그때 찾은 2025년 기록 비율',
  '점선 대각선 = 무작위 순서, 선이 위에 있을수록 같은 점검량으로 더 많이 찾음',
  '집계 = 예보 9개 구 합계(기록 가중), 선에 마우스를 올리면 5·10·20% 값 표시',
]);

const freezeTable = (t) => Object.freeze({ ...t, columns: Object.freeze(t.columns.map(Object.freeze)), rows: Object.freeze(t.rows.map(Object.freeze)) });

// ④ 공간분석 기법 표(열 기법·쓰임). 표 제목은 상자 제목("공간분석 기법")이 대신한다
export const S8_TECH = freezeTable({
  id: 'tech',
  columns: [{ key: 'tech', label: '기법' }, { key: 'use', label: '쓰임' }],
  rows: [
    { tech: '점-폴리곤 공간조인', use: '침수흔적 도형 안 반지하 주택 판정' },
    { tech: '반경 500m 이웃 상대고도', use: '주변보다 낮은 정도' },
    { tech: '침수흔적 거리', use: '2010·2011년 흔적까지 최단 거리' },
    { tech: '100m 격자 집계', use: '구역 단위 순위' },
    { tech: '투영좌표계 EPSG:5179', use: '거리·면적 계산' },
  ],
});

// ③ 정적 지표 카드(indicators.json 카드와 같은 키·모양). 담당자 탭 지도 색의 정의
export const TIER_CARD = Object.freeze({
  id: 'tier',
  name: '점검 단계(100m 구역)',
  formula: '구 안 100m 구역을 AI 예측값 평균(구 전체 60mm 균일)으로 줄 세운 뒤, 반지하 주택 누적 비율 5·10·20%에서 최우선·우선·차순위로 나눔',
  unit: '단계(구 내 상대 순위)',
  time: '건축물대장 2026.10, 학습 2020–2024',
  source: '서울시 침수흔적도·건축물대장·FABDEM',
  interpretation: '담당자 탭 지도의 색. 침수 확률이 아님',
});

// 지표 카드의 항목 순서와 화면 이름. 식·단위·해석은 펼치고, 긴 시점·출처는 카드 안에 접는다(12-06 발표형 개편)
const CARD_FIELDS = [['formula', '식'], ['unit', '단위'], ['interpretation', '해석']];
const CARD_FOLDED = [['time', '시점'], ['source', '출처']];
// ③ 판정 문장: 동 단위·입력 (a)(60mm 균일)·(b)(2025 실제 강우)의 무작위 대비
const S7_CLAIMS = ['dong_a_random', 'dong_b_random'];
// 그림 src는 web/ 기준 상대 경로 assets/fig/<이름>만 받는다(자료가 다른 주소·속성을 끼워 넣지 못하게)
const SAFE_SRC = /^assets\/fig\/[\w.-]+\.(?:png|jpg|svg)$/;
// ④ 등급 표의 등급 순서(해설 개수 줄)
const RESID_ORDER = Object.freeze(['과소 예측', '과대 예측', '보통']);
const LISA_ORDER = Object.freeze(['높음-높음', '낮음-낮음', '높음-낮음', '낮음-높음', '유의하지 않음']);

// ---- 순수 도우미(node 테스트 대상) ----

/** evidence 문서의 판정 문장 하나(claims[].id). 문서·문장이 없으면 null. */
export function claimText(doc, id) {
  const c = (Array.isArray(doc?.claims) ? doc.claims : []).find((x) => x?.id === id);
  return typeof c?.text === 'string' ? c.text : null;
}

/**
 * 집계 범위 꼬리표에 실제 계산에 든 구 수를 붙인다(판정: "예보 9개 구"인데 n_gu가 8인 경우).
 * 꼬리표가 ')'로 끝나면 그 앞에 ", 계산에 든 구 {n}개"를 넣고, 아니면 "(계산에 든 구 {n}개)"를 붙인다. n이 정수가 아니면 그대로.
 */
export function scopeLabel(scope, n_gu) {
  const s = scope === null || scope === undefined ? '' : String(scope);
  if (!Number.isInteger(n_gu)) return s;
  return s.endsWith(')') ? `${s.slice(0, -1)}, 계산에 든 구 ${n_gu}개)` : `${s}(계산에 든 구 ${n_gu}개)`;
}

/** 화면 표기: LISA에서 빠진 동의 '섬 n개'를 '이웃 없는 동 n개'로 쓴다. */
export function screenText(text) {
  return typeof text === 'string' ? text.replace(/섬 (\d+)개/g, '이웃 없는 동 $1개') : text;
}

/**
 * e6 문서 주석에서 잔차 전역 Moran's I 문장과 바로 뒤 대상 문장("대상은 …")만 꺼낸다(좌표계 문장 등은 다른 자리에 있다).
 * 그 문장이 없으면 주석 전체를 쓴다. 어느 쪽이든 screenText를 거친다. 주석이 없으면 null.
 */
export function moranNote(note) {
  if (typeof note !== 'string' || note.trim() === '') return null;
  const ss = note.split(/(?<=다\.)\s+/);
  const i = ss.findIndex((s) => s.includes("전역 Moran's I"));
  const picked = i < 0 ? note : [ss[i], ...(ss[i + 1]?.startsWith('대상은') ? [ss[i + 1]] : [])].join(' ');
  return screenText(picked);
}

// ⑤⑥ 포착률 피벗의 기본 범위(집계 3종: 기록 가중 합계·구별 평균·은평구 제외 합계)와 순위 방식(기준 모형 L1을 반드시 넣는다)
const CAPTURE_SCOPES = Object.freeze(['예보 9개 구 합계(기록 가중)', '예보 9개 구 평균', '은평구 제외 합계(기록 가중)']);
const SCOPE_SHORT = Object.freeze(['합계', '평균', '은평구 제외']);
const CAPTURE_RANKERS = Object.freeze(['G1', 'L1', 'L0', 'I1', 'H2024']);
const CAPTURE_METRICS = Object.freeze([['cap05', '상위 5%'], ['cap10', '상위 10%'], ['cap20', '상위 20%'], ['aucc', '곡선 면적']]);
const INPUTS = Object.freeze(['a', 'b']); // e1 입력 꼬리표 '(a) …'·'(b) …'의 머리 글자
const inputOf = (s) => /^\(([ab])\)/.exec(String(s ?? ''))?.[1] ?? null;
const finiteOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const rowsOf = (t) => (Array.isArray(t?.rows) ? t.rows : []);

/**
 * e1 summary 행 → 한 단위('100m 칸' 또는 '동')의 포착률 표. 행 = 범위 × 순위 방식(기본 3 × 5 = 15행, 범위 순서가 먼저),
 * 열 = 범위, 순위 방식, (a) 상위 5%·10%·20%·곡선 면적, (b) 같은 넷. 범위 꼬리표는 그 범위·단위 행의 구 수가 하나로 같을 때
 * scopeLabel로 붙인다. 없는 조합은 빈 칸(null)이다.
 * @returns {{columns: {key: string, label: string}[], rows: object[]}}
 */
export function pivotCapture(rows, unit, scopes = CAPTURE_SCOPES, rankers = CAPTURE_RANKERS) {
  const src = (Array.isArray(rows) ? rows : []).filter((r) => r?.unit === unit);
  const columns = [{ key: 'scope', label: '범위' }, { key: 'ranker', label: '순위 방식' },
    ...INPUTS.flatMap((i) => CAPTURE_METRICS.map(([m, lab]) => ({ key: `${i}_${m}`, label: `(${i}) ${lab}` })))];
  const out = [];
  for (const scope of scopes) {
    const inScope = src.filter((r) => r.scope === scope);
    const ns = [...new Set(inScope.map((r) => r.n_gu).filter(Number.isInteger))];
    const label = ns.length === 1 ? scopeLabel(scope, ns[0]) : scope;
    for (const ranker of rankers) {
      const row = { scope: label, ranker };
      for (const i of INPUTS) {
        const r = inScope.find((x) => x.ranker === ranker && inputOf(x.input) === i);
        for (const [m] of CAPTURE_METRICS) row[`${i}_${m}`] = finiteOrNull(r?.[m]);
      }
      out.push(row);
    }
  }
  return { columns, rows: out };
}

/** ⑥ e7 rain_ratio 표의 75·80·85mm 중앙값 줄(소수 2자리). 세 행 중 하나라도 없으면 null. */
export function rainRatioText(t) {
  const v = [75, 80, 85].map((r) => finiteOrNull(rowsOf(t).find((x) => x?.r === r)?.median));
  if (v.some((x) => x === null)) return null;
  return `구 전체 강우 60mm → 75·80·85mm: 100m 구역 지수 중앙값 60mm 값의 ${v.map((x) => x.toFixed(2)).join('·')}배`;
}

// ---- 해설 "의미" 도우미: 결과 파일 값에서 줄을 만든다. 자료가 모자라면 빈 배열 ----

/** ③ 지표 타당성: |ρ|가 가장 큰 동 특성. */
export function validityMean(t) {
  const rows = rowsOf(t).filter((r) => finiteOrNull(r?.rho) !== null);
  if (!rows.length) return [];
  const top = rows.reduce((a, r) => (Math.abs(r.rho) > Math.abs(a.rho) ? r : a));
  return [`가장 강한 상관: ${top.label} · ρ ${top.rho.toFixed(3)} (${top.rho < 0 ? '음' : '양'}의 상관)`];
}

/** ④ MAUP: 같은 사건·입력에서 100m 구역 포착률이 동보다 높은 비교 수와 2025년 실제 강우 예. */
export function maupMean(t) {
  const groups = new Map();
  for (const r of rowsOf(t)) {
    const v = finiteOrNull(r?.cap10);
    if (v === null || (r.unit !== '동' && r.unit !== '100m 칸')) continue;
    const k = `${r.wave}|${r.input}`;
    groups.set(k, { ...(groups.get(k) ?? { wave: r.wave, input: r.input }), [r.unit]: v });
  }
  const pairs = [...groups.values()].filter((g) => g['동'] !== undefined && g['100m 칸'] !== undefined);
  if (!pairs.length) return [];
  const k = pairs.filter((g) => g['100m 칸'] > g['동']).length;
  const out = [k === pairs.length ? `${k}개 비교 모두 100m 구역 포착률이 동보다 높음` : `${pairs.length}개 비교 중 ${k}개에서 100m 구역 포착률이 동보다 높음`];
  const ex = pairs.find((g) => g.wave === 2025 && g.input === '실제 강우');
  if (ex) out.push(`예: 2025년 실제 강우 · 동 ${ex['동'].toFixed(3)} → 100m 구역 ${ex['100m 칸'].toFixed(3)}`);
  return out;
}

/** ④ 등급 표(class 열)의 동 수와 등급별 수(order 순서, 0개 등급은 뺀다, order 밖 등급은 뒤에). */
export function classCounts(t, order) {
  const rows = rowsOf(t).filter((r) => typeof r?.class === 'string');
  if (!rows.length) return [];
  const n = new Map();
  for (const r of rows) n.set(r.class, (n.get(r.class) ?? 0) + 1);
  const keys = [...order.filter((c) => n.has(c)), ...[...n.keys()].filter((c) => !order.includes(c))];
  return [`${rows.length}개 동: ${keys.map((c) => `${c} ${n.get(c)}`).join(' · ')}`];
}

/** ⑤ 판정 표: 행마다 세 비교 기준 중 '더 많이 찾음' 칸 수. */
export function matrixMean(matrix) {
  const rows = rowsOf(matrix);
  if (!rows.length) return [];
  return rows.map((r) => `${r.row}: 더 많이 찾음 ${MATRIX_COLS.filter(([k]) => String(r[k]).startsWith('더 많이 찾음')).length}/${MATRIX_COLS.length}`);
}

/**
 * ⑤⑥ 포착률 피벗 행(pivotCapture rows): 입력·지표마다 집계 3종의 최고 순위 방식. 집계마다 다르면 그 사실을 한 줄 더한다.
 * 줄 앞에 단위(unitLabel)를 붙인다(⑤-4는 같은 상자에 동 단위 표가 접혀 있다. 최종 검토 12-06)
 */
export function captureMean(rows, unitLabel = '100m 구역') {
  const src = Array.isArray(rows) ? rows : [];
  const scopes = [...new Set(src.map((r) => r?.scope))];
  if (scopes.length !== CAPTURE_SCOPES.length) return [];
  const best = (scope, key) => {
    const rs = src.filter((r) => r.scope === scope && finiteOrNull(r[key]) !== null);
    if (!rs.length) return null;
    const max = Math.max(...rs.map((r) => r[key]));
    return rs.filter((r) => r[key] === max).map((r) => r.ranker).join('=');
  };
  const out = [];
  const tops = [];
  for (const [i, inputName] of [['a', '균일'], ['b', '실제 강우']]) {
    for (const [m, metric] of [['cap10', '상위 10%'], ['aucc', '곡선 면적']]) {
      const t = scopes.map((s) => best(s, `${i}_${m}`));
      if (t.includes(null)) return [];
      tops.push(...t);
      out.push(`${unitLabel} · ${metric} 최고 · (${i}) ${inputName}: ${t.map((x, k) => `${SCOPE_SHORT[k]} ${x}`).join(' · ')}`);
    }
  }
  if (new Set(tops).size > 1) out.push('집계 방식·지표마다 최고 순위 방식이 다름');
  return out;
}

/** ⑤ AI 해석: 평균 |SHAP|가 가장 큰 묶음, 순열 중요도(층 안 AUC 감소)가 가장 큰 묶음. */
export function shapMean(shap, perm) {
  const top = (t, key) => rowsOf(t).filter((r) => finiteOrNull(r?.[key]) !== null).reduce((a, r) => (a && a[key] >= r[key] ? a : r), null);
  const out = [];
  const s = top(shap, 'mean_abs');
  if (s) out.push(`예측을 가장 크게 움직인 묶음(평균 |SHAP|): ${s.group} ${s.mean_abs.toFixed(3)}`);
  const p = top(perm, 'drop_mean');
  if (p) out.push(`섞었을 때 층 안 AUC가 가장 많이 줄어든 묶음: ${p.group} ${p.drop_mean.toFixed(4)}`);
  return out;
}

/** ⑤ 반복 침수: 2025년 강우 구간마다 2022년 기록 있음·없음 필지의 2025년 기록 비율. */
export function repeatMean(t) {
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const thrs = [...new Set(rowsOf(t).filter((r) => r?.wave === 2025).map((r) => r.thr))].sort((a, b) => a - b);
  const out = [];
  for (const thr of thrs) {
    const rate = (g) => finiteOrNull(rowsOf(t).find((r) => r.wave === 2025 && r.thr === thr && r.group === g)?.rate);
    const [yes, no] = [rate('있음'), rate('없음')];
    if (yes !== null && no !== null) out.push(`${thr}mm 이상: 2022년 기록 있음 ${pct(yes)} · 없음 ${pct(no)}`);
  }
  return out;
}

// 이 강우를 넘는 학습 기록은 2022년 한 사건뿐이다(판정 R55, view_scenario ABOVE_MM과 같은 값)
const UNCERTAIN_ABOVE_MM = 80;
const fmtRatio = (x) => String(Math.round(x * 100) / 100);

/**
 * ⑥ 강우 비율: 중앙값이 강우가 늘어도 줄지 않는지, 최댓값과 처음 도달한 강우.
 * 최댓값이 80mm 초과 구간이면 불확실 단서와 함께만 보인다(최종 검토 12-06: 정밀한 효과처럼 보이지 않게).
 */
export function ratioMean(t) {
  const rows = rowsOf(t).filter((r) => Number.isFinite(r?.r) && finiteOrNull(r?.median) !== null).sort((a, b) => a.r - b.r);
  if (rows.length < 2) return [];
  const out = rows.every((r, i) => i === 0 || r.median >= rows[i - 1].median) ? ['강우가 늘어도 지수 중앙값이 줄지 않음'] : [];
  const max = Math.max(...rows.map((r) => r.median));
  const at = rows.find((r) => r.median === max).r;
  out.push(at > UNCERTAIN_ABOVE_MM
    ? `${UNCERTAIN_ABOVE_MM}mm 초과 값(최대 ${fmtRatio(max)}배, ${at}mm부터)은 학습 기록이 드물어 불확실`
    : `최대: ${at}mm에서 60mm 값의 ${fmtRatio(max)}배`);
  return out;
}

/** ⑥ 순서 안정성: 표 최솟값(표에 실은 비교에서만. 감사 M-1: 60mm 대비 110–120mm는 표 밖이고 더 낮다). */
export function invarianceMean(t) {
  const mins = rowsOf(t).map((r) => finiteOrNull(r?.min)).filter((v) => v !== null);
  if (!mins.length) return [];
  return [`표의 두 비교 최솟값 ${Math.min(...mins).toFixed(4)} → 구 전체에 같은 비면 구 안 순서 거의 그대로`];
}

// ---- HTML 조각 ----

const tableById = (doc, id) => (Array.isArray(doc?.tables) ? doc.tables : []).find((t) => t?.id === id) ?? null;
const figureBy = (doc, name) => (Array.isArray(doc?.figures) ? doc.figures : [])
  .find((f) => typeof f?.src === 'string' && f.src.split('/').pop() === name) ?? null;

const placeholder = () => `<p class="placeholder">${PLACEHOLDER}</p>`;
const items = (xs) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
const list = (cls, xs) => `<ul class="${cls}">${items(xs)}</ul>`;

/** 문장 단위로 나눈다('다.' 또는 ').' 뒤 공백에서 끊는다). 자료 주석(한다체)에 쓴다. */
export function sentences(text) {
  return String(text ?? '').split(/(?<=[다)]\.)\s+/).filter((s) => s.length > 0);
}
/** 자료 주석 접힘: 결과 파일 문장(한다체)을 한 줄 한 문장으로. 글자가 없으면 빈 글자. */
function rawNote(text) {
  const s = sentences(screenText(text));
  return s.length ? `<details class="slide-raw"><summary>자료 주석</summary><ul class="note">${items(s)}</ul></details>` : '';
}

/**
 * 상자 하나: 제목 줄(번호 + 제목) → 본문(HTML) → 해설(보는 법·의미, 줄이 있을 때만).
 * @param {{no?: string, title: string, body: string, read?: string[], mean?: string[], kind?: ''|'limit'|'key', wide?: boolean}} o
 */
export function slide({ no = '', title, body, read = [], mean = [], kind = '', wide = false }) {
  const cls = ['slide', kind ? `slide-${kind}` : '', wide ? 'slide-wide' : ''].filter(Boolean).join(' ');
  const row = (label, xs) => (xs.length ? `<div class="guide-row"><p class="guide-label">${label}</p><ul>${items(xs)}</ul></div>` : '');
  const guide = read.length || mean.length ? `<div class="slide-guide">${row('보는 법', read)}${row('의미', mean)}</div>` : '';
  return `<article class="${cls}"${no ? ` data-slide="${esc(no)}"` : ''}><header class="slide-head">`
    + `${no ? `<span class="slide-no">${esc(no)}</span>` : ''}<h2>${esc(title)}</h2></header><div class="slide-body">${body}</div>${guide}</article>`;
}
const slides = (xs) => `<div class="slides">${xs.join('')}</div>`;
const limitSlide = (lines) => slide({ title: '한계', body: list('limits', lines), kind: 'limit' });
const keySlide = (lines, title = '핵심') => slide({ title, body: list('ev-keys', lines), kind: 'key' });

/** evidence 표 하나: 절별 묶음 figure(smoke가 data-ev로 센다) 안의 tableHtml + 표 주석(자료 주석 접힘). */
function evTable(section, t) {
  return `<figure class="ev-table" data-ev="${esc(section)}" data-table="${esc(t.id ?? '')}">`
    + `<div class="table-scroll">${tableHtml({ ...t, note: '' })}</div>${rawNote(t.note)}</figure>`;
}

/** 그림 하나(없거나 src가 assets/fig/ 상대 경로가 아니면 "준비 중입니다."). 그림 설명은 자료 주석 접힘. */
function figureHtml(f) {
  if (!f || typeof f.src !== 'string' || !SAFE_SRC.test(f.src)) return placeholder();
  return `<figure class="ev-fig"><img src="${esc(f.src)}" alt="${esc(f.alt)}" loading="lazy">${rawNote(f.caption)}</figure>`;
}

function cardHtml(c) {
  const kv = (fields) => fields.map(([k, label]) => `<dt>${esc(label)}</dt><dd>${esc(c?.[k])}</dd>`).join('');
  return `<article class="ind-card" data-card="${esc(c?.id)}"><h3>${esc(c?.name)}</h3><dl class="ind-kv">${kv(CARD_FIELDS)}</dl>`
    + `<details class="slide-raw"><summary>시점·출처</summary><dl class="ind-kv">${kv(CARD_FOLDED)}</dl></details></article>`;
}

/** maup 표의 화면 형태: 집계 꼬리표에 계산에 든 구 수를 붙인다(scopeLabel). */
function maupScreen(t) {
  return { ...t, rows: rowsOf(t).map((r) => ({ ...r, scope: scopeLabel(r?.scope, r?.n_gu) })) };
}

// ③ 동 단위 판정 2줄의 앞머리(판정 문장의 '동·입력 (a) …·무작위 대비'를 쉬운 말로)
const S7_CLAIM_LABEL = Object.freeze({ dong_a_random: '동 · 구 전체 60mm 균일 · 무작위 대비', dong_b_random: '동 · 2025.8.13 실제 강우 · 무작위 대비' });
/** ③ 판정 한 줄: '<앞머리>: <판정> (<수치>)'. 판정 문장이 없으면 null. */
export function s7ClaimLine(e1, id) {
  const text = claimText(e1, id);
  return text === null ? null : `${S7_CLAIM_LABEL[id] ?? id}: ${matrixCell(text)}`;
}
// ③ 판정 2줄의 의미: 균일은 구별 안 되고 실제 강우만 무작위보다 나을 때 한 줄
function s7ClaimMean(e1) {
  const v = (id) => { const t = claimText(e1, id); return t === null ? null : matrixCell(t).split(' (')[0]; };
  return v('dong_a_random') === '구별되지 않음' && v('dong_b_random') === '더 많이 찾음' ? ['동 단위: 실제 강우를 넣을 때만 무작위보다 많이 찾음'] : [];
}

/**
 * ③ 지표 HTML: 한계 → 핵심 → ③-1 FLQ → ③-2 지표 카드(8장) → ③-3 지표 타당성(e5) → ③-4 동 단위 판정 2줄(e1) → ③-5 입지 민감도 지도(e2).
 * 없는 파일 자리는 "준비 중입니다."
 * @param {{e1?: object, e2?: object, e5?: object}} docs
 * @param {{cards?: object[]}} [indicators] indicators.json(ctx.indicators)
 */
export function s7Html(docs = {}, indicators) {
  const { e1, e2, e5 } = docs ?? {};
  const cards = Array.isArray(indicators?.cards) ? indicators.cards : null;
  const validity = tableById(e5, 'indicator_validity');
  const claims = S7_CLAIMS.map((id) => s7ClaimLine(e1, id)).filter((t) => t !== null);
  return slides([
    limitSlide(S7_LIMITS),
    keySlide(S7_KEYS),
    slide({ no: '③-1', title: 'FLQ(입지계수 변형)', body: list('ev-lines', S7_LQ) }),
    slide({ no: '③-2', title: '지표 카드', wide: true,
      body: `${cards ? '' : placeholder()}<div class="ind-grid">${[...(cards ?? []), TIER_CARD].map(cardHtml).join('')}</div>`,
      read: ['카드 한 장 = 지표 하나: 식 · 단위 · 시점 · 출처 · 해석'],
      mean: ['담당자 탭 지도 색 = 마지막 카드의 점검 단계(침수 확률 아님)'] }),
    slide({ no: '③-3', title: '지표 타당성', body: validity ? evTable('s7', validity) : placeholder(),
      read: ['ρ = 동 특성과 FLQ_서울60의 스피어만 순위상관(−1–1, 0 = 무관)'], mean: validityMean(validity) }),
    slide({ no: '③-4', title: '동 단위 순위의 2025년 표본 밖 검증',
      body: claims.length ? list('ev-claims', claims) : placeholder(),
      read: ['형식: 단위 · 강우 입력 · 비교 기준: 판정 (Z, 순열 p)'], mean: s7ClaimMean(e1) }),
    slide({ no: '③-5', title: '입지 민감도 지도(FLQ_서울60)', body: figureHtml(figureBy(e2, 'e5_flq60.png')),
      read: ['색 = 동별 FLQ_서울60(서울 평균 = 1), 반지하 주택 30곳 이상 동만 표시'],
      mean: ['서울 전체 60mm 같은 비 가정에서 조건상 민감한 동의 분포, 침수 확률 아님'] }),
  ]);
}

/**
 * ④ 공간분석 HTML: 한계 → 핵심 → ④-1 기법 표 + 좌표계 → ④-2 MAUP 표 + 그림 → ④-3 잔차 그림 + 등급 표 + Moran's I(자료 주석)
 * → ④-4 LISA 그림 + 군집 표. evidence 표는 기법 표를 포함해 4개다. e6이 없으면 그 자리마다 "준비 중입니다."
 * @param {{e6?: object}} docs
 */
export function s8Html(docs = {}) {
  const { e6 } = docs ?? {};
  const maup = tableById(e6, 'maup');
  const resid = tableById(e6, 'resid_class');
  const lisa = tableById(e6, 'lisa_resid');
  return slides([
    limitSlide(S8_LIMITS),
    keySlide(S8_KEYS),
    slide({ no: '④-1', title: '공간분석 기법', body: `<p class="note ev-crs">${esc(CRS_TEXT)}</p>${evTable('s8', S8_TECH)}`,
      read: ['행 = 기법, 열 = 이 서비스에서의 쓰임'] }),
    // maup 표는 열이 많아 그림과 나란히 두지 않고 표 → 그림 순서로 쌓는다
    slide({ no: '④-2', title: '분석 단위에 따른 차이(MAUP)', wide: true,
      body: `${maup ? evTable('s8', maupScreen(maup)) : placeholder()}${figureHtml(figureBy(e6, 'e6_maup.png'))}`,
      read: ['상위 10% 포착률 = 구 안에서 순위대로 반지하 주택 10%를 점검할 때 찾는 기록 비율',
        'ORACLE 상한 = 실제 기록으로 매긴 완벽한 순위의 값(그림의 옅은 막대)'],
      mean: maupMean(maup) }),
    slide({ no: '④-3', title: '2025년 잔차 등급', wide: true,
      body: `<div class="ev-pair">${figureHtml(figureBy(e6, 'e6_resid.png'))}<div>${resid ? evTable('s8', resid) : placeholder()}`
        + `${rawNote(moranNote(e6?.note))}</div></div>`,
      read: ['잔차 = 기록과 보정 예측의 차이를 표준화한 값', '과소 예측 = 기록이 예측보다 많음(r > 2), 과대 예측 = r < −2, 나머지 보통'],
      mean: classCounts(resid, RESID_ORDER) }),
    slide({ no: '④-4', title: '2025년 잔차 국지 지표(LISA)', wide: true,
      body: `<div class="ev-pair">${figureHtml(figureBy(e6, 'e6_lisa.png'))}${lisa ? evTable('s8', lisa) : placeholder()}</div>`,
      read: ['높음-높음·낮음-낮음 = 잔차가 비슷한 동끼리 모인 군집', '높음-낮음·낮음-높음 = 주변과 반대인 동, 유의 수준 0.05(순열 999회)'],
      mean: classCounts(lisa, LISA_ORDER) }),
  ]);
}

// ---- ⑤ 예측·검증 ----

// ⑤가 그리는 표(이 순서로 그린다). S5_TABLE_COUNT = smoke의 data-ev="s5" 기대 수
const S5_TABLES = Object.freeze(['strata_auc_60', 'event_out', 'capture_2022_summary', 'capture_cell', 'capture_dong', 'by_gu',
  'parcel_2025', 'shap_abs_mean', 'perm_importance', 'e4_repeat']);
export const S5_TABLE_COUNT = S5_TABLES.length;

/** 접힌 표: <details> 안의 evidence 표(요약 줄은 표 제목). 표가 없으면 "준비 중입니다." */
function folded(section, t) {
  return t ? `<details class="ev-fold"><summary>${esc(t.title ?? t.id)}</summary>${evTable(section, t)}</details>` : placeholder();
}

// 포착 곡선: pooled9(예보 9개 구 합계, 기록 가중) 동·칸 × 입력 (a)·(b). 순위는 피벗 표와 같은 다섯 개(dataviz: 5개 넘는 선은 접는다)
const CURVES = Object.freeze([
  ['dong_a_pooled9', '동 · (a) 구 전체 60mm 균일'], ['dong_b_pooled9', '동 · (b) 2025.8.13 실제 강우'],
  ['cell_a_pooled9', '100m 구역 · (a) 구 전체 60mm 균일'], ['cell_b_pooled9', '100m 구역 · (b) 2025.8.13 실제 강우'],
]);
const RANKER_NAME = Object.freeze({ G1: 'G1 AI 모형', L1: 'L1 기준 모형(가법 로지스틱)', L0: 'L0 경사 지수', I1: 'I1 경사·흔적 거리 지수',
  H2024: 'H2024 2020–2024 기록 이력' });
// 선 모양: 색(범주 팔레트 1–5번, CSS .s1–.s5)과 함께 순위를 구분한다(색만으로 구분하지 않는다)
const DASH = Object.freeze({ G1: '', L1: '7 3', L0: '2 3', I1: '9 3 2 3', H2024: '4 2 1 2' });
const CURVE_POINTS = 21;
// SVG 좌표(viewBox 326 × 250): 그림 영역 왼쪽 52(세로축 제목 + 눈금 글자), 오른쪽 12, 위 12, 아래 42
const CV = Object.freeze({ w: 326, h: 250, l: 52, r: 12, t: 12, b: 42 });
const cx = (v) => (CV.l + v * (CV.w - CV.l - CV.r)).toFixed(1);
const cy = (v) => (CV.t + (1 - v) * (CV.h - CV.t - CV.b)).toFixed(1);
// 계약 V11과 같은 21점 5% 격자(x = 0, 0.05, …, 1)만 그린다. 그래서 5·10·20% 값은 1·2·4번째 점이다
const okPoints = (pts) => Array.isArray(pts) && pts.length === CURVE_POINTS
  && pts.every((p, i) => Array.isArray(p) && finiteOrNull(p[0]) !== null && Math.abs(p[0] - i / (CURVE_POINTS - 1)) < 1e-9
    && finiteOrNull(p[1]) !== null);
const dashAttr = (ranker) => (DASH[ranker] ? ` stroke-dasharray="${DASH[ranker]}"` : '');
const slot = (ranker) => `s${CAPTURE_RANKERS.indexOf(ranker) + 1}`;

/** 곡선 하나(SVG). 무작위 대각선, 격자·축, 순위별 선(21점)과 넘겨 볼 때의 값(<title>: 5·10·20% 포착률). */
function curveSvg(curve, title) {
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const grid = ticks.map((t) => `<line class="ev-grid" x1="${cx(0)}" y1="${cy(t)}" x2="${cx(1)}" y2="${cy(t)}"/>`
    + `<line class="ev-grid" x1="${cx(t)}" y1="${cy(0)}" x2="${cx(t)}" y2="${cy(1)}"/>`).join('');
  const labels = ticks.map((t) => `<text class="ev-tick" x="${cx(t)}" y="${(Number(cy(0)) + 14).toFixed(1)}" text-anchor="middle">${t * 100}%</text>`
    + `<text class="ev-tick" x="${CV.l - 6}" y="${(Number(cy(t)) + 3.5).toFixed(1)}" text-anchor="end">${t * 100}%</text>`).join('');
  const axes = `<line class="ev-axis" x1="${cx(0)}" y1="${cy(0)}" x2="${cx(1)}" y2="${cy(0)}"/>`
    + `<line class="ev-axis" x1="${cx(0)}" y1="${cy(0)}" x2="${cx(0)}" y2="${cy(1)}"/>`
    + `<text class="ev-axis-title" x="${cx(0.5)}" y="${CV.h - 6}" text-anchor="middle">점검한 반지하 주택 누적 비율</text>`
    + `<text class="ev-axis-title" transform="translate(12 ${cy(0.5)}) rotate(-90)" text-anchor="middle">찾은 2025년 기록 비율</text>`;
  const diag = `<line class="ev-diag" x1="${cx(0)}" y1="${cy(0)}" x2="${cx(1)}" y2="${cy(1)}"><title>무작위 순서(대각선)</title></line>`;
  const series = CAPTURE_RANKERS.map((rk) => (Array.isArray(curve?.series) ? curve.series : []).find((s) => s?.label === rk))
    .filter((s) => s && okPoints(s.points))
    .map((s) => {
      const d = s.points.map(([x, y], i) => `${i ? 'L' : 'M'}${cx(x)},${cy(y)}`).join('');
      const at = (k) => s.points[k][1].toFixed(3);
      const tip = `${RANKER_NAME[s.label]}: 상위 5% ${at(1)}, 10% ${at(2)}, 20% ${at(4)}`;
      return `<g data-series="${esc(s.label)}"><title>${esc(tip)}</title><path class="ev-hit" d="${d}"/>`
        + `<path class="ev-line ${slot(s.label)}"${dashAttr(s.label)} d="${d}"/></g>`;
    }).join('');
  return `<figure class="ev-curve" data-curve="${esc(curve?.id)}"><figcaption>${esc(title)}</figcaption>`
    + `<svg class="ev-curve-svg" viewBox="0 0 ${CV.w} ${CV.h}" role="img" aria-label="${esc(`${title} 포착 곡선`)}">`
    + `${grid}${axes}${labels}${diag}${series}</svg></figure>`;
}

/** 곡선 묶음: 범례(선 모양 견본 + 이름) 하나와 곡선 네 장. 곡선이 하나도 없으면 "준비 중입니다." */
function curvesHtml(e1) {
  const curves = Array.isArray(e1?.curves) ? e1.curves : [];
  const figs = CURVES.map(([id, title]) => [curves.find((c) => c?.id === id), title]).filter(([c]) => c)
    .map(([c, title]) => curveSvg(c, title));
  if (!figs.length) return placeholder();
  const sw = (cls, dash) => `<svg class="ev-sw" width="30" height="10" viewBox="0 0 30 10" aria-hidden="true">`
    + `<line class="${cls}"${dash} x1="2" y1="5" x2="28" y2="5"/></svg>`;
  const legend = `<ul class="ev-legend">${CAPTURE_RANKERS.map((rk) => `<li>${sw(`ev-line ${slot(rk)}`, dashAttr(rk))}${esc(RANKER_NAME[rk])}</li>`).join('')}`
    + `<li>${sw('ev-diag-sw', '')}무작위 순서(대각선)</li></ul>`;
  return `<div class="ev-curves">${legend}<div class="ev-curve-grid">${figs.join('')}</div></div>`;
}

// 2025년 판정 12개(e1 claims)를 단위·입력 4행 × 비교 기준 3열 표로 보인다. id는 <단위>_<입력>_<비교>(c04 판정 문장 그대로)
const MATRIX_ROWS = Object.freeze([['dong', 'a', '동 · 구 전체 60mm 균일'], ['dong', 'b', '동 · 2025.8.13 실제 강우'],
  ['cell', 'a', '100m 구역 · 구 전체 60mm 균일'], ['cell', 'b', '100m 구역 · 2025.8.13 실제 강우']]);
const MATRIX_COLS = Object.freeze([['random', '무작위 대비'], ['L0', '경사 지수(L0) 대비'], ['I1', '경사·흔적 지수(I1) 대비']]);

/** 판정 문장 하나 → 표 칸 글자. '…: <판정>(<수치>)' 꼴이 아니면 문장 그대로. */
export function matrixCell(text) {
  const m = /:\s*([^()]+?)\s*\((.*)\)\s*$/.exec(text);
  if (!m) return text;
  const verdict = m[1].includes('낫다') ? '더 많이 찾음' : m[1].includes('구별되지 않음') ? '구별되지 않음' : m[1];
  const z = /Z ([\d.]+), p_perm ([\d.]+)/.exec(m[2]);
  const hl = /높은 구 (\d+)개, 낮은 구 (\d+)개/.exec(m[2]);
  const detail = z ? `Z ${z[1]}, p ${z[2]}` : hl ? `높은 구 ${hl[1]} · 낮은 구 ${hl[2]}` : '';
  return detail ? `${verdict} (${detail})` : verdict;
}

/** 판정 표 {columns, rows}. 12개 id가 하나라도 없으면 null(그때는 판정 문장 목록을 그대로 보인다). */
export function claimMatrix(claims) {
  const byId = new Map((Array.isArray(claims) ? claims : []).filter((c) => typeof c?.text === 'string').map((c) => [c.id, c.text]));
  const rows = MATRIX_ROWS.map(([unit, input, label]) => {
    const row = { row: label };
    for (const [cmp] of MATRIX_COLS) {
      const text = byId.get(`${unit}_${input}_${cmp}`);
      if (text === undefined) return null;
      row[cmp] = matrixCell(text);
    }
    return row;
  });
  if (rows.includes(null)) return null;
  return { columns: [{ key: 'row', label: '단위 · 입력' }, ...MATRIX_COLS.map(([key, label]) => ({ key, label }))], rows };
}

/**
 * ⑤ 예측·검증 HTML: 한계 → 핵심 결과 → ⑤-1 검증 설계 → ⑤-2 2020–2024 교차검증(층 안 AUC 표, 사건 빼기·2022 포착 표 접음,
 * 선택 판정 문장은 자료 주석) → ⑤-3 2025 판정 표(원문 접음) → ⑤-4 100m 구역 포착 표(동·구별 표 접음) → ⑤-5 포착 곡선
 * → ⑤-6 과거 이력 비교(필지 지표 표 접음) → ⑤-7 AI 해석(그림, |SHAP| 표, 순열 중요도 표 접음, e3 주석) → ⑤-8 반복 침수.
 * 표는 S5_TABLE_COUNT개(판정 표는 data-ev를 달지 않는다).
 * @param {{e1?: object, e2?: object, e3?: object, e4?: object}} docs
 */
export function s5Html(docs = {}) {
  const { e1, e2, e3, e4 } = docs ?? {};
  const t = (doc, id) => tableById(doc, id);
  const claims = (Array.isArray(e1?.claims) ? e1.claims : []).map((c) => c?.text).filter((x) => typeof x === 'string');
  const matrix = claimMatrix(e1?.claims);
  const summary = t(e1, 'summary');
  const cellPivot = summary ? pivotCapture(summary.rows, '100m 칸') : null;
  const pivot = (unit, id, title) => ({ id, title, ...pivotCapture(summary.rows, unit) });
  const design = S5_DESIGN_ITEMS.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  let judged = placeholder();
  if (matrix) {
    judged = `<figure class="ev-matrix"><div class="table-scroll">${tableHtml(matrix)}</div></figure>`
      + `<details class="ev-claims-raw"><summary>판정 문장 원문 ${claims.length}개</summary>${list('ev-claims', claims)}</details>`;
  } else if (claims.length) {
    judged = list('ev-claims', claims);
  }
  return slides([
    limitSlide(S5_LIMITS),
    keySlide(S5_KEYS, '핵심 결과'),
    slide({ no: '⑤-1', title: '검증 설계', body: `<dl class="ind-kv ev-design">${design}</dl>`,
      read: ['시간 밖 시험 = 학습에 쓰지 않은 뒤 사건(2025.8.13)으로 검증'] }),
    slide({ no: '⑤-2', title: '2020–2024년 교차검증과 모형 선택', wide: true,
      body: [t(e2, 'strata_auc_60') ? evTable('s5', t(e2, 'strata_auc_60')) : placeholder(),
        folded('s5', t(e2, 'event_out')), list('ev-claims', S5_EVENT_ITEMS),
        folded('s5', t(e2, 'capture_2022_summary')), list('ev-claims', [S5_H2024]), rawNote(claimText(e2, 'selection'))].join(''),
      read: ['층 = 구 × 사건, 값 = 그 층 안 AUC(0.5 = 무작위, 1 = 완벽)', '열 = 순위 방식(L0·I1·H1011d 단순 지수, L1 기준 모형, G1·G2 AI 모형)'],
      mean: [S5_GRID] }),
    slide({ no: '⑤-3', title: '2025년 8월 13일 호우 검증(시간 밖)', wide: true, body: judged, read: MATRIX_READ, mean: matrixMean(matrix) }),
    slide({ no: '⑤-4', title: '2025년 기록 포착률(집계 3종 × 순위 5개)', wide: true,
      body: summary ? [evTable('s5', { ...pivot('100m 칸', 'capture_cell', '100m 구역 단위 기록 포착(2025.8.13 호우)') }),
        folded('s5', pivot('동', 'capture_dong', '동 단위 기록 포착(2025.8.13 호우)')), folded('s5', t(e1, 'by_gu'))].join('')
        : `${placeholder()}${folded('s5', t(e1, 'by_gu'))}`,
      read: PIVOT_READ, mean: captureMean(cellPivot?.rows) }),
    slide({ no: '⑤-5', title: '포착 곡선', wide: true, body: curvesHtml(e1), read: CURVE_READ }),
    slide({ no: '⑤-6', title: '과거 이력 순서와 비교', body: `${list('ev-claims', S5_HIST)}${folded('s5', t(e1, 'parcel_2025'))}`,
      read: ['H2024 = 2020–2024년 기록 이력 순서', '필지 지표 표 = 서울 반지하 필지 전체의 AUC·재현율·정밀도(펼쳐 보기)'] }),
    slide({ no: '⑤-7', title: 'AI 모형 해석', wide: true,
      body: [figureHtml(figureBy(e3, 'e3_shap_main.png')), t(e3, 'shap_abs_mean') ? evTable('s5', t(e3, 'shap_abs_mean')) : placeholder(),
        folded('s5', t(e3, 'perm_importance')), rawNote(e3?.note)].join(''),
      read: ['평균 |SHAP| = 특성 묶음이 예측(로그 오즈)을 움직인 평균 크기', '순열 중요도 = 묶음을 섞었을 때 층 안 AUC가 줄어든 정도',
        '강우 곡선만 정확한 주효과, 정적 조건 곡선에는 다른 정적 조건과의 상호작용 몫 포함'],
      mean: shapMean(t(e3, 'shap_abs_mean'), t(e3, 'perm_importance')) }),
    slide({ no: '⑤-8', title: '반복 침수(참고)', body: t(e4, 'e4_repeat') ? evTable('s5', t(e4, 'e4_repeat')) : placeholder(),
      read: ['행 = 2025년 강우 구간 × 2022년 기록 여부', '기록 비율 = 그 필지 중 2025년 기록이 있는 비율(95% 구간)'],
      mean: repeatMean(t(e4, 'e4_repeat')) }),
  ]);
}

// ---- ⑥ 강우 시나리오 분석 ----

// ⑥ 집계 3종 표의 열(pivotCapture 열 중 범위·순위와 (a)·(b)의 상위 10%·곡선 면적)
const AGG_COLUMNS = Object.freeze([['scope', '범위'], ['ranker', '순위 방식'], ['a_cap10', '(a) 10%'], ['a_aucc', '(a) 곡선 면적'],
  ['b_cap10', '(b) 10%'], ['b_aucc', '(b) 곡선 면적']].map(([key, label]) => Object.freeze({ key, label })));

/**
 * ⑥ 집계 3종 표(판정 F9-3): 100m 칸, 행 = 범위 3종(기록 가중 합계·구별 평균·은평구 제외 합계) × 순위 5개(G1·L1·L0·I1·H2024,
 * 15행, pivotCapture와 같은 순서), 열 = 범위, 순위 방식, (a)·(b)의 상위 10%와 곡선 면적. 행은 pivotCapture가 만든다.
 * G1만 싣지 않는 것은 같은 점검량에서 기준 모형·단순 지수가 앞서는 경우를 가리지 않기 위해서다. 보는 법은 상자 해설(PIVOT_READ)
 */
export function s9AggTable(summary) {
  return {
    id: 'agg3',
    title: '100m 구역 상위 10% 포착률과 곡선 면적: 집계 방식 3종 × 순위 5개',
    columns: AGG_COLUMNS,
    rows: pivotCapture(summary?.rows, '100m 칸').rows,
  };
}

/**
 * ⑥ 강우 시나리오 분석 HTML: 한계 → 핵심(75·80·85mm 중앙값 줄(표 값), 의미 3줄, 동 단위 줄) → ⑥-1 강우 비율 표(e7)
 * → ⑥-2 순서 안정성 표(e7) → ⑥-3 집계 3종 표(e1 summary) → ⑥-4 담당자 탭 링크 3개. 표는 3개.
 * @param {{e7?: object, e1?: object}} docs
 */
export function s9Html(docs = {}) {
  const { e7, e1 } = docs ?? {};
  const ratio = tableById(e7, 'rain_ratio');
  const inv = tableById(e7, 'uniform_invariance');
  const summary = tableById(e1, 'summary');
  const sentence = rainRatioText(ratio);
  const agg = summary ? s9AggTable(summary) : null;
  return slides([
    limitSlide(S9_LIMITS),
    keySlide([...(sentence ? [sentence] : []), ...S9_MEANING, S9_DONG]),
    slide({ no: '⑥-1', title: '강우에 따른 100m 구역 지수 변화', body: ratio ? evTable('s9', ratio) : placeholder(),
      read: ['행 = 구 전체 강우(mm), 값 = 100m 구역 지수의 60mm 대비 비율(중앙값·25·75백분위)'], mean: ratioMean(ratio) }),
    slide({ no: '⑥-2', title: '구 전체 동일 강우에서 구 안 순서', body: inv ? evTable('s9', inv) : placeholder(),
      read: ['값 = 두 강우에서 구 안 100m 구역 순서의 스피어만 순위상관(1 = 같은 순서)', '최솟값·중앙값 = 공개 구역이 있는 25개 구 기준'],
      mean: invarianceMean(inv) }),
    slide({ no: '⑥-3', title: '집계 방식에 따른 차이', wide: true, body: agg ? evTable('s9', agg) : placeholder(),
      read: [PIVOT_READ[0], '10% = 구 안 100m 구역을 순위대로 반지하 주택 10%만큼 점검할 때 찾는 2025년 기록 비율', ...PIVOT_READ.slice(2)],
      mean: captureMean(agg?.rows) }),
    slide({ no: '⑥-4', title: '담당자 탭에서 보기',
      body: `<ul class="ev-links">${S9_LINKS.map((l) => `<li><a href="${esc(l.hash)}">${esc(l.text)}</a></li>`).join('')}</ul>`,
      read: ['링크 = 담당자 탭 점검 순위를 은평구와 해당 강우로 열기'] }),
  ]);
}

// ---- ⑦ 한계·시사점 ----

/** ⑦ 한계·시사점 HTML: 한계 15개(<ol>, 항목마다 data-limit) 상자 → 시사점 3개(<ol>, 항목마다 data-implication) 상자. */
export function s6Html() {
  return slides([
    slide({ no: '⑦-1', title: '한계', wide: true,
      body: `<ol class="ev-list">${LIMITS.map((x, i) => `<li data-limit="${i + 1}">${esc(x)}</li>`).join('')}</ol>`,
      read: ['번호 = README 한계 번호'] }),
    slide({ no: '⑦-2', title: '시사점', wide: true, kind: 'key',
      body: `<ol class="ev-list">${IMPLICATIONS.map((x, i) => `<li data-implication="${i + 1}">${esc(x)}</li>`).join('')}</ol>` }),
  ]);
}

// ---- 적재와 그리기 ----

// 절 → 받는 evidence 파일, 절 HTML
const SECTION_DOCS = { s7: ['e1', 'e2', 'e5'], s8: ['e6'], s5: ['e1', 'e2', 'e3', 'e4'], s9: ['e7', 'e1'], s6: [] };
const SECTION_HTML = {
  s7: (docs, ctx) => s7Html(docs, ctx.indicators), s8: (docs) => s8Html(docs), s5: (docs) => s5Html(docs),
  s9: (docs) => s9Html(docs), s6: () => s6Html(),
};
export const EVIDENCE_SECTIONS = Object.freeze(Object.keys(SECTION_DOCS));

const loaded = new WeakMap(); // 절 요소 → 적재 Promise(첫 방문에 한 번)

// 404면 undefined, 그 밖의 HTTP 오류는 상태 코드를 담아 던진다(data.js getOptionalJson과 같은 규칙)
async function getOptionalJson(url) {
  const res = await fetch(url);
  if (res.status === 404) return undefined;
  if (!res.ok) throw Object.assign(new Error(`${url}: HTTP ${res.status}`), { status: res.status });
  return res.json();
}

async function load(root, id, ctx) {
  const body = root.querySelector('[data-ev-body]');
  if (!body) throw new Error(`#${id}에 근거 자리([data-ev-body])가 없다`);
  const base = typeof ctx?.base === 'string' ? ctx.base : 'data/';
  const names = SECTION_DOCS[id];
  let docs;
  try {
    const got = await Promise.all(names.map((n) => getOptionalJson(`${base}evidence/${n}.json`)));
    docs = Object.fromEntries(names.map((n, i) => [n, got[i]]));
  } catch (e) {
    loaded.delete(root); // 다음 방문에 다시 받는다
    body.innerHTML = `<p class="card-status is-error">근거 자료를 불러오지 못했습니다(${esc(e.message)}).</p>`;
    return;
  }
  body.innerHTML = SECTION_HTML[id](docs, ctx ?? {});
}

/**
 * 발표용 분석 절에 처음 들어갈 때 그 절의 evidence를 한 번만 받아 그린다. 같은 절 요소로 다시 부르면 같은 Promise를 돌려준다.
 * @param {{id: string, querySelector: Function}} root 절 요소(#s7·#s8·#s5·#s9·#s6). 안의 [data-ev-body] 자리를 채운다
 * @param {{base?: string, indicators?: object}} ctx base = 자료 폴더('/'로 끝남, 기본 'data/'), indicators = indicators.json
 * @returns {Promise<void>} 그리기 오류면 거부된다. 이 모듈이 그리지 않는 절이면 RangeError로 거부된다
 */
export function initEvidence(root, ctx) {
  const id = root?.id;
  if (!Object.hasOwn(SECTION_DOCS, id)) return Promise.reject(new RangeError(`근거를 그리지 않는 절: ${id}`));
  if (!loaded.has(root)) loaded.set(root, load(root, id, ctx));
  return loaded.get(root);
}
