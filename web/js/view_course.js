// 수업 대응 탭(#s11, 상단 탭 셋째 "수업 대응"). 화면 v3 Task 6(설계 docs/superpowers/specs/2026-12-06-screen-v3-design.md 6.6),
// 설명 Task 6 B안 표형 개편(설계 docs/superpowers/specs/2026-12-12-explain-rank-design.md 5.4, 사용자 결정 2026-12-12).
// - 목적: 발표 때 서비스를 모르는 비전공자에게 "과제가 요구한 것 → 서비스가 한 것 → 화면에서 보는 곳"을 아주 쉽게 보임.
//   우리가 얼마나 잘했는지 스스로 평가하지 않는다(최소·우수 칩·열·개수 없음, 충족 여부 낱말 없음. 자료의 level은 남기되 요건 표에는 쓰지 않는다)
// - 12-13 사용자 지시("평가기준과 가점기준은 명확하게 우리가 반영한 부분을 언급하고, 또 과제 관련 탭에 첫 페이지로 명시"): 위 규칙을 일부 바꾼다.
//   가점 기준 = 과제 안내의 우수 기준("높은 점수를 받기 위한 방향", 과제 안내에 '가점' 낱말 없음). 첫 화면 = 평가 기준 상자(이 서비스의 대응 열) →
//   우수 기준 상자(level '우수' 9행을 요건 행 자료 그대로, 행 표지 data-course-excellent) → 요건 묶음. 우수 기준 이름과 반영 내용은 보인다.
//   자기 점수·충족 여부 낱말(충족·미충족·완료·달성 등)·개수 집계는 여전히 쓰지 않는다
// - 과제 안내(docs/course/과제안내_2026-11-21.md: 2장 필수 요건 R1–R5, 5장 제출물, 6장 평가 기준, 7장 유의사항)의 기준을 한 행씩 옮긴다.
//   행 = id('R3-2' 꼴, 묶음-순번) · criterion(과제 원문, 서술형은 요약) · ask(과제 요구사항 쉬운 요약) · plain(서비스 대응, 쉬운 핵심형 명사형) ·
//   caveat(단서 작은 줄, 없으면 '') · where(확인 위치 링크) · response(사실 확인을 거친 대응 근거 문장, 화면에 쓰지 않음) · level(과제의 기준 구분, 화면에 쓰지 않음)
// - plain·caveat는 response의 사실만 쉬운 말로 다시 쓴다(새 주장 없음). 예외 셋은 설명 계획이 정한 것: R2 키 행의 카카오 키 문장(Fable 3회차 I1,
//   로드뷰 미니 창 Task 5b가 빠지면 컨트롤러가 "로드뷰 = 새 창 링크"로 바꾼다), 이번에 생긴 화면(구역 카드 색 근거 = R5 해석 행,
//   ③-7 점검 순위 산정 방법 = R3 우수 행 위치 링크)
// - 정직성 단서(시계열 없음·경사 지수와 구별 안 됨·동 단위 60mm 순위는 무작위와 구별 안 됨·계산 코드 비공개·단위 비교 단정하지 않음·한계 6·11·
//   예보 격자 5km·녹화본 등록 대상·이용 조건 확인 상태)는 plain 또는 caveat에 남긴다(tests/web/view_course.test.js REQUIRED가 행 id별로 고정)
// - 문체(사용자 지시 2026-12-12): 핵심형 명사형, 구어체 금지, 서비스 대상 표기 = "대상자", 대상 인물 = "의사결정 담당자"(상단 탭 이름 "담당자용"은 그대로).
//   ask·plain은 띄어 쓴 가운뎃점(" · ") 구절 3개 이하·80자 이하. 전문 용어(AUC·SHAP·LISA·Moran's I·EPSG·LightGBM …)는 쉬운 이름 뒤 괄호 안에서만
// - 후속 수정 G4-e(12-07 사용자 "미정 이런 거 떼. 보기 안 좋아"): 상태 칸·상태 칩·상태 뜻 줄·맨 위 상태 개수 없음(대응 문장이 사실을 말한다).
//   R2 우수 Workers 행 = 예보 Task 7 Pages Functions 예보 중계, R3 우수 = Task 8 ③-6 변수 선정 근거, 시연 녹화본 = 제출 DB 등록 대상,
//   유의사항 라이선스 = DATA_LICENSE.md(이용 조건과 확인 상태), 유의사항 출처 = Task 7 ⑧ 참고문헌 #s10. response의 단서는 수정 1회차 사실 확인 결과,
//   최종 검토(12-07) C7(R3 우수 타당성 결과 전부)·C10(R3 최소 "시계열 없음")
// - 위치 링크: 이 서비스 절은 '#'+절 id(main.js가 data-goto로 지금 고른 구·강우 시나리오를 이어 간다. 위치 이름이 상자 번호로 시작하면
//   data-goto-slide도 달아 그 상자를 보인다, 최종 검토 A2), 저장소 파일은 GITHUB + 경로(새 창).
//   팀 공유 사이트(비공개) 주소는 넣지 않는다. 서비스 주소는 이 페이지 자신이라 링크 대신 글자로 적는다
// - 모양(시안 B안, main.css): 머리 카드 → 묶음 이동 단추 9개(<button>, 누르면 그 묶음 상자로 scrollIntoView + 초점. 해시 주소는 쓰지 않는다:
//   이 사이트의 해시는 절·상태 주소다) → 평가 기준 표 → 우수 기준 표 → 묶음마다 3열 표(과제 요구사항 · 서비스 대응 · 확인 위치)(12-13 순서).
//   모든 묶음은 DOM에 그대로
// - 행마다 data-course-row="<id>"(smoke가 페이지 HTML에서 센다. 다른 smoke 표지 class="src" 등은 쓰지 않는다)
// - 주제 풀이 단추(용어 풀이 창 개편 Task 3, topics.topicButtonHtml): 머리 카드 끝 "주제 풀이" 줄에 4개(사용 데이터 · 지표 · 공간분석 · AI 학습),
//   R3·R4·R5 묶음 머리(<div class="course-group-head">) 마지막 자식으로 "주제 풀이" 하나씩. 누르면 glossary.js 문서 누르기 위임이 풀이 창을 연다
//   (smoke 줄 "topic buttons on the page"가 class="topic-btn"을 센다: index.html 4 + 여기 7)
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/view_course.test.js, smoke_all.ps1의 COURSE_ROWS.length).
import { esc } from './tablehtml.js';
import { topicButtonHtml } from './topics.js';

export const GITHUB = 'https://github.com/seongwoo-parkk/seoul-banjiha-flood-priority/blob/main/';

const gh = (label, path) => Object.freeze({ label, href: `${GITHUB}${path}` });
const sec = (label, id) => Object.freeze({ label, href: `#${id}` });
/** 요건 행 하나. 묶음 = id의 마지막 '-' 앞. */
const row = (id, level, criterion, response, where, { ask, plain, caveat = '' }) => Object.freeze({
  id, group: id.slice(0, id.lastIndexOf('-')), level, criterion, response, where: Object.freeze(where), ask, plain, caveat,
});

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

/** 표 머리(B안 3열). 좁은 화면(900px 이하)에서는 칸마다 같은 글자를 data-label 머리로 쓴다(main.css). */
export const COURSE_HEADS = Object.freeze(['과제 요구사항', '서비스 대응', '확인 위치']);

/** 묶음(과제 안내 순서): id, name(이동 단추·제목의 짧은 이름), lead(묶음 요구 한 줄 요약). */
export const COURSE_GROUPS = Object.freeze([
  { id: 'R1', name: '목표 설정', lead: '과제 요구: 목표 유형 선택과 문제·대상자·의사결정 정의' },
  { id: 'R2', name: '서비스 구현', lead: '과제 요구: 분석 결과의 공개 웹 서비스화' },
  { id: 'R3', name: '지표', lead: '과제 요구: 현상을 재는 지표의 정의와 해석' },
  { id: 'R4', name: '공간분석', lead: '과제 요구: 좌표계 명시와 공간분석 기법 적용' },
  { id: 'R5', name: '예측 모형', lead: '과제 요구: 예측 모형의 비교·검증·해석과 지도 반영' },
  { id: '제출물', name: '제출물', lead: '과제 요구: 서비스 주소·공개 저장소·AI 도구 사용 내역' },
  { id: '유의사항', name: '유의사항', lead: '과제 요구: 인과 단정 금지·자료 보호와 이용 조건·출처 표기·시연 녹화본' },
].map(Object.freeze));
/** 평가 기준 묶음(이동 단추 첫째, 12-13). 우리 점수는 없다(배점 = 과제가 정한 값). */
export const COURSE_SCORE_GROUP = Object.freeze({
  id: '평가 기준', name: '평가 기준', lead: '배점·평가 질문 = 과제 안내 원문(합계 100점) · 이 서비스의 대응 = 질문별 핵심 한 줄 · 확인 위치 = 근거 화면',
});
/** 우수 기준 묶음(이동 단추 둘째, 12-13 사용자 지시: 가점 기준 = 과제 안내의 우수 기준). 행 = COURSE_ROWS 중 level '우수'. */
export const COURSE_EXCELLENT_GROUP = Object.freeze({
  id: '우수 기준', name: '우수 기준',
  lead: '과제 안내: 최소 기준 = 감점 없이 통과하는 선, 우수 기준 = 높은 점수를 받기 위한 방향 · 우수 기준 9개와 이 서비스의 반영',
});
/** 우수 기준 표 머리(좁은 화면 data-label 머리도 같은 글자). */
export const COURSE_EXCELLENT_HEADS = Object.freeze(['우수 기준', '이 서비스의 반영', '확인 위치']);

// R2 API 키 행의 카카오 지도 키 문장(설명 계획 Task 6, Fable 3회차 I1). 키 = Cloudflare 환경 변수 KAKAO_JS_KEY, /api/kakao-key가 내려줌
const KAKAO_KEY_LINE = '카카오 지도 키 = 브라우저용 공개 키(등록 도메인에서만 동작) · 저장소·화면 코드에 없음 · 브라우저 통신에는 보임';

export const COURSE_ROWS = Object.freeze([
  // ---- R1 목표 설정(유형 B의 "반드시 정의할 것" 세 항목과 성공의 기준) ----
  row('R1-1', '', '세 유형(A 학술적 분석 · B 실무 pain point 해결 · C 새로운 서비스 개발) 중 주 유형 하나 선택',
    '주 유형 = B 실무 pain point 해결', [S1_GOAL, README_GOAL],
    { ask: '세 가지 과제 유형 중 주 유형 하나 선택', plain: '주 유형 = 실무 문제 해결형(과제 유형 B)' }),
  row('R1-2', '', 'B 유형 정의: 문제를 겪는 주체(지자체·공공기관·기업·시민)',
    '주체 = 구청·동 주민센터의 반지하 침수 대응 담당자', [S1_GOAL, README_GOAL],
    { ask: '문제를 겪는 주체 정의', plain: '대상자 = 구청·동 주민센터 반지하 침수 대응 의사결정 담당자' }),
  row('R1-3', '', 'B 유형 정의: 현재 방식의 한계',
    '침수 이력 명단과 자치구 단위 예보에 의존 → 구 안 순서를 정할 공개 기준 없음(② 비 오기 전 · 예보 당일 · 빈틈)',
    [sec('②-1–②-3 현재 대응과 빈틈', 's2'), README_GOAL],
    { ask: '현재 대응 방식의 한계 정의', plain: '침수 이력 명단과 자치구 단위 예보에 의존 → 구 안 점검 순서를 정할 공개 기준 없음(②)' }),
  row('R1-4', '', 'B 유형 정의: 이 분석이 도울 의사결정',
    '우기 전 점검과 호우특보 뒤 사전 연락을 구 안 어느 100m 구역부터 할지 결정', [S1_GOAL, S3],
    { ask: '분석이 지원할 의사결정 정의', plain: '우기 전 점검과 호우특보 뒤 사전 연락을 구 안 어느 100m 구역부터 할지 결정' }),
  row('R1-5', '', 'B 유형 성공의 기준: 실무자가 결과를 보고 무엇을 다르게 결정할 수 있는가',
    '구 안 100m 구역 점검 순서와 동 주민센터별 점검 대상 목록 · 같은 점검 범위에서 실제 피해 기록을 무작위·단순 규칙·과거 이력 순서보다 많이 포함하는지 검증(⑤)',
    [S3, sec('⑤ 예측·검증', 's5')],
    { ask: '성공 기준: 결과에 따른 실무 결정의 변화',
      plain: '구 안 100m 구역 점검 순서·동 주민센터별 점검 목록 · 같은 점검 범위의 피해 기록 포함을 무작위·단순 규칙·과거 이력 순서와 비교(⑤)' }),

  // ---- R2 Cloudflare 서비스 형태의 결과물 ----
  row('R2-1', '최소', 'Cloudflare Pages(또는 Workers)로 배포되어 로그인 없이 열리는 공개 URL',
    'Cloudflare Pages 배포, 로그인 없이 열림: https://seoul-banjiha-flood-priority.pages.dev/', [README],
    { ask: '로그인 없는 공개 주소', plain: 'Cloudflare Pages 배포 · 로그인 없이 공개 주소로 접속' }),
  row('R2-2', '최소', '코드·데이터 처리 과정이 담긴 GitHub 공개 저장소 (Pages와 연동)',
    '공개 저장소 github.com/seongwoo-parkk/seoul-banjiha-flood-priority · main 브랜치의 web/ 폴더(화면)와 functions/ 폴더(예보 중계 서버 함수)를 Pages가 배포(README 맨 위 주소 목록) · 분석 코드와 실행 순서 포함',
    [README, README_RUN, gh('scripts/course/run_all.ps1', 'scripts/course/run_all.ps1')],
    { ask: '작업 과정이 담긴 공개 저장소(사이트와 연동)',
      // "포함"(response 그대로): 반경 500m 상대 고도 계산 코드는 비공개(R4-2)라 "공개"로 쓰지 않는다(수정 1회차)
      plain: '분석 코드와 실행 순서 포함 · 저장소의 화면(web/)·서버 함수(functions/) 폴더를 Pages가 배포' }),
  row('R2-3', '최소', '정적 보고서가 아니라 사용자가 조작하는 기능이 1개 이상 있을 것 (지역 선택, 필터, 시나리오 입력, 검색 등)',
    '담당자 탭: 대상 구 선택, 점검 범위(최우선·우선·차순위까지), 강우 시나리오(기상청 예보 앞으로 3일(4–7일은 비 올 가능성)·기상청 예보 앞으로 24시간 · 예보 가정(시연) 2개 · 과거 호우 재현 2개 · 가상 강우 집중), 지도 구역 누르기와 구역 목록, 동별 현황',
    [S3, S4],
    { ask: '사용자 조작 기능 1개 이상',
      plain: '담당자용 탭: 구 선택 · 점검 범위·강우 시나리오(기상청 예보 포함) 변경 · 지도 구역 누르기·구역 목록·동별 현황' }),
  // 예보 Task 7: 기상청 키를 쓰게 되어 "키·토큰을 쓰지 않는 정적 사이트"는 더 이상 맞지 않는다. 키 = Cloudflare Pages 환경 변수(Secret)
  // KMA_SERVICE_KEY(·KMA_MID_SERVICE_KEY), 로컬 시험은 git 제외 파일(공개 반출 거부, publish.DENY_PATH). 카카오 키 문장 = 위 KAKAO_KEY_LINE
  row('R2-4', '최소', 'API Key·토큰은 저장소와 프론트엔드 코드에 노출 금지 (Cloudflare 환경 변수 또는 Workers 사용)',
    '기상청 예보 인증키 = Cloudflare 환경 변수(Secret)에만, 서버 함수만 읽음 · 저장소·화면 코드·응답에 키 없음(로컬 시험용 키 파일은 git 제외, 공개 저장소에 없음) · 배경지도 = 키 없는 OpenStreetMap 타일',
    [README_SERVICE, README_RUN],
    { ask: '인증키·토큰의 저장소·화면 코드 노출 금지',
      plain: '기상청 예보 인증키 = 사이트 서버의 비밀 설정값에만 보관 · 저장소·화면 코드·응답에 없음', caveat: KAKAO_KEY_LINE }),
  // 예보 Task 7(컨트롤러 판정 2): 상태 낱말 없이 지금 있는 것(Pages Functions 예보 중계, 키 Secret, 순위 계산 = 브라우저)과 위치만
  row('R2-5', '우수', 'Workers로 외부 API 프록시, 예측 API, 데이터 갱신 등 백엔드 기능 구현',
    '백엔드 기능: Cloudflare Pages Functions(Workers 기반 서버 함수)가 기상청 단기·중기예보를 중계 · 인증키 = 서버 비밀값(Cloudflare Secret)에만, 저장소·화면 코드·응답에 없음 · 서버는 필요한 값(격자별 최대 1시간 강수량, 4–7일 뒤 강수확률·날씨)만 돌려주고 순위 계산은 브라우저(담당자 탭 기상청 예보 시나리오)',
    [S3, gh('functions/api/forecast.js', 'functions/api/forecast.js'), gh('functions/_lib/kma.js', 'functions/_lib/kma.js'), README_SERVICE, README_RUN],
    { ask: '서버(백엔드) 기능 구현', plain: '서버 함수(Workers 기반)의 기상청 단기·중기예보 중계 · 필요한 값만 전달, 순위 계산은 브라우저' }),
  row('R2-6', '우수', '서비스의 목적(R1)에 맞춘 화면 흐름과 시각적 서사',
    '담당자용 탭(점검 순위 → 동별 현황)과 서비스 소개·검증 탭(① 피해 지역 → ② 현재 대응과 빈틈 → ③ 지표 → ④ 공간분석 → ⑤ 예측·검증 → ⑥ 강우 시나리오 → ⑦ 한계·시사점)',
    [S3, sec('① 호우마다 다른 피해 지역', 's1')],
    { ask: '목적에 맞춘 화면 흐름과 시각적 서사',
      plain: '담당자용 탭: 점검 순위 → 동별 현황 · 서비스 소개·검증 탭: ① 피해 지역부터 ⑦ 한계·시사점까지 순서대로 배치' }),
  row('R2-7', '우수', '별도 보고서·PPT 없이 목표 → 지표 → 공간분석 → 예측 → 한계와 시사점이 서비스 안에서 읽히는 구성',
    '①-1 서비스 목표 → ③ 지표 → ④ 공간분석 → ⑤ 예측·검증 → ⑦ 한계·시사점을 서비스 화면 안에 배치',
    [S1_GOAL, sec('③ 지표', 's7'), sec('④ 공간분석', 's8'), sec('⑤ 예측·검증', 's5'), sec('⑦ 한계·시사점', 's6')],
    { ask: '보고서 없이 서비스 안에서 읽히는 분석 흐름',
      plain: '목표(①-1) → 지표(③) → 공간분석(④) → 예측·검증(⑤) → 한계·시사점(⑦)을 화면 안에 배치' }),

  // ---- R3 지표 ----
  row('R3-1', '최소', '현상을 측정하는 지표를 1개 이상 사용하고, 정의식 · 공간 단위 · 기준 시점 · 데이터 출처를 명시',
    '지표 카드 8장(③-2): 카드마다 식 · 측정 단위 · 시점 · 출처 · 해석 · 공간 단위 = 행정동(지표 7개), 100m 구역(점검 단계 카드)',
    [sec('③-2 지표 카드', 's7'), README_IND],
    { ask: '지표의 정의식·공간 단위·기준 시점·출처 명시',
      plain: '지표 카드 8장(③-2): 식·측정 단위·시점·출처·해석 · 공간 단위 = 행정동 7장, 100m 구역 1장(점검 단계)' }),
  // 과제 기준이 "(가능하면) 시간적 변화"라, 지표에 시계열이 없어 시간 변화 해석은 없다고 밝힌다(수정 1회차).
  // 최종 검토 C10: "지표마다 기준 시점 하나"는 틀림(구 안 상대 위험 = 고른 강우 시나리오, 기초생활수급자 비율 = 수급자 2024년·인구 2025년 4/4분기,
  // indicators.json time) → "시계열 없음"으로 쓴다
  row('R3-2', '최소', '지표의 공간적 분포와 (가능하면) 시간적 변화를 해석',
    '공간 분포: 동별 입지 민감도(서울 60mm 기준) 지도와 해설(③-5) · 시간 변화: 지표마다 시계열 없음(정적 특성 = 건축물대장 2026-10 등 한 시점, 인구 지표 = 2024–2025 자료) → 지표의 시간 변화 해석 없음 · 참고: 2022·2025년 호우별 구 침수 기록 비교(①-2 · ①-3, 해마다 기록 방식 다름)',
    [sec('③-5 입지 민감도 지도', 's7'), sec('①-3 구별 침수 기록', 's1')],
    { ask: '지표의 공간 분포와 시간 변화 해석',
      plain: '공간 분포 = 동별 입지 민감도 지도와 해설(③-5) · 시간 변화 = 지표 시계열 없음, 해석 없음',
      caveat: '고정 특성 = 건축물대장 2026-10 등 한 시점, 인구 지표 = 2024–2025 자료 · 참고: 2022·2025년 호우별 구 침수 기록 비교(①-2·①-3, 해마다 기록 방식 다름)' }),
  // Task 8: ③-6 변수 선정 근거 상자(모형 변수 7개마다 고른 이유 + 한계 2줄). 타당성 검토 결과 한정어(경사 지수와 구별 안 됨)는 그대로.
  // 최종 검토 C7: 타당성 결과를 줄이지 않는다(e1 판정 dong_a_random 구별 안 됨 Z 0.37, dong_b_random 나음 Z 2.73, cell_a_L0 구별 안 됨,
  // 경사 상관은 모형 입력이라 구성상 예상 = 노트북 02 셀 8). 설명 Task 4: ③-7 점검 순위 산정 방법(지표 결합 → 순위 → 단계 흐름도) 위치 링크
  row('R3-3', '우수', '수업 지표를 결합하거나 변형해 새 지표를 개발하고, 구성 변수 선정 근거·정규화·가중치 방식과 타당성 검토(다른 지표와의 상관, 사례 지역 확인 등)를 제시',
    '새 지표: 구 안 상대 위험 · 입지 민감도(서울 60mm 기준) = 입지계수(LQ)를 변형한 FLQ(③-1) · 정규화 = 구 또는 서울 전체 평균 대비 배수 · 가중치 = AI 모형이 학습한 값 · 타당성 검토 = 동 특성과의 순위상관(③-3)과 2025년 표본 밖 검증(③-4 · ⑤-3), 결과: 동 평균 경사와 상관이 가장 강함(경사 = 모형 입력 → 구성상 예상) · 동 단위 구 전체 60mm 균일 순위는 무작위와도 구별 안 됨, 실제 강우 순위만 무작위보다 많이 찾음 · 100m 구역 60mm 균일 순위는 경사 지수와 구별 안 됨 · 구성 변수 선정 근거 = 모형 변수 7개마다 고른 이유와 한계 2줄(③-6)',
    [sec('③-1 FLQ', 's7'), sec('③-3 지표 타당성', 's7'), sec('③-6 변수 선정 근거', 's7'), sec('③-7 점검 순위 산정 방법', 's7'), sec('⑤-3 2025년 호우 검증', 's5')],
    { ask: '새 지표 개발과 변수 선정 근거·정규화·가중치·타당성 검토',
      plain: '새 지표 = 구 안 상대 위험·입지 민감도(입지계수 변형) · 정규화 = 평균 대비 배수, 가중치 = AI 모형 학습값 · 선정 근거(③-6)',
      caveat: '타당성 검토(③-3·③-4) 결과: 동 평균 경사와 상관이 가장 강함(경사 = 모형 입력, 구성상 예상) · 동 단위 60mm 순위는 무작위와 구별 안 됨, 실제 강우 순위만 무작위보다 많이 찾음 · 100m 구역 60mm 순위는 경사 지수와 구별 안 됨' }),

  // ---- R4 공간분석 ----
  row('R4-1', '최소', '좌표계(CRS)를 명시하고, 거리·면적 계산은 투영좌표계(예: EPSG:5179)에서 수행',
    '분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르) 명시(④-1 · 바닥글) · 거리·면적 계산 = 투영좌표계(EPSG:5179)',
    [sec('④-1 공간분석 기법', 's8'), gh('README 서비스 구조(좌표계)', 'README.md#서비스-구조')],
    { ask: '좌표계 명시와 투영(평면) 좌표계의 거리·면적 계산',
      plain: '분석 좌표계 = 한국 평면 좌표(EPSG:5179) · 지도 표시 = 웹 지도 좌표(EPSG:3857) · 거리·면적 계산 = 분석 좌표계' }),
  row('R4-2', '최소', '2가지 이상 기법 중 하나: 공간조인(sjoin)·오버레이(intersection)·버퍼를 이용한 변수 생성',
    '점-폴리곤 공간조인(침수흔적 도형 안 반지하 주택 판정), 반경 500m 이웃 상대고도(계산 코드 비공개), 2010·2011년 침수흔적까지 최단 거리(④-1)',
    [sec('④-1 공간분석 기법', 's8'), gh('scripts/panel/02_panel_base.py', 'scripts/panel/02_panel_base.py'),
      gh('src/floodrisk/course/features.py', 'src/floodrisk/course/features.py')],
    { ask: '위치 결합(공간조인)·반경(버퍼) 등으로 변수 생성',
      plain: '침수흔적 도형 안 반지하 주택 판정(공간조인) · 반경 500m 이웃 대비 상대 고도 · 2010·2011년 침수흔적까지 최단 거리(④-1)',
      caveat: '반경 500m 이웃 대비 상대 고도 = 계산 코드 비공개' }),
  row('R4-3', '최소', '2가지 이상 기법 중 하나: 격자(100m 등) 또는 행정동 단위 집계와 단위 간 비교',
    '100m 구역(격자)과 행정동 두 단위로 집계 · 같은 AI 모형의 상위 10% 포착률을 두 단위로 비교(④-2)',
    [sec('④-2 분석 단위에 따른 차이', 's8'), NB2],
    { ask: '100m 격자·행정동 단위 집계와 단위 간 비교',
      plain: '100m 구역(격자)·행정동 두 단위 집계 · 같은 AI 모형의 상위 10% 점검 시 기록 포착률 비교(④-2)' }),
  row('R4-4', '우수', "공간 자기상관(Moran's I, LISA)으로 군집·이상지역 확인",
    "2025년 동별 잔차의 공간 자기상관(Moran's I) 검정과 국지 공간 군집(LISA) 지도·표(④-3 · ④-4) · 전역 검정에서 잔차 군집 뚜렷하지 않음 → 국지 등급은 참고용",
    [sec('④-4 국지 공간 군집', 's8'), NB2],
    { ask: '공간 군집과 이상 지역 확인(공간 자기상관)',
      plain: "2025년 동별 예측 오차의 공간 자기상관 검정(Moran's I) · 국지 공간 군집(LISA) 지도·표(④-3·④-4)",
      // 검정 대상 = 9개 구 중 보정 예측 1건 이상인 동 49개(섬 2개 제외, e6.json 주석). 서울 전체가 아니다(수정 1회차)
      caveat: '대상 동 전체(9개 구 49개 동) 검정에서 오차 군집 뚜렷하지 않음 → 국지 군집 등급은 참고용' }),
  row('R4-5', '우수', '예측 오차(잔차)의 공간 분포를 확인하고 해석',
    '2025년 동별 잔차 등급 지도·표(과소·과대 예측, ④-3) · 잔차 = 포아송 가정의 표준화 값', [sec('④-3 2025년 잔차 등급', 's8'), NB2],
    { ask: '예측 오차의 공간 분포 확인과 해석', plain: '2025년 동별 예측 오차 등급 지도·표(④-3) · 과소 예측·과대 예측 동 구분',
      caveat: '예측 오차 = 포아송 분포 가정의 표준화 값' }),
  row('R4-6', '우수', '공간 단위 선택(MAUP)이 결과에 주는 영향 검토',
    '동 대 100m 구역 상위 10% 포착률 비교(④-2): 같은 사건·입력·순위 18개 비교 모두 100m 구역이 높음 · 실제 기록 기준 상한도 100m 구역이 높아 무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개(섞임) → 어느 단위가 낫다고 단정하지 않음(노트북 02)',
    [sec('④-2 분석 단위에 따른 차이', 's8'), NB2],
    { ask: '공간 단위 선택이 결과에 주는 영향 검토',
      plain: '동과 100m 구역의 상위 10% 포착률 비교(④-2) · 같은 사건·입력·순위 18개 비교 모두 100m 구역이 높음',
      caveat: '실제 기록 기준 상한도 100m 구역이 높음 → 무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개(섞임) · 어느 단위가 낫다고 단정하지 않음' }),

  // ---- R5 머신러닝 예측모델 ----
  row('R5-1', '최소', '예측 대상(y)과 그 의미를 정의 (회귀 또는 분류)',
    '분류: 반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부(⑤-1)', [sec('⑤-1 검증 설계', 's5'), NB1],
    { ask: '예측 대상과 그 의미 정의', plain: '분류 예측: 반지하 주택(필지)이 그해 서울시 침수흔적도 도형 안에 들었는지 여부(⑤-1)' }),
  row('R5-2', '최소', '기준 모형(선형회귀·Ridge·Lasso·로지스틱) 1개 + 트리 계열(Random Forest·Gradient Boosting·XGBoost·LightGBM) 1개 이상 비교',
    '기준 통계 모형(로지스틱)과 AI 모형(LightGBM) 비교, 제약 없는 AI 모형과 단순 지수도 함께(⑤-2)',
    [sec('⑤-2 교차검증과 모형 선택', 's5'), gh('src/floodrisk/course/models.py', 'src/floodrisk/course/models.py')],
    { ask: '기준 모형 1개와 트리 계열 모형 1개 이상 비교',
      plain: '기준 통계 모형(로지스틱)과 AI 모형(LightGBM) 비교 · 제약 없는 AI 모형·단순 지수도 함께 비교(⑤-2)' }),
  row('R5-3', '최소', '학습·검증·테스트 분리와 K-fold 교차검증으로 하이퍼파라미터 선택',
    '학습 2020–2024년 · 자치구 단위 5개 묶음 교차검증으로 AI 모형 설정 24개 중 선택 · 시험 = 학습에 쓰지 않은 2025년 8월 13일 호우(⑤-1 · ⑤-2) · 단서: 설계 때 2025년 결과 일부 참고(한계 6), AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 사용(한계 11)',
    [sec('⑤-1 검증 설계', 's5'), gh('src/floodrisk/course/cv.py', 'src/floodrisk/course/cv.py')],
    { ask: '학습·검증·시험 자료 분리와 교차검증으로 모형 설정 선택',
      plain: '학습 = 2020–2024년 · 구 단위 5개 묶음 교차검증으로 모형 설정 24개 중 선택 · 시험 = 학습 밖 2025년 8월 13일 호우',
      caveat: '설계 때 2025년 결과 일부 참고(한계 6) · AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 사용(한계 11)' }),
  row('R5-4', '최소', '적절한 평가지표 보고 (회귀: RMSE·MAE·R², 분류: AUC·F1·정밀도·재현율)',
    '맞힐 확률(AUC)과 포착률(⑤-2–⑤-5) · ⑤-6 펼쳐 보기의 필지 지표 표에 맞힐 확률(AUC) · 정밀도 · 재현율 · 정밀도·재현율 조화 평균(F1)',
    [sec('⑤ 예측·검증', 's5'), README_PERF],
    { ask: '분류 성능 평가지표 보고',
      plain: '맞힐 확률(AUC)과 포착률(⑤-2–⑤-5) · 필지 지표 표(⑤-6 펼쳐 보기): 정밀도·재현율·두 값의 조화 평균(F1)' }),
  // 설명 Task 3: 구역 카드 "색 근거"(조건 6개 몫 막대·방사형) = 같은 기여도 계산을 구역 단위로 나눈 값. 단서 = 카드의 고정 단서 줄 그대로
  row('R5-5', '최소', '변수 중요도 또는 SHAP으로 결과 해석',
    '점수 기여도(SHAP) 주효과 그림과 묶음별 평균, 섞었을 때 성능 감소(순열 중요도)(⑤-7)', [sec('⑤-7 AI 모형 해석', 's5'), NB1, S3],
    { ask: '변수 중요도 또는 점수 기여도(SHAP)로 결과 해석',
      plain: '점수 기여도(SHAP) 그림·묶음별 평균, 섞었을 때 성능 감소(⑤-7) · 구역 카드 색 근거: 조건 6개 몫 막대·방사형',
      caveat: '색 근거 = 기록과의 연관, 원인 아님 · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함' }),
  row('R5-6', '최소', '예측값을 지도로 표현하고 서비스에 반영',
    '담당자 탭 100m 구역 점검 순위 지도(AI 모형 예측값 순서) · 동별 현황의 동 안 구역 지도', [S3, S4],
    { ask: '예측값의 지도 표현과 서비스 반영', plain: '담당자용 탭: 100m 구역 점검 순위 지도(AI 모형 예측값 순서) · 동별 현황의 동 안 구역 지도' }),
  row('R5-7', '우수', '공간 누수(spatial leakage)를 고려한 검증 (예: 자치구 단위 GroupKFold, 공간 블록 교차검증)',
    '자치구 단위 5개 묶음 교차검증(공간 블록)으로 모형 선택, 시간 밖 2025년 호우로 시험(⑤-1 · ⑤-2)',
    [sec('⑤-2 교차검증과 모형 선택', 's5'), gh('src/floodrisk/course/cv.py', 'src/floodrisk/course/cv.py')],
    { ask: '공간 누수(이웃 지역 자료로 성능이 부풀려지는 문제)를 고려한 검증',
      plain: '자치구 단위 5개 묶음 교차검증(공간 블록)으로 모형 선택 · 학습 기간 밖 2025년 호우로 시험(⑤-1·⑤-2)' }),
  // 예보 Task 7(설계 6.4 "R5 우수 시나리오 → 예보 입력 반영"). 단서 = 설계 6.2 상시 한 줄(5km 격자)·6.7 정직한 한계(같은 비면 구 안 순서 거의 그대로)
  row('R5-8', '우수', '예측 결과로 시나리오 분석 (예: 역 신설 시 접근성·수요 변화)',
    '강우 시나리오 분석: 구 전체 강우량별 지수 변화 · 구 안 순서 안정성 · 집계 방식 비교 · 강우 구간별 과거 기록 비율(⑥) · 담당자 탭 강우 시나리오에 기상청 단기·중기예보 입력(앞으로 3일(4–7일은 비 올 가능성) · 앞으로 24시간) → 예보 강우로 구역 순위·점검 단계를 다시 매기고 예보 최대 1시간 강수량에 따라 권고 단계와 제안 점검 범위(상위 10·20%) 표시(⑥-5) · 시연용 예보 가정(시간당 40·60mm), 과거 호우 재현 2개, 가상 강우 집중 · 단서: 예보 격자 5km라 구 안 강우 차이는 작음, 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로',
    [sec('⑥ 강우 시나리오 분석', 's9'), sec('⑥-5 기상청 예보 입력', 's9'), S3],
    { ask: '예측 결과를 이용한 시나리오 분석',
      plain: '강우량별 지수·구 안 순서 변화 분석(⑥) · 기상청 예보 입력 → 구역 순위·점검 단계 재산정(⑥-5) · 과거 호우 재현·가상 강우 집중',
      caveat: '예보 격자 5km라 구 안 강우 차이는 작음 · 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로' }),

  // ---- 제출물(과제 안내 5장) ----
  row('제출물-1', '', 'Cloudflare 서비스 URL: 로그인 없이 작동',
    'https://seoul-banjiha-flood-priority.pages.dev/ (Cloudflare Pages, 로그인 없음)', [README],
    { ask: '로그인 없이 작동하는 서비스 주소', plain: 'https://seoul-banjiha-flood-priority.pages.dev/ (Cloudflare Pages, 로그인 없음)' }),
  row('제출물-2', '', 'GitHub 저장소: 분석 노트북, 서비스 코드, requirements.txt, README(목표·데이터 출처·실행 방법·지표 정의·모델 성능)',
    '노트북 2개(자료·모형·검증 / 지표·공간분석), 서비스 코드 web/·functions/, requirements.txt(판 고정), README 다섯 절 모두 있음',
    [NB1, NB2, gh('web/index.html', 'web/index.html'), gh('functions/api/forecast.js', 'functions/api/forecast.js'), gh('requirements.txt', 'requirements.txt'),
      README_GOAL, README_SOURCES, README_RUN, README_IND, README_PERF],
    { ask: '분석 노트북·서비스 코드·패키지 목록·README가 담긴 저장소',
      plain: '분석 노트북 2개 · 서비스 코드(web/·functions/)·패키지 목록(requirements.txt) · README 다섯 절 모두 포함' }),
  row('제출물-3', '', 'AI 도구 사용 내역: README에 사용한 도구와 활용 범위를 간단히 기록',
    'README AI 도구 사용 내역 절: 도구(Claude Code), 쓴 범위, 사람이 정한 것, 검증 방법', [gh('README AI 도구 사용 내역', 'README.md#ai-도구-사용-내역')],
    { ask: 'README의 AI 도구 사용 내역 기록', plain: 'README AI 도구 사용 내역 절: 사용 도구(Claude Code)·활용 범위·사람이 정한 것·검증 방법' }),

  // ---- 유의사항(과제 안내 7장. API 키 항목은 R2 최소 기준 행) ----
  row('유의사항-1', '', '상관관계를 인과관계로 단정 금지(A 유형은 해석의 한계를 서비스 화면이나 README에 기록)',
    '한계 8: 순위 = 기록과의 연관, 인과를 뜻하지 않음(⑦ · README) · 지표 카드 해석에도 인과 효과가 아님을 표기',
    [sec('⑦-1 한계', 's6'), gh('README 한계', 'README.md#한계')],
    { ask: '상관관계의 인과관계 단정 금지', plain: '순위 = 과거 기록과의 연관, 원인 아님(⑦ 한계 8·README) · 지표 카드 해석에도 인과 효과 아님 표기' }),
  // 후속 수정 G4-e(컨트롤러 판정 문구): 자료별 이용 조건은 DATA_LICENSE.md(위치 링크)가 밝힌다. README·DATA_LICENSE.md 본문은 그대로다.
  // Part 1 잔여 R2: 이용 조건을 확인하지 못한 자료가 있다는 사실(DATA_LICENSE.md)이 화면에서 사라지지 않게 "확인 상태"도 적는다
  row('유의사항-2', '', '개인정보·민감정보가 포함된 데이터 비공개, 데이터 이용 조건(라이선스) 확인',
    '필지 단위 결과·좌표·100m 구역 단위 기록 수 비공개(README 공개 범위) · 데이터 파생물 CC BY-NC-SA 4.0, 코드 MIT · 자료별 이용 조건과 확인 상태 = DATA_LICENSE.md',
    [gh('README 공개 범위', 'README.md#공개-범위'), README_SOURCES, gh('DATA_LICENSE.md', 'DATA_LICENSE.md'), gh('LICENSE', 'LICENSE')],
    { ask: '개인정보·민감 자료 비공개와 자료 이용 조건 확인',
      plain: '필지 단위 결과·좌표·100m 구역 기록 수 비공개 · 파생 자료 CC BY-NC-SA 4.0, 코드 MIT',
      caveat: '자료별 이용 조건·확인 상태 = DATA_LICENSE.md' }),
  // Task 7: 디자인 참고(브이월드 지도서비스)를 ⑧ 참고문헌(#s10, refs.js 디자인 참고 묶음)에 표기
  row('유의사항-3', '', '다른 사람의 코드·디자인·데이터를 사용했다면 출처 표기',
    '①·② 공개 자료 출처 링크, 바닥글 자료 출처(FABDEM · OpenStreetMap 등), README 데이터 출처 표 · 동봉 Leaflet 라이선스 표기 · ⑧ 참고문헌: 선행 연구·방법·자료·보도 출처(APA 7판)와 디자인 참고 출처(브이월드 지도서비스, 화면 구성·색만 참고)',
    [sec('② 현재 대응과 빈틈', 's2'), sec('⑧ 참고문헌', 's10'), README_SOURCES, gh('README 라이선스', 'README.md#라이선스')],
    { ask: '다른 사람의 코드·디자인·자료 출처 표기',
      plain: '자료 출처: ①·② 링크, 바닥글, README 표 · 지도 라이브러리(Leaflet) 라이선스 · ⑧ 참고문헌: 연구·자료·보도와 디자인 참고',
      caveat: '디자인 참고 = 브이월드 지도서비스, 화면 구성·색만 참고' }),
  // Part 1 잔여 R1: 등록은 아직 하지 않았으므로 끝난 사실처럼 읽히지 않게 "등록 대상"으로 적는다
  row('유의사항-4', '', '발표 당일 서비스가 열리지 않는 경우를 대비한 시연 화면 녹화본 준비',
    '시연 화면 녹화본 = 제출 DB 등록 대상(서비스 화면 밖 제출물)', [],
    { ask: '서비스 장애 대비 시연 화면 녹화본 준비', plain: '시연 화면 녹화본 = 제출 데이터베이스 등록 대상(서비스 화면 밖 제출물)' }),
]);

/** 머리 카드: 이 탭이 무엇인지(lead), 과제 한 줄(task), 서비스 유형·대상자·주소(facts = [이름, 값]), 보는 법(note). */
export const COURSE_INTRO = Object.freeze({
  lead: '과제 평가 기준·우수 기준과 이 서비스의 대응, 요구사항별 확인 위치',
  task: '과제: 도시 지표로 현상 측정 → 공간분석으로 분포와 관계 확인 → 머신러닝 예측 → 누구나 쓰는 Cloudflare 서비스로 공개',
  facts: Object.freeze([
    Object.freeze(['서비스 유형', '실무 문제 해결형(과제 유형 B)']),
    Object.freeze(['대상자', '구청·동 주민센터 반지하 침수 대응 의사결정 담당자']),
    Object.freeze(['서비스 주소', 'https://seoul-banjiha-flood-priority.pages.dev/']),
    Object.freeze(['공개 저장소', 'github.com/seongwoo-parkk/seoul-banjiha-flood-priority']),
  ]),
  note: '원문 = 과제 안내(2026-11-21) 문장, 서술형 항목은 요약 · 확인 위치 = 이 서비스 화면(같은 창), 공개 저장소 파일(새 창 ↗)',
});

/**
 * 평가 기준(과제 안내 6장, 100점): 항목 · 배점 · 평가 질문(과제 글자 그대로) · answer(이 서비스의 대응, 질문별 핵심 한 줄, 12-13 브리프 글자 그대로) ·
 * 근거를 볼 서비스 화면. 우리 점수는 없다.
 */
export const COURSE_SCORE = Object.freeze([
  { item: 'R1 목표 설정과 문제 정의', points: 15, question: '목표가 구체적이고, 분석·서비스 전체가 그 목표를 향하는가',
    answer: '주 유형 = 실무 문제 해결형(과제 유형 B) · 대상자 = 반지하 침수 대응 의사결정 담당자 · 결정 = 비 오기 전 구역 점검·연락 순서',
    where: [S1_GOAL, sec('② 현재 대응과 빈틈', 's2')] },
  { item: 'R3 지표', points: 20, question: '지표가 현상을 타당하게 측정하고, 정의와 해석이 명확한가',
    // 구역 값 분모 = 서울 전체 평균(flow.js ③-7 구역 값 단계)
    answer: '새 지표 = 입지계수(LQ) 변형 · 구역 값 = 서울 평균 대비 배수 · 지표 카드 8장: 정의식·공간 단위·시점·출처',
    where: [sec('③ 지표', 's7')] },
  { item: 'R4 공간분석', points: 20, question: '공간 기법을 적절히 써서 지도만으로는 보이지 않는 사실을 밝혔는가',
    answer: '분석 좌표계(EPSG:5179) · 공간조인·반경 500m·침수흔적 거리 · 단위 비교(MAUP)·예측 오차 군집 검정(LISA)',
    where: [sec('④ 공간분석', 's8')] },
  { item: 'R5 머신러닝 예측', points: 15, question: '검증 절차가 올바르고, 성능과 해석을 정직하게 보고했는가',
    answer: '기준 통계 모형·AI 모형 비교 · 구 단위 묶음 교차검증과 학습 밖 2025년 호우 시험 · 성능과 한계 공개(⑤·⑦)',
    where: [sec('⑤ 예측·검증', 's5'), sec('⑦ 한계·시사점', 's6')] },
  { item: 'R2 서비스 구현', points: 20, question: '사용자가 실제로 쓸 수 있고, 안정적으로 작동하며 보안 수칙을 지켰는가',
    answer: '로그인 없는 공개 주소·저장소 · 구·점검 범위·강우 시나리오 조작 · 서버 함수의 기상청 예보 중계, 인증키 비공개',
    where: [S3, S4] },
  { item: '전달력(서비스의 시각적 서사·발표)', points: 10, question: '데이터로 도시를 설득력 있게 이야기하는가',
    answer: '담당자용 탭: 예보 → 점검 범위 → 구역 근거 → 현장 → 동별 목록 · 소개 탭: ① 피해 지역부터 ⑦ 한계까지',
    where: [sec('① 호우마다 다른 피해 지역', 's1'), sec('⑥ 강우 시나리오 분석', 's9')] },
].map((s) => Object.freeze({ ...s, where: Object.freeze(s.where) })));

// 위치 이름 맨 앞의 상자 번호(①-1, ③-6 …). 그런 링크는 그 상자로 바로 간다(최종 검토 A2: main.js가 절을 그린 뒤 data-goto-slide 상자를 보인다)
const BOX_NO = /^([①-⑧]-\d+)/;
// 위치 링크 하나: 절 해시는 같은 창(data-goto: main.js가 지금 상태의 해시로 고쳐 쓴다), 저장소 파일은 새 창(main.css가 ↗ 표지를 붙인다)
function linkHtml({ label, href }) {
  const h = String(href ?? '');
  if (h.startsWith('#')) {
    const no = BOX_NO.exec(String(label))?.[1];
    return `<a href="${esc(h)}" data-goto="${esc(h.slice(1))}"${no ? ` data-goto-slide="${esc(no)}"` : ''}>${esc(label)}</a>`;
  }
  return `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}
const whereHtml = (where) => (where.length ? `<ul class="course-where">${where.map((w) => `<li>${linkHtml(w)}</li>`).join('')}</ul>` : '–');
const td = (cls, label, inner) => `<td class="col-${cls}" data-label="${esc(label)}">${inner}</td>`;
const thead = (heads) => `<thead><tr>${heads.map(([cls, label]) => `<th scope="col" class="col-${cls}">${esc(label)}</th>`).join('')}</tr></thead>`;

// 요건 표 하나(묶음 하나): 과제 요구사항(쉬운 요약 + 원문 작은 줄) · 서비스 대응(쉬운 말 + 단서 작은 줄) · 확인 위치
const COLS = Object.freeze(['ask', 'plain', 'where'].map((k, i) => Object.freeze([k, COURSE_HEADS[i]])));
function groupTable(rows) {
  const body = rows.map((r) => `<tr data-course-row="${esc(r.id)}">`
    + td('ask', COURSE_HEADS[0], `<p class="course-ask">${esc(r.ask)}</p><p class="course-orig">원문: ${esc(r.criterion)}</p>`)
    + td('plain', COURSE_HEADS[1], `<p class="course-plain">${esc(r.plain)}</p>${r.caveat ? `<p class="course-caveat">단서: ${esc(r.caveat)}</p>` : ''}`)
    + td('where', COURSE_HEADS[2], whereHtml(r.where ?? []))
    + '</tr>').join('');
  return `<table class="course-table">${thead(COLS)}<tbody>${body}</tbody></table>`;
}

// 평가 기준 표(행 표지 없음: smoke가 세는 요건 행이 아니다). 12-13: 평가 질문 뒤에 이 서비스의 대응(answer) 열
const SCORE_COLS = Object.freeze([['item', '항목'], ['points', '배점'], ['question', '평가 질문'], ['answer', '이 서비스의 대응'], ['where', '확인 위치']]);
function scoreTable(items) {
  const body = items.map((s) => `<tr>${td('item', '항목', esc(s.item))}${td('points', '배점', `${esc(s.points)}점`)}`
    + `${td('question', '평가 질문', esc(s.question))}${td('answer', '이 서비스의 대응', esc(s.answer))}`
    + `${td('where', '확인 위치', whereHtml(s.where))}</tr>`).join('');
  return `<table class="course-table course-score">${thead(SCORE_COLS)}<tbody>${body}</tbody></table>`;
}

// 우수 기준 표(12-13): 요건 행 자료 그대로(새 사실 없음). 첫 칸 = 요건 묶음 꼬리표(R2 서비스 구현 꼴) + ask + 원문 줄, 둘째 = plain + 단서, 셋째 = 위치.
// 칸 class는 요건 표와 같아 열 폭(main.css)을 함께 쓴다. 행 표지 = data-course-excellent(data-course-row는 요건 행 36개만: smoke·시험이 센다)
const EXCELLENT_COLS = Object.freeze(['ask', 'plain', 'where'].map((k, i) => Object.freeze([k, COURSE_EXCELLENT_HEADS[i]])));
function excellentTable(rows) {
  const tag = (r) => { const g = COURSE_GROUPS.find((x) => x.id === r.group); return g ? `<span class="course-tag">${esc(jumpLabel(g))}</span> ` : ''; };
  const body = rows.map((r) => `<tr data-course-excellent="${esc(r.id)}">`
    + td('ask', COURSE_EXCELLENT_HEADS[0], `<p class="course-ask">${tag(r)}${esc(r.ask)}</p><p class="course-orig">원문: ${esc(r.criterion)}</p>`)
    + td('plain', COURSE_EXCELLENT_HEADS[1], `<p class="course-plain">${esc(r.plain)}</p>${r.caveat ? `<p class="course-caveat">단서: ${esc(r.caveat)}</p>` : ''}`)
    + td('where', COURSE_EXCELLENT_HEADS[2], whereHtml(r.where ?? []))
    + '</tr>').join('');
  return `<table class="course-table course-excellent">${thead(EXCELLENT_COLS)}<tbody>${body}</tbody></table>`;
}

/** 머리 카드 끝 주제 풀이 단추 [주제 id, 글자](풀이 창 개편 Task 3). */
export const COURSE_TOPICS = Object.freeze([
  ['topic-data', '사용 데이터'], ['topic-index', '지표'], ['topic-spatial', '공간분석'], ['topic-ai', 'AI 학습'],
].map(Object.freeze));
/** 묶음 머리 "주제 풀이" 단추: 묶음 id → 주제 id(다른 묶음 머리는 단추 없음). */
export const GROUP_TOPICS = Object.freeze({ R3: 'topic-index', R4: 'topic-spatial', R5: 'topic-ai' });
const TOPIC_HEAD = '주제 풀이';

const jumpLabel = (g) => (g.id.startsWith('R') ? `${g.id} ${g.name}` : g.name);
const groupTitle = (g) => (g.id.startsWith('R') ? `${g.id} · ${g.name}` : g.name);
// 묶음 상자: 이동 단추의 목적지(tabindex=-1로 초점을 받는다). 제목 id는 이 탭 안에서만 쓰는 순번.
// R3·R4·R5 머리 끝(</p> 뒤, 머리 div 마지막 자식)에 주제 풀이 단추(main.css가 머리 div를 2열로 두어 제목 줄 오른쪽에 놓는다)
const groupTopic = (g) => (Object.hasOwn(GROUP_TOPICS, g.id) ? topicButtonHtml(GROUP_TOPICS[g.id], TOPIC_HEAD) : '');
const groupBox = (g, i, body) => `<section class="course-group" data-course-group="${esc(g.id)}" tabindex="-1" aria-labelledby="course-h-${i}">`
  + `<div class="course-group-head"><h2 id="course-h-${i}">${esc(groupTitle(g))}</h2><p class="course-group-lead">${esc(g.lead)}</p>${groupTopic(g)}</div>`
  + `<div class="course-table-wrap">${body}</div></section>`;

function headCard() {
  const facts = COURSE_INTRO.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const topics = `<div class="course-topics"><span class="course-topics-head">${esc(TOPIC_HEAD)}</span>`
    + `${COURSE_TOPICS.map(([id, label]) => topicButtonHtml(id, label)).join('')}</div>`;
  return '<section class="course-head" aria-label="과제와 이 서비스">'
    + `<div class="course-head-main"><p class="course-lead">${esc(COURSE_INTRO.lead)}</p><p class="course-task">${esc(COURSE_INTRO.task)}</p></div>`
    + `<dl class="course-facts">${facts}</dl><p class="course-note">${esc(COURSE_INTRO.note)}</p>${topics}</section>`;
}

/**
 * 수업 대응 절 HTML(12-13 순서): 머리 카드(끝에 주제 풀이 단추 4개) → 묶음 이동 단추 → 평가 기준 상자 → 우수 기준 상자(level '우수' 행,
 * 없으면 뺀다) → 묶음별 요건 상자(R1–R5, 제출물, 유의사항. R3–R5 머리에 주제 풀이 단추). 요건 행마다 data-course-row="<id>",
 * 우수 기준 행마다 data-course-excellent="<id>". 행이 없는 묶음은 상자·단추 모두 뺀다. 글자는 모두 이스케이프한다.
 * @param {ReadonlyArray<{id: string, group: string, level: string, criterion: string, ask: string, plain: string, caveat?: string, where: {label: string, href: string}[]}>} [rows]
 */
export function courseHtml(rows = COURSE_ROWS) {
  const excellent = rows.filter((r) => r.level === '우수');
  const groups = [[COURSE_SCORE_GROUP, scoreTable(COURSE_SCORE)], ...(excellent.length ? [[COURSE_EXCELLENT_GROUP, excellentTable(excellent)]] : []),
    ...COURSE_GROUPS.map((g) => [g, rows.filter((r) => r.group === g.id)]).filter(([, rs]) => rs.length).map(([g, rs]) => [g, groupTable(rs)])];
  const nav = '<nav class="course-jump" aria-label="요구 묶음 바로 가기">'
    + groups.map(([g]) => `<button type="button" class="course-jump-btn" data-course-jump="${esc(g.id)}">${esc(jumpLabel(g))}</button>`).join('')
    + '</nav>';
  return `<div class="course">${headCard()}${nav}${groups.map(([g, body], i) => groupBox(g, i + 1, body)).join('')}</div>`;
}

/**
 * 묶음 이동: 그 묶음 상자를 화면 위로 보이고(scrollIntoView) 초점을 옮긴다. 누른 단추에 aria-current="true"(다른 단추는 뗀다).
 * 해시 주소는 바꾸지 않는다(이 사이트의 해시는 절·상태 주소). 움직임 줄이기 설정이면 부드러운 스크롤을 쓰지 않는다.
 * @param {{querySelectorAll: Function}} root 수업 대응 자리([data-course-body])
 * @param {string} id 묶음 id(COURSE_GROUPS id, '평가 기준' 또는 '우수 기준')
 * @returns {object|null} 옮긴 상자, 없는 묶음이면 null(아무것도 하지 않는다)
 */
export function jumpToGroup(root, id) {
  const box = [...root.querySelectorAll('[data-course-group]')].find((el) => el.getAttribute('data-course-group') === id);
  if (!box) return null;
  const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  box.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  box.focus({ preventScroll: true });
  for (const b of root.querySelectorAll('[data-course-jump]')) {
    if (b.getAttribute('data-course-jump') === id) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  }
  return box;
}

/**
 * 수업 대응 절을 그린다(처음 한 번, main.js createShell). 내용은 자료와 무관한 고정 문장이다.
 * 묶음 이동 단추는 자리 하나에 단 누르기 위임 처리로 움직인다(addEventListener가 없는 자리는 채우기만 한다: node 시험).
 * @param {{querySelector: Function}} root 절 요소(#s11). 안의 [data-course-body] 자리를 채운다
 */
export function initCourse(root) {
  const body = root?.querySelector('[data-course-body]');
  if (!body) throw new Error(`#${root?.id}에 수업 대응 자리([data-course-body])가 없다`);
  body.innerHTML = courseHtml();
  if (typeof body.addEventListener !== 'function') return;
  body.addEventListener('click', (e) => {
    const b = e?.target?.closest?.('[data-course-jump]');
    if (b) jumpToGroup(body, b.getAttribute('data-course-jump'));
  });
}
