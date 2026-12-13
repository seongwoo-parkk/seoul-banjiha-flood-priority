// 주제 풀이 4개(용어 풀이 창 개편 Task 3, web/js/topics.js) 시험.
// - id 4개 고정(사용 데이터 · 지표 · 공간분석 · AI 학습), 항목·칸·범례 모두 얼림, 칸 줄 수(정의 1–2, 수행 내용 ≥ 3, 수식 ≥ 1, 근거 ≥ 3, 자세히 보기 ≥ 1)
// - 내용 = 브리프 "주제 풀이 내용" 글자 그대로(줄 단위 deepEqual), 범례 기호(조판한 속성 없는 <math>)도 그대로
// - 문구(tests/web/copy_check.js wordingProblems): 명사형 개조식·내부 코드 없음·인과 없음·괄호 밖 약어 없음·"침수 확률"은 아님 꼴만·"?" 없음,
//   학습 연도 = "2020–2024년", 범례 글에 날 글자 "_"·"^" 없음
// - 수식(tests/web/mathml_check.js checkMath): 모든 식·범례 기호 통과, 핵심 구조 글자, 용어와 같은 식은 같은 상수(AI 학습 첫 식 = AI 모형 ①,
//   공간분석 넷째 식 = 공간 자기상관 ②)
// - 수치: 상자 번호(③-6 꼴)를 지운 뒤 남는 숫자 토큰은 모두 허용 쓰임(정규식, 쓰임마다 출처 주석) 안이어야 한다. 결과 수치의 쓰임 정규식은
//   공개 근거 파일(reports/course/**, web/data/**, config/project.toml)을 읽어 그 값으로 만든다(파일 값이 바뀌면 그 숫자가 남아 걸린다)
// - 그림 = figures.js 그림 id, 자세히 보기 = 있는 절·상자, 여는 단추 꼴(topicButtonHtml)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOPICS, TOPIC_IDS, TOPIC_HEADS, topicButtonHtml } from '../../web/js/topics.js';
import { GLOSSARY } from '../../web/js/glossary.js';
import { FIGURES } from '../../web/js/figures.js';
import { s7Html, s8Html, s5Html, s9Html, s6Html } from '../../web/js/view_evidence.js';
import { SECTIONS } from '../../web/js/state.js';
import { mi, mn, mo, mtext, row, sub, sup, hat, bar, inline } from '../../web/js/mathml.js';
import { checkMath } from './mathml_check.js';
import { wordingProblems } from './copy_check.js';

const IDS = ['topic-data', 'topic-index', 'topic-spatial', 'topic-ai'];
const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));

// ---- 브리프 "주제 풀이 내용" 글자 그대로 ----
const see = (label, section) => ({ label, href: `#${section}` });
const CONTENT = {
  'topic-data': {
    title: '사용 데이터',
    what: ['서비스 순위 산정·검증·화면 표시에 활용한 공개 자료와 자료별 역할'],
    done: [
      '침수 기록(학습 대상) = 서울시 침수흔적도(서울특별시) · 2020–2024년 학습, 2025년 8월 호우 시험',
      '반지하 주택 = 건축물대장 표제부·층별개요(국토교통부, 기준월 2026-10) · 지하층 용도 주거, 아파트·공관 제외',
      '건물 위치 = GIS건물통합정보(국토교통부 V-World) · 필지 번호로 연결 · 필지 위치 = 가장 큰 건물의 대표점',
      '지형 = FABDEM V1-2(건물·숲 높이를 제거한 표고, 30m 격자) · 상대 고도·경사',
      '강우 = 서울시 강우량 정보(10분)·강우량계 위치 · 강우량계 47곳의 기록 창 안 최대 60분 강우',
      '과거 침수흔적 = 2010·2011년 서울시 침수흔적도 · 흔적 도형까지의 거리',
      '예보 = 기상청 단기·중기예보(서버 함수 중계) · 담당자 탭 예보 시나리오 전용, 학습·평가 입력 아님',
      '경계·인구 = 행정동 경계(ver20220701) · 주민등록인구·기초생활수급자 통계(동 지표 카드 전용, 순위 미반영)',
      '분석 대상 = 서울 반지하 주택 필지 207,142곳 · 공개 100m 구역 12,184곳 · 공개 동 384곳',
    ],
    legends: [['필지 i의 대표점(가장 큰 건물)', 't년 침수흔적도 주택 기록 도형', '도형 안이면 1, 밖이면 0']],
    basisHead: '사용 근거',
    basis: [
      '침수흔적도 → 서울시 공식 공개 침수 위치 기록 · 필지 대표점 단위 판정 가능',
      // 최종 검토 Minor 5(컨트롤러 Important): 대장에 오르지 않은 주거 사용은 잡히지 않으므로 "대장에 오른 … 전체"
      '건축물대장 지하층 용도 → 대장에 오른 지하층 주거 용도 건물 전체를 식별하는 공식 대장',
      'FABDEM → 도심 지표면 모형의 건물 높이 혼입 방지 · 저지대 판정 왜곡 축소',
      '강우량계 10분 자료 → 호우마다 필지별 강우 차이 반영 · 예보 1시간 강수량과 시간 길이는 같으나 정의 차이 있음(⑥-5)',
      '2010·2011년 흔적 → 과거 침수 지역 정보 · 교차검증 추가 시 맞힐 확률 향상(③-6) · 신뢰성 논란이 있는 자료(⑦-1) · 명단이 아닌 순서 정보(거리 변수)로 활용',
      '인구·수급자 → 모형 입력 아님 · 동 단위 취약 표지(서울 동 상위 25%)로만 표시',
      '기록 방식 연도마다 다름(2022년 남부 6개 구 = 가구 신청 기록, 2025년 = 재난지원금·풍수해보험금 접수 기록) → 결과 해석 시 유의(⑦-1)',
    ],
    fig: 'fig-data',
    see: [see('③-6 변수 선정 근거', 's7'), see('⑤-1 검증 설계', 's5'), see('⑥-5 기상청 예보 입력', 's9'), see('⑦-1 한계', 's6')],
  },
  'topic-index': {
    title: '지표(점검 순위 산정)',
    what: [
      '필지별 AI 예측값을 100m 구역 값으로 모은 뒤 구 안 순위와 점검 단계로 바꾸는 계산 사슬',
      '구역 값 = 서울 평균 대비 상대값(서울 평균 = 1) · 침수 확률 아님',
    ],
    done: [
      '필지 예측: 반지하 주택 필지마다 AI 모형 예측값 산출(입력 7개)',
      '구역 값: 100m 구역 필지 예측값 평균 ÷ 서울 전체 필지 평균(60mm 균일)',
      '구 안 순위: 같은 구 구역을 구역 값 내림차순 정렬',
      '점검 단계: 순위대로 반지하 주택 수 누적 → 앞선 누적 비율 5% 미만 최우선 · 10% 미만 우선 · 20% 미만 차순위',
      '강우 반영: 예보·가상 호우 시 구역별 강우로 구역 값 재계산 → 순위 갱신(강우 미적용 = 서울 전체 60mm 균일)',
      '색 근거: 구역 값을 조건 6개 몫으로 분해(구역 조건 몫) → 구역 카드 막대·방사형',
      '동 지표 카드 7개: 구 안 상대 위험 · 입지 민감도 · 구 안 위험 점유율 · 반지하 주거 필지 수 · 반지하 주거 필지 밀도 · 65세 이상 인구 비율 · 기초생활수급자 비율',
    ],
    legends: [
      ['100m 구역', '구역 반지하 주택 필지 수', '강우 r에서 필지 i의 예측값'],
      ['구역 값(서울 평균 = 1)', '서울 전체 필지 평균(60mm 균일)'],
      ['같은 구 g에서 u보다 앞 순위 구역', '앞선 누적 비율(5·10·20% 미만인 첫 단계 = 최우선·우선·차순위)'],
      ['구 안 상대 위험(동 지표 카드, 구 평균 = 1)', '행정동', '선택 강우 시나리오'],
    ],
    basisHead: '선정 근거',
    basis: [
      '구역 평균 → 필지 수가 다른 구역끼리 같은 척도로 비교',
      '서울 평균 대비 → 서울 평균 = 1 기준의 상대값 · 사건 규모가 모호해 확률 보정 없이 상대값만 표시',
      '구 안 순위 → 점검 주체 = 자치구 · 구 인력·예산 범위 안의 순서 결정 · 모형 선택도 구 안 맞힐 확률 기준(⑤-2)',
      '반지하 주택 누적 비율 기준 → 점검 규모를 구역 수가 아닌 점검 대상 주택 수로 통제',
      '5·10·20% 경계 → 문헌·자료 근거 없이 정한 운영 설정값 · 검증 포착률(상위 5·10·20%)과 같은 점검 규모',
      '강우 반영 → 같은 구역도 비의 분포에 따라 순위 변동 · 예보 당일 순위 갱신',
      '인구·수급자 카드 → 순위 미반영 · 취약 표지로만 표시',
    ],
    fig: 'fig-index',
    see: [see('③-7 점검 순위 산정 방법', 's7'), see('③-2 지표 카드', 's7'), see('③-1 FLQ(입지계수 변형)', 's7')],
  },
  'topic-spatial': {
    title: '공간분석',
    what: ['좌표계 통일 → 위치 결합 → 지형·거리 변수 산출 → 구역·동 집계 → 공간 패턴 점검의 공간 처리 전 과정'],
    done: [
      '좌표계: 분석 = 국가 표준 평면 좌표(EPSG:5179, 미터 단위) · 지도 표시 = 웹 지도 좌표(EPSG:3857)',
      '위치 결합: 필지 위치 = 가장 큰 건물의 대표점 · 대표점이 그해 침수흔적 도형 안이면 기록 · 대표점이 든 행정동 배정',
      '상대 고도: 100m 구역 평균 고도 − 중심 거리 500m 안 이웃 구역의 평균 고도(FABDEM 10m 재표본)',
      '경사: FABDEM 30m 격자의 Horn 방식 경사(도) → 100m 구역 면적 가중 평균 · 99백분위 절단',
      '과거 침수흔적 거리: 필지 대표점에서 가장 가까운 2010·2011년 흔적 도형까지 최단 거리(m) · 도형 안 = 0 · 로그 변환',
      '강우 보간: 강우량계 47곳 값을 거리 제곱 역가중으로 필지 대표점에 보간 · 예보는 기상청 5km 격자 32개 중심에서 같은 방식으로 100m 구역에 보간',
      '집계 단위: 100m 격자(좌표 원점 기준 100m 배수 칸, 구 경계에서 구별 분리) · 행정동(ver20220701)',
      '공간 단위 문제(MAUP) 점검: 같은 AI 모형의 상위 10% 포착률을 동과 100m 구역으로 비교(④-2)',
      "공간 패턴 점검: 2025년 침수예보 대상 구 동별 잔차의 전역 공간 자기상관(Moran's I)과 국지 공간 군집(LISA) · 이웃 = 경계·꼭짓점을 맞댄 동(행 표준화) · 순열 999회",
      '점검 결과: 전역 공간 자기상관 0.084(순열 검정 p 0.062) → 잔차 군집 뚜렷하지 않음(④-3 · ④-4)',
    ],
    legends: [
      ['100m 구역 평균 고도', '중심 거리 500m 안 이웃 구역(자기 제외)'],
      ['필지 대표점', '2010·2011년 침수흔적 도형', '모형 입력값'],
      ['강우량계', '대표점과 강우량계 거리', '기록 창 안 최대 60분 강우'],
      ['동별 잔차의 평균 편차', '이웃 가중(행 표준화)', '가중 합'],
    ],
    basisHead: '선정 근거',
    basis: [
      '국가 표준 평면 좌표(EPSG:5179) → 미터 단위 거리·면적 계산(반경 500m · 100m 격자 · 동 면적) · 자료마다 다른 좌표를 하나로 통일',
      '필지 대표점 결합 → 필지 하나를 점 하나로 대응 · 도형 안팎을 한 번에 판정',
      '상대 고도 → 주변보다 낮은 저지대(물이 모이는 위치) 식별 · 산지·하천 등 서울 전체 고도 차의 영향 축소',
      '경사 절단 → 산지 극단값의 영향 축소',
      '흔적 거리 → 과거 침수 지역과의 근접성 · 로그 변환으로 먼 거리 차이 축소',
      '거리 역가중 보간 → 가까운 강우량계에 큰 가중 · 관측 지점 사이 필지의 강우 추정',
      '100m 격자 → 동보다 작은 점검 단위 · 동 안 위험 차이 식별 · 포착률 상한도 함께 높아 단위 간 우열 단정 없음(④-2)',
      '공간 자기상관 점검 → 예측이 특정 지역에서 몰려서 빗나가는지 확인 · 모형이 놓친 공간 요인 점검',
    ],
    fig: 'fig-spatial',
    see: [see('④-1 공간분석 기법', 's8'), see('④-2 분석 단위에 따른 차이(MAUP)', 's8'), see('④-4 2025년 잔차 국지 공간 군집(LISA)', 's8')],
  },
  'topic-ai': {
    title: 'AI 학습',
    what: [
      '과거 침수 기록과 강우·지형·건축물 조건의 연관을 학습해 반지하 주택 필지별 예측 점수를 산출하는 과정',
      '기록과의 연관, 원인 아님',
    ],
    done: [
      '학습 대상(y): 반지하 주택 필지의 대표점이 그해 침수흔적도 도형 안이면 1, 아니면 0',
      '학습 자료: 2020–2024년 서울시 침수흔적도 · 필지 × 연도 828,568행(기록 9,094행)',
      '입력 7개: 시간당 최대 강우 + 고정 조건 6개(상대 고도 · 경사 · 사용승인 연도 · 지상 층수 · 세대 수 · 2010·2011년 침수흔적 거리)',
      '모형: AI 모형(LightGBM, 결정 나무 200개, 학습률 0.05) · 강우 나무와 고정 조건 나무 분리 · 강우 단조 증가 제약',
      '설정 선택: 자치구 단위 5개 묶음 교차검증 · 설정 24개(잎 수 2종 × 최소 표본 2종 × 나무 수 6종) 중 구·호우 칸 안 맞힐 확률 평균 최대',
      '비교 대상: 기준 통계 모형(로지스틱, 강우 곡선 + 조건별 직선) · 단순 지수 · 제약 없는 AI 모형',
      '시험: 학습·설정 선택에 활용하지 않은 2025년 8월 13일 호우',
      '해석: 점수 기여도(SHAP) · 순열 중요도(⑤-7)',
    ],
    legends: [
      ['시간당 최대 강우', '고정 조건 6개', '강우 나무 합, 고정 조건 나무 합'],
      ['설정(잎 수 · 최소 표본 · 나무 수)', '구·호우 칸(기록 30건 이상, 14개)', '칸 수', '검증 구 예측의 강우 = 60mm 고정'],
    ],
    basisHead: '선정 근거',
    basis: [
      'AI 모형(LightGBM) → 조건 간 비선형 관계 학습 · 교차검증 맞힐 확률 0.7055(기준 통계 모형 0.6768) · 구·호우 칸 14개 중 13개 우위(⑤-2)',
      '채택 규칙 → 기준 통계 모형 대비 평균 차이가 짝 표준오차의 2배 초과 · 10개 칸 이상 우위 · 두 조건 충족',
      '강우 단조 제약 → 강우 증가 시 예측 감소(역전) 방지',
      '강우·고정 조건 분리 → 강우 몫과 조건 몫의 분리 해석 · 강우 시나리오 효과 별도 표시',
      '자치구 단위 교차검증 → 같은 구의 학습·평가 동시 활용 차단 · 공간 누수 축소',
      '2025년 별도 시험 → 학습에 없던 호우에서의 순위 성능 확인(⑤-3 · ⑤-4)',
      '한계: 학습 기록의 97.6%가 2022년 한 사건 · 연도마다 기록 방식 다름 · 2025년 결과 일부를 설계 과정에서 참고(⑦-1)',
    ],
    fig: 'fig-ai',
    see: [see('⑤-1 검증 설계', 's5'), see('⑤-2 2020–2024년 교차검증과 모형 선택', 's5'), see('⑤-7 AI 모형 해석', 's5')],
  },
};

// 범례 기호(브리프의 LaTeX 기호를 조판한 속성 없는 <math>, 기호 없는 항목은 null)
const I = inline;
const s2 = (b, ...x) => sub(mi(b), x.length > 1 ? row(...x.map(mi)) : mi(x[0]));
const par = (...x) => row(mo('(', { stretchy: 'false' }), ...x, mo(')', { stretchy: 'false' }));
const SYMBOLS = {
  'topic-data': [[I(s2('c', 'i')), I(s2('F', 't')), I(mi('𝟙'), row(mo('['), mo('⋅'), mo(']')))]],
  'topic-index': [
    [I(mi('u')), I(s2('N', 'u')), I(sub(hat(mi('p')), mi('i')), par(mi('r')))],
    [I(s2('V', 'u')), I(sub(bar(mi('p')), mtext('서울')), par(mn('60')))],
    [I(sup(mi('u'), mo('′')), mo('≺'), mi('u')), I(s2('b', 'u'))],
    [I(s2('RR', 'd')), I(mi('d')), I(mi('s'))],
  ],
  'topic-spatial': [
    [I(bar(mi('h'))), I(s2('B', 'u'))],
    [I(s2('c', 'i')), I(mi('ℱ')), I(mi('ln'), par(mn('1'), mo('+'), s2('d', 'i')))],
    [I(mi('s')), I(s2('d', 'i', 's')), I(s2('R', 's'))],
    [I(s2('z', 'i')), I(s2('w', 'i', 'j')), I(sub(mi('S'), mn('0')))],
  ],
  'topic-ai': [
    [I(mi('r')), I(mi('𝐱')), I(s2('f', 'R'), mo(','), s2('f', 'S'))],
    [I(mi('θ')), I(mi('k')), I(mi('K')), null],
  ],
};
// 식마다 들어 있어야 하는 핵심 구조 글자(브리프의 조판 목표 LaTeX)
const MATH_KEYS = {
  'topic-data': [['<msub><mi>y</mi><mrow><mi>i</mi><mo>,</mo><mi>t</mi></mrow></msub>', '<mi>𝟙</mi>', '<mo>[</mo>', '<mo>∈</mo>',
    '<msub><mi>F</mi><mi>t</mi></msub>', '<mo>]</mo>']],
  'topic-index': [
    ['<msub><mover accent="true"><mi>p</mi><mo stretchy="true">¯</mo></mover><mi>u</mi></msub>', '<mfrac><mn>1</mn><msub><mi>N</mi><mi>u</mi></msub></mfrac>',
      '<munder><mo>∑</mo><mrow><mi>i</mi><mo>∈</mo><mi>u</mi></mrow></munder>', '<mover accent="true"><mi>p</mi><mo>^</mo></mover>'],
    ['<msub><mi>V</mi><mi>u</mi></msub>', '<mfrac>', '<mtext>서울</mtext>', '<mn>60</mn>'],
    ['<msub><mi>b</mi><mi>u</mi></msub>', '<mfrac>', '<mo>≺</mo>', '<msup><mi>u</mi><mo>′</mo></msup>', '<mo>∈</mo><mi>g</mi>'],
    ['<msub><mi>RR</mi><mi>d</mi></msub>', '<mfrac>', '<msub><mover accent="true"><mi>p</mi><mo stretchy="true">¯</mo></mover><mi>g</mi></msub>'],
  ],
  'topic-spatial': [
    ['<mi>Δ</mi>', '<msub><mover accent="true"><mi>h</mi><mo stretchy="true">¯</mo></mover><mi>u</mi></msub>', '<mo>|</mo>',
      '<munder><mo>∑</mo><mrow><mi>v</mi><mo>∈</mo><msub><mi>B</mi><mi>u</mi></msub></mrow></munder>'],
    ['<munder><mi>min</mi>', '<mi>ℱ</mi>', '<mi>dist</mi>', '<msub><mi>c</mi><mi>i</mi></msub>'],
    ['<mfrac>', '<munder><mo>∑</mo><mi>s</mi></munder>', '<msubsup><mi>d</mi><mrow><mi>i</mi><mi>s</mi></mrow><mrow><mo>−</mo><mn>2</mn></mrow></msubsup>',
      '<msub><mi>R</mi><mi>s</mi></msub>'],
    ['<mfrac><mi>n</mi><msub><mi>S</mi><mn>0</mn></msub></mfrac>', '<msubsup><mi>z</mi><mi>i</mi><mn>2</mn></msubsup>'],
  ],
  'topic-ai': [
    ['<mi>logit</mi>', '<mo>≤</mo>', '<mo>⇒</mo>'],
    ['<msup><mi>θ</mi><mo>∗</mo></msup>', '<munder><mrow><mi>arg</mi><mspace width="0.17em"></mspace><mi>max</mi></mrow><mi>θ</mi></munder>',
      '<mfrac><mn>1</mn><mi>K</mi></mfrac>', '<munderover><mo>∑</mo>', '<msub><mi>AUC</mi><mi>k</mi></msub>'],
  ],
};

const legendTexts = (t) => t.math.flatMap((m) => m.legend.map(([, text]) => text));
const decodeMl = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const legendMtexts = (t) => t.math.flatMap((m) => m.legend.flatMap(([sym]) => (sym === null ? []
  : [...sym.matchAll(/<mtext>([^<]*)<\/mtext>/g)].map((x) => decodeMl(x[1])))));
// 화면 글자 줄 전부: 제목 · 정의 · 수행 내용 · 범례 글(과 기호 안 <mtext> 글) · 근거 머리와 줄 · 자세히 보기 링크 이름
const lines = (t) => [t.title, ...t.what, ...t.done, ...legendTexts(t), ...legendMtexts(t), t.basisHead, ...t.basis, ...t.see.map((s) => s.label)];

test('four topics with fixed ids, everything frozen, field line counts, basis head, figure id, see links', () => {
  assert.deepEqual(TOPIC_IDS, IDS);
  assert.deepEqual(Object.keys(TOPICS), IDS);
  assert.ok(Object.isFrozen(TOPICS) && Object.isFrozen(TOPIC_IDS));
  assert.deepEqual(TOPIC_HEADS, { done: '수행 내용', math: '핵심 수식' });
  assert.ok(Object.isFrozen(TOPIC_HEADS));
  for (const id of IDS) {
    const t = TOPICS[id];
    assert.ok(Object.isFrozen(t), id);
    for (const f of ['what', 'done', 'math', 'basis', 'see']) assert.ok(Array.isArray(t[f]) && Object.isFrozen(t[f]), `${id}.${f}`);
    assert.ok(t.what.length >= 1 && t.what.length <= 2, `${id}.what`);
    assert.ok(t.done.length >= 3, `${id}.done`);
    assert.ok(t.math.length >= 1, `${id}.math`);
    assert.ok(t.basis.length >= 3, `${id}.basis`);
    assert.ok(t.see.length >= 1, `${id}.see`);
    for (const m of t.math) {
      assert.ok(Object.isFrozen(m) && typeof m.ml === 'string', `${id} math item`);
      assert.ok(Array.isArray(m.legend) && Object.isFrozen(m.legend) && m.legend.length >= 1, `${id} legend`);
      for (const pair of m.legend) assert.ok(Array.isArray(pair) && Object.isFrozen(pair) && pair.length === 2, `${id} legend item`);
    }
    for (const s of t.see) {
      assert.ok(Object.isFrozen(s), `${id} see`);
      assert.match(s.href, /^#s\d+$/, `${id} see ${s.href}`);
      assert.ok(SECTIONS.includes(s.href.slice(1)), `${id} see ${s.href}`);
    }
    assert.equal(t.basisHead, id === 'topic-data' ? '사용 근거' : '선정 근거', id);
    assert.ok(Object.hasOwn(FIGURES, t.fig), `${id}.fig`);
  }
  assert.deepEqual(IDS.map((id) => TOPICS[id].fig), ['fig-data', 'fig-index', 'fig-spatial', 'fig-ai']);
  // 용어 10개와 겹치지 않는다(용어 자동 감싸기는 용어만)
  for (const id of IDS) assert.ok(!Object.hasOwn(GLOSSARY, id), id);
});

test('content: every line exactly as in the brief (title, definition, done, legend texts, basis, see links)', () => {
  for (const id of IDS) {
    const t = TOPICS[id];
    const c = CONTENT[id];
    assert.equal(t.title, c.title, id);
    assert.deepEqual([...t.what], c.what, `${id}.what`);
    assert.deepEqual([...t.done], c.done, `${id}.done`);
    assert.deepEqual(t.math.map((m) => m.legend.map(([, text]) => text)), c.legends, `${id} legend texts`);
    assert.equal(t.basisHead, c.basisHead, id);
    assert.deepEqual([...t.basis], c.basis, `${id}.basis`);
    assert.equal(t.fig, c.fig, id);
    assert.deepEqual(t.see.map((s) => ({ ...s })), c.see, `${id}.see`);
  }
});

test('formulas: legend symbols exactly as written, key structure, every formula and symbol passes checkMath, no stretchy "(" and no mathvariant', () => {
  assert.deepEqual(Object.fromEntries(IDS.map((id) => [id, TOPICS[id].math.length])),
    { 'topic-data': 1, 'topic-index': 4, 'topic-spatial': 4, 'topic-ai': 2 });
  for (const id of IDS) {
    const { math } = TOPICS[id];
    assert.deepEqual(math.map((m) => m.legend.map(([sym]) => sym)), SYMBOLS[id], `${id} legend symbols`);
    assert.equal(MATH_KEYS[id].length, math.length, id);
    math.forEach(({ ml, legend }, i) => {
      assert.deepEqual(checkMath(ml, 'block'), [], `${id} formula ${i + 1}`);
      for (const k of MATH_KEYS[id][i]) assert.ok(ml.includes(k), `${id} formula ${i + 1}: ${k}`);
      assert.equal(ml.split('<mo>(</mo>').length - 1, 0, `${id} formula ${i + 1}: plain "(" does not stretch`);
      assert.ok(!ml.includes('mathvariant'), `${id} formula ${i + 1}`);
      for (const [sym] of legend) if (sym !== null) assert.deepEqual(checkMath(sym, 'inline'), [], `${id} legend symbol ${sym}`);
    });
  }
});

test('formulas shared with the term popups reuse the same constant: AI 학습 first = AI 모형 ①, 공간분석 fourth = 공간 자기상관 ②', () => {
  assert.equal(TOPICS['topic-ai'].math[0].ml, GLOSSARY.lgbm.math[0].ml);
  assert.equal(TOPICS['topic-spatial'].math[3].ml, GLOSSARY.moran.math[1].ml);
  // 범례는 주제 풀이 꼴(브리프)
  assert.notDeepEqual(TOPICS['topic-ai'].math[0].legend, GLOSSARY.lgbm.math[0].legend);
  assert.notDeepEqual(TOPICS['topic-spatial'].math[3].legend, GLOSSARY.moran.math[1].legend);
});

test('wording: every line passes the shared copy rules; legend texts carry no raw "_" or "^"; training years are written 2020–2024년', () => {
  for (const id of IDS) {
    const t = TOPICS[id];
    for (const line of lines(t)) assert.deepEqual(wordingProblems(line), [], `${id}: ${line}`);
    for (const text of legendTexts(t)) assert.ok(!/[_^]/.test(text), `${id}: ${text}`);
    // 학습 연도: 2020은 "2020–2024년" 꼴로만(사용자 지시 12-12)
    for (const line of lines(t)) {
      for (const m of line.matchAll(/2020/g)) assert.ok(line.startsWith('2020–2024년', m.index), `${id}: ${line}`);
      assert.doesNotMatch(line, /2020\s*[-~·,]\s*202\d/, `${id}: ${line}`);
    }
  }
  for (const head of [...Object.values(TOPIC_HEADS), '사용 근거', '선정 근거']) assert.deepEqual(wordingProblems(head), [], head);
  // 핵심 고정 단서
  assert.ok(TOPICS['topic-ai'].what.includes('기록과의 연관, 원인 아님'));
  assert.ok(TOPICS['topic-index'].what[1].endsWith('침수 확률 아님'));
});

// ---- 수치 ----
// 결과 수치 = 공개 근거 파일 값(브리프 "수치 출처"). 쓰임 정규식을 파일 값으로 만든다
const sel = readJson('reports/course/e2/selection.json');
const meta = readJson('reports/course/e2/model_meta.json');
const folds = readJson('reports/course/e2/gu_folds.json');
const small = readJson('reports/course/data/excluded_small_dong.json');
const rainPresets = readJson('reports/course/rain/event_rain.json').presets;
// 강우량계 수 = 사건 재현(2025·2022) 모두 같은 값(기록 창 안 최대 60분 강우를 만든 강우량계)
const rain = { gauges_used: rainPresets.p2025.gauges_used };
const moran = readJson('reports/course/e6/moran.json');
const kma = readJson('web/data/kma_grids.json');
const indicators = readJson('web/data/indicators.json');
const toml = read('config/project.toml');
const tomlSection = (name) => {
  const at = toml.indexOf(`\n[${name}]`);
  assert.ok(at >= 0, `[${name}]`);
  const rest = toml.slice(at + name.length + 3);
  const end = rest.search(/\n\[/);
  return end < 0 ? rest : rest.slice(0, end);
};
const tomlValue = (section, key) => {
  const m = new RegExp(`^${key}\\s*=\\s*([^#\\r\\n]+)`, 'm').exec(tomlSection(section));
  assert.ok(m, `${section}.${key}`);
  return JSON.parse(m[1].trim());
};
const g1 = { lr: tomlValue('course.g1', 'learning_rate'), leaves: tomlValue('course.g1', 'num_leaves'),
  minChild: tomlValue('course.g1', 'min_child_samples'), trees: tomlValue('course.g1', 'n_estimators') };
const gridSize = g1.leaves.length * g1.minChild.length * g1.trees.length;
const lisaPerm = tomlValue('course', 'lisa_perm');
// 학습 기록 중 2022년 몫 = 모형 하나(서비스 모형)의 사건별 양성 수(event_out.csv pos)에서 2022 ÷ 합
const eventRows = read('reports/course/e2/event_out.csv').trim().split(/\r?\n/).map((l) => l.split(','));
const [head, ...body] = eventRows;
const col = (name) => head.indexOf(name);
const posByWave = Object.fromEntries(body.filter((r) => r[col('model')] === sel.service_model).map((r) => [r[col('held_wave')], Number(r[col('pos')])]));
const posTotal = Object.values(posByWave).reduce((a, b) => a + b, 0);
const share2022 = ((100 * posByWave['2022']) / posTotal).toFixed(1);
const nFolds = new Set(Object.values(folds)).size;

const rx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const comma = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const re = (...parts) => new RegExp(parts.join(''), 'g');
// [주제 id, 쓰임 정규식(파일 값으로 만든 것), 출처]
const RESULT_USES = [
  ['topic-ai', re('교차검증 맞힐 확률 ', rx(sel.g1_best.mean_auc.toFixed(4)), '\\(기준 통계 모형 ', rx(sel.mean_auc_60.L1.toFixed(4)), '\\)'),
    'selection.json g1_best.mean_auc · mean_auc_60.L1(4자리)'],
  ['topic-ai', re('구·호우 칸 ', sel.comparison.n, '개 중 ', sel.comparison.wins, '개 우위'), 'selection.json comparison.n · wins'],
  ['topic-ai', re('기록 ', sel.strata_min_pos, '건 이상, ', sel.n_strata, '개'), 'selection.json strata_min_pos · n_strata'],
  ['topic-ai', re('결정 나무 ', sel.g1_best.n_estimators, '개, 학습률 ', rx(g1.lr)), 'selection.json g1_best.n_estimators · project.toml course.g1.learning_rate'],
  ['topic-ai', re('짝 표준오차의 ', sel.rule.se_mult, '배 초과'), 'selection.json rule.se_mult'],
  ['topic-ai', re(sel.rule.min_wins, '개 칸 이상 우위'), 'selection.json rule.min_wins'],
  ['topic-ai', re('필지 × 연도 ', comma(meta.n_train_rows), '행\\(기록 ', comma(meta.n_pos), '행\\)'), 'model_meta.json n_train_rows · n_pos'],
  ['topic-ai', re('설정 ', gridSize, '개\\(잎 수 ', g1.leaves.length, '종 × 최소 표본 ', g1.minChild.length, '종 × 나무 수 ', g1.trees.length, '종\\)'),
    'project.toml course.g1 격자'],
  ['topic-ai', re('자치구 단위 ', nFolds, '개 묶음'), 'gu_folds.json 묶음 번호 수'],
  ['topic-ai', re('학습 기록의 ', rx(share2022), '%가 2022년 한 사건'), 'event_out.csv 2022 양성 ÷ 학습 양성 합(서비스 모형 행)'],
  ['topic-data', re('반지하 주택 필지 ', comma(small.n_p4_total), '곳'), 'excluded_small_dong.json n_p4_total'],
  ['topic-data', re('공개 100m 구역 ', comma(small.n_cells_shown), '곳'), 'excluded_small_dong.json n_cells_shown'],
  ['topic-data', re('공개 동 ', small.n_dong_public, '곳'), 'excluded_small_dong.json n_dong_public'],
  ['topic-data', re('강우량계 ', rain.gauges_used, '곳'), 'event_rain.json gauges_used'],
  ['topic-spatial', re('강우량계 ', rain.gauges_used, '곳'), 'event_rain.json gauges_used'],
  ['topic-spatial', re('순열 ', lisaPerm, '회'), 'project.toml course.lisa_perm'],
  ['topic-spatial', re('전역 공간 자기상관 ', rx(moran.resid.I.toFixed(3)), '\\(순열 검정 p ', rx(moran.resid.p.toFixed(3)), '\\)'), 'moran.json resid.I · resid.p'],
  ['topic-spatial', re('기상청 5km 격자 ', kma.grids.length, '개 중심'), 'web/data/kma_grids.json 격자 수'],
];
// 고정 설명값(코드·README·설정 근거). 쓰임마다 정규식 하나(감사 m12)
const FIXED_USES = [
  [/기준월 2026-10/g], // 건축물대장 기준월(README 데이터 출처, 수업 대응 R3 근거 "건축물대장 2026-10")
  [/FABDEM V1-2/g], // FABDEM 판(README 데이터 출처)
  [/ver20220701/g], // 행정동 경계 판(README 데이터 출처, vuski/admdongkor)
  [/EPSG:(?:5179|3857)/g], // 분석 좌표계(project.toml project.crs) · 웹 지도 좌표계(Leaflet 기본)
  [/안이면 1, (?:밖이면|아니면) 0/g], // 학습 대상 y의 값 1·0
  [/도형 안 = 0/g], // 흔적 거리: 도형 안이면 0
  [/(?:서울|구) 평균 = 1(?![\d.])/g], // 상대값 기준(서울 평균 = 1, 구 평균 = 1)
  [/예보 1시간 강수량/g], // 기상청 단기예보 1시간 강수량(⑥-5, forecast.js)
  [/남부 6개 구/g], // 2022년 가구 신청 기록 구(project.toml course.claim_gu_2022)
  [/상위 25%/g], // 동 취약 표지(view_dong.js badgeNote "상위 25%")
  [/65세 이상/g], // 동 지표 카드 이름(web/data/indicators.json p65)
  [/(?:입력|지표 카드) 7개/g], // 모형 입력 수(model_meta.json features) · 동 지표 카드 수(indicators.json cards)
  [/조건 6개/g], // 고정 조건 수(입력 7개 − 강우)
  [/(?<![\d.])(?:5|10|20)(?:·(?:5|10|20))*%/g], // 점검 범위(project.toml course.budgets)
  [/(?<![\d.])8월(?: 13일)?/g], // 2025년 시험 호우(project.toml events.test)
  [/(?<![\d.])99백분위/g], // 경사 절단(project.toml course.slope_clip_q)
  [/(?<![\d.])(?:10|60)분/g], // 강우 자료 간격 10분 · 기록 창 안 최대 60분
  [/(?<![\d.])60mm/g], // 구 전체 같은 비(project.toml course.rain_fixed_mm)
  [/(?<![\d.])(?:10|30|100|500)m(?![m\w])/g], // FABDEM 30m·10m 재표본 · 100m 구역(project.toml grid.cell_m) · 이웃 반경 500m
  [/(?<![\d.])5km/g], // 기상청 단기예보 격자(web/data/kma_grids.json note)
  [/(?<!\d)(?:2010|2011|202[0-5])(?!\d)/g], // 연도: 과거 흔적 2010·2011, 학습 2020–2024, 2022년 사건, 2025년 시험
];
const BOX_NO = /[①-⑧]-\d+/g;
const numberTokens = (t) => [...RESULT_USES.map(([, r]) => r), ...FIXED_USES.map(([r]) => r)]
  .reduce((s, r) => s.replace(r, ' '), t.replace(BOX_NO, ' ')).match(/\d+(?:[.,]\d+)*/g) ?? [];

test('result numbers come from the public files (selection, model_meta, gu_folds, event_out, excluded_small_dong, event_rain, moran, kma_grids, project.toml)', () => {
  // 브리프 "수치 출처"의 값(파일을 읽은 값이 화면 숫자와 같다)
  assert.equal(sel.g1_best.mean_auc.toFixed(4), '0.7055');
  assert.equal(sel.mean_auc_60.G1, sel.g1_best.mean_auc);
  assert.equal(sel.mean_auc_60.L1.toFixed(4), '0.6768');
  assert.deepEqual([sel.comparison.a, sel.comparison.b, sel.comparison.wins, sel.comparison.n, sel.n_strata, sel.strata_min_pos],
    [sel.service_model, 'L1', 13, 14, 14, 30]);
  assert.deepEqual([sel.g1_best.n_estimators, sel.rule.se_mult, sel.rule.min_wins], [200, 2, 10]);
  assert.deepEqual([meta.n_train_rows, meta.n_pos, meta.g1.booster_params.learning_rate], [828568, 9094, g1.lr]);
  assert.deepEqual([g1.lr, gridSize, g1.leaves.length, g1.minChild.length, g1.trees.length, lisaPerm], [0.05, 24, 2, 2, 6, 999]);
  assert.ok(g1.trees.includes(sel.g1_best.n_estimators) && g1.leaves.includes(sel.g1_best.num_leaves) && g1.minChild.includes(sel.g1_best.min_child_samples));
  assert.deepEqual([...new Set(Object.values(folds))].sort(), [0, 1, 2, 3, 4]);
  // 사건별 양성 수는 모형마다 같고(같은 학습 자료), 합 = model_meta n_pos
  assert.deepEqual(Object.keys(posByWave).sort(), meta.train_waves.map(String));
  for (const r of body) assert.equal(Number(r[col('pos')]), posByWave[r[col('held_wave')]], r.join(','));
  assert.equal(posTotal, meta.n_pos);
  assert.equal(share2022, '97.6');
  assert.deepEqual([small.n_p4_total, small.n_cells_shown, small.n_dong_public, rain.gauges_used], [207142, 12184, 384, 47]);
  assert.equal(rainPresets.p2022.gauges_used, rain.gauges_used);
  assert.deepEqual([moran.resid.I.toFixed(3), moran.resid.p.toFixed(3)], ['0.084', '0.062']);
  assert.equal(kma.grids.length, 32);
  // 쓰임마다 그 주제 글에 실제로 있다(빈 허용이 아니다)
  for (const [id, r, src] of RESULT_USES) {
    r.lastIndex = 0;
    assert.ok(r.test(lines(TOPICS[id]).join('\n')), `${id}: ${r} (${src})`);
  }
});

test('fixed explanatory values agree with the settings and data files that hold them', () => {
  assert.equal(tomlValue('project', 'crs'), 'EPSG:5179');
  assert.equal(tomlValue('grid', 'cell_m'), 100);
  assert.equal(tomlValue('course', 'rain_fixed_mm'), 60);
  assert.deepEqual(tomlValue('course', 'budgets'), [0.05, 0.1, 0.2]);
  assert.equal(tomlValue('course', 'slope_clip_q'), 0.99);
  assert.equal(tomlValue('course', 'claim_gu_2022').length, 6);
  assert.equal(tomlValue('events.test', 'name'), '2025년 8월 13일 호우');
  assert.deepEqual(meta.train_waves, [2020, 2022, 2023, 2024]);
  assert.equal(meta.features.length, 7);
  assert.ok(kma.note.includes('5 km 격자'), kma.note);
  // 동 지표 카드 7개(이름 = 주제 풀이 줄의 나열, 화면 표지 "(P4)"만 뺀다)
  const cards = indicators.cards.map((c) => c.name.replace('(P4)', ''));
  assert.equal(cards.length, 7);
  assert.equal(TOPICS['topic-index'].done[6], `동 지표 카드 ${cards.length}개: ${cards.join(' · ')}`);
});

test('numbers: after removing box numbers, every number token is an allowed use (result values read from the files, fixed values with a source)', () => {
  for (const id of IDS) {
    for (const line of lines(TOPICS[id])) assert.deepEqual(numberTokens(line), [], `${id}: numbers outside the allowed uses in ${line}`);
  }
  // 검사 자체: 파일과 다른 결과 수치·허용 밖 쓰임은 남는다
  assert.deepEqual(numberTokens('교차검증 맞힐 확률 0.7100(기준 통계 모형 0.6768)'), ['0.7100', '0.6768']);
  assert.deepEqual(numberTokens('결정 나무 300개, 학습률 0.05 · 필지 × 연도 828,000행(기록 9,094행)'), ['300', '0.05', '828,000', '9,094']);
  assert.deepEqual(numberTokens('강우량계 48곳 · 순열 9999회 · 학습 기록의 97.5%가 2022년 한 사건'), ['48', '9999', '97.5']);
  assert.deepEqual(numberTokens('상위 25% · 상위 15% · 입력 8개 · 조건 5개 · 1시간 · 80mm · 200m · 2026년 · ⑤-2'), ['15', '8', '5', '1', '80', '200', '2026']);
  assert.deepEqual(numberTokens('도형 안이면 1, 밖이면 0 · 서울 평균 = 1 · 구 평균 = 1.5'), ['1.5']);
  assert.deepEqual(numberTokens('2020–2024년 학습 · 2025년 8월 13일 · 2010·2011년 · 5% 미만 · 5·10·20%'), []);
});

test('see links: a box-numbered label names a box that exists in that section; every label is a box link', () => {
  const html = { s7: s7Html({}, undefined), s8: s8Html({}), s5: s5Html({}), s9: s9Html({}), s6: s6Html() };
  let n = 0;
  for (const id of IDS) {
    for (const { label, href } of TOPICS[id].see) {
      const no = /^([①-⑧]-\d+)/.exec(label)?.[1];
      assert.ok(no, `${id}: ${label}`);
      const sec = href.slice(1);
      assert.ok(Object.hasOwn(html, sec), `${label} → ${href}`);
      assert.ok(html[sec].includes(`data-slide="${no}"`), `${label}: no box ${no} in ${href}`);
      n += 1;
    }
  }
  assert.equal(n, 13);
  // 줄 안 상자 번호(③-6 꼴)도 있는 상자
  const all = { ...html };
  for (const id of IDS) {
    for (const line of lines(TOPICS[id])) {
      for (const [no] of line.matchAll(/[③-⑦]-\d+/g)) {
        const sec = { '③': 's7', '④': 's8', '⑤': 's5', '⑥': 's9', '⑦': 's6' }[no[0]];
        assert.ok(all[sec].includes(`data-slide="${no}"`), `${id}: ${no} in ${line}`);
      }
    }
  }
});

test('topicButtonHtml: the shared button form; unknown topic throws; text escaped', () => {
  assert.equal(topicButtonHtml('topic-ai', 'AI 학습'),
    '<button type="button" class="topic-btn" data-term="topic-ai" aria-haspopup="dialog">AI 학습</button>');
  assert.equal(topicButtonHtml('topic-data', 'a<b'), '<button type="button" class="topic-btn" data-term="topic-data" aria-haspopup="dialog">a&lt;b</button>');
  assert.throws(() => topicButtonHtml('auc', '맞힐 확률'), RangeError);
  assert.throws(() => topicButtonHtml('toString', 'x'), RangeError);
});
