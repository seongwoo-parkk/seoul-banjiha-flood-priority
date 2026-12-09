// 수업 대응 탭(#s11, 상단 탭 셋째 "수업 대응"). 화면 v3 Task 6(설계 docs/superpowers/specs/2026-12-06-screen-v3-design.md 6.6).
// - 과제 안내(docs/course/과제안내_2026-11-21.md: 2장 필수 요건 R1–R5, 5장 제출물, 6장 평가 기준, 7장 유의사항)의 기준을 한 행씩 옮기고
//   이 서비스의 대응 · 위치(이 서비스 절 해시, 공개 저장소 파일)를 적는다
// - 후속 수정 G4-e(12-07 사용자 "미정 이런 거 떼. 보기 안 좋아"): 상태 칸·상태 칩·상태 뜻 줄·맨 위 상태 개수를 없앴다(대응 문장이 사실을 말한다).
//   R2 우수 Workers 행 = 예보 Task 7(설계 2026-12-07-forecast-backend-design.md 6.4)에서 Pages Functions 예보 중계로 바꿨다(상태 낱말 없이 대응 문장·위치만,
//   컨트롤러 판정 2). 같은 Task에서 R2 최소 API 키·조작 기능·저장소 행과 R5 우수 시나리오 행도 예보 입력에 맞췄다,
//   R3 우수 = Task 8 ③-6 변수 선정 근거 상자(타당성 검토 결과 한정어 "경사 지수와 구별 안 됨"은 그대로), 시연 녹화본 = 제출 DB 등록 대상,
//   유의사항 라이선스 = 공개 범위·라이선스와 자료별 이용 조건·확인 상태 문서(DATA_LICENSE.md) 링크, 유의사항 출처 = Task 7 ⑧ 참고문헌 #s10.
//   대응 문장의 단서(시간 변화 없음·계산 코드 비공개·MAUP 섞인 결과·교차검증 한계 6·11)는 수정 1회차 사실 확인(공개 저장소 README·노트북·코드 대조)
//   결과다. 최종 검토(12-07) C7(R3 우수 타당성 결과 전부)·C10(R3 최소 "시계열 없음")
// - 화면 문장은 명사형 개조식(view_evidence.isSlideLine). 대응 문장은 화면 표기(labels.js TERM_LABELS: AI 모형, 기준 통계 모형(로지스틱),
//   경사 지수 …)로 쓰고, 과제 기준 문장은 과제 안내의 기법 이름(AUC·SHAP·LISA·Moran's I·MAUP·GroupKFold·LightGBM …)을 그대로 둔다
// - 위치 링크: 이 서비스 절은 '#'+절 id(main.js가 data-goto로 지금 고른 구·강우 시나리오를 이어 간다. 위치 이름이 상자 번호로 시작하면
//   data-goto-slide도 달아 그 상자를 보인다, 최종 검토 A2), 저장소 파일은 GITHUB + 경로(새 창).
//   팀 공유 사이트(비공개) 주소는 넣지 않는다. 서비스 주소는 이 페이지 자신이라 링크 대신 글자로 적는다
// - 묶음별 상자(view_evidence.slide)를 쌓고 행마다 data-course-row를 단다(smoke가 페이지 HTML에서 센다. 다른 smoke 표지 class="src" 등은 쓰지 않는다)
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/view_course.test.js, smoke_all.ps1의 COURSE_ROWS.length).
import { esc } from './tablehtml.js';
import { slide } from './view_evidence.js';

export const GITHUB = 'https://github.com/seongwoo-parkk/seoul-banjiha-flood-priority/blob/main/';

const gh = (label, path) => Object.freeze({ label, href: `${GITHUB}${path}` });
const sec = (label, id) => Object.freeze({ label, href: `#${id}` });
const row = (group, level, criterion, response, where) => Object.freeze({ group, level, criterion, response, where: Object.freeze(where) });

// 자주 쓰는 위치
const README = gh('README 서비스·저장소 주소', 'README.md');
const README_GOAL = gh('README 목표', 'README.md#목표');
const README_SOURCES = gh('README 데이터 출처', 'README.md#데이터-출처');
const README_RUN = gh('README 실행 방법', 'README.md#실행-방법');
const README_IND = gh('README 지표 정의', 'README.md#지표-정의');
const README_PERF = gh('README 모델 성능', 'README.md#모델-성능');
const README_SERVICE = gh('README 서비스 구조', 'README.md#서비스-구조');
const NB1 = gh('노트북 01 자료·모형·검증', 'notebooks/01_data_model_validation.ipynb');
const NB2 = gh('노트북 02 지표·공간분석', 'notebooks/02_indicators_spatial.ipynb');
const S1_GOAL = sec('①-1 서비스 목표', 's1');
const S3 = sec('담당자용 점검 순위', 's3');
const S4 = sec('담당자용 동별 현황', 's4');

/** 묶음(과제 안내 순서): id, 상자 제목. */
export const COURSE_GROUPS = Object.freeze([
  { id: 'R1', title: '목표 설정' },
  { id: 'R2', title: 'Cloudflare 서비스 형태의 결과물' },
  { id: 'R3', title: '지표 개발 또는 기존 지표를 활용한 현상 분석' },
  { id: 'R4', title: '공간분석' },
  { id: 'R5', title: '머신러닝 예측모델' },
  { id: '제출물', title: '제출물' },
  { id: '유의사항', title: '유의사항' },
].map(Object.freeze));

/**
 * 요건 행. group: 'R1'–'R5'|'제출물'|'유의사항', level: '최소'|'우수'|''(R1·제출물·유의사항), criterion = 과제 안내 기준 문장,
 * response = 이 서비스의 대응, where = 위치 링크.
 */
export const COURSE_ROWS = Object.freeze([
  // ---- R1 목표 설정(유형 B의 "반드시 정의할 것" 세 항목과 성공의 기준) ----
  row('R1', '', '세 유형(A 학술적 분석 · B 실무 pain point 해결 · C 새로운 서비스 개발) 중 주 유형 하나 선택',
    '주 유형 = B 실무 pain point 해결', [S1_GOAL, README_GOAL]),
  row('R1', '', 'B 유형 정의: 문제를 겪는 주체(지자체·공공기관·기업·시민)',
    '주체 = 구청·동 주민센터의 반지하 침수 대응 담당자', [S1_GOAL, README_GOAL]),
  row('R1', '', 'B 유형 정의: 현재 방식의 한계',
    '침수 이력 명단과 자치구 단위 예보에 의존 → 구 안 순서를 정할 공개 기준 없음(② 비 오기 전 · 예보 당일 · 빈틈)',
    [sec('②-1–②-3 현재 대응과 빈틈', 's2'), README_GOAL]),
  row('R1', '', 'B 유형 정의: 이 분석이 도울 의사결정',
    '우기 전 점검과 호우특보 뒤 사전 연락을 구 안 어느 100m 구역부터 할지 결정', [S1_GOAL, S3]),
  row('R1', '', 'B 유형 성공의 기준: 실무자가 결과를 보고 무엇을 다르게 결정할 수 있는가',
    '구 안 100m 구역 점검 순서와 동 주민센터별 점검 대상 목록 · 같은 점검 범위에서 실제 피해 기록을 무작위·단순 규칙·과거 이력 순서보다 많이 포함하는지 검증(⑤)',
    [S3, sec('⑤ 예측·검증', 's5')]),

  // ---- R2 Cloudflare 서비스 형태의 결과물 ----
  row('R2', '최소', 'Cloudflare Pages(또는 Workers)로 배포되어 로그인 없이 열리는 공개 URL',
    'Cloudflare Pages 배포, 로그인 없이 열림: https://seoul-banjiha-flood-priority.pages.dev/', [README]),
  row('R2', '최소', '코드·데이터 처리 과정이 담긴 GitHub 공개 저장소 (Pages와 연동)',
    '공개 저장소 github.com/seongwoo-parkk/seoul-banjiha-flood-priority · main 브랜치의 web/ 폴더(화면)와 functions/ 폴더(예보 중계 서버 함수)를 Pages가 배포(README 맨 위 주소 목록) · 분석 코드와 실행 순서 포함',
    [README, README_RUN, gh('scripts/course/run_all.ps1', 'scripts/course/run_all.ps1')]),
  row('R2', '최소', '정적 보고서가 아니라 사용자가 조작하는 기능이 1개 이상 있을 것 (지역 선택, 필터, 시나리오 입력, 검색 등)',
    '담당자 탭: 대상 구 선택, 점검 범위(최우선·우선·차순위까지), 강우 시나리오(기상청 예보 앞으로 24시간·일주일 내 · 예보 가정(시연) 2개 · 과거 호우 재현 2개 · 가상 강우 집중), 지도 구역 누르기와 구역 목록, 동별 현황',
    [S3, S4]),
  // 예보 Task 7: 기상청 키를 쓰게 되어 "키·토큰을 쓰지 않는 정적 사이트"는 더 이상 맞지 않는다. 키 = Cloudflare Pages 환경 변수(Secret)
  // KMA_SERVICE_KEY(·KMA_MID_SERVICE_KEY), 로컬 시험은 .dev.vars(git 제외·공개 반출 거부, publish.DENY_PATH)
  row('R2', '최소', 'API Key·토큰은 저장소와 프론트엔드 코드에 노출 금지 (Cloudflare 환경 변수 또는 Workers 사용)',
    '기상청 예보 인증키 = Cloudflare 환경 변수(Secret)에만, 서버 함수만 읽음 · 저장소·화면 코드·응답에 키 없음(로컬 시험용 키 파일은 git 제외, 공개 저장소에 없음) · 배경지도 = 키 없는 OpenStreetMap 타일',
    [README_SERVICE, README_RUN]),
  // 예보 Task 7(컨트롤러 판정 2): 상태 낱말 없이 지금 있는 것(Pages Functions 예보 중계, 키 Secret, 순위 계산 = 브라우저)과 위치만
  row('R2', '우수', 'Workers로 외부 API 프록시, 예측 API, 데이터 갱신 등 백엔드 기능 구현',
    '백엔드 기능: Cloudflare Pages Functions(Workers 기반 서버 함수)가 기상청 단기·중기예보를 중계 · 인증키 = 서버 비밀값(Cloudflare Secret)에만, 저장소·화면 코드·응답에 없음 · 서버는 필요한 값(격자별 최대 1시간 강수량, 4–7일 뒤 강수확률·날씨)만 돌려주고 순위 계산은 브라우저(담당자 탭 기상청 예보 시나리오)',
    [S3, gh('functions/api/forecast.js', 'functions/api/forecast.js'), gh('functions/_lib/kma.js', 'functions/_lib/kma.js'), README_SERVICE, README_RUN]),
  row('R2', '우수', '서비스의 목적(R1)에 맞춘 화면 흐름과 시각적 서사',
    '담당자용 탭(점검 순위 → 동별 현황)과 서비스 소개·검증 탭(① 피해 지역 → ② 현재 대응과 빈틈 → ③ 지표 → ④ 공간분석 → ⑤ 예측·검증 → ⑥ 강우 시나리오 → ⑦ 한계·시사점)',
    [S3, sec('① 호우마다 다른 피해 지역', 's1')]),
  row('R2', '우수', '별도 보고서·PPT 없이 목표 → 지표 → 공간분석 → 예측 → 한계와 시사점이 서비스 안에서 읽히는 구성',
    '①-1 서비스 목표 → ③ 지표 → ④ 공간분석 → ⑤ 예측·검증 → ⑦ 한계·시사점을 서비스 화면 안에 배치',
    [S1_GOAL, sec('③ 지표', 's7'), sec('④ 공간분석', 's8'), sec('⑤ 예측·검증', 's5'), sec('⑦ 한계·시사점', 's6')]),

  // ---- R3 지표 ----
  row('R3', '최소', '현상을 측정하는 지표를 1개 이상 사용하고, 정의식 · 공간 단위 · 기준 시점 · 데이터 출처를 명시',
    '지표 카드 8장(③-2): 카드마다 식 · 측정 단위 · 시점 · 출처 · 해석 · 공간 단위 = 행정동(지표 7개), 100m 구역(점검 단계 카드)',
    [sec('③-2 지표 카드', 's7'), README_IND]),
  // 과제 기준이 "(가능하면) 시간적 변화"라 충족으로 두되, 지표에 시계열이 없어 시간 변화 해석은 없다고 밝힌다(수정 1회차).
  // 최종 검토 C10: "지표마다 기준 시점 하나"는 틀림(구 안 상대 위험 = 고른 강우 시나리오, 기초생활수급자 비율 = 수급자 2024년·인구 2025년 4/4분기,
  // indicators.json time) → "시계열 없음"으로 쓴다
  row('R3', '최소', '지표의 공간적 분포와 (가능하면) 시간적 변화를 해석',
    '공간 분포: 동별 입지 민감도(서울 60mm 기준) 지도와 해설(③-5) · 시간 변화: 지표마다 시계열 없음(정적 특성 = 건축물대장 2026-10 등 한 시점, 인구 지표 = 2024–2025 자료) → 지표의 시간 변화 해석 없음 · 참고: 2022·2025년 호우별 구 침수 기록 비교(①-2 · ①-3, 해마다 기록 방식 다름)',
    [sec('③-5 입지 민감도 지도', 's7'), sec('①-3 구별 침수 기록', 's1')]),
  // Task 8: ③-6 변수 선정 근거 상자(모형 변수 7개마다 고른 이유 + 한계 2줄)가 생겨 충족. 타당성 검토 결과 한정어(경사 지수와 구별 안 됨)는 그대로.
  // 최종 검토 C7: 타당성 결과를 줄이지 않는다(e1 판정 dong_a_random 구별 안 됨 Z 0.37, dong_b_random 나음 Z 2.73, cell_a_L0 구별 안 됨,
  // 경사 상관은 모형 입력이라 구성상 예상 = 노트북 02 셀 8)
  row('R3', '우수', '수업 지표를 결합하거나 변형해 새 지표를 개발하고, 구성 변수 선정 근거·정규화·가중치 방식과 타당성 검토(다른 지표와의 상관, 사례 지역 확인 등)를 제시',
    '새 지표: 구 안 상대 위험 · 입지 민감도(서울 60mm 기준) = 입지계수(LQ)를 변형한 FLQ(③-1) · 정규화 = 구 또는 서울 전체 평균 대비 배수 · 가중치 = AI 모형이 학습한 값 · 타당성 검토 = 동 특성과의 순위상관(③-3)과 2025년 표본 밖 검증(③-4 · ⑤-3), 결과: 동 평균 경사와 상관이 가장 강함(경사 = 모형 입력 → 구성상 예상) · 동 단위 구 전체 60mm 균일 순위는 무작위와도 구별 안 됨, 실제 강우 순위만 무작위보다 많이 찾음 · 100m 구역 60mm 균일 순위는 경사 지수와 구별 안 됨 · 구성 변수 선정 근거 = 모형 변수 7개마다 고른 이유와 한계 2줄(③-6)',
    [sec('③-1 FLQ', 's7'), sec('③-3 지표 타당성', 's7'), sec('③-6 변수 선정 근거', 's7'), sec('⑤-3 2025년 호우 검증', 's5')]),

  // ---- R4 공간분석 ----
  row('R4', '최소', '좌표계(CRS)를 명시하고, 거리·면적 계산은 투영좌표계(예: EPSG:5179)에서 수행',
    '분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르) 명시(④-1 · 바닥글) · 거리·면적 계산 = 투영좌표계(EPSG:5179)',
    [sec('④-1 공간분석 기법', 's8'), gh('README 서비스 구조(좌표계)', 'README.md#서비스-구조')]),
  row('R4', '최소', '2가지 이상 기법 중 하나: 공간조인(sjoin)·오버레이(intersection)·버퍼를 이용한 변수 생성',
    '점-폴리곤 공간조인(침수흔적 도형 안 반지하 주택 판정), 반경 500m 이웃 상대고도(계산 코드 비공개), 2010·2011년 침수흔적까지 최단 거리(④-1)',
    [sec('④-1 공간분석 기법', 's8'), gh('scripts/panel/02_panel_base.py', 'scripts/panel/02_panel_base.py'),
      gh('src/floodrisk/course/features.py', 'src/floodrisk/course/features.py')]),
  row('R4', '최소', '2가지 이상 기법 중 하나: 격자(100m 등) 또는 행정동 단위 집계와 단위 간 비교',
    '100m 구역(격자)과 행정동 두 단위로 집계 · 같은 AI 모형의 상위 10% 포착률을 두 단위로 비교(④-2)',
    [sec('④-2 분석 단위에 따른 차이', 's8'), NB2]),
  row('R4', '우수', "공간 자기상관(Moran's I, LISA)으로 군집·이상지역 확인",
    "2025년 동별 잔차의 공간 자기상관(Moran's I) 검정과 국지 공간 군집(LISA) 지도·표(④-3 · ④-4) · 전역 검정에서 잔차 군집 뚜렷하지 않음 → 국지 등급은 참고용",
    [sec('④-4 국지 공간 군집', 's8'), NB2]),
  row('R4', '우수', '예측 오차(잔차)의 공간 분포를 확인하고 해석',
    '2025년 동별 잔차 등급 지도·표(과소·과대 예측, ④-3) · 잔차 = 포아송 가정의 표준화 값', [sec('④-3 2025년 잔차 등급', 's8'), NB2]),
  row('R4', '우수', '공간 단위 선택(MAUP)이 결과에 주는 영향 검토',
    '동 대 100m 구역 상위 10% 포착률 비교(④-2): 같은 사건·입력·순위 18개 비교 모두 100m 구역이 높음 · 실제 기록 기준 상한도 100m 구역이 높아 무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개(섞임) → 어느 단위가 낫다고 단정하지 않음(노트북 02)',
    [sec('④-2 분석 단위에 따른 차이', 's8'), NB2]),

  // ---- R5 머신러닝 예측모델 ----
  row('R5', '최소', '예측 대상(y)과 그 의미를 정의 (회귀 또는 분류)',
    '분류: 반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부(⑤-1)', [sec('⑤-1 검증 설계', 's5'), NB1]),
  row('R5', '최소', '기준 모형(선형회귀·Ridge·Lasso·로지스틱) 1개 + 트리 계열(Random Forest·Gradient Boosting·XGBoost·LightGBM) 1개 이상 비교',
    '기준 통계 모형(로지스틱)과 AI 모형(LightGBM) 비교, 제약 없는 AI 모형과 단순 지수도 함께(⑤-2)',
    [sec('⑤-2 교차검증과 모형 선택', 's5'), gh('src/floodrisk/course/models.py', 'src/floodrisk/course/models.py')]),
  row('R5', '최소', '학습·검증·테스트 분리와 K-fold 교차검증으로 하이퍼파라미터 선택',
    '학습 2020–2024년 · 자치구 단위 5개 묶음 교차검증으로 AI 모형 설정 24개 중 선택 · 시험 = 학습에 쓰지 않은 2025년 8월 13일 호우(⑤-1 · ⑤-2) · 단서: 설계 때 2025년 결과 일부 참고(한계 6), AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 사용(한계 11)',
    [sec('⑤-1 검증 설계', 's5'), gh('src/floodrisk/course/cv.py', 'src/floodrisk/course/cv.py')]),
  row('R5', '최소', '적절한 평가지표 보고 (회귀: RMSE·MAE·R², 분류: AUC·F1·정밀도·재현율)',
    '맞힐 확률(AUC)과 포착률(⑤-2–⑤-5) · ⑤-6 펼쳐 보기의 필지 지표 표에 맞힐 확률(AUC) · 정밀도 · 재현율 · 정밀도·재현율 조화 평균(F1)',
    [sec('⑤ 예측·검증', 's5'), README_PERF]),
  row('R5', '최소', '변수 중요도 또는 SHAP으로 결과 해석',
    '점수 기여도(SHAP) 주효과 그림과 묶음별 평균, 섞었을 때 성능 감소(순열 중요도)(⑤-7)', [sec('⑤-7 AI 모형 해석', 's5'), NB1]),
  row('R5', '최소', '예측값을 지도로 표현하고 서비스에 반영',
    '담당자 탭 100m 구역 점검 순위 지도(AI 모형 예측값 순서) · 동별 현황의 동 안 구역 지도', [S3, S4]),
  row('R5', '우수', '공간 누수(spatial leakage)를 고려한 검증 (예: 자치구 단위 GroupKFold, 공간 블록 교차검증)',
    '자치구 단위 5개 묶음 교차검증(공간 블록)으로 모형 선택, 시간 밖 2025년 호우로 시험(⑤-1 · ⑤-2)',
    [sec('⑤-2 교차검증과 모형 선택', 's5'), gh('src/floodrisk/course/cv.py', 'src/floodrisk/course/cv.py')]),
  // 예보 Task 7(설계 6.4 "R5 우수 시나리오 → 예보 입력 반영"). 단서 = 설계 6.2 상시 한 줄(5km 격자)·6.7 정직한 한계(같은 비면 구 안 순서 거의 그대로)
  row('R5', '우수', '예측 결과로 시나리오 분석 (예: 역 신설 시 접근성·수요 변화)',
    '강우 시나리오 분석: 구 전체 강우량별 지수 변화 · 구 안 순서 안정성 · 집계 방식 비교 · 강우 구간별 과거 기록 비율(⑥) · 담당자 탭 강우 시나리오에 기상청 단기·중기예보 입력(앞으로 24시간 · 일주일 내) → 예보 강우로 구역 순위·점검 단계를 다시 매기고 예보 최대 1시간 강수량에 따라 권고 단계와 제안 점검 범위(상위 10·20%) 표시(⑥-5) · 시연용 예보 가정(시간당 40·60mm), 과거 호우 재현 2개, 가상 강우 집중 · 단서: 예보 격자 5km라 구 안 강우 차이는 작음, 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로',
    [sec('⑥ 강우 시나리오 분석', 's9'), sec('⑥-5 기상청 예보 입력', 's9'), S3]),

  // ---- 제출물(과제 안내 5장) ----
  row('제출물', '', 'Cloudflare 서비스 URL: 로그인 없이 작동',
    'https://seoul-banjiha-flood-priority.pages.dev/ (Cloudflare Pages, 로그인 없음)', [README]),
  row('제출물', '', 'GitHub 저장소: 분석 노트북, 서비스 코드, requirements.txt, README(목표·데이터 출처·실행 방법·지표 정의·모델 성능)',
    '노트북 2개(자료·모형·검증 / 지표·공간분석), 서비스 코드 web/·functions/, requirements.txt(판 고정), README 다섯 절 모두 있음',
    [NB1, NB2, gh('web/index.html', 'web/index.html'), gh('functions/api/forecast.js', 'functions/api/forecast.js'), gh('requirements.txt', 'requirements.txt'),
      README_GOAL, README_SOURCES, README_RUN, README_IND, README_PERF]),
  row('제출물', '', 'AI 도구 사용 내역: README에 사용한 도구와 활용 범위를 간단히 기록',
    'README AI 도구 사용 내역 절: 도구(Claude Code), 쓴 범위, 사람이 정한 것, 검증 방법', [gh('README AI 도구 사용 내역', 'README.md#ai-도구-사용-내역')]),

  // ---- 유의사항(과제 안내 7장. API 키 항목은 R2 최소 기준 행) ----
  row('유의사항', '', '상관관계를 인과관계로 단정 금지(A 유형은 해석의 한계를 서비스 화면이나 README에 기록)',
    '한계 8: 순위 = 기록과의 연관, 인과를 뜻하지 않음(⑦ · README) · 지표 카드 해석에도 인과 효과가 아님을 표기',
    [sec('⑦-1 한계', 's6'), gh('README 한계', 'README.md#한계')]),
  // 후속 수정 G4-e(컨트롤러 판정 문구): 자료별 이용 조건은 DATA_LICENSE.md(위치 링크)가 밝힌다. README·DATA_LICENSE.md 본문은 그대로다.
  // Part 1 잔여 R2: 이용 조건을 확인하지 못한 자료가 있다는 사실(DATA_LICENSE.md "확인 필요")이 화면에서 사라지지 않게 "확인 상태"도 적는다
  row('유의사항', '', '개인정보·민감정보가 포함된 데이터 비공개, 데이터 이용 조건(라이선스) 확인',
    '필지 단위 결과·좌표·100m 구역 단위 기록 수 비공개(README 공개 범위) · 데이터 파생물 CC BY-NC-SA 4.0, 코드 MIT · 자료별 이용 조건과 확인 상태 = DATA_LICENSE.md',
    [gh('README 공개 범위', 'README.md#공개-범위'), README_SOURCES, gh('DATA_LICENSE.md', 'DATA_LICENSE.md'), gh('LICENSE', 'LICENSE')]),
  // Task 7: 디자인 참고(브이월드 지도서비스)를 ⑧ 참고문헌(#s10, refs.js 디자인 참고 묶음)에 표기해 충족
  row('유의사항', '', '다른 사람의 코드·디자인·데이터를 사용했다면 출처 표기',
    '①·② 공개 자료 출처 링크, 바닥글 자료 출처(FABDEM · OpenStreetMap 등), README 데이터 출처 표 · 동봉 Leaflet 라이선스 표기 · ⑧ 참고문헌: 선행 연구·방법·자료·보도 출처(APA 7판)와 디자인 참고 출처(브이월드 지도서비스, 화면 구성·색만 참고)',
    [sec('② 현재 대응과 빈틈', 's2'), sec('⑧ 참고문헌', 's10'), README_SOURCES, gh('README 라이선스', 'README.md#라이선스')]),
  // Part 1 잔여 R1: 등록은 아직 하지 않았으므로 끝난 사실처럼 읽히지 않게 "등록 대상"으로 적는다
  row('유의사항', '', '발표 당일 서비스가 열리지 않는 경우를 대비한 시연 화면 녹화본 준비',
    '시연 화면 녹화본 = 제출 DB 등록 대상(서비스 화면 밖 제출물)', []),
]);

/** 맨 위 상자: 과제 한 줄 요약과 이 서비스 유형(lines), 보는 법(read). */
export const COURSE_INTRO = Object.freeze({
  lines: Object.freeze([
    '과제: 스스로 정한 목표를 위해 도시 지표로 현상 측정 → 공간분석으로 분포와 관계 확인 → 머신러닝으로 예측 → 누구나 쓰는 Cloudflare 서비스로 공개',
    '이 서비스 유형: B 실무 pain point 해결 · 구청·동 주민센터 반지하 침수 대응 담당자의 구 안 점검 순서',
    '서비스 주소: https://seoul-banjiha-flood-priority.pages.dev/ · 공개 저장소: github.com/seongwoo-parkk/seoul-banjiha-flood-priority',
  ]),
  read: Object.freeze([
    '과제 기준 = 과제 안내(2026-11-21) 필수 요건 R1–R5 · 제출물 · 유의사항 문장(서술형은 요약)',
    '위치 = 이 서비스 화면(같은 창) · 공개 저장소 파일(새 창)',
  ]),
});

/** 평가 기준(과제 안내 6장, 100점): 항목 · 배점 · 평가 질문 · 근거를 볼 서비스 화면. */
export const COURSE_SCORE = Object.freeze([
  { item: 'R1 목표 설정과 문제 정의', points: 15, question: '목표가 구체적이고, 분석·서비스 전체가 그 목표를 향하는가',
    where: [S1_GOAL, sec('② 현재 대응과 빈틈', 's2')] },
  { item: 'R3 지표', points: 20, question: '지표가 현상을 타당하게 측정하고, 정의와 해석이 명확한가', where: [sec('③ 지표', 's7')] },
  { item: 'R4 공간분석', points: 20, question: '공간 기법을 적절히 써서 지도만으로는 보이지 않는 사실을 밝혔는가', where: [sec('④ 공간분석', 's8')] },
  { item: 'R5 머신러닝 예측', points: 15, question: '검증 절차가 올바르고, 성능과 해석을 정직하게 보고했는가',
    where: [sec('⑤ 예측·검증', 's5'), sec('⑦ 한계·시사점', 's6')] },
  { item: 'R2 서비스 구현', points: 20, question: '사용자가 실제로 쓸 수 있고, 안정적으로 작동하며 보안 수칙을 지켰는가', where: [S3, S4] },
  { item: '전달력(서비스의 시각적 서사·발표)', points: 10, question: '데이터로 도시를 설득력 있게 이야기하는가',
    where: [sec('① 호우마다 다른 피해 지역', 's1'), sec('⑥ 강우 시나리오 분석', 's9')] },
].map((s) => Object.freeze({ ...s, where: Object.freeze(s.where) })));

// 위치 이름 맨 앞의 상자 번호(①-1, ③-6 …). 그런 링크는 그 상자로 바로 간다(최종 검토 A2: main.js가 절을 그린 뒤 data-goto-slide 상자를 보인다)
const BOX_NO = /^([①-⑧]-\d+)/;
// 위치 링크 하나: 절 해시는 같은 창(data-goto: main.js가 지금 상태의 해시로 고쳐 쓴다), 저장소 파일은 새 창
function linkHtml({ label, href }) {
  const h = String(href ?? '');
  if (h.startsWith('#')) {
    const no = BOX_NO.exec(String(label))?.[1];
    return `<a href="${esc(h)}" data-goto="${esc(h.slice(1))}"${no ? ` data-goto-slide="${esc(no)}"` : ''}>${esc(label)}</a>`;
  }
  return `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}
const whereHtml = (where) => (where.length ? `<ul class="course-where">${where.map((w) => `<li>${linkHtml(w)}</li>`).join('')}</ul>` : '–');

// 요건 표 하나(묶음 하나). 기준(최소·우수) 열은 그 묶음에 기준 구분이 있을 때만. 좁은 화면은 칸마다 data-label을 머리로 쓴다(main.css)
const COLS = Object.freeze([['level', '기준'], ['criterion', '과제 기준'], ['response', '이 서비스의 대응'], ['where', '위치']]);
function groupTable(group, rows) {
  const cols = rows.some((r) => r.level) ? COLS : COLS.filter(([k]) => k !== 'level');
  const cell = (r, k, label) => {
    const inner = { level: () => esc(r.level), criterion: () => esc(r.criterion), response: () => esc(r.response),
      where: () => whereHtml(r.where ?? []) }[k]();
    return `<td class="col-${k}" data-label="${label}">${inner}</td>`;
  };
  const head = cols.map(([k, label]) => `<th scope="col" class="col-${k}">${label}</th>`).join('');
  const body = rows.map((r, i) => `<tr data-course-row="${esc(group)}-${i + 1}">${cols.map(([k, label]) => cell(r, k, label)).join('')}</tr>`).join('');
  return `<table class="course-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// 평가 기준 표(행 표지 없음: smoke가 세는 요건 행이 아니다)
function scoreTable(items) {
  const body = items.map((s) => `<tr><td class="col-item" data-label="항목">${esc(s.item)}</td>`
    + `<td class="col-points" data-label="배점">${esc(s.points)}</td><td data-label="평가 질문">${esc(s.question)}</td>`
    + `<td class="col-where" data-label="서비스 화면">${whereHtml(s.where)}</td></tr>`).join('');
  return '<table class="course-table course-score"><thead><tr><th scope="col" class="col-item">항목</th>'
    + '<th scope="col" class="col-points">배점</th><th scope="col">평가 질문</th><th scope="col" class="col-where">서비스 화면</th></tr></thead>'
    + `<tbody>${body}</tbody></table>`;
}

/**
 * 수업 대응 절 HTML: 맨 위 상자(과제 요약·서비스 유형·주소) → 묶음별 요건 상자(R1–R5, 제출물, 유의사항) → 평가 기준 상자.
 * 행마다 data-course-row="<묶음>-<번호>". 글자는 모두 이스케이프한다.
 * @param {ReadonlyArray<{group: string, level: string, criterion: string, response: string, where: {label: string, href: string}[]}>} [rows]
 */
export function courseHtml(rows = COURSE_ROWS) {
  const intro = slide({ title: '과제와 이 서비스', kind: 'key', wide: true,
    body: `<ul class="ev-keys">${COURSE_INTRO.lines.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
    read: COURSE_INTRO.read });
  const groups = COURSE_GROUPS.map((g) => [g, rows.filter((r) => r.group === g.id)]).filter(([, rs]) => rs.length)
    .map(([g, rs]) => slide({ no: g.id.startsWith('R') ? g.id : '', title: g.title, wide: true, body: groupTable(g.id, rs) }));
  const score = slide({ title: '평가 기준(100점)', wide: true, body: scoreTable(COURSE_SCORE),
    read: ['서비스 화면 = 그 항목의 근거를 볼 절, 항목별 세부 대응은 위 요건 상자'] });
  return `<div class="slides">${[intro, ...groups, score].join('')}</div>`;
}

/**
 * 수업 대응 절을 그린다(처음 한 번, main.js createShell). 내용은 자료와 무관한 고정 문장이다.
 * @param {{querySelector: Function}} root 절 요소(#s11). 안의 [data-course-body] 자리를 채운다
 */
export function initCourse(root) {
  const body = root?.querySelector('[data-course-body]');
  if (!body) throw new Error(`#${root?.id}에 수업 대응 자리([data-course-body])가 없다`);
  body.innerHTML = courseHtml();
}
