// 점검 순위 산정 흐름도(flow.js, 설명 Task 4) 시험.
// 단계 6개(제목 + 줄), 모든 줄의 문체(isFormalLine)·금지어(labels.js 내부 용어, "SHAP"·"때문"·"FABDEM"·"로그 변환", "침수 확률 아님" 밖의 "확률"),
// 필수 구절, 1단계의 모형 입력 7개 이름(③-6 S7_VARS와 같은 이름)과 쉬운 정의, flowHtml 표지(data-flow-step="{s3|s7}-{n}")·이스케이프,
// 담당자 탭 접힌 상자(index.html #s3-how: 사용 시점 상자 바로 뒤, 기본 접힘, 흐름도는 화면 모듈이 채움)를 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLOW_STEPS, flowHtml } from '../../web/js/flow.js';
import { isFormalLine, S7_VARS } from '../../web/js/view_evidence.js';
import { INTERNAL_RE } from '../../web/js/labels.js';
import { esc } from '../../web/js/tablehtml.js';

const lines = () => FLOW_STEPS.flatMap((s) => [s.title, ...s.lines]);
const count = (s, needle) => s.split(needle).length - 1;
// 담당자 탭 금지어(copy.test OFFICIAL_FORBIDDEN과 같은 목록). 흐름도는 담당자 탭 접힌 상자에도 보인다.
// 예외 = 고정 문구 "침수 확률 아님"과 계획이 정한 ×1 구절의 "조건 몫이 모두 구 평균인 경우"(구역 카드 색 근거와 같은 말)
const OFFICIAL_FORBIDDEN = ['점수', '구 평균', '서울 평균', '배수', '위험도', '상대 위험', '확률', '모형값', '조건 유사도', '영향도'];
const OFFICIAL_EXCEPTIONS = ['침수 확률 아님', '×1 = 조건 몫이 모두 구 평균인 경우'];
const officialHits = (t) => {
  const s = OFFICIAL_EXCEPTIONS.reduce((x, e) => x.replaceAll(e, ''), t);
  return [...OFFICIAL_FORBIDDEN.filter((w) => s.includes(w)), ...(t.match(/평균의 [\d.]+배/g) ?? [])];
};
// 담당자 탭 화면 용어 금지(copy.test TERMS 중 담당자 탭에서 허용하는 '시나리오'를 뺀 것)
const OFFICIAL_TERMS = ['P4', '상대 위험', '실황', '점검량', '기록 창', 'FLQ', '입지 민감도', '모형값', '칸', '필지 수', '가림', '최대 60분',
  '동 카드', '우선 구역', '평균 대비'];
// 계획 Task 4 Step 1의 필수 구절
const REQUIRED = ['사람이 정한 가중치 합 아님', '침수 확률 아님', '예측값 평균', '5·10·20%', '60mm', '65세 이상·기초수급 비율은 순위에 넣지 않음',
  '×1 = 조건 몫이 모두 구 평균인 경우'];

test('FLOW_STEPS: six frozen steps, each a title and at least one line', () => {
  assert.equal(FLOW_STEPS.length, 6);
  assert.ok(Object.isFrozen(FLOW_STEPS));
  for (const s of FLOW_STEPS) {
    assert.deepEqual(Object.keys(s).sort(), ['lines', 'title']);
    assert.ok(Object.isFrozen(s) && Object.isFrozen(s.lines), s.title);
    assert.ok(typeof s.title === 'string' && s.title.length > 0);
    assert.ok(s.lines.length >= 1 && s.lines.every((t) => typeof t === 'string' && t.length > 0), s.title);
  }
  // 단계 순서 = 계산 순서: 필지 조건 → 모형 → 필지 예측값 → 100m 구역 값 → 구 안 순위 → 점검 단계
  assert.deepEqual(FLOW_STEPS.map((s) => s.title), ['입력: 필지마다 조건 7개(강우 1개 + 고정 조건 6개)', '결합: AI 모형 학습', '필지 예측값',
    '100m 구역 값', '구 안 순위', '점검 단계']);
});

test('every title and line is formal noun style with no internal codes or banned words', () => {
  const all = lines();
  assert.ok(all.length >= 6 + 7);
  for (const t of all) {
    assert.ok(isFormalLine(t), t);
    assert.doesNotMatch(t, INTERNAL_RE, t);
    assert.doesNotMatch(t, /SHAP|때문|FABDEM|로그 변환|로그 오즈/, t);
    assert.ok(!t.replaceAll('침수 확률 아님', '').includes('확률'), t); // "침수 확률"은 "침수 확률 아님" 꼴만
    assert.deepEqual(officialHits(t), [], t);
    assert.deepEqual(OFFICIAL_TERMS.filter((w) => t.includes(w)), [], t);
  }
  // 검사 자체: 예외 밖의 "구 평균"·"서울 평균"은 걸린다
  assert.deepEqual(officialHits('구 평균 조건 · 서울 평균'), ['구 평균', '서울 평균']);
  assert.deepEqual(officialHits('×1 = 조건 몫이 모두 구 평균인 경우'), []);
});

test('required phrases: not a human-weighted sum, not a probability, mean of predictions, 5·10·20%, 60mm, labels kept out, ×1 line', () => {
  const all = lines().join('\n');
  for (const p of REQUIRED) assert.ok(all.includes(p), p);
  // 단계별 자리: 2단계 = 사람이 정한 가중치 합 아님, 3단계 = 침수 확률 아님, 4단계 = 예측값 평균, 6단계 = 5·10·20%와 동 표지 비율
  const step = (n) => [FLOW_STEPS[n - 1].title, ...FLOW_STEPS[n - 1].lines].join('\n');
  assert.ok(step(2).includes('사람이 정한 가중치 합 아님'));
  assert.ok(step(3).includes('침수 확률 아님'));
  assert.ok(step(4).includes('예측값 평균') && step(4).includes('60mm') && step(4).includes('반지하 주택 5곳 이상'));
  assert.ok(step(5).includes('구 전체 60mm 같은 비') && step(5).includes('고정 조건 6개'));
  assert.ok(step(5).includes('×1 = 조건 몫이 모두 구 평균인 경우'));
  // 검토 Important 1: 곱 = exp(Σwhy/100 + 강우 몫). 강우 시나리오에서는 6개 몫만 곱해서는 구역 값 비가 아니므로 곱 설명에 강우 몫을 넣는다
  const product = FLOW_STEPS[4].lines.find((t) => t.includes('곱하면'));
  assert.equal(product, '×1 = 조건 몫이 모두 구 평균인 경우 · 조건 6개 몫과 강우 몫(강우 시나리오 적용 시)을 모두 곱하면 그 경우 대비 구역 값');
  assert.equal(FLOW_STEPS.flatMap((s) => s.lines).filter((t) => t.includes('곱하면')).length, 1);
  assert.ok(step(6).includes('5·10·20%') && step(6).includes('최우선·우선·차순위'));
  assert.ok(step(6).includes('65세 이상·기초수급 비율은 순위에 넣지 않음'));
  // 2단계: 학습 기록 연도, 강우 부분 + 고정 조건 부분, 강우 단조 제약, 연관이지 원인 아님
  for (const p of ['2020–2024년 서울시 침수흔적도 기록과','강우 부분 + 고정 조건 6개 부분', '강우가 늘면 예측값이 줄지 않게', '기록과의 연관, 원인 아님']) {
    assert.ok(step(2).includes(p), p);
  }
});

test('step 1 names the 7 model inputs (the ③-6 names) with one plain definition each, no jargon', () => {
  const [first] = FLOW_STEPS;
  const names = S7_VARS.map(([v]) => v);
  assert.equal(first.lines.length, 7);
  const parsed = first.lines.map((l) => {
    const at = l.indexOf(': ');
    return [l.slice(0, at), l.slice(at + 2)];
  });
  assert.deepEqual(parsed.map(([n]) => n), names);
  const def = Object.fromEntries(parsed);
  assert.ok(def['1시간 최대 강우'].startsWith('그해 기록 기간 최대 1시간 강우'), def['1시간 최대 강우']);
  assert.equal(def['상대 고도'], '건물·나무를 지운 지형 자료로 잰 주변 500m 대비 높낮이');
  assert.ok(def['세대 수'].includes('큰 값 차이를 줄여 반영'), def['세대 수']);
  assert.equal(def['2010·2011년 침수흔적 거리'], '가장 가까운 2010·2011년 침수흔적까지 거리');
  // 정의 한 구절(가운뎃점 구절로 늘이지 않음, 상대 고도의 "건물·나무"는 낱말 묶음), 전문 용어 없음
  for (const [n, d] of parsed) {
    assert.ok(d.length > 0 && d.split('·').length <= (n === '상대 고도' || n.startsWith('2010·2011년') ? 2 : 1), `${n}: ${d}`);
    assert.doesNotMatch(d, /FABDEM|Horn|로그|보간|IDW|DSM|백분위|역가중/, n);
  }
});

test('flowHtml: one ordered list, six data-flow-step markers per prefix in order, text escaped', () => {
  for (const prefix of ['s3', 's7']) {
    const h = flowHtml(prefix);
    assert.ok(h.startsWith('<ol class="flow">') && h.endsWith('</ol>'), prefix);
    assert.equal(count(h, '<ol'), 1);
    assert.deepEqual([...h.matchAll(/data-flow-step="([^"]+)"/g)].map((m) => m[1]), [1, 2, 3, 4, 5, 6].map((n) => `${prefix}-${n}`));
    assert.equal(count(h, `data-flow-step="${prefix === 's3' ? 's7' : 's3'}-`), 0);
    // 단계마다 제목(h3) + 줄 목록. 글자는 이스케이프한 꼴로 모두 들어 있다
    assert.equal(count(h, '<h3 class="flow-title">'), 6);
    for (const t of lines()) assert.ok(h.includes(`>${esc(t)}<`), t);
  }
  assert.equal(flowHtml('s3').replaceAll('s3-', 's7-'), flowHtml('s7')); // 두 자리는 표지만 다르다
  // 다른 표지는 받지 않는다(같은 쪽에 같은 표지가 두 번 생기지 않게)
  assert.throws(() => flowHtml('s5'), RangeError);
  assert.throws(() => flowHtml(), RangeError);
});

// 사용자 지시(12-13): 2단계 "조건 7개의 연관을 학습해 결합" 바로 아래에 7개 조건의 연관 방향(학습 결과)을 적는다.
// 근거 = reports/course/e3/shap_curves.json(⑤-7 그림 원자료, 서비스 모형 G1 전체 재적합의 특성 값 구간별 평균 점수 기여도)
const DIRECTION = '조건별 연관 방향(학습 결과, 예측을 올리는 쪽): 강우 많을수록 · 주변보다 낮은 땅 · 완만한 경사 · '
  + '1980년대 중반–1990년대 중반 사용승인 · 낮은 층수(5층 이상은 크게 낮춤) · 세대 수 많을수록 · 2010·2011년 침수흔적 안·바로 옆';
const DIRECTION_NOTE = '고정 조건 6개의 방향 = 다른 고정 조건과 영향이 섞인 평균 몫(⑤-7 AI 모형 해석 그림)';

test('step 2: the direction of each of the 7 learned associations sits right below the "조건 7개의 연관" line', () => {
  const ls = FLOW_STEPS[1].lines;
  const at = ls.findIndex((t) => t.includes('조건 7개의 연관을 학습해 결합'));
  assert.ok(at >= 0);
  assert.equal(ls[at + 1], DIRECTION);
  assert.equal(ls[at + 2], DIRECTION_NOTE);
});

test('step 2 directions match the learned curves (reports/course/e3/shap_curves.json)', () => {
  const { curves } = JSON.parse(readFileSync(new URL('../../reports/course/e3/shap_curves.json', import.meta.url), 'utf8'));
  const c = (k) => ({ x: curves[k].x_mid, m: curves[k].mean });
  const first = (k) => c(k).m[0];
  const last = (k) => c(k).m.at(-1);
  // 강우 많을수록: 곡선이 줄지 않음(단조 제약)
  const rain = c('rain60').m;
  assert.ok(rain.every((v, i) => i === 0 || v >= rain[i - 1] - 1e-9) && last('rain60') > first('rain60'));
  // 주변보다 낮은 땅: 상대 고도 음수 구간 평균 > 양수 구간 평균
  const side = (k, pick) => { const { x, m } = c(k); const v = m.filter((_, i) => pick(x[i])); return v.reduce((s, y) => s + y, 0) / v.length; };
  assert.ok(side('rel_elev', (x) => x < 0) > 0 && side('rel_elev', (x) => x > 0) < 0);
  // 완만한 경사: 가장 완만한 구간이 최댓값, 경사 2도 이상 구간은 모두 0 아래
  const slope = c('slope_c');
  assert.equal(Math.max(...slope.m), first('slope_c'));
  assert.ok(slope.m.every((v, i) => slope.x[i] < 2 || v < 0));
  // 1980년대 중반–1990년대 중반 사용승인: 0보다 큰 구간이 모두 1983–1998년 안, 최댓값도 그 안
  const apr = c('apr_year');
  const pos = apr.x.filter((_, i) => apr.m[i] > 0);
  assert.ok(pos.length > 0 && pos.every((x) => x >= 1983 && x <= 1998), pos.join(','));
  // 낮은 층수(5층 이상은 크게 낮춤): 가장 높은 층 구간이 최솟값이고 그 값이 다른 구간보다 0.5 이상 낮음
  const grnd = c('grnd');
  assert.equal(Math.min(...grnd.m), last('grnd'));
  assert.ok(grnd.x.at(-1) >= 5 && grnd.m.slice(0, -1).every((v) => v - last('grnd') >= 0.5));
  // 세대 수 많을수록: 마지막 구간 > 첫 구간, 마지막 구간이 최댓값
  assert.ok(last('lunits') > first('lunits') && Math.max(...c('lunits').m) === last('lunits'));
  // 2010·2011년 침수흔적 안·바로 옆: 첫 구간(거리 1m 미만)이 최댓값이고 0보다 큼, 거리 20m 이상 구간은 모두 첫 구간의 1/5 미만
  // (500·750m 근처에 작은 양의 구간 0.07·0.14가 있어 "20m 밖은 모두 0 아래"는 틀림 — 첫 구간 1.48과 비교해 작은 값)
  const trace = c('ld1011');
  assert.ok(trace.x[0] < 1 && first('ld1011') > 0 && Math.max(...trace.m) === first('ld1011'));
  assert.ok(trace.m.every((v, i) => trace.x[i] < 20 || v < first('ld1011') / 5));
});

test('index.html: the official tab has a collapsed #s3-how box right after the usage block, filled at run time', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const tag = html.match(/<details id="s3-how"[^>]*>/)?.[0];
  assert.ok(tag, 'details#s3-how');
  assert.doesNotMatch(tag, /\sopen\b/); // 기본 접힘
  assert.match(html, /<details id="s3-how"[^>]*>\s*<summary>점검 순위 산정 방법<\/summary>\s*<div id="s3-how-body"><\/div>\s*<\/details>/);
  const s3 = html.slice(html.indexOf('<section id="s3"'), html.indexOf('<section id="s4"'));
  const at = (m) => s3.indexOf(m);
  assert.ok(at('<div class="usage">') >= 0 && at('<div class="usage">') < at('<details id="s3-how"'), 'after the usage block');
  // 12-13: 예보 권고 상자는 오른쪽 칸을 떠나 지도 격자 위 "다가오는 비" 띠로 옮겼다. 산정 방법 상자는 오른쪽 칸의 마지막 블록이다
  assert.ok(at('id="s3-action"') >= 0 && at('id="s3-action"') < at('<div class="s3-grid">'), 'the forecast action box is in the band above the grid');
  assert.match(s3.slice(at('<details id="s3-how"')), /^<details id="s3-how"[^>]*>[\s\S]*?<\/details>\s*<\/div>\s*<\/div>/, 'last block of the right column');
  // 단계 표지는 화면 모듈이 그릴 때만 생긴다(smoke가 페이지 HTML에서 세므로 원본·주석에 없다)
  assert.equal(count(html, 'data-flow-step'), 0);
});
