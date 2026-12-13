// 점검 순위 산정 흐름도(설명 Task 4, 설계 docs/superpowers/specs/2026-12-12-explain-rank-design.md 5.3. 정의 문구는 계획 우선).
// 같은 6단계를 두 곳에 그린다: 담당자 탭 사용 시점 아래 접힌 상자(index.html #s3-how, view_panel.js가 채운다. 구역 카드 산정 근거 줄의
// "산정 방법 보기" 단추가 연다)와 서비스 소개·검증 탭 ③-7(view_evidence.s7Html). 단계 li의 표지(data-flow-step)는 자리마다 앞머리
// s3·s7을 달아 smoke가 자리별로 센다.
// 문구 규칙(계획 Global Constraints): 명사형 개조식(isFormalLine), 내부 용어·"SHAP"·"때문" 없음, "침수 확률"은 "침수 확률 아님" 꼴만.
// 1단계 지표 이름은 ③-6 변수 선정 근거(S7_VARS)와 같은 이름이고 정의는 전문 용어 없이 한 구절이다(지형 자료 이름·변환 이름을 쓰지 않는다).
// 사실 근거: 모형 = 필지 단위 LightGBM, 2020–2024년 서울시 침수흔적도 기록 학습, 강우 단조 증가 제약과 강우 | 고정 조건 6개 상호작용 분리
// (models.py: monotone_constraints [1, 0 …], interaction_constraints [[강우], [고정 조건 6개]]), 구역 값 = 구역 필지 예측값 평균 ÷ 서울 전체
// 평균(60mm 같은 비), 공개 구역 = 반지하 주택 5곳 이상, 단계 = 반지하 주택 누적 5·10·20%(tiers.js), 동 표지(65세 이상·기초수급 비율)는 순위 밖.
// "×1 = 조건 몫이 모두 구 평균인 경우"는 구역 카드 색 근거(조건 6개 몫)의 0선과 같은 말이다. 곱 = exp(Σ조건 몫 + 강우 몫)이라(계획 Global
// Constraints, 조건 몫은 60mm 같은 비에서 계산) 곱 설명에 강우 몫(강우 시나리오 적용 시)을 함께 적는다(검토 Important 1).
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/flow.test.js).
import { esc } from './tablehtml.js';

const step = (title, lines) => Object.freeze({ title, lines: Object.freeze(lines) });

/** 흐름도 6단계(계산 순서). 단계마다 제목 한 줄 + 개조식 줄. */
export const FLOW_STEPS = Object.freeze([
  step('입력: 필지마다 조건 7개(강우 1개 + 고정 조건 6개)', [
    '1시간 최대 강우: 그해 기록 기간 최대 1시간 강우(서울시 강우량계 47곳 값으로 추정)',
    '상대 고도: 건물·나무를 지운 지형 자료로 잰 주변 500m 대비 높낮이',
    '경사: 지형 자료로 잰 100m 구역 평균 땅 기울기',
    '사용승인 연도: 건물이 사용 승인을 받은 해(건축물대장)',
    '지상 층수: 땅 위 층 수(건축물대장)',
    '세대 수: 건물 전체 세대 수(건축물대장), 큰 값 차이를 줄여 반영',
    '2010·2011년 침수흔적 거리: 가장 가까운 2010·2011년 침수흔적까지 거리',
  ]),
  step('결합: AI 모형 학습', [
    '사람이 정한 가중치 합 아님',
    'AI 모형(LightGBM)이 2020–2024년 서울시 침수흔적도 기록과 조건 7개의 연관을 학습해 결합',
    '모형 구조 = 강우 부분 + 고정 조건 6개 부분(고정 조건끼리는 영향이 섞일 수 있음)',
    '강우가 늘면 예측값이 줄지 않게 제약',
    '기록과의 연관, 원인 아님',
  ]),
  step('필지 예측값', [
    '반지하 주택이 있는 필지마다 예측값(0–1) 계산',
    '침수 확률 아님 · 필지 단위 값 비공개',
  ]),
  step('100m 구역 값', [
    '구역 값 = 구역 안 반지하 주택 필지의 예측값 평균 ÷ 서울 전체 평균(60mm 같은 비)',
    '반지하 주택 5곳 이상 구역만 표시(반지하 주택 30곳 이상인 동)',
  ]),
  step('구 안 순위', [
    '같은 구 안 100m 구역을 구역 값 큰 순으로 줄 세움',
    '기본 = 구 전체 60mm 같은 비 → 구역 차이는 고정 조건 6개에서만 생김',
    '강우 시나리오 적용 시 구역별 강우도 반영',
    '조건 몫(×배) = 구역 값을 고정 조건 6개로 나눠 본 값, 조건끼리 영향이 섞인 몫 포함',
    '×1 = 조건 몫이 모두 구 평균인 경우 · 조건 6개 몫과 강우 몫(강우 시나리오 적용 시)을 모두 곱하면 그 경우 대비 구역 값',
  ]),
  step('점검 단계', [
    '구 안 순위대로 반지하 주택 수를 누적해 5·10·20%에서 최우선·우선·차순위로 나눔, 나머지는 그 외',
    '65세 이상·기초수급 비율은 순위에 넣지 않음(동 단위 표지로만 표시)',
  ]),
]);

/** 흐름도를 그리는 자리(앞머리): 담당자 탭 접힌 상자 s3, 소개·검증 탭 ③-7 s7. */
export const FLOW_PREFIXES = Object.freeze(['s3', 's7']);

/**
 * 흐름도 HTML: <ol class="flow"> 안에 단계마다 li(data-flow-step="{prefix}-{n}", n = 1–6) = 제목(h3) + 줄 목록. 글자는 이스케이프한다.
 * @param {'s3'|'s7'} prefix 그리는 자리(FLOW_PREFIXES). 다른 값이면 RangeError(같은 쪽에 같은 표지가 두 번 생기지 않게)
 * @returns {string}
 */
export function flowHtml(prefix) {
  if (!FLOW_PREFIXES.includes(prefix)) throw new RangeError(`flowHtml: unknown prefix ${prefix}`);
  const li = (s, i) => `<li class="flow-step" data-flow-step="${prefix}-${i + 1}"><h3 class="flow-title">${esc(s.title)}</h3>`
    + `<ul class="flow-lines">${s.lines.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></li>`;
  return `<ol class="flow">${FLOW_STEPS.map(li).join('')}</ol>`;
}
