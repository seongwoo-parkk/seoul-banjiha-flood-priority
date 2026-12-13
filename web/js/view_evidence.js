// 발표용 분석 절(서비스 소개·검증 탭) ③ 지표(#s7) · ④ 공간분석(#s8) · ⑤ 예측·검증(#s5) · ⑥ 강우 시나리오 분석(#s9)
// · ⑦ 한계·시사점(#s6).
// - 절에 처음 들어갈 때(main.js render) initEvidence가 그 절의 evidence 파일을 한 번만 받아 [data-ev-body] 자리를 채운다
//   (⑥은 evidence 밖 생성물 rain_rate.json도 받는다, 예보 Task 6).
//   파일이 404면 그 자리에 "자료를 불러오지 못했습니다."(PLACEHOLDER)를 둔다. 그 밖의 적재 실패(서버 오류·네트워크·깨진 JSON)는 절 안에 한 줄로 적고
//   다음 방문 때 다시 받는다. 그리기 오류(코드 결함)는 거부된 Promise로 돌려준다(main.js → renderFailed). ⑦은 받는 파일이 없다
// - 12-06 발표형 개편(설계 docs/superpowers/specs/2026-12-06-intro-slides-design.md): 절은 상자(slide) 쌓기다. 상자 = 제목 줄 +
//   본문(표·그림·카드·목록) + 해설(보는 법·의미). 첫 상자는 한계(slide-limit), 둘째는 핵심(slide-key). 넓은 화면은 두 열(main.css)
// - 화면 고정 문장은 명사형 개조식(마침표 없음, '다'·'요'로 끝나지 않음: isSlideLine). 결과 파일 문장(표 주석·그림 설명·
//   e2 선택 판정·e3 주석)은 "~다." 체로 상자 안 "자료 주석" 접힘(<details class="slide-raw">)에 둔다(문장마다 labels.noteLabel 화면 문장, 후속 수정 G5)
// - 해설 "의미"의 수치는 결과 파일 값에서 계산한다(validityMean 등). 자료가 모자라면 그 줄을 뺀다(빈 배열)
// - 절 HTML은 순수 함수(s7Html·s8Html·s5Html·s9Html·s6Html)가 문자열로 만든다. 자료에서 온 글자는 모두 이스케이프한다(tablehtml.esc)
// - evidence 표는 모두 <figure class="ev-table" data-ev="<절 id>">로 감싼다. smoke는 data-ev="s7"처럼 절별로 센다
//   (문서 전체의 <table을 세면 #s3 순위표까지 잡힌다). 그림·지표 카드·곡선·판정 표에는 data-ev를 달지 않는다
// - ⑤는 상자마다 핵심 표 하나만 펼치고 나머지는 <details class="ev-fold">로 접는다(10분 시연). 접힌 표도 DOM에 있다
// - 화면에서는 LISA에서 빠진 동을 '섬' 대신 '이웃 없는 동'으로 쓴다(screenText). 자료 파일 문구는 바꾸지 않는다
// - ORACLE 상한은 maup 표처럼 포착률 옆에 값으로만 둔다. ORACLE 대비 비율을 보이려면 무작위 보정((cap − b) ÷ (ORACLE − b), b = 점검 비율)을 쓴다
// - 화면 v3 Task 5(설계 2026-12-06-screen-v3-design.md 6.7): 화면 글에 내부 약어(G1·L1·L0·I1·H2024·FLQ_서울60·P4 …)를 쓰지 않는다.
//   고정 문장은 화면 표기로 쓰고, 표 제목·열 이름·순위 칸·그림 설명·지표 카드(접힌 시점·출처 포함)는 labels.js 대응표(정확 일치)로 바꾼다.
//   접힌 자료 주석·판정 문장도 문장 단위 대응표(NOTE_LABELS)로 내부 코드 없이 보인다(후속 수정 G5). 채점 기준 기법 이름(AUC·SHAP·LISA·Moran's I·MAUP·순열 중요도)은
//   원래 있던 상자 제목·표 제목에 괄호로 남긴다(수정 1회차 판정 R1). 입력 (a)·(b)는 문장에서 "구 전체 60mm 균일"·"2025년 실제 강우",
//   표 머리에서 "60mm 균일"·"실제 강우"로, 곡선 면적은 "포착 곡선 면적"으로 쓴다(판정 R2)
// - 그림 5개(PNG) 바로 위에 "그림 색" 줄을 단다(FIG_GUIDE, fig-key. 최종 검토 B2: 색 뜻을 그림보다 먼저 읽게). 파랑이 낮음·과대 예측 쪽인
//   그림은 그 줄을 맨 앞에 굵게 두고 담당자 탭 파랑(점검 순위)과 뜻이 다르다고 적는다. 그림 색은 그대로 두고(12-07 사용자 결정), 그림 안
//   글자는 Part 1 잔여 R5에서 화면 표기로 다시 그려(src/floodrisk/course/figures.py) 그림 아래 "그림 안 약어" 줄을 뺐다
// - 최종 검토(12-07) 문구: 불리한 결과(은평구·합계 포착 곡선 면적, 상위 5% 이력 순서, 필지 AUC)를 핵심·해설 줄에 함께 적고, 화면의 "칸"은
//   구·호우 칸만 뜻하며(100m 격자 = 100m 구역), 흔적 거리 변수 이름은 "2010·2011년 침수흔적 거리" 하나다
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/view_evidence.test.js, F9 S5_TABLE_COUNT).
import { esc, tableHtml } from './tablehtml.js';
import { termLabel, titleLabel, noteLabel } from './labels.js';
import { binLabel, ratePct, ratePctMax } from './forecast.js';
import { isContractRecord, MASK_RANGE, MASKED, MASKED_LABEL } from './format.js';
import { flowHtml } from './flow.js';

export const PLACEHOLDER = '자료를 불러오지 못했습니다.';

/** 발표형 개조식 한 줄인가: 비어 있지 않고, 마침표로 끝나지 않고, '다'·'요'(뒤 닫는 괄호 하나 허용)로 끝나지 않는다. */
export function isSlideLine(s) {
  const t = String(s ?? '').trim();
  return t.length > 0 && !/[.。]$/.test(t) && !/(다|요)\)?$/.test(t);
}

/**
 * 새 화면 문구의 공용 문체 검사(설명 계획 Global Constraints, Task 2·3·4·6·6b 시험이 함께 쓴다): isSlideLine이고 "?"가 없고,
 * 줄과 가운뎃점(·)으로 나눈 구절 끝이 나·까·죠·요·해요·거예요(묻는 말·구어체)가 아니다. 예: "무엇을 돕나"·"누구를 위해요"·"맞나?" 거부
 */
export function isFormalLine(s) {
  const t = String(s ?? '').trim();
  return isSlideLine(t) && !/[?？]/.test(t) && t.split('·').every((p) => !/(나|까|죠|요|해요|거예요)$/.test(p.trim()));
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
  '입지 민감도(설명 지표): 서울 전체에 1시간 최대 강우 60mm를 같게 넣었을 때 지형·건축물·과거 침수흔적 조건만으로 본 동의 상대 위험(서울 평균 = 1)',
  '구 안 상대 위험(실제 강우): 2025년 표본 밖 검증에서 무작위보다 나은 순위 지표',
]);
// ③-6 변수 선정 근거(화면 v3 Task 8, 설계 6.8: 설계 기록 그대로). 출처 — docs/decisions.md D16·D5(강우 = 사건 창(그해 기록 날짜
// 최소−1일 ~ 최대+1일) 안 최대 60분 강우, 강우량계 47개소 IDW), D7(FABDEM: 도심 DSM은 건물 높이가 섞여 상대고도(저지대 판정)를 왜곡),
// D17(분석 질문: 물리 조건(강우·지형) 통제 + 건물 변수), D18(Horn 경사 → 상대고도와 같은 100m 셀 면적가중 평균, 상대고도와 상관 −0.015),
// 과제 설계안 v3 E2(특성 7개: 강우·상대 고도·경사·연식·지하 층수·지상 층수·세대 수), v4 0장 표 '특성' 행(지하 층수 제외 98.8%가 1,
// 세대 수 log1p, 경사 99백분위 절단, 2010–11 침수흔적 거리 추가: 층 안 AUC 0.670 → 0.702, 14층 중 13층. 수치는 2020–2024 학습 사건의
// 구 단위 겹밖 예측, 강우 60mm 고정, 설정 선택 전 단계: review2 d_feats_out.txt base7 0.67 → +hist1011 0.702, 13 of 14). 층 = 구·호우 칸,
// IDW·DSM은 풀어 쓴다(설계 6.7). 출처 표시는 ⑧ 참고문헌에 항목이 있는 둘만(S7_VARS_SRC, refs.js).
// 최종 검토 C21: 출발점의 패널 이름은 공개 README의 이름(필지 × 사건 패널, scripts/panel)으로 쓴다
export const S7_VARS_LEAD = Object.freeze([
  '출발점: 필지 × 사건 패널(scripts/panel)의 물리 조건(강우·지형) + 건물 변수 구성 → 강우 1개, 지형 2개(상대 고도, 경사), 건물 4개(사용승인 연도, 지하 층수, 지상 층수, 세대 수)',
  '조정(2026-11-28, 2020–24년 구 단위 교차검증 근거): 지하 층수 제외(98.8%가 지하 1층 → 정보 거의 없음), 세대 수 로그 변환, 경사 99백분위 절단, 2010·2011년 침수흔적 거리 추가',
]);
/** 모형 변수 7개 [변수, 고른 이유]. 변수 이름 = 화면 표기(설계 6.7: rain60 → 1시간 최대 강우). */
export const S7_VARS = Object.freeze([
  ['1시간 최대 강우', '물리 조건(강우) · 사건 창(그해 침수 기록 날짜 범위 ±1일) 안 최대 60분 강우, 서울시 강우량계 47개소 값의 거리 역가중 보간'],
  ['상대 고도', '물리 조건(지형) · 저지대 판정 · 지형 자료 = 건물·수목을 지운 FABDEM(건물 높이가 섞인 표면 고도 자료는 도심에서 상대 고도를 왜곡)'],
  ['경사', '물리 조건(지형) · Horn 방법 경사를 상대 고도와 같은 100m 척도로 평균 · 상대 고도와 상관 −0.015(서로 다른 정보) · 조정 때 99백분위 절단'],
  ['사용승인 연도', '건물 변수(연식) · 출발점 구성 그대로'],
  ['지상 층수', '건물 변수 · 출발점 구성 그대로'],
  ['세대 수', '건물 변수 · 출발점 구성 그대로, 조정 때 로그 변환'],
  ['2010·2011년 침수흔적 거리', '조정 때 추가 · 2020–24년 교차검증(강우 60mm 고정)의 구·호우 칸 안 맞힐 확률(AUC) 평균 0.670 → 0.702(구·호우 칸 14개 중 13개에서 높아짐, 설정 선택 전 단계 값)'],
].map(Object.freeze));
// 변수 → ⑧ 참고문헌 링크 글자(refs.js 방법 묶음: Hawker et al. 2022 = FABDEM, Horn 1981 = 경사 계산 방법)
const S7_VARS_SRC = Object.freeze({ '상대 고도': '⑧ Hawker et al., 2022', 경사: '⑧ Horn, 1981' });
// 한계 2줄(설계 6.8, 한계 11과 같은 성격). 상자 안에 펼쳐 둔다
export const S7_VARS_LIMITS = Object.freeze([
  '변수 묶음 = 문헌 체계 검토가 아니라 패널 설계와 교차검증 성능으로 정함',
  '2010·2011년 침수흔적 거리 추가와 모형 비교에 같은 교차검증 사용',
]);
// ③-7 점검 순위 산정 흐름도(설명 Task 4, flow.js)의 보는 법. 같은 흐름도가 담당자 탭 사용 시점 아래 접힌 상자에도 있다
export const S7_FLOW_READ = Object.freeze([
  '번호 = 계산 순서(1–3 필지 단위, 4–6 100m 구역 단위)',
  '담당자 탭 점검 순위 화면의 접힌 상자(점검 순위 산정 방법)에도 같은 흐름도',
]);
// 감사 M-10(12-06): MAUP 표는 2022년·100m 구역도 비교하므로 범위를 잔차 등급·LISA로 좁히고, ±2 밖 동 수(resid_class 51개 중 24개)를 밝힌다
export const S8_LIMITS = Object.freeze([
  '잔차 등급·국지 공간 군집(LISA): 2025년 예보 9개 구의 동 단위 결과 · 공간 단위 문제(MAUP) 표는 2022년·100m 구역도 비교',
  '잔차 원값 비공개, 등급만 표시',
  '보정 예측 1건 이상인 동만 대상 → 표본 작음',
  '잔차 = 포아송 가정의 표준화 값, 51개 동 중 24개가 ±2 밖 → 동별 기록이 가정보다 크게 흩어짐',
]);
// Task 6 재검토(Important): 노트북 02 출력 그대로 한정한다 — 같은 사건·입력·순위(순위 방식 5개, 2022년은 4개) 18개 비교 모두 100m 칸
// 포착률이 높지만(18/18), 실제 기록 기준 상한도 높아 무작위 보정 상한 대비 비율이 100m 칸에서 높은 경우는 11/18(수업 대응 R4 우수 행과 같은 뜻).
// 수정 1회차: 단위 선택 근거 문구는 넣지 않는다(기록된 근거 = 설계 v4 0장 표 서비스 단위 행, 2022 겹밖. 18개 중 10개가 2025 비교라
// 이 줄 뒤에 두면 2025 시험이 단위를 고른 것처럼 읽힌다. 설계 v3 E2: 2025는 모형 선택에 쓰지 않음)
export const S8_MAUP = '상위 10% 포착률: 같은 사건·입력·순위 18개 비교 모두 100m 구역이 동보다 높음 · 실제 기록 기준 상한도 100m 구역이 높아 무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개(섞임, 노트북 02) → 어느 단위가 낫다고 단정하지 않음';
export const S8_LISA = "전역 공간 자기상관(Moran's I) 검정: 통계량 0.084 · 순열 999회 p 0.062 · 대상 49개 동(이웃 없는 동 2개 제외) → 잔차 군집 뚜렷하지 않음 → 국지 등급은 참고용";
export const S8_KEYS = Object.freeze([S8_MAUP, S8_LISA]);
// ④-3·④-4 의미의 해석 줄(최종 감사 12-13): 등급 표(resid_class·lisa_resid)에서 읽은 구별 분포. 수치는 시험이 실자료와 맞춘다
export const S8_RESID_MEAN = Object.freeze([
  '구별 분포: 과소 예측 15개 동 중 8개, 과대 예측 9개 동 중 4개가 은평구 → 은평구 안에서 2025년 기록이 예측보다 많은 동(응암1–3동, 역촌동, 신사1·2동, 증산동, 불광1동)과 적은 동(갈현1·2동, 불광2동, 대조동)으로 갈림',
  '잔차 = 구마다 예측 합을 기록 합에 맞춘 뒤의 값 → 구 사이 비교가 아니라 구 안 동 사이의 상대 차이 · 기록과의 연관, 원인 아님',
]);
export const S8_LISA_MEAN = '높음-높음 6개 동 = 은평구 응암1·2동, 신사1·2동, 증산동과 서대문구 북가좌2동(모두 ④-3 과소 예측 동) · 전역 검정 p 0.062 → 참고 수준';

export const S5_LIMITS = Object.freeze([
  '2025년 기록의 66%가 은평구에 집중 → 집계 방식에 따라 결론이 달라짐',
  '대응: 합계·평균·은평구 제외 세 가지 집계를 함께 제시',
]);
export const S5_L1 = '기준 통계 모형: 구별 평균 기준과 2022년 교차검증에서 AI 모형보다 많이 찾은 경우 있음';
// 핵심 결과 5줄. 2025년 판정(e1 claims)·모형 선택(e2 selection)과 맞는지는 시험이 실자료로 확인한다.
// 화면 v3 Task 5: 층(구 × 사건) = 구·호우 칸, AUC = 맞힐 확률(AUC). 판정 구 = 2025년 기록 20건 이상 구
// (config sign_min_records = 20, e1 by_gu의 구 5개. 수정 1회차 검토 5), 구 전체 같은 비 = 구 전체 60mm 균일(입력 (a))
// 최종 검토(12-07): C3 교차검증 값의 조건(강우 60mm 고정)과 평균 값(e2 선택 0.7055 대 0.6768), C1 같은 원문 주석이 함께 적으라는 불리한 결과
// (e1 summary 주석: 기록의 66%인 은평구에서 방향이 반대, 예보 9개 구 합계 포착 곡선 면적 G1 0.648 < L0 0.704. 은평구 100m 실제 강우 면적
// G1 0.580 · L0 0.691 · I1 0.704 = e1 by_gu), C14 기본 순위의 판정 구와 경사 지수 대비 구 수(e1 cell_a_L0), C4 단위 선택 화살표 삭제
// (단위는 2022 교차검증으로 정함, 설계 v4 0장. 2025는 모형·단위 선택에 쓰지 않음)
export const S5_KEYS = Object.freeze([
  'AI 모형: 2020–2024년 교차검증(강우 60mm 고정)에서 기준 통계 모형보다 구·호우 칸 안 맞힐 확률(AUC) 평균 높음(0.7055 대 0.6768, 구·호우 칸 14개 중 13개)',
  '100m 구역 + 2025년 8월 13일 실제 강우: 2025년 기록 20건 이상 구 5개 중 4–5개에서 무작위, 경사 지수, 경사·흔적 거리 지수보다 많이 찾음'
    + ' · 기록의 66%인 은평구에서는 두 지수가 앞섬(포착 곡선 면적 경사 지수 0.691, 경사·흔적 거리 지수 0.704 > AI 모형 0.580)'
    + ' · 예보 9개 구 합계(기록 가중, 계산에 든 구 8개) 포착 곡선 면적은 경사 지수 0.704 > AI 모형 0.648',
  '담당자 탭 기본 순위(100m 구역, 구 전체 60mm 균일): 2025년 기록 20건 이상 구 5개 기준 무작위, 경사·흔적 거리 지수보다 많이 찾음, 경사 지수와는 구별 안 됨(높은 구 2 · 낮은 구 3)',
  '동 단위 + 구 전체 60mm 균일: 무작위와도 구별 안 됨',
  S5_L1,
]);
// ⑤ 용어 상자(설계 6.7 핵심 8줄). 정의: models.py score_L0(−경사)·score_I1(경사·2010–11 흔적 거리 순위 합의 반대)·
// AdditiveGBM(additive=True: 강우 단조 증가, 강우와 정적 조건 상호작용 없음)·AdditiveLogit, e1 H2024(2020–24 기록 사건 수)
export const S5_TERMS = Object.freeze([
  'AI 모형 = 서비스 순위를 만드는 기계학습 모형(LightGBM) · 강우가 늘면 예측이 줄지 않게 제약',
  '기준 통계 모형 = 조건별 효과를 더하는 로지스틱 회귀, AI 모형과 비교하는 기준',
  '경사 지수 = 땅이 평탄할수록 앞에 두는 단순 순서',
  '경사·흔적 거리 지수 = 평탄하고 2010·2011년 침수흔적에 가까울수록 앞에 두는 단순 순서',
  '2020–24 기록 이력 = 2020–2024년 침수 기록이 있던 사건 수가 많은 곳부터 매긴 순서',
  '맞힐 확률(AUC) = 기록 있는 필지와 없는 필지를 하나씩 뽑을 때 기록 있는 쪽을 앞에 둘 확률(0.5 = 무작위, 1 = 완벽)',
  '포착률 = 구 안에서 순위대로 반지하 주택 일부(상위 5·10·20%)를 점검할 때 찾는 기록 비율',
  '점수 기여도(SHAP) = 특성 하나가 예측 점수를 올리거나 내린 크기',
]);
// 검증 설계 [항목, 값]. 값은 명사형 꼬리표
export const S5_DESIGN_ITEMS = Object.freeze([
  ['예측 대상', '반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부'],
  ['학습 자료', '침수흔적 안 반지하 주택 9,094곳(2020–2024 연도별 합, 97.6%가 2022년)'],
  ['모형 선택', '자치구 단위 5개 묶음 교차검증(공간 블록)으로 AI 모형 설정 24개 중 하나 선택'],
  ['시험', '학습에 쓰지 않은 2025년 8월 13일 호우(시간 밖)'],
  ['비교 기준', '기준 통계 모형(가법 로지스틱), 단순 지수(경사 지수, 경사·흔적 거리 지수, 2020–24 기록 이력), 무작위 순서'],
].map(Object.freeze));
// e2 event_out(뺀 사건 2022): L1 서울 전체 AUC 0.1443, G1 0.6617, I1 0.7166, 층 안 AUC 평균(60mm) 0.6104–0.6623은 순위 방식 6개
// (L0 0.6246 · I1 0.653 · H1011d 0.6284 · L1 0.6623 · G1 0.629 · G2 0.6104) 전체의 범위(수정 2회차: 대상·조건을 문장에 밝힌다).
// 최종 검토 C18: 같은 시험의 G2 서울 전체 AUC 0.4749(e2 event_out, 주석 "G2 0.475")도 무작위보다 낮다
export const S5_EVENT_ITEMS = Object.freeze([
  '2022년 제외 학습: 기준 통계 모형의 2022년 서울 전체 맞힐 확률(AUC) 0.144 = 무작위(0.5)보다 낮음(작은 사건에서 배운 강우 효과가 뒤집힘), 강우를 60mm로 고정한 구·호우 칸 안 맞힐 확률(AUC) 평균은 기준 통계 모형을 포함한 순위 방식 6개 모두 0.61–0.66',
  '같은 시험의 AI 모형 서울 전체 맞힐 확률 0.662도 경사·흔적 거리 지수(0.717)보다 낮음 · 제약 없는 AI 모형 0.475도 무작위보다 낮음',
]);
export const S5_GRID = 'AI 모형 설정 24개 모두 기준 통계 모형보다 높음 → 설정 선택의 낙관이 결론을 바꾸지 않음';
export const S5_H2024 = '2020–24 기록 이력: 2022년 기록을 포함하므로 2022년 검증에서 제외';
// 최종 검토(12-06): 비교 대상(H2024 = 2020–24 기록 이력)과 "같은 점검 규모" 한정어를 줄마다 밝힌다.
// 최종 검토 C5(12-07): 100m 구역 합계의 상위 5%는 이력 순서가 앞선다(e1 summary cap05: H2024 0.1766 대 G1 0.1705(60mm 균일)·0.1477(실제 강우))
export const S5_HIST = Object.freeze([
  '동 단위(기록 가중 합계, 같은 점검 규모): 과거 이력 순서(2020–24 기록 이력)가 AI 순서와 비슷하거나 나음',
  '100m 구역 단위(기록 가중 합계, 같은 점검 규모): 상위 10·20%와 포착 곡선 면적에서 AI 순서가 2020–24 기록 이력보다 많이 찾음'
    + ' · 상위 5%는 2020–24 기록 이력이 앞섬(0.177 대 AI 순서 0.171·0.148, 60mm 균일·실제 강우)',
]);
export const S9_LIMITS = Object.freeze([
  '강우 시나리오 분석 = 2025년 결과를 본 뒤 정리한 것, 은평구가 2025년 기록의 66% 차지',
  '시간당 80mm 초과 학습 기록 = 2022년 한 사건뿐 → 그 이상 강우의 효과 불확실',
]);
// 최종 검토 C15·C6(12-07): 동 단위 줄은 2022년 집계(e2 capture_2022_summary 전체 13개 구 평균)와 반대인 남부 6개 구(포착 곡선 면적 G1 실제 강우
// 0.582 < 60mm 고정 0.5983)를 함께, 100m 구역 줄은 집계마다 방향이 다름을 적는다(상위 10%: e1 summary G1 (b)/(a) 합계 0.2632/0.302,
// 평균 0.2793/0.205, 은평구 제외 합계 0.44/0.2266, e2 2022 100m 구 평균 실제 강우 0.2276 < 60mm 고정 0.2351)
export const S9_DONG = '동 단위: 실제 강우를 넣은 순위가 2022년(13개 구 평균)·2025년 모두 균일 강우보다 많이 찾음 · 2022년 남부 6개 구(가구 신청 기록)는 반대(포착 곡선 면적 실제 강우 0.582 < 균일 0.598)';
export const S9_CELL = '100m 구역: 실제 강우 순위가 균일 강우보다 많이 찾는지는 집계에 따라 다름(상위 10% · 2025년 합계 0.263 < 0.302, 평균 0.279 > 0.205, 은평구 제외 0.440 > 0.227 · 2022년 구 평균 0.228 < 0.235)';
// 판정 F9-1: e7 uniform_invariance 실측(60↔100 최솟값 0.9976). 감사 M-1(12-06): 0.997은 표의 두 비교(40↔80, 60↔100)에서만 성립한다
export const S9_MEANING = Object.freeze([
  '구 전체에 같은 비 → 구 안 순서 거의 그대로(표의 두 비교에서 순위상관 0.997 이상)',
  '담당자 탭 기본 순위 = 구 전체 60mm 균일 강우로 고정, 강우와 무관',
  // 예보 Task 7: 강우 분포는 가정만이 아니라 기상청 예보로도 들어온다(⑥-5)
  '강우 분포 = 담당자 탭 강우 시나리오 메뉴에서 고름(기상청 예보 · 예보 가정 · 과거 호우 재현 · 가상 강우 집중, ⑥-5)',
]);
// ⑥-5 기상청 예보 입력(예보 Task 7, 설계 docs/superpowers/specs/2026-12-07-forecast-backend-design.md 6.4). how = 본문(작동 방식), read·mean·limit = 해설.
// 사실 출처: 설계 3(단기예보 5km 격자·하루 8회 발표 + 10분, 30mm 이상 두 구간, 글피까지 1시간 간격, 공공누리 제1유형, 중기예보 강수확률·날씨만),
// 6.1(서버 = 격자별 최대 두 개 + 원문, 다음 발표까지 캐시, 키는 환경변수만), 6.2(IDW p = 2, 기존 표 보간, 실패 = 미적용 순위·다른 시나리오 무관),
// 6.7(권고 경계 30·50mm = 기상청 구간 경계, 제안 범위 10·20%는 단추로만, 같은 비 가정은 구 안 순서 거의 그대로). 코드 상수(격자 32개 = kma_grids.json,
// 묶음 16개, forecast.actionLevel, kma.parsePcp)와 맞는지는 tests/web/view_evidence.test.js가 본다. 한계 3줄 = 설계 6.4 그대로의 세 항목
export const S9_FORECAST = Object.freeze({
  how: Object.freeze([
    '자료 = 기상청 단기예보(5km 격자 1시간 강수량)·중기예보(4–7일 뒤 강수확률·날씨), 공공데이터포털 · 공공누리 제1유형(출처표시)',
    '받는 길 = 브라우저 → 이 사이트의 서버 함수(Cloudflare Pages Functions) → 기상청 · 인증키는 서버 비밀값에만 있고 화면 코드·응답에 없음',
    '단기예보 = 서울 서비스 구역을 덮는 격자 32개, 하루 8번 발표(02·05·08·11·14·17·20·23시, 발표 10분 뒤 제공) · 서버가 다음 발표까지 저장해 다시 씀',
    '서버가 넘기는 값 = 격자별 최대 1시간 강수량(앞으로 24시간 · 1시간 단위 예보가 있는 약 3일)과 예보 원문 · 중기예보는 4–7일 뒤 오전·오후 강수확률·날씨만',
    '브라우저 계산 = 100m 구역마다 격자 중심 32개에서 거리 제곱 역가중 보간 → 미리 계산한 강우별 값으로 구역 순위·점검 단계 다시 매김',
    '권고 단계 = 구를 덮는 예보 격자(구 안 100m 구역마다 가장 가까운 격자)의 최대 1시간 강수량 30mm 이상 사전 연락 권고(점검 범위 상위 10% 제안),'
      + ' 50mm 이상 사전 점검·연락 권고(상위 20% 제안) · 경계 30·50mm = 기상청 예보 구간 경계 · 제안 범위는 단추로만 적용',
    '예보를 받지 못하면 = 실패 안내 한 줄과 강우 미적용 순위, 다른 시나리오는 그대로',
  ]),
  // 최종 수정 G7: 소개·검증의 "강수확률"과 담당자 탭 "비 올 가능성"이 같은 값임을 한 줄로. 12-13: 메뉴 이름·순서는 담당자 탭 메뉴 그대로(기본 = 앞으로 3일)
  read: Object.freeze(['담당자 탭 강우 시나리오 = 기상청 예보 앞으로 3일(4–7일은 비 올 가능성) · 기상청 예보 앞으로 24시간 · 예보 가정(시연) 이틀 뒤 시간당 40·60mm',
    '강수확률 = 담당자 탭 "4–7일 뒤 비 올 가능성·날씨" 상자의 비 올 가능성(%)과 같은 값']),
  mean: Object.freeze([
    '예보를 넣은 순위 = 예보 강우에서의 점검 순서, 침수 예측 확률 아님',
    '예보 격자 5km → 구 안 강우 차이는 작고 구 사이 차이가 큼 · 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로, 바뀌는 것은 권고 단계·제안 점검 범위·강도 안내',
  ]),
  limit: Object.freeze([
    '정의 차이: 예보 = 5km 격자의 1시간 누적 강수량, 학습 강우 = 강우량계 10분 자료로 구한 60분 최대 → 같은 숫자라도 같은 비가 아님',
    '기상청 예보는 30mm 이상을 두 구간(30.0~50.0mm, 50.0mm 이상)으로만 줌 → 계산에는 각각 40mm·60mm로 바꿔 넣음(담당자 탭에 예보 원문 함께 표시)',
    '1시간 단위 예보는 약 3일까지 → 4–7일 뒤는 강수확률·날씨만 참고, 정량 예보 없음',
  ]),
});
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
  '구 전체 동일 강우: AI 순위가 단순 경사 지수와 구별되지 않거나 낮은 경우 있음(집계 방식에 따라 다름) · 100m 구역 + 실제 강우: 구별 평균·은평구 제외 기준에서 앞서지만 기록 가중 합계의 상위 20%와 포착 곡선 면적에서는 단순 지수가 앞섬',
  '2025년 검증의 실제 강우 창(8.13 00시–8.14 12시)은 학습 강우 창과 다름',
  'AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 사용',
  '가상 강우 집중, 색 구간, 점검 단계 비율(5·10·20%) 등 일부 설정값 = 문헌·자료 근거 없이 정한 값(목록은 README)',
  '정적 조건 사이 상호작용 = 정적 조건(강우 제외) 해석 귀속의 약 34%, 사용승인 연도의 효과는 한 방향이 아님',
  '건축물대장 = 2026년 10월 기준 → 멸실·공가 건물이 섞여 있을 수 있음',
  '기준 통계 모형(가법 로지스틱)이 구별 평균 기준과 2022년 교차검증에서 AI 모형보다 많이 찾은 경우 있음',
]);
export const IMPLICATIONS = Object.freeze([
  '구 단위 예보만으로는 구 안 순서 정보 없음 → 지형·건축물·과거 침수흔적 조건의 순위로 구 안 순서 보완',
  '동 단위(기록 가중 합계): AI 순서가 과거 이력 순서와 비슷하거나 낮음 · 100m 구역 단위(기록 가중 합계): 상위 10·20%와 포착 곡선 면적에서 이력 순서보다 많이 찾음 → 100m 구역 순위 산출(상위 5%는 이력 순서가 앞섬, 상한 대비 단위 비교는 섞임)',
  '이 순위: 기존 관리 대상(재해약자·동행파트너 매칭 가구, 침수방지시설 미설치 가구, 주거안전망시스템 현장조사 상위 등급 주택)을 대체하지 않음 → 그 밖의 구역 순서를 정하는 참고자료',
]);

// 고정 문장(global-constraints CRS_TEXT, web/index.html 바닥글 #crs와 같다)
export const CRS_TEXT = '좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)';

// 포착률 표의 보는 법(⑤ 100m 구역 포착 표, ⑥ 집계 3종 표)
export const PIVOT_READ = Object.freeze([
  '60mm 균일 = 구 전체 60mm 균일 강우, 실제 강우 = 2025년 8월 13일 실제 강우를 넣은 순위',
  '상위 5·10·20% = 구 안 단위를 순위대로 반지하 주택 누적 비율만큼 점검할 때 찾는 2025년 기록 비율',
  '포착 곡선 면적 = 포착 곡선 아래 면적(무작위 순서 0.5)',
  '순위 방식 = AI 모형, 기준 통계 모형, 경사 지수, 경사·흔적 거리 지수, 2020–24 기록 이력(뜻은 ⑤ 용어 상자)',
  '합계 = 구별 값을 기록 수로 가중한 값, 평균 = 기록이 있는 구의 단순 평균',
]);
// 최종 검토 C16: 판정 규칙(e1 판정 문장 "기준 4개", e1.py 판정 방법: 지수 대비는 같은 방향 구가 ceil(0.8 × 판정 구 수)개 이상,
// 무작위 대비는 p_perm < 0.05이고 + 부호 과반)
const MATRIX_READ = Object.freeze([
  '행 = 단위 × 강우 입력, 열 = 비교 기준',
  '무작위 대비 수치 = Z·순열 p, 두 지수 대비 수치 = 2025년 기록 20건 이상 구 5개 중 AI 모형이 높은 구·낮은 구 수',
  '판정: 두 지수 대비 = 구 5개 중 4개 이상에서 AI 모형이 높으면 더 많이 찾음, 무작위 대비 = 순열 p < 0.05이고 구 과반에서 무작위보다 높으면 더 많이 찾음',
  '판정 문장 = 아래 접힌 목록',
]);
// 최종 검토 C17: 예보 9개 구 합계는 기록이 있는 구 8개로 계산했다(e1 summary n_gu 8)
const CURVE_READ = Object.freeze([
  '가로축 = 구 안 단위를 순위대로 점검한 반지하 주택 누적 비율, 세로축 = 그때 찾은 2025년 기록 비율',
  '점선 대각선 = 무작위 순서, 선이 위에 있을수록 같은 점검량으로 더 많이 찾음',
  '집계 = 예보 9개 구 합계(기록 가중, 계산에 든 구 8개), 선에 마우스를 올리면 5·10·20% 값 표시',
]);

// 그림 5개의 해설 줄(화면 v3 Task 5, 12-07 사용자 결정 "그림은 그대로 두고 해설만"). 색 뜻은 각 PNG 안 범례·부제 그대로다.
// 그림 칸 안 목록(fig-key)에 둔다(수정 1회차 검토 4: 긴 표 뒤 보는 법에 두면 지도와 1,000px 넘게 떨어진다).
// color = "그림 색" 줄(그림 바로 위, 최종 검토 B2). 그림 바로 아래에 있던 "그림 안 약어" 줄은 Part 1 잔여 R5(12-07 사용자 결정 "그림 글자
// 다시 그리기")에서 그림 안 글자를 화면 표기로 다시 그려(src/floodrisk/course/figures.py) 풀어 줄 코드가 없어져 뺐다.
// alert = 이 그림의 파랑이 낮음·과대 예측 쪽: 첫 줄을 굵게(fig-alert) 하고 담당자 탭 파랑(점검 순위)과 뜻이 다르다고 적는다
export const FIG_BLUE_DIFF = '담당자 탭의 파랑(점검 순위)과 뜻이 다름';
export const FIG_GUIDE = Object.freeze({
  // 범례 "배(평균 = 1)": ≥ 3 진한 빨강 · 2–3 · 1.25–2 · 0.8–1.25 옅은 회색 · 0.5–0.8 · < 0.5 진한 파랑, 흰색 = 표시 안 함
  'e5_flq60.png': Object.freeze({ alert: true, color: Object.freeze([
    `그림 색: 파랑 = 서울 평균보다 낮음(진한 파랑 0.5배 미만) · ${FIG_BLUE_DIFF}`,
    '빨강 = 서울 평균보다 높음(진한 빨강 3배 이상), 옅은 회색 = 평균 수준(0.8–1.25배), 흰색 = 표시 안 함',
  ]) }),
  // 범례: 파랑 AI 모형 동 · 주황 AI 모형 100m 구역 · 같은 색 옅은 막대 실제 기록 기준 상한
  'e6_maup.png': Object.freeze({ alert: false, color: Object.freeze([
    '그림 색: 파랑 막대 = 동 단위, 주황 막대 = 100m 구역 단위, 같은 색 옅은 막대 = 실제 기록 기준 상한',
  ]) }),
  // 범례: 빨강 과소 예측(r > 2) · 옅은 회색 보통 · 파랑 과대 예측(r < −2) · 흰색 표시 안 함, 부제 "표준화한 잔차(r)", "회색 가는 선: 9개 구 밖"
  'e6_resid.png': Object.freeze({ alert: true, color: Object.freeze([
    `그림 색: 파랑 = 과대 예측(기록이 예측보다 적음) · ${FIG_BLUE_DIFF}`,
    '빨강 = 과소 예측(기록이 예측보다 많음), 옅은 회색 = 보통, 흰색 = 표시 안 함, 가는 회색 선 = 9개 구 밖',
  ]) }),
  // 범례: 진한 빨강 높음-높음 · 옅은 빨강 높음-낮음 · 옅은 파랑 낮음-높음 · 진한 파랑 낮음-낮음 · 옅은 회색 유의하지 않음 · 흰색 표시 안 함,
  // 부제 "회색 가는 선: 9개 구 밖"
  'e6_lisa.png': Object.freeze({ alert: true, color: Object.freeze([
    `그림 색: 파랑 = 잔차가 낮은 동(진한 파랑 낮음-낮음, 옅은 파랑 낮음-높음) · ${FIG_BLUE_DIFF}`,
    '빨강 = 잔차가 높은 동(진한 빨강 높음-높음, 옅은 빨강 높음-낮음), 옅은 회색 = 유의하지 않음, 흰색 = 표시 안 함, 가는 회색 선 = 9개 구 밖',
  ]) }),
  // 선 = 구간별 평균 점수 기여도, 띠 = 10–90백분위. 부제 "세로축: 왼쪽 강우 그림과 오른쪽 정적 조건 그림의 눈금이 다름"
  'e3_shap_main.png': Object.freeze({ alert: false, color: Object.freeze([
    '그림 색: 파란 선 = 특성 값 구간별 평균 점수 기여도, 옅은 파란 띠 = 구간 안 10–90백분위',
    '세로축 0보다 위 = 예측을 올리는 쪽, 아래 = 내리는 쪽 · 왼쪽 강우 그림과 오른쪽 정적 조건 그림은 눈금이 다름',
  ]) }),
});

const freezeTable = (t) => Object.freeze({ ...t, columns: Object.freeze(t.columns.map(Object.freeze)), rows: Object.freeze(t.rows.map(Object.freeze)) });

// ④ 공간분석 기법 표(열 기법·쓰임). 표 제목은 상자 제목("공간분석 기법")이 대신한다
export const S8_TECH = freezeTable({
  id: 'tech',
  columns: [{ key: 'tech', label: '기법' }, { key: 'use', label: '쓰임' }],
  rows: [
    { tech: '점-폴리곤 공간조인', use: '침수흔적 도형 안 반지하 주택 판정' },
    { tech: '반경 500m 이웃 상대고도', use: '주변보다 낮은 정도' },
    { tech: '2010·2011년 침수흔적 거리', use: '침수흔적 도형까지 최단 거리' },
    { tech: '100m 격자 집계', use: '구역 단위 순위' },
    { tech: '투영좌표계(EPSG:5179)', use: '거리·면적 계산' },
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
const CAPTURE_METRICS = Object.freeze([['cap05', '상위 5%'], ['cap10', '상위 10%'], ['cap20', '상위 20%'], ['aucc', '포착 곡선 면적']]);
const INPUTS = Object.freeze(['a', 'b']); // e1 입력 꼬리표 '(a) …'·'(b) …'의 머리 글자
// 입력의 화면 표기(수정 1회차 판정 R2): 표 머리는 짧게, 문장은 길게. 짧은 표기는 PIVOT_READ[0]이 정의한다
const INPUT_SHORT = Object.freeze({ a: '60mm 균일', b: '실제 강우' });
const INPUT_LONG = Object.freeze({ a: '구 전체 60mm 균일', b: '2025년 실제 강우' });
const inputOf = (s) => /^\(([ab])\)/.exec(String(s ?? ''))?.[1] ?? null;
const finiteOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const rowsOf = (t) => (Array.isArray(t?.rows) ? t.rows : []);

/**
 * e1 summary 행 → 한 단위('100m 칸' 또는 '동')의 포착률 표. 행 = 범위 × 순위 방식(기본 3 × 5 = 15행, 범위 순서가 먼저),
 * 열 = 범위, 순위 방식, 60mm 균일((a)) 상위 5%·10%·20%·포착 곡선 면적, 실제 강우((b)) 같은 넷. 범위 꼬리표는 그 범위·단위 행의
 * 구 수가 하나로 같을 때 scopeLabel로 붙인다. 없는 조합은 빈 칸(null)이다. 열 key는 a_·b_ 그대로다.
 * @returns {{columns: {key: string, label: string}[], rows: object[]}}
 */
export function pivotCapture(rows, unit, scopes = CAPTURE_SCOPES, rankers = CAPTURE_RANKERS) {
  const src = (Array.isArray(rows) ? rows : []).filter((r) => r?.unit === unit);
  const columns = [{ key: 'scope', label: '범위' }, { key: 'ranker', label: '순위 방식' },
    ...INPUTS.flatMap((i) => CAPTURE_METRICS.map(([m, lab]) => ({ key: `${i}_${m}`, label: `${INPUT_SHORT[i]} ${lab}` })))];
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

/**
 * ⑥ e7 rain_ratio 표의 75·80·85mm 중앙값 줄(소수 2자리). 세 행 중 하나라도 없으면 null.
 * 85mm는 학습 기록이 드문 80mm 초과라 불확실 단서를 붙인다(최종 검토 C19, ratioMean과 같은 기준 UNCERTAIN_ABOVE_MM)
 */
export function rainRatioText(t) {
  const v = [75, 80, 85].map((r) => finiteOrNull(rowsOf(t).find((x) => x?.r === r)?.median));
  if (v.some((x) => x === null)) return null;
  return `구 전체 강우 60mm → 75·80·85mm: 100m 구역 지수 중앙값 60mm 값의 ${v.map((x) => x.toFixed(2)).join('·')}배(${UNCERTAIN_ABOVE_MM}mm 초과는 불확실)`;
}

// ---- 해설 "의미" 도우미: 결과 파일 값에서 줄을 만든다. 자료가 모자라면 빈 배열 ----

// 음수 표기는 U+2212(−). 화면 숫자 줄에서 붙임표(-)와 섞이지 않게(최종 검토 C8)
const signed = (x, digits) => (x < 0 ? `−${(-x).toFixed(digits)}` : x.toFixed(digits));

/**
 * ③ 지표 타당성: |ρ|가 가장 큰 동 특성. 그 특성이 동 평균 경사(모형 입력)이고 음의 상관이면 구성상 예상되는 결과라는 줄을 더한다
 * (노트북 02 셀 8 "동 평균 경사는 모형 특성이므로 강한 음의 상관은 구성상 예상되는 결과", 최종 검토 C8).
 */
export function validityMean(t) {
  const rows = rowsOf(t).filter((r) => finiteOrNull(r?.rho) !== null);
  if (!rows.length) return [];
  const top = rows.reduce((a, r) => (Math.abs(r.rho) > Math.abs(a.rho) ? r : a));
  const label = titleLabel(top.label);
  const out = [`가장 강한 상관: ${label} · ρ ${signed(top.rho, 3)} (${top.rho < 0 ? '음' : '양'}의 상관)`];
  if (String(label).startsWith('동 평균 경사') && top.rho < 0) out.push('경사 = 모형 입력 → 강한 음의 상관은 구성상 예상되는 결과');
  return out;
}

// 무작위 보정 상한 대비 비율 (cap − b) ÷ (ORACLE − b), b = 점검 비율(상위 10% → 0.1). 상한이 b 이하이면 null
const MAUP_BUDGET = 0.1;
const adjusted = (cap, oracle) => (finiteOrNull(oracle) !== null && oracle > MAUP_BUDGET ? (cap - MAUP_BUDGET) / (oracle - MAUP_BUDGET) : null);

/**
 * ④ MAUP: 이 표(AI 모형)의 같은 사건·입력 비교에서 100m 구역 포착률이 동보다 높은 수, 무작위 보정 상한 대비로 100m 구역이 높은 수
 * (최종 검토 C15: 18개 비교의 S8_MAUP와 섞이지 않게 "이 표"로 한정하고 상한 대비 결과를 함께 적는다), 2025년 실제 강우 예.
 */
export function maupMean(t) {
  const groups = new Map();
  for (const r of rowsOf(t)) {
    const v = finiteOrNull(r?.cap10);
    if (v === null || (r.unit !== '동' && r.unit !== '100m 칸')) continue;
    const k = `${r.wave}|${r.input}`;
    groups.set(k, { ...(groups.get(k) ?? { wave: r.wave, input: r.input }), [r.unit]: v, [`${r.unit}|adj`]: adjusted(v, r.oracle_cap10) });
  }
  const pairs = [...groups.values()].filter((g) => g['동'] !== undefined && g['100m 칸'] !== undefined);
  if (!pairs.length) return [];
  const k = pairs.filter((g) => g['100m 칸'] > g['동']).length;
  let line = k === pairs.length ? `이 표(AI 모형) ${k}개 비교 모두 100m 구역 포착률이 동보다 높음`
    : `이 표(AI 모형) ${pairs.length}개 비교 중 ${k}개에서 100m 구역 포착률이 동보다 높음`;
  const adj = pairs.filter((g) => g['동|adj'] !== null && g['100m 칸|adj'] !== null);
  if (adj.length) {
    const ka = adj.filter((g) => g['100m 칸|adj'] > g['동|adj']).length;
    line += ka === 0 || ka === adj.length
      ? ` · 무작위 보정 상한 대비도 ${ka === 0 ? '동' : '100m 구역'}이 높음(${adj.length}개 비교)`
      : ` · 무작위 보정 상한 대비는 섞임(100m 구역이 높은 비교 ${adj.length}개 중 ${ka}개)`;
  }
  const out = [line];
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
    return rs.filter((r) => r[key] === max).map((r) => termLabel(r.ranker)).join('=');
  };
  const out = [];
  const tops = [];
  for (const i of INPUTS) {
    for (const [m, metric] of [['cap10', '상위 10%'], ['aucc', '포착 곡선 면적']]) {
      const t = scopes.map((s) => best(s, `${i}_${m}`));
      if (t.includes(null)) return [];
      tops.push(...t);
      out.push(`${unitLabel} · ${metric} 최고 · ${INPUT_LONG[i]}: ${t.map((x, k) => `${SCOPE_SHORT[k]} ${x}`).join(' · ')}`);
    }
  }
  if (new Set(tops).size > 1) out.push('집계 방식·지표마다 최고 순위 방식이 다름');
  return out;
}

/** ⑤ AI 해석: 평균 |SHAP|(점수 기여도 절댓값 평균)가 가장 큰 묶음, 순열 중요도(구·호우 칸 안 맞힐 확률 감소)가 가장 큰 묶음. */
export function shapMean(shap, perm) {
  const top = (t, key) => rowsOf(t).filter((r) => finiteOrNull(r?.[key]) !== null).reduce((a, r) => (a && a[key] >= r[key] ? a : r), null);
  const out = [];
  // 묶음 이름은 화면 표기(최종 검토 C11: "2010–11 흔적 거리" → "2010·2011년 침수흔적 거리")
  const s = top(shap, 'mean_abs');
  if (s) out.push(`예측을 가장 크게 움직인 묶음(점수 기여도 절댓값 평균): ${titleLabel(s.group)} ${s.mean_abs.toFixed(3)}`);
  const p = top(perm, 'drop_mean');
  if (p) out.push(`섞었을 때 구·호우 칸 안 맞힐 확률이 가장 많이 줄어든 묶음: ${titleLabel(p.group)} ${p.drop_mean.toFixed(4)}`);
  return out;
}

/**
 * ⑤-6 필지 지표(e1 parcel_2025)의 의미 줄(최종 검토 C9: 접힌 표에만 있던 불리한 값을 펼친다). 서울 전체 맞힐 확률(AUC)의 AI 모형·강우만,
 * 사건 강우 60mm 이상 필지 맞힐 확률(AUC)의 AI 모형·기준 통계 모형·두 지수(높은 순, 같으면 =). 값이 없으면 그 줄을 뺀다.
 */
export function parcelMean(t) {
  const row = (rk) => rowsOf(t).find((r) => r?.ranker === rk);
  const out = [];
  const [g, rain] = [row('G1'), row('RAIN')];
  if (finiteOrNull(g?.auc) !== null && finiteOrNull(rain?.auc) !== null) {
    out.push(`서울 전체 맞힐 확률(AUC): AI 모형 ${g.auc.toFixed(3)}, 강우만 ${rain.auc.toFixed(3)}`);
  }
  const r60 = ['G1', 'L1', 'L0', 'I1'].map(row).filter((r) => finiteOrNull(r?.auc_rain60) !== null)
    .sort((a, b) => b.auc_rain60 - a.auc_rain60);
  if (r60.length) {
    const v = (r) => r.auc_rain60.toFixed(3);
    out.push(`사건 강우 60mm 이상 필지 맞힐 확률(AUC): ${r60.map((r, i) => `${i ? (v(r60[i - 1]) === v(r) ? ' = ' : ' > ') : ''}${termLabel(r.ranker)} ${v(r)}`).join('')}`);
  }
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
// 목록 줄: 글자 하나, 또는 {text, cls}(줄 class. 그림 색 경고 줄 fig-alert)
const items = (xs) => xs.map((x) => (x !== null && typeof x === 'object'
  ? `<li class="${esc(x.cls)}">${esc(x.text)}</li>` : `<li>${esc(x)}</li>`)).join('');
const list = (cls, xs) => `<ul class="${cls}">${items(xs)}</ul>`;

/** 문장 단위로 나눈다('다.' 또는 ').' 뒤 공백에서 끊는다). 자료 주석(한다체)에 쓴다. */
export function sentences(text) {
  return String(text ?? '').split(/(?<=[다)]\.)\s+/).filter((s) => s.length > 0);
}
/** 자료 주석 접힘: 결과 파일 문장(한다체)을 한 줄 한 문장으로, 문장마다 화면 문장(labels.noteLabel: 내부 코드 없이). 글자가 없으면 빈 글자. */
function rawNote(text) {
  const s = sentences(screenText(text)).map(noteLabel);
  return s.length ? `<details class="slide-raw"><summary>자료 주석</summary><ul class="note">${items(s)}</ul></details>` : '';
}

/**
 * 상자 하나: 제목 줄(번호 + 제목) → 본문(HTML) → 해설(보는 법·의미·한계, 줄이 있을 때만. 한계 줄은 ⑥-4(예보 Task 6)·⑥-5(Task 7)가 쓴다).
 * @param {{no?: string, title: string, body: string, read?: string[], mean?: string[], limit?: string[], kind?: ''|'limit'|'key', wide?: boolean}} o
 */
export function slide({ no = '', title, body, read = [], mean = [], limit = [], kind = '', wide = false }) {
  const cls = ['slide', kind ? `slide-${kind}` : '', wide ? 'slide-wide' : ''].filter(Boolean).join(' ');
  const row = (label, xs) => (xs.length ? `<div class="guide-row"><p class="guide-label">${label}</p><ul>${items(xs)}</ul></div>` : '');
  const guide = read.length || mean.length || limit.length
    ? `<div class="slide-guide">${row('보는 법', read)}${row('의미', mean)}${row('한계', limit)}</div>` : '';
  return `<article class="${cls}"${no ? ` data-slide="${esc(no)}"` : ''}><header class="slide-head">`
    + `${no ? `<span class="slide-no">${esc(no)}</span>` : ''}<h2>${esc(title)}</h2></header><div class="slide-body">${body}</div>${guide}</article>`;
}
const slides = (xs) => `<div class="slides">${xs.join('')}</div>`;
const limitSlide = (lines) => slide({ title: '한계', body: list('limits', lines), kind: 'limit' });
const keySlide = (lines, title = '핵심') => slide({ title, body: list('ev-keys', lines), kind: 'key' });

// 순위 칸(코드 하나)은 termLabel, 그 밖의 글자 칸은 TITLE_LABELS(정확 일치)
const RANK_KEYS = new Set(['ranker', 'model']);
/**
 * 표의 화면 형태(화면 v3 Task 5): 제목·열 이름은 titleLabel, 순위 칸(ranker·model)은 termLabel, 다른 글자 칸은 titleLabel.
 * 자료 값·열 key·주석은 그대로다. 열·행이 없거나 행이 null이어도 그대로 넘긴다(tableHtml이 빈 칸으로 그린다).
 */
function screenTable(t) {
  const columns = Array.isArray(t?.columns) ? t.columns.map((c) => (c && typeof c === 'object' ? { ...c, label: titleLabel(c.label) } : c)) : t?.columns;
  const rows = Array.isArray(t?.rows) ? t.rows.map((r) => (r && typeof r === 'object'
    ? Object.fromEntries(Object.entries(r).map(([k, v]) => [k, RANK_KEYS.has(k) ? termLabel(v) : titleLabel(v)])) : r)) : t?.rows;
  return { ...t, title: titleLabel(t?.title), columns, rows };
}

/** evidence 표 하나: 절별 묶음 figure(smoke가 data-ev로 센다) 안의 tableHtml + 표 주석(자료 주석 접힘, 원문). */
function evTable(section, t) {
  return `<figure class="ev-table" data-ev="${esc(section)}" data-table="${esc(t.id ?? '')}">`
    + `<div class="table-scroll">${tableHtml({ ...screenTable(t), note: '' })}</div>${rawNote(t.note)}</figure>`;
}

const figOk = (f) => Boolean(f) && typeof f.src === 'string' && SAFE_SRC.test(f.src);
/**
 * 그림 해설 목록(FIG_GUIDE): 그림 위 = 그림 색 줄(alert면 첫 줄 굵게, 최종 검토 B2: 색 뜻을 그림보다 먼저 읽게). 해설이 없는 그림이면 빈 글자.
 */
function figKey(name) {
  const g = FIG_GUIDE[name];
  if (!g) return '';
  const [first, ...more] = g.color;
  return `<ul class="fig-key fig-key-color">${items([g.alert ? { text: first, cls: 'fig-alert' } : first, ...more])}</ul>`;
}
/**
 * 그림 하나(없거나 src가 assets/fig/ 상대 경로가 아니면 PLACEHOLDER). 그림 칸 맨 앞에 그림 색 줄
 * (수정 1회차: 그림·표가 나란한 상자에서도 그림 칸 안에 붙는다), alt·그림 설명은 화면 표기, 설명은 자료 주석 접힘.
 */
function figureHtml(f) {
  if (!figOk(f)) return placeholder();
  return `<figure class="ev-fig">${figKey(f.src.split('/').pop())}<img src="${esc(f.src)}" alt="${esc(titleLabel(f.alt))}" loading="lazy">`
    + `${rawNote(titleLabel(f.caption))}</figure>`;
}

/**
 * ③-2 지표 카드 식·단위의 화면 HTML(최종 검토 B5): 먼저 이스케이프한 뒤 아래 첨자 두 꼴만 <sub>로 바꾼다 — `_{…}`(Σ_{i∈u}),
 * 라틴 글자(또는 결합 문자 ̂) 뒤의 `_` + 라틴 소문자 한 글자(N_u, p̂_i). 코드(FLQ_서울60)·한글 뒤 밑줄·두 글자 이상은 그대로다.
 * indicators.json 원문은 바꾸지 않는다. 글자가 아니면 빈 글자.
 */
export function formulaHtml(s) {
  if (typeof s !== 'string') return '';
  return esc(s).replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>').replace(/([A-Za-ẑ])_([a-z])(?![A-Za-z0-9_])/g, '$1<sub>$2</sub>');
}

// 카드 해석의 문장(마침표 + 빈칸으로 끊는다. 해석 글자는 끝 마침표가 없다)
const interpParts = (t) => (typeof t === 'string' ? t.split(/\.\s+/).map((x) => x.trim()).filter(Boolean) : []);
const CARD_COMMON_MIN = 3; // 이만큼 이상의 카드에 같은 글자로 있는 해석 문장만 공통 줄로 올린다(두 장에만 같은 문장은 카드에 둔다)
// 다른 지표를 말하는 대조 문장(비위험 카드의 "위험 지표는 …")은 올리지 않는다(후속 수정 M3: 공통 줄로 올리면 그 카드들이 위험 지표처럼 읽힌다)
const KEEP_ON_CARD = /^위험 지표는 /;

/**
 * ③-2 카드 공통 해석(최종 검토 B5): 펼쳐 보이는 해석(화면 표기)에서 CARD_COMMON_MIN장 이상의 카드에 같은 글자로 반복되는 문장을 찾아,
 * 같은 카드 묶음끼리 한 줄("공통 해석(카드 이름 · …): 문장 · 문장")로 모은다. 카드에는 그 문장을 뺀 해석만 남긴다(빠진 정보 없음).
 * @param {object[]} cards 지표 카드(indicators.json cards + TIER_CARD)
 * @returns {{lines: string[], hoisted: Set<string>, interpretation: (card: object) => string}}
 */
export function cardCommon(cards) {
  const list = (Array.isArray(cards) ? cards : []).filter((c) => c && typeof c === 'object');
  const where = new Map(); // 문장 → 그 문장이 있는 카드 번호
  list.forEach((c, i) => {
    for (const s of new Set(interpParts(titleLabel(c.interpretation)))) where.set(s, [...(where.get(s) ?? []), i]);
  });
  const groups = new Map(); // 카드 묶음 → 문장들(처음 나온 순서)
  for (const [s, at] of where) {
    if (at.length < CARD_COMMON_MIN || KEEP_ON_CARD.test(s)) continue;
    const k = at.join(',');
    groups.set(k, { at, sentences: [...(groups.get(k)?.sentences ?? []), s] });
  }
  const hoisted = new Set([...groups.values()].flatMap((g) => g.sentences));
  const lines = [...groups.values()].map(({ at, sentences }) => `공통 해석(${at.map((i) => titleLabel(list[i].name)).join(' · ')}): ${sentences.join(' · ')}`);
  const interpretation = (c) => interpParts(titleLabel(c?.interpretation)).filter((s) => !hoisted.has(s)).join('. ');
  return { lines, hoisted, interpretation };
}

function cardHtml(c, interpretation = (x) => titleLabel(x?.interpretation)) {
  // 펼쳐 보이는 이름·식·단위·해석은 화면 표기(식·단위는 아래 첨자 <sub>, 해석은 공통 줄로 올린 문장을 뺀 것). 접힌 시점·출처도 화면 표기에
  // 식 칸과 같은 아래 첨자(N_g·Σ_{i∈g} → <sub>)를 쓴다(후속 수정 G5·M2)
  const shownValue = (k) => (k === 'formula' || k === 'unit' ? formulaHtml(titleLabel(c?.[k]))
    : esc(k === 'interpretation' ? interpretation(c) : titleLabel(c?.[k])));
  const kv = (fields, shown) => fields.map(([k, label]) => `<dt>${esc(label)}</dt><dd>${shown ? shownValue(k) : formulaHtml(titleLabel(c?.[k]))}</dd>`).join('');
  return `<article class="ind-card" data-card="${esc(c?.id)}"><h3>${esc(titleLabel(c?.name))}</h3><dl class="ind-kv">${kv(CARD_FIELDS, true)}</dl>`
    + `<details class="slide-raw"><summary>시점·출처</summary><dl class="ind-kv">${kv(CARD_FOLDED, false)}</dl></details></article>`;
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
 * ③-6 변수 선정 근거 본문: 출발점·조정 줄 → 변수 7개(항목: 고른 이유, 출처가 있으면 ⑧ 참고문헌 링크) → 한계 2줄(펼침).
 * ⑧ 링크는 다른 절 링크처럼 data-goto를 단다(main.js가 지금 고른 구·강우 시나리오를 이어 가는 해시로 고쳐 쓴다). evidence 표가 아니라 data-ev가 없다
 */
function varsBody() {
  const src = (v) => (Object.hasOwn(S7_VARS_SRC, v) ? ` · <a href="#s10" data-goto="s10">${esc(S7_VARS_SRC[v])}</a>` : '');
  const rows = S7_VARS.map(([v, why]) => `<dt>${esc(v)}</dt><dd>${esc(why)}${src(v)}</dd>`).join('');
  return `${list('ev-lines', S7_VARS_LEAD)}<dl class="ind-kv ev-vars">${rows}</dl>`
    + `<div class="limits guide-row ev-vars-limits"><p class="guide-label">한계</p><ul>${items(S7_VARS_LIMITS)}</ul></div>`;
}

/**
 * ③ 지표 HTML: 한계 → 핵심 → ③-1 FLQ → ③-2 지표 카드(8장) → ③-3 지표 타당성(e5) → ③-4 동 단위 판정 2줄(e1) → ③-5 입지 민감도 지도(e2)
 * → ③-6 변수 선정 근거(고정 문장, 화면 v3 Task 8) → ③-7 점검 순위 산정 흐름도(flow.js, 설명 Task 4). 없는 파일 자리는 PLACEHOLDER
 * @param {{e1?: object, e2?: object, e5?: object}} docs
 * @param {{cards?: object[]}} [indicators] indicators.json(ctx.indicators)
 */
export function s7Html(docs = {}, indicators) {
  const { e1, e2, e5 } = docs ?? {};
  const cards = Array.isArray(indicators?.cards) ? indicators.cards : null;
  const validity = tableById(e5, 'indicator_validity');
  const flq60 = figureBy(e2, 'e5_flq60.png');
  const claims = S7_CLAIMS.map((id) => s7ClaimLine(e1, id)).filter((t) => t !== null);
  // ③-2: 여러 카드에 반복되는 해석 문장은 카드 격자 위 공통 줄로 한 번만(최종 검토 B5)
  const allCards = [...(cards ?? []), TIER_CARD];
  const common = cardCommon(allCards);
  return slides([
    limitSlide(S7_LIMITS),
    keySlide(S7_KEYS),
    slide({ no: '③-1', title: 'FLQ(입지계수 변형)', body: list('ev-lines', S7_LQ) }),
    slide({ no: '③-2', title: '지표 카드', wide: true,
      body: `${cards ? '' : placeholder()}${common.lines.length ? list('ev-lines ind-common', common.lines) : ''}`
        + `<div class="ind-grid">${allCards.map((c) => cardHtml(c, common.interpretation)).join('')}</div>`,
      read: ['카드 한 장 = 지표 하나: 식 · 단위 · 시점 · 출처 · 해석',
        '공간 단위: 앞 7장 = 행정동, 마지막 장 = 100m 구역 · 식의 u = 동, g = 선택 구, i = 반지하 주택 필지, p̂ = 필지의 AI 예측값, N = 필지 수, s = 강우 시나리오',
        `맨 위 공통 해석 = 여러 카드(${CARD_COMMON_MIN}장 이상)에 같은 글자로 반복되는 해석 문장(카드에서는 뺌)`],
      mean: ['담당자 탭 지도 색 = 마지막 카드의 점검 단계(침수 확률 아님)',
        '나머지 카드의 쓰임: 반지하 주거 필지 수 = 구역 카드·동 목록 · 65세 이상·기초생활수급자 비율 = 동 표지 · 구 안 상대 위험 = 동 단위 순위 검증(③-4) · 입지 민감도 = 설명 지표(③-3 · ③-5) · 밀도 = 타당성 비교(③-3) · 구 안 위험 점유율 = 정의만 제시(화면 값 없음)'] }),
    slide({ no: '③-3', title: '지표 타당성', body: validity ? evTable('s7', validity) : placeholder(),
      read: ['ρ = 동 특성과 입지 민감도(서울 60mm 기준)의 스피어만 순위상관(−1–1, 0 = 무관)'], mean: validityMean(validity) }),
    slide({ no: '③-4', title: '동 단위 순위의 2025년 표본 밖 검증',
      body: claims.length ? list('ev-claims', claims) : placeholder(),
      read: ['형식: 단위 · 강우 입력 · 비교 기준: 판정 (Z, 순열 p)'], mean: s7ClaimMean(e1) }),
    // 넓은 상자(최종 검토 B2): PNG 안 범례 글자가 반쪽 상자에서는 너무 작다
    slide({ no: '③-5', title: '입지 민감도 지도(서울 60mm 기준)', wide: true, body: figureHtml(flq60),
      read: ['값 = 동별 입지 민감도(서울 평균 = 1), 반지하 주택 30곳 이상 동만 표시'],
      mean: ['서울 전체 60mm 같은 비 가정에서 조건상 민감한 동의 분포, 침수 확률 아님'] }),
    slide({ no: '③-6', title: '변수 선정 근거', wide: true, body: varsBody(),
      read: ['변수 = 모형 입력 7개, 근거 = 설계 기록(2026년 11월 21–28일) 요약', '⑧ = 참고문헌 절의 해당 출처(같은 창)'] }),
    slide({ no: '③-7', title: '점검 순위 산정 방법', wide: true, body: flowBody(), read: S7_FLOW_READ }),
  ]);
}

/**
 * ③-7 점검 순위 산정 흐름도 본문(설명 Task 4): 흐름도(flow.js, 표지 s7-) → 관련 상자 줄. ③-6은 바로 위 상자라 글자로 적고(같은 절 해시
 * 링크는 다시 그리지 않아 상자로 가지 않는다), ⑤-7은 그 상자로 가는 같은 창 링크(data-goto-slide, main.js가 절을 그린 뒤 상자를 보인다)
 */
function flowBody() {
  return `${flowHtml('s7')}<p class="note flow-see">관련 상자: ③-6 변수 선정 근거(바로 위) · `
    + '<a href="#s5" data-goto="s5" data-goto-slide="⑤-7">⑤-7 AI 모형 해석</a></p>';
}

/**
 * ④ 공간분석 HTML: 한계 → 핵심 → ④-1 기법 표 + 좌표계 → ④-2 MAUP 표 + 그림 → ④-3 잔차 그림 + 등급 표 + Moran's I(자료 주석)
 * → ④-4 LISA 그림 + 군집 표. evidence 표는 기법 표를 포함해 4개다. e6이 없으면 그 자리마다 PLACEHOLDER
 * @param {{e6?: object}} docs
 */
export function s8Html(docs = {}) {
  const { e6 } = docs ?? {};
  const maup = tableById(e6, 'maup');
  const resid = tableById(e6, 'resid_class');
  const lisa = tableById(e6, 'lisa_resid');
  const [maupFig, residFig, lisaFig] = ['e6_maup.png', 'e6_resid.png', 'e6_lisa.png'].map((n) => figureBy(e6, n));
  // 채점 기준 기법 이름(MAUP·LISA)은 원래 있던 상자 제목에 괄호로 남긴다(수정 1회차 판정 R1)
  return slides([
    limitSlide(S8_LIMITS),
    keySlide(S8_KEYS),
    slide({ no: '④-1', title: '공간분석 기법', body: `<p class="note ev-crs">${esc(CRS_TEXT)}</p>${evTable('s8', S8_TECH)}`,
      read: ['행 = 기법, 열 = 이 서비스에서의 쓰임'] }),
    // maup 표는 열이 많아 그림과 나란히 두지 않고 표 → 그림 순서로 쌓는다
    slide({ no: '④-2', title: '분석 단위에 따른 차이(MAUP)', wide: true,
      body: `${maup ? evTable('s8', maupScreen(maup)) : placeholder()}${figureHtml(maupFig)}`,
      read: ['상위 10% 포착률 = 구 안에서 순위대로 반지하 주택 10%를 점검할 때 찾는 기록 비율',
        '실제 기록 기준 상한 = 실제 기록으로 매긴 완벽한 순위의 값(그림의 옅은 막대)'],
      mean: maupMean(maup) }),
    slide({ no: '④-3', title: '2025년 잔차 등급', wide: true,
      body: `<div class="ev-pair">${figureHtml(residFig)}<div>${resid ? evTable('s8', resid) : placeholder()}`
        + `${rawNote(moranNote(e6?.note))}</div></div>`,
      read: ['잔차 = 기록과 보정 예측의 차이를 표준화한 값', '과소 예측 = 기록이 예측보다 많음(r > 2), 과대 예측 = r < −2, 나머지 보통'],
      mean: [...classCounts(resid, RESID_ORDER), ...(resid ? S8_RESID_MEAN : [])] }),
    slide({ no: '④-4', title: '2025년 잔차 국지 공간 군집(LISA)', wide: true,
      body: `<div class="ev-pair">${figureHtml(lisaFig)}${lisa ? evTable('s8', lisa) : placeholder()}</div>`,
      read: ['높음-높음·낮음-낮음 = 잔차가 비슷한 동끼리 모인 군집', '높음-낮음·낮음-높음 = 주변과 반대인 동, 유의 수준 0.05(순열 999회)'],
      mean: [...classCounts(lisa, LISA_ORDER), ...(lisa ? [S8_LISA_MEAN] : [])] }),
  ]);
}

// ---- ⑤ 예측·검증 ----

// ⑤가 그리는 표(이 순서로 그린다). S5_TABLE_COUNT = smoke의 data-ev="s5" 기대 수
const S5_TABLES = Object.freeze(['strata_auc_60', 'event_out', 'capture_2022_summary', 'capture_cell', 'capture_dong', 'by_gu',
  'parcel_2025', 'shap_abs_mean', 'perm_importance', 'e4_repeat']);
export const S5_TABLE_COUNT = S5_TABLES.length;

/** 접힌 표: <details> 안의 evidence 표(요약 줄은 표 제목의 화면 표기). 표가 없으면 PLACEHOLDER */
function folded(section, t) {
  return t ? `<details class="ev-fold"><summary>${esc(titleLabel(t.title) ?? t.id)}</summary>${evTable(section, t)}</details>` : placeholder();
}

// 포착 곡선: pooled9(예보 9개 구 합계, 기록 가중) 동·칸 × 입력 (a)·(b). 순위는 피벗 표와 같은 다섯 개(dataviz: 5개 넘는 선은 접는다)
const CURVES = Object.freeze([
  ['dong_a_pooled9', '동 · 구 전체 60mm 균일'], ['dong_b_pooled9', '동 · 2025.8.13 실제 강우'],
  ['cell_a_pooled9', '100m 구역 · 구 전체 60mm 균일'], ['cell_b_pooled9', '100m 구역 · 2025.8.13 실제 강우'],
]);
// 범례·말풍선의 순위 이름 = 화면 표기(labels.TERM_LABELS)
const RANKER_NAME = Object.freeze(Object.fromEntries(CAPTURE_RANKERS.map((rk) => [rk, termLabel(rk)])));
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

/** 곡선 묶음: 범례(선 모양 견본 + 이름) 하나와 곡선 네 장. 곡선이 하나도 없으면 PLACEHOLDER */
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
const MATRIX_COLS = Object.freeze([['random', '무작위 대비'], ['L0', '경사 지수 대비'], ['I1', '경사·흔적 거리 지수 대비']]);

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
      + `<details class="ev-claims-raw"><summary>판정 문장 ${claims.length}개</summary>${list('ev-claims', claims.map(noteLabel))}</details>`;
  } else if (claims.length) {
    judged = list('ev-claims', claims.map(noteLabel));
  }
  const shapFig = figureBy(e3, 'e3_shap_main.png');
  return slides([
    limitSlide(S5_LIMITS),
    keySlide(S5_KEYS, '핵심 결과'),
    // 화면 v3 Task 5: 핵심 결과 다음 용어 상자(번호 없음, 번호 붙은 상자 ⑤-1…⑤-8은 그대로)
    slide({ title: '용어', body: list('ev-lines', S5_TERMS) }),
    slide({ no: '⑤-1', title: '검증 설계', body: `<dl class="ind-kv ev-design">${design}</dl>`,
      read: ['시간 밖 시험 = 학습에 쓰지 않은 뒤 사건(2025.8.13)으로 검증'] }),
    slide({ no: '⑤-2', title: '2020–2024년 교차검증과 모형 선택', wide: true,
      body: [t(e2, 'strata_auc_60') ? evTable('s5', t(e2, 'strata_auc_60')) : placeholder(),
        folded('s5', t(e2, 'event_out')), list('ev-claims', S5_EVENT_ITEMS),
        folded('s5', t(e2, 'capture_2022_summary')), list('ev-claims', [S5_H2024]), rawNote(claimText(e2, 'selection'))].join(''),
      read: ['구·호우 칸 = 구 × 사건, 값 = 그 구·호우 칸 안 맞힐 확률(0.5 = 무작위, 1 = 완벽)',
        '열 = 순위 방식: 단순 지수(경사 지수, 경사·흔적 거리 지수, 2010·2011년 침수흔적 거리), 기준 통계 모형, AI 모형, 제약 없는 AI 모형'],
      mean: [S5_GRID] }),
    slide({ no: '⑤-3', title: '2025년 8월 13일 호우 검증(시간 밖)', wide: true, body: judged, read: MATRIX_READ, mean: matrixMean(matrix) }),
    slide({ no: '⑤-4', title: '2025년 기록 포착률(집계 3종 × 순위 5개)', wide: true,
      body: summary ? [evTable('s5', { ...pivot('100m 칸', 'capture_cell', '100m 구역 단위 기록 포착(2025.8.13 호우)') }),
        folded('s5', pivot('동', 'capture_dong', '동 단위 기록 포착(2025.8.13 호우)')), folded('s5', t(e1, 'by_gu'))].join('')
        : `${placeholder()}${folded('s5', t(e1, 'by_gu'))}`,
      read: PIVOT_READ, mean: captureMean(cellPivot?.rows) }),
    slide({ no: '⑤-5', title: '포착 곡선', wide: true, body: curvesHtml(e1), read: CURVE_READ }),
    // ⑤-6·⑤-8: 표가 반쪽 상자보다 넓어 넓은 상자(최종 검토 B4). ⑤-6 의미 = 접힌 필지 지표 표의 불리한 값(C9)
    slide({ no: '⑤-6', title: '과거 이력 순서와 비교', wide: true, body: `${list('ev-claims', S5_HIST)}${folded('s5', t(e1, 'parcel_2025'))}`,
      read: ['과거 이력 순서 = 2020–24 기록 이력(2020–2024년 침수 기록이 있던 사건 수 순서)',
        '필지 지표 표(펼쳐 보기) = 서울 반지하 필지 전체의 맞힐 확률(AUC), 정밀도-재현율 곡선 면적(PR-AUC), 재현율, 정밀도, 정밀도·재현율 조화 평균(F1)'],
      mean: parcelMean(t(e1, 'parcel_2025')) }),
    slide({ no: '⑤-7', title: 'AI 모형 해석', wide: true,
      body: [figureHtml(shapFig), t(e3, 'shap_abs_mean') ? evTable('s5', t(e3, 'shap_abs_mean')) : placeholder(),
        folded('s5', t(e3, 'perm_importance')), rawNote(e3?.note)].join(''),
      read: ['점수 기여도(SHAP) 절댓값 평균 = 특성 묶음이 예측(로그 오즈)을 움직인 평균 크기',
        '섞었을 때 성능 감소 = 묶음을 섞었을 때 구·호우 칸 안 맞힐 확률이 줄어든 정도',
        '강우 곡선만 정확한 주효과, 정적 조건 곡선에는 다른 정적 조건과의 상호작용 몫 포함'],
      mean: shapMean(t(e3, 'shap_abs_mean'), t(e3, 'perm_importance')) }),
    slide({ no: '⑤-8', title: '반복 침수(참고)', wide: true, body: t(e4, 'e4_repeat') ? evTable('s5', t(e4, 'e4_repeat')) : placeholder(),
      read: ['행 = 2025년 강우 구간 × 2022년 기록 여부', '기록 비율 = 그 필지 중 2025년 기록이 있는 비율(95% 구간)'],
      mean: repeatMean(t(e4, 'e4_repeat')) }),
  ]);
}

// ---- ⑥ 강우 시나리오 분석 ----

// ⑥ 집계 3종 표의 열(pivotCapture 열 중 범위·순위와 (a)·(b)의 상위 10%·포착 곡선 면적. 머리는 짧은 표기, 수정 1회차 판정 R2)
const AGG_COLUMNS = Object.freeze([['scope', '범위'], ['ranker', '순위 방식'], ['a_cap10', '60mm 균일 상위 10%'],
  ['a_aucc', '60mm 균일 포착 곡선 면적'], ['b_cap10', '실제 강우 상위 10%'], ['b_aucc', '실제 강우 포착 곡선 면적']]
  .map(([key, label]) => Object.freeze({ key, label })));

/**
 * ⑥ 집계 3종 표(판정 F9-3): 100m 칸, 행 = 범위 3종(기록 가중 합계·구별 평균·은평구 제외 합계) × 순위 5개(G1·L1·L0·I1·H2024,
 * 15행, pivotCapture와 같은 순서), 열 = 범위, 순위 방식, (a)·(b)의 상위 10%와 포착 곡선 면적. 행은 pivotCapture가 만든다.
 * G1만 싣지 않는 것은 같은 점검량에서 기준 모형·단순 지수가 앞서는 경우를 가리지 않기 위해서다. 보는 법은 상자 해설(PIVOT_READ)
 */
export function s9AggTable(summary) {
  return {
    id: 'agg3',
    title: '100m 구역 상위 10% 포착률과 포착 곡선 면적: 집계 방식 3종 × 순위 5개',
    columns: AGG_COLUMNS,
    rows: pivotCapture(summary?.rows, '100m 칸').rows,
  };
}

// ---- ⑥-4 강우 구간별 과거 기록 비율(예보 Task 6, web/data/rain_rate.json = scripts/course/c14_rain_rate.py 생성물) ----
// 표 = 구간마다 한 행(구간 이름은 forecast.binLabel, 담당자 탭 강도 안내와 같은 이름). 기록 수는 계약 값(0 | 5 이상 정수 | "1–4" | "가림")만
// 보이고 "가림"과 계약 밖 값은 "비공개"(format.fmtRecord와 같은 판정, 가림 쪽으로 실패), 공개 정수가 아닌 칸의 비율은 빈 칸이다.
// 비율은 % 숫자(표 소수 3자리). 보는 법·의미·한계의 수치(연도·비율·전체 기록 중 2022년 몫)는 모두 생성 파일 값에서 만든다
const RATE_COLUMNS = Object.freeze([['bin', '시간당 최대 강우'], ['n', '반지하 주택 수(호우별)', true], ['k', '기록 수', true],
  ['rate', '기록 비율(%)'], ['share2022', '2022년 비중(%)']].map(([key, label, int]) => Object.freeze(int ? { key, label, int } : { key, label })));
const rateBins = (doc) => (Array.isArray(doc?.bins) ? doc.bins.filter((b) => b && typeof b === 'object') : []);
const binName = (b) => binLabel(b.lo ?? null, b.hi ?? null);
const publicK = (k) => isContractRecord(k) && typeof k === 'number';
const hasMax = (b) => b.k === MASKED && typeof b.rate_max === 'number' && Number.isFinite(b.rate_max);
// 사용자 지시(12-12): 학습 연도는 기간 표기(최소–최대년). 한 해면 그 해, 없으면 연도 없이
const yearsText = (doc) => {
  const ys = Array.isArray(doc?.years) ? doc.years : [];
  if (!ys.length) return '';
  return ys.length === 1 ? `${ys[0]}년 ` : `${Math.min(...ys)}–${Math.max(...ys)}년 `;
};
const pct1 = (x) => String(Math.round(x * 1000) / 10);

/** ⑥-4 표(evTable 꼴 {id, title, columns, rows}). 구간이 없으면 null. */
export function rainRateTable(doc) {
  const bins = rateBins(doc);
  if (!bins.length) return null;
  return {
    id: 'rain_rate',
    title: `시간당 최대 강우 구간별 반지하 주택 침수 기록 비율(${yearsText(doc)}학습 자료)`,
    columns: RATE_COLUMNS,
    rows: bins.map((b) => {
      const ok = publicK(b.k);
      const num = (x) => (ok && typeof x === 'number' && Number.isFinite(x) ? x * 100 : null);
      // 수정 1회차(Ruling 20): 2차 가림 칸(계약 값 "가림")은 공개 합계로 구한 상한만 "0.017 이하"로(점 값 없음)
      const rate = ok ? num(b.rate) : hasMax(b) ? `${ratePctMax(b.rate_max)} 이하` : null;
      return { bin: binName(b), n: b.n, k: ok ? b.k : b.k === MASK_RANGE ? MASK_RANGE : MASKED_LABEL, rate, share2022: num(b.share2022) };
    }),
  };
}

/** ⑥-4 보는 법: 고정 3줄 + (가린 구간이 있으면) 가림 설명 + (학습 호우에 없던 구간이 있으면) 그 구간 + 담당자 탭과의 관계. 자료가 없으면 빈 배열. */
export function rainRateRead(doc) {
  const bins = rateBins(doc);
  if (!bins.length) return [];
  const small = bins.some((b) => b.k === MASK_RANGE);
  const other = bins.some((b) => b.k !== MASK_RANGE && !publicK(b.k));
  const empty = bins.filter((b) => b.n === 0).map(binName);
  const otherRate = bins.some(hasMax) ? '(비율은 공개 합계로 구한 상한만 표시)' : '(비율 생략)';
  const mask = small && other ? `기록 수 ${MASK_RANGE} = 공개 규칙으로 가린 값(비율 생략), ${MASKED_LABEL} = ${MASK_RANGE} 구간이 합계로 드러나지 않게 함께 가린 값${otherRate}`
    : small ? `기록 수 ${MASK_RANGE} = 공개 규칙으로 가린 값(비율 생략)` : other ? `기록 수 ${MASKED_LABEL} = 공개 규칙으로 가린 값${otherRate}` : null;
  return [
    '구간 = 호우 때 반지하 주택이 겪은 시간당 최대 강우(mm), 경계값은 위 구간에 포함',
    '반지하 주택 수 = 호우마다 센 수(같은 주택이 여러 호우에 들어감), 기록 비율 = 기록 수 ÷ 반지하 주택 수',
    '2022년 비중 = 그 구간 기록 중 2022년 호우 기록의 비율',
    ...(mask ? [mask] : []),
    ...(empty.length ? [`${empty.join('·')} = 학습 호우에 이 강우를 겪은 반지하 주택 없음(비율 없음)`] : []),
    '담당자 탭 강도 안내 = 예보·예보 가정에서 구를 덮는 예보 격자 최대 강우가 든 구간의 이 표 값',
  ];
}

/** ⑥-4 의미: 공개 구간(기록 수 공개, n > 0) 기록 비율의 방향(첫 구간 → 마지막 구간)과 가장 높은 구간의 2022년 비중. 자료가 모자라면 그 줄을 뺀다. */
export function rainRateMean(doc) {
  const pub = rateBins(doc).filter((b) => publicK(b.k) && b.n > 0 && typeof b.rate === 'number');
  const out = [];
  if (pub.length >= 2) {
    const up = pub.every((b, i) => i === 0 || b.rate >= pub[i - 1].rate);
    const [a, z] = [pub[0], pub.at(-1)];
    out.push(`기록 비율 = 강우 구간${up ? '이 높을수록 커짐' : '에 따라 오르내림'}(공개 구간 ${binName(a)} ${ratePct(a.rate)}% → ${binName(z)} ${ratePct(z.rate)}%)`);
  }
  const top = pub.filter((b) => typeof b.share2022 === 'number').at(-1);
  if (top) out.push(`${binName(top)} 구간 기록의 ${pct1(top.share2022)}%가 2022년`);
  return out;
}

/** ⑥-4 한계: 전체 학습 기록 중 2022년 몫(share2022_all, 있을 때), 기록의 뜻, 비율의 뜻. 자료가 없으면 빈 배열. */
export function rainRateLimits(doc) {
  if (!rateBins(doc).length) return [];
  const all = typeof doc.share2022_all === 'number' ? [`학습 기록의 ${pct1(doc.share2022_all)}%가 2022년 한 사건 → 비율은 그 한 사건의 영향을 크게 받음`] : [];
  return [...all, '기록 = 피해 신청·조사 위치, 실제 침수 전체가 아님', '기록 비율 = 과거 기록의 빈도, 앞으로의 침수 확률이 아님'];
}

/**
 * ⑥ 강우 시나리오 분석 HTML: 한계 → 핵심(75·80·85mm 중앙값 줄(표 값), 의미 3줄, 동 단위 줄) → ⑥-1 강우 비율 표(e7)
 * → ⑥-2 순서 안정성 표(e7) → ⑥-3 집계 3종 표(e1 summary) → ⑥-4 강우 구간별 과거 기록 비율 표(rain_rate, 예보 Task 6)
 * → ⑥-5 기상청 예보 입력(고정 문장 S9_FORECAST, 예보 Task 7. 표 없음) → ⑥-6 담당자 탭 링크 3개. 표는 4개.
 * @param {{e7?: object, e1?: object, rain_rate?: object}} docs
 */
export function s9Html(docs = {}) {
  const { e7, e1, rain_rate: rate } = docs ?? {};
  const rateTable = rainRateTable(rate);
  const ratio = tableById(e7, 'rain_ratio');
  const inv = tableById(e7, 'uniform_invariance');
  const summary = tableById(e1, 'summary');
  const sentence = rainRatioText(ratio);
  const agg = summary ? s9AggTable(summary) : null;
  return slides([
    limitSlide(S9_LIMITS),
    keySlide([...(sentence ? [sentence] : []), ...S9_MEANING, S9_DONG, S9_CELL]),
    slide({ no: '⑥-1', title: '강우에 따른 100m 구역 지수 변화', body: ratio ? evTable('s9', ratio) : placeholder(),
      read: ['행 = 구 전체 강우(mm), 값 = 100m 구역 지수의 60mm 대비 비율(중앙값·25·75백분위)'], mean: ratioMean(ratio) }),
    slide({ no: '⑥-2', title: '구 전체 동일 강우에서 구 안 순서', body: inv ? evTable('s9', inv) : placeholder(),
      read: ['값 = 두 강우에서 구 안 100m 구역 순서의 스피어만 순위상관(1 = 같은 순서)', '최솟값·중앙값 = 공개 구역이 있는 25개 구 기준'],
      mean: invarianceMean(inv) }),
    slide({ no: '⑥-3', title: '집계 방식에 따른 차이', wide: true, body: agg ? evTable('s9', agg) : placeholder(),
      read: [PIVOT_READ[0], '상위 10% = 구 안 100m 구역을 순위대로 반지하 주택 10%만큼 점검할 때 찾는 2025년 기록 비율', ...PIVOT_READ.slice(2)],
      mean: captureMean(agg?.rows) }),
    slide({ no: '⑥-4', title: '강우 구간별 과거 기록 비율', body: rateTable ? evTable('s9', rateTable) : placeholder(),
      read: rainRateRead(rate), mean: rainRateMean(rate), limit: rainRateLimits(rate) }),
    slide({ no: '⑥-5', title: '기상청 예보 입력', body: list('ev-lines', S9_FORECAST.how),
      read: S9_FORECAST.read, mean: S9_FORECAST.mean, limit: S9_FORECAST.limit }),
    slide({ no: '⑥-6', title: '담당자 탭에서 보기',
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

// 절 → 받는 evidence 파일, 절 HTML. evidence 밖 자료는 DOC_PATH에 자료 폴더 기준 경로를 적는다
// (예보 Task 6: ⑥-4가 쓰는 rain_rate.json = c14 생성물, 담당자 탭 강도 안내와 같은 파일). 404·실패 규칙은 evidence와 같다
const SECTION_DOCS = { s7: ['e1', 'e2', 'e5'], s8: ['e6'], s5: ['e1', 'e2', 'e3', 'e4'], s9: ['e7', 'e1', 'rain_rate'], s6: [] };
const DOC_PATH = Object.freeze({ rain_rate: 'rain_rate.json' });
const docPath = (n) => DOC_PATH[n] ?? `evidence/${n}.json`;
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
    const got = await Promise.all(names.map((n) => getOptionalJson(`${base}${docPath(n)}`)));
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
