// 용어 풀이 창(설명 Task 6b, 계획 docs/superpowers/plans/2026-12-12-explain-rank.md). 서비스 소개·검증 탭 분석 절(#s7·#s8·#s5·#s9·#s6),
// 수업 대응 탭(#s11), 흐름도 두 곳(담당자 탭 접힌 상자 #s3-how, ③-7)의 전문 용어를 점선 밑줄 단추로 바꾸고, 누르면 <dialog id="term-dialog">에
// 풀이 다섯 칸(정의 · 서비스 내 활용 범위 · 입력 변수 · 산출 방식 · 도입 근거, 사용자 결정 12-13)과 "자세히 보기" 링크를 넣어 연다.
// 구역 카드는 색 근거 머리 "계산 방법" 단추(view_panel.js) 하나만 이 창의 구역 조건 몫(zone-share)을 연다(자동 감싸기 없음).
// - 창 틀(풀이 창 개편 Task 1, 발표형): 정의 = 둥근 상자(머리 "정의" + 줄 목록), 나머지 네 칸 = 격식 머리(h3, 왼쪽 막대) + "–" 줄 목록,
//   산출 방식 칸 끝 = 수식 상자(MathML Core, 식은 formulas.js·도구는 mathml.js) + 범례 한 줄(기호 = 조판한 <math>, 글 = 쉬운 구절).
//   그림(fig = figures.js 그림 id, 풀이 창 개편 Task 2: 교차검증 → fig-cv, 포착률 → fig-capture, 공간 자기상관 → fig-lisa, 나머지 null)은
//   도입 근거 칸 뒤, 자세히 보기 앞에 <figure class="term-fig"> + 설명 줄
// - 내용: 기존 근거 문장(view_evidence.js S5·S7·S8 상자, labels.js 풀이, README 지표 정의·모델 성능, evidence 주석, flow.js·why.js,
//   모형 정의 src/floodrisk/course/models.py·why.py)만 다시 썼다. 문장별 출처는 Task 6b 작업 보고에 표로 남겼다. 풀이 창 개편 대체표 B로
//   창 안 줄만 격식 문구로 바꿨다(재는 → 측정, 뺀 → 제외·검증, 섞음 → 무작위 치환, 찾은 → 포착한, 쓴·사용 → 활용 등). 용어 이름은 그대로
// - 문구 규칙(계획 Global Constraints, tests/web/glossary.test.js): 명사형 개조식(isFormalLine), 팀 내부 코드 없음(labels.INTERNAL_RE),
//   "때문"·인과 단정 없음, 수치 결과 없음(허용 숫자 = 연도 2010·2011·2020–2025, 변수 수 7·6, 5·10·20%, 방법 수 5(5개 묶음·5회), 60mm, 100m, 500m,
//   맞힐 확률 범위 줄 "무작위 순서 = 0.5 · 완전한 순서 = 1.0"), 표준 약어(AUC·SHAP·LISA·Moran's I·MAUP)는 쉬운 이름 뒤 괄호 안에서만.
//   "SHAP"은 이 창 안과 용어 단추(괄호 병기)에만 보인다. 수식 범례 줄도 같은 규칙을 받는다
// - 맞힐 확률(AUC)의 활용 범위는 두 줄로 나눈다(Fable N2): 2020–2024년 교차검증 = 구·호우 칸 안 값 평균으로 모형 선택(⑤-2),
//   2025년 호우(학습 밖) = 서울 전체 필지 지표 표(⑤-6)
// - 단추 감싸기(attachTerms): 글자 노드만 나눠 <button class="term" data-term="id">로 감싼다. 링크·단추(주제 풀이 단추 포함)·dialog·script·style·제목(h1–h3)·
//   요약 줄(summary: 누르면 접힘이 열고 닫힌다)·svg·입력 칸 안은 건너뛴다. 상자(article·section, 없으면 root)마다 항목별 첫 등장만 감싸고,
//   접힌 내용(root 아래 <details>)보다 펼친 내용을 먼저 본다(접힌 표에만 있는 용어는 접힌 곳에 단다). 이미 있는 용어 단추를 세어 두 번 불러도 같다
// - 창(openTerm): 내용을 넣고 showModal. Esc(브라우저 기본)·닫기 단추·바깥 누르기로 닫히면 누른 단추로 초점을 돌린다.
//   "자세히 보기" 링크는 창을 닫고 그 절로 간다(main.js가 상자 번호 링크를 절을 그린 뒤 보인다). 지금 해시와 같은 링크면 이동이 없으므로 여기서 상자를 보인다
// - 구역 카드 Esc(view_panel.js)는 열린 dialog가 있으면 아무것도 하지 않는다(창이 먼저 닫힌다). Esc 차례 = 이 창 → 카드와 로드뷰 미니 창 함께(로드뷰 Task 5b)
// - 주제 풀이(풀이 창 개편 Task 3, topics.js): 같은 창에 주제 id(topic-…)로도 연다. 꼴 = 머리 → 정의 상자 → 수행 내용 → 핵심 수식(수식 상자 +
//   범례 줄 반복) → 사용 근거·선정 근거 → 그림 → 자세히 보기, 내용 몸체에 넓은 창 표지 term-topic(main.css 760px). 여는 단추(.topic-btn)는
//   문서 누르기 위임이 받는다. GLOSSARY·TERM_IDS는 용어 10개 그대로(자동 감싸기는 용어만, 단추 안 글자는 감싸지 않는다)
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/glossary.test.js, view_panel.js).
import { esc } from './tablehtml.js';
import { plainClick } from './state.js';
import { FORMULAS as F } from './formulas.js';
import { FIGURES, figureHtml } from './figures.js';
import { TOPICS, TOPIC_HEADS } from './topics.js';

const DIALOG_ID = 'term-dialog';
const TITLE_ID = 'term-dialog-title';

/** 칸 다섯 [키, 머리]. 머리 = 격식 칸 이름(사용자 결정 12-13). 정의(what)는 머리 p가 달린 상자, 나머지 넷은 h3 칸이다. */
export const TERM_PARTS = Object.freeze([
  ['what', '정의'], ['how', '서비스 내 활용 범위'], ['vars', '입력 변수'], ['calc', '산출 방식'], ['why', '도입 근거'],
].map(Object.freeze));

/** 창의 고정 글자. */
export const TERM_TEXT = Object.freeze({ see: '자세히 보기', close: '닫기' });

// 영문 약어는 앞뒤가 영문·숫자(·붙임표·밑줄)가 아닐 때만 용어다(Fable N3: "AUCC"·"PR-AUC" 안은 아님)
const word = (s) => new RegExp(`(?<![A-Za-z0-9_-])(?:${s})(?![A-Za-z0-9_])`);
const see = (label, section) => Object.freeze({ label, href: `#${section}` });
// math = 산출 방식 칸 끝 수식 목록({ml, legend: [[기호 또는 null, 글], …]}, formulas.js FORMULAS), fig = 그림 id(figures.js FIGURES) 또는 null
const entry = ({ title, match, what, how, vars, calc, why, math = [], fig = null, see: links }) => {
  if (fig !== null && !Object.hasOwn(FIGURES, fig)) throw new RangeError(`glossary: unknown figure ${fig}`);
  return Object.freeze({
    title, match, what: Object.freeze(what), how: Object.freeze(how), vars: Object.freeze(vars), calc: Object.freeze(calc),
    why: Object.freeze(why), math: Object.freeze([...math]), fig, see: Object.freeze(links),
  });
};

const STATIC6 = '상대 고도 · 경사 · 사용승인 연도 · 지상 층수 · 세대 수 · 2010·2011년 침수흔적 거리';
const INPUTS7 = `시간당 최대 강우 · ${STATIC6}`;
const CAVEAT = '기록과의 연관, 원인 아님';

/** 용어 10개(id → 항목). 칸마다 1–3줄. match = 자동으로 감쌀 글자(없으면 null: 구역 카드 단추 전용). math = 산출 방식 칸 끝 수식(formulas.js). */
export const GLOSSARY = Object.freeze({
  auc: entry({
    title: '맞힐 확률(AUC)',
    match: word('AUC'),
    what: [
      '순위가 기록 있는 곳을 기록 없는 곳보다 앞에 두는 정도의 측정 지표',
      '무작위 순서 = 0.5 · 완전한 순서 = 1.0',
    ],
    how: [
      '2020–2024년 교차검증 · 구·호우 칸 안 값의 평균으로 모형 선택(⑤-2)',
      '2025년 호우(학습에 활용하지 않은 해) · 서울 전체 반지하 필지 기준 값을 필지 지표 표에 보고(⑤-6)',
    ],
    vars: [
      '기록 = 반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부',
      '예측 점수 = 순위 방식마다 필지에 매긴 값(AI 모형, 기준 통계 모형, 단순 지수)',
    ],
    calc: [
      '기록 있는 반지하 주택과 없는 주택을 하나씩 뽑았을 때 기록 있는 쪽 예측 점수가 더 높을 확률',
      '구·호우 칸 안 값 = 같은 구·같은 호우 안에서만 짝을 지어 계산한 뒤 칸들의 평균',
    ],
    why: [
      '점검 순서(순위)의 질을 한 숫자로 비교 · 문턱값 없이 순서만 평가',
      '서비스 순위 = 구 안 순서 → 모형 선택에는 같은 구·같은 호우 안 값 활용',
    ],
    math: [F.aucPair, F.aucMean],
    see: [see('⑤-2 2020–2024년 교차검증과 모형 선택', 's5'), see('⑤-6 과거 이력 순서와 비교', 's5')],
  }),
  shap: entry({
    title: '점수 기여도(SHAP)',
    match: word('SHAP'),
    what: [
      'AI 모형의 필지 예측 점수를 조건별 몫으로 나눈 값',
      '조건 하나가 그 필지의 예측 점수를 올리거나 내린 크기',
    ],
    how: [
      'AI 모형 해석: 조건 값 구간별 평균 그림과 조건 묶음별 절댓값 평균 표(⑤-7)',
      '담당자 탭 구역 카드 색 근거: 필지 값을 구역 단위 조건 6개 몫으로 다시 나눈 바탕(계산 방법 단추)',
    ],
    vars: [
      `입력 7개: ${INPUTS7}`,
      '구역 카드 색 근거는 강우를 구 전체 60mm 같은 비로 고정한 값',
    ],
    calc: [
      '기준값에 조건별 몫을 모두 더하면 그 필지의 예측 점수(로그 오즈, 확률 변환 전 값)',
      '강우 몫 = 다른 조건과 섞이지 않은 몫 · 고정 조건 6개 몫 = 서로 영향이 섞인 몫 포함',
      '묶음별 평균 = 표본 행(필지 × 사건)마다 묶음 안 몫을 더한 뒤 절댓값을 평균',
    ],
    why: [
      'AI 모형이 어떤 조건으로 예측을 올리고 내렸는지 확인',
      CAVEAT,
    ],
    math: [F.shap],
    see: [see('⑤-7 AI 모형 해석', 's5'), see('③-7 점검 순위 산정 방법', 's7')],
  }),
  'zone-share': entry({
    title: '구역 조건 몫',
    match: null,
    what: [
      '구역 값(구역 반지하 주택 예측값 평균 ÷ 서울 전체 평균(60mm))을 조건 6개 몫으로 나눈 값',
      '몫(×배)을 모두 곱하면 조건 몫이 모두 구 평균인 경우 대비 이 구역 값의 배수',
    ],
    how: [
      '담당자 탭 구역 카드 색 근거: 조건 6개 몫 막대·방사형과 곱 줄',
      '강우 시나리오 적용 시 강우 몫(구 전체 강우 변화 대비)도 함께 곱함',
    ],
    vars: [
      `고정 조건 6개: ${STATIC6}`,
      '강우 몫 = 강우 시나리오로 바뀐 구역 값의 배율(시나리오 값 ÷ 60mm 같은 비 값)을 구 전체의 같은 배율(반지하 주택 수 가중)로 나눈 값',
    ],
    calc: [
      '필지마다 조건별 점수 기여도(SHAP)를 구 평균과의 차이로 바꿈(강우는 구 전체 60mm 같은 비)',
      '조건 6개를 넣고 빼는 모든 조합에서 구역 값이 바뀌는 정도를 섀플리 규칙으로 나눠 조건별 몫 계산',
      '조건끼리 섞인 영향도 같은 규칙으로 나눠 담음 · 화면 값은 몫 합을 지키는 반올림',
    ],
    why: [
      '어느 조건 몫이 구역 값을 크게 올리거나 내렸는지 비교·식별',
      '같은 구 안에서 몫(강우 몫 포함)을 모두 곱한 값의 크기 순서 = 화면 순위(반올림 차이 범위 안)',
      `${CAVEAT} · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함`,
    ],
    math: [F.zoneLog, F.zoneProduct, F.zoneShapley],
    see: [see('③-7 점검 순위 산정 방법', 's7'), see('⑤-7 AI 모형 해석', 's5')],
  }),
  lgbm: entry({
    title: 'AI 모형(LightGBM)',
    match: word('LightGBM'),
    what: [
      '결정 나무(조건에 따라 갈라지는 규칙) 여러 개를 차례로 더해 예측하는 기계학습 모형',
      '이 서비스의 AI 모형 = 서비스 순위를 만드는 모형',
    ],
    how: [
      '반지하 주택이 있는 필지마다 예측값 계산 → 100m 구역 값과 구 안 순위의 바탕(③-7)',
      '2020–2024년 서울시 침수흔적도 기록으로 학습',
    ],
    vars: [
      `입력 7개: 시간당 최대 강우 + 고정 조건 6개(${STATIC6})`,
      '학습 대상 = 반지하 주택(필지)이 그해 침수흔적도 도형 안에 들었는지 여부',
    ],
    calc: [
      '모형 구조 = 강우 부분 + 고정 조건 6개 부분(고정 조건끼리는 영향이 섞일 수 있음)',
      '강우가 늘면 예측값이 줄지 않게 제약',
      '설정은 2020–2024년 교차검증으로 선택(⑤-2)',
    ],
    why: [
      '2020–2024년 교차검증에서 기준 통계 모형보다 같은 구·같은 호우 안 맞힐 확률 평균이 높아 선택(⑤-2)',
      `사람이 정한 가중치 합 아님 · ${CAVEAT}`,
    ],
    math: [F.lgbmParts, F.lgbmTrees],
    see: [see('③-7 점검 순위 산정 방법', 's7'), see('⑤-2 2020–2024년 교차검증과 모형 선택', 's5')],
  }),
  logit: entry({
    title: '기준 통계 모형(로지스틱)',
    match: /로지스틱/,
    what: [
      '조건별 효과를 더하는 로지스틱 회귀(가법 로지스틱)',
      'AI 모형과 비교하는 기준',
    ],
    how: [
      '2020–2024년 교차검증에서 AI 모형과 같은 자료로 비교(⑤-2)',
      '2025년 호우 검증의 포착률·맞힐 확률 비교에 함께 표시(⑤-4 · ⑤-6)',
    ],
    vars: [
      'AI 모형과 같은 입력 7개(시간당 최대 강우와 고정 조건 6개)',
    ],
    calc: [
      '강우 = 매끄러운 곡선 효과, 고정 조건 6개 = 조건마다 직선 효과',
      '효과를 모두 더한 값을 확률 꼴 값으로 바꿈',
    ],
    why: [
      '복잡한 AI 모형이 단순한 통계 모형보다 나은지 확인하는 비교 기준',
      '구별 평균 기준과 2022년 교차검증에서 AI 모형보다 많이 포착한 경우 있음(⑦-1 한계)',
    ],
    math: [F.logit],
    see: [see('⑤-2 2020–2024년 교차검증과 모형 선택', 's5'), see('⑦-1 한계', 's6')],
  }),
  cv: entry({
    title: '교차검증',
    match: /교차검증/,
    what: [
      '자료를 여러 묶음으로 나눠 한 묶음을 제외하고 학습한 모형으로 그 검증 묶음을 예측하는 검증',
    ],
    how: [
      '2020–2024년 기록을 자치구 단위 5개 묶음(공간 블록)으로 나눔(⑤-1 · ⑤-2)',
      'AI 모형 설정 선택, 기준 통계 모형 비교, 2010·2011년 침수흔적 거리 추가 판단에 사용(⑤-2 · ③-6)',
    ],
    vars: [
      '입력 7개(시간당 최대 강우와 고정 조건 6개) · 모형 선택 평가에서는 검증 묶음을 예측할 때 강우를 60mm로 고정',
      '평가 = 구·호우 칸 안 맞힐 확률(AUC) 평균',
    ],
    calc: [
      '묶음마다 나머지 묶음으로 학습 → 검증 묶음(자치구)의 필지 예측',
      '검증 구 예측을 모아 구·호우 칸마다 맞힐 확률 계산 → 평균',
    ],
    why: [
      '같은 구를 학습과 평가에 함께 활용하지 않아 공간 누수(가까운 곳끼리 닮은 정보가 평가에 새어 듦)를 줄임',
      '한계: AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 활용(⑦-1 한계)',
    ],
    math: [F.cv],
    fig: 'fig-cv',
    see: [see('⑤-1 검증 설계', 's5'), see('⑤-2 2020–2024년 교차검증과 모형 선택', 's5'), see('③-6 변수 선정 근거', 's7')],
  }),
  capture: entry({
    title: '포착률',
    match: /포착률/,
    what: [
      '구 안에서 순위대로 반지하 주택 일부(상위 5·10·20%)를 점검할 때의 기록 포착 비율',
    ],
    how: [
      '2025년 호우 검증: 100m 구역·동 단위 순위의 포착률을 합계·평균·은평구 제외 세 가지 집계로 비교(⑤-4)',
      '포착 곡선(⑤-5)과 분석 단위 비교(④-2)에도 활용',
    ],
    vars: [
      '구 안 순위(100m 구역 또는 동), 단위마다 반지하 주택 수, 그해 침수 기록(2025년, ④-2는 2022년 포함)',
    ],
    calc: [
      '순위대로 반지하 주택 누적 비율이 5·10·20%에 이를 때까지 점검했다고 보고 그 안에서 포착한 기록 ÷ 구 안 평가 대상 단위의 전체 기록',
      '포착 곡선 면적 = 점검 비율을 늘려 가며 그린 포착 곡선 아래 면적(무작위 순서면 절반)',
      '합계 = 구별 값을 기록 수로 가중한 값, 평균 = 기록이 있는 구의 단순 평균',
    ],
    why: [
      '담당자 탭 점검 범위(상위 5·10·20%)와 같은 점검 규모에서의 기록 포착 정도 직접 비교',
      '상위 5·10·20% 포착률 = 맞힐 확률과 달리 점검 순서의 앞부분만 평가(포착 곡선 면적은 순서 전체)',
    ],
    math: [F.capture],
    fig: 'fig-capture',
    see: [see('⑤-4 2025년 기록 포착률', 's5'), see('⑤-5 포착 곡선', 's5'), see('④-2 분석 단위에 따른 차이(MAUP)', 's8')],
  }),
  perm: entry({
    title: '순열 중요도',
    match: /순열 중요도/,
    what: [
      '조건 묶음 값을 무작위 치환했을 때 모형 성능이 줄어드는 정도',
    ],
    how: [
      'AI 모형 해석의 성능 감소 표(⑤-7 펼쳐 보기)',
    ],
    vars: [
      '조건 묶음 5개: 강우 · 상대 고도 · 경사 · 2010·2011년 침수흔적 거리 · 규모·연식(사용승인 연도 · 지상 층수 · 세대 수)',
      '성능 = 교차검증 검증 구 예측(실제 강우)의 구·호우 칸 안 맞힐 확률(AUC) 평균',
    ],
    calc: [
      '구·호우 칸 안에서 묶음 특성을 한꺼번에 무작위 치환 → 맞힐 확률 평균의 감소량',
      '5회 반복의 평균',
    ],
    why: [
      '점수 기여도(SHAP)와 다른 방식(성능 기준)으로 조건 묶음의 중요도 교차 확인',
      CAVEAT,
    ],
    math: [F.perm],
    see: [see('⑤-7 AI 모형 해석', 's5')],
  }),
  moran: entry({
    title: "공간 자기상관(Moran's I)과 국지 공간 군집(LISA)",
    match: word("Moran's I|LISA"),
    what: [
      '비슷한 값이 지도에서 가까이 모여 있는지의 측정 방법',
      "전역 공간 자기상관(Moran's I) = 지역 전체의 모임 정도 · 국지 공간 군집(LISA) = 동마다 주변 동과 비슷한 값의 군집인지, 주변과 반대인지 판정",
    ],
    how: [
      '2025년 침수예보 대상 구의 동별 잔차(기록과 보정 예측의 차이)에 적용(④-3 · ④-4)',
      '전역 검정에서 잔차 군집 뚜렷하지 않음 → 국지 등급은 참고용',
    ],
    vars: [
      '동별 잔차 = 기록과 보정 예측(2025년 실제 강우를 넣은 AI 모형 예측을 구마다 기록 합에 맞춘 값)의 차이를 표준화한 값',
      '이웃 = 경계나 꼭짓점을 맞댄 동(행 표준화)',
    ],
    calc: [
      '각 동 잔차와 이웃 동 잔차가 평균보다 함께 높거나 함께 낮은 정도를 모아 계산',
      '무작위 치환한 지도와 비교해 우연 여부 판정(순열 검정)',
      '국지 등급 = 높음-높음 · 낮음-낮음(비슷한 동끼리 군집), 높음-낮음 · 낮음-높음(주변과 반대)',
    ],
    why: [
      '예측이 특정 지역에서 몰려서 빗나가는지 확인 · 모형이 놓친 공간 요인 점검',
    ],
    math: [F.moranResidual, F.moranGlobal, F.moranLocal],
    fig: 'fig-lisa',
    see: [see('④-3 2025년 잔차 등급', 's8'), see('④-4 2025년 잔차 국지 공간 군집(LISA)', 's8')],
  }),
  maup: entry({
    title: '공간 단위 문제(MAUP)',
    match: word('MAUP'),
    what: [
      '같은 자료도 묶는 공간 단위(동, 100m 구역 등)에 따라 결과가 달라지는 문제',
    ],
    how: [
      '같은 AI 모형의 상위 10% 포착률을 동과 100m 구역으로 비교(④-2)',
      '어느 단위가 낫다고 단정하지 않음',
    ],
    vars: [
      '단위별 구 안 순위, 반지하 주택 수, 2025년·2022년 기록',
      '실제 기록 기준 상한 = 실제 기록으로 매긴 완벽한 순위의 값',
    ],
    calc: [
      '같은 사건·입력·순위 안에서 동과 100m 구역의 상위 10% 포착률 비교',
      '단위가 작을수록 상한도 높아 무작위 보정 상한 대비 비율도 함께 확인',
    ],
    why: [
      '서비스 단위(100m 구역)가 결과를 좋게 보이게 만든 것인지 점검',
    ],
    see: [see('④-2 분석 단위에 따른 차이(MAUP)', 's8')],
  }),
});

/** 항목 id(GLOSSARY 순서). */
export const TERM_IDS = Object.freeze(Object.keys(GLOSSARY));

// 자동으로 감싸는 항목(match가 있는 것)의 전역 정규식
const MATCHERS = TERM_IDS.filter((id) => GLOSSARY[id].match instanceof RegExp)
  .map((id) => [id, new RegExp(GLOSSARY[id].match.source, 'g')]);

/**
 * 글자 안 용어 구간(앞에서부터, 겹치지 않음). 같은 자리에서 시작하면 긴 것, 그다음 GLOSSARY 순서.
 * @param {string} text
 * @returns {{start: number, end: number, id: string}[]}
 */
export function termSpans(text) {
  if (typeof text !== 'string' || text === '') return [];
  const all = [];
  for (const [id, re] of MATCHERS) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) if (m[0].length) all.push({ start: m.index, end: m.index + m[0].length, id });
  }
  all.sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  for (const s of all) if (!out.length || s.start >= out.at(-1).end) out.push(s);
  return out;
}

// ---- 창 HTML ----

const defaultHref = (section) => `#${section}`;
let hrefOf = defaultHref; // 자세히 보기 링크 주소(main.js가 지금 고른 구·강우 시나리오를 이어 가는 해시 함수를 준다)

/**
 * "자세히 보기" 링크 주소 함수를 정한다(main.js: 지금 상태의 해시). null이면 기본(#절).
 * @param {((section: string) => string) | null} fn
 */
export function setTermLinks(fn) {
  hrefOf = typeof fn === 'function' ? fn : defaultHref;
}

const BOX_NO = /^([①-⑧]-\d+)/;
function linkHtml({ label, href }, toHref) {
  const section = href.slice(1);
  const no = BOX_NO.exec(label)?.[1];
  return `<a href="${esc(toHref(section))}" data-goto="${esc(section)}"${no ? ` data-goto-slide="${esc(no)}"` : ''}>${esc(label)}</a>`;
}

// 줄 목록(CSS가 글머리 "–"를 단다)
const linesHtml = (items) => `<ul class="term-lines">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
// 수식 상자(식 그대로) + 범례 한 줄(기호 <math> = 글, 기호 없는 항목은 글만, " · "로 이음)
const legendItem = ([sym, text]) => (sym === null ? esc(text) : `${sym} = ${esc(text)}`);
const mathHtml = (math) => math.map(({ ml, legend }) => `<div class="term-math">${ml}</div>`
  + `<p class="term-math-legend">${legend.map(legendItem).join(' · ')}</p>`).join('');

// 창에 여는 id = 용어(GLOSSARY) 또는 주제 풀이(TOPICS). 둘 다 아니면 false
const isOpenable = (id) => typeof id === 'string' && (Object.hasOwn(GLOSSARY, id) || Object.hasOwn(TOPICS, id));
// 공용 조각: 머리(제목 h2 + 닫기 단추), 정의 상자(머리 p "정의" + 줄 목록), 칸(격식 머리 h3 + 안 내용), 자세히 보기(링크 목록)
const headHtml = (title) => `<div class="term-head"><h2 id="${TITLE_ID}" class="term-title">${esc(title)}</h2>`
  + `<button type="button" class="term-close" data-term-close>${esc(TERM_TEXT.close)}</button></div>`;
const defHtml = (what) => `<div class="term-def" data-term-part="what"><p class="term-def-head">${esc(TERM_PARTS[0][1])}</p>${linesHtml(what)}</div>`;
const partHtml = (k, head, inner) => `<section class="term-part" data-term-part="${k}"><h3>${esc(head)}</h3>${inner}</section>`;
const seeHtml = (links, toHref) => `<section class="term-part term-see" data-term-part="see"><h3>${esc(TERM_TEXT.see)}</h3>`
  + `<ul>${links.map((s) => `<li>${linkHtml(s, toHref)}</li>`).join('')}</ul></section>`;

// 주제 풀이 창 몸체: 정의 상자 → 수행 내용 → 핵심 수식(수식 상자 + 범례 줄 반복) → 근거(basisHead) → 그림 → 자세히 보기. 넓은 창 표지 term-topic
function topicHtml(t, toHref) {
  return headHtml(t.title)
    + `<div class="term-body term-topic">${defHtml(t.what)}${partHtml('done', TOPIC_HEADS.done, linesHtml(t.done))}`
    + `${partHtml('math', TOPIC_HEADS.math, mathHtml(t.math))}${partHtml('basis', t.basisHead, linesHtml(t.basis))}`
    + `${figureHtml(t.fig)}${seeHtml(t.see, toHref)}</div>`;
}

/**
 * 풀이 창 내용 HTML. 용어: 머리(제목 h2 + 닫기 단추) → 정의 상자(머리 p "정의" + 줄 목록) → 네 칸(격식 머리 h3 + 줄 목록, 산출 방식 칸 끝에
 * 수식마다 수식 상자 + 범례 줄) → [그림(figures.figureHtml: 도입 근거 칸 바로 뒤)] → 자세히 보기(링크 목록, 글머리 없음, 링크 하나가 한 줄).
 * 주제 풀이(topics.js): 머리 → 정의 상자 → 수행 내용 → 핵심 수식 → 사용 근거·선정 근거 → 그림 → 자세히 보기(몸체에 term-topic).
 * 글자는 모두 이스케이프하고, 수식(formulas.js)과 그림 SVG(figures.js)는 코드 안 고정 상수라 그대로 넣는다.
 * @param {string} id GLOSSARY id 또는 TOPICS id(둘 다 아니면 RangeError)
 * @param {(section: string) => string} [toHref] 링크 주소(기본 #절)
 * @returns {string}
 */
export function glossaryHtml(id, toHref = defaultHref) {
  if (!isOpenable(id)) throw new RangeError(`glossaryHtml: unknown term ${id}`);
  if (Object.hasOwn(TOPICS, id)) return topicHtml(TOPICS[id], toHref);
  const e = GLOSSARY[id];
  const parts = TERM_PARTS.map(([k, head]) => (k === 'what' ? defHtml(e.what)
    : partHtml(k, head, `${linesHtml(e[k])}${k === 'calc' ? mathHtml(e.math) : ''}`))).join('');
  return `${headHtml(e.title)}<div class="term-body">${parts}${e.fig ? figureHtml(e.fig) : ''}${seeHtml(e.see, toHref)}</div>`;
}

// ---- 창 열기·닫기 ----

const wired = new WeakSet(); // 처리를 단 dialog
const opened = new WeakMap(); // dialog → {trigger, restore}

/**
 * 풀이 창을 연다: 내용을 넣고 showModal(이미 열려 있으면 내용만 바꾼다). 닫히면(Esc·닫기·바깥 누르기) trigger로 초점을 돌린다.
 * @param {string} id GLOSSARY id 또는 TOPICS id(둘 다 아니면 RangeError)
 * @param {{trigger?: object, doc?: object}} [opts] trigger = 닫은 뒤 초점을 돌릴 요소(기본 지금 초점), doc = 문서(기본 document)
 * @returns {boolean} 창을 열었으면 true, 문서에 창이 없으면 false(아무것도 하지 않는다)
 */
export function openTerm(id, { trigger, doc = globalThis.document } = {}) {
  if (!isOpenable(id)) throw new RangeError(`openTerm: unknown term ${id}`);
  const dialog = doc?.getElementById?.(DIALOG_ID);
  if (!dialog || typeof dialog.showModal !== 'function') return false;
  wire(dialog, doc);
  opened.set(dialog, { trigger: trigger ?? doc.activeElement ?? null, restore: true });
  dialog.innerHTML = glossaryHtml(id, hrefOf);
  if (!dialog.open) dialog.showModal();
  // 창(dialog 자신이 스크롤 상자)은 닫혀도 앞 scrollTop을 기억한다(Chrome): 다시 열거나 내용만 바꿀 때도 맨 위(정의 상자)부터(최종 검토 I1).
  // 닫힌 dialog는 상자가 없어 showModal 뒤에 둔다
  dialog.scrollTop = 0;
  return true;
}

function wire(dialog, doc) {
  if (wired.has(dialog)) return;
  wired.add(dialog);
  // 바깥(배경) 누르기: 대상이 dialog 자체이고 누른 자리가 창 상자 밖일 때만(창의 스크롤 막대를 누를 때도 대상은 dialog 자체다)
  const outside = (e) => {
    const r = dialog.getBoundingClientRect?.();
    if (!r || !Number.isFinite(e?.clientX) || !Number.isFinite(e?.clientY)) return true;
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dialog.addEventListener('click', (e) => {
    const t = e?.target;
    if ((t === dialog && outside(e)) || t?.closest?.('[data-term-close]')) {
      dialog.close();
      return;
    }
    const a = t?.closest?.('a[href^="#"]');
    // 수정키·가운데 단추(새 탭·새 창)는 이 창의 이동이 아니라 창을 그대로 둔다(state.plainClick, main.js와 같은 판정)
    if (a && plainClick(e)) followLink(e, a, dialog, doc);
  });
  dialog.addEventListener('close', () => {
    const s = opened.get(dialog);
    opened.delete(dialog);
    if (s?.restore && s.trigger && s.trigger.isConnected !== false) s.trigger.focus?.();
  });
}

// 자세히 보기 링크: 창을 닫고(누른 단추로 초점을 돌리지 않는다) 이동은 브라우저·main.js에 맡긴다. 지금 해시와 같으면 이동이 없어
// 상자가 보이지 않으므로 여기서 그 상자를 보인다
function followLink(e, a, dialog, doc) {
  const s = opened.get(dialog);
  if (s) s.restore = false;
  const href = a.getAttribute('href');
  const here = doc?.defaultView?.location?.hash ?? globalThis.location?.hash;
  dialog.close();
  if (href !== here) return;
  e.preventDefault?.();
  const slide = a.dataset?.gotoSlide;
  const q = globalThis.CSS?.escape ?? ((x) => x);
  const box = slide ? doc?.querySelector?.(`#${q(a.dataset.goto)} [data-slide="${q(slide)}"]`) : null;
  box?.scrollIntoView?.({ block: 'start' });
}

// ---- 용어 단추 ----

// 건너뛰는 요소(안의 글자를 감싸지 않는다)
const SKIP = new Set(['A', 'BUTTON', 'DIALOG', 'SCRIPT', 'STYLE', 'H1', 'H2', 'H3', 'SUMMARY', 'SVG', 'TEXTAREA', 'SELECT', 'OPTION', 'INPUT',
  'TEMPLATE', 'NOSCRIPT']);
const BOXES = new Set(['ARTICLE', 'SECTION']);
const clicks = new WeakSet(); // 누르기 위임을 단 문서

// 문서 누르기 위임(문서마다 한 번): 용어 단추(button.term)나 주제 풀이 단추(button.topic-btn)를 누르면 그 항목을 연다
function delegate(doc) {
  if (!doc || clicks.has(doc) || typeof doc.addEventListener !== 'function') return;
  clicks.add(doc);
  doc.addEventListener('click', (e) => {
    const b = e?.target?.closest?.('button[data-term]');
    const id = b?.getAttribute?.('data-term');
    if (!isOpenable(id)) return;
    e.preventDefault?.();
    openTerm(id, { trigger: b, doc });
  });
}

/**
 * root 안 글자 노드의 용어를 점선 밑줄 단추(<button type="button" class="term" data-term="id" aria-haspopup="dialog">)로 감싼다.
 * 상자(article·section, 없으면 root)마다 항목별 첫 등장만 감싸고 펼친 내용을 접힌 내용(<details>)보다 먼저 본다. 이미 있는 용어 단추는
 * 그 상자의 등장으로 세므로 두 번 불러도 같다. 끝나면 root에 data-terms="1". 문서에 누르기 위임을 한 번 단다.
 * @param {object | null} root 요소(없으면 아무것도 하지 않는다)
 * @param {object} [doc] 문서(createElement·createTextNode·addEventListener). 기본 root.ownerDocument → document
 */
export function attachTerms(root, doc = root?.ownerDocument ?? globalThis.document) {
  if (!root || root.nodeType !== 1) return;
  const seen = new Map(); // 상자 → 감싼 항목 id
  const seenIn = (box) => { if (!seen.has(box)) seen.set(box, new Set()); return seen.get(box); };
  const texts = [[], []]; // [펼친 글자 노드, 접힌 글자 노드] {node, box}
  const walk = (node, box, folded) => {
    for (const c of [...(node.childNodes ?? [])]) {
      if (c.nodeType === 3) {
        if (c.data && c.data.trim()) texts[folded ? 1 : 0].push({ node: c, box });
        continue;
      }
      if (c.nodeType !== 1) continue;
      const tag = String(c.tagName).toUpperCase();
      if (tag === 'BUTTON' && c.getAttribute?.('data-term')) seenIn(box).add(c.getAttribute('data-term'));
      if (SKIP.has(tag)) continue;
      walk(c, BOXES.has(tag) ? c : box, folded || tag === 'DETAILS');
    }
  };
  walk(root, root, false);
  for (const { node, box } of [...texts[0], ...texts[1]]) wrap(node, seenIn(box), doc);
  root.setAttribute('data-terms', '1');
  delegate(doc);
}

// 글자 노드 하나: 아직 그 상자에 없는 항목의 첫 구간만 단추로 바꾼다
function wrap(node, seen, doc) {
  const text = node.data;
  const picked = [];
  for (const s of termSpans(text)) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    picked.push(s);
  }
  if (!picked.length || !node.parentNode) return;
  const parent = node.parentNode;
  let at = 0;
  for (const s of picked) {
    if (s.start > at) parent.insertBefore(doc.createTextNode(text.slice(at, s.start)), node);
    const b = doc.createElement('button');
    b.setAttribute('type', 'button');
    b.setAttribute('class', 'term');
    b.setAttribute('data-term', s.id);
    b.setAttribute('aria-haspopup', 'dialog');
    b.textContent = text.slice(s.start, s.end);
    parent.insertBefore(b, node);
    at = s.end;
  }
  if (at < text.length) parent.insertBefore(doc.createTextNode(text.slice(at)), node);
  parent.removeChild(node);
}
