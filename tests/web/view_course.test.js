// 수업 대응 탭(#s11, view_course.js) 시험. 화면 v3 Task 6(설계 docs/superpowers/specs/2026-12-06-screen-v3-design.md 6.6),
// 설명 Task 6 B안 표형 개편(설계 docs/superpowers/specs/2026-12-12-explain-rank-design.md 5.4, 사용자 결정 2026-12-12).
// 과제 안내(docs/course/과제안내_2026-11-21.md)의 R1–R5 기준·제출물·유의사항을 한 행씩 옮기고, 이 서비스의 대응·위치를 적는다.
// - 묶음: R1–R5·제출물·유의사항 모두. 자료의 level(최소·우수)은 남기되 화면에 쓰지 않는다(자기 평가 없음: 최소·우수·충족 표시·개수 없음)
// - B안: 묶음마다 3열 표(과제 요구사항 · 서비스 대응 · 확인 위치). 요구사항 칸 = 쉬운 요약(ask) + 과제 원문 작은 회색 줄(criterion),
//   대응 칸 = 쉬운 핵심형 명사형(plain) + 단서 작은 줄(caveat, 있을 때만), 위치 칸 = 링크. 맨 위 머리 카드, 묶음 이동 단추 8개, 평가 기준 표
// - plain·caveat는 사실 확인을 거친 response(화면에 쓰지 않는 근거 문장)의 사실만 쉬운 말로 다시 쓴다. 정직성 단서는 행 id별 필수 구절로 고정
// - 후속 수정 G4-e(12-07 사용자 "미정 이런 거 떼"): 상태 칸·상태 칩·상태 뜻 줄·맨 위 상태 개수 없음. 요건 행 36개와 위치 링크는 그대로.
//   R2 우수 Workers 행 = 예보 Task 7에서 Pages Functions 예보 중계로 바꿈, 시연 녹화본 = 제출 DB 등록 대상(Part 1 잔여 R1), 유의사항 라이선스 =
//   공개 범위·라이선스·DATA_LICENSE.md(이용 조건과 확인 상태, R2), R3 우수(Task 8 ③-6, 타당성 한정어 유지), 유의사항 출처(Task 7 ⑧ 참고문헌 #s10).
//   수정 1회차 단서(시간 변화·비공개 코드·MAUP·한계 6·11)도 고정
// - 위치 링크는 이 서비스의 절 해시(#+state.SECTIONS) 또는 공개 저장소 파일(GITHUB로 시작)만. 팀 공유 사이트 주소는 없다
// - courseHtml: 행마다 data-course-row 하나(smoke가 센다), smoke가 세는 다른 표지가 없다
// - 12-13 사용자 지시("평가기준과 가점기준은 명확하게 우리가 반영한 부분을 언급하고, 과제 관련 탭에 첫 페이지로"): 첫 화면 = 머리 카드 → 이동 단추 9개 →
//   평가 기준 상자(이 서비스의 대응 열 추가) → 우수 기준 상자(level '우수' 9행, data-course-excellent) → R1–R5 → 제출물 → 유의사항.
//   우수 기준 이름과 반영 내용은 보이고, 자기 점수·충족 여부 낱말·개수 집계는 여전히 없다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicFile } from './repo_files.js';
import {
  GITHUB, COURSE_ROWS, COURSE_GROUPS, COURSE_INTRO, COURSE_SCORE, COURSE_SCORE_GROUP, COURSE_HEADS, COURSE_TOPICS, GROUP_TOPICS, courseHtml, initCourse,
  jumpToGroup, COURSE_EXCELLENT_GROUP, COURSE_EXCELLENT_HEADS,
} from '../../web/js/view_course.js';
import { isSlideLine, isFormalLine, s7Html, s8Html, s5Html, s9Html, s6Html } from '../../web/js/view_evidence.js';
import { SECTIONS } from '../../web/js/state.js';
import { CODE_RE, INTERNAL_RE } from '../../web/js/labels.js';
import { esc } from '../../web/js/tablehtml.js';

const GROUPS = ['R1', 'R2', 'R3', 'R4', 'R5', '제출물', '유의사항'];
// 12-13 사용자 지시: 평가 기준·우수 기준이 맨 앞
const FRONT = ['평가 기준', '우수 기준'];
const JUMP_LABELS = ['평가 기준', '우수 기준', 'R1 목표 설정', 'R2 서비스 구현', 'R3 지표', 'R4 공간분석', 'R5 예측 모형', '제출물', '유의사항'];
const EXCELLENT_IDS = ['R2-5', 'R2-6', 'R2-7', 'R3-3', 'R4-4', 'R4-5', 'R4-6', 'R5-7', 'R5-8'];
const EXCELLENT_ROWS = COURSE_ROWS.filter((r) => r.level === '우수');
// 평가 기준 "이 서비스의 대응"(브리프 course-first-brief.md 글자 그대로)
const ANSWERS = [
  '주 유형 = 실무 문제 해결형(과제 유형 B) · 대상자 = 반지하 침수 대응 의사결정 담당자 · 결정 = 비 오기 전 구역 점검·연락 순서',
  '새 지표 = 입지계수(LQ) 변형 · 구역 값 = 서울 평균 대비 배수 · 지표 카드 8장: 정의식·공간 단위·시점·출처',
  '분석 좌표계(EPSG:5179) · 공간조인·반경 500m·침수흔적 거리 · 단위 비교(MAUP)·예측 오차 군집 검정(LISA)',
  '기준 통계 모형·AI 모형 비교 · 구 단위 묶음 교차검증과 학습 밖 2025년 호우 시험 · 성능과 한계 공개(⑤·⑦)',
  '로그인 없는 공개 주소·저장소 · 구·점검 범위·강우 시나리오 조작 · 서버 함수의 기상청 예보 중계, 인증키 비공개',
  '담당자용 탭: 예보 → 점검 범위 → 구역 근거 → 현장 → 동별 목록 · 소개 탭: ① 피해 지역부터 ⑦ 한계까지',
];
const count = (s, needle) => s.split(needle).length - 1;
const allWhere = [...COURSE_ROWS.flatMap((r) => r.where), ...COURSE_SCORE.flatMap((r) => r.where)];
// 화면의 위치 링크 전부: 우수 기준 표는 해당 요건 행의 확인 위치를 한 번 더 보인다
const shownWhere = [...COURSE_SCORE.flatMap((r) => r.where), ...EXCELLENT_ROWS.flatMap((r) => r.where), ...COURSE_ROWS.flatMap((r) => r.where)];
const byId = (id) => {
  const r = COURSE_ROWS.find((x) => x.id === id);
  assert.ok(r, id);
  return r;
};
// 공개 저장소 파일(publicFile) = public_overlay/(README.md·LICENSE·DATA_LICENSE.md)가 저장소 뿌리 위에 덮인 것(c10 공개 반출, repo_files.js)
// GitHub 제목 앵커: 소문자, 글자·숫자·공백·-·_ 밖은 지우고 공백은 -
const githubSlug = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
// 화면 글자(태그를 뺀 것). 과제 원문 줄(course-orig)은 따로 뺄 수 있다
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const visible = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const withoutOrig = (html) => html.replace(/<p class="course-orig">[\s\S]*?<\/p>/g, '');

// 이번 개편이 새로 쓰는 화면 문구 전부: 행의 ask·plain·caveat, 표 머리, 묶음 이동 단추·묶음 제목·묶음 요약, 머리 카드, 평가 기준 묶음 요약
const NEW_TEXTS = [
  ...COURSE_ROWS.flatMap((r) => [r.ask, r.plain, ...(r.caveat ? [r.caveat] : [])]),
  ...COURSE_HEADS, ...JUMP_LABELS,
  ...COURSE_GROUPS.flatMap((g) => [g.name, g.lead]), COURSE_SCORE_GROUP.name, COURSE_SCORE_GROUP.lead,
  COURSE_INTRO.lead, COURSE_INTRO.task, ...COURSE_INTRO.facts.flat(), COURSE_INTRO.note,
  '주제 풀이', ...COURSE_TOPICS.map(([, label]) => label), // 주제 풀이 단추(풀이 창 개편 Task 3)
  // 12-13: 평가 기준 대응 열(머리·answer 6줄)과 우수 기준 상자(이름·lead·표 머리)
  '이 서비스의 대응', ...COURSE_SCORE.map((s) => s.answer), COURSE_EXCELLENT_GROUP.name, COURSE_EXCELLENT_GROUP.lead, ...COURSE_EXCELLENT_HEADS,
];
// 12-13 사용자 지시: 과제가 정한 기준 이름(최소 기준·우수 기준)은 보인다. 그 밖의 최소·우수(칩·열·자기 평가)는 여전히 없다
const withoutCriterionNames = (t) => t.replaceAll('최소 기준', '').replaceAll('우수 기준', '');
// 자기 평가 낱말(브리프 시험 g): 충족 여부·완료·달성·만점·점수 획득
const SELF_WORDS = /충족|미충족|완료|달성|만점|점수 획득/;
// 전문 용어(설명 계획 Task 6): 괄호 풀이 없이 금지 = 쉬운 우리말 이름 뒤 괄호 안에서만
const TECH = ['AUC', 'SHAP', 'LISA', 'Moran', 'MAUP', 'GroupKFold', 'LightGBM', 'EPSG', 'IDW', 'FABDEM', '로그 오즈', '섀플리'];
/** 괄호 풀이 없이 쓴 전문 용어 목록: 감싸는 여는 괄호가 없거나, 그 괄호 바로 앞이 풀이 글자가 아니면(줄 처음·공백·가운뎃점·괄호) 걸린다. */
function bareTech(text) {
  const out = [];
  for (const term of TECH) {
    for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + term.length)) {
      let depth = 0;
      let open = -1;
      for (let k = i - 1; k >= 0; k -= 1) {
        if (text[k] === ')') depth += 1;
        else if (text[k] === '(') {
          if (depth === 0) { open = k; break; }
          depth -= 1;
        }
      }
      if (open < 1 || !/[^\s·()]/.test(text[open - 1])) out.push(term);
    }
  }
  return out;
}
// 가운뎃점 구절: 띄어 쓴 " · "가 구절 구분(시안 B안 꼴. 붙여 쓴 "구청·동"·"정밀도·재현율"은 한 구절 안의 나열)
const phrases = (s) => s.split(' · ');

test('every requirement group is present, in the assignment order; each row has an id <group>-<n>', () => {
  assert.deepEqual([...new Set(COURSE_ROWS.map((r) => r.group))], GROUPS);
  assert.deepEqual(COURSE_GROUPS.map((g) => g.id), GROUPS);
  for (const g of GROUPS) {
    const rows = COURSE_ROWS.filter((r) => r.group === g);
    assert.deepEqual(rows.map((r) => r.id), rows.map((_, i) => `${g}-${i + 1}`), g);
  }
  assert.equal(new Set(COURSE_ROWS.map((r) => r.id)).size, COURSE_ROWS.length);
});

// 자료의 level(과제 안내의 최소·우수 기준 구분)은 그대로 두되 화면에는 쓰지 않는다(아래 자기 평가 없음 시험)
test('R2–R5 data keep both minimum and excellence rows; R1, submissions and cautions have no level', () => {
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

// ---- B안 표형(설명 Task 6) ----
test('B layout: one 3-column table per group with the exact heads, rows in order, one data-course-row per row', () => {
  assert.deepEqual(COURSE_HEADS, ['과제 요구사항', '서비스 대응', '확인 위치']);
  const h = courseHtml();
  assert.equal(COURSE_ROWS.length, 36);
  assert.equal(count(h, 'data-course-row'), COURSE_ROWS.length);
  const tables = [...h.matchAll(/<table class="course-table">([\s\S]*?)<\/table>/g)].map((m) => m[1]);
  assert.equal(tables.length, GROUPS.length);
  let total = 0;
  tables.forEach((t, gi) => {
    const heads = [...t.matchAll(/<th scope="col"[^>]*>([^<]*)<\/th>/g)].map((x) => x[1]);
    assert.deepEqual(heads, COURSE_HEADS, GROUPS[gi]);
    const ids = [...t.matchAll(/<tr data-course-row="([^"]+)">/g)].map((x) => x[1]);
    assert.deepEqual(ids, COURSE_ROWS.filter((r) => r.group === GROUPS[gi]).map((r) => esc(r.id)), GROUPS[gi]);
    // 행마다 칸 3개(좁은 화면 머리 = data-label)
    for (const tr of t.split('<tr data-course-row=').slice(1)) {
      assert.deepEqual([...tr.matchAll(/<td class="col-(\w+)" data-label="([^"]+)">/g)].map((x) => [x[1], x[2]]),
        [['ask', '과제 요구사항'], ['plain', '서비스 대응'], ['where', '확인 위치']]);
    }
    total += ids.length;
  });
  assert.equal(total, COURSE_ROWS.length);
  // 묶음 상자 = 묶음 이동 단추의 목적지(제목·요약 줄), 표는 그 안. R3·R4·R5 머리 끝(</p> 뒤, 머리 div 마지막 자식)에만 주제 풀이 단추(감사 I4)
  const TOPIC_OF = { R3: 'topic-index', R4: 'topic-spatial', R5: 'topic-ai' };
  // 제목 순번: 1 = 평가 기준, 2 = 우수 기준, 3부터 요건 묶음(12-13 순서)
  for (const [i, g] of COURSE_GROUPS.entries()) {
    const title = g.id.startsWith('R') ? `${g.id} · ${g.name}` : g.name;
    const topic = TOPIC_OF[g.id] ? `<button type="button" class="topic-btn" data-term="${TOPIC_OF[g.id]}" aria-haspopup="dialog">주제 풀이</button>` : '';
    const n = i + 1 + FRONT.length;
    assert.ok(h.includes(`<section class="course-group" data-course-group="${esc(g.id)}" tabindex="-1" aria-labelledby="course-h-${n}">`
      + `<div class="course-group-head"><h2 id="course-h-${n}">${esc(title)}</h2><p class="course-group-lead">${esc(g.lead)}</p>${topic}</div>`), g.id);
  }
  for (const [i, g] of [COURSE_SCORE_GROUP, COURSE_EXCELLENT_GROUP].entries()) {
    assert.ok(h.includes(`<section class="course-group" data-course-group="${esc(g.id)}" tabindex="-1" aria-labelledby="course-h-${i + 1}">`
      + `<div class="course-group-head"><h2 id="course-h-${i + 1}">${esc(g.name)}</h2><p class="course-group-lead">${esc(g.lead)}</p></div>`), g.id);
  }
});

test('each requirement cell: the plain summary, then the escaped original sentence as a small grey line; caveat as a "단서:" line', () => {
  const h = courseHtml();
  let at = 0;
  for (const r of COURSE_ROWS) {
    const ask = `<td class="col-ask" data-label="과제 요구사항"><p class="course-ask">${esc(r.ask)}</p><p class="course-orig">원문: ${esc(r.criterion)}</p></td>`;
    const i = h.indexOf(ask, at);
    assert.ok(i > at, r.id);
    const caveat = r.caveat ? `<p class="course-caveat">단서: ${esc(r.caveat)}</p>` : '';
    assert.ok(h.indexOf(`<td class="col-plain" data-label="서비스 대응"><p class="course-plain">${esc(r.plain)}</p>${caveat}</td>`, i) > i, r.id);
    at = i;
  }
  // 대응 문장 원문(response, 사실 확인 근거)과 기준 구분(level)은 화면에 없다
  for (const r of COURSE_ROWS) if (r.response !== r.plain) assert.ok(!h.includes(esc(r.response)), r.id);
  // 단서 줄: 요건 행 + 우수 기준 표가 다시 보이는 우수 행의 단서
  assert.equal(count(h, 'class="course-caveat"'), COURSE_ROWS.filter((r) => r.caveat).length + EXCELLENT_ROWS.filter((r) => r.caveat).length);
});

// 사용자 결정(2026-12-12): 얼마나 잘했는지 스스로 평가하지 않는다 — 최소·우수 칩·열·개수, 충족 여부 낱말 없음(과제 원문 줄 밖 화면 글자 전부).
// 12-13 사용자 지시로 과제의 기준 이름(최소 기준·우수 기준)만 보인다(우수 기준 상자 이름·lead·표 머리)
test('no self-assessment: no 최소·우수·충족·미충족 or status words outside the original lines and criterion names, no level column or counts', () => {
  const h = courseHtml();
  const text = withoutCriterionNames(visible(withoutOrig(h)).replace('자료별 이용 조건·확인 상태', '')); // 라이선스 행의 "확인 상태"(자료별 이용 조건 확인 여부)만 뺀다
  assert.doesNotMatch(text, /최소|우수|충족|미충족|상태|미구현|준비 중|부분 =|Part 2|우리 점수|자체 점수|예상 점수|득점/);
  assert.doesNotMatch(visible(withoutOrig(h)), SELF_WORDS);
  // 기준 이름은 실제로 화면에 있다(위 제외가 빈 일을 하지 않는다)
  assert.ok(visible(h).includes('최소 기준') && visible(h).includes('우수 기준'));
  assert.ok(!h.includes('col-level') && !h.includes('course-status') && !h.includes('data-status'));
  for (const r of COURSE_ROWS) assert.ok(!Object.hasOwn(r, 'status'), r.id);
  // 원문 줄에는 과제 문장이 그대로 있다(최소·우수 낱말은 원래 원문에도 없다)
  assert.doesNotMatch(COURSE_ROWS.map((r) => r.criterion).join(' '), /최소|우수/);
});

test('new screen text: formal noun style, no colloquial forms, no internal codes, no 때문, 침수 확률 only as 침수 확률 아님', () => {
  assert.ok(NEW_TEXTS.length > 120, String(NEW_TEXTS.length));
  for (const t of NEW_TEXTS) {
    assert.ok(typeof t === 'string' && t.length > 0, String(t));
    assert.ok(isFormalLine(t), t);
    assert.doesNotMatch(t, /무엇을 돕나|누구를 위해|해요|거예요/, t);
    assert.doesNotMatch(t, INTERNAL_RE, t);
    assert.doesNotMatch(withoutCriterionNames(t), /최소|우수|충족|미충족|때문/, t);
    assert.doesNotMatch(t, SELF_WORDS, t);
    assert.ok(!t.replaceAll('침수 확률 아님', '').includes('침수 확률'), t);
  }
  // 자체 확인: 구어체 꼴은 공용 검사(isFormalLine)나 금지 목록에 걸린다
  for (const s of ['무엇을 돕나', '누구를 위해', '쉽게 보여 줘요', '바로 보는 거예요', '맞나?']) {
    assert.ok(!isFormalLine(s) || /무엇을 돕나|누구를 위해|해요|거예요/.test(s), s);
  }
});

test('technical terms appear only inside parentheses after a plain gloss', () => {
  assert.deepEqual(bareTech('맞힐 확률(AUC) · 점수 기여도(SHAP)'), []); // 자체 확인
  assert.deepEqual(bareTech('AUC 0.8 · (SHAP) · LightGBM 모형'), ['AUC', 'SHAP', 'LightGBM']);
  for (const t of NEW_TEXTS) assert.deepEqual(bareTech(t), [], t);
});

test('length: ask and plain stay within three " · " phrases and 80 characters (longer qualifiers go to the caveat line)', () => {
  for (const r of COURSE_ROWS) {
    for (const [k, s] of [['ask', r.ask], ['plain', r.plain]]) {
      assert.ok(s.length <= 80, `${r.id} ${k} ${s.length}: ${s}`);
      assert.ok(phrases(s).length <= 3, `${r.id} ${k}: ${s}`);
    }
    assert.ok(r.caveat === '' || typeof r.caveat === 'string', r.id);
  }
  // 12-13: 평가 기준 대응 6줄도 같은 규칙(브리프 5, 예외 없음)
  for (const s of COURSE_SCORE.map((x) => x.answer)) {
    assert.ok(s.length <= 80, `${s.length}: ${s}`);
    assert.ok(phrases(s).length <= 3, s);
  }
  // 새 lead 둘(평가 기준·우수 기준)과 머리 카드 lead도 구절 3개 이하·80자 이하
  for (const s of [COURSE_SCORE_GROUP.lead, COURSE_EXCELLENT_GROUP.lead, COURSE_INTRO.lead]) {
    assert.ok(s.length <= 80 && phrases(s).length <= 3, `${s.length}: ${s}`);
  }
});

// 정직성 단서(설명 계획 Task 6, 행 id별 필수 구절, plain 또는 caveat). R2 키 행 = Fable 3회차 I1(카카오 키 사실 문장)
const KAKAO_KEY = '카카오 지도 키 = 브라우저용 공개 키(등록 도메인에서만 동작) · 저장소·화면 코드에 없음 · 브라우저 통신에는 보임';
const REQUIRED = {
  'R3-2': [/시계열 없음|시간 변화 자료 없음/],
  'R3-3': ['경사 지수와 구별 안 됨', '동 단위 60mm 순위는 무작위와 구별 안 됨'],
  'R4-2': ['계산 코드 비공개'],
  'R4-4': ['대상 동 전체(9개 구 49개 동) 검정에서 오차 군집 뚜렷하지 않음', '참고용'],
  'R4-6': ['단정하지 않음', '무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개(섞임)'],
  'R5-3': ['설계 때 2025년 결과 일부 참고', '같은 교차검증 값 사용'],
  'R5-5': ['기록과의 연관, 원인 아님'],
  'R5-8': ['예보 격자 5km'],
  'R2-4': [KAKAO_KEY],
  '유의사항-1': ['원인 아님'],
  '유의사항-2': ['확인 상태'],
  '유의사항-4': ['등록 대상'],
};
test('honesty qualifiers by row id stay on screen (plain or caveat)', () => {
  const h = courseHtml();
  for (const [id, needles] of Object.entries(REQUIRED)) {
    const r = byId(id);
    const said = `${r.plain} | ${r.caveat}`;
    for (const n of needles) {
      assert.ok(typeof n === 'string' ? said.includes(n) : n.test(said), `${id}: ${n}`);
      if (typeof n === 'string') assert.ok(visible(h).includes(n), `${id} on screen: ${n}`);
    }
  }
  // R2 키 행 = 과제 안내 R2 "API Key·토큰" 기준 행(기상청 인증키는 서버 비밀 설정값)
  assert.ok(byId('R2-4').criterion.startsWith('API Key'));
  assert.match(byId('R2-4').plain, /기상청 예보 인증키/);
});

// 수정 1회차(Task 6 검토): 사실 정밀도. 화면 문구가 원자료보다 넓게(또는 주어 없이) 읽히지 않게 한다
test('fix round 1: R4-4 scope, R4-6 subject and R2-2 verb match the source facts', () => {
  // R4-4: Moran's I 대상 = 9개 구 중 보정 예측 1건 이상인 동 49개(섬 2개 제외), 서울 전체가 아니다(e6.json 주석, ④ S8_LISA "전역")
  const note = readFileSync(new URL('../../web/data/evidence/e6.json', import.meta.url), 'utf8');
  assert.ok(note.includes("9개 구의 모든 동으로, Moran's I와 LISA는 그중 보정 예측 1건 이상인 동으로"));
  assert.ok(note.includes('대상은 보정 예측 1건 이상인 동 49개(섬 2개 제외)다.'));
  const r44 = byId('R4-4');
  assert.equal(r44.caveat, '대상 동 전체(9개 구 49개 동) 검정에서 오차 군집 뚜렷하지 않음 → 국지 군집 등급은 참고용');
  assert.ok(!`${r44.plain} ${r44.caveat}`.includes('서울 전체 검정'));
  // R4-6: "18개 중 11개"가 무엇을 센 값인지(100m 구역이 높은 경우) 화면에 남긴다
  assert.equal(byId('R4-6').caveat, '실제 기록 기준 상한도 100m 구역이 높음 → 무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개(섞임) · '
    + '어느 단위가 낫다고 단정하지 않음');
  // R2-2: 분석 코드는 "포함"(R4-2 상대 고도 계산 코드 비공개와 어긋나는 "공개" 꼴 금지)
  const r22 = byId('R2-2');
  assert.ok(r22.plain.startsWith('분석 코드와 실행 순서 포함 · '), r22.plain);
  assert.ok(!r22.plain.includes('공개'), r22.plain);
  assert.match(byId('R4-2').caveat, /계산 코드 비공개/);
});

// 설명 계획 Task 6: 대상 인물 = "의사결정 담당자"(이 탭·새 문구), 서비스 대상 표기 = "대상자". 상단 탭 이름 "담당자용"은 그대로
test('header card: what the tab is, service type, 대상자 = 의사결정 담당자, service and repository addresses', () => {
  const h = courseHtml();
  const card = h.slice(h.indexOf('<section class="course-head"'), h.indexOf('</section>') + '</section>'.length);
  assert.ok(card.includes(`<p class="course-lead">${esc(COURSE_INTRO.lead)}</p>`));
  assert.ok(card.includes(`<p class="course-task">${esc(COURSE_INTRO.task)}</p>`));
  assert.deepEqual(COURSE_INTRO.facts.map(([k]) => k), ['서비스 유형', '대상자', '서비스 주소', '공개 저장소']);
  assert.ok(card.includes('<div><dt>대상자</dt><dd>구청·동 주민센터 반지하 침수 대응 의사결정 담당자</dd></div>'));
  assert.ok(card.includes('<div><dt>서비스 주소</dt><dd>https://seoul-banjiha-flood-priority.pages.dev/</dd></div>'));
  assert.ok(card.includes('<div><dt>공개 저장소</dt><dd>github.com/seongwoo-parkk/seoul-banjiha-flood-priority</dd></div>'));
  assert.ok(card.includes(`<p class="course-note">${esc(COURSE_INTRO.note)}</p>`));
  // "담당자"가 대상 인물을 가리키는 새 문구는 모두 "의사결정 담당자"(탭 이름 "담당자용"만 예외). 평가 기준 대응 6줄 포함(NEW_TEXTS)
  for (const t of NEW_TEXTS) assert.ok(!t.replaceAll('의사결정 담당자', '').replaceAll('담당자용', '').includes('담당자'), t);
  // 머리 카드 lead(12-13 브리프 4)
  assert.equal(COURSE_INTRO.lead, '과제 평가 기준·우수 기준과 이 서비스의 대응, 요구사항별 확인 위치');
  assert.equal(byId('R1-2').plain, '대상자 = 구청·동 주민센터 반지하 침수 대응 의사결정 담당자');
});

// 12-13 사용자 지시: 평가 기준 · 우수 기준이 맨 앞. 단추 = 기존 8개 + 우수 기준 = 9개(브리프 본문의 "10개"는 같은 브리프 목록으로 세면 9개, 보고서에 적음)
test('group jump: nine <button>s in order (평가 기준, 우수 기준, then R1 … 유의사항), each targets a group box that stays in the DOM (no hash links)', () => {
  const h = courseHtml();
  const nav = h.slice(h.indexOf('<nav class="course-jump"'), h.indexOf('</nav>') + '</nav>'.length);
  assert.ok(nav.startsWith('<nav class="course-jump" aria-label="요구 묶음 바로 가기">'));
  const buttons = [...nav.matchAll(/<button type="button" class="course-jump-btn" data-course-jump="([^"]+)">([^<]+)<\/button>/g)];
  assert.deepEqual(buttons.map((m) => m[2]), JUMP_LABELS);
  assert.equal(count(nav, '<button'), 9);
  assert.ok(!nav.includes('<a ') && !nav.includes('href='));
  for (const [, target] of buttons) assert.equal(count(h, `data-course-group="${target}" tabindex="-1"`), 1, target);
  assert.deepEqual(buttons.map((m) => m[1]), [...FRONT, ...GROUPS].map(esc));
});

// 누르면 그 묶음 상자로 scrollIntoView + 초점(상자는 tabindex=-1), 누른 단추에 aria-current. 해시 주소는 바꾸지 않는다
function fakeRoot(ids) {
  const calls = [];
  const boxes = ids.map((id) => ({
    getAttribute: (n) => (n === 'data-course-group' ? id : null),
    scrollIntoView: (o) => calls.push(['scroll', id, o]),
    focus: (o) => calls.push(['focus', id, o]),
  }));
  const buttons = ids.map((id) => {
    const attrs = {};
    return { id, attrs, getAttribute: (n) => (n === 'data-course-jump' ? id : attrs[n] ?? null),
      setAttribute: (n, v) => { attrs[n] = v; }, removeAttribute: (n) => { delete attrs[n]; } };
  });
  const listeners = [];
  const root = {
    innerHTML: '',
    querySelectorAll: (sel) => ({ '[data-course-group]': boxes, '[data-course-jump]': buttons })[sel] ?? [],
    addEventListener: (type, fn) => listeners.push([type, fn]),
  };
  return { root, calls, buttons, listeners };
}
test('jumpToGroup scrolls the group box into view and focuses it; the pressed button carries aria-current', () => {
  const { root, calls, buttons } = fakeRoot(['R1', 'R4', '평가 기준']);
  assert.ok(jumpToGroup(root, 'R4'));
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], 'scroll');
  assert.equal(calls[0][1], 'R4');
  assert.equal(calls[0][2].block, 'start');
  assert.deepEqual(calls[1], ['focus', 'R4', { preventScroll: true }]);
  assert.deepEqual(buttons.map((b) => b.attrs['aria-current'] ?? null), [null, 'true', null]);
  assert.ok(jumpToGroup(root, '평가 기준'));
  assert.deepEqual(buttons.map((b) => b.attrs['aria-current'] ?? null), [null, null, 'true']);
  assert.equal(jumpToGroup(root, '없는 묶음'), null); // 없는 묶음: 아무것도 하지 않는다
  assert.equal(calls.length, 4);
});

test('initCourse fills the [data-course-body] slot once with courseHtml() and wires the jump buttons by delegation', () => {
  const { root: body, calls, listeners } = fakeRoot(['R1', 'R2']);
  body.innerHTML = '<p class="placeholder">불러오는 중입니다.</p>';
  const root = { id: 's11', querySelector: (sel) => (sel === '[data-course-body]' ? body : null) };
  initCourse(root);
  assert.equal(body.innerHTML, courseHtml());
  assert.equal(listeners.length, 1);
  assert.equal(listeners[0][0], 'click');
  const target = (jump) => ({ closest: (sel) => (sel === '[data-course-jump]' && jump ? { getAttribute: (n) => (n === 'data-course-jump' ? jump : null) } : null) });
  listeners[0][1]({ target: target('R2') });
  assert.deepEqual(calls.map((c) => c.slice(0, 2)), [['scroll', 'R2'], ['focus', 'R2']]);
  listeners[0][1]({ target: target(null) }); // 단추 밖 누르기: 그대로
  listeners[0][1]({ target: null });
  assert.equal(calls.length, 2);
  assert.throws(() => initCourse({ id: 's11', querySelector: () => null }), /data-course-body/);
  // 이벤트를 달 수 없는 자리(node 시험의 단순 객체)도 채우기만 한다
  const plain = { innerHTML: '' };
  initCourse({ id: 's11', querySelector: () => plain });
  assert.equal(plain.innerHTML, courseHtml());
});

// 평가 기준(과제 안내 6장): 항목 · 배점(과제가 정한 값) · 평가 질문 · 이 서비스의 대응(12-13) · 확인 위치. 우리 점수 없음
test('the evaluation table follows the assignment: six items, 100 points, five columns with our answer, no score of ours', () => {
  assert.deepEqual(COURSE_SCORE.map((s) => s.points), [15, 20, 20, 15, 20, 10]);
  assert.equal(COURSE_SCORE.reduce((a, s) => a + s.points, 0), 100);
  assert.ok(COURSE_SCORE.every((s) => s.where.length > 0));
  assert.deepEqual(COURSE_SCORE.map((s) => s.answer), ANSWERS);
  // R3 구역 값의 분모 = 서울 전체 평균(flow.js ③-7 "구역 값 = 구역 안 반지하 주택 필지의 예측값 평균 ÷ 서울 전체 평균(60mm 같은 비)")
  const r3 = COURSE_SCORE.find((s) => s.item === 'R3 지표').answer;
  assert.ok(r3.includes('구역 값 = 서울 평균 대비 배수') && !r3.includes('구 평균 대비'), r3);
  assert.ok(readFileSync(new URL('../../web/js/flow.js', import.meta.url), 'utf8')
    .includes("'구역 값 = 구역 안 반지하 주택 필지의 예측값 평균 ÷ 서울 전체 평균(60mm 같은 비)'"));
  assert.equal(COURSE_SCORE_GROUP.lead, '배점·평가 질문 = 과제 안내 원문(합계 100점) · 이 서비스의 대응 = 질문별 핵심 한 줄 · 확인 위치 = 근거 화면');
  const h = courseHtml();
  const box = h.slice(h.indexOf('data-course-group="평가 기준"'));
  const t = box.slice(box.indexOf('<table class="course-table course-score">'), box.indexOf('</table>'));
  assert.deepEqual([...t.matchAll(/<th scope="col"[^>]*>([^<]*)<\/th>/g)].map((x) => x[1]), ['항목', '배점', '평가 질문', '이 서비스의 대응', '확인 위치']);
  const rows = t.split('<tr><td').slice(1);
  assert.equal(rows.length, 6);
  rows.forEach((tr, i) => {
    const s = COURSE_SCORE[i];
    assert.ok(tr.startsWith(` class="col-item" data-label="항목">${esc(s.item)}</td><td class="col-points" data-label="배점">${s.points}점</td>`
      + `<td class="col-question" data-label="평가 질문">${esc(s.question)}</td>`
      + `<td class="col-answer" data-label="이 서비스의 대응">${esc(ANSWERS[i])}</td><td class="col-where" data-label="확인 위치">`), s.item);
  });
  assert.ok(!t.includes('data-course-row')); // smoke가 세는 요건 행이 아니다
  // 항목·평가 질문 = 과제 안내 6장 글자 그대로(우리 글이 아니다)
  assert.deepEqual(COURSE_SCORE.map((s) => s.item), ['R1 목표 설정과 문제 정의', 'R3 지표', 'R4 공간분석', 'R5 머신러닝 예측', 'R2 서비스 구현',
    '전달력(서비스의 시각적 서사·발표)']);
});

// 12-13 사용자 지시(가점 기준 = 과제 안내의 우수 기준): 우수 기준 9행과 이 서비스의 반영. 칸 내용 = 요건 행 자료 그대로(새 사실 없음)
test('the excellence box lists the nine 우수 rows in order with the same ask, criterion, plain, caveat and locations', () => {
  assert.deepEqual(EXCELLENT_ROWS.map((r) => r.id), EXCELLENT_IDS);
  assert.deepEqual(COURSE_EXCELLENT_GROUP, { id: '우수 기준', name: '우수 기준',
    lead: '과제 안내: 최소 기준 = 감점 없이 통과하는 선, 우수 기준 = 높은 점수를 받기 위한 방향 · 우수 기준 9개와 이 서비스의 반영' });
  assert.deepEqual(COURSE_EXCELLENT_HEADS, ['우수 기준', '이 서비스의 반영', '확인 위치']);
  const h = courseHtml();
  const box = h.slice(h.indexOf('<section class="course-group" data-course-group="우수 기준"'));
  const t = box.slice(box.indexOf('<table'), box.indexOf('</table>'));
  assert.ok(t.startsWith('<table class="course-table course-excellent">'), t.slice(0, 80));
  assert.deepEqual([...t.matchAll(/<th scope="col"[^>]*>([^<]*)<\/th>/g)].map((x) => x[1]), COURSE_EXCELLENT_HEADS);
  assert.deepEqual([...t.matchAll(/<tr data-course-excellent="([^"]+)">/g)].map((x) => x[1]), EXCELLENT_IDS);
  assert.equal(count(h, 'data-course-excellent='), 9);
  assert.ok(!t.includes('data-course-row')); // smoke·시험이 세는 요건 행(36개)이 아니다
  const trs = t.split('<tr data-course-excellent=').slice(1);
  const name = (id) => { const g = COURSE_GROUPS.find((x) => x.id === id); return `${g.id} ${g.name}`; };
  trs.forEach((tr, i) => {
    const r = EXCELLENT_ROWS[i];
    const caveat = r.caveat ? `<p class="course-caveat">단서: ${esc(r.caveat)}</p>` : '';
    assert.ok(tr.startsWith(`"${esc(r.id)}"><td class="col-ask" data-label="우수 기준"><p class="course-ask"><span class="course-tag">${esc(name(r.group))}</span> `
      + `${esc(r.ask)}</p><p class="course-orig">원문: ${esc(r.criterion)}</p></td>`
      + `<td class="col-plain" data-label="이 서비스의 반영"><p class="course-plain">${esc(r.plain)}</p>${caveat}</td>`
      + `<td class="col-where" data-label="확인 위치"><ul class="course-where">`), r.id);
    assert.equal(count(tr, '<li>'), r.where.length, r.id);
  });
});

// 예보 Task 7(설계 6.4, 컨트롤러 판정 2): 백엔드 = Pages Functions가 기상청 예보를 중계, 키는 서버 비밀값에만, 순위 계산은 브라우저.
// response = 사실 확인을 거친 근거 문장(화면에는 plain·caveat로 쉽게 다시 쓴다)
test('R2 excellence Workers row: Pages Functions relay the KMA forecasts, key only in the server secret, ranking in the browser', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R2' && r.level === '우수' && r.criterion.includes('Workers'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '백엔드 기능: Cloudflare Pages Functions(Workers 기반 서버 함수)가 기상청 단기·중기예보를 중계 · '
    + '인증키 = 서버 비밀값(Cloudflare Secret)에만, 저장소·화면 코드·응답에 없음 · 서버는 필요한 값(격자별 최대 1시간 강수량, 4–7일 뒤 강수확률·날씨)만 '
    + '돌려주고 순위 계산은 브라우저(담당자 탭 기상청 예보 시나리오)');
  assert.match(rows[0].plain, /기상청 단기·중기예보 중계/);
  assert.match(rows[0].plain, /순위 계산은 브라우저/);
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
  // 12-13: 담당자 탭 메뉴 이름(기본 = 앞으로 3일)을 그대로 옮긴다
  assert.ok(ops.response.includes('강우 시나리오(기상청 예보 앞으로 3일(4–7일은 비 올 가능성)·기상청 예보 앞으로 24시간 · 예보 가정(시연) 2개 · 과거 호우 재현 2개 · 가상 강우 집중)'), ops.response);
  assert.doesNotMatch(ops.response, /일주일/);
  const repo = COURSE_ROWS.find((r) => r.group === 'R2' && r.criterion.startsWith('코드·데이터 처리 과정'));
  assert.ok(repo.response.includes('main 브랜치의 web/ 폴더(화면)와 functions/ 폴더(예보 중계 서버 함수)를 Pages가 배포'), repo.response);
  assert.match(repo.plain, /functions\//);
});

// 예보 Task 7(설계 6.4 "R5 우수 시나리오 → 예보 입력 반영"): 담당자 탭 시나리오에 실제 예보 입력, 권고 단계·제안 범위, 정직한 단서(5km 격자·같은 비)
test('R5 excellence scenario row reflects the forecast input and links the ⑥-5 box', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R5' && r.level === '우수' && r.criterion.startsWith('예측 결과로 시나리오 분석'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '강우 시나리오 분석: 구 전체 강우량별 지수 변화 · 구 안 순서 안정성 · 집계 방식 비교 · 강우 구간별 과거 기록 비율(⑥) · '
    + '담당자 탭 강우 시나리오에 기상청 단기·중기예보 입력(앞으로 3일(4–7일은 비 올 가능성) · 앞으로 24시간) → 예보 강우로 구역 순위·점검 단계를 다시 매기고 예보 최대 1시간 강수량에 따라 '
    + '권고 단계와 제안 점검 범위(상위 10·20%) 표시(⑥-5) · 시연용 예보 가정(시간당 40·60mm), 과거 호우 재현 2개, 가상 강우 집중 · '
    + '단서: 예보 격자 5km라 구 안 강우 차이는 작음, 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로');
  assert.equal(rows[0].caveat, '예보 격자 5km라 구 안 강우 차이는 작음 · 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로');
  assert.deepEqual(rows[0].where.map((w) => [w.label, w.href]), [['⑥ 강우 시나리오 분석', '#s9'], ['⑥-5 기상청 예보 입력', '#s9'],
    ['담당자용 점검 순위', '#s3']]);
  assert.ok(courseHtml().includes('<a href="#s9" data-goto="s9" data-goto-slide="⑥-5">⑥-5 기상청 예보 입력</a>'));
});

// 최종 수정 G2(코드 검토 M7): 제출물 행의 서비스 코드 = web/·functions/(서버 함수 위치 링크도), G7: 표기 "4–7일 뒤"
test('the submission row names both service code folders, web/ and functions/', () => {
  const row = COURSE_ROWS.find((r) => r.group === '제출물' && r.criterion.startsWith('GitHub 저장소'));
  assert.equal(row.response, '노트북 2개(자료·모형·검증 / 지표·공간분석), 서비스 코드 web/·functions/, requirements.txt(판 고정), README 다섯 절 모두 있음');
  assert.match(row.plain, /web\/·functions\//);
  assert.deepEqual(row.where.slice(2, 4).map((w) => [w.label, w.href]),
    [['web/index.html', `${GITHUB}web/index.html`], ['functions/api/forecast.js', `${GITHUB}functions/api/forecast.js`]]);
  assert.ok(!COURSE_ROWS.some((r) => `${r.response}${r.plain}${r.caveat}`.includes('4–7일째')));
});

// Part 1 잔여 R1(컨트롤러 판정 문구): 등록은 아직 하지 않았으므로 끝난 사실처럼 읽히지 않게 "등록 대상"으로 적는다
test('the demo recording row names it as an item to register in the submission DB (outside the service screen)', () => {
  const rows = COURSE_ROWS.filter((r) => r.criterion.includes('녹화본'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].group, '유의사항');
  assert.equal(rows[0].response, '시연 화면 녹화본 = 제출 DB 등록 대상(서비스 화면 밖 제출물)');
  assert.match(rows[0].plain, /등록 대상\(서비스 화면 밖 제출물\)$/);
  assert.deepEqual(rows[0].where, []);
  assert.ok(courseHtml().includes('<td class="col-where" data-label="확인 위치">–</td>'));
});

// Task 8: ③-6 변수 선정 근거 상자. 타당성 검토 결과 한정어(경사 지수와 구별 안 됨)는 그대로 둔다
test('R3 excellence keeps the ③-6 variable-selection box and every validity qualifier', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === 'R3' && r.level === '우수');
  assert.equal(rows.length, 1);
  assert.match(rows[0].response, /경사 지수와 구별 안 됨/); // 타당성 검토 결과 한정어
  // 최종 검토 C7: 타당성 결과를 줄이지 않는다(e1 판정: 동 60mm 균일 = 무작위와 구별 안 됨(Z 0.37), 동 실제 강우 = 무작위보다 나음(Z 2.73),
  // 100m 60mm 균일 = 경사 지수와 구별 안 됨). 경사 상관은 모형 입력이라 구성상 예상(노트북 02 셀 8)
  assert.ok(rows[0].response.includes('결과: 동 평균 경사와 상관이 가장 강함(경사 = 모형 입력 → 구성상 예상) · 동 단위 구 전체 60mm 균일 순위는 '
    + '무작위와도 구별 안 됨, 실제 강우 순위만 무작위보다 많이 찾음 · 100m 구역 60mm 균일 순위는 경사 지수와 구별 안 됨 · '), rows[0].response);
  // 화면(caveat): 같은 결과 네 가지를 모두 쉬운 말로
  for (const s of ['동 평균 경사와 상관이 가장 강함', '구성상 예상', '동 단위 60mm 순위는 무작위와 구별 안 됨', '실제 강우 순위만 무작위보다 많이 찾음',
    '100m 구역 60mm 순위는 경사 지수와 구별 안 됨']) assert.ok(rows[0].caveat.includes(s), s);
  const claims = JSON.parse(readFileSync(new URL('../../web/data/evidence/e1.json', import.meta.url), 'utf8')).claims;
  const claim = (id) => claims.find((c) => c.id === id).text;
  assert.match(claim('dong_a_random'), /무작위와 구별되지 않음\(Z 0\.37/);
  assert.match(claim('dong_b_random'), /무작위보다 낫다\(Z 2\.73/);
  assert.match(claim('cell_a_L0'), /: 구별되지 않음\(/);
  assert.match(rows[0].response, /구성 변수 선정 근거 = 모형 변수 7개마다 고른 이유와 한계 2줄\(③-6\)$/);
  assert.deepEqual(rows[0].where.filter((w) => w.href === '#s7').map((w) => w.label), ['③-1 FLQ', '③-3 지표 타당성', '③-6 변수 선정 근거', '③-7 점검 순위 산정 방법']);
  // 링크는 다른 절 링크처럼 지금 상태를 이어 가고(data-goto), 가리키는 상자가 ③에 있다(최종 검토 A2: 그 상자로 바로 간다, data-goto-slide)
  assert.ok(courseHtml().includes('<a href="#s7" data-goto="s7" data-goto-slide="③-6">③-6 변수 선정 근거</a>'));
  assert.ok(s7Html({}, undefined).includes('data-slide="③-6"><header class="slide-head"><span class="slide-no">③-6</span><h2>변수 선정 근거</h2>'));
});

// 후속 수정 G4-e(컨트롤러 판정 문구): 라이선스 행 = 공개 범위 · 라이선스 · 자료별 이용 조건은 DATA_LICENSE.md(링크).
// Part 1 잔여 R2(컨트롤러 판정 문구): 이용 조건을 확인하지 못한 자료가 있다는 사실이 화면에서 사라지지 않게 "확인 상태"를 함께 적는다
test('the license row names the disclosure scope and licenses and points to DATA_LICENSE.md for per-source terms and their check status', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === '유의사항' && r.criterion.includes('라이선스'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].response, '필지 단위 결과·좌표·100m 구역 단위 기록 수 비공개(README 공개 범위) · 데이터 파생물 CC BY-NC-SA 4.0, 코드 MIT · 자료별 이용 조건과 확인 상태 = DATA_LICENSE.md');
  assert.ok(`${rows[0].plain} ${rows[0].caveat}`.includes('자료별 이용 조건·확인 상태 = DATA_LICENSE.md'));
  assert.ok(courseHtml().includes(`<a href="${GITHUB}DATA_LICENSE.md" target="_blank" rel="noopener noreferrer">DATA_LICENSE.md</a>`));
  const readme = readFileSync(publicFile('README.md'), 'utf8');
  const lic = readFileSync(publicFile('DATA_LICENSE.md'), 'utf8');
  assert.match(readme, /건축물대장\(건축HUB\), GIS건물통합정보\(V-World\), 행정동 경계\(vuski\/admdongkor\), 행정안전부 세대수 자료: 이용 조건 확인 필요/);
  assert.match(lic, /강우량 정보\(10분\)·강우량계 위치정보\(OA-1168\), 서울시 주민등록인구\(DT201004O020029\), 서울시 국민기초생활보장 수급자 통계\(DT201004O1100342020\): 데이터셋별 이용허락범위는 확인 필요/);
  assert.ok(rows[0].where.some((w) => w.href.endsWith('DATA_LICENSE.md')) && rows[0].where.some((w) => w.href.endsWith('README.md#데이터-출처')));
});

// Task 7: ⑧ 참고문헌(#s10)에 디자인 참고(브이월드 지도서비스) 표기, 위치에 #s10 링크
test('the attribution row credits the design reference through ⑧ 참고문헌, with an in-page #s10 link', () => {
  const rows = COURSE_ROWS.filter((r) => r.group === '유의사항' && r.criterion.includes('출처 표기'));
  assert.equal(rows.length, 1);
  assert.match(rows[0].response, /⑧ 참고문헌: .*디자인 참고 출처\(브이월드 지도서비스, 화면 구성·색만 참고\)$/);
  assert.match(`${rows[0].plain} ${rows[0].caveat}`, /브이월드 지도서비스/);
  assert.deepEqual(rows[0].where.filter((w) => w.href === '#s10').map((w) => w.label), ['⑧ 참고문헌']);
  assert.ok(courseHtml().includes('<a href="#s10" data-goto="s10">⑧ 참고문헌</a>'));
});

// 수정 1회차: 대응 근거 문장(response)의 단서(검토가 공개 저장소 README·노트북·코드와 대조해 요구한 것). 화면 문구는 위 정직성 단서 시험이 본다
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
  assert.doesNotMatch(`${byId('R3-2').plain} ${byId('R3-2').caveat}`, /기준 시점 하나/);
  assert.match(byId('R3-2').caveat, /해마다 기록 방식 다름/);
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
  assert.match(byId('R5-3').caveat, /\(한계 6\)/);
  assert.match(byId('R5-3').caveat, /\(한계 11\)/);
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
  for (const r of COURSE_ROWS) if (!r.criterion.includes('녹화본')) assert.ok(r.where.length > 0, r.id);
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

// 12-13 사용자 지시: 머리 카드 → 이동 단추 → 평가 기준 → 우수 기준 → R1–R5 → 제출물 → 유의사항
test('courseHtml: header card, jump nav, the evaluation box, the excellence box, then one box per group, in that order', () => {
  const h = courseHtml();
  assert.ok(h.startsWith('<div class="course">'));
  const at = (s) => h.indexOf(s);
  assert.ok(at('<section class="course-head"') >= 0);
  assert.ok(at('<section class="course-head"') < at('<nav class="course-jump"'));
  let prev = at('<nav class="course-jump"');
  for (const g of [...FRONT, ...GROUPS]) {
    const i = at(`<section class="course-group" data-course-group="${esc(g)}"`);
    assert.ok(i > prev, g);
    prev = i;
  }
  assert.equal(count(h, '<section class="course-group"'), GROUPS.length + 2);
  // 머리 카드 다음 첫 묶음 상자 = 평가 기준, 둘째 = 우수 기준
  const boxes = [...h.matchAll(/<section class="course-group" data-course-group="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(boxes.slice(0, 2), FRONT);
  assert.equal(count(h, 'data-course-row'), 36);
});

test('courseHtml links: in-page links keep the current state (data-goto), repository links open a new tab', () => {
  const h = courseHtml();
  const links = [...h.matchAll(/<a ([^>]*)>/g)].map((m) => m[1]);
  assert.equal(links.length, shownWhere.length); // 우수 기준 표가 우수 행의 위치 링크를 한 번 더 보인다
  assert.deepEqual(links.map((a) => a.match(/href="([^"]*)"/)[1]), shownWhere.map((w) => esc(w.href)));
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
    'data-panel-row', 'data-prompt=', 'in-scope', 'data-slide=', 'data-why-row', 'data-flow-step']) assert.ok(!h.includes(marker), marker);
  assert.equal(count(h, 'data-course-row'), count(h, ' data-course-row="')); // 같은 글자로 시작하는 다른 속성·글자가 없다
  // 묶음 id(R3-2 꼴 팀 요건 번호)는 속성에만 있고 화면 글자에는 없다
  assert.doesNotMatch(visible(withoutOrig(h)), INTERNAL_RE);
});

test('courseHtml escapes the text it is given', () => {
  const h = courseHtml([{ id: 'R1-1', group: 'R1', level: '', criterion: '<b>a</b>', response: 'r', ask: 'x & "y"', plain: 'p<', caveat: 'c>',
    where: [{ label: 'l<', href: '#s1' }] }]);
  assert.ok(h.includes('&lt;b&gt;a&lt;/b&gt;') && h.includes('x &amp; &quot;y&quot;') && h.includes('p&lt;') && h.includes('단서: c&gt;') && h.includes('l&lt;'));
  assert.ok(!h.includes('<b>a</b>'));
  assert.equal(count(h, 'data-course-row'), 1);
  // 행이 없는 묶음은 상자·이동 단추 모두 없다(평가 기준은 늘 있다, 우수 행이 없으면 우수 기준 상자도 없다). 주제 풀이 단추는 머리 카드 4개뿐(R3–R5 묶음 상자가 없다)
  assert.equal(count(h, '<section class="course-group"'), 2);
  assert.equal(count(h, 'class="course-jump-btn"'), 2);
  assert.equal(count(h, 'class="topic-btn"'), 4);
  assert.ok(!h.includes('data-course-group="우수 기준"'));
  // 우수 행이 하나라도 있으면 우수 기준 상자가 생기고 그 칸도 이스케이프한다
  const h2 = courseHtml([{ id: 'R2-1', group: 'R2', level: '우수', criterion: '<i>c</i>', response: 'r', ask: 'a<', plain: 'p&', caveat: '',
    where: [{ label: 'l', href: '#s3' }] }]);
  assert.equal(count(h2, '<section class="course-group"'), 3);
  assert.ok(h2.includes('<tr data-course-excellent="R2-1"><td class="col-ask" data-label="우수 기준"><p class="course-ask"><span class="course-tag">R2 서비스 구현</span> a&lt;</p>'));
  assert.ok(!h2.includes('<i>c</i>') && h2.includes('p&amp;'));
});

// 주제 풀이(풀이 창 개편 Task 3): 머리 카드 끝 단추 4개(사용 데이터 · 지표 · 공간분석 · AI 학습), R3·R4·R5 묶음 머리에 "주제 풀이" 하나씩.
// 단추 꼴 = topics.topicButtonHtml(공용), 누르면 문서 누르기 위임(glossary.js)이 같은 풀이 창에 연다
test('topic buttons: four at the end of the header card, one "주제 풀이" in the R3 R4 R5 group heads only (last child of the head div)', () => {
  const h = courseHtml();
  const btn = (id, label) => `<button type="button" class="topic-btn" data-term="${id}" aria-haspopup="dialog">${label}</button>`;
  assert.deepEqual(COURSE_TOPICS, [['topic-data', '사용 데이터'], ['topic-index', '지표'], ['topic-spatial', '공간분석'], ['topic-ai', 'AI 학습']]);
  assert.ok(Object.isFrozen(COURSE_TOPICS) && COURSE_TOPICS.every(Object.isFrozen));
  const card = h.slice(h.indexOf('<section class="course-head"'), h.indexOf('</section>') + '</section>'.length);
  assert.ok(card.endsWith(`<p class="course-note">${esc(COURSE_INTRO.note)}</p><div class="course-topics"><span class="course-topics-head">주제 풀이</span>`
    + `${COURSE_TOPICS.map(([id, label]) => btn(id, label)).join('')}</div></section>`), card);
  assert.equal(count(card, 'class="topic-btn"'), 4);
  // 묶음 머리: R3 → 지표, R4 → 공간분석, R5 → AI 학습. 다른 묶음(R1·R2·제출물·유의사항·평가 기준) 머리에는 없다
  assert.deepEqual(GROUP_TOPICS, { R3: 'topic-index', R4: 'topic-spatial', R5: 'topic-ai' });
  const heads = [...h.matchAll(/<section class="course-group" data-course-group="([^"]+)"[^>]*><div class="course-group-head">([\s\S]*?)<\/div>/g)];
  assert.equal(heads.length, GROUPS.length + 2);
  for (const [, g, head] of heads) {
    const id = GROUP_TOPICS[g];
    if (id) assert.ok(head.endsWith(`</p>${btn(id, '주제 풀이')}`), `${g}: ${head}`);
    else assert.ok(!head.includes('topic-btn'), g);
  }
  assert.equal(count(h, 'class="topic-btn"'), 7);
  // 표·이동 막대 안에는 없다
  const nav = h.slice(h.indexOf('<nav class="course-jump"'), h.indexOf('</nav>'));
  assert.ok(!nav.includes('topic-btn'));
  for (const t of h.match(/<table[\s\S]*?<\/table>/g)) assert.ok(!t.includes('topic-btn'));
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

// CSS(시안 B안 토큰): 표는 border-collapse: separate·border-spacing 0, 900px 이하는 칸마다 data-label 머리로 쌓는다
test('main.css: B-variant tokens for the course tab and stacked cells at 900px or narrower', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* 수업 대응 탭'), css.indexOf('/* ⑧ 참고문헌'));
  for (const token of ['#F4F5F7', '#E1E4EA', '#F7F8FA', '#EEF0F3', '#545D6B', '#6A7381', '#3049C9', '#4A63E1', 'border-radius: 14px']) {
    assert.ok(block.includes(token), token);
  }
  assert.match(block, /\.course-table \{[^}]*border-collapse: separate;[^}]*border-spacing: 0;/);
  // 주제 풀이 단추 줄(머리 카드 끝, 한 줄 전체)과 묶음 머리(제목·요약 = 왼쪽 열, 단추 = 제목 줄 오른쪽)
  assert.match(block, /#s11 \.course-topics \{[^}]*display: flex;[^}]*flex-wrap: wrap;[^}]*gap: 8px;[^}]*margin-top: 12px;/);
  assert.match(block, /#s11 \.course-topics \{[^}]*flex: 1 1 100%;/);
  assert.match(block, /#s11 \.course-group-head \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) auto;/);
  assert.match(block, /#s11 \.course-group-head > :not\(\.topic-btn\) \{ grid-column: 1; \}/);
  assert.match(block, /#s11 \.course-group-head > \.topic-btn \{[^}]*grid-column: 2;[^}]*grid-row: 1;/);
  // 12-13: 평가 기준 대응 열 폭, 우수 기준 표의 요건 꼬리표
  assert.match(block, /#s11 \.course-score th\.col-answer \{ width: \d+%; \}/);
  assert.match(block, /#s11 \.course-tag \{[^}]*\}/);
  const narrow = css.slice(css.indexOf('@media (max-width: 900px)'));
  assert.match(narrow, /#s11 \.course-table td::before \{[^}]*content: attr\(data-label\)/);
  assert.match(narrow, /#s11 \.course-table thead \{ display: none; \}/);
});
