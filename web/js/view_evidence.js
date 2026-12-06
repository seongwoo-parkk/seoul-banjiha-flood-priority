// 발표용 분석 절(서비스 소개·검증 탭) ③ 지표(#s7) · ④ 공간분석(#s8) · ⑤ 예측·검증(#s5) · ⑥ 강우 시나리오 분석(#s9)
// · ⑦ 한계·시사점(#s6).
// - 절에 처음 들어갈 때(main.js render) initEvidence가 그 절의 evidence 파일을 한 번만 받아 [data-ev-body] 자리를 채운다.
//   파일이 404면 그 자리에 "준비 중입니다."를 둔다. 그 밖의 적재 실패(서버 오류·네트워크·깨진 JSON)는 절 안에 한 줄로 적고
//   다음 방문 때 다시 받는다. 그리기 오류(코드 결함)는 거부된 Promise로 돌려준다(main.js → renderFailed). ⑦은 받는 파일이 없다
// - 절 HTML은 순수 함수(s7Html·s8Html·s5Html·s9Html·s6Html)가 문자열로 만든다. 자료에서 온 글자는 모두 이스케이프한다(tablehtml.esc)
// - evidence 표는 모두 <figure class="ev-table" data-ev="<절 id>">로 감싼다. smoke는 data-ev="s7"처럼 절별로 센다
//   (문서 전체의 <table을 세면 #s3 순위표까지 잡힌다). 그림·지표 카드·곡선에는 data-ev를 달지 않는다
// - ⑤는 블록(E2·E1·E3·E4)마다 핵심 표 하나만 펼치고 나머지는 <details class="ev-fold">로 접는다(10분 시연). 접힌 표도 DOM에 있다
// - 화면 고정 문장은 합니다체, evidence 파일의 주석(note)·그림 설명은 자료 그대로 한다체다
// - 화면에서는 LISA에서 빠진 동을 '섬' 대신 '이웃 없는 동'으로 쓴다(screenText). 자료 파일 문구는 바꾸지 않는다
// - ORACLE 상한은 maup 표처럼 포착률 옆에 값으로만 둔다. ORACLE 대비 비율을 보이려면 무작위 보정((cap − b) ÷ (ORACLE − b), b = 점검 비율)을 쓴다
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/view_evidence.test.js, F9 S5_TABLE_COUNT).
import { esc, tableHtml } from './tablehtml.js';

export const PLACEHOLDER = '준비 중입니다.';

// ---- 고정 문장(F8 브리프 그대로) ----
export const S7_LIMIT = '지표 값은 AI 모형이 학습한 가중치로 계산한 설명 지표입니다. 2022년 기록과의 상관은 학습에 쓴 사건이라 표본 안 값입니다.';
export const S7_LQ = 'FLQ는 수업 지표 입지계수(LQ)의 변형입니다. 구역 반지하 주택의 AI 예측값 평균을 구 또는 서울 전체 평균으로 나눈 값으로, 기준은 1입니다.';
export const S7_ROLE = 'FLQ_서울60은 지형·건축물·과거 침수흔적 조건의 입지 민감도를 보이는 설명 지표이고, FLQ_구(실제 강우)는 2025년 표본 밖 검증에서 무작위보다 나은 순위 지표입니다.';
// 감사 M-10(12-06): MAUP 표는 2022년·100m 구역도 비교하므로 범위를 잔차 등급·LISA로 좁히고, ±2 밖 동 수(resid_class.csv 51개 중 24개)를 밝힌다
export const S8_LIMIT = '잔차 등급과 LISA는 2025년 예보 9개 구의 동 단위 결과입니다(MAUP 표는 2022년과 100m 구역도 함께 비교합니다). 잔차 원값은 공개하지 않고 등급만 표시합니다. 보정 예측 1건 이상인 동만 대상이라 표본이 작습니다. 잔차는 포아송 가정의 표준화 값인데 51개 동 중 24개가 ±2 밖이라, 동별 기록이 그 가정보다 크게 흩어집니다.';
export const S8_MAUP = '같은 AI 모형도 동 단위로는 상위 10%에 든 실제 기록이 적고, 100m 구역 단위에서 더 많이 찾습니다. 100m 구역 순위를 내는 근거입니다.';
// F8 리뷰 이월(F9): LISA 소제목 바로 아래 한 줄
export const S8_LISA = '전역 검정에서 잔차 군집이 뚜렷하지 않아 국지 등급은 참고로만 봅니다.';

// ---- 고정 문장(F9 브리프 그대로) ----
export const S5_LIMIT = '검증 값은 2020–2024년 기록으로 학습한 모형을 2022년(구 단위 교차검증)과 2025년 8월 13일 호우(시간 밖)에 적용한 결과입니다. 2025년 기록의 66%가 은평구에 몰려 있어 집계 방식에 따라 결론이 달라지므로 세 가지 집계를 함께 싣습니다.';
export const S5_DATA = '학습 자료: 침수흔적 안 반지하 주택 9,094곳(2020–2024 연도별 합, 97.6%가 2022년).';
export const S5_Y = '예측 대상(y)은 반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부입니다.';
export const S5_DESIGN = '검증 구조: 2020–2024년 기록으로 학습하고, 자치구 단위 5겹 교차검증(공간 블록)으로 AI 모형 설정 24개 중 하나를 골랐으며, 학습에 쓰지 않은 2025년 8월 13일 호우로 시험했습니다. 기준 모형은 가법 로지스틱(L1)과 단순 지수(L0 경사, I1 경사·흔적, H2024 과거 이력)입니다.';
export const S5_DEFAULT = '담당자 탭의 기본 순위(100m 구역, 구 전체 동일 강우)는 2025년 검증에서 경사 지수와 구별되지 않았습니다(판정 문장 참조).';
export const S5_L1 = '기준 모형 L1은 구별 평균 기준과 2022년 교차검증에서 AI 모형(G1)보다 많이 찾은 경우가 있습니다.';
export const S5_EVENT = '2022년을 빼고 학습하면 기준 모형(L1)의 2022년 AUC가 0.144로 떨어집니다. 작은 사건에서 배운 강우 효과가 뒤집히기 때문이며, 구 안 AUC는 0.61–0.66입니다. 같은 시험에서 AI 모형(G1)의 AUC(0.662)도 경사·흔적 지수(I1, 0.717)보다 낮습니다.';
export const S5_GRID = 'AI 모형 설정 24개가 모두 기준 모형보다 높아, 설정 선택의 낙관이 결론을 바꾸지 않습니다.';
export const S5_H2024 = 'H2024는 2022년 기록을 포함하므로 2022년 검증에서 제외합니다.';
export const S5_HIST = '같은 규모에서 동 단위 기록 가중 합계로는 과거 이력 순서(H2024)가 AI 순서와 비슷하거나 낫고, 100m 구역 단위(기록 가중 합계)의 상위 10·20%와 곡선 면적에서는 AI 순서가 더 많이 찾았습니다.';
export const S9_LIMIT = '강우 시나리오 분석은 2025년 결과를 본 뒤에 정리한 것이며, 은평구가 2025년 기록의 66%를 차지합니다. 시간당 80mm를 넘는 학습 기록은 2022년 한 사건뿐이라 그 이상의 강우 효과는 불확실합니다.';
export const S9_DONG = '동 단위에서는 실제 강우를 넣은 순위가 2022·2025년 모두 균일 강우보다 많이 찾았습니다.';
// 판정 F9-1: e7 uniform_invariance 실측(60↔100 최솟값 0.9976)에 맞춰 "거의 바뀌지 않습니다"로 쓴다. 감사 M-1(12-06): 0.997은 표의
// 두 비교(40↔80, 60↔100)에서만 성립하고 60mm 대비 110–120mm는 0.9946이라 "표의 두 비교에서"로 한정한다
export const S9_MEANING = '구 전체에 같은 비가 오면 구 안 순서가 거의 바뀌지 않습니다(표의 두 비교에서 순위상관 0.997 이상). 그래서 담당자 탭의 기본 순위는 구 전체 60mm 균일 강우로 고정해 강우와 무관하게 둡니다. 강우 분포는 담당자 탭의 강우 시나리오 메뉴에서 가정으로만 넣습니다.';
// ⑥ 담당자 탭으로 가는 고정 해시(state.toHash 정규형). data-goto를 달지 않는다(main.js가 지금 상태로 고쳐 쓰지 않게)
export const S9_LINKS = Object.freeze([
  { text: '2025.8.13 호우 재현 보기', hash: '#s3/gu=11380/rain=p2025/budget=10/view=risk_gu' },
  { text: '2022.8.8 호우 재현 보기', hash: '#s3/gu=11380/rain=p2022/budget=10/view=risk_gu' },
  { text: '가상 강우 집중 예시 보기', hash: '#s3/gu=11380/rain=storm:37.6176,126.9227,90,3/budget=10/view=risk_gu' },
].map(Object.freeze));

// ⑦ 한계 15개·시사점 3개. src/floodrisk/course/publish.py LIMITS·IMPLICATIONS와 글자 하나까지 같다
// (tests/course/test_publish.py test_limits_match_web가 문장마다 이 파일에서 찾는다. 그래서 문장 하나를 한 줄 글자로 둔다)
export const LIMITS = Object.freeze([
  '강우 값은 기록 창 안 최대 60분 강우(시간당 최대 강우)입니다.',
  '2022년 기록은 남부 6개 구가 가구 신청 기록, 나머지 구가 서울시 조사 기록이고, 2025년 기록은 재난지원금·풍수해보험금 접수 기록입니다.',
  '학습한 침수 기록의 97.6%가 2022년 한 사건에서 나왔습니다.',
  '시간당 80mm를 넘는 강우의 침수 기록은 2022년 한 사건, 9개 구에서만 나왔습니다.',
  '2010·2011년 침수흔적도는 신뢰성 논란이 있는 자료입니다.',
  '2025년 결과 일부를 설계 과정(강우 입력의 역할 포함)에서 참고했습니다.',
  '필지는 가구가 아닙니다. 반지하 주택 수는 반지하 가구 수가 아닙니다.',
  '순위는 기록과의 연관을 보인 것이며 인과를 뜻하지 않습니다.',
  '구 전체 동일 강우에서는 AI 순위가 단순 경사 지수와 구별되지 않거나 낮은 경우가 있습니다(집계 방식에 따라 다름). 100m 구역에서 실제 강우를 넣으면 구별 평균·은평구 제외 기준에서 앞서지만, 기록 가중 합계의 상위 20%와 곡선 면적에서는 단순 지수가 앞섭니다.',
  '2025년 검증의 실제 강우 창(8.13 00시–8.14 12시)은 학습 강우 창과 다릅니다.',
  'AI 모형 설정 선택과 기준 모형(L1) 비교에 같은 교차검증 값을 썼습니다.',
  '가상 강우 집중, 색 구간, 점검 단계 비율(5·10·20%) 등 일부 값은 근거 없는 임시값입니다(목록은 README).',
  '정적 조건 사이 상호작용이 AI 해석 귀속의 약 34%이고, 사용승인 연도의 효과는 한 방향이 아닙니다.',
  '건축물대장은 2026년 10월 기준이라 멸실·공가 건물이 섞여 있을 수 있습니다.',
  '기준 모형(가법 로지스틱, L1)이 구별 평균 기준과 2022년 교차검증에서 AI 모형(G1)보다 많이 찾은 경우가 있습니다.',
]);
export const IMPLICATIONS = Object.freeze([
  '구 단위 예보만으로는 구 안 순서가 정해지지 않습니다. 지형·건축물·과거 침수흔적 조건의 순위가 구 안 순서를 보완합니다.',
  '동 단위(기록 가중 합계)로는 AI 순서가 과거 이력 순서와 비슷하거나 낮고, 100m 구역 단위(기록 가중 합계)의 상위 10·20%와 곡선 면적에서 이력 순서보다 많이 찾았습니다. 그래서 100m 구역 순위를 냅니다.',
  '이 순위는 기존 관리 대상(재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택)을 대체하지 않고, 그 밖의 구역 순서를 정하는 참고자료입니다.',
]);

// 고정 문장(global-constraints CRS_TEXT, web/index.html 바닥글 #crs와 같다)
export const CRS_TEXT = '좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)';

const freezeTable = (t) => Object.freeze({ ...t, columns: Object.freeze(t.columns.map(Object.freeze)), rows: Object.freeze(t.rows.map(Object.freeze)) });

// ④ 공간분석 기법 표(열 기법·쓰임). 표 제목은 절 안 소제목("공간분석 기법")이 대신한다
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

// 지표 카드의 항목 순서와 화면 이름
const CARD_FIELDS = [['formula', '식'], ['unit', '단위'], ['time', '시점'], ['source', '출처'], ['interpretation', '해석']];
// ③ 판정 문장: 동 단위·입력 (a)(60mm 균일)·(b)(2025 실제 강우)의 무작위 대비
const S7_CLAIMS = ['dong_a_random', 'dong_b_random'];
// 그림 src는 web/ 기준 상대 경로 assets/fig/<이름>만 받는다(자료가 다른 주소·속성을 끼워 넣지 못하게)
const SAFE_SRC = /^assets\/fig\/[\w.-]+\.(?:png|jpg|svg)$/;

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
const CAPTURE_RANKERS = Object.freeze(['G1', 'L1', 'L0', 'I1', 'H2024']);
const CAPTURE_METRICS = Object.freeze([['cap05', '상위 5%'], ['cap10', '상위 10%'], ['cap20', '상위 20%'], ['aucc', '곡선 면적']]);
const INPUTS = Object.freeze(['a', 'b']); // e1 입력 꼬리표 '(a) …'·'(b) …'의 머리 글자
const inputOf = (s) => /^\(([ab])\)/.exec(String(s ?? ''))?.[1] ?? null;
const finiteOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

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

/** ⑥ e7 rain_ratio 표의 75·80·85mm 중앙값으로 만든 문장(소수 2자리). 세 행 중 하나라도 없으면 null. */
export function rainRatioText(t) {
  const rows = Array.isArray(t?.rows) ? t.rows : [];
  const v = [75, 80, 85].map((r) => finiteOrNull(rows.find((x) => x?.r === r)?.median));
  if (v.some((x) => x === null)) return null;
  return `구 전체 강우를 60mm에서 75·80·85mm로 올리면 100m 구역 지수의 중앙값은 60mm 값의 ${v.map((x) => x.toFixed(2)).join('·')}배입니다.`;
}

const tableById = (doc, id) => (Array.isArray(doc?.tables) ? doc.tables : []).find((t) => t?.id === id) ?? null;
const figureBy = (doc, name) => (Array.isArray(doc?.figures) ? doc.figures : [])
  .find((f) => typeof f?.src === 'string' && f.src.split('/').pop() === name) ?? null;

const placeholder = () => `<p class="placeholder">${PLACEHOLDER}</p>`;
const para = (cls, text) => `<p class="${cls}">${esc(text)}</p>`;
const h2 = (text) => `<h2>${esc(text)}</h2>`;

/** evidence 표 하나: 절별 묶음 figure(smoke가 data-ev로 센다) 안의 tableHtml. 주석은 screenText를 거친다. */
function evTable(section, t) {
  return `<figure class="ev-table" data-ev="${esc(section)}" data-table="${esc(t.id ?? '')}">`
    + `${tableHtml({ ...t, note: screenText(t.note) })}</figure>`;
}

/** 그림 하나(없거나 src가 assets/fig/ 상대 경로가 아니면 "준비 중입니다."). */
function figureHtml(f) {
  if (!f || typeof f.src !== 'string' || !SAFE_SRC.test(f.src)) return placeholder();
  return `<figure class="ev-fig"><img src="${esc(f.src)}" alt="${esc(f.alt)}" loading="lazy">`
    + `<figcaption class="note">${esc(screenText(f.caption))}</figcaption></figure>`;
}

function cardHtml(c) {
  const rows = CARD_FIELDS.map(([k, label]) => `<dt>${esc(label)}</dt><dd>${esc(c?.[k])}</dd>`).join('');
  return `<article class="ind-card" data-card="${esc(c?.id)}"><h3>${esc(c?.name)}</h3><dl class="ind-kv">${rows}</dl></article>`;
}

/** maup 표의 화면 형태: 집계 꼬리표에 계산에 든 구 수를 붙인다(scopeLabel). */
function maupScreen(t) {
  return { ...t, rows: (Array.isArray(t.rows) ? t.rows : []).map((r) => ({ ...r, scope: scopeLabel(r?.scope, r?.n_gu) })) };
}

/**
 * ③ 지표 HTML. 순서: 한계 → LQ 설명 → 지표 카드 7장 + 점검 단계 카드 → 지표 타당성 표(e5) → 동 단위 판정 문장 2개(e1)
 * → 입지 민감도 지도(e2 그림) → 지표의 역할 문장. 없는 파일 자리는 "준비 중입니다."
 * @param {{e1?: object, e2?: object, e5?: object}} docs
 * @param {{cards?: object[]}} [indicators] indicators.json(ctx.indicators)
 */
export function s7Html(docs = {}, indicators) {
  const { e1, e2, e5 } = docs ?? {};
  const cards = Array.isArray(indicators?.cards) ? indicators.cards : null;
  const validity = tableById(e5, 'indicator_validity');
  const claims = S7_CLAIMS.map((id) => claimText(e1, id)).filter((t) => t !== null);
  return [
    para('limits', S7_LIMIT),
    para('ev-lead', S7_LQ),
    h2('지표 카드'),
    cards ? '' : placeholder(),
    `<div class="ind-grid">${[...(cards ?? []), TIER_CARD].map(cardHtml).join('')}</div>`,
    h2('지표 타당성'),
    validity ? evTable('s7', validity) : placeholder(),
    h2('동 단위 순위의 2025년 표본 밖 검증'),
    claims.length ? `<ul class="ev-claims">${claims.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : placeholder(),
    h2('입지 민감도 지도'),
    figureHtml(figureBy(e2, 'e5_flq60.png')),
    para('ev-lead', S7_ROLE),
  ].join('');
}

/**
 * ④ 공간분석 HTML. 순서: 한계 → 좌표계 → 기법 표 → MAUP 표 + 그림 → MAUP 문장 → 잔차 그림 + 등급 표 + Moran's I 문장
 * → LISA 그림 + 군집 표. evidence 표는 기법 표를 포함해 4개다. e6이 없으면 그 자리마다 "준비 중입니다."
 * @param {{e6?: object}} docs
 */
export function s8Html(docs = {}) {
  const { e6 } = docs ?? {};
  const maup = tableById(e6, 'maup');
  const resid = tableById(e6, 'resid_class');
  const lisa = tableById(e6, 'lisa_resid');
  const moran = moranNote(e6?.note);
  return [
    para('limits', S8_LIMIT),
    para('note ev-crs', CRS_TEXT),
    h2('공간분석 기법'),
    evTable('s8', S8_TECH),
    h2('분석 단위에 따른 차이(MAUP)'),
    // maup 표는 열이 많아 그림과 나란히 두지 않고 표 → 그림 순서로 쌓는다
    maup ? evTable('s8', maupScreen(maup)) : placeholder(),
    figureHtml(figureBy(e6, 'e6_maup.png')),
    para('ev-lead', S8_MAUP),
    h2('2025년 잔차 등급'),
    `<div class="ev-pair">${figureHtml(figureBy(e6, 'e6_resid.png'))}<div>${resid ? evTable('s8', resid) : placeholder()}`
      + `${moran ? para('note ev-moran', moran) : ''}</div></div>`,
    h2('2025년 잔차 국지 지표(LISA)'),
    para('ev-lead', S8_LISA),
    `<div class="ev-pair">${figureHtml(figureBy(e6, 'e6_lisa.png'))}${lisa ? evTable('s8', lisa) : placeholder()}</div>`,
  ].join('');
}

// ---- ⑤ 예측·검증 ----

// ⑤가 그리는 표(이 순서로 그린다). S5_TABLE_COUNT = smoke의 data-ev="s5" 기대 수
const S5_TABLES = Object.freeze(['strata_auc_60', 'event_out', 'capture_2022_summary', 'by_gu', 'capture_cell', 'capture_dong',
  'parcel_2025', 'shap_abs_mean', 'perm_importance', 'e4_repeat']);
export const S5_TABLE_COUNT = S5_TABLES.length;

const PIVOT_NOTE = '(a)는 구 전체에 60mm 균일 강우, (b)는 2025년 8월 13일 실제 강우를 넣은 순위입니다. 상위 5·10·20%는 구 안 단위를 순위대로'
  + ' 반지하 주택 누적 비율만큼 점검할 때 찾는 2025년 기록 비율이고, 곡선 면적은 포착 곡선 아래 면적(무작위 순서 0.5)입니다.'
  + ' 순위 방식은 G1 AI 모형, L1 기준 모형(가법 로지스틱), L0 경사 지수, I1 경사·흔적 거리 지수, H2024 2020–2024년 기록 이력입니다.'
  + ' 합계는 구별 값을 기록 수로 가중한 값, 평균은 기록이 있는 구의 단순 평균입니다.';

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
  return `<div class="ev-curves">${legend}<div class="ev-curve-grid">${figs.join('')}</div>`
    + '<p class="note">예보 9개 구 합계(기록 가중)의 포착 곡선입니다. 가로축은 구 안 단위를 순위대로 점검한 반지하 주택 누적 비율, 세로축은 그때 찾은'
    + ' 2025년 기록 비율입니다. 선에 마우스를 올리면 5·10·20% 값이 보이고, 같은 값과 곡선 면적은 위 표에 있습니다.</p></div>';
}

/**
 * ⑤ 예측·검증 HTML. 순서: 한계 → 예측 대상 → 검증 구조 → 학습 자료
 * → E2(선택 판정 문장, 층 안 AUC 표, 사건 빼기 표(접음) + 문장, 설정 선택 문장, 2022 포착 표(접음) + H2024 문장)
 * → E1(판정 문장 12개, 구별 표(접음), 포착률 피벗 100m 칸(펼침)·동(접음), 기본 순위·L1 문장, 포착 곡선, 필지 지표 표(접음), 이력 문장)
 * → E3(그림, |SHAP| 표, 순열 중요도 표(접음), 상호작용 주석) → E4(반복 침수 표). 표는 S5_TABLE_COUNT개.
 * @param {{e1?: object, e2?: object, e3?: object, e4?: object}} docs
 */
export function s5Html(docs = {}) {
  const { e1, e2, e3, e4 } = docs ?? {};
  const t = (doc, id) => tableById(doc, id);
  const selection = claimText(e2, 'selection');
  const claims = (Array.isArray(e1?.claims) ? e1.claims : []).map((c) => c?.text).filter((x) => typeof x === 'string');
  const summary = t(e1, 'summary');
  const pivot = (unit, id, title) => ({ id, title, ...pivotCapture(summary.rows, unit), note: PIVOT_NOTE });
  return [
    para('limits', S5_LIMIT),
    para('ev-lead', S5_Y),
    para('ev-lead', S5_DESIGN),
    para('ev-lead', S5_DATA),
    h2('2020–2024년 교차검증과 모형 선택'),
    selection ? para('ev-lead', selection) : placeholder(),
    t(e2, 'strata_auc_60') ? evTable('s5', t(e2, 'strata_auc_60')) : placeholder(),
    folded('s5', t(e2, 'event_out')),
    para('ev-lead', S5_EVENT),
    para('ev-lead', S5_GRID),
    folded('s5', t(e2, 'capture_2022_summary')),
    para('ev-lead', S5_H2024),
    h2('2025년 8월 13일 호우 검증(시간 밖)'),
    claims.length ? `<ul class="ev-claims">${claims.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : placeholder(),
    folded('s5', t(e1, 'by_gu')),
    summary ? evTable('s5', pivot('100m 칸', 'capture_cell', '100m 구역 단위 기록 포착(2025.8.13 호우, 집계 3종 × 순위 5개)')) : placeholder(),
    summary ? folded('s5', pivot('동', 'capture_dong', '동 단위 기록 포착(2025.8.13 호우, 집계 3종 × 순위 5개)')) : placeholder(),
    para('ev-lead', S5_DEFAULT),
    para('ev-lead', S5_L1),
    curvesHtml(e1),
    folded('s5', t(e1, 'parcel_2025')),
    para('ev-lead', S5_HIST),
    h2('AI 모형 해석'),
    figureHtml(figureBy(e3, 'e3_shap_main.png')),
    t(e3, 'shap_abs_mean') ? evTable('s5', t(e3, 'shap_abs_mean')) : placeholder(),
    folded('s5', t(e3, 'perm_importance')),
    typeof e3?.note === 'string' && e3.note ? para('note ev-e3note', e3.note) : '',
    h2('반복 침수(참고)'),
    t(e4, 'e4_repeat') ? evTable('s5', t(e4, 'e4_repeat')) : placeholder(),
  ].join('');
}

// ---- ⑥ 강우 시나리오 분석 ----

// ⑥ 집계 3종 표의 열(pivotCapture 열 중 범위·순위와 (a)·(b)의 상위 10%·곡선 면적)
const AGG_COLUMNS = Object.freeze([['scope', '범위'], ['ranker', '순위 방식'], ['a_cap10', '(a) 10%'], ['a_aucc', '(a) 곡선 면적'],
  ['b_cap10', '(b) 10%'], ['b_aucc', '(b) 곡선 면적']].map(([key, label]) => Object.freeze({ key, label })));

/**
 * ⑥ 집계 3종 표(판정 F9-3): 100m 칸, 행 = 범위 3종(기록 가중 합계·구별 평균·은평구 제외 합계) × 순위 5개(G1·L1·L0·I1·H2024,
 * 15행, pivotCapture와 같은 순서), 열 = 범위, 순위 방식, (a)·(b)의 상위 10%와 곡선 면적. 행은 pivotCapture가 만든다.
 * G1만 싣지 않는 것은 같은 점검량에서 기준 모형·단순 지수가 앞서는 경우를 가리지 않기 위해서다.
 */
export function s9AggTable(summary) {
  return {
    id: 'agg3',
    title: '100m 구역 상위 10% 포착률과 곡선 면적: 집계 방식 3종 × 순위 5개',
    columns: AGG_COLUMNS,
    rows: pivotCapture(summary?.rows, '100m 칸').rows,
    note: '(a)는 구 전체에 60mm 균일 강우, (b)는 2025년 8월 13일 실제 강우를 넣은 순위입니다. 상위 10% 포착률은 구 안 100m 구역을'
      + ' 순위대로 반지하 주택 10%만큼 점검할 때 찾는 2025년 기록 비율이고, 곡선 면적은 포착 곡선 아래 면적(무작위 순서 0.5)입니다.'
      + ' 순위 방식은 G1 AI 모형, L1 기준 모형(가법 로지스틱), L0 경사 지수, I1 경사·흔적 거리 지수, H2024 2020–2024년 기록 이력입니다.'
      + ' 합계는 구별 값을 기록 수로 가중한 값, 평균은 기록이 있는 구의 단순 평균입니다.',
  };
}

/**
 * ⑥ 강우 시나리오 분석 HTML. 순서: 한계 → 강우 비율 표(e7) → 75·80·85mm 중앙값 문장(표 값) → 순서 안정성 표(e7)
 * → 집계 3종 표(e1 summary) → 동 단위 문장 → 의미 문장 → 담당자 탭 링크 3개. 표는 3개.
 * @param {{e7?: object, e1?: object}} docs
 */
export function s9Html(docs = {}) {
  const { e7, e1 } = docs ?? {};
  const ratio = tableById(e7, 'rain_ratio');
  const inv = tableById(e7, 'uniform_invariance');
  const summary = tableById(e1, 'summary');
  const sentence = rainRatioText(ratio);
  return [
    para('limits', S9_LIMIT),
    h2('강우에 따른 100m 구역 지수 변화'),
    ratio ? evTable('s9', ratio) : placeholder(),
    sentence ? para('ev-lead', sentence) : '',
    h2('구 전체 동일 강우에서 구 안 순서'),
    inv ? evTable('s9', inv) : placeholder(),
    h2('집계 방식에 따른 차이'),
    summary ? evTable('s9', s9AggTable(summary)) : placeholder(),
    para('ev-lead', S9_DONG),
    para('ev-lead', S9_MEANING),
    h2('담당자 탭에서 보기'),
    para('note', '아래 링크는 담당자 탭의 점검 순위를 은평구와 해당 강우로 엽니다.'),
    `<ul class="ev-links">${S9_LINKS.map((l) => `<li><a href="${esc(l.hash)}">${esc(l.text)}</a></li>`).join('')}</ul>`,
  ].join('');
}

// ---- ⑦ 한계·시사점 ----

/** ⑦ 한계·시사점 HTML: 한계 15개(<ol>, 항목마다 data-limit) → 시사점 3개(<ol>, 항목마다 data-implication). */
export function s6Html() {
  return [
    h2('한계'),
    `<ol class="ev-list">${LIMITS.map((x, i) => `<li data-limit="${i + 1}">${esc(x)}</li>`).join('')}</ol>`,
    h2('시사점'),
    `<ol class="ev-list">${IMPLICATIONS.map((x, i) => `<li data-implication="${i + 1}">${esc(x)}</li>`).join('')}</ol>`,
  ].join('');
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
