// 수업 대응 탭(#s11, view_course.js) 시험. 화면 v3 Task 6(설계 docs/superpowers/specs/2026-12-06-screen-v3-design.md 6.6).
// 과제 안내(docs/course/과제안내_2026-11-21.md)의 R1–R5 기준·제출물·유의사항을 한 행씩 옮기고, 이 서비스의 대응·위치를 적는다.
// - 묶음: R1–R5·제출물·유의사항 모두, R2–R5는 최소·우수 기준 행이 모두 있다
// - 후속 수정 G4-e(12-07 사용자 "미정 이런 거 떼"): 상태 칸·상태 칩·상태 뜻 줄·맨 위 상태 개수를 없앴다. 요건 행 36개와 대응 문장·위치 링크는 그대로.
//   R2 우수 Workers 행 = 예보 Task 7에서 Pages Functions 예보 중계로 바꿈(상태 낱말 없이 대응 문장·위치만), 시연 녹화본 = 제출 DB 등록 대상(Part 1 잔여 R1), 유의사항 라이선스 = 공개 범위·라이선스·DATA_LICENSE.md(이용 조건과 확인 상태, R2),
//   R3 우수(Task 8 ③-6, 타당성 한정어 유지), 유의사항 출처(Task 7 ⑧ 참고문헌 #s10). 수정 1회차 단서(시간 변화·비공개 코드·MAUP·한계 6·11)도 고정
// - 위치 링크는 이 서비스의 절 해시(#+state.SECTIONS) 또는 공개 저장소 파일(GITHUB로 시작)만. 팀 공유 사이트 주소는 없다
// - 화면 문장(기준·대응)은 명사형 개조식(isSlideLine), 대응 문장에 내부 약어(labels.CODE_RE)가 없다
// - courseHtml: 묶음별 상자(slide), 행마다 data-course-row 하나, smoke가 세는 다른 표지가 없다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicFile } from './repo_files.js';
import {
  GITHUB, COURSE_ROWS, COURSE_GROUPS, COURSE_INTRO, COURSE_SCORE, courseHtml, initCourse,
} from '../../web/js/view_course.js';
import { isSlideLine, s7Html, s8Html, s5Html, s9Html, s6Html } from '../../web/js/view_evidence.js';
import { SECTIONS } from '../../web/js/state.js';
import { CODE_RE } from '../../web/js/labels.js';
import { esc } from '../../web/js/tablehtml.js';

const GROUPS = ['R1', 'R2', 'R3', 'R4', 'R5', '제출물', '유의사항'];
const count = (s, needle) => s.split(needle).length - 1;
const allWhere = [...COURSE_ROWS.flatMap((r) => r.where), ...COURSE_SCORE.flatMap((r) => r.where)];
// 공개 저장소 파일(publicFile) = public_overlay/(README.md·LICENSE·DATA_LICENSE.md)가 저장소 뿌리 위에 덮인 것(c10 공개 반출, repo_files.js)
// GitHub 제목 앵커: 소문자, 글자·숫자·공백·-·_ 밖은 지우고 공백은 -
const githubSlug = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

test('every requirement group is present, in the assignment order', () => {
  assert.deepEqual([...new Set(COURSE_ROWS.map((r) => r.group))], GROUPS);
  assert.deepEqual(COURSE_GROUPS.map((g) => g.id), GROUPS);
  for (const g of COURSE_GROUPS) assert.ok(isSlideLine(g.title), g.id);
});

test('R2–R5 carry both minimum and excellence rows; R1, submissions and cautions have no level', () => {
  for (const g of ['R2', 'R3', 'R4', 'R5']) {
    const levels = COURSE_ROWS.filter((r) => r.group === g).map((r) => r.level);
    assert.ok(levels.includes('최소') && levels.includes('우수'), g);
    assert.ok(levels.every((l) => l === '최소' || l === '우수'), g);
    assert.equal(levels.indexOf('우수') > levels.lastIndexOf('최소'), true, `${g}: 최소 rows first`);
  }
  for (const g of ['R1', '제출물', '유의사항']) assert.ok(COURSE_ROWS.filter((r) => r.group === g).every((r) => r.level === ''), g);
  // 과제 안내 항목 수: 제출물 3항, 유의사항 4항(인과·개인정보와 라이선스·출처·녹화본. API 키 항목은 R2 최소 기준 행)
  assert.equal(COURSE_ROWS.filter((r) => r.group === '제출물').length, 3);
  assert.equal(COURSE_ROWS.filter((r) => r.group === '유의사항').length, 4);
  // R2 최소 4항·우수 3항, R3 최소 2항·우수 1항, R4 우수 3항, R5 최소 6항·우수 2항(과제 안내 그대로)
  const n = (g, l) => COURSE_ROWS.filter((r) => r.group === g && r.level === l).length;
  assert.deepEqual([n('R2', '최소'), n('R2', '우수'), n('R3', '최소'), n('R3', '우수'), n('R4', '우수'), n('R5', '최소'), n('R5', '우수')],
    [4, 3, 2, 1, 3, 6, 2]);
});

// 후속 수정 G4-e: 상태 칸·칩·뜻 줄·맨 위 개수 없음. 화면 글자에 상태 낱말(충족·부분·미구현·준비 중)과 'Part 2'가 없고 행은 36개 그대로(smoke 22번)
test('no status column, chips, legend line or counts: the course tab shows no status words; still 36 rows', () => {
  assert.equal(COURSE_ROWS.length, 36);
  for (const r of COURSE_ROWS) assert.ok(!Object.hasOwn(r, 'status'), `${r.group} ${r.criterion}`);
  assert.ok(!Object.hasOwn(COURSE_INTRO, 'status'));
  const h = courseHtml();
  assert.ok(!h.includes('course-status') && !h.includes('col-status') && !h.includes('data-status'));
  // 라이선스 행의 "확인 상태"(Part 1 잔여 R2: 자료별 이용 조건을 확인했는지)는 요건 상태 칸이 아니라 그 한 곳만 뺀다
  const text = h.replace(/<[^>]+>/g, ' ').replace('자료별 이용 조건과 확인 상태 = DATA_LICENSE.md', '');
  assert.doesNotMatch(text, /상태|충족|미구현|준비 중|부분 =|Part 2/);
  assert.equal(count(h, 'data-course-row'), 36);
  // 표 머리: 기준(최소·우수가 있는 묶음만) · 과제 기준 · 이 서비스의 대응 · 위치
  const heads = [...h.matchAll(/<thead><tr>([\s\S]*?)<\/tr><\/thead>/g)].map((m) => [...m[1].matchAll(/<th [^>]*>([^<]*)<\/th>/g)].map((x) => x[1]));
  assert.deepEqual(heads[0], ['과제 기준', '이 서비스의 대응', '위치']); // R1
  assert.deepEqual(heads[1], ['기준', '과제 기준', '이 서비스의 대응', '위치']); // R2
});

// 예보 Task 7(설계 6.4, 컨트롤러 판정 2: 상태 낱말 없이 대응 문장·위치만): 백엔드 = Pages Functions가 기상청 예보를 중계, 키는 서버 비밀값에만,
// 순위 계산은 그대로 브라우저. 위치 = 담당자 탭(#s3), 서버 코드(functions/api/forecast.js·functions/_lib/kma.js), README 서비스 구조·실행 방법
test('R2 excellence Workers row: Pages Functions relay the KMA forecasts, key only in the server secret, ranking in the browser', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R2' && r.level === '우수' && r.criterion.includes('Workers'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '백엔드 기능: Cloudflare Pages Functions(Workers 기반 서버 함수)가 기상청 단기·중기예보를 중계 · '
    + '인증키 = 서버 비밀값(Cloudflare Secret)에만, 저장소·화면 코드·응답에 없음 · 서버는 필요한 값(격자별 최대 1시간 강수량, 4–7일 뒤 강수확률·날씨)만 '
    + '돌려주고 순위 계산은 브라우저(담당자 탭 기상청 예보 시나리오)');
  assert.deepEqual(rows[0].where.map((w) => w.href), ['#s3', `${GITHUB}functions/api/forecast.js`, `${GITHUB}functions/_lib/kma.js`,
    `${GITHUB}README.md#서비스-구조`, `${GITHUB}README.md#실행-방법`]);
  const h = courseHtml();
  assert.ok(h.includes(`<a href="${GITHUB}functions/api/forecast.js" target="_blank" rel="noopener noreferrer">functions/api/forecast.js</a>`));
  assert.ok(!h.includes('백엔드 기능 없음'));
});

// 예보 Task 7: API 키 행은 "키를 쓰지 않는 정적 사이트"가 아니다(기상청 키 = Cloudflare 환경 변수 Secret, 서버 함수만 읽음)
test('R2 minimum API-key row says where the forecast key lives', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R2' && r.criterion.startsWith('API Key'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '기상청 예보 인증키 = Cloudflare 환경 변수(Secret)에만, 서버 함수만 읽음 · 저장소·화면 코드·응답에 키 없음'
    + '(로컬 시험용 키 파일은 git 제외, 공개 저장소에 없음) · 배경지도 = 키 없는 OpenStreetMap 타일');
  assert.deepEqual(rows[0].where.map((w) => w.href), [`${GITHUB}README.md#서비스-구조`, `${GITHUB}README.md#실행-방법`]);
  // 조작 기능 행에 기상청 예보·예보 가정 시나리오, 저장소 행에 functions/ 배포
  const ops = COURSE_ROWS.find((r) => r.group === 'R2' && r.criterion.startsWith('정적 보고서가 아니라'));
  assert.ok(ops.response.includes('강우 시나리오(기상청 예보 앞으로 24시간·일주일 내 · 예보 가정(시연) 2개 · 과거 호우 재현 2개 · 가상 강우 집중)'), ops.response);
  const repo = COURSE_ROWS.find((r) => r.group === 'R2' && r.criterion.startsWith('코드·데이터 처리 과정'));
  assert.ok(repo.response.includes('main 브랜치의 web/ 폴더(화면)와 functions/ 폴더(예보 중계 서버 함수)를 Pages가 배포'), repo.response);
});

// 예보 Task 7(설계 6.4 "R5 우수 시나리오 → 예보 입력 반영"): 담당자 탭 시나리오에 실제 예보 입력, 권고 단계·제안 범위, 정직한 단서(5km 격자·같은 비)
test('R5 excellence scenario row reflects the forecast input and links the ⑥-5 box', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R5' && r.level === '우수' && r.criterion.startsWith('예측 결과로 시나리오 분석'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '강우 시나리오 분석: 구 전체 강우량별 지수 변화 · 구 안 순서 안정성 · 집계 방식 비교 · 강우 구간별 과거 기록 비율(⑥) · '
    + '담당자 탭 강우 시나리오에 기상청 단기·중기예보 입력(앞으로 24시간 · 일주일 내) → 예보 강우로 구역 순위·점검 단계를 다시 매기고 예보 최대 1시간 강수량에 따라 '
    + '권고 단계와 제안 점검 범위(상위 10·20%) 표시(⑥-5) · 시연용 예보 가정(시간당 40·60mm), 과거 호우 재현 2개, 가상 강우 집중 · '
    + '단서: 예보 격자 5km라 구 안 강우 차이는 작음, 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로');
  assert.deepEqual(rows[0].where.map((w) => [w.label, w.href]), [['⑥ 강우 시나리오 분석', '#s9'], ['⑥-5 기상청 예보 입력', '#s9'],
    ['담당자용 점검 순위', '#s3']]);
  assert.ok(courseHtml().includes('<a href="#s9" data-goto="s9" data-goto-slide="⑥-5">⑥-5 기상청 예보 입력</a>'));
});

// 최종 수정 G2(코드 검토 M7): 제출물 행의 서비스 코드 = web/·functions/(서버 함수 위치 링크도), G7: 표기 "4–7일 뒤"
test('the submission row names both service code folders, web/ and functions/', () => {
  const row = COURSE_ROWS.find((r) => r.group === '제출물' && r.criterion.startsWith('GitHub 저장소'));
  assert.equal(row.response, '노트북 2개(자료·모형·검증 / 지표·공간분석), 서비스 코드 web/·functions/, requirements.txt(판 고정), README 다섯 절 모두 있음');
  assert.deepEqual(row.where.slice(2, 4).map((w) => [w.label, w.href]),
    [['web/index.html', `${GITHUB}web/index.html`], ['functions/api/forecast.js', `${GITHUB}functions/api/forecast.js`]]);
  assert.ok(!COURSE_ROWS.some((r) => r.response.includes('4–7일째')));
});

// Part 1 잔여 R1(컨트롤러 판정 문구): 등록은 아직 하지 않았으므로 끝난 사실처럼 읽히지 않게 "등록 대상"으로 적는다
test('the demo recording row names it as an item to register in the submission DB (outside the service screen)', () => {
  const rows = COURSE_ROWS.filter((r) => r.criterion.includes('녹화본'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].group, '유의사항');
  assert.equal(rows[0].response, '시연 화면 녹화본 = 제출 DB 등록 대상(서비스 화면 밖 제출물)');
  assert.doesNotMatch(rows[0].response, /별도 등록$/);
  assert.deepEqual(rows[0].where, []);
});

// Task 8: ③-6 변수 선정 근거 상자가 생겨 R3 우수 = 충족. 타당성 검토 결과 한정어(경사 지수와 구별 안 됨)는 그대로 둔다
test('R3 excellence is 충족 with the ③-6 variable-selection box (Task 8), keeping the validity qualifier', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R3' && r.level === '우수');
  assert.equal(rows.length, 1);
  assert.match(rows[0].response, /경사 지수와 구별 안 됨/); // 타당성 검토 결과 한정어
  // 최종 검토 C7: 타당성 결과를 줄이지 않는다(e1 판정: 동 60mm 균일 = 무작위와 구별 안 됨(Z 0.37), 동 실제 강우 = 무작위보다 나음(Z 2.73),
  // 100m 60mm 균일 = 경사 지수와 구별 안 됨). 경사 상관은 모형 입력이라 구성상 예상(노트북 02 셀 8)
  assert.ok(rows[0].response.includes('결과: 동 평균 경사와 상관이 가장 강함(경사 = 모형 입력 → 구성상 예상) · 동 단위 구 전체 60mm 균일 순위는 '
    + '무작위와도 구별 안 됨, 실제 강우 순위만 무작위보다 많이 찾음 · 100m 구역 60mm 균일 순위는 경사 지수와 구별 안 됨 · '), rows[0].response);
  const claims = JSON.parse(readFileSync(new URL('../../web/data/evidence/e1.json', import.meta.url), 'utf8')).claims;
  const claim = (id) => claims.find((c) => c.id === id).text;
  assert.match(claim('dong_a_random'), /무작위와 구별되지 않음\(Z 0\.37/);
  assert.match(claim('dong_b_random'), /무작위보다 낫다\(Z 2\.73/);
  assert.match(claim('cell_a_L0'), /: 구별되지 않음\(/);
  assert.match(rows[0].response, /구성 변수 선정 근거 = 모형 변수 7개마다 고른 이유와 한계 2줄\(③-6\)$/);
  assert.doesNotMatch(rows[0].response, /선정 근거 화면 없음/);
  assert.deepEqual(rows[0].where.filter((w) => w.href === '#s7').map((w) => w.label), ['③-1 FLQ', '③-3 지표 타당성', '③-6 변수 선정 근거']);
  // 링크는 다른 절 링크처럼 지금 상태를 이어 가고(data-goto), 가리키는 상자가 ③에 있다(최종 검토 A2: 그 상자로 바로 간다, data-goto-slide)
  assert.ok(courseHtml().includes('<a href="#s7" data-goto="s7" data-goto-slide="③-6">③-6 변수 선정 근거</a>'));
  assert.ok(s7Html({}, undefined).includes('data-slide="③-6"><header class="slide-head"><span class="slide-no">③-6</span><h2>변수 선정 근거</h2>'));
});

// 후속 수정 G4-e(컨트롤러 판정 문구): 라이선스 행 = 공개 범위 · 라이선스 · 자료별 이용 조건은 DATA_LICENSE.md(링크). 자료별 조건 글은
// README·DATA_LICENSE.md 본문 그대로다(바꾸지 않는다. 아래 두 문장이 거기에 그대로 있다).
// Part 1 잔여 R2(컨트롤러 판정 문구): 이용 조건을 확인하지 못한 자료가 있다는 사실이 화면에서 사라지지 않게 "확인 상태"를 함께 적는다
test('the license row names the disclosure scope and licenses and points to DATA_LICENSE.md for per-source terms and their check status', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === '유의사항' && r.criterion.includes('라이선스'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '필지 단위 결과·좌표·100m 구역 단위 기록 수 비공개(README 공개 범위) · 데이터 파생물 CC BY-NC-SA 4.0, 코드 MIT · 자료별 이용 조건과 확인 상태 = DATA_LICENSE.md');
  assert.ok(courseHtml().includes(`<a href="${GITHUB}DATA_LICENSE.md" target="_blank" rel="noopener noreferrer">DATA_LICENSE.md</a>`));
  const readme = readFileSync(publicFile('README.md'), 'utf8');
  const lic = readFileSync(publicFile('DATA_LICENSE.md'), 'utf8');
  assert.match(readme, /건축물대장\(건축HUB\), GIS건물통합정보\(V-World\), 행정동 경계\(vuski\/admdongkor\), 행정안전부 세대수 자료: 이용 조건 확인 필요/);
  assert.match(lic, /강우량 정보\(10분\)·강우량계 위치정보\(OA-1168\), 서울시 주민등록인구\(DT201004O020029\), 서울시 국민기초생활보장 수급자 통계\(DT201004O1100342020\): 데이터셋별 이용허락범위는 확인 필요/);
  assert.ok(rows[0].where.some((w) => w.href.endsWith('DATA_LICENSE.md')) && rows[0].where.some((w) => w.href.endsWith('README.md#데이터-출처')));
});

// 수정 1회차에 디자인 참고(브이월드 지도서비스) 출처가 화면에 없어 부분이었다. Task 7: ⑧ 참고문헌(#s10)에 표기 → 충족, 위치에 #s10 링크
test('the attribution row is 충족 now that ⑧ 참고문헌 credits the design reference, with an in-page #s10 link', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === '유의사항' && r.criterion.includes('출처 표기'));
  assert.equal(rows.length, 1);
  assert.match(rows[0].response, /⑧ 참고문헌: .*디자인 참고 출처\(브이월드 지도서비스, 화면 구성·색만 참고\)$/);
  assert.doesNotMatch(rows[0].response, /화면 표기 없음|추가 예정/);
  assert.deepEqual(rows[0].where.filter((w) => w.href === '#s10').map((w) => w.label), ['⑧ 참고문헌']);
  // 링크는 다른 절 링크처럼 지금 상태를 이어 간다(data-goto)
  assert.ok(courseHtml().includes('<a href="#s10" data-goto="s10">⑧ 참고문헌</a>'));
});

// 수정 1회차: 대응 문장의 단서(검토가 공개 저장소 README·노트북·코드와 대조해 요구한 것)
test('responses keep the qualifiers the fact check required', () => {
  const resp = (g, start) => {
    const rows = COURSE_ROWS.filter((r) => r.group === g && r.criterion.startsWith(start));
    assert.equal(rows.length, 1, `${g} ${start}`);
    return rows[0].response;
  };
  // R3 최소: 지표마다 시계열 없음 → 지표의 시간 변화 해석 없음. 2022·2025 비교는 침수 기록(지표 아님), 해마다 기록 방식 다름.
  // 최종 검토 C10: "지표마다 기준 시점 하나"는 틀림(구 안 상대 위험 = 고른 강우 시나리오, 기초생활수급자 비율 = 수급자 2024년·인구 2025년 4/4분기)
  const time = resp('R3', '지표의 공간적 분포');
  assert.match(time, /지표의 시간 변화 해석 없음/);
  assert.ok(time.includes('시간 변화: 지표마다 시계열 없음(정적 특성 = 건축물대장 2026-10 등 한 시점, 인구 지표 = 2024–2025 자료) → 지표의 시간 변화 해석 없음'), time);
  assert.doesNotMatch(time, /기준 시점 하나/);
  const cards = JSON.parse(readFileSync(new URL('../../web/data/indicators.json', import.meta.url), 'utf8')).cards;
  assert.match(cards.find((c) => c.id === 'pbasic').time, /수급자 2024년\(12월 기준\), 총인구 2025년 4\/4분기/);
  assert.match(cards.find((c) => c.id === 'p65').time, /^2025년 4\/4분기 주민등록인구/);
  assert.match(time, /참고: 2022·2025년 호우별 구 침수 기록 비교\(①-2 · ①-3, 해마다 기록 방식 다름\)/);
  assert.doesNotMatch(time, /시간 변화: 2022/);
  // R3 최소: 공간 단위(행정동·100m 구역)를 측정 단위와 따로
  assert.match(resp('R3', '현상을 측정하는'), /측정 단위 .*공간 단위 = 행정동\(지표 7개\), 100m 구역\(점검 단계 카드\)/);
  // R4 최소: 반경 500m 이웃 상대고도는 공개 저장소에 계산 코드가 없다
  assert.match(resp('R4', '2가지 이상 기법 중 하나: 공간조인'), /반경 500m 이웃 상대고도\(계산 코드 비공개\)/);
  // R4 우수 MAUP: 포착률 18/18은 100m 구역이 높지만 무작위 보정 상한 대비로는 11/18(섞임) → 단정하지 않음(노트북 02 출력)
  const maup = resp('R4', '공간 단위 선택(MAUP)');
  assert.match(maup, /18개 비교 모두 100m 구역이 높음/);
  assert.match(maup, /18개 중 11개\(섞임\) → 어느 단위가 낫다고 단정하지 않음/);
  assert.doesNotMatch(maup, /더 많이 포착, 100m 구역 순위의 근거/);
  // R5 최소: 교차검증 설계의 한계 6·11(⑦ 한계 문장과 같은 뜻)
  const cv = resp('R5', '학습·검증·테스트 분리');
  assert.match(cv, /설계 때 2025년 결과 일부 참고\(한계 6\)/);
  assert.match(cv, /AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 사용\(한계 11\)/);
  // R2 최소: Pages 연동 근거 = README 맨 위 주소 목록(README.md 링크)
  const repo = COURSE_ROWS.find((r) => r.group === 'R2' && r.criterion.startsWith('코드·데이터 처리 과정'));
  assert.ok(repo.where.some((w) => w.href === `${GITHUB}README.md`));
});

test('the notebook 02 output still holds the MAUP counts quoted in R4 (18/18 raw, 11/18 random-adjusted)', () => {
  const nb = readFileSync(publicFile('notebooks/02_indicators_spatial.ipynb'), 'utf8');
  assert.ok(nb.includes('같은 사건·입력·순위에서 100m 칸의 포착률이 동보다 높은 경우: 18/18'));
  assert.ok(nb.includes('무작위 보정 비율이 100m 칸에서 더 높은 경우: 11/18'));
});

test('links are in-page section hashes or public repository files only', () => {
  assert.equal(GITHUB, 'https://github.com/seongwoo-parkk/seoul-banjiha-flood-priority/blob/main/');
  assert.ok(allWhere.length > 0);
  for (const w of allWhere) {
    assert.ok(typeof w.label === 'string' && w.label.length > 0, JSON.stringify(w));
    const ok = (w.href.startsWith('#') && SECTIONS.includes(w.href.slice(1))) || w.href.startsWith(GITHUB);
    assert.ok(ok, w.href);
  }
  for (const r of COURSE_ROWS) if (!r.criterion.includes('녹화본')) assert.ok(r.where.length > 0, `${r.group} ${r.criterion}`);
});

test('GitHub links name files of the public tree, and README anchors match a README heading', () => {
  const headings = readFileSync(publicFile('README.md'), 'utf8').split(/\r?\n/).filter((l) => /^#{1,6} /.test(l))
    .map((l) => githubSlug(l.replace(/^#+ /, '')));
  const gh = allWhere.filter((w) => w.href.startsWith(GITHUB));
  assert.ok(gh.length > 0);
  for (const { href } of gh) {
    const [path, anchor] = href.slice(GITHUB.length).split('#');
    assert.ok(publicFile(path), `missing file: ${path}`);
    if (anchor !== undefined) {
      assert.equal(path, 'README.md', href);
      assert.ok(headings.includes(anchor), `no README heading for #${anchor}`);
    }
  }
  // 자체 확인: GitHub 앵커 규칙
  assert.equal(githubSlug('AI 도구 사용 내역'), 'ai-도구-사용-내역');
  assert.equal(githubSlug('데이터 출처'), '데이터-출처');
});

test('screen sentences are noun-style bullet lines; responses use plain names (no internal codes)', () => {
  for (const r of COURSE_ROWS) {
    assert.ok(isSlideLine(r.criterion), r.criterion);
    assert.ok(isSlideLine(r.response), r.response);
    assert.doesNotMatch(r.response, CODE_RE, r.response);
    for (const w of r.where) assert.ok(isSlideLine(w.label), w.label);
  }
  for (const line of [...COURSE_INTRO.lines, ...COURSE_INTRO.read]) assert.ok(isSlideLine(line), line);
  for (const s of COURSE_SCORE) assert.ok(isSlideLine(s.item) && isSlideLine(s.question), s.item);
});

// 팀 공유 사이트(비공개) 주소는 이 파일에도 적지 않는다(공개 반출 규칙: 금지 문자열 원문은 공개 제외 설정 파일에만 둔다).
// 대신 탭의 모든 주소·도메인이 공개 서비스와 공개 저장소 둘뿐인지, 저장소 안 공유 폴더 경로가 없는지 본다
const ALLOWED_HOSTS = ['seoul-banjiha-flood-priority.pages.dev', 'github.com/seongwoo-parkk/seoul-banjiha-flood-priority'];
test('no team share-site address anywhere in the course tab: only the public service and repository hosts', () => {
  const all = JSON.stringify({ COURSE_ROWS, COURSE_INTRO, COURSE_SCORE }) + courseHtml();
  // 도메인(+ 경로 두 마디까지): 서비스 주소는 도메인만, 저장소는 github.com/<소유자>/<저장소>까지 같아야 한다
  const hosts = [...all.matchAll(/((?:[a-z0-9-]+\.)+(?:dev|com|kr|net|io|org|app|site|page|me)(?:\/[\w.-]+){0,2})/gi)].map((m) => m[1]);
  assert.ok(hosts.length >= COURSE_ROWS.length / 2, String(hosts.length)); // 저장소 링크·서비스 주소를 실제로 찾았다
  for (const h of hosts) assert.ok(ALLOWED_HOSTS.some((a) => h === a || h.startsWith(`${a}/`)), h);
  assert.doesNotMatch(all, /reports[\\/]share/);
  assert.doesNotMatch(all, /workers\.dev|github\.io|netlify|vercel/);
});

test('the evaluation table follows the assignment: six items, 100 points', () => {
  assert.deepEqual(COURSE_SCORE.map((s) => s.points), [15, 20, 20, 15, 20, 10]);
  assert.equal(COURSE_SCORE.reduce((a, s) => a + s.points, 0), 100);
  assert.ok(COURSE_SCORE.every((s) => s.where.length > 0));
});

test('courseHtml: one slide per group plus the intro and evaluation boxes, one data-course-row per row', () => {
  const h = courseHtml();
  assert.ok(h.startsWith('<div class="slides">'));
  assert.equal(count(h, 'data-course-row'), COURSE_ROWS.length);
  assert.equal(count(h, '<article class="slide'), GROUPS.length + 2);
  for (const g of COURSE_GROUPS) assert.ok(h.includes(`<h2>${esc(g.title)}</h2>`), g.id);
  // 첫 상자 = 과제 한 줄 요약 + 이 서비스 유형(B 실무 pain point)
  const first = h.slice(0, h.indexOf('</article>'));
  assert.ok(first.includes('slide-key'));
  assert.ok(first.includes(esc(COURSE_INTRO.lines[0])) && first.includes('B 실무 pain point'));
  // 행마다 기준·대응이 이스케이프된 글자로 들어간다(순서대로)
  let at = 0;
  for (const r of COURSE_ROWS) {
    const i = h.indexOf(esc(r.criterion), at);
    assert.ok(i > at, r.criterion);
    assert.ok(h.indexOf(esc(r.response), i) > i, r.response);
    at = i;
  }
});

test('courseHtml links: in-page links keep the current state (data-goto), repository links open a new tab', () => {
  const h = courseHtml();
  const links = [...h.matchAll(/<a ([^>]*)>/g)].map((m) => m[1]);
  assert.equal(links.length, allWhere.length);
  for (const a of links) {
    const href = a.match(/href="([^"]*)"/)?.[1];
    assert.ok(href, a);
    if (href.startsWith('#')) {
      assert.ok(SECTIONS.includes(href.slice(1)), href);
      assert.ok(a.includes(`data-goto="${href.slice(1)}"`), a);
      assert.ok(!a.includes('target='), a);
    } else {
      assert.ok(href.startsWith(GITHUB), href);
      assert.ok(a.includes('target="_blank"') && a.includes('rel="noopener noreferrer"'), a);
    }
  }
});

test('courseHtml carries none of the markers other smoke lines count across the whole page', () => {
  const h = courseHtml();
  for (const marker of ['class="src"', 'data-ev=', 'data-limit=', 'data-implication=', 'class="goal"', 'data-dong-row', 'data-zone-item',
    'data-panel-row', 'data-prompt=', 'in-scope']) assert.ok(!h.includes(marker), marker);
  assert.equal(count(h, 'data-course-row'), count(h, ' data-course-row="')); // 같은 글자로 시작하는 다른 속성·글자가 없다
});

test('courseHtml escapes the text it is given', () => {
  const h = courseHtml([{ group: 'R1', level: '', criterion: '<b>a</b>', response: 'x & "y"', where: [{ label: 'l<', href: '#s1' }] }]);
  assert.ok(h.includes('&lt;b&gt;a&lt;/b&gt;') && h.includes('x &amp; &quot;y&quot;') && h.includes('l&lt;'));
  assert.ok(!h.includes('<b>a</b>'));
  assert.equal(count(h, 'data-course-row'), 1);
});

test('initCourse fills the [data-course-body] slot once with courseHtml()', () => {
  const body = { innerHTML: '<p class="placeholder">불러오는 중입니다.</p>' };
  const root = { id: 's11', querySelector: (sel) => (sel === '[data-course-body]' ? body : null) };
  initCourse(root);
  assert.equal(body.innerHTML, courseHtml());
  assert.throws(() => initCourse({ id: 's11', querySelector: () => null }), /data-course-body/);
});

test('index.html has the #s11 section with a [data-course-body] slot and no row markers in its markup', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const sec = html.slice(html.indexOf('<section id="s11"'), html.indexOf('</section>', html.indexOf('<section id="s11"')));
  assert.ok(sec.startsWith('<section id="s11" aria-labelledby="s11-title" hidden>'));
  assert.ok(sec.includes('data-course-body'));
  assert.equal(count(html, 'data-course-row'), 0); // 주석에도 없다(smoke가 페이지 HTML에서 센다)
});

// 최종 검토 A2(12-07): 절이 바뀌면 맨 위에서 시작한다(main.js render: 앞선 절의 스크롤 위치로 새 절 한가운데에 내리지 않는다). 위치 이름이
// 상자 번호(①-1·③-6 …)로 시작하는 링크는 data-goto-slide를 달아, 그 절을 그린 뒤 그 상자를 보인다. 같은 절 안 상태 변화에는 스크롤하지 않는다
test('box-numbered location links carry data-goto-slide naming a box that exists in the target section', () => {
  const html = courseHtml();
  const links = [...html.matchAll(/<a href="#(\w+)" data-goto="\1"(?: data-goto-slide="([^"]+)")?>([^<]+)<\/a>/g)];
  assert.ok(links.length > 20, String(links.length));
  const page = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const boxes = { s1: page, s2: page, s7: s7Html({}, undefined), s8: s8Html({}), s5: s5Html({}), s9: s9Html({}), s6: s6Html() };
  let withSlide = 0;
  for (const [, sec, slideNo, label] of links) {
    const no = /^([①-⑧]-\d+)/.exec(label)?.[1];
    assert.equal(slideNo, no ? esc(no) : undefined, label);
    if (!no) continue;
    withSlide += 1;
    assert.ok(Object.hasOwn(boxes, sec), `${label} → #${sec}`);
    assert.ok(boxes[sec].includes(`data-slide="${no}"`), `${label}: no box ${no} in #${sec}`);
  }
  assert.ok(withSlide >= 15, String(withSlide));
  // 상자 번호가 없는 위치(⑧ 참고문헌·담당자용 점검 순위·⑤ 예측·검증)는 절 맨 위로만 간다
  for (const s of ['<a href="#s10" data-goto="s10">⑧ 참고문헌</a>', '<a href="#s3" data-goto="s3">담당자용 점검 순위</a>',
    '<a href="#s5" data-goto="s5">⑤ 예측·검증</a>']) assert.ok(html.includes(s), s);
});

// 후속 수정 G1(재검토 I1): 맨 위로 올리는 것은 앱 안 이동으로 절이 바뀔 때만(state.scrollOnRender). 기록 이동(뒤로·앞으로)은 popstate에서
// 바로 그 절을 그려(브라우저가 스크롤을 되살리기 전에 그 절이 보이게) 되살린 위치를 덮지 않는다. 뒤따르는 hashchange는 같은 해시면 다시 그리지 않는다.
// m5: 수정키·가운데 단추 누르기(state.plainClick이 아님)는 이동·상자 링크로 기억하지 않고, 3초 뒤 두 번째 맞춤은 그 사이 휠·터치 이동·키 입력이 있으면 하지 않는다
test('main.js scrolls to the top only on an in-app section change, keeps the restored position on history moves, then reveals a pending box', () => {
  const src = readFileSync(new URL('../../web/js/main.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  const render = src.slice(src.indexOf('function render(state)'), src.indexOf('return { render'));
  assert.match(render, /scrollOnRender\(shownSection, state\.section, intended\) === 'top'/);
  assert.match(render, /intended = null;/);
  assert.doesNotMatch(render, /if \(moved\) window\.scrollTo/);
  assert.match(render, /revealSlide\(state\)/);
  // 앱 안 이동의 표지: 화면 안 해시 링크를 누름(plainClick + sectionOfHref), 화면의 setState
  assert.match(src, /if \(!plainClick\(e\)\) return;/);
  assert.match(src, /closest\?\.\('a\[href\^="#"\]'\)/);
  assert.match(src, /intended = sectionOfHref\(a\.getAttribute\('href'\)\)/);
  assert.match(src, /shell\??\.intend\(\{ \.\.\.state, \.\.\.patch \}\.section\)/);
  // 기록 이동: popstate에서 바로 그리고, hashchange는 이미 그린 해시면 건너뛴다
  assert.match(src, /window\.addEventListener\('popstate', draw\)/);
  assert.match(src, /window\.addEventListener\('hashchange', \(\) => \{ if \(location\.hash !== drawn\) draw\(\); \}\)/);
  // 상자 번호 링크: 누를 때 {절, 상자}를 기억하고, 그 절의 상자가 그려진 뒤(소개 절은 바로, 분석 절은 initEvidence 뒤) scrollIntoView
  assert.match(src, /pendingSlide = \{ section: a\.dataset\.goto, slide: a\.dataset\.gotoSlide \}/);
  assert.match(src, /data-slide="\$\{CSS\.escape\(p\.slide\)\}"/);
  assert.match(src, /scrollIntoView\(/);
  assert.match(render, /initEvidence\(byId\(state\.section\), ctx\)\.then\(\(\) => \{[^}]*revealSlide\(state\)/);
  // 두 번째 맞춤: 사용자 입력(휠·터치 이동·키)이 없을 때만
  for (const type of ['wheel', 'touchmove', 'keydown']) assert.ok(src.includes(`'${type}'`), type);
  assert.match(src, /userInput === seen/);
});