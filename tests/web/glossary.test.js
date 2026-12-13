// 용어 풀이 창(설명 Task 6b, web/js/glossary.js) 시험.
// - 항목 10개(id 고정), 칸 다섯(정의 · 서비스 내 활용 범위 · 입력 변수 · 산출 방식 · 도입 근거, 사용자 결정 12-13) 1–3줄, 공용 문체 검사(isFormalLine),
//   자세히 보기 링크(실제 절·상자)
// - 창 틀(풀이 창 개편 Task 1): 정의 = 둥근 상자(머리 p, h3 없음), 나머지 네 칸 = h3 + "–" 줄 목록, 산출 방식 칸 끝 = 수식 상자(MathML) + 범례 한 줄.
//   수식은 tests/web/mathml_check.js checkMath를 통과하고, 범례 줄은 lines()에 들어 아래 문구 검사를 함께 받는다
// - 뜻 고정: 맞힐 확률(활용 범위 두 줄 = 2020–2024년 교차검증 ⑤-2 / 2025년 호우 필지 지표 ⑤-6, Fable N2), 점수 기여도, 구역 조건 몫, 대체표 B 새 줄
// - 금지: 팀 내부 코드(labels.INTERNAL_RE), "때문"·인과 단정, 수치 결과(허용 숫자 목록 밖의 숫자), 괄호 밖 표준 약어, "침수 확률"(아님 꼴 밖)
// - termSpans(겹침 없음, 영문 약어는 앞뒤가 영문·숫자가 아닐 때만), attachTerms(노드 나무: 링크·제목·요약 줄 안 그대로, 같은 상자 첫 등장만,
//   접힌 내용보다 펼친 내용 먼저, 두 번 불러도 같음, 끝나면 data-terms="1"), openTerm(내용을 넣고 showModal, 닫히면 누른 단추로 초점)
// - 주제 풀이(풀이 창 개편 Task 3, topics.js): 같은 창에 주제 id로도 연다(정의 상자 → 수행 내용 → 핵심 수식 → 사용·선정 근거 → 그림 → 자세히 보기,
//   넓은 창 표지 term-topic). 여는 단추(.topic-btn) = index.html ③·④·⑤ 제목 옆과 수업 대응 탭. 단추 글자는 용어 단추로 감싸지 않는다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GLOSSARY, TERM_IDS, TERM_PARTS, TERM_TEXT, termSpans, glossaryHtml, attachTerms, openTerm, setTermLinks,
} from '../../web/js/glossary.js';
import { isFormalLine, s7Html, s8Html, s5Html, s6Html } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';
import { SECTIONS } from '../../web/js/state.js';
import { WHY_LABELS } from '../../web/js/why.js';
import { esc } from '../../web/js/tablehtml.js';
import { treeEl, treeDoc, treeHtml } from './fake_dom.js';
import { checkMath } from './mathml_check.js';
import { CAUSAL, bareAbbr } from './copy_check.js';
import { mi, mn, mo, mtext, row, sub, sup, subsup, hat, bar, inline } from '../../web/js/mathml.js';
import { FIGURES, figureHtml } from '../../web/js/figures.js';
import { TOPICS, TOPIC_IDS, TOPIC_HEADS } from '../../web/js/topics.js';
import { courseHtml } from '../../web/js/view_course.js';

const IDS = ['auc', 'shap', 'zone-share', 'lgbm', 'logit', 'cv', 'capture', 'perm', 'moran', 'maup'];
const FIELDS = ['what', 'how', 'vars', 'calc', 'why'];
// 화면 글자 줄 전부: 제목 · 칸 줄 · 수식 범례의 글 부분(기호 = 조판한 <math>는 빼고) · 자세히 보기 링크 이름
// 범례 글 = 항목마다 글(기호 없는 항목 [null, 글] 포함)
const legendTexts = (e) => e.math.flatMap((m) => m.legend.map(([, text]) => text));
// 범례 기호 안 <mtext> 글(한국어 낱말이 기호 쪽에 들어와도 문구 검사를 받게)
const decodeMl = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const legendMtexts = (e) => e.math.flatMap((m) => m.legend.flatMap(([sym]) => (sym === null ? []
  : [...sym.matchAll(/<mtext>([^<]*)<\/mtext>/g)].map((x) => decodeMl(x[1])))));
const lines = (e) => [e.title, ...FIELDS.flatMap((f) => e[f]), ...legendTexts(e), ...legendMtexts(e), ...e.see.map((s) => s.label)];
const allText = (e) => lines(e).join('\n');

// 허용 숫자와 그 쓰임(브리프 + 컨트롤러 판정 11): 연도 2010·2011·2020–2025, 변수 수 7·6(개), 비율 5·10·20(%), 방법 수 5(5개 묶음·5회·5겹·
// 묶음 5개), 60(mm), 100(m), 500(m). 상자 번호(⑤-2 꼴)는 숫자 결과가 아니라 뺀다. 허용 쓰임을 지운 뒤 남는 숫자는 모두 걸린다.
// 풀이 창 개편 Task 1: 맞힐 확률 범위 줄 "무작위 순서 = 0.5 · 완전한 순서 = 1.0"의 0.5·1.0(그 꼴에서만)
const ALLOWED_NUMBER_USES = [
  /무작위 순서 = 0\.5 · 완전한 순서 = 1\.0/g, // 맞힐 확률 범위(정의 줄)
  /[①-⑧]-\d+/g, // 상자 번호
  /(?<!\d)(?:2010|2011|202[0-5])(?!\d)/g, // 연도
  /(?<![\d.])(?:5|10|20)(?:·(?:5|10|20))*%/g, // 비율(5·10·20%, 10%)
  /(?<![\d.])[67]개/g, // 변수 수(입력 7개, 조건 6개)
  /(?<![\d.])5(?=개 묶음|회|겹)|묶음 5개/g, // 방법 수(판정 11)
  /(?<![\d.])60mm/g, /(?<![\d.])(?:100|500)m(?!m)/g, // 단위가 붙은 고정 값
];
const numberTokens = (t) => ALLOWED_NUMBER_USES.reduce((s, re) => s.replace(re, ' '), t).match(/\d+(?:[.,]\d+)*/g) ?? [];
// 인과 단정(CAUSAL, 예외: 고정 단서 "원인 아님")과 copy.test.js G5와 같은 표준 약어 규칙(bareAbbr, 쉬운 이름 뒤 괄호 안에서만)은
// tests/web/copy_check.js(풀이 창 개편 Task 2: 그림 시험과 함께 쓴다)
// 담당자 탭에서 열리는 항목(구역 카드 "계산 방법" → 구역 조건 몫, #s3-how 흐름도의 LightGBM → AI 모형)은 담당자 탭 개발 용어도 쓰지 않는다
// (copy.test.js OFFICIAL_TERMS와 같은 목록)
const OFFICIAL_TERMS = ['P4', '상대 위험', '실황', '점검량', '기록 창', 'FLQ', '입지 민감도', '모형값', '칸', '필지 수', '가림', '최대 60분', '동 카드',
  '우선 구역', '평균 대비'];

test('ten entries with fixed ids; five fields of 1–3 formal lines each; title and see links', () => {
  assert.deepEqual(Object.keys(GLOSSARY), IDS);
  assert.deepEqual(TERM_IDS, IDS);
  assert.ok(Object.isFrozen(GLOSSARY));
  for (const id of IDS) {
    const e = GLOSSARY[id];
    assert.ok(Object.isFrozen(e), id);
    assert.ok(typeof e.title === 'string' && isFormalLine(e.title), `${id} title`);
    for (const f of FIELDS) {
      assert.ok(Array.isArray(e[f]) && Object.isFrozen(e[f]), `${id}.${f}`);
      assert.ok(e[f].length >= 1 && e[f].length <= 3, `${id}.${f}: ${e[f].length} lines`);
      for (const t of e[f]) assert.ok(typeof t === 'string' && t.trim() !== '' && isFormalLine(t), `${id}.${f}: ${t}`);
    }
    assert.ok(Array.isArray(e.see) && e.see.length >= 1, `${id}.see`);
    for (const s of e.see) {
      assert.ok(isFormalLine(s.label), `${id} see ${s.label}`);
      assert.match(s.href, /^#s\d+$/, `${id} see ${s.href}`);
      assert.ok(SECTIONS.includes(s.href.slice(1)), `${id} see ${s.href}`);
    }
    // 수식(산출 방식 칸 끝, 없으면 빈 목록)과 그림 자리(Task 2가 채운다. 없으면 null). 범례 = [기호(속성 없는 <math>) 또는 null(글만), 글]
    // 목록(계획 감사 A, 검토 M3)
    assert.ok(Array.isArray(e.math) && Object.isFrozen(e.math), `${id}.math`);
    for (const m of e.math) {
      assert.ok(Object.isFrozen(m) && typeof m.ml === 'string', `${id}.math item`);
      assert.ok(Array.isArray(m.legend) && Object.isFrozen(m.legend) && m.legend.length >= 1, `${id}.math legend`);
      for (const pair of m.legend) {
        assert.ok(Array.isArray(pair) && Object.isFrozen(pair) && pair.length === 2, `${id} legend item`);
        const [sym, text] = pair;
        if (sym !== null) assert.deepEqual(checkMath(sym, 'inline'), [], `${id} legend symbol ${sym}`);
        assert.ok(typeof text === 'string' && text.trim() !== '' && isFormalLine(text), `${id} legend: ${text}`);
      }
    }
    assert.ok(Object.hasOwn(e, 'fig') && (e.fig === null || Object.hasOwn(FIGURES, e.fig)), `${id}.fig`);
  }
  // 칸 이름(머리) = 격식 칸 이름(사용자 결정 12-13)
  assert.deepEqual(TERM_PARTS, [['what', '정의'], ['how', '서비스 내 활용 범위'], ['vars', '입력 변수'], ['calc', '산출 방식'], ['why', '도입 근거']]);
  assert.ok(Object.isFrozen(TERM_PARTS) && TERM_PARTS.every(Object.isFrozen));
  assert.deepEqual(TERM_PARTS.map(([k]) => k), FIELDS);
  assert.deepEqual(TERM_TEXT, { see: '자세히 보기', close: '닫기' });
  for (const [, head] of TERM_PARTS) assert.ok(isFormalLine(head), head);
  for (const t of Object.values(TERM_TEXT)) assert.ok(isFormalLine(t), t);
});

test('see links: a box-numbered label names a box that exists in that section', () => {
  const page = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const html = { s1: page, s2: page, s7: s7Html({}, undefined), s8: s8Html({}), s5: s5Html({}), s6: s6Html() };
  let boxes = 0;
  for (const id of IDS) {
    for (const { label, href } of GLOSSARY[id].see) {
      const no = /^([①-⑧]-\d+)/.exec(label)?.[1];
      if (!no) continue;
      boxes += 1;
      const sec = href.slice(1);
      assert.ok(Object.hasOwn(html, sec), `${label} → ${href}`);
      assert.ok(html[sec].includes(`data-slide="${no}"`), `${label}: no box ${no} in ${href}`);
    }
  }
  assert.ok(boxes >= 10, String(boxes));
});

test('every line: no internal codes, no 때문 or causal claims, only the allowed numbers, abbreviations in parentheses only', () => {
  for (const id of IDS) {
    for (const t of lines(GLOSSARY[id])) {
      assert.ok(!INTERNAL_RE.test(t), `${id}: internal code in ${t}`);
      assert.ok(!CAUSAL.test(t), `${id}: causal wording in ${t}`);
      assert.deepEqual(numberTokens(t), [], `${id}: numbers outside the allowed uses in ${t}`);
      assert.deepEqual(bareAbbr(t), [], `${id}: bare abbreviation in ${t}`);
      assert.ok(!t.replaceAll('침수 확률 아님', '').includes('침수 확률'), `${id}: ${t}`);
      assert.ok(!/[?？]/.test(t), `${id}: ${t}`);
    }
  }
  for (const id of ['zone-share', 'lgbm']) {
    const text = allText(GLOSSARY[id]);
    for (const w of OFFICIAL_TERMS) assert.ok(!text.includes(w), `${id}: ${w}`);
  }
  // 검사 자체: 결과 수치·허용 밖 쓰임·내부 코드·괄호 밖 약어를 잡는다
  assert.deepEqual(numberTokens('맞힐 확률 0.7055 · 구 14개 · ⑤-2 · 2020–2024년 · 상위 5·10·20%'), ['0.7055', '14']);
  assert.deepEqual(numberTokens('자치구 단위 5개 묶음 · 5회 반복 · 조건 묶음 5개 · 입력 7개 · 조건 6개 · 60mm · 100m 구역 · 주변 500m'), []);
  assert.deepEqual(numberTokens('예보 9개 구 · 동 49개 · 순열 999회 · 1시간 최대 강우 · 순위 5위 · 3개 · 0.5 = 무작위 · 80mm'),
    ['9', '49', '999', '1', '5', '3', '0.5', '80']);
  // 맞힐 확률 범위 줄의 0.5·1.0은 그 꼴에서만
  assert.deepEqual(numberTokens('무작위 순서 = 0.5 · 완전한 순서 = 1.0'), []);
  assert.deepEqual(numberTokens('무작위 순서 = 0.5'), ['0.5']);
  assert.deepEqual(numberTokens('완전한 순서 = 1.0 · 무작위 순서 = 0.5'), ['1.0', '0.5']);
  assert.deepEqual(bareAbbr('서울 전체 AUC · 맞힐 확률(AUC)'), ['AUC']);
  assert.ok(CAUSAL.test('경사 때문') && CAUSAL.test('침수의 원인') && !CAUSAL.test('기록과의 연관, 원인 아님'));
});

test('맞힐 확률(AUC): pair meaning, two use lines kept apart (2020–2024 cross-validation ⑤-2 / 2025 storm parcel table ⑤-6), ranking quality', () => {
  const e = GLOSSARY.auc;
  assert.ok(e.calc.some((t) => t.includes('기록 있는 반지하 주택과 없는 주택을 하나씩 뽑았을 때 기록 있는 쪽 예측 점수가 더 높을 확률')), e.calc.join('\n'));
  assert.equal(e.how.length, 2);
  const [cv, test2025] = e.how;
  for (const w of ['2020–2024년', '교차검증', '구·호우 칸 안', '모형 선택', '⑤-2']) assert.ok(cv.includes(w), `line 1: ${w}`);
  for (const w of ['2025', '⑤-6', '서울 전체', '필지 지표']) assert.ok(!cv.includes(w), `line 1 mixes: ${w}`);
  for (const w of ['2025년 호우', '학습에 활용하지 않은', '서울 전체', '필지 지표 표', '⑤-6']) assert.ok(test2025.includes(w), `line 2: ${w}`);
  for (const w of ['교차검증', '⑤-2', '구·호우 칸', '2020']) assert.ok(!test2025.includes(w), `line 2 mixes: ${w}`);
  assert.ok(e.why.some((t) => t.includes('점검 순서(순위)의 질')), e.why.join('\n'));
  assert.deepEqual(e.see.map((s) => s.label.slice(0, 3)), ['⑤-2', '⑤-6']);
});

test('점수 기여도(SHAP): base value + all shares = parcel score before the probability step; ⑤-7 and the zone card; the 7 inputs by name', () => {
  const e = GLOSSARY.shap;
  assert.ok(e.calc.some((t) => t.includes('기준값에 조건별 몫을 모두 더하면 그 필지의 예측 점수(로그 오즈, 확률 변환 전 값)')), e.calc.join('\n'));
  const how = e.how.join('\n');
  assert.ok(how.includes('⑤-7') && how.includes('구역 카드 색 근거'), how);
  const vars = e.vars.join('\n');
  for (const name of ['시간당 최대 강우', ...WHY_LABELS]) assert.ok(vars.includes(name), name);
  assert.ok(vars.includes('입력 7개'));
});

test('구역 조건 몫: zone value (mean prediction) split into 6 condition shares; the product = ratio vs all shares at the district average', () => {
  const e = GLOSSARY['zone-share'];
  assert.equal(e.match, null); // 자동 감싸기 없음(카드 "계산 방법" 단추 전용)
  const text = allText(e);
  for (const w of ['구역 값', '예측값 평균', '조건 6개 몫으로 나눈', '곱하면 조건 몫이 모두 구 평균인 경우 대비', '배수', '강우 몫']) assert.ok(text.includes(w), w);
  for (const name of WHY_LABELS) assert.ok(e.vars.join('\n').includes(name), name);
  assert.ok(e.why.includes('기록과의 연관, 원인 아님 · 침수 확률 아님 · 조건끼리 영향이 섞인 몫 포함'));
});

// 검토 수정 1회차(검토 Important 1–3, 판정 22로 Important가 된 4–9, 컨트롤러 판정 10): 사실 정정 문장을 글자 그대로 고정한다
test('review fix round 1: corrected sentences stay exactly as ruled (residual, capture denominator, rain share, LISA, zone value …)', () => {
  const g = GLOSSARY;
  // 1. 잔차 = 기록과 보정 예측의 차이를 표준화(e6.json 주석, view_evidence.js:833)
  assert.equal(g.moran.vars[0], '동별 잔차 = 기록과 보정 예측(2025년 실제 강우를 넣은 AI 모형 예측을 구마다 기록 합에 맞춘 값)의 차이를 표준화한 값');
  // 2. 포착률 분모 = 구 안 평가 대상 단위(적격 단위)의 전체 기록(metrics.py unit_table·capture_curve, e1.json by_gu 주석)
  // (풀이 창 개편 대체표 B: "찾은" → "포착한")
  assert.equal(g.capture.calc[0], '순위대로 반지하 주택 누적 비율이 5·10·20%에 이를 때까지 점검했다고 보고 그 안에서 포착한 기록 ÷ 구 안 평가 대상 단위의 전체 기록');
  // 3. 강우 몫 = (시나리오 값 ÷ 60mm 값) ÷ 구 전체 같은 비(반지하 주택 수 가중)(why.js:5–7)
  // (컨트롤러 판정: 비율 뜻의 "비" 두 곳 → "배율". 강우 뜻의 "60mm 같은 비"는 그대로)
  assert.equal(g['zone-share'].vars[1], '강우 몫 = 강우 시나리오로 바뀐 구역 값의 배율(시나리오 값 ÷ 60mm 같은 비 값)을 구 전체의 같은 배율(반지하 주택 수 가중)로 나눈 값');
  // 4–9
  assert.equal(g.capture.vars[0], '구 안 순위(100m 구역 또는 동), 단위마다 반지하 주택 수, 그해 침수 기록(2025년, ④-2는 2022년 포함)');
  assert.equal(g.capture.why[1], '상위 5·10·20% 포착률 = 맞힐 확률과 달리 점검 순서의 앞부분만 평가(포착 곡선 면적은 순서 전체)');
  assert.ok(g.moran.what[1].endsWith('국지 공간 군집(LISA) = 동마다 주변 동과 비슷한 값의 군집인지, 주변과 반대인지 판정'), g.moran.what[1]);
  assert.equal(g.moran.how[0], '2025년 침수예보 대상 구의 동별 잔차(기록과 보정 예측의 차이)에 적용(④-3 · ④-4)');
  assert.equal(g.moran.calc[0], '각 동 잔차와 이웃 동 잔차가 평균보다 함께 높거나 함께 낮은 정도를 모아 계산');
  assert.equal(g.shap.calc[2], '묶음별 평균 = 표본 행(필지 × 사건)마다 묶음 안 몫을 더한 뒤 절댓값을 평균');
  // 10. 구역 값 정의 = 흐름도 4단계(flow.js:40)와 같은 뜻
  assert.ok(g['zone-share'].what[0].includes('구역 반지하 주택 예측값 평균 ÷ 서울 전체 평균(60mm)'), g['zone-share'].what[0]);
  // 사용자 지시(12-12): 학습 연도는 기간 표기
  assert.equal(g.lgbm.how[1], '2020–2024년 서울시 침수흔적도 기록으로 학습');
  // 옛 틀린 꼴이 돌아오지 않는다
  const all = IDS.map((id) => allText(g[id])).join('\n');
  for (const old of ['맞춘 뒤 표준화한 값', '찾은 기록 ÷ 구 전체 기록', '구역 강우 변화를 구 전체 강우 변화로 나눈', '비슷한 군집인지 판정',
    '호우 검증에 쓴 구', '같은 쪽으로 큰지', '필지마다 묶음 안 몫', '구역 값의 비(', '구 전체의 같은 비(']) assert.ok(!all.includes(old), old);
});

// 대체표 B(풀이 창 개편 Task 1): 풀이 창 안 줄만 격식 문구로 바꾼 새 줄을 글자 그대로 고정한다. 그 밖의 줄("같은 비"·"섞인 몫"(상호작용 뜻)·
// 용어 이름)은 그대로. auc.vars[1]에는 "(로그 오즈)"를 붙이지 않는다(단순 지수 값은 로그 오즈가 아님, 컨트롤러 판정)
const TABLE_B = [
  ['auc', 'what', 0, '순위가 기록 있는 곳을 기록 없는 곳보다 앞에 두는 정도의 측정 지표'],
  ['auc', 'what', 1, '무작위 순서 = 0.5 · 완전한 순서 = 1.0'],
  ['auc', 'how', 1, '2025년 호우(학습에 활용하지 않은 해) · 서울 전체 반지하 필지 기준 값을 필지 지표 표에 보고(⑤-6)'],
  ['auc', 'vars', 1, '예측 점수 = 순위 방식마다 필지에 매긴 값(AI 모형, 기준 통계 모형, 단순 지수)'],
  ['auc', 'calc', 0, '기록 있는 반지하 주택과 없는 주택을 하나씩 뽑았을 때 기록 있는 쪽 예측 점수가 더 높을 확률'],
  ['auc', 'why', 1, '서비스 순위 = 구 안 순서 → 모형 선택에는 같은 구·같은 호우 안 값 활용'],
  ['shap', 'calc', 0, '기준값에 조건별 몫을 모두 더하면 그 필지의 예측 점수(로그 오즈, 확률 변환 전 값)'],
  ['zone-share', 'why', 0, '어느 조건 몫이 구역 값을 크게 올리거나 내렸는지 비교·식별'],
  ['logit', 'why', 1, '구별 평균 기준과 2022년 교차검증에서 AI 모형보다 많이 포착한 경우 있음(⑦-1 한계)'],
  ['cv', 'what', 0, '자료를 여러 묶음으로 나눠 한 묶음을 제외하고 학습한 모형으로 그 검증 묶음을 예측하는 검증'],
  ['cv', 'vars', 0, '입력 7개(시간당 최대 강우와 고정 조건 6개) · 모형 선택 평가에서는 검증 묶음을 예측할 때 강우를 60mm로 고정'],
  ['cv', 'calc', 0, '묶음마다 나머지 묶음으로 학습 → 검증 묶음(자치구)의 필지 예측'],
  ['cv', 'calc', 1, '검증 구 예측을 모아 구·호우 칸마다 맞힐 확률 계산 → 평균'],
  ['cv', 'why', 0, '같은 구를 학습과 평가에 함께 활용하지 않아 공간 누수(가까운 곳끼리 닮은 정보가 평가에 새어 듦)를 줄임'],
  ['cv', 'why', 1, '한계: AI 모형 설정 선택과 기준 통계 모형 비교에 같은 교차검증 값 활용(⑦-1 한계)'],
  ['capture', 'what', 0, '구 안에서 순위대로 반지하 주택 일부(상위 5·10·20%)를 점검할 때의 기록 포착 비율'],
  ['capture', 'how', 1, '포착 곡선(⑤-5)과 분석 단위 비교(④-2)에도 활용'],
  ['capture', 'calc', 0, '순위대로 반지하 주택 누적 비율이 5·10·20%에 이를 때까지 점검했다고 보고 그 안에서 포착한 기록 ÷ 구 안 평가 대상 단위의 전체 기록'],
  ['capture', 'why', 0, '담당자 탭 점검 범위(상위 5·10·20%)와 같은 점검 규모에서의 기록 포착 정도 직접 비교'],
  ['perm', 'what', 0, '조건 묶음 값을 무작위 치환했을 때 모형 성능이 줄어드는 정도'],
  ['perm', 'how', 0, 'AI 모형 해석의 성능 감소 표(⑤-7 펼쳐 보기)'],
  ['perm', 'vars', 1, '성능 = 교차검증 검증 구 예측(실제 강우)의 구·호우 칸 안 맞힐 확률(AUC) 평균'],
  ['perm', 'calc', 0, '구·호우 칸 안에서 묶음 특성을 한꺼번에 무작위 치환 → 맞힐 확률 평균의 감소량'],
  ['moran', 'what', 0, '비슷한 값이 지도에서 가까이 모여 있는지의 측정 방법'],
  ['moran', 'calc', 1, '무작위 치환한 지도와 비교해 우연 여부 판정(순열 검정)'],
];

test('replacement table B: the new popup lines stay exactly as written; the old informal forms do not come back', () => {
  for (const [id, f, i, line] of TABLE_B) assert.equal(GLOSSARY[id][f][i], line, `${id}.${f}[${i}]`);
  // 상호작용 뜻의 "섞인 몫"·강우 뜻의 "같은 비"·용어 이름은 그대로
  assert.ok(GLOSSARY.shap.calc[1].includes('서로 영향이 섞인 몫 포함'), GLOSSARY.shap.calc[1]);
  assert.ok(GLOSSARY['zone-share'].why[2].endsWith('조건끼리 영향이 섞인 몫 포함'), GLOSSARY['zone-share'].why[2]);
  assert.ok(GLOSSARY.shap.vars[1].includes('60mm 같은 비'), GLOSSARY.shap.vars[1]);
  assert.deepEqual(IDS.map((id) => GLOSSARY[id].title), ['맞힐 확률(AUC)', '점수 기여도(SHAP)', '구역 조건 몫', 'AI 모형(LightGBM)',
    '기준 통계 모형(로지스틱)', '교차검증', '포착률', '순열 중요도', "공간 자기상관(Moran's I)과 국지 공간 군집(LISA)", '공간 단위 문제(MAUP)']);
  const all = IDS.map((id) => allText(GLOSSARY[id])).join('\n');
  // "재는"은 낱말 앞이 한글이 아닐 때만(검토 M6: "현재는"·"존재는"은 옛 꼴이 아님)
  const OLD_JAE = /(?<![가-힣])재는/;
  assert.ok(OLD_JAE.test('정도를 재는 지표') && !OLD_JAE.test('현재는') && !OLD_JAE.test('존재는'));
  for (const old of [OLD_JAE, '뺀 묶음', '뺀 구', '섞었을 때', '섞음', '섞은 지도', '찾은', '찾는', '한눈에', '쓰지 않은', '쓴 곳', '쓴 변수', '쓴 이유']) {
    assert.ok(old instanceof RegExp ? !old.test(all) : !all.includes(old), String(old));
  }
  // 칸 머리에도 옛 꼴이 없다
  for (const [, head] of TERM_PARTS) for (const old of ['쓴 곳', '쓴 변수', '쓴 이유', '계산 방법']) assert.ok(!head.includes(old), head);
});

// 용어 수식(풀이 창 개편 Task 1 + 계획 감사 A·B): 산출 방식 칸 끝 수식 상자 + 범례 한 줄. 범례 = [기호(조판한 속성 없는 <math>), 글] 목록으로
// 화면에 날 글자 "_"·"^"가 남지 않는다. 개수·범례 기호와 글 그대로·핵심 글자·checkMath 통과.
// 근거: auc·cv = selection.json "층(gu × wave) 안 AUC 평균"(단순 평균), shap = e3.py TreeExplainer 로그 오즈, zone-share = why.py:3–10(조합의 v는
// 구 평균 대신 필지 값 D_ij를 넣은 경우, why.py:7–8), lgbm = models.py 상호작용 제약 [[0],[1..6]]·단조 [1,0,…](나무 합 = 계단 함수 → 미분 대신
// 단조 부등식), logit = models.py:33–54, capture = metrics.py, perm = e3.py(repeats 5), moran = e6.py:112–117(esda: z = 잔차 − 평균, 국지 값
// = (n−1)·z_i·Σ_j w_ij z_j ÷ Σ_j z_j²)
const I = inline;
const s2 = (b, ...x) => sub(mi(b), x.length > 1 ? row(...x.map(mi)) : mi(x[0]));
const par = (...x) => row(mo('(', { stretchy: 'false' }), ...x, mo(')', { stretchy: 'false' })); // 보통 괄호(늘이지 않음)
const AUC_BAR = '<mover accent="true"><mi>AUC</mi><mo stretchy="true">¯</mo></mover>';
const LEGENDS = {
  auc: [
    [[I(hat(mi('s'))), '예측 점수'], [I(mi('y')), '기록 여부(있음·없음)'], [I(mi('i'), mo('·'), mi('j')), '기록 있는 필지·없는 필지'],
      [null, '동점 쌍 = 절반으로 계산']], // 기호 없는 글만 항목(검토 M3)
    [[I(mi('k')), '구·호우 칸'], [I(mi('K')), '칸 수']],
  ],
  shap: [[[I(sub(mi('φ'), mn('0'))), '기준값'], [I(s2('φ', 'i', 'k')), '필지 i의 조건 k 몫(입력 7개)']]],
  'zone-share': [
    [[I(s2('V', 'u')), '구역 값'], [I(subsup(mi('V'), mi('u'), mi('∅'))), '조건 몫이 모두 구 평균인 경우의 값']],
    [[I(sup(mi('e'), s2('ψ', 'u', 'k'))), '조건별 ×배']],
    [[I(mi('S')), '구 평균 대신 필지 값을 반영한 조건 집합'], [I(mi('𝒞')), '고정 조건 6개 집합'],
      [I(s2('v', 'u'), par(mi('S'))), '그때 구역 값의 로그(섀플리 규칙)']],
  ],
  lgbm: [
    [[I(mi('r')), '시간당 최대 강우'], [I(mi('𝐱')), '고정 조건 6개']],
    [[I(mi('h')), '결정 나무'], [I(s2('T', 'R'), mo('·'), s2('T', 'S')), '강우만 활용하는 나무·고정 조건만 활용하는 나무']],
  ],
  logit: [[[I(mi('s')), '강우의 자연 삼차 스플라인 곡선'], [I(mi('β')), '조건별 직선 효과']]],
  cv: [[[I(mi('b'), par(mi('k'))), '칸 k의 구가 속한 묶음'], [I(sup(hat(mi('f')), par(row(mo('−'), mi('b'))))), '묶음 b를 제외하고 학습한 모형']]],
  capture: [[[I(s2('T', 'q')), '순위대로 반지하 주택 누적 비율 q까지의 단위'], [I(mi('R')), '단위의 기록 수'], [I(mi('q')), '5·10·20%']]],
  perm: [[[I(mi('G')), '조건 묶음'], [I(s2('π', 'b')), 'b번째 무작위 치환(5회 반복)']]],
  moran: [
    [[I(s2('r', 'd')), '동별 잔차'], [I(mi('o')), '동 기록 수'], [I(mi('E')), '동 예측 합'], [I(s2('k', 'g')), '구마다 기록 합에 맞춘 보정 계수']],
    [[I(s2('z', 'i'), mo('='), s2('r', 'i'), mo('−'), bar(mi('r'))), '잔차와 잔차 평균의 차이'], [I(mi('w')), '이웃 가중(경계·꼭짓점을 맞댄 동, 행 표준화)'],
      [I(sub(mi('S'), mn('0'))), '가중 합'], [I(mi('n')), '동 수']],
    [[I(s2('I', 'i')), '동 i의 국지 공간 군집 값'], [I(mi('n')), '동 수']],
  ],
  maup: [],
};
// 수식마다 들어 있어야 하는 핵심 글자(조판 목표 LaTeX의 구조: 분수·합·제곱근·모자·윗줄·첨자 글자)와 빠져야 하는 옛 꼴
const MATH_KEYS = {
  auc: [['<mi>AUC</mi>', '<mi>P</mi>', '<mover accent="true"><mi>s</mi><mo>^</mo></mover>', '<mo>∣</mo>', '<mo>&gt;</mo>'],
    [AUC_BAR, '<mfrac><mn>1</mn><mi>K</mi></mfrac>', '<munderover><mo>∑</mo>', '<msub><mi>AUC</mi><mi>k</mi></msub>']],
  shap: [['<mi>logit</mi>', '<mover accent="true"><mi>p</mi><mo>^</mo></mover>', '<msub><mi>φ</mi><mn>0</mn></msub>', '<munderover><mo>∑</mo>', '<mn>7</mn>']],
  'zone-share': [['<mi>ln</mi>', '<mfrac>', '<mi>∅</mi>', '<munderover><mo>∑</mo>', '<mi>ψ</mi>'],
    ['<mfrac>', '<mi>∅</mi>', '<munderover><mo>∏</mo>', '<msup><mi>e</mi>'],
    ['<munder><mo>∑</mo>', '<mi>S</mi><mo>⊆</mo><mi>𝒞</mi><mo>∖</mo>', '<mo>∪</mo>', '<mn>6</mn>', '<mo>]</mo>',
      // \, 두 곳(검토 M7): |S|!\,(…) 과 \frac{…}{6!}\,\bigl[
      '<mo>!</mo><mspace width="0.17em"></mspace><mrow><mo stretchy="false">(</mo>', '</mfrac><mspace width="0.17em"></mspace><mrow><mo>[</mo>']],
  lgbm: [['<mi>logit</mi>', '<mi>𝐱</mi>', '<mo>≤</mo>', '<mo>⇒</mo>', '<msup><mi>r</mi><mo>′</mo></msup>', '<mspace width="2em"></mspace>'],
    ['<munder><mo>∑</mo>', '<mo>∈</mo>', '<msub><mi>h</mi><mi>t</mi></msub>', '<mspace width="2em"></mspace>']],
  logit: [['<mi>logit</mi>', '<msub><mi>β</mi><mn>0</mn></msub>', '<munderover><mo>∑</mo>', '<mn>6</mn>', '<mi>s</mi>']],
  cv: [[`${AUC_BAR}<mi>CV</mi>`, '<mfrac><mn>1</mn><mi>K</mi></mfrac>', '<munderover><mo>∑</mo>',
    '<mover accent="true"><mi>f</mi><mo>^</mo></mover>', '<mo>−</mo>', '<mrow><mo>(</mo><msup>']],
  capture: [['<mfrac>', '<munder><mo>∑</mo>', '<mo>∈</mo>', '<msub><mi>R</mi><mi>u</mi></msub>', '<msub><mi>T</mi><mi>q</mi></msub>']],
  perm: [['<msub><mi>Δ</mi><mi>G</mi></msub>', AUC_BAR, '<mfrac><mn>1</mn><mn>5</mn></mfrac>',
    '<munderover><mo>∑</mo>', '<mi>π</mi>']],
  moran: [['<msqrt>', '<mfrac>', '<msub><mi>r</mi><mi>d</mi></msub>', '<msub><mi>k</mi><mi>g</mi></msub>'],
    ['<mfrac><mi>n</mi><msub><mi>S</mi><mn>0</mn></msub></mfrac>', '<munder><mo>∑</mo><mi>i</mi></munder>', '<munder><mo>∑</mo><mi>j</mi></munder>',
      '<msubsup><mi>z</mi><mi>i</mi><mn>2</mn></msubsup>'],
    ['<msub><mi>I</mi><mi>i</mi></msub>', '<mfrac>', '<mi>n</mi><mo>−</mo><mn>1</mn>', '<munder><mo>∑</mo><mi>j</mi></munder>',
      '<msubsup><mi>z</mi><mi>j</mi><mn>2</mn></msubsup>']],
  maup: [],
};
// 섀플리 식의 조건 집합은 𝒞(검토 M5: K는 auc·cv 범례에서 "칸 수")
const MATH_GONE = { 'zone-share': ['⟺', '<mi>K</mi>'], lgbm: ['∂', '≥'], moran: ['<mi>m</mi>', '<msub><mi>z</mi><mi>d</mi></msub>'] };

test('term formulas: count per entry, legend symbols and texts exactly as written, key structure in each formula, every formula passes checkMath', () => {
  assert.deepEqual(Object.fromEntries(IDS.map((id) => [id, GLOSSARY[id].math.length])),
    { auc: 2, shap: 1, 'zone-share': 3, lgbm: 2, logit: 1, cv: 1, capture: 1, perm: 1, moran: 3, maup: 0 });
  for (const id of IDS) {
    const { math } = GLOSSARY[id];
    assert.deepEqual(math.map((m) => m.legend), LEGENDS[id], id);
    assert.equal(MATH_KEYS[id].length, math.length, id);
    math.forEach(({ ml, legend }, i) => {
      assert.deepEqual(checkMath(ml, 'block'), [], `${id} formula ${i + 1}`);
      for (const k of MATH_KEYS[id][i]) assert.ok(ml.includes(k), `${id} formula ${i + 1}: ${k}`);
      for (const k of MATH_GONE[id] ?? []) assert.ok(!ml.includes(k), `${id} formula ${i + 1}: old form ${k}`);
      // 보통 괄호 "("는 늘이지 않는다(늘이는 "("는 \bigl( 꼴인 교차검증 식의 바깥 괄호 하나뿐)
      const stretchyParens = ml.split('<mo>(</mo>').length - 1;
      assert.equal(stretchyParens, id === 'cv' ? 1 : 0, `${id} formula ${i + 1}: stretchy (`);
      assert.ok(!ml.includes('mathvariant'), `${id} formula ${i + 1}`); // MathML Core: 굵은·겹선 글자는 유니코드 글자로
      for (const [sym] of legend) if (sym !== null) assert.deepEqual(checkMath(sym, 'inline'), [], `${id} legend symbol ${sym}`);
    });
  }
  // 범례 기호 안 <mtext> 글도 문구 검사를 받는다(검토 M3): 검사 자체
  const fake = { math: [{ legend: [[inline(mtext('때문 & 원인')), '값'], [null, '글만']] }] };
  assert.deepEqual(legendMtexts(fake), ['때문 & 원인']);
  assert.deepEqual(legendTexts(fake), ['값', '글만']);
});

test('legend texts carry no raw "_" or "^" (symbols are typeset); the rendered legend line outside <math> has none either', () => {
  for (const id of IDS) {
    for (const text of legendTexts(GLOSSARY[id])) assert.ok(!/[_^]/.test(text), `${id}: ${text}`);
    const html = glossaryHtml(id);
    for (const [, p] of html.matchAll(/<p class="term-math-legend">(.*?)<\/p>/g)) {
      assert.ok(!/[_^]/.test(p.replace(/<math>.*?<\/math>/g, '')), `${id}: ${p}`);
    }
  }
});

test('match patterns: fixed terms only; English abbreviations only when not inside a longer word; general words are not terms', () => {
  const want = {
    auc: '맞힐 확률(AUC)', shap: '점수 기여도(SHAP)', lgbm: 'AI 모형(LightGBM)', logit: '기준 통계 모형(로지스틱)', cv: '2020–2024년 교차검증',
    capture: '상위 10% 포착률', perm: '섞었을 때 성능 감소(순열 중요도)', moran: "공간 자기상관(Moran's I)", maup: '공간 단위 문제(MAUP)',
  };
  for (const [id, text] of Object.entries(want)) assert.deepEqual(termSpans(text).map((s) => s.id), [id], text);
  assert.deepEqual(termSpans('국지 공간 군집(LISA)').map((s) => s.id), ['moran']);
  for (const text of ['AUCC', 'PR-AUC', 'SHAPLEY', 'XLISA', 'AI 모형', '기계학습 모형', '포착 곡선 면적', 'MAUP2']) assert.deepEqual(termSpans(text), [], text);
  assert.ok(IDS.filter((id) => id !== 'zone-share').every((id) => GLOSSARY[id].match instanceof RegExp));
});

test('termSpans: two terms in one line give two spans in order, no overlap', () => {
  const text = '맞힐 확률(AUC)과 점수 기여도(SHAP)';
  const spans = termSpans(text);
  assert.deepEqual(spans, [
    { start: text.indexOf('AUC'), end: text.indexOf('AUC') + 3, id: 'auc' },
    { start: text.indexOf('SHAP'), end: text.indexOf('SHAP') + 4, id: 'shap' },
  ]);
  assert.deepEqual(termSpans(''), []);
  assert.deepEqual(termSpans(null), []);
  const many = termSpans('AUC AUC 교차검증 LISA Moran\'s I 포착률');
  for (let i = 1; i < many.length; i += 1) assert.ok(many[i].start >= many[i - 1].end, JSON.stringify(many));
  assert.deepEqual(many.map((s) => s.id), ['auc', 'auc', 'cv', 'moran', 'moran', 'capture']);
});

test('glossaryHtml: title, definition box, four formal parts with "–" line lists, formulas at the end of the calc part, escaped lines and "자세히 보기" links (data-goto, box links data-goto-slide); unknown id throws', () => {
  const lis = (items) => `<ul class="term-lines">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  for (const id of IDS) {
    const e = GLOSSARY[id];
    const h = glossaryHtml(id);
    assert.ok(h.includes(`<h2 id="term-dialog-title" class="term-title">${esc(e.title)}</h2>`), id);
    assert.ok(h.includes('data-term-close'), id);
    // 정의 = 둥근 상자(머리 p, h3 없음)가 내용 맨 앞
    assert.ok(h.includes(`<div class="term-body"><div class="term-def" data-term-part="what"><p class="term-def-head">정의</p>${lis(e.what)}</div>`), id);
    assert.ok(!h.includes('<h3>정의</h3>'), id);
    // 나머지 네 칸 = 격식 머리 h3 + 줄 목록, 산출 방식 칸만 끝에 수식마다 수식 상자(ml 그대로) + 범례 줄(기호 <math> = 글, " · "로 이음)
    // → [그림] → 자세히 보기
    // 기호 없는 항목([null, 글])은 글만
    const legend = (m) => m.legend.map(([sym, text]) => (sym === null ? esc(text) : `${sym} = ${esc(text)}`)).join(' · ');
    const parts = TERM_PARTS.filter(([k]) => k !== 'what').map(([k, head]) => {
      const math = k === 'calc' ? e.math.map((m) => `<div class="term-math">${m.ml}</div><p class="term-math-legend">${legend(m)}</p>`).join('') : '';
      return `<section class="term-part" data-term-part="${k}"><h3>${esc(head)}</h3>${lis(e[k])}${math}</section>`;
    }).join('');
    assert.ok(h.includes(`${lis(e.what)}</div>${parts}${e.fig ? figureHtml(e.fig) : ''}<section class="term-part term-see" data-term-part="see">`), id);
    assert.equal(h.split('<h3>').length - 1, 5, id); // 네 칸 + 자세히 보기
    assert.equal(h.split('<div class="term-math">').length - 1, e.math.length, id);
    assert.equal(h.split('<math display="block">').length - 1, e.math.length, id);
    assert.equal(h.split('<math>').length - 1, e.math.reduce((n, m) => n + m.legend.filter(([sym]) => sym !== null).length, 0), id);
    for (const [f] of TERM_PARTS) for (const t of e[f]) assert.ok(h.includes(`<li>${esc(t)}</li>`), `${id}: ${t}`);
    // 링크 목록(글머리 없음, 링크 하나가 한 줄: 좁은 화면에서 링크 가운데가 끊기지 않게)
    assert.ok(h.includes(`data-term-part="see"><h3>${TERM_TEXT.see}</h3><ul><li><a `), id);
    assert.ok(h.endsWith('</a></li></ul></section></div>'), id);
    for (const s of e.see) {
      const no = /^([①-⑧]-\d+)/.exec(s.label)?.[1];
      const slide = no ? ` data-goto-slide="${esc(no)}"` : '';
      assert.ok(h.includes(`<a href="${esc(s.href)}" data-goto="${s.href.slice(1)}"${slide}>${esc(s.label)}</a>`), `${id}: ${s.label}`);
    }
  }
  assert.ok(glossaryHtml('moran').includes('Moran&#39;s I')); // 글자는 이스케이프
  // 링크 주소는 넘긴 함수로(main.js가 지금 고른 구·강우 시나리오를 이어 가는 해시를 준다)
  assert.ok(glossaryHtml('auc', (s) => `#${s}/gu=11380`).includes('<a href="#s5/gu=11380" data-goto="s5" data-goto-slide="⑤-2">'));
  assert.throws(() => glossaryHtml('nope'), RangeError);
  assert.throws(() => glossaryHtml('toString'), RangeError);
});

// 그림(풀이 창 개편 Task 2, figures.js): 교차검증 → 묶음 그림, 포착률 → 포착 곡선, 공간 자기상관 → 4분면. 그 밖 항목은 그림 없음.
// 창에서 그림은 도입 근거 칸 바로 뒤, 자세히 보기 바로 앞에 한 번
test('figures: cv, capture and moran show their figure once, right after the why part and right before the see part; the others show none', () => {
  const FIG = { cv: 'fig-cv', capture: 'fig-capture', moran: 'fig-lisa' };
  assert.deepEqual(Object.fromEntries(IDS.map((id) => [id, GLOSSARY[id].fig])), Object.fromEntries(IDS.map((id) => [id, FIG[id] ?? null])));
  for (const id of IDS) {
    const h = glossaryHtml(id);
    const fig = GLOSSARY[id].fig;
    if (!fig) {
      assert.ok(!h.includes('term-fig') && !h.includes('<figure') && !h.includes('<svg'), id);
      continue;
    }
    const f = figureHtml(fig);
    assert.equal(h.split(f).length - 1, 1, id);
    assert.equal(h.split('<figure').length - 1, 1, id);
    assert.ok(h.includes(`</ul></section>${f}<section class="term-part term-see" data-term-part="see">`), id);
    const why = h.indexOf('data-term-part="why"');
    assert.ok(why > 0 && why < h.indexOf(f) && h.indexOf(f) < h.indexOf('data-term-part="see"'), id);
    assert.ok(h.slice(why, h.indexOf(f)).split('<section').length === 1, `${id}: nothing between why and the figure`);
  }
});

// ---- attachTerms(노드 나무) ----

const termButtons = (n) => (n.nodeType !== 1 ? [] : n.tagName === 'BUTTON' && n.hasAttribute('data-term')
  ? [[n.getAttribute('data-term'), n.textContent]] : n.childNodes.flatMap(termButtons));

function sample() {
  return treeEl('section', { id: 's5' },
    treeEl('article', { class: 'slide' },
      treeEl('h2', {}, '맞힐 확률(AUC) 제목'),
      treeEl('p', {}, '맞힐 확률(AUC)과 다시 AUC, PR-AUC와 AUCC'),
      treeEl('p', {}, treeEl('a', { href: '#s5' }, 'AUC 링크'), ' 그리고 점수 기여도(SHAP)'),
      treeEl('details', {}, treeEl('summary', {}, 'LightGBM 요약'), treeEl('p', {}, 'LightGBM 접힘')),
      treeEl('p', {}, 'AI 모형(LightGBM) 펼침'),
      treeEl('svg', {}, treeEl('text', {}, 'AUC')),
      treeEl('button', { type: 'button' }, 'AUC 단추')),
    treeEl('article', { class: 'slide' }, treeEl('p', {}, '두 번째 상자 AUC와 순열 중요도')),
    treeEl('details', {}, treeEl('p', {}, '순열 중요도만 접힘')));
}

test('attachTerms: wraps the first occurrence per box (article/section), skips links, headings, summaries, svg and buttons, prefers unfolded text', () => {
  const doc = treeDoc();
  const root = sample();
  attachTerms(root, doc);
  assert.equal(root.getAttribute('data-terms'), '1');
  assert.deepEqual(termButtons(root), [['auc', 'AUC'], ['shap', 'SHAP'], ['lgbm', 'LightGBM'], ['auc', 'AUC'], ['perm', '순열 중요도'], ['perm', '순열 중요도']]);
  const [box1, box2, folded] = root.childNodes;
  const [h2, p1, p2, details, p3, svg, plain] = box1.childNodes;
  assert.equal(treeHtml(h2), '<h2>맞힐 확률(AUC) 제목</h2>');
  assert.equal(treeHtml(p1), '<p>맞힐 확률(<button type="button" class="term" data-term="auc" aria-haspopup="dialog">AUC</button>)과 다시 AUC, PR-AUC와 AUCC</p>');
  assert.equal(treeHtml(p2.childNodes[0]), '<a href="#s5">AUC 링크</a>'); // 링크 안 그대로
  assert.equal(p2.textContent, 'AUC 링크 그리고 점수 기여도(SHAP)');
  assert.equal(treeHtml(details), '<details><summary>LightGBM 요약</summary><p>LightGBM 접힘</p></details>'); // 펼친 줄이 먼저
  assert.equal(p3.childNodes.length, 3);
  assert.equal(treeHtml(svg), '<svg><text>AUC</text></svg>');
  assert.equal(treeHtml(plain), '<button type="button">AUC 단추</button>');
  assert.equal(box2.childNodes[0].textContent, '두 번째 상자 AUC와 순열 중요도');
  assert.equal(termButtons(box2).length, 2);
  // 상자(article) 밖 접힌 내용은 절(root) 상자의 첫 등장
  assert.deepEqual(termButtons(folded), [['perm', '순열 중요도']]);
});

test('attachTerms: calling twice gives the same tree; it registers one document click handler that opens the clicked term', () => {
  const doc = treeDoc();
  const root = sample();
  attachTerms(root, doc);
  const once = treeHtml(root);
  attachTerms(root, doc);
  assert.equal(treeHtml(root), once);
  assert.equal(root.getAttribute('data-terms'), '1');
  attachTerms(treeEl('section', {}, treeEl('p', {}, 'AUC')), doc);
  assert.equal(doc.listeners.click.length, 1);
  // 문서 누르기 위임: data-term 단추를 누르면 그 항목을 연다(누른 단추 = 닫은 뒤 초점이 돌아갈 곳)
  const dialog = fakeDialog();
  doc.getElementById = (id) => (id === 'term-dialog' ? dialog : null);
  const focused = [];
  const btn = { getAttribute: (k) => (k === 'data-term' ? 'shap' : null), focus: () => focused.push('btn') };
  doc.listeners.click[0]({ target: { closest: (sel) => (sel === 'button[data-term]' ? btn : null) }, preventDefault() {} });
  assert.equal(dialog.innerHTML, glossaryHtml('shap'));
  assert.deepEqual(dialog.calls, ['showModal']);
  dialog.close();
  assert.deepEqual(focused, ['btn']);
  // 단추가 아닌 곳·모르는 항목은 아무것도 하지 않는다
  doc.listeners.click[0]({ target: { closest: () => null }, preventDefault() {} });
  doc.listeners.click[0]({ target: { closest: () => ({ getAttribute: () => 'nope' }) }, preventDefault() {} });
  assert.deepEqual(dialog.calls, ['showModal', 'close']);
  // 루트가 없으면 아무것도 하지 않는다
  assert.doesNotThrow(() => attachTerms(null, doc));
});

// ---- openTerm(가짜 dialog) ----

function fakeDialog() {
  return {
    open: false,
    innerHTML: '',
    listeners: {},
    calls: [],
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    showModal() { this.calls.push('showModal'); this.open = true; },
    // 브라우저처럼 닫으면 close 이벤트(Esc = cancel 다음 close, 닫기 단추·바깥 누르기 = close())
    close() { this.calls.push('close'); this.open = false; for (const fn of this.listeners.close ?? []) fn({ type: 'close' }); },
  };
}

test('openTerm: fills title, five parts and links, opens modally; Esc or the close button returns focus to the trigger', () => {
  const dialog = fakeDialog();
  const doc = { getElementById: (id) => (id === 'term-dialog' ? dialog : null) };
  const focused = [];
  const trigger = { focus: (...a) => focused.push(a) };
  assert.equal(openTerm('auc', { trigger, doc }), true);
  assert.equal(dialog.innerHTML, glossaryHtml('auc'));
  assert.deepEqual(dialog.calls, ['showModal']);
  // Esc: 브라우저가 cancel → close. 카드·로드뷰 미니 창 등 다른 것은 건드리지 않고 누른 단추로 초점(Esc 차례: 이 창 → 카드와 로드뷰 창, view_panel.test)
  dialog.close();
  assert.equal(focused.length, 1);
  // 닫기 단추(위임)
  openTerm('cv', { trigger, doc });
  assert.equal(dialog.innerHTML, glossaryHtml('cv'));
  dialog.listeners.click[0]({ target: { closest: (sel) => (sel === '[data-term-close]' ? {} : null) } });
  assert.equal(dialog.open, false);
  assert.equal(focused.length, 2);
  // 바깥(배경) 누르기 = dialog 자체가 대상
  openTerm('maup', { trigger, doc });
  dialog.listeners.click[0]({ target: dialog });
  assert.equal(dialog.open, false);
  assert.equal(focused.length, 3);
  // 처리는 dialog마다 한 번만 단다
  assert.equal(dialog.listeners.click.length, 1);
  assert.equal(dialog.listeners.close.length, 1);
  // 창 안 다른 곳을 누르면 닫지 않는다
  openTerm('auc', { trigger, doc });
  dialog.listeners.click[0]({ target: { closest: () => null } });
  assert.equal(dialog.open, true);
  // 창 상자 안에서 dialog 자체가 대상인 누르기(스크롤 막대)는 닫지 않고, 상자 밖(배경)이면 닫는다
  dialog.getBoundingClientRect = () => ({ left: 100, right: 660, top: 50, bottom: 700 });
  dialog.listeners.click[0]({ target: dialog, clientX: 655, clientY: 300 });
  assert.equal(dialog.open, true);
  dialog.listeners.click[0]({ target: dialog, clientX: 40, clientY: 300 });
  assert.equal(dialog.open, false);
});

// 최종 검토 I1: 창(dialog 자신이 스크롤 상자)은 닫혀도 앞 scrollTop을 기억한다(Chrome). 다시 열거나 열린 창의 내용만 바꿀 때도 맨 위(정의 상자)부터
test('openTerm: the dialog starts at the top (scrollTop 0) when reopened and when the content is swapped in an open dialog', () => {
  const dialog = fakeDialog();
  const doc = { getElementById: (id) => (id === 'term-dialog' ? dialog : null) };
  const trigger = { focus() {} };
  // 닫힌 창이 앞 스크롤 위치를 기억한 채 열림
  dialog.scrollTop = 300;
  openTerm('topic-index', { trigger, doc });
  assert.equal(dialog.scrollTop, 0);
  // 열린 창에서 내려 둔 뒤 다른 주제·용어로 내용만 바꿈(showModal 다시 부르지 않음)
  dialog.scrollTop = 300;
  openTerm('topic-data', { trigger, doc });
  assert.equal(dialog.scrollTop, 0);
  dialog.scrollTop = 300;
  openTerm('auc', { trigger, doc });
  assert.equal(dialog.scrollTop, 0);
  assert.deepEqual(dialog.calls, ['showModal']);
  // 닫은 뒤 다시 열기
  dialog.close();
  dialog.scrollTop = 685;
  openTerm('topic-data', { trigger, doc });
  assert.deepEqual(dialog.calls, ['showModal', 'close', 'showModal']);
  assert.equal(dialog.scrollTop, 0);
});

test('openTerm: a "자세히 보기" link closes the dialog without pulling focus back; links use the hash function from setTermLinks', () => {
  const dialog = fakeDialog();
  const doc = { getElementById: (id) => (id === 'term-dialog' ? dialog : null) };
  const focused = [];
  const trigger = { focus: () => focused.push('trigger') };
  setTermLinks((s) => `#${s}/gu=11380/rain=none/budget=5/view=risk_gu`);
  try {
    openTerm('zone-share', { trigger, doc });
    assert.ok(dialog.innerHTML.includes('href="#s7/gu=11380/rain=none/budget=5/view=risk_gu"'), dialog.innerHTML);
    const link = { getAttribute: () => '#s7/gu=11380/rain=none/budget=5/view=risk_gu', dataset: { goto: 's7', gotoSlide: '③-7' } };
    let prevented = false;
    dialog.listeners.click[0]({ button: 0, target: { closest: (sel) => (sel === 'a[href^="#"]' ? link : null) }, preventDefault() { prevented = true; } });
    assert.equal(dialog.open, false);
    assert.deepEqual(focused, []); // 이동할 곳으로 가므로 누른 단추로 되돌리지 않는다
    assert.equal(prevented, false); // 다른 절 링크는 기본 이동(main.js가 절을 그린 뒤 상자를 보인다)
    // 수정키 누르기(새 탭)는 창을 닫지 않는다
    openTerm('zone-share', { trigger, doc });
    dialog.listeners.click[0]({ button: 0, ctrlKey: true, target: { closest: (sel) => (sel === 'a[href^="#"]' ? link : null) }, preventDefault() {} });
    assert.equal(dialog.open, true);
  } finally {
    setTermLinks(null); // 기본(#절)으로 돌린다
  }
  assert.ok(glossaryHtml('auc').includes('href="#s5"'));
});

test('openTerm: unknown id throws; no dialog on the page (other screens, node) is a no-op', () => {
  const dialog = fakeDialog();
  const doc = { getElementById: () => dialog };
  assert.throws(() => openTerm('nope', { doc }), RangeError);
  assert.deepEqual(dialog.calls, []);
  assert.equal(openTerm('auc', { doc: { getElementById: () => null } }), false);
  assert.equal(openTerm('auc', { doc: {} }), false);
  // 주제 id 꼴이라도 모르는 id는 RangeError
  assert.throws(() => openTerm('topic-nope', { doc }), RangeError);
  assert.deepEqual(dialog.calls, []);
});

// ---- 주제 풀이(풀이 창 개편 Task 3) ----

const topicLis = (items) => `<ul class="term-lines">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
const topicLegend = (m) => m.legend.map(([sym, text]) => (sym === null ? esc(text) : `${sym} = ${esc(text)}`)).join(' · ');

test('topic popups: glossaryHtml(topic id) = head, definition box, 수행 내용, 핵심 수식 (formula boxes + legend lines), basis head, figure, see links; term-topic marker', () => {
  assert.deepEqual(TOPIC_IDS, ['topic-data', 'topic-index', 'topic-spatial', 'topic-ai']);
  for (const id of TOPIC_IDS) {
    const t = TOPICS[id];
    const math = t.math.map((m) => `<div class="term-math">${m.ml}</div><p class="term-math-legend">${topicLegend(m)}</p>`).join('');
    const links = t.see.map((s) => `<li><a href="${esc(s.href)}" data-goto="${s.href.slice(1)}" data-goto-slide="${esc(/^([①-⑧]-\d+)/.exec(s.label)[1])}">${esc(s.label)}</a></li>`).join('');
    const want = `<div class="term-head"><h2 id="term-dialog-title" class="term-title">${esc(t.title)}</h2>`
      + `<button type="button" class="term-close" data-term-close>${TERM_TEXT.close}</button></div>`
      + `<div class="term-body term-topic"><div class="term-def" data-term-part="what"><p class="term-def-head">정의</p>${topicLis(t.what)}</div>`
      + `<section class="term-part" data-term-part="done"><h3>${TOPIC_HEADS.done}</h3>${topicLis(t.done)}</section>`
      + `<section class="term-part" data-term-part="math"><h3>${TOPIC_HEADS.math}</h3>${math}</section>`
      + `<section class="term-part" data-term-part="basis"><h3>${esc(t.basisHead)}</h3>${topicLis(t.basis)}</section>`
      + figureHtml(t.fig)
      + `<section class="term-part term-see" data-term-part="see"><h3>${TERM_TEXT.see}</h3><ul>${links}</ul></section></div>`;
    assert.equal(glossaryHtml(id), want, id);
    // 범례 줄 밖(조판한 <math> 밖)에 날 글자 "_"·"^" 없음
    for (const [, p] of glossaryHtml(id).matchAll(/<p class="term-math-legend">(.*?)<\/p>/g)) assert.ok(!/[_^]/.test(p.replace(/<math>.*?<\/math>/g, '')), `${id}: ${p}`);
  }
  // AI 학습: 정의 상자 → 수행 내용 → 핵심 수식(수식 상자 2개) → 선정 근거 → 그림 → 자세히 보기 순서
  const ai = glossaryHtml('topic-ai');
  const order = ['data-term-part="what"', 'data-term-part="done"', 'data-term-part="math"', 'data-term-part="basis"', 'class="term-fig"', 'data-term-part="see"']
    .map((s) => ai.indexOf(s));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), JSON.stringify(order));
  assert.equal(ai.split('<div class="term-math">').length - 1, 2);
  assert.ok(ai.includes('<h3>선정 근거</h3>') && !ai.includes('<h3>사용 근거</h3>'));
  assert.ok(glossaryHtml('topic-data').includes('<h3>사용 근거</h3>'));
  // 용어 칸 이름(서비스 내 활용 범위 등)은 주제 창에 없다. 용어 창에는 주제 표지가 없다
  for (const id of TOPIC_IDS) for (const [k, head] of TERM_PARTS) if (k !== 'what') assert.ok(!glossaryHtml(id).includes(`<h3>${head}</h3>`), `${id}: ${head}`);
  for (const id of IDS) assert.ok(!glossaryHtml(id).includes('term-topic'), id);
  // 링크 주소 함수, 모르는 id
  assert.ok(glossaryHtml('topic-ai', (s) => `#${s}/gu=11380`).includes('<a href="#s5/gu=11380" data-goto="s5" data-goto-slide="⑤-1">'));
  assert.throws(() => glossaryHtml('topic-nope'), RangeError);
  // 용어 목록은 용어 10개 그대로(자동 감싸기는 용어만)
  assert.deepEqual(TERM_IDS, IDS);
  for (const id of TOPIC_IDS) assert.ok(!Object.hasOwn(GLOSSARY, id), id);
});

test('topic buttons: the document click delegation opens the topic in the same dialog and returns focus to the pressed button; a second open only swaps the content', () => {
  const doc = treeDoc();
  attachTerms(treeEl('section', {}, treeEl('p', {}, 'AUC')), doc);
  const dialog = fakeDialog();
  doc.getElementById = (id) => (id === 'term-dialog' ? dialog : null);
  const focused = [];
  const button = (id) => ({ getAttribute: (k) => (k === 'data-term' ? id : null), focus: () => focused.push(id) });
  const press = (b) => doc.listeners.click[0]({ target: { closest: (sel) => (sel === 'button[data-term]' ? b : null) }, preventDefault() {} });
  const spatial = button('topic-spatial');
  press(spatial);
  assert.equal(dialog.innerHTML, glossaryHtml('topic-spatial'));
  assert.deepEqual(dialog.calls, ['showModal']);
  // 열린 창에서 다른 주제를 열면 내용만 바뀐다(창 하나)
  const ai = button('topic-ai');
  press(ai);
  assert.equal(dialog.innerHTML, glossaryHtml('topic-ai'));
  assert.deepEqual(dialog.calls, ['showModal']);
  dialog.close();
  assert.deepEqual(focused, ['topic-ai']); // 닫히면 마지막으로 누른 단추로
  // 모르는 주제 id 단추는 아무것도 하지 않는다
  press(button('topic-nope'));
  assert.deepEqual(dialog.calls, ['showModal', 'close']);
});

test('attachTerms leaves the topic button text alone (buttons are skipped) and still wraps the terms around it', () => {
  const doc = treeDoc();
  const btn = treeEl('button', { type: 'button', class: 'topic-btn', 'data-term': 'topic-ai', 'aria-haspopup': 'dialog' }, '교차검증 풀이');
  const root = treeEl('section', { id: 's5' }, treeEl('h1', {}, '⑤ 예측·검증'), treeEl('div', { class: 'sec-topics' }, btn), treeEl('p', {}, '교차검증 설명'));
  attachTerms(root, doc);
  assert.equal(treeHtml(btn), '<button type="button" class="topic-btn" data-term="topic-ai" aria-haspopup="dialog">교차검증 풀이</button>');
  assert.deepEqual(termButtons(root), [['topic-ai', '교차검증 풀이'], ['cv', '교차검증']]);
  attachTerms(root, doc);
  assert.deepEqual(termButtons(root), [['topic-ai', '교차검증 풀이'], ['cv', '교차검증']]);
});

test('index.html: topic buttons right after the ③ ④ ⑤ section titles (titles unchanged), one sec-topics row each', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const btn = (id, label) => `<button type="button" class="topic-btn" data-term="${id}" aria-haspopup="dialog">${label}</button>`;
  const want = {
    s7: ['③ 지표', [['topic-index', '지표 풀이'], ['topic-data', '사용 데이터 풀이']]],
    s8: ['④ 공간분석', [['topic-spatial', '공간분석 풀이']]],
    s5: ['⑤ 예측·검증', [['topic-ai', 'AI 학습 풀이']]],
  };
  for (const [sec, [title, buttons]] of Object.entries(want)) {
    const m = new RegExp(`<h1 id="${sec}-title">${title}</h1>\\s*<div class="sec-topics">((?:\\s*<button [^>]*>[^<]*</button>)+)\\s*</div>`).exec(html);
    assert.ok(m, sec);
    assert.deepEqual([...m[1].matchAll(/<button [^>]*>[^<]*<\/button>/g)].map((x) => x[0]), buttons.map(([id, label]) => btn(id, label)), sec);
  }
  // 단추는 이 세 곳에만(4개), 주석에 단추 표지 없음(smoke가 페이지 HTML에서 센다)
  assert.equal(html.split('class="topic-btn"').length - 1, 4);
  assert.equal(html.split('sec-topics').length - 1, 3);
});

// ---- 붙이는 자리·표지·모양 ----

test('index.html has one term dialog outside the sections; main.js attaches terms at the fixed places only', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  assert.equal(html.split('<dialog id="term-dialog"').length - 1, 1);
  assert.match(html, /<\/main>\s*(?:<!--[\s\S]*?-->\s*)?<dialog id="term-dialog" class="term-dialog" aria-labelledby="term-dialog-title"><\/dialog>\s*<footer/);
  assert.equal(html.split('data-terms').length - 1, 0); // smoke가 세는 표지는 그릴 때만
  const src = readFileSync(new URL('../../web/js/main.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.match(src, /initCourse\(byId\('s11'\)\);\s*attachTerms\(byId\('s11'\)\);/);
  assert.match(src, /initScenario\(byId\('s3'\), ctx, setState, renderFailed\);\s*attachTerms\(byId\('s3-how'\)\);/);
  assert.match(src, /initEvidence\(byId\(state\.section\), ctx\)\.then\(\(\) => \{ attachTerms\(byId\(state\.section\)\);/);
  assert.equal(src.split('attachTerms(').length - 1, 3);
  assert.match(src, /setTermLinks\(/);
  // 풀이 창의 상자 번호 링크도 절을 그린 뒤 그 상자를 보인다
  assert.match(src, /a\.closest\('main, #term-dialog'\) && a\.dataset\.gotoSlide/);
});

test('main.css: term buttons are dotted-underlined #3049C9 text with a keyboard focus ring; the dialog is 560px wide, a full-width bottom sheet at 900px or narrower', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* 용어 풀이'), css.indexOf('/* 용어 풀이 끝 */'));
  assert.ok(block.length > 100);
  assert.match(block, /button\.term \{[^}]*color: #3049C9;[^}]*text-decoration: underline dotted;/);
  assert.match(block, /button\.term:focus-visible \{[^}]*outline: 2px solid/);
  assert.match(block, /\.term-dialog \{[^}]*max-width: 560px;/);
  assert.match(block, /@media \(max-width: 900px\) \{[^@]*\.term-dialog \{[^}]*width: 100%;[^}]*margin: auto 0 0;/);
  assert.match(block, /\.zp-why-calc \{/);
});

test('main.css: the popup frame (definition box, "–" lines, formal part heads, formula box with math fonts and legend) lives in the glossary block', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* 용어 풀이'), css.indexOf('/* 용어 풀이 끝 */'));
  const rule = (sel) => {
    const m = new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')} \\{([^}]*)\\}`).exec(block);
    assert.ok(m, `no rule ${sel}`);
    return m[1];
  };
  const def = rule('.term-def');
  for (const d of ['border-radius: 12px;', 'border: 1px solid rgba(74, 99, 225, 0.25);', 'background: var(--vw-primary-05);']) assert.ok(def.includes(d), d);
  assert.ok(rule('.term-def-head').includes('color: var(--vw-primary);'));
  const ul = rule('.term-lines');
  for (const d of ['list-style: none;', 'padding-left: 0;', 'margin: 0;']) assert.ok(ul.includes(d), d);
  assert.ok(rule('.term-lines > li').includes('padding-left: 1em;'));
  const dash = rule('.term-lines > li::before');
  for (const d of ['content: "–";', 'position: absolute;', 'left: 0;', 'color: var(--muted);']) assert.ok(dash.includes(d), d);
  const h3 = rule('.term-part h3');
  for (const d of ['border-left: 3px solid var(--vw-primary);', 'color: var(--vw-gray);', 'font-size: 13px;', 'font-weight: 700;']) assert.ok(h3.includes(d), d);
  const box = rule('.term-math');
  for (const d of ['overflow-x: auto;', 'border-radius: 8px;', 'background: var(--vw-gray-05);', 'text-align: center;']) assert.ok(box.includes(d), d);
  const MATH_FONT = 'font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", math;';
  const font = rule('.term-math math');
  assert.ok(font.includes(MATH_FONT), font);
  assert.ok(font.includes('font-size: 1.15em;'), font);
  // 넓은 식: 상자 안 가로 스크롤에서 왼쪽 끝이 잘리지 않게(가운데 맞춤은 좁은 식에만)
  const wide = rule('.term-math math[display="block"]');
  for (const d of ['width: max-content;', 'min-width: 100%;']) assert.ok(wide.includes(d), d);
  const legend = rule('.term-math-legend');
  for (const d of ['font-size: 12px;', 'color: var(--muted);']) assert.ok(legend.includes(d), d);
  // 범례 줄 안 기호(속성 없는 <math>) = 같은 글꼴, 글줄 크기
  const sym = rule('.term-math-legend math');
  for (const d of [MATH_FONT, 'font-size: 1em;']) assert.ok(sym.includes(d), d);
  // 윗줄(mathml.bar의 늘임 표시 ¯): Cambria Math에 가로로 늘인 ¯가 없어 글자를 숨기고 바탕 위 선으로 그린다(여러 글자 바탕 전체)
  // 숨김도 같은 :has() 조건 아래(검토 M1: :has()가 없는 엔진은 두 규칙을 함께 무시해 원래의 짧은 윗줄이 남는다)
  const HAS_BAR = '.term-dialog mover[accent="true"]:has(> mo[stretchy="true"]:last-child)';
  assert.ok(rule(`${HAS_BAR} > :first-child`).includes('border-top: 0.06em solid currentColor;'));
  assert.ok(rule(`${HAS_BAR} > mo[stretchy="true"]:last-child`).includes('visibility: hidden;'));
  assert.doesNotMatch(block, /\.term-dialog mover\[accent="true"\] > mo\[stretchy="true"\]:last-child \{/);
  assert.ok(block.includes('tests/web/mathml.test.js'), 'the overline comment names the test that guards the convention');
  // 자세히 보기 머리: 파란 막대 없음(막대 색 = 옅은 회색), 글자는 흐린 색 그대로
  const seeHead = rule('.term-see h3');
  for (const d of ['color: var(--muted);', 'border-left-color: var(--vw-gray-10);']) assert.ok(seeHead.includes(d), d);
  // 옛 규칙은 바꿔 넣었다(덧붙이지 않음): 줄 목록 들여쓰기를 덮던 .term-part ul의 padding-left 없음, .term-part h3 규칙 하나
  assert.doesNotMatch(block, /\.term-part ul \{[^}]*padding-left/);
  assert.equal(block.split('.term-part h3 {').length - 1, 1);
  // 자세히 보기 링크 목록은 글머리 없음 그대로
  assert.match(block, /\.term-see ul \{[^}]*padding-left: 0;[^}]*list-style: none;/);
  // 수식 상자 밖으로는 넘치지 않는다(수식 상자 안 가로 스크롤만)
  assert.doesNotMatch(block, /url\(/);
});

test('main.css: topic dialog is wider (760px) but stays the full-width sheet at 900px or narrower; topic buttons are rounded outline pills with a focus ring', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* 용어 풀이'), css.indexOf('/* 용어 풀이 끝 */'));
  const rule = (sel) => {
    const m = new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')} \\{([^}]*)\\}`).exec(block);
    assert.ok(m, `no rule ${sel}`);
    return m[1];
  };
  // 주제 창: 넓은 화면 760px. 900px 이하 시트 규칙(폭 100%·max-width none)은 그대로 이긴다(:has() 쪽이 더 구체적이라 시트 안에서도 none으로 되돌린다)
  assert.ok(rule('.term-dialog:has(.term-topic)').includes('max-width: 760px;'));
  assert.match(block, /\.term-dialog \{[^}]*max-width: 560px;/);
  const narrow = block.slice(block.indexOf('@media (max-width: 900px)'));
  assert.match(narrow, /^@media \(max-width: 900px\) \{[^@]*\.term-dialog \{[^}]*width: 100%;[^}]*max-width: none;[^}]*margin: auto 0 0;/);
  assert.match(narrow, /^@media \(max-width: 900px\) \{[^@]*\.term-dialog:has\(\.term-topic\) \{ max-width: none; \}/);
  // 여는 단추(공용 꼴)
  const pill = rule('.topic-btn');
  for (const d of ['height: 28px;', 'border: 1px solid var(--vw-primary);', 'border-radius: 14px;', 'background: var(--surface);', 'color: var(--vw-primary);',
    'font-size: 13px;', 'font-weight: 600;']) assert.ok(pill.includes(d), d);
  assert.ok(rule('.topic-btn:focus-visible').includes('outline: 2px solid var(--vw-primary);'));
  const row3 = rule('.sec-topics');
  for (const d of ['display: flex;', 'gap: 8px;', 'margin: -4px 0 12px;']) assert.ok(row3.includes(d), d);
  // 그림 좁은 화면 기준 512px(주제 창은 760px로 넓어 그림이 더 크다)
  assert.ok(block.includes('@media (max-width: 512px) { .term-fig { overflow-x: auto; } .term-fig svg { min-width: 480px; } }'));
});

test('smoke list carries the glossary lines: one dialog on the page, data-terms on #s5 and #s11', () => {
  const ps = readFileSync(new URL('./smoke_all.ps1', import.meta.url), 'utf8');
  assert.ok(ps.includes(`'<dialog id="term-dialog"', 1)`), 'dialog line');
  assert.ok(ps.includes(`'#s5', '<section id="s5"[^>]*data-terms="1"', 1)`), '#s5 line');
  assert.ok(ps.includes(`'#s11', '<section id="s11"[^>]*data-terms="1"', 1)`), '#s11 line');
});

// 주제 풀이 단추 smoke 줄(감사 I1): #s11은 시작할 때 그려지므로 빈 해시 화면에 고정 4(index.html) + 머리 카드 4 + 묶음 머리 3 = 11. 파일은 ASCII만.
// 12-13: 그 뒤에 다가오는 비 띠 줄 5개를 붙였다(앞 줄 번호를 바꾸지 않게). 주제 풀이 단추 줄은 37번째, 목록 끝은 다가오는 비 줄
test('smoke list: the topic button line is line 37 (the upcoming-rain lines follow), and its count = index.html buttons + the course tab buttons', () => {
  const ps = readFileSync(new URL('./smoke_all.ps1', import.meta.url), 'utf8');
  assert.match(ps, /@\('topic buttons on the page', '', 'class="topic-btn"', 11\),\r?\n/);
  assert.ok(/^[\x00-\x7F]*$/.test(ps), 'smoke_all.ps1 stays ASCII');
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const n = (s) => s.split('class="topic-btn"').length - 1;
  assert.equal(n(html) + n(courseHtml()), 11);
  const names = [...ps.matchAll(/^\s*@\('([^']*)'/gm)].map((m) => m[1]);
  assert.equal(names.length, 42); // 줄 수(36 + 주제 풀이 단추 + 다가오는 비 5)
  assert.equal(names[36], 'topic buttons on the page');
  assert.ok(names.slice(37).every((x) => /upcoming-rain band|default rain/.test(x)), names.slice(37).join(' | '));
  assert.match(ps, /'assumed forecast 60 mm, zone card docked: upcoming-rain band still shown', [^\r\n]*\)\r?\n\s*\)\r?\n/); // 목록 끝 줄
});
