// 발표용 분석 절 ③ 지표·④ 공간분석·⑤ 예측·검증·⑥ 강우 시나리오·⑦ 한계·시사점(view_evidence.js) 시험.
// 12-06 발표형 개편: 고정 문장은 명사형 개조식(마침표 없음, '다'·'요'로 끝나지 않음), 절은 상자(제목·본문·해설) 쌓기,
// 결과 파일 문장(표 주석·그림 설명·e3 주석·선택 판정)은 상자 안 "자료 주석" 접힘. 해설의 수치는 결과 파일에서 계산한다.
// 판정 문장 찾기, 집계 범위 꼬리표, Moran's I 문장('섬' 대신 '이웃 없는 동'), 포착률 피벗, 표 수·접힌 표·곡선·링크·이스케이프,
// 첫 방문 한 번 적재와 404 대체도 본다. view_evidence.js는 모듈 최상위에서 DOM을 건드리지 않으므로 node에서 그대로 import한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PLACEHOLDER as VE_PLACEHOLDER, claimText, scopeLabel, moranNote, s7Html, s8Html, s5Html, s9Html, s6Html, initEvidence, EVIDENCE_SECTIONS,
  pivotCapture, rainRatioText, s9AggTable, S5_TABLE_COUNT, LIMITS, IMPLICATIONS, S9_LINKS,
  S7_LIMITS, S7_LQ, S7_KEYS, S8_LIMITS, S8_MAUP, S8_LISA, S8_KEYS, S8_TECH, TIER_CARD, CRS_TEXT, S8_RESID_MEAN, S8_LISA_MEAN,
  S5_LIMITS, S5_KEYS, S5_DESIGN_ITEMS, S5_EVENT_ITEMS, S5_L1, S5_GRID, S5_H2024, S5_HIST, claimMatrix, matrixCell,
  s7ClaimLine, S9_LIMITS, S9_DONG, S9_MEANING, PIVOT_READ, sentences, S5_TERMS, FIG_GUIDE, FIG_BLUE_DIFF,
  isSlideLine, isFormalLine, slide, validityMean, maupMean, classCounts, matrixMean, captureMean, shapMean, repeatMean, ratioMean, invarianceMean,
  S7_VARS, S7_VARS_LEAD, S7_VARS_LIMITS, parcelMean, S9_CELL, formulaHtml, cardCommon,
  rainRateTable, rainRateRead, rainRateMean, rainRateLimits, S9_FORECAST, S7_FLOW_READ,
} from '../../web/js/view_evidence.js';
import { flowHtml } from '../../web/js/flow.js';
import { esc } from '../../web/js/tablehtml.js';
import { ratePctMax, actionLevel, FORECAST_PARTS } from '../../web/js/forecast.js';
import { parsePcp, PARTS } from '../../functions/_lib/kma.js';
import { INTERNAL_RE } from '../../web/js/labels.js';
import { readPublic } from './repo_files.js';
import { parseHash, toHash } from '../../web/js/state.js';
import { SCENARIO_OPTIONS } from '../../web/js/view_scenario.js';
import { CODE_RE, titleLabel, noteLabel, NOTE_LABELS } from '../../web/js/labels.js';
import { REF_GROUPS } from '../../web/js/refs.js';

const readData = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url), 'utf8'));
const tableOf = (doc, id) => readData(`evidence/${doc}.json`).tables.find((t) => t.id === id);
const count = (s, needle) => s.split(needle).length - 1;
// 후속 수정 G4-f: 파일 없음·실패 대체문은 A3 안내와 같은 말투(적재 중 안내 "불러오는 중입니다."는 index.html 첫 글자)
const PLACEHOLDER = '자료를 불러오지 못했습니다.';
const LIMIT_START = '<div class="slides"><article class="slide slide-limit"';
// 화면에 펼쳐 보이는 고정 글자(자료 주석 접힘·표·SVG 밖의 li·h2·p). 발표형 문체 검사 대상
const visibleLines = (h) => {
  const s = h.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<table[\s\S]*?<\/table>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
  return [...s.matchAll(/<(li|h2|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
};
const unfolded = (h) => h.replace(/<details[\s\S]*?<\/details>/g, '');
// 순서 확인용 위치: HTML 표지는 그대로, 글자는 이스케이프한 꼴로 찾는다
const pos = (h, s) => (h.includes(s) ? h.indexOf(s) : h.indexOf(esc(s)));
const stripTags = (xs) => xs.map((t) => t.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
// 화면 v3 Task 5: visibleLines(li·h2·p) 밖에서 펼쳐 보이는 글자 — 접힌 <details>의 요약 줄, 표 제목·열 이름·칸, 지표 카드
// 이름·dt·dd, 곡선 제목·말풍선(<title>), 그림 alt·aria-label
const shownBits = (h) => stripTags([
  ...[...h.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => m[1]),
  ...[...unfolded(h).matchAll(/<(caption|th|td|dt|dd|h3|figcaption|title)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2]),
  ...[...unfolded(h).matchAll(/\b(?:alt|aria-label)="([^"]*)"/g)].map((m) => m[1]),
]);
// 접힌 표까지 포함한 모든 표의 제목·열 이름·칸(자료 주석·판정 문장 원문은 표가 아니라 목록이라 빠진다)
const tableBits = (h) => stripTags([...h.matchAll(/<(caption|th|td)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2]));
// Part 1 잔여 R5: 그림(PNG) 안 글자를 화면 표기로 다시 그려 풀어 줄 약어가 없으므로 "그림 안 약어" 줄도 없다(예외 없이 코드를 찾는다)
const FIG_ABBR = '그림 안 약어';
const codeLines = (h) => [...visibleLines(h), ...shownBits(h), ...tableBits(h)].filter((t) => CODE_RE.test(t));
// 상자 하나(<article …>…</article>)와 그 해설 줄
const boxWith = (h, marker) => h.split('<article ').find((a) => a.includes(marker)) ?? '';
const guideOf = (box, label) => {
  const m = box.match(new RegExp(`<p class="guide-label">${label}</p><ul>([\\s\\S]*?)</ul>`));
  return m ? [...m[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((x) => x[1]) : [];
};
// 최종 검토 B2(12-07): 그림 색 줄은 그림 바로 위 목록(<ul class="fig-key fig-key-color">, 그림 칸 맨 앞). 그림 바로 아래에 있던 그림 안 약어
// 목록(<ul class="fig-key fig-key-abbr">)은 Part 1 잔여 R5에서 그림 글자를 다시 그려 없앴다(abbrKeyOf는 그 목록이 없음을 확인한다)
const liOf = (m) => (m ? [...m[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((x) => x[1]) : []);
const colorKeyOf = (box) => liOf(box.match(/<figure class="ev-fig"><ul class="fig-key fig-key-color">([\s\S]*?)<\/ul><img /));
const abbrKeyOf = (box) => liOf(box.match(/<img [^>]*><ul class="fig-key fig-key-abbr">([\s\S]*?)<\/ul>/));
const figKeyOf = (box) => [...colorKeyOf(box), ...abbrKeyOf(box)];
// 판정 R2: 화면 글에 입력 꼬리표 (a)·(b)와 "포착" 없는 "곡선 면적"이 남지 않는다
const shortFormLeft = (h) => [...visibleLines(h), ...shownBits(h), ...tableBits(h)]
  .filter((t) => /\((a|b)\)/.test(t) || /(?<!포착 |재현율 )곡선 면적/.test(t)); // 정밀도-재현율 곡선 면적(PR-AUC)은 다른 지표

test('isSlideLine: no final period, not ending in 다 or 요', () => {
  for (const t of ['높음', '구별 안 됨 (Z 0.37, p 0.3568)', '문헌·자료 근거 없이 정한 값(목록은 README)', '15곳']) assert.ok(isSlideLine(t), t);
  for (const t of ['높습니다.', '높습니다', '낫다', '낫다)', '보세요', '값이다.', '끝.', '', '   ']) assert.ok(!isSlideLine(t), t);
});

// 문체 공용 검사(설명 계획 Global Constraints): isSlideLine이고 "?" 없음, 줄과 가운뎃점(·) 구절 끝이 나·까·죠·요·해요·거예요가 아님.
// 새 화면 문구 시험(Task 2·3·4·6·6b)이 함께 쓴다
test('isFormalLine: slide style, no question mark, no line or · phrase ending in 나·까·죠·요·해요·거예요', () => {
  for (const t of ['앞선 구역 반지하 주택 누적 2.1%', '3 / 412 · 앞선 구역 반지하 주택 누적 2.1% → 5% 미만 = 최우선', '높음',
    '반지하 주택 12곳(필지 기준) · 해당 건물 전체 48세대(반지하 세대 수 자료 없음)', '기록과의 연관, 원인 아님 · 침수 확률 아님']) {
    assert.ok(isFormalLine(t), t);
  }
  for (const t of ['무엇을 돕나', '누구를 위해요', '맞나?', '몇 곳? 12곳', '어디일까', '쉽죠', '확인해요', '높아질 거예요',
    '무엇을 돕나 · 대상자', '대상자 · 누구를 위해요', '누적 2.1% · 맞나 · 우선',
    '높습니다.', '낫다', '보세요', '', '   ', null]) {
    assert.ok(!isFormalLine(t), String(t));
  }
});

test('every fixed line of the presentation tab is slide style', () => {
  const fixed = [...S7_LIMITS, ...S7_KEYS, ...S7_LQ, ...S8_LIMITS, ...S8_KEYS, ...S5_LIMITS, ...S5_KEYS, ...S5_EVENT_ITEMS, S5_GRID,
    S5_H2024, ...S5_HIST, ...S9_LIMITS, ...S9_MEANING, S9_DONG, ...LIMITS, ...IMPLICATIONS, ...PIVOT_READ,
    ...S5_DESIGN_ITEMS.flat(), ...S9_LINKS.map((l) => l.text), ...S5_TERMS,
    ...Object.values(FIG_GUIDE).flatMap((g) => g.color), ...S7_VARS_LEAD, ...S7_VARS.flat(), ...S7_VARS_LIMITS,
    ...Object.values(S9_FORECAST).flat()];
  for (const t of fixed) assert.ok(isSlideLine(t), t);
  assert.equal(LIMITS.length, 15);
  assert.equal(IMPLICATIONS.length, 3);
});

// 화면 v3 Task 5(설계 6.7): 소개·검증 화면에 내부 약어(G1·L1·FLQ_서울60·P4 …)가 남지 않는다. 고정 문장·표 머리·순위 칸·
// 지표 카드·그림 설명은 화면 표기로, 접힌 자료 주석·판정 문장 원문만 결과 파일 원문 그대로다
test('no codes in visible text: ③–⑦ lines, table titles, heads and cells, cards, summaries and curve tips', () => {
  const ind = readData('indicators.json');
  const e6 = readData('evidence/e6.json');
  const fixed = [...S7_LIMITS, ...S7_KEYS, ...S7_LQ, ...S8_LIMITS, ...S8_KEYS, ...S5_LIMITS, ...S5_KEYS, ...S5_EVENT_ITEMS, S5_GRID,
    S5_H2024, ...S5_HIST, ...S9_LIMITS, ...S9_MEANING, S9_DONG, ...LIMITS, ...IMPLICATIONS, ...PIVOT_READ, ...S5_DESIGN_ITEMS.flat(), ...S5_TERMS,
    ...Object.values(FIG_GUIDE).flatMap((g) => g.color), ...S7_VARS_LEAD, ...S7_VARS.flat(), ...S7_VARS_LIMITS,
    ...Object.values(S9_FORECAST).flat()];
  assert.deepEqual(fixed.filter((t) => CODE_RE.test(t)), []);
  let abbr = 0;
  for (const [name, h] of [['s7', s7Html(realS7(), ind)], ['s8', s8Html({ e6 })], ['s5', s5Html(realS5())], ['s9', s9Html(realS9())],
    ['s6', s6Html()]]) {
    assert.ok(visibleLines(h).length > 5 && (name === 's6' || shownBits(h).length > 0), name); // ⑦은 표·카드가 없다
    assert.deepEqual(codeLines(h), [], name);
    assert.deepEqual(shortFormLeft(h), [], `${name} (a)(b)·곡선 면적`);
    abbr += visibleLines(h).filter((t) => t.includes(FIG_ABBR)).length;
  }
  assert.equal(abbr, 0); // Part 1 잔여 R5: 그림 안 약어 줄 없음(그림 글자에 풀어 줄 코드가 없다)
  // 표 머리와 순위 칸은 화면 표기(⑤-2 층 안 AUC 표, ⑤-4 피벗, ③-3 동 특성 칸)
  const h5 = s5Html(realS5());
  assert.ok(h5.includes('<th scope="col">경사 지수</th>') && h5.includes('<th scope="col">AI 모형</th>'));
  assert.ok(h5.includes('<td>AI 모형</td>') && h5.includes('<td class="wrap">기준 통계 모형(로지스틱)</td>'));
  assert.ok(s7Html(realS7(), ind).includes('반지하 주택 밀도(필지/km²)'));
  // 접힌 자료 주석은 문장 단위로만 바꾼다(후속 수정 G5: NOTE_LABELS 정확 일치, 부분 치환 없음). 대응표에 없는 문장은 원문 그대로
  const strata = sentences(tableOf('e2', 'strata_auc_60').note);
  assert.ok(strata.some((s) => Object.hasOwn(NOTE_LABELS, s)) && strata.some((s) => !Object.hasOwn(NOTE_LABELS, s)));
  for (const s of strata) {
    assert.ok(h5.includes(`<li>${esc(noteLabel(s))}</li>`), s);
    if (Object.hasOwn(NOTE_LABELS, s)) assert.ok(!h5.includes(esc(s)), s);
  }
});

test('labels survive missing tables: partial evidence draws without throwing and still shows no code', () => {
  const e1 = readData('evidence/e1.json');
  const e3 = readData('evidence/e3.json');
  const e6 = readData('evidence/e6.json');
  const strata = tableOf('e2', 'strata_auc_60');
  const validity = tableOf('e5', 'indicator_validity');
  const cases = [
    ['s7 no figure, label-less column, null row', () => s7Html({ e2: { figures: [] }, e5: { tables: [{ ...validity,
      columns: [{ key: 'label' }, { key: 'rho', label: 'G1' }], rows: [...validity.rows, null] }] } }, { cards: [] })],
    ['s8 figures only', () => s8Html({ e6: { figures: e6.figures } })],
    ['s8 table without columns or rows', () => s8Html({ e6: { tables: [{ id: 'maup' }, { id: 'resid_class', rows: [{ class: '보통' }] }] } })],
    ['s5 summary only, strata without columns', () => s5Html({ e1: { tables: [tableOf('e1', 'summary')] },
      e2: { tables: [{ ...strata, columns: undefined }] }, e3: { figures: e3.figures }, e4: {} })],
    ['s5 claims only, folded table with a code cell', () => s5Html({ e1: { claims: e1.claims },
      e2: { tables: [strata, { id: 'event_out', title: '사건 빼기(참고)', columns: [{ key: 'model', label: '모형' }], rows: [{ model: 'G1' }] }] } })],
    ['s9 e1 only', () => s9Html({ e1 })],
    ['s5 nothing', () => s5Html({})],
  ];
  for (const [name, draw] of cases) {
    const h = draw();
    assert.deepEqual(codeLines(h), [], name);
  }
  // 그림이 없으면 그 그림의 색·약어 줄도 없다(없는 그림을 풀이하지 않는다)
  for (const h of [s7Html({}, undefined), s8Html({}), s5Html({})]) {
    assert.ok(!h.includes('그림 색') && !h.includes(FIG_ABBR));
  }
});

// Part 1 잔여 R5(12-07 사용자 결정 "그림 글자 다시 그리기"): 그림 안 글자를 화면 표기로 다시 그려 그림 안 약어 줄(그림 아래)은 없앴다. 색 줄은 그대로
test('figure color lines: each of the five figures explains its colors; blue-means-low figures say so first; no in-figure abbreviation line', () => {
  const html = { s7: s7Html(realS7(), readData('indicators.json')), s8: s8Html({ e6: readData('evidence/e6.json') }), s5: s5Html(realS5()) };
  const cases = [['s7', 'e5_flq60.png', true], ['s8', 'e6_maup.png', false], ['s8', 'e6_resid.png', true], ['s8', 'e6_lisa.png', true],
    ['s5', 'e3_shap_main.png', false]];
  assert.deepEqual(Object.keys(FIG_GUIDE).sort(), cases.map(([, f]) => f).sort());
  for (const [sec, fig, blueLow] of cases) {
    const box = boxWith(html[sec], `assets/fig/${fig}`);
    // 수정 1회차(검토 4): 그림 색 줄은 그림 칸 안(긴 표 뒤 보는 법이 아니라). 보는 법에는 그림 색 줄이 없다
    const key = figKeyOf(box);
    assert.deepEqual(key, FIG_GUIDE[fig].color.map(esc), fig);
    assert.ok(key[0].startsWith('그림 색'), fig);
    assert.deepEqual(Object.keys(FIG_GUIDE[fig]).sort(), ['alert', 'color'], fig); // 약어 풀이 항목 없음
    assert.ok(!box.includes(FIG_ABBR) && !box.includes('fig-key-abbr'), fig);
    assert.ok(!guideOf(box, '보는 법').some((t) => t.startsWith('그림 색') || t.includes(FIG_ABBR)), fig);
    assert.equal(key.some((t) => t.includes(FIG_BLUE_DIFF)), blueLow, fig);
    assert.equal(FIG_GUIDE[fig].alert, blueLow, fig);
    if (blueLow) {
      // 맨 앞 줄 = 그림 색(파랑의 뜻 + 담당자 탭 파랑과 다름), 굵게(fig-alert)
      assert.ok(key[0].startsWith('그림 색: 파랑 = ') && key[0].includes(FIG_BLUE_DIFF), fig);
      assert.ok(box.includes('<ul class="fig-key fig-key-color"><li class="fig-alert">'), fig);
    }
    // 그림·표가 나란한 상자(④-3·④-4)는 그림 색 줄이 표보다 먼저 온다
    const table = box.indexOf('data-table=');
    if (table >= 0 && box.indexOf('class="ev-pair"') >= 0) assert.ok(box.indexOf('class="fig-key fig-key-color"') < table, fig);
    // 최종 검토 B2: 그림 색 줄은 그림보다 먼저(위). 그림 바로 아래에는 해설 목록이 없다(자료 주석 접힘만)
    assert.ok(box.indexOf('fig-key-color') >= 0 && box.indexOf('fig-key-color') < box.indexOf('<img '), fig);
    assert.deepEqual(colorKeyOf(box), FIG_GUIDE[fig].color.map(esc), fig);
    assert.deepEqual(abbrKeyOf(box), [], fig);
    assert.match(box, /<img [^>]*>(?:<details class="slide-raw">|<\/figure>)/, fig);
  }
  // 최종 검토 B2: ③-5·④-3·④-4(파랑이 낮음 쪽인 그림)는 그림 색 줄이 상자 제목 줄 바로 아래(본문 맨 앞)다. ③-5는 넓은 상자(그림 글자를 크게)
  const bodyStart = (box) => box.slice(box.indexOf('<div class="slide-body">') + '<div class="slide-body">'.length);
  assert.ok(bodyStart(boxWith(html.s7, 'assets/fig/e5_flq60.png')).startsWith('<figure class="ev-fig"><ul class="fig-key fig-key-color">'));
  for (const fig of ['e6_resid.png', 'e6_lisa.png']) {
    assert.ok(bodyStart(boxWith(html.s8, `assets/fig/${fig}`)).startsWith('<div class="ev-pair"><figure class="ev-fig"><ul class="fig-key fig-key-color">'), fig);
  }
  assert.match(boxWith(html.s7, 'assets/fig/e5_flq60.png'), /^class="slide slide-wide" data-slide="③-5"/);
  assert.equal(FIG_BLUE_DIFF, '담당자 탭의 파랑(점검 순위)과 뜻이 다름');
  // ③-5: 이 그림의 파랑은 서울 평균보다 낮은 쪽. ④-3·④-4 그림 부제의 "회색 가는 선: 9개 구 밖"
  assert.match(figKeyOf(boxWith(html.s7, 'assets/fig/e5_flq60.png'))[0], /파랑 = 서울 평균보다 낮음/);
  for (const fig of ['e6_resid.png', 'e6_lisa.png']) assert.ok(FIG_GUIDE[fig].color.join(' ').includes('가는 회색 선 = 9개 구 밖'), fig);
});

// 수정 1회차 판정 R1: 채점 기준 기법 이름은 원래 있던 상자 제목·표 제목에 괄호로 남는다
test('rubric technique names stay in box and table titles', () => {
  const h8 = s8Html({ e6: readData('evidence/e6.json') });
  assert.ok(h8.includes('<h2>분석 단위에 따른 차이(MAUP)</h2>'));
  assert.ok(h8.includes('<h2>2025년 잔차 국지 공간 군집(LISA)</h2>'));
  assert.ok(h8.includes('<caption>공간 단위 문제(MAUP): 동 대 100m 구역 상위 10% 포착률(같은 AI 모형)</caption>')); // 최종 검토 C12
  assert.ok(h8.includes('<caption>2025 잔차 국지 공간 군집(LISA, 예보 9개 구, 공개 동)</caption>'));
  const h5 = s5Html(realS5());
  assert.ok(h5.includes('<caption>특성 묶음별 점수 기여도(SHAP) 절댓값 평균(AI 모형, 로그 오즈)</caption>'));
  assert.ok(h5.includes('<caption>구·호우 칸(구 × 사건) 안 맞힐 확률(AUC): 교차검증에서 뺀 구 예측, 1시간 최대 강우 = 60mm 고정</caption>'));
  assert.ok(h5.includes('<summary>섞었을 때 성능 감소(순열 중요도): 구·호우 칸 안, 교차검증에서 뺀 구 예측, 실제 강우</summary>'));
});

// 수정 1회차 검토 3·5·6: AUC 표기, 0.144의 무작위 대비, 판정 구 정의, 층 안 AUC 평균 표현
test('AUC lines say AUC and against random, judged gu are defined, strata AUC is a mean', () => {
  const ev = tableOf('e2', 'event_out').rows.filter((r) => r.held_wave === 2022);
  const at = (m) => ev.find((r) => r.model === m);
  assert.equal(at('L1').auc.toFixed(3), '0.144');
  assert.ok(at('L1').auc < 0.5);
  const means = ev.map((r) => r.strata_auc_mean);
  assert.deepEqual([Math.min(...means).toFixed(2), Math.max(...means).toFixed(2)], ['0.61', '0.66']);
  // 수정 2회차: 0.61–0.66은 순위 방식 6개 전체의 범위이고 강우 60mm 고정 값(열 이름 "층 안 AUC 평균(60mm)")
  assert.equal(ev.length, 6);
  assert.ok(ev.some((r) => r.model === 'L1'));
  assert.equal(tableOf('e2', 'event_out').columns.find((c) => c.key === 'strata_auc_mean').label, '층 안 AUC 평균(60mm)');
  assert.equal(S5_EVENT_ITEMS[0], '2022년 제외 학습: 기준 통계 모형의 2022년 서울 전체 맞힐 확률(AUC) 0.144 = 무작위(0.5)보다 낮음'
    + '(작은 사건에서 배운 강우 효과가 뒤집힘), 강우를 60mm로 고정한 구·호우 칸 안 맞힐 확률(AUC) 평균은 기준 통계 모형을 포함한 순위 방식 6개 모두 0.61–0.66');
  assert.deepEqual([at('G1').auc.toFixed(3), at('I1').auc.toFixed(3)], ['0.662', '0.717']);
  assert.ok(S5_EVENT_ITEMS[1].includes('서울 전체 맞힐 확률 0.662') && S5_EVENT_ITEMS[1].includes('(0.717)'));
  // 최종 검토 C18: 같은 시험의 제약 없는 AI 모형도 무작위(0.5)보다 낮다(e2 event_out 2022 G2 0.4749)
  assert.equal(at('G2').auc.toFixed(3), '0.475');
  assert.ok(at('G2').auc < 0.5);
  assert.ok(S5_EVENT_ITEMS[1].endsWith(' · 제약 없는 AI 모형 0.475도 무작위보다 낮음'));
  const h5 = s5Html(realS5());
  // 최종 검토 C9: 필지 지표 표의 PR-AUC·F1도 보는 법에 적는다(후속 수정 G5: 표준 약어는 우리말 이름 뒤 괄호)
  assert.ok(h5.includes(esc('필지 지표 표(펼쳐 보기) = 서울 반지하 필지 전체의 맞힐 확률(AUC), 정밀도-재현율 곡선 면적(PR-AUC), 재현율, 정밀도, 정밀도·재현율 조화 평균(F1)')));
  for (const key of ['prauc', 'f1_05']) assert.ok(tableOf('e1', 'parcel_2025').columns.some((c) => c.key === key), key);
  assert.ok(h5.includes('<th scope="col">맞힐 확률(AUC)</th>'));
  // 판정 구 = 2025년 기록 20건 이상 구(config sign_min_records = 20, e1 by_gu의 구 5개)
  const gu = new Set(tableOf('e1', 'by_gu').rows.map((r) => r.gu));
  assert.equal(gu.size, 5);
  assert.ok(tableOf('e1', 'by_gu').rows.every((r) => r.n_rec >= 20));
  assert.ok(S5_KEYS[1].includes('2025년 기록 20건 이상 구 5개 중 4–5개에서 무작위, 경사 지수, 경사·흔적 거리 지수보다 많이 찾음'));
  assert.deepEqual(visibleLines(h5).filter((t) => t.includes('판정 구')), []);
  assert.ok(visibleLines(h5).some((t) => t.includes('2025년 기록 20건 이상 구 5개 중 AI 모형이 높은 구·낮은 구 수')));
});

test('⑤-5 curve grid does not overflow a 320px screen (column minimum capped at the box width)', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const rule = css.match(/\.ev-curve-grid \{[^}]*\}/)[0];
  assert.match(rule, /minmax\(min\(300px, 100%\), 1fr\)/);
  assert.match(css, /\.fig-key li\.fig-alert \{[^}]*font-weight: 700/);
  // 최종 검토 B7: 한글 낱말 가운데에서 줄을 바꾸지 않는다(쪽 전체, 낱말이 줄보다 길 때만 그 안에서). 표 칸은 숫자를 자르지 않게 줄바꿈 없음 그대로
  assert.match(css, /\nbody \{[^}]*word-break: keep-all;[^}]*overflow-wrap: anywhere;[^}]*\}/);
  assert.match(css, /\.ev th, \.ev td \{[^}]*white-space: nowrap;/);
});

// 최종 감사(12-13) design-3: ④-3·④-4 그림 열은 최대 900px(.ev-fig img 상한과 같음), 표 열은 최소 280px. 900px 이하 한 열 규칙은 그대로
test('④-3·④-4 figure–table pair: figure column up to 900px, table column at least 280px, one column at 900px or narrower', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\n\.ev-pair \{ display: grid; grid-template-columns: minmax\(0, 900px\) minmax\(280px, 1fr\); gap: 12px 24px; align-items: start; \}/);
  assert.match(css, /\.ev-fig img \{[^}]*max-width: 900px;/);
  assert.match(css, /\.s3-grid, \.card-grid, \.s1-maps, \.s2-grid, \.ev-pair \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});

test('fixed lines keep the checked facts', () => {
  // 핵심 첫 줄은 점검 단계 카드 공식과 같은 표현이다
  const tierPhrase = 'AI 예측값 평균(구 전체 60mm 균일)으로 줄 세운 뒤, 반지하 주택 누적 비율 5·10·20%에서 최우선·우선·차순위로 나';
  assert.ok(S7_KEYS[0].includes(tierPhrase) && TIER_CARD.formula.includes(tierPhrase));
  // 감사 M-10: 동 수(51개 중 24개가 ±2 밖)가 공개 잔차 등급 표와 맞는다
  const rows = tableOf('e6', 'resid_class').rows;
  assert.deepEqual([rows.length, rows.filter((r) => r.class !== '보통').length], [51, 24]);
  assert.ok(S8_LIMITS.some((t) => t.includes('51개 동 중 24개가 ±2 밖')));
  // 판정 F9-1·감사 M-1: 0.997은 표의 두 비교에서만 성립
  assert.ok(S9_MEANING[0].includes('표의 두 비교에서 순위상관 0.997 이상'));
  assert.ok(tableOf('e7', 'uniform_invariance').rows.every((r) => r.min >= 0.997));
  // 예보 Task 7: 강우 분포는 가정만이 아니라 기상청 예보로도 들어온다(⑥-5)
  assert.equal(S9_MEANING[2], '강우 분포 = 담당자 탭 강우 시나리오 메뉴에서 고름(기상청 예보 · 예보 가정 · 과거 호우 재현 · 가상 강우 집중, ⑥-5)');
  assert.deepEqual(S8_KEYS, [S8_MAUP, S8_LISA]);
  assert.equal(S5_KEYS[4], S5_L1);
  // 최종 검토 Minor 1·2(재등급 Important): 문체 개편에서 빠진 비교 대상·한정어·주어를 되살린다
  assert.ok(S5_HIST.every((t) => t.includes('같은 점검 규모')));
  assert.ok(S5_HIST[1].includes('AI 순서가 2020–24 기록 이력보다 많이 찾음')); // 화면 v3 Task 5: H2024 → 2020–24 기록 이력
  // 최종 검토 C5: 100m 구역 합계의 상위 5%는 2020–24 기록 이력이 앞선다(e1 summary: 0.1766 대 AI 0.1705(60mm 균일)·0.1477(실제 강우))
  const c05 = (rk, inp) => tableOf('e1', 'summary').rows.find((r) => r.scope === '예보 9개 구 합계(기록 가중)' && r.unit === '100m 칸'
    && r.ranker === rk && r.input.startsWith(`(${inp})`)).cap05;
  assert.deepEqual([c05('H2024', 'a'), c05('G1', 'a'), c05('G1', 'b')].map((x) => x.toFixed(3)), ['0.177', '0.171', '0.148']);
  assert.ok(c05('H2024', 'a') > c05('G1', 'a') && c05('H2024', 'b') > c05('G1', 'b'));
  assert.ok(S5_HIST[1].endsWith(' · 상위 5%는 2020–24 기록 이력이 앞섬(0.177 대 AI 순서 0.171·0.148, 60mm 균일·실제 강우)'));
  assert.match(IMPLICATIONS[1], /이력 순서보다 많이 찾음 → 100m 구역 순위 산출\(상위 5%는 이력 순서가 앞섬, 상한 대비 단위 비교는 섞임\)$/);
  // 최종 검토 C13: 순위 이름은 용어 상자 표기 그대로(2020–24 기록 이력)
  assert.ok(S5_DESIGN_ITEMS[4][1].includes('2020–24 기록 이력') && !S5_DESIGN_ITEMS[4][1].includes('2020–2024 기록 이력'));
  // 최종 검토 C2: 34%의 분모는 정적 조건(강우 제외)의 해석 귀속(e3.py interaction_share, e3 주석)
  assert.match(readData('evidence/e3.json').note, /정적 조건 SHAP 상호작용 값\(절댓값\) 가운데 정적 조건 사이 상호작용 몫은 34%다/);
  assert.equal(LIMITS[12], '정적 조건 사이 상호작용 = 정적 조건(강우 제외) 해석 귀속의 약 34%, 사용승인 연도의 효과는 한 방향이 아님');
  // 최종 검토 C16·C17: 판정 규칙(지수 대비 4/5, 무작위 대비 순열 p < 0.05·과반), 곡선 합계의 계산에 든 구 수(e1 summary n_gu 8)
  assert.match(claimText(readData('evidence/e1.json'), 'cell_a_I1'), /기준 4개/);
  assert.ok(boxWith(s5Html(realS5()), 'data-slide="⑤-3"').includes(esc('판정: 두 지수 대비 = 구 5개 중 4개 이상에서 AI 모형이 높으면 더 많이 찾음, '
    + '무작위 대비 = 순열 p < 0.05이고 구 과반에서 무작위보다 높으면 더 많이 찾음')));
  assert.ok(tableOf('e1', 'summary').rows.filter((r) => r.scope === '예보 9개 구 합계(기록 가중)').every((r) => r.n_gu === 8));
  assert.ok(boxWith(s5Html(realS5()), 'data-slide="⑤-5"').includes(esc('집계 = 예보 9개 구 합계(기록 가중, 계산에 든 구 8개), 선에 마우스를 올리면 5·10·20% 값 표시')));
  // 수정 1회차 판정 R2: 표 머리의 짧은 표기(60mm 균일·실제 강우·포착 곡선 면적)를 보는 법이 정의한다
  assert.equal(PIVOT_READ[0], '60mm 균일 = 구 전체 60mm 균일 강우, 실제 강우 = 2025년 8월 13일 실제 강우를 넣은 순위');
  assert.equal(PIVOT_READ[2], '포착 곡선 면적 = 포착 곡선 아래 면적(무작위 순서 0.5)');
  assert.ok(S5_HIST[1].includes('상위 10·20%와 포착 곡선 면적에서'));
  assert.ok(IMPLICATIONS[2].startsWith('이 순위: 기존 관리 대상('));
  assert.deepEqual(S5_DESIGN_ITEMS.map(([k]) => k), ['예측 대상', '학습 자료', '모형 선택', '시험', '비교 기준']);
  assert.equal(S5_DESIGN_ITEMS[1][1], '침수흔적 안 반지하 주택 9,094곳(2020–2024 연도별 합, 97.6%가 2022년)');
  // 최종 검토 C11: 흔적 거리 변수 이름은 화면 어디서나 "2010·2011년 침수흔적 거리"
  assert.deepEqual(S8_TECH.rows.map((r) => [r.tech, r.use]), [
    ['점-폴리곤 공간조인', '침수흔적 도형 안 반지하 주택 판정'], ['반경 500m 이웃 상대고도', '주변보다 낮은 정도'],
    ['2010·2011년 침수흔적 거리', '침수흔적 도형까지 최단 거리'], ['100m 격자 집계', '구역 단위 순위'], ['투영좌표계(EPSG:5179)', '거리·면적 계산']]);
  assert.equal(CRS_TEXT, '좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)');
  assert.ok(readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8').includes(`<p id="crs">${CRS_TEXT}</p>`));
  const ind = readData('indicators.json');
  assert.deepEqual(Object.keys(TIER_CARD).sort(), Object.keys(ind.cards[0]).sort());
});

test('S5 key results agree with the 2025 judgements (e1) and the model selection sentence (e2)', () => {
  const e1 = readData('evidence/e1.json');
  const e2 = readData('evidence/e2.json');
  const v = (id) => matrixCell(claimText(e1, id)).split(' (')[0];
  assert.deepEqual(['cell_b_random', 'cell_b_L0', 'cell_b_I1'].map(v), ['더 많이 찾음', '더 많이 찾음', '더 많이 찾음']);
  assert.match(claimText(e1, 'cell_b_random'), /판정 구 5개 중 \+ 부호 [45]개/);
  for (const id of ['cell_b_L0', 'cell_b_I1']) assert.match(claimText(e1, id), /판정 구 5개 중 G1이 높은 구 [45]개/, id);
  assert.ok(S5_KEYS[1].includes('2025년 기록 20건 이상 구 5개 중 4–5개에서')); // 판정 구 = 기록 20건 이상 구(수정 1회차)
  assert.deepEqual(['cell_a_random', 'cell_a_L0', 'cell_a_I1'].map(v), ['더 많이 찾음', '구별되지 않음', '더 많이 찾음']);
  assert.ok(S5_KEYS[2].includes('경사 지수와는 구별 안 됨'));
  // 최종 검토 C14: 기본 순위 줄의 판정 기준(기록 20건 이상 구 5개)과 경사 지수 대비 구 수(e1 cell_a_L0: 높은 구 2개, 낮은 구 3개)
  assert.match(claimText(e1, 'cell_a_L0'), /G1이 높은 구 2개, 낮은 구 3개/);
  assert.ok(S5_KEYS[2].includes('2025년 기록 20건 이상 구 5개 기준') && S5_KEYS[2].endsWith('경사 지수와는 구별 안 됨(높은 구 2 · 낮은 구 3)'));
  assert.equal(v('dong_a_random'), '구별되지 않음');
  // 최종 검토 C4: 단위는 2022 교차검증으로 정했다(설계 v4 0장). 2025 결과 줄 뒤에 단위 선택 화살표를 두지 않는다
  assert.equal(S5_KEYS[3], '동 단위 + 구 전체 60mm 균일: 무작위와도 구별 안 됨');
  // 최종 검토 C3: 교차검증 값은 강우 60mm 고정의 구·호우 칸 안 AUC 평균(e2 선택: G1 0.7055, L1 0.6768, 14개 층 중 13개)
  assert.match(claimText(e2, 'selection'), /층 안 AUC 평균 0\.7055, L1 0\.6768, .*14개 층 중 13개에서 높음/);
  const sel = tableOf('e2', 'selection').rows;
  assert.deepEqual(['G1', 'L1'].map((m) => sel.find((r) => r.model === m).mean_auc_60.toFixed(4)), ['0.7055', '0.6768']);
  assert.equal(S5_KEYS[0], 'AI 모형: 2020–2024년 교차검증(강우 60mm 고정)에서 기준 통계 모형보다 구·호우 칸 안 맞힐 확률(AUC) 평균 높음'
    + '(0.7055 대 0.6768, 구·호우 칸 14개 중 13개)');
});

// 최종 검토 C1(Critical): 100m 구역 + 실제 강우 줄은 같은 원문 주석이 함께 적으라는 불리한 결과(기록의 66%인 은평구에서 두 지수가 앞서고,
// 예보 9개 구 합계 포착 곡선 면적은 경사 지수가 앞섬)를 함께 적는다. 수치는 e1 by_gu·summary·story facts에서 확인한다
test('S5 key line 2 states the unfavourable Eunpyeong and pooled-area results the e1 note asks to report together', () => {
  const e1 = readData('evidence/e1.json');
  assert.match(tableOf('e1', 'summary').note, /G1 0\.648, L0 0\.704\. 2025 기록의 66%를 차지하는 은평구에서 방향이 반대다\. 두 결과를 함께 적는다/);
  const gu = (rk) => tableOf('e1', 'by_gu').rows.find((r) => r.gu === '은평구' && r.unit === '100m 칸' && r.input.startsWith('(b)') && r.ranker === rk).aucc;
  const pooled = (rk) => tableOf('e1', 'summary').rows.find((r) => r.scope === '예보 9개 구 합계(기록 가중)' && r.unit === '100m 칸'
    && r.input.startsWith('(b)') && r.ranker === rk).aucc;
  assert.deepEqual([gu('G1'), gu('L0'), gu('I1')].map((x) => x.toFixed(3)), ['0.580', '0.691', '0.704']);
  assert.deepEqual([pooled('L0'), pooled('G1')].map((x) => x.toFixed(3)), ['0.704', '0.648']);
  assert.ok(gu('L0') > gu('G1') && gu('I1') > gu('G1') && pooled('L0') > pooled('G1'));
  assert.equal(Math.round(readData('story.json').facts.eunpyeong_share_2025 * 100), 66);
  assert.match(claimText(e1, 'cell_b_random'), /\+ 부호 5개/);
  assert.equal(S5_KEYS[1], '100m 구역 + 2025년 8월 13일 실제 강우: 2025년 기록 20건 이상 구 5개 중 4–5개에서 무작위, 경사 지수, '
    + '경사·흔적 거리 지수보다 많이 찾음 · 기록의 66%인 은평구에서는 두 지수가 앞섬(포착 곡선 면적 경사 지수 0.691, 경사·흔적 거리 지수 0.704 > '
    + 'AI 모형 0.580) · 예보 9개 구 합계(기록 가중, 계산에 든 구 8개) 포착 곡선 면적은 경사 지수 0.704 > AI 모형 0.648'); // 후속 수정 m1: 계산에 든 구 수
});

test('slide(): head with number and title, body, guide rows only when given, kind and wide classes', () => {
  const h = slide({ no: '⑤-2', title: '제목 <b>', body: '<p>본문</p>', read: ['행 = 단위'], mean: ['값 높음'], wide: true });
  assert.equal(h, '<article class="slide slide-wide" data-slide="⑤-2"><header class="slide-head"><span class="slide-no">⑤-2</span>'
    + '<h2>제목 &lt;b&gt;</h2></header><div class="slide-body"><p>본문</p></div><div class="slide-guide">'
    + '<div class="guide-row"><p class="guide-label">보는 법</p><ul><li>행 = 단위</li></ul></div>'
    + '<div class="guide-row"><p class="guide-label">의미</p><ul><li>값 높음</li></ul></div></div></article>');
  assert.equal(slide({ title: '한계', body: 'x', kind: 'limit' }),
    '<article class="slide slide-limit"><header class="slide-head"><h2>한계</h2></header><div class="slide-body">x</div></article>');
  assert.ok(!slide({ title: 't', body: '', read: [], mean: [] }).includes('slide-guide'));
});

test('guide helpers compute their lines from the real evidence values', () => {
  // 최종 검토 C8: 화면 표기(변수 코드 slope_c 없음), 음수는 U+2212, 경사는 모형 입력이라 강한 음의 상관은 구성상 예상(노트북 02 셀 8)
  assert.deepEqual(validityMean(tableOf('e5', 'indicator_validity')), ['가장 강한 상관: 동 평균 경사(99백분위 절단) · ρ −0.672 (음의 상관)',
    '경사 = 모형 입력 → 강한 음의 상관은 구성상 예상되는 결과']);
  const nb02 = readFileSync(new URL('../../notebooks/02_indicators_spatial.ipynb', import.meta.url), 'utf8');
  assert.ok(nb02.includes('동 평균 경사는 모형 특성이므로 강한 음의 상관은 구성상 예상되는 결과입니다.'));
  assert.deepEqual(validityMean({ rows: [{ label: 'P4 밀도(필지/km²)', rho: 0.5 }] }), ['가장 강한 상관: 반지하 주택 밀도(필지/km²) · ρ 0.500 (양의 상관)']);
  // 최종 검토 C15: 이 표(AI 모형)의 4개 비교에 한정하고, 무작위 보정 상한 대비((cap − 0.1) ÷ (상한 − 0.1))는 섞였다고 함께 적는다
  assert.deepEqual(maupMean(tableOf('e6', 'maup')), ['이 표(AI 모형) 4개 비교 모두 100m 구역 포착률이 동보다 높음 · 무작위 보정 상한 대비는 섞임(100m 구역이 높은 비교 4개 중 3개)',
    '예: 2025년 실제 강우 · 동 0.157 → 100m 구역 0.263']);
  assert.deepEqual(classCounts(tableOf('e6', 'resid_class'), ['과소 예측', '과대 예측', '보통']), ['51개 동: 과소 예측 15 · 과대 예측 9 · 보통 27']);
  assert.deepEqual(classCounts(tableOf('e6', 'lisa_resid'), ['높음-높음', '낮음-낮음', '높음-낮음', '낮음-높음', '유의하지 않음']),
    ['49개 동: 높음-높음 6 · 낮음-낮음 1 · 높음-낮음 1 · 유의하지 않음 41']);
  assert.deepEqual(matrixMean(claimMatrix(readData('evidence/e1.json').claims)), [
    '동 · 구 전체 60mm 균일: 더 많이 찾음 0/3', '동 · 2025.8.13 실제 강우: 더 많이 찾음 3/3',
    '100m 구역 · 구 전체 60mm 균일: 더 많이 찾음 2/3', '100m 구역 · 2025.8.13 실제 강우: 더 많이 찾음 3/3']);
  const cell = pivotCapture(tableOf('e1', 'summary').rows, '100m 칸').rows;
  // 최종 검토 Minor 6(재등급 Important): 같은 상자에 동 단위 표가 접혀 있으므로 단위를 줄마다 밝힌다
  // 화면 v3 Task 5: 순위 코드는 화면 표기(termLabel)로. 어느 순위가 최고인지는 그대로다
  // 수정 1회차 판정 R2: 문장 안 입력은 "구 전체 60mm 균일"·"2025년 실제 강우", 곡선 면적은 "포착 곡선 면적"
  assert.deepEqual(captureMean(cell), [
    '100m 구역 · 상위 10% 최고 · 구 전체 60mm 균일: 합계 AI 모형 · 평균 기준 통계 모형(로지스틱) · 은평구 제외 경사 지수',
    '100m 구역 · 포착 곡선 면적 최고 · 구 전체 60mm 균일: 합계 AI 모형 · 평균 AI 모형 · 은평구 제외 경사 지수',
    '100m 구역 · 상위 10% 최고 · 2025년 실제 강우: 합계 AI 모형 · 평균 기준 통계 모형(로지스틱) · 은평구 제외 AI 모형',
    '100m 구역 · 포착 곡선 면적 최고 · 2025년 실제 강우: 합계 경사 지수 · 평균 AI 모형 · 은평구 제외 AI 모형',
    '집계 방식·지표마다 최고 순위 방식이 다름']);
  // 최종 검토 C11: 묶음 이름도 화면 표기("2010·2011년 침수흔적 거리")
  assert.deepEqual(shapMean(tableOf('e3', 'shap_abs_mean'), tableOf('e3', 'perm_importance')),
    ['예측을 가장 크게 움직인 묶음(점수 기여도 절댓값 평균): 강우 1.970', '섞었을 때 구·호우 칸 안 맞힐 확률이 가장 많이 줄어든 묶음: 2010·2011년 침수흔적 거리 0.0534']);
  // 최종 검토 C9: ⑤-6 필지 지표의 불리한 값(서울 전체 AUC는 강우만과 0.009 차, 사건 강우 60mm 이상 필지에서는 지수·기준 모형이 앞섬)
  assert.deepEqual(parcelMean(tableOf('e1', 'parcel_2025')), ['서울 전체 맞힐 확률(AUC): AI 모형 0.945, 강우만 0.936',
    '사건 강우 60mm 이상 필지 맞힐 확률(AUC): 경사·흔적 거리 지수 0.719 > 기준 통계 모형(로지스틱) 0.685 > AI 모형 0.675 > 경사 지수 0.672']);
  assert.deepEqual(parcelMean({ rows: [{ ranker: 'G1', auc_rain60: 0.6 }, { ranker: 'L0', auc_rain60: 0.6 }] }),
    ['사건 강우 60mm 이상 필지 맞힐 확률(AUC): AI 모형 0.600 = 경사 지수 0.600']);
  assert.deepEqual(repeatMean(tableOf('e4', 'e4_repeat')), ['40mm 이상: 2022년 기록 있음 12.7% · 없음 1.1%',
    '50mm 이상: 2022년 기록 있음 15.3% · 없음 1.6%', '60mm 이상: 2022년 기록 있음 27.5% · 없음 3.0%']);
  // 최종 검토 Minor 5(재등급 Important): 80mm 초과 최댓값은 불확실 단서와 함께만 보인다
  assert.deepEqual(ratioMean(tableOf('e7', 'rain_ratio')), ['강우가 늘어도 지수 중앙값이 줄지 않음',
    '80mm 초과 값(최대 129배, 110mm부터)은 학습 기록이 드물어 불확실']);
  assert.deepEqual(ratioMean({ rows: [{ r: 60, median: 1 }, { r: 75, median: 1.5 }] }), ['강우가 늘어도 지수 중앙값이 줄지 않음', '최대: 75mm에서 60mm 값의 1.5배']);
  // 최종 검토 Minor 4(재등급 Important): 감사 M-1 한정어 — 0.997 이상은 표의 두 비교에서만 성립
  assert.deepEqual(invarianceMean(tableOf('e7', 'uniform_invariance')), ['표의 두 비교 최솟값 0.9976 → 구 전체에 같은 비면 구 안 순서 거의 그대로']);
  // 자료가 모자라면 빈 배열(줄을 빼고 던지지 않는다)
  for (const f of [validityMean, maupMean, matrixMean, captureMean, repeatMean, ratioMean, invarianceMean, parcelMean]) {
    assert.deepEqual(f(undefined), [], f.name);
    assert.deepEqual(f({ rows: [] }), [], f.name);
  }
  assert.deepEqual(classCounts(undefined, []), []);
  assert.deepEqual(shapMean(undefined, undefined), []);
  assert.deepEqual(shapMean({ rows: [{ group: '강우', mean_abs: 'x' }] }, null), []);
  assert.deepEqual(captureMean([{ scope: 'X', ranker: 'G1', a_cap10: null }]), []);
});

test('rainRatioText builds the 75·80·85mm median line from the table values', () => {
  // 최종 검토 C19: 85mm는 80mm 초과(학습 기록이 2022년 한 사건뿐)라 불확실 단서를 붙인다
  const t = { rows: [60, 75, 80, 85, 90].map((r, i) => ({ r, median: 1 + i * 0.111, q25: 1, q75: 2 })) };
  assert.equal(rainRatioText(t), '구 전체 강우 60mm → 75·80·85mm: 100m 구역 지수 중앙값 60mm 값의 1.11·1.22·1.33배(80mm 초과는 불확실)');
  assert.equal(rainRatioText({ rows: [{ r: 75, median: 1.2 }] }), null);
  assert.equal(rainRatioText(undefined), null);
  const rr = tableOf('e7', 'rain_ratio');
  const m = (r) => rr.rows.find((x) => x.r === r).median.toFixed(2);
  assert.equal(rainRatioText(rr), `구 전체 강우 60mm → 75·80·85mm: 100m 구역 지수 중앙값 60mm 값의 ${m(75)}·${m(80)}·${m(85)}배(80mm 초과는 불확실)`);
});

test('claimText returns the text by id, null for a missing id', () => {
  const doc = { claims: [{ id: 'a', text: '가' }, { id: 'b', text: '나' }] };
  assert.equal(claimText(doc, 'b'), '나');
  assert.equal(claimText(doc, 'zz'), null);
  assert.equal(claimText({}, 'a'), null);
  assert.equal(claimText(undefined, 'a'), null);
  const e1 = readData('evidence/e1.json');
  assert.match(claimText(e1, 'dong_a_random'), /^동·입력 \(a\) 60mm 균일·무작위 대비: /);
});

test('scopeLabel adds the gu count inside or after the parentheses', () => {
  assert.equal(scopeLabel('예보 9개 구 합계(기록 가중)', 8), '예보 9개 구 합계(기록 가중, 계산에 든 구 8개)');
  assert.equal(scopeLabel('예보 9개 구 평균', 8), '예보 9개 구 평균(계산에 든 구 8개)');
  assert.equal(scopeLabel('2022 기록 50건 이상 구 평균', 13), '2022 기록 50건 이상 구 평균(계산에 든 구 13개)');
  assert.equal(scopeLabel('은평구 단독', null), '은평구 단독');
  assert.equal(scopeLabel('은평구 단독', undefined), '은평구 단독');
});

test("moranNote keeps the Moran's I sentences and says 이웃 없는 동 instead of 섬", () => {
  const t = moranNote(readData('evidence/e6.json').note);
  assert.equal(t, "잔차 전역 Moran's I 0.084(순열 999회 p 0.062)로 잔차의 공간 군집은 뚜렷하지 않다. "
    + '대상은 보정 예측 1건 이상인 동 49개(이웃 없는 동 2개 제외)다.');
  assert.equal(moranNote(undefined), null);
  assert.equal(moranNote('Moran 문장이 없는 주석이다.'), 'Moran 문장이 없는 주석이다.');
  assert.equal(moranNote('대상 49개(섬 3개 제외)다.'), '대상 49개(이웃 없는 동 3개 제외)다.');
});

const realS7 = () => ({ e1: readData('evidence/e1.json'), e2: readData('evidence/e2.json'), e5: readData('evidence/e5.json') });
const realS5 = () => ({ e1: readData('evidence/e1.json'), e2: readData('evidence/e2.json'), e3: readData('evidence/e3.json'),
  e4: readData('evidence/e4.json') });
const realS9 = () => ({ e7: readData('evidence/e7.json'), e1: readData('evidence/e1.json'), rain_rate: readData('rain_rate.json') });

test('every visible line of ③–⑦ is slide style (evidence notes stay in the folded 자료 주석)', () => {
  const ind = readData('indicators.json');
  const e6 = readData('evidence/e6.json');
  for (const [name, h] of [['s7', s7Html(realS7(), ind)], ['s8', s8Html({ e6 })], ['s5', s5Html(realS5())], ['s9', s9Html(realS9())],
    ['s6', s6Html()]]) {
    const lines = visibleLines(h);
    assert.ok(lines.length > 5, name);
    for (const t of lines) assert.ok(isSlideLine(t), `${name}: ${t}`);
  }
});

test('s7Html: limit box first, then key, FLQ, cards, validity, dong claims, the FLQ_서울60 map and variable selection as boxes', () => {
  const docs = realS7();
  const h = s7Html(docs, readData('indicators.json'));
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 9); // 화면 v3 Task 8: ③-6 변수 선정 근거, 설명 Task 4: 마지막 상자 = ③-7 산정 흐름도
  assert.equal(count(h, 'data-ev="s7"'), 1);
  assert.equal(count(h, 'data-ev='), 1);
  assert.equal(count(h, 'data-card="'), 8);
  const at = [S7_LIMITS[0], 'class="slide slide-key"', S7_KEYS[2], S7_LQ[0], 'data-card="flq_gu"', `data-card="${TIER_CARD.id}"`,
    'data-ev="s7"', validityMean(tableOf('e5', 'indicator_validity'))[0], s7ClaimLine(docs.e1, 'dong_a_random'),
    s7ClaimLine(docs.e1, 'dong_b_random'), '동 단위: 실제 강우를 넣을 때만 무작위보다 많이 찾음', 'assets/fig/e5_flq60.png',
    '<h2>변수 선정 근거</h2>', '<h2>점검 순위 산정 방법</h2>'].map((s) => pos(h, s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.equal(s7ClaimLine(docs.e1, 'dong_a_random'), '동 · 구 전체 60mm 균일 · 무작위 대비: 구별되지 않음 (Z 0.37, p 0.3568)');
  assert.equal(s7ClaimLine(docs.e1, 'dong_b_random'), '동 · 2025.8.13 실제 강우 · 무작위 대비: 더 많이 찾음 (Z 2.73, p 0.0037)');
  assert.ok(h.includes('<summary>자료 주석</summary>')); // 표 주석·그림 설명은 접힘
  // 지표 카드: 식·단위·해석은 펼치고, 긴 시점·출처는 카드마다 접는다(접힌 글자도 DOM에 있다)
  assert.equal(count(h, '<summary>시점·출처</summary>'), 8);
  const tier = h.slice(h.indexOf(`data-card="${TIER_CARD.id}"`));
  assert.ok(tier.indexOf(esc(TIER_CARD.interpretation)) < tier.indexOf('<summary>시점·출처</summary>'));
  assert.ok(tier.indexOf('<summary>시점·출처</summary>') < tier.indexOf(esc(TIER_CARD.time)));
  assert.ok(!h.includes(PLACEHOLDER));
  // 최종 감사(12-13) grading-4: ③-2 보는 법에 공간 단위 줄, outcome-2: 의미에 카드별 쓰임 줄.
  // ③-2 상자 안에 지표 카드(<article class="ind-card">)가 있어 boxWith('<article ' 기준)로는 해설이 잘린다 → 상자 단위로 자른다
  const box32 = h.split('<article class="slide').find((a) => a.includes('data-slide="③-2"')) ?? '';
  assert.ok(box32.includes('공간 단위: 앞 7장 = 행정동, 마지막 장 = 100m 구역'));
  assert.ok(guideOf(box32, '의미').some((t) => t.startsWith('나머지 카드의 쓰임: 반지하 주거 필지 수 = 구역 카드·동 목록')));
});

// 화면 v3 Task 8(설계 6.8): ③ 마지막 상자 = 변수 선정 근거. 모형 변수 7개마다 고른 이유(설계 기록 그대로: decisions D5·D7·D16·D17·D18,
// 과제 설계안 v3 E2·v4 표 21행), 한계 2줄은 펼쳐 둔다. 출처는 ⑧ 참고문헌 링크(FABDEM = Hawker et al. 2022, 경사 = Horn 1981)만.
// 설명 Task 4부터 ③-6은 끝에서 둘째 상자다(마지막 = ③-7 산정 흐름도)
test('s7Html: the ③-6 box gives why each of the 7 model variables was chosen, two unfolded limit lines and ⑧ source links', () => {
  const h = s7Html(realS7(), readData('indicators.json'));
  const boxes = h.split('<article class="slide').slice(1); // 지표 카드(<article class="ind-card">)는 상자가 아니다
  assert.equal(boxes.length, 9);
  const last = boxes.at(-2);
  assert.ok(last.includes('data-slide="③-6"') && last.includes('<h2>변수 선정 근거</h2>'));
  assert.ok(!last.includes('data-ev=')); // evidence 표가 아니다(smoke #s7 표 수 1 유지)
  // 최종 검토 C11: 흔적 거리 변수 이름 = "2010·2011년 침수흔적 거리"(화면 어디서나 같은 이름)
  const names = ['1시간 최대 강우', '상대 고도', '경사', '사용승인 연도', '지상 층수', '세대 수', '2010·2011년 침수흔적 거리'];
  assert.deepEqual(S7_VARS.map(([v]) => v), names);
  assert.ok(S7_VARS.every((r) => r.length === 2 && r[1].length > 0));
  assert.deepEqual([...last.matchAll(/<dt>([\s\S]*?)<\/dt>/g)].map((m) => m[1]), names.map(esc));
  // 설계 기록의 수치(펼친 글자 안): 흔적 거리 추가 0.670 → 0.702(14층 중 13층, 강우 60mm 고정·설정 선택 전), 지하 층수 98.8%, 경사·상대 고도 상관 −0.015
  // (최종 검토 C3·C12: 조건(강우 60mm 고정)을 밝히고 "칸"은 구·호우 칸 뜻으로만)
  const shown = unfolded(last).replace(/<[^>]+>/g, ' ');
  for (const n of ['0.670', '0.702', '구·호우 칸 14개 중 13개', '98.8%', '−0.015', '강우 60mm 고정', '설정 선택 전 단계 값']) assert.ok(shown.includes(n), n);
  assert.doesNotMatch(shown, /14칸 중 13칸/);
  assert.equal(S7_VARS[6][1], '조정 때 추가 · 2020–24년 교차검증(강우 60mm 고정)의 구·호우 칸 안 맞힐 확률(AUC) 평균 0.670 → 0.702'
    + '(구·호우 칸 14개 중 13개에서 높아짐, 설정 선택 전 단계 값)');
  // 최종 검토 C20·C21: 지하 층수는 "정보 거의 없음", 출발점은 공개 README의 패널 이름(필지 × 사건 패널, scripts/panel)
  assert.ok(S7_VARS_LEAD[1].includes('98.8%가 지하 1층 → 정보 거의 없음') && S7_VARS_LEAD[1].endsWith('2010·2011년 침수흔적 거리 추가'));
  assert.ok(S7_VARS_LEAD[0].startsWith('출발점: 필지 × 사건 패널(scripts/panel)의 물리 조건(강우·지형) + 건물 변수 구성'));
  assert.ok(readPublic('README.md').includes('`scripts/panel/01_*.py`–`05_*.py`가 필지 × 사건 패널을 만듭니다'));
  for (const t of [...S7_VARS_LEAD, ...S7_VARS.flat()]) assert.doesNotMatch(t, /논문/, t);
  assert.deepEqual([...S7_VARS_LIMITS], ['변수 묶음 = 문헌 체계 검토가 아니라 패널 설계와 교차검증 성능으로 정함',
    '2010·2011년 침수흔적 거리 추가와 모형 비교에 같은 교차검증 사용']);
  assert.ok(unfolded(last).includes(`<p class="guide-label">한계</p><ul>${S7_VARS_LIMITS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`));
  // 모든 줄: 명사형 개조식, 내부 약어 없음(펼친 li·h2·p와 dt·dd 글자 포함)
  const lines = [...S7_VARS_LEAD, ...S7_VARS.flat(), ...S7_VARS_LIMITS, ...visibleLines(last), ...shownBits(last)];
  assert.ok(lines.length >= 7 * 2 + 2);
  for (const t of lines) {
    assert.ok(isSlideLine(t), t);
    assert.doesNotMatch(t, CODE_RE, t);
  }
  // 출처 표시: ⑧ 참고문헌으로 가는 같은 창 링크(data-goto) 두 개뿐, 상대 고도 줄 = FABDEM(Hawker et al., 2022), 경사 줄 = Horn(1981)
  assert.deepEqual([...last.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]), [
    '<a href="#s10" data-goto="s10">⑧ Hawker et al., 2022</a>', '<a href="#s10" data-goto="s10">⑧ Horn, 1981</a>']);
  assert.match(last, /<dt>상대 고도<\/dt><dd>[^<]*FABDEM[^<]* · <a href="#s10" data-goto="s10">⑧ Hawker et al., 2022<\/a><\/dd>/);
  assert.match(last, /<dt>경사<\/dt><dd>[^<]*Horn[^<]* · <a href="#s10" data-goto="s10">⑧ Horn, 1981<\/a><\/dd>/);
  const refs = REF_GROUPS.flatMap((g) => g.refs);
  for (const [a, y] of [['Hawker, L.', '2022'], ['Horn, B. K. P.', '1981']]) {
    assert.ok(refs.some((r) => r.authors[0] === a && r.year === y && r.used), `${a} ${y}`);
  }
  // 수정 1회차(검토 Minor): 줄은 설계 기록(D17·D18 포함)을 쉬운 말로 옮긴 요약이다
  assert.deepEqual(guideOf(last, '보는 법'), ['변수 = 모형 입력 7개, 근거 = 설계 기록(2026년 11월 21–28일) 요약', '⑧ = 참고문헌 절의 해당 출처(같은 창)']);
  // 자료가 없어도 고정 상자로 그린다
  assert.ok(s7Html({}, undefined).includes('<h2>변수 선정 근거</h2>'));
});

// 설명 Task 4(설계 5.3, 계획 우선): ③-6 다음 ③-7 점검 순위 산정 흐름도(flow.js, 담당자 탭 접힌 상자 #s3-how와 같은 단계, 표지만 s7-).
// ③-1–③-6 번호는 그대로. evidence 표가 아니다(smoke #s7 표 수 1 유지). ⑤-7(AI 모형 해석)은 상자로 가는 같은 창 링크
test('s7Html: ③-7 ranking-method flow comes right after ③-6, numbers ③-1–③-6 unchanged', () => {
  const h = s7Html(realS7(), readData('indicators.json'));
  assert.deepEqual([...h.matchAll(/data-slide="(③-\d+)"/g)].map((m) => m[1]), ['③-1', '③-2', '③-3', '③-4', '③-5', '③-6', '③-7']);
  const box = boxWith(h, 'data-slide="③-7"');
  assert.match(box, /^class="slide slide-wide" data-slide="③-7"><header class="slide-head"><span class="slide-no">③-7<\/span><h2>점검 순위 산정 방법<\/h2>/);
  assert.ok(h.split('<article class="slide').at(-1).startsWith(' slide-wide" data-slide="③-7"')); // 마지막 상자
  assert.ok(box.includes(`<div class="slide-body">${flowHtml('s7')}`)); // 본문 맨 앞 = 흐름도
  assert.equal(count(h, 'data-flow-step="s7-'), 6);
  assert.equal(count(h, 'data-flow-step="s3-'), 0);
  assert.ok(!box.includes('data-ev='));
  assert.equal(count(h, 'data-ev="s7"'), 1);
  // 보는 법 줄(S7_FLOW_READ), 관련 상자 줄: ③-6은 바로 위 상자(같은 절이라 글자로), ⑤-7은 그 상자로 가는 링크(main.js data-goto-slide)
  assert.deepEqual(guideOf(box, '보는 법'), S7_FLOW_READ.map(esc));
  assert.ok(S7_FLOW_READ.length >= 1);
  assert.deepEqual([...box.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]),
    ['<a href="#s5" data-goto="s5" data-goto-slide="⑤-7">⑤-7 AI 모형 해석</a>']);
  assert.ok(boxWith(s5Html(realS5()), 'data-slide="⑤-7"').includes('<h2>AI 모형 해석</h2>')); // 링크 이름 = 실제 상자 제목
  assert.ok(unfolded(box).includes('③-6 변수 선정 근거'));
  // 펼친 글자 모두 명사형 개조식(isFormalLine), 내부 용어 없음
  const shown = [...S7_FLOW_READ, ...visibleLines(box), ...shownBits(box)];
  assert.ok(shown.length >= 6 + 7);
  for (const t of shown) {
    assert.ok(isFormalLine(t), t);
    assert.doesNotMatch(t, INTERNAL_RE, t);
  }
  // 자료가 없어도 고정 상자로 그린다
  assert.equal(count(s7Html({}, undefined), 'data-flow-step="s7-'), 6);
});

// Task 6 재검토(Important, 범위 밖 지적): ④ 핵심 MAUP 줄은 노트북 02 출력 그대로 한정한다. 원 포착률은 18개 비교 모두 100m 구역이 높지만
// 실제 기록 기준 상한도 100m 구역이 높아 무작위 보정 상한 대비로는 11/18(섞임) → 어느 단위가 낫다고 단정하지 않는다(수업 대응 R4 우수 행과 같은 뜻)
test('④ MAUP key line and implication 2 keep the notebook 02 qualifier (raw 18/18, ceiling-adjusted 11/18, mixed)', () => {
  assert.match(S8_MAUP, /같은 사건·입력·순위 18개 비교 모두 100m 구역이 동보다 높음/);
  assert.match(S8_MAUP, /무작위 보정 상한 대비 비율로는 100m 구역이 높은 경우 18개 중 11개\(섞임/);
  assert.match(S8_MAUP, /18개 중 11개\(섞임, 노트북 02\) → 어느 단위가 낫다고 단정하지 않음$/);
  // 수정 1회차(검토 Important): 100m 단위 선택의 기록된 근거는 설계 v4 0장 표 서비스 단위 행(2022 겹밖 상한·단위 안 모형 대 지수 비교)이다.
  // 2025 비교가 섞인 18개 비교 뒤에 "원 포착률 기준 선택"을 두면 2025 시험이 단위를 고른 것처럼 읽힌다(설계 v3 E2: 2025는 모형 선택에 쓰지 않음)
  for (const t of [S8_MAUP, IMPLICATIONS[1]]) assert.doesNotMatch(t, /원 포착률|기준 선택/, t);
  assert.doesNotMatch(S8_MAUP, /순위의 근거|더 많이 포착|순위 산출/);
  assert.ok(isSlideLine(S8_MAUP) && !CODE_RE.test(S8_MAUP));
  assert.ok(boxWith(s8Html({ e6: readData('evidence/e6.json') }), 'slide-key').includes(esc(S8_MAUP)));
  // ⑦ 시사점 2(README 시사점 2와 같은 문장)의 단위 결정에는 상한 대비 단위 비교가 섞인다는 한정어(최종 검토 C5: 상위 5% 한정어를 같은 괄호에)
  assert.match(IMPLICATIONS[1], /→ 100m 구역 순위 산출\(상위 5%는 이력 순서가 앞섬, 상한 대비 단위 비교는 섞임\)$/);
  const nb = readFileSync(new URL('../../notebooks/02_indicators_spatial.ipynb', import.meta.url), 'utf8');
  assert.ok(nb.includes('같은 사건·입력·순위에서 100m 칸의 포착률이 동보다 높은 경우: 18/18'));
  assert.ok(nb.includes('무작위 보정 비율이 100m 칸에서 더 높은 경우: 11/18'));
});

test('s8Html: limit, key, technique, MAUP, residual and LISA boxes with four evidence tables and computed guides', () => {
  const e6 = readData('evidence/e6.json');
  const h = s8Html({ e6 });
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 6);
  assert.equal(count(h, 'data-ev="s8"'), 4);
  assert.equal(count(h, 'data-ev='), 4);
  const at = [S8_LIMITS[0], S8_MAUP, S8_LISA, CRS_TEXT, '점-폴리곤 공간조인', 'data-table="maup"', 'assets/fig/e6_maup.png',
    '이 표(AI 모형) 4개 비교 모두 100m 구역 포착률이 동보다 높음', 'assets/fig/e6_resid.png', 'data-table="resid_class"', 'Moran&#39;s I) 0.084',
    '51개 동: 과소 예측 15', 'assets/fig/e6_lisa.png', 'data-table="lisa_resid"', '49개 동: 높음-높음 6'].map((s) => pos(h, s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.ok(h.includes('예보 9개 구 합계(기록 가중, 계산에 든 구 8개)'));
  assert.ok(!/섬 \d+개/.test(h));
  assert.ok(!h.includes(PLACEHOLDER));
});

test('④-3·④-4 interpretation lines match the grade tables', () => {
  const e6 = readData('evidence/e6.json');
  const rows = (id) => e6.tables.find((t) => t.id === id).rows;
  const of = (id, cls) => rows(id).filter((r) => r.class === cls);
  const under = of('resid_class', '과소 예측'); const over = of('resid_class', '과대 예측'); const hh = of('lisa_resid', '높음-높음');
  assert.deepEqual([under.length, under.filter((r) => r.gu === '은평구').length, over.length, over.filter((r) => r.gu === '은평구').length], [15, 8, 9, 4]);
  assert.deepEqual(hh.map((r) => `${r.gu} ${r.dong}`), ['은평구 응암1동', '은평구 응암2동', '은평구 신사1동', '은평구 신사2동', '은평구 증산동', '서대문구 북가좌2동']);
  assert.ok(hh.every((r) => under.some((u) => u.gu === r.gu && u.dong === r.dong)));
  assert.ok(e6.note.includes('p 0.062'));
  const h = s8Html({ e6 });
  for (const t of [...S8_RESID_MEAN, S8_LISA_MEAN]) { assert.ok(isFormalLine(t), t); assert.ok(h.includes(`<li>${esc(t)}</li>`), t); }
  assert.ok(!s8Html({}).includes(S8_LISA_MEAN));
});

// 최종 감사(12-13) outcome-4: ④ 핵심 Moran 줄에 통계량·순열 p·대상 동 수(e6 주석과 같은 값). "(Moran's I)" 바로 뒤에 수치를 붙이지 않는다(위 순서 시험)
test('④ key Moran line carries the statistic, permutation p and the dong count of the e6 note', () => {
  const note = readData('evidence/e6.json').note;
  assert.ok(note.includes("Moran's I 0.084(순열 999회 p 0.062)") && note.includes('동 49개(섬 2개 제외)'));
  assert.ok(S8_LISA.includes('통계량 0.084 · 순열 999회 p 0.062 · 대상 49개 동(이웃 없는 동 2개 제외)'));
  assert.ok(!S8_LISA.includes("(Moran's I) 0.084"));
});

test('s5Html: limit, key, terms, design, CV, 2025 matrix, capture, curves, history, SHAP and repeat boxes; tables and folds kept', () => {
  const docs = realS5();
  const h = s5Html(docs);
  assert.ok(h.startsWith(LIMIT_START));
  assert.equal(count(h, '<article class="slide'), 11); // 화면 v3 Task 5: 핵심 결과 다음 "용어" 상자
  assert.equal(S5_TABLE_COUNT, 10);
  assert.equal(count(h, 'data-ev="s5"'), S5_TABLE_COUNT);
  assert.equal(count(h, 'data-ev='), S5_TABLE_COUNT);
  // 용어 상자: 셋째 상자, 번호 없음, 핵심 8줄(설계 6.7 ⑤ 용어 상자)
  const boxes = h.split('<article ').slice(1);
  assert.match(boxes[2], /<h2>용어<\/h2>/);
  assert.ok(!boxes[2].includes('data-slide='));
  assert.equal(S5_TERMS.length, 8);
  assert.deepEqual(S5_TERMS.map((t) => t.split(' = ')[0]), ['AI 모형', '기준 통계 모형', '경사 지수', '경사·흔적 거리 지수', '2020–24 기록 이력',
    '맞힐 확률(AUC)', '포착률', '점수 기여도(SHAP)']);
  for (const t of S5_TERMS) assert.ok(boxes[2].includes(`<li>${esc(t)}</li>`), t);
  const at = [S5_LIMITS[0], S5_KEYS[0], S5_KEYS[4], S5_TERMS[0], S5_TERMS[7], S5_DESIGN_ITEMS[0][1], 'data-table="strata_auc_60"', 'data-table="event_out"',
    S5_EVENT_ITEMS[0], 'data-table="capture_2022_summary"', S5_H2024, S5_GRID, 'class="ev-matrix"', noteLabel(claimText(docs.e1, 'dong_a_random')),
    '100m 구역 · 2025.8.13 실제 강우: 더 많이 찾음 3/3', 'data-table="capture_cell"', 'data-table="capture_dong"', 'data-table="by_gu"',
    '포착 곡선 면적 최고 · 2025년 실제 강우: 합계 경사 지수', 'class="ev-curves"', S5_HIST[0], 'data-table="parcel_2025"',
    '서울 전체 맞힐 확률(AUC): AI 모형 0.945, 강우만 0.936', 'assets/fig/e3_shap_main.png',
    'data-table="shap_abs_mean"', 'data-table="perm_importance"', '정적 조건 사이 상호작용 몫은 34%', '예측을 가장 크게 움직인 묶음',
    'data-table="e4_repeat"', '60mm 이상: 2022년 기록 있음 27.5%'].map((s) => pos(h, s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  for (const s of sentences(claimText(docs.e2, 'selection'))) assert.ok(h.includes(`<li>${esc(noteLabel(s))}</li>`), s); // 선택 판정(자료 주석, 문장마다 화면 문장 한 줄)
  // 판정 문장 12개(접힘): 문장마다 화면 문장(후속 수정 G5: 순위 코드·입력 꼬리표·p_perm 없이), 원문은 보이지 않는다
  for (const c of docs.e1.claims) {
    assert.ok(Object.hasOwn(NOTE_LABELS, c.text), c.id);
    assert.ok(h.includes(`<li>${esc(noteLabel(c.text))}</li>`) && !h.includes(`<li>${esc(c.text)}</li>`), c.id);
  }
  assert.ok(h.includes('<summary>판정 문장 12개</summary>'));
  assert.equal(count(h, 'class="ev-matrix"'), 1);
  assert.equal(count(h, '<details class="ev-claims-raw">'), 1);
  assert.equal(count(h, '<details class="ev-fold">'), 6);
  assert.deepEqual([...unfolded(h).matchAll(/data-table="([^"]+)"/g)].map((m) => m[1]), ['strata_auc_60', 'capture_cell', 'shap_abs_mean', 'e4_repeat']);
  for (const t of PIVOT_READ) assert.ok(h.includes(esc(t)), t);
  // 개편 전 펼쳐 보이던 e3 주석의 단서(강우 곡선만 정확한 주효과)는 접힘 밖 해설에도 남는다(최종 검토 판단 보류 → 판정)
  assert.ok(unfolded(h).includes('강우 곡선만 정확한 주효과'));
  assert.equal(count(h, 'class="ev-curve"'), 4);
  assert.equal(count(h, 'class="ev-diag"'), 4);
  assert.equal(count(h, 'data-series='), 20);
  assert.equal(count(h, 'class="ev-legend"'), 1);
  const g1 = h.match(/data-curve="cell_a_pooled9"[\s\S]*?<path class="ev-line s1"[^>]* d="([^"]+)"/)[1];
  assert.equal(count(g1, 'L'), 20);
  assert.ok(!h.includes(PLACEHOLDER));
  // 최종 검토 B4: 표가 반쪽 상자보다 넓은 ⑤-6(접힌 필지 지표 표)·⑤-8(반복 침수 표)은 넓은 상자
  for (const no of ['⑤-6', '⑤-8']) assert.match(h, new RegExp(`<article class="slide slide-wide" data-slide="${no}">`), no);
});

test('s9Html: limit, key, ratio, invariance, aggregation, rain-rate, forecast-input and link boxes', () => {
  const docs = realS9();
  const h = s9Html(docs);
  assert.ok(h.startsWith(LIMIT_START));
  // 예보 Task 6: ⑥-4 강우 구간별 과거 기록 비율 상자(+1). 예보 Task 7: ⑥-5 기상청 예보 입력 상자(+1, 표 없음), 링크 상자는 ⑥-6
  assert.equal(count(h, '<article class="slide'), 8);
  assert.equal(count(h, 'data-ev="s9"'), 4);
  assert.equal(count(h, 'data-ev='), 4);
  const sentence = rainRatioText(tableOf('e7', 'rain_ratio'));
  const at = [S9_LIMITS[0], sentence, S9_MEANING[0], S9_DONG, S9_CELL, 'data-table="rain_ratio"', '강우가 늘어도 지수 중앙값이 줄지 않음',
    'data-table="uniform_invariance"', '최솟값 0.9976', 'data-table="agg3"', '집계 방식·지표마다 최고 순위 방식이 다름',
    'data-slide="⑥-4"', 'data-table="rain_rate"', 'data-slide="⑥-5"', '<h2>기상청 예보 입력</h2>', S9_FORECAST.limit[2], 'data-slide="⑥-6"',
    ...S9_LINKS.map((l) => `<a href="${l.hash}">${l.text}</a>`)].map((s) => pos(h, s));
  assert.ok(at.every((i) => i >= 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  // 최종 검토 C6·C15: ⑥ 핵심의 동 단위 줄은 2022년 집계(13개 구 평균)와 반대인 남부 6개 구를, 100m 구역 줄은 집계마다 다른 방향을 적는다.
  // 수치는 e1 summary(2025, 100m 상위 10%)·e2 capture_2022_summary(2022 구 평균)에서 확인한다
  const e1rows = tableOf('e1', 'summary').rows;
  const cap10 = (scope, inp) => e1rows.find((r) => r.scope === scope && r.unit === '100m 칸' && r.ranker === 'G1' && r.input.startsWith(`(${inp})`)).cap10.toFixed(3);
  assert.deepEqual(['예보 9개 구 합계(기록 가중)', '예보 9개 구 평균', '은평구 제외 합계(기록 가중)'].map((s) => [cap10(s, 'b'), cap10(s, 'a')]),
    [['0.263', '0.302'], ['0.279', '0.205'], ['0.440', '0.227']]);
  const dongA = (scope, inp) => e1rows.find((r) => r.scope === scope && r.unit === '동' && r.ranker === 'G1' && r.input.startsWith(`(${inp})`)).aucc;
  for (const s of ['예보 9개 구 합계(기록 가중)', '예보 9개 구 평균', '은평구 제외 합계(기록 가중)']) assert.ok(dongA(s, 'b') > dongA(s, 'a'), s);
  const e2rows = tableOf('e2', 'capture_2022_summary').rows;
  const r22 = (regime, unit, mode) => e2rows.find((r) => r.regime === regime && r.unit === unit && r.rain_mode === mode && r.model === 'G1');
  assert.deepEqual([r22('전체', '100m 칸', '실제 강우').cap10, r22('전체', '100m 칸', '60mm 고정').cap10].map((x) => x.toFixed(3)), ['0.228', '0.235']);
  assert.equal(r22('전체', '동', '실제 강우').n_gu, 13);
  assert.ok(r22('전체', '동', '실제 강우').aucc > r22('전체', '동', '60mm 고정').aucc);
  const south = '가구 신청 기록 구(남부 6개 구)';
  assert.deepEqual([r22(south, '동', '실제 강우').aucc, r22(south, '동', '60mm 고정').aucc].map((x) => x.toFixed(3)), ['0.582', '0.598']);
  assert.equal(S9_DONG, '동 단위: 실제 강우를 넣은 순위가 2022년(13개 구 평균)·2025년 모두 균일 강우보다 많이 찾음 · 2022년 남부 6개 구(가구 신청 기록)는 반대'
    + '(포착 곡선 면적 실제 강우 0.582 < 균일 0.598)');
  assert.equal(S9_CELL, '100m 구역: 실제 강우 순위가 균일 강우보다 많이 찾는지는 집계에 따라 다름(상위 10% · 2025년 합계 0.263 < 0.302, '
    + '평균 0.279 > 0.205, 은평구 제외 0.440 > 0.227 · 2022년 구 평균 0.228 < 0.235)');
  assert.ok(boxWith(h, 'slide-key').includes(esc(S9_CELL)));
  assert.equal(count(h, '<ul class="ev-keys">'), 1);
  const agg = h.slice(h.indexOf('data-table="agg3"'), h.indexOf('</table>', h.indexOf('data-table="agg3"')));
  assert.equal(count(agg, '<tr>'), 16);
  assert.deepEqual([...agg.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]),
    ['범위', '순위 방식', '60mm 균일 상위 10%', '60mm 균일 포착 곡선 면적', '실제 강우 상위 10%', '실제 강우 포착 곡선 면적']);
  assert.equal(count(agg, '<td class="num">'), 60);
  const t = s9AggTable(tableOf('e1', 'summary'));
  const l1 = t.rows.find((r) => r.scope === '예보 9개 구 평균(계산에 든 구 8개)' && r.ranker === 'L1');
  assert.deepEqual([l1.a_cap10, l1.b_cap10], [0.2627, 0.3315]);
  assert.ok(agg.includes('<td class="num">0.440</td>'));
  assert.equal(count(h, '<a href="#s3/'), 3);
  assert.ok(!h.includes('data-goto'));
  assert.ok(!h.includes(PLACEHOLDER));
  assert.deepEqual(S9_LINKS.map((l) => l.hash), ['#s3/gu=11380/rain=p2025/budget=10/view=risk_gu',
    '#s3/gu=11380/rain=p2022/budget=10/view=risk_gu', '#s3/gu=11380/rain=storm:37.6176,126.9227,90,3/budget=10/view=risk_gu']);
  const meta = readData('meta.json');
  for (const { hash } of S9_LINKS) assert.equal(toHash(parseHash(hash, meta)), hash);
});

// 예보 Task 6: ⑥-4 강우 구간별 과거 기록 비율(web/data/rain_rate.json, scripts/course/c14_rain_rate.py). 표 = 구간 7행 ×
// (시간당 최대 강우, 반지하 주택 수, 기록 수, 기록 비율 %, 2022년 비중 %). 기록 수 1–4 칸은 "1–4", 2차 가림 칸(계약 값 "가림")은 "비공개"이고
// 두 칸의 비율은 빈 칸이다. 보는 법·의미·한계 줄은 명사형(isSlideLine)·약어 없음이고, 숫자(연도·비율·97.6%)는 생성 파일에서 온다
test('s9 ⑥-4 rain-rate box: one row per bin, masked cells, slide-style lines whose numbers come from rain_rate.json', () => {
  const doc = readData('rain_rate.json');
  const h = s9Html(realS9());
  const box = boxWith(h, 'data-slide="⑥-4"');
  assert.match(box, /^class="slide" data-slide="⑥-4"><header class="slide-head"><span class="slide-no">⑥-4<\/span><h2>강우 구간별 과거 기록 비율<\/h2>/);
  assert.equal(count(box, 'data-ev="s9"'), 1);
  assert.ok(boxWith(h, 'data-slide="⑥-6"').includes('<h2>담당자 탭에서 보기</h2>'));
  const t = rainRateTable(doc);
  assert.equal(t.id, 'rain_rate');
  assert.equal(t.title, '시간당 최대 강우 구간별 반지하 주택 침수 기록 비율(2020–2024년 학습 자료)');
  // 사용자 지시(12-12): 연도는 기간 표기(최소–최대년), 한 해면 그 해, 없으면 연도 없이
  const titleOf = (years) => rainRateTable({ ...doc, years }).title;
  assert.equal(titleOf([2023, 2020]), '시간당 최대 강우 구간별 반지하 주택 침수 기록 비율(2020–2023년 학습 자료)');
  assert.equal(titleOf([2022]), '시간당 최대 강우 구간별 반지하 주택 침수 기록 비율(2022년 학습 자료)');
  assert.equal(titleOf([]), '시간당 최대 강우 구간별 반지하 주택 침수 기록 비율(학습 자료)');
  assert.deepEqual(t.columns.map((c) => c.label), ['시간당 최대 강우', '반지하 주택 수(호우별)', '기록 수', '기록 비율(%)', '2022년 비중(%)']);
  assert.deepEqual(t.rows.map((r) => r.bin), ['20mm 미만', '20–30mm', '30–40mm', '40–50mm', '50–60mm', '60–80mm', '80mm 이상']);
  const table = box.slice(box.indexOf('<table'), box.indexOf('</table>'));
  assert.equal(count(table, '<tr>'), 8);
  doc.bins.forEach((b, i) => {
    const r = t.rows[i];
    assert.equal(r.n, b.n, r.bin);
    assert.equal(r.k, b.k === '1–4' ? '1–4' : typeof b.k === 'string' ? '비공개' : b.k, r.bin);
    assert.equal(r.rate, typeof b.rate_max === 'number' ? `${ratePctMax(b.rate_max)} 이하` : b.rate === null ? null : b.rate * 100, r.bin);
    assert.equal(r.share2022, b.share2022 === null ? null : b.share2022 * 100, r.bin);
  });
  // 실제 자료: 20–30mm 기록 수 1–4(1차 가림), 합계에서 되살아나지 않게 다음으로 작은 30–40mm를 비공개(2차 가림).
  // 1–4 칸의 비율은 빈 칸, 비공개 칸은 공개 합계로 구한 상한만(수정 1회차 Ruling 20: (43 − 1) ÷ 251,150 → 0.017% 이하)
  assert.deepEqual(doc.bins.slice(1, 3).map((b) => b.k), ['1–4', '가림']);
  assert.ok(table.includes('<td>1–4</td><td></td><td></td>') && table.includes('<td>비공개</td><td>0.017 이하</td><td></td>'));
  assert.ok(!table.includes('가림'));
  // 해설: 보는 법·의미·한계(한계는 상자 안 세 번째 줄)
  const read = guideOf(box, '보는 법');
  const mean = guideOf(box, '의미');
  const limit = guideOf(box, '한계');
  assert.deepEqual(read, rainRateRead(doc).map(esc));
  assert.deepEqual(mean, rainRateMean(doc).map(esc));
  assert.deepEqual(limit, rainRateLimits(doc).map(esc));
  assert.ok(box.indexOf('guide-label">의미<') < box.indexOf('guide-label">한계<'));
  for (const x of [...rainRateRead(doc), ...rainRateMean(doc), ...rainRateLimits(doc), t.title, ...t.columns.map((c) => c.label)]) {
    assert.ok(isSlideLine(x), x);
    assert.ok(!CODE_RE.test(x), x);
  }
  assert.deepEqual(rainRateRead(doc), [
    '구간 = 호우 때 반지하 주택이 겪은 시간당 최대 강우(mm), 경계값은 위 구간에 포함',
    '반지하 주택 수 = 호우마다 센 수(같은 주택이 여러 호우에 들어감), 기록 비율 = 기록 수 ÷ 반지하 주택 수',
    '2022년 비중 = 그 구간 기록 중 2022년 호우 기록의 비율',
    '기록 수 1–4 = 공개 규칙으로 가린 값(비율 생략), 비공개 = 1–4 구간이 합계로 드러나지 않게 함께 가린 값(비율은 공개 합계로 구한 상한만 표시)',
    '20mm 미만 = 학습 호우에 이 강우를 겪은 반지하 주택 없음(비율 없음)',
    '담당자 탭 강도 안내 = 예보·예보 가정에서 구를 덮는 예보 격자 최대 강우가 든 구간의 이 표 값',
  ]);
  // 의미의 수치 = 생성 파일의 공개 구간 비율(40–50mm 0.0737% → 80mm 이상 12.648%, 표기 유효숫자 2자리·소수 1자리)
  assert.deepEqual(rainRateMean(doc), [
    '기록 비율 = 강우 구간이 높을수록 커짐(공개 구간 40–50mm 0.074% → 80mm 이상 12.6%)',
    '80mm 이상 구간 기록의 100%가 2022년',
  ]);
  assert.equal(doc.bins[3].rate, 0.000737);
  assert.equal(doc.bins[6].share2022, 1);
  // 한계의 97.6% = 생성 파일 share2022_all(전체 학습 기록 중 2022년), ⑦ 한계 3과 같은 값
  const all = Math.round(doc.share2022_all * 1000) / 10;
  assert.equal(all, 97.6);
  assert.ok(LIMITS.includes(`학습한 침수 기록의 ${all}%가 2022년 한 사건에서 발생`));
  assert.deepEqual(rainRateLimits(doc), [
    '학습 기록의 97.6%가 2022년 한 사건 → 비율은 그 한 사건의 영향을 크게 받음',
    '기록 = 피해 신청·조사 위치, 실제 침수 전체가 아님',
    '기록 비율 = 과거 기록의 빈도, 앞으로의 침수 확률이 아님',
  ]);
  // 자료가 오르내리면 그렇게 적고, 1–4·비공개·빈 구간이 없으면 그 보는 법 줄도 없다
  const flat = { years: [2020], share2022_all: 0.5, bins: [{ lo: null, hi: 20, n: 10, k: 0, rate: 0, share2022: null },
    { lo: 20, hi: null, n: 100, k: 50, rate: 0.5, share2022: 0.2 }, { lo: 20, hi: null, n: 100, k: 10, rate: 0.1, share2022: 0.5 }] };
  assert.equal(rainRateMean(flat)[0], '기록 비율 = 강우 구간에 따라 오르내림(공개 구간 20mm 미만 0% → 20mm 이상 10%)');
  assert.equal(rainRateRead(flat).length, 4);
  // 계약 밖 기록 수(정수 1–4, 다른 글자)는 비공개로, 그 칸 비율은 빈 칸으로(가림 쪽으로 실패)
  const bad = rainRateTable({ years: [2020], bins: [{ lo: null, hi: 20, n: 9, k: 3, rate: 0.333, share2022: 0, rate_max: 0.5 }, { lo: 20, hi: null, n: 9, k: 'x', rate: 0.1, share2022: 1 }] });
  assert.deepEqual(bad.rows.map((r) => [r.k, r.rate, r.share2022]), [['비공개', null, null], ['비공개', null, null]]);
  // 상한은 2차 가림 칸(계약 값 "가림")에만 보인다. 상한이 없는 가림 칸은 빈 칸, 공개 칸에 상한이 붙어 와도 점 값만
  const sec = rainRateTable({ years: [2020], bins: [{ lo: null, hi: 20, n: 1000, k: '가림', rate: null, share2022: null },
    { lo: 20, hi: null, n: 1000, k: 50, rate: 0.05, share2022: 0.5, rate_max: 0.9 }] });
  assert.deepEqual(sec.rows.map((r) => r.rate), [null, 5]);
  assert.equal(rainRateRead({ bins: [{ lo: null, hi: 20, n: 9, k: '1–4' }, { lo: 20, hi: null, n: 9, k: '가림' }] })[3],
    '기록 수 1–4 = 공개 규칙으로 가린 값(비율 생략), 비공개 = 1–4 구간이 합계로 드러나지 않게 함께 가린 값(비율 생략)');
  assert.equal(rainRateTable(undefined), null);
  assert.deepEqual([rainRateRead(undefined), rainRateMean(undefined), rainRateLimits(undefined)], [[], [], []]);
});

// 예보 Task 7(설계 6.4 ⑥ "기상청 예보 입력"): 작동 방식(본문) + 보는 법·의미 + 한계 3줄(5km·1시간 누적 예보와 학습 강우(강우량계 60분 최대)의
// 정의 차이 / 30mm 이상 구간을 40·60으로 바꿈 / 3일 뒤는 정량 없음). 고정 문장이라 자료가 없어도 그린다. 표가 없어 data-ev가 없다
// (smoke #s9 표 4개 그대로). 숫자(격자 32개·묶음 16개·발표 시각·권고 경계와 제안 범위·구간 변환값)는 코드 상수와 맞춘다
const FIELD_OR_TOKEN = /\b(PCP|TMP|nx|ny|base_?time|base_?date|fcst\w*|h24|fc24|fcall|fx40|fx60|tmFc|regId|rnSt\w*|wf\d\w*|mmById|baseLabel)\b/;
const UNDECIDED = /미정|임시|미확인|준비 중|미구현|확인 필요|예정|추후|TBD|Part 2/;
test('s9 ⑥-5 forecast-input box: how it works, three limits, fixed slide-style text tied to the code constants', () => {
  assert.deepEqual(S9_FORECAST.how, [
    '자료 = 기상청 단기예보(5km 격자 1시간 강수량)·중기예보(4–7일 뒤 강수확률·날씨), 공공데이터포털 · 공공누리 제1유형(출처표시)',
    '받는 길 = 브라우저 → 이 사이트의 서버 함수(Cloudflare Pages Functions) → 기상청 · 인증키는 서버 비밀값에만 있고 화면 코드·응답에 없음',
    '단기예보 = 서울 서비스 구역을 덮는 격자 32개, 하루 8번 발표(02·05·08·11·14·17·20·23시, 발표 10분 뒤 제공) · 서버가 다음 발표까지 저장해 다시 씀',
    '서버가 넘기는 값 = 격자별 최대 1시간 강수량(앞으로 24시간 · 1시간 단위 예보가 있는 약 3일)과 예보 원문 · 중기예보는 4–7일 뒤 오전·오후 강수확률·날씨만',
    '브라우저 계산 = 100m 구역마다 격자 중심 32개에서 거리 제곱 역가중 보간 → 미리 계산한 강우별 값으로 구역 순위·점검 단계 다시 매김',
    '권고 단계 = 구를 덮는 예보 격자(구 안 100m 구역마다 가장 가까운 격자)의 최대 1시간 강수량 30mm 이상 사전 연락 권고(점검 범위 상위 10% 제안),'
      + ' 50mm 이상 사전 점검·연락 권고(상위 20% 제안) · 경계 30·50mm = 기상청 예보 구간 경계 · 제안 범위는 단추로만 적용',
    '예보를 받지 못하면 = 실패 안내 한 줄과 강우 미적용 순위, 다른 시나리오는 그대로',
  ]);
  // 최종 수정 G7: "강수확률"은 담당자 탭 4–7일 뒤 상자의 "비 올 가능성"과 같은 값임을 한 줄로.
  // 12-13: 담당자 탭 메뉴 이름·순서(기본 = 앞으로 3일)를 그대로 옮긴다(SCENARIO_OPTIONS와 같은 글자)
  assert.deepEqual(S9_FORECAST.read, ['담당자 탭 강우 시나리오 = 기상청 예보 앞으로 3일(4–7일은 비 올 가능성) · 기상청 예보 앞으로 24시간 · 예보 가정(시연) 이틀 뒤 시간당 40·60mm',
    '강수확률 = 담당자 탭 "4–7일 뒤 비 올 가능성·날씨" 상자의 비 올 가능성(%)과 같은 값']);
  for (const [key, name] of SCENARIO_OPTIONS.filter(([k]) => k === 'fcall' || k === 'fc24')) assert.ok(S9_FORECAST.read[0].includes(name), key);
  assert.doesNotMatch(S9_FORECAST.read[0], /일주일/);
  for (const t of [...S9_FORECAST.how, ...S9_FORECAST.read, ...S9_FORECAST.limit]) assert.doesNotMatch(t, /4–7일째/, t);
  // 최종 수정 G4: 바닥글 자료 출처에 기상청
  assert.ok(readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8').includes('<li>기상청 단기·중기예보(공공데이터포털)</li>'));
  assert.deepEqual(S9_FORECAST.mean, [
    '예보를 넣은 순위 = 예보 강우에서의 점검 순서, 침수 예측 확률 아님',
    '예보 격자 5km → 구 안 강우 차이는 작고 구 사이 차이가 큼 · 서울 전체 같은 비(예보 가정)는 구 안 순서가 거의 그대로, 바뀌는 것은 권고 단계·제안 점검 범위·강도 안내',
  ]);
  assert.deepEqual(S9_FORECAST.limit, [
    '정의 차이: 예보 = 5km 격자의 1시간 누적 강수량, 학습 강우 = 강우량계 10분 자료로 구한 60분 최대 → 같은 숫자라도 같은 비가 아님',
    '기상청 예보는 30mm 이상을 두 구간(30.0~50.0mm, 50.0mm 이상)으로만 줌 → 계산에는 각각 40mm·60mm로 바꿔 넣음(담당자 탭에 예보 원문 함께 표시)',
    '1시간 단위 예보는 약 3일까지 → 4–7일 뒤는 강수확률·날씨만 참고, 정량 예보 없음',
  ]);
  // 문장의 숫자 = 코드 상수: 격자 32개(kma_grids.json, 서버 묶음 16개 × 2), 권고 단계 경계·제안 범위(forecast.actionLevel), 구간 변환값(kma.parsePcp)
  assert.equal(readData('kma_grids.json').grids.length, 32);
  assert.deepEqual([PARTS, FORECAST_PARTS], [16, 16]);
  assert.deepEqual([29.9, 30, 49.9, 50].map((mm) => { const a = actionLevel(mm); return [a.label, a.budget]; }),
    [['평상', null], ['사전 연락 권고', 0.1], ['사전 연락 권고', 0.1], ['사전 점검·연락 권고', 0.2]]);
  assert.deepEqual(['30.0~50.0mm', '50.0mm 이상'].map(parsePcp), [40, 60]);
  // 상자: ⑥-4 다음, 링크 상자(⑥-6) 앞. 본문 = 작동 방식 목록, 해설 = 보는 법·의미·한계(한계 3줄)
  for (const h of [s9Html(realS9()), s9Html({})]) {
    const box = boxWith(h, 'data-slide="⑥-5"');
    assert.match(box, /^class="slide" data-slide="⑥-5"><header class="slide-head"><span class="slide-no">⑥-5<\/span><h2>기상청 예보 입력<\/h2>/);
    assert.ok(box.includes(`<div class="slide-body"><ul class="ev-lines">${S9_FORECAST.how.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`));
    assert.deepEqual(guideOf(box, '보는 법'), S9_FORECAST.read.map(esc));
    assert.deepEqual(guideOf(box, '의미'), S9_FORECAST.mean.map(esc));
    assert.deepEqual(guideOf(box, '한계'), S9_FORECAST.limit.map(esc));
    assert.equal(count(box, 'data-ev='), 0);
    assert.ok(!box.includes(PLACEHOLDER));
    assert.ok(h.indexOf('data-slide="⑥-4"') < h.indexOf('data-slide="⑥-5"') && h.indexOf('data-slide="⑥-5"') < h.indexOf('data-slide="⑥-6"'));
  }
  // 화면 글자 규칙: 명사형 개조식, 내부 약어·팀 코드·기상청 필드 이름 없음, 미정 꼴 표현 없음
  for (const t of Object.values(S9_FORECAST).flat()) {
    assert.ok(isSlideLine(t), t);
    for (const rx of [CODE_RE, INTERNAL_RE, FIELD_OR_TOKEN, UNDECIDED]) assert.doesNotMatch(t, rx, t);
  }
});

test('s6Html: limits box (15) and implications box (3), one data-limit / data-implication per item', () => {
  const h = s6Html();
  assert.equal(count(h, '<article class="slide'), 2);
  assert.equal(count(h, 'data-limit='), 15);
  assert.equal(count(h, 'data-implication='), 3);
  assert.equal(count(h, '<ol'), 2);
  LIMITS.forEach((t, i) => assert.ok(h.includes(`<li data-limit="${i + 1}">${esc(t)}</li>`), t));
  IMPLICATIONS.forEach((t, i) => assert.ok(h.includes(`<li data-implication="${i + 1}">${esc(t)}</li>`), t));
  assert.ok(h.indexOf('data-limit=') < h.indexOf('data-implication='));
});

test('pivotCapture: 15 rows (3 scopes × G1 L1 L0 I1 H2024), (a) and (b) cap05 cap10 cap20 aucc columns for the asked unit', () => {
  const summary = tableOf('e1', 'summary');
  const scopes = ['예보 9개 구 합계(기록 가중)', '예보 9개 구 평균', '은평구 제외 합계(기록 가중)'];
  for (const unit of ['100m 칸', '동']) {
    const p = pivotCapture(summary.rows, unit);
    assert.deepEqual(p.columns.map((c) => c.label), ['범위', '순위 방식', '60mm 균일 상위 5%', '60mm 균일 상위 10%', '60mm 균일 상위 20%',
      '60mm 균일 포착 곡선 면적', '실제 강우 상위 5%', '실제 강우 상위 10%', '실제 강우 상위 20%', '실제 강우 포착 곡선 면적']);
    assert.equal(p.rows.length, 15);
    p.rows.forEach((row, i) => {
      for (const inp of ['a', 'b']) {
        const src = summary.rows.find((r) => r.unit === unit && r.scope === scopes[Math.floor(i / 5)] && r.ranker === row.ranker
          && r.input.startsWith(`(${inp})`));
        for (const m of ['cap05', 'cap10', 'cap20', 'aucc']) assert.equal(row[`${inp}_${m}`], src[m], `${unit} ${i} ${inp}_${m}`);
      }
    });
  }
  const one = pivotCapture([{ scope: 'X', unit: '동', input: '(a) q', ranker: 'G1', n_gu: 3, aucc: 0.5, cap05: 0.1, cap10: 0.2, cap20: 0.3 }], '동', ['X'], ['G1', 'L1']);
  assert.equal(one.rows[0].scope, 'X(계산에 든 구 3개)');
  assert.equal(one.rows[1].a_cap10, null);
  assert.deepEqual(pivotCapture(undefined, '동').rows.length, 15);
});

test('claimMatrix: 12 judgements become 4 unit-input rows × 3 comparisons; a missing id gives null', () => {
  const e1 = readData('evidence/e1.json');
  const m = claimMatrix(e1.claims);
  assert.deepEqual(m.columns.map((c) => c.key), ['row', 'random', 'L0', 'I1']);
  assert.equal(m.rows[0].random, '구별되지 않음 (Z 0.37, p 0.3568)');
  assert.equal(m.rows[2].L0, '구별되지 않음 (높은 구 2 · 낮은 구 3)');
  assert.equal(m.rows[3].I1, '더 많이 찾음 (높은 구 4 · 낮은 구 1)');
  assert.equal(claimMatrix(e1.claims.slice(1)), null);
  assert.equal(claimMatrix(undefined), null);
  assert.equal(matrixCell('형식 밖 문장'), '형식 밖 문장');
});

test('evidence tables flag integer columns (counts, years, gu counts) so the screen formats per column', () => {
  const col = (doc, tid, key) => tableOf(doc, tid).columns.find((c) => c.key === key);
  for (const [doc, tid, key] of [['e1', 'by_gu', 'n_rec'], ['e1', 'summary', 'n_gu'], ['e2', 'strata_auc_60', 'wave'],
    ['e4', 'e4_repeat', 'thr'], ['e5', 'indicator_validity', 'n_dong'], ['e6', 'maup', 'wave'], ['e7', 'rain_ratio', 'r']]) {
    assert.equal(col(doc, tid, key).int, true, `${doc} ${tid} ${key}`);
  }
});

test('missing evidence files show the could-not-load notice in their place; fixed boxes still draw', () => {
  const h7 = s7Html({}, undefined);
  assert.equal(count(h7, 'data-ev='), 0);
  assert.ok(count(h7, PLACEHOLDER) >= 3);
  for (const s of [...S7_LIMITS, ...S7_LQ, TIER_CARD.name, ...S7_KEYS]) assert.ok(h7.includes(esc(s)), s);
  const h8 = s8Html({});
  assert.equal(count(h8, 'data-ev="s8"'), 1);
  assert.ok(h8.includes(PLACEHOLDER));
  for (const s of [...S8_LIMITS, CRS_TEXT, S8_MAUP]) assert.ok(h8.includes(esc(s)), s);
  const h5 = s5Html({});
  assert.equal(count(h5, 'data-ev='), 0);
  assert.equal(count(h5, 'class="ev-curve"'), 0);
  assert.ok(count(h5, PLACEHOLDER) >= 5);
  for (const s of [...S5_LIMITS, ...S5_KEYS, ...S5_DESIGN_ITEMS.map(([, d]) => d), ...S5_EVENT_ITEMS, S5_GRID, S5_H2024, ...S5_HIST]) {
    assert.ok(h5.includes(esc(s)), s);
  }
  const h9 = s9Html({});
  assert.equal(count(h9, 'data-ev='), 0);
  assert.ok(h9.includes(PLACEHOLDER));
  assert.ok(!h9.includes('60mm 값의')); // 표가 없으면 중앙값 줄도 없다
  for (const s of [...S9_LIMITS, S9_DONG, ...S9_MEANING, ...S9_LINKS.map((l) => l.hash)]) assert.ok(h9.includes(esc(s)), s);
});

test('evidence strings are escaped (claims, captions, alt, notes, card text, table cells)', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const card = { id: 'x', name: evil, formula: evil, unit: evil, time: evil, source: evil, interpretation: evil };
  const h7 = s7Html({
    e1: { claims: [{ id: 'dong_a_random', text: evil }, { id: 'dong_b_random', text: evil }] },
    e2: { figures: [{ src: 'assets/fig/e5_flq60.png', alt: evil, caption: evil }] },
    e5: { tables: [{ id: 'indicator_validity', title: evil, columns: [{ key: 'label', label: evil }], rows: [{ label: evil, rho: 0.5 }], note: evil }] },
  }, { cards: [card] });
  const h8 = s8Html({ e6: { note: evil, tables: [{ id: 'resid_class', columns: [], rows: [{ class: evil }] }],
    figures: [{ src: 'assets/fig/e6_maup.png" onload="x', alt: evil, caption: evil }] } });
  const tab = (id) => ({ id, title: evil, columns: [{ key: 'v', label: evil }], rows: [{ v: evil, group: evil, mean_abs: 1, drop_mean: 1 }], note: evil });
  const curve = (id) => ({ id, title: evil, series: [{ label: 'G1', points: Array.from({ length: 21 }, (_, i) => [i / 20, i / 20]) }] });
  const h5 = s5Html({
    e1: { claims: [{ id: 'x', text: evil }], tables: [tab('by_gu'), tab('parcel_2025'),
      { id: 'summary', columns: [], rows: [{ scope: evil, unit: '100m 칸', input: '(a) x', ranker: 'G1', n_gu: 1, cap10: 0.1 }] }],
    curves: ['dong_a_pooled9', 'cell_b_pooled9'].map(curve) },
    e2: { claims: [{ id: 'selection', text: evil }], tables: ['strata_auc_60', 'event_out', 'capture_2022_summary'].map(tab) },
    e3: { note: evil, tables: ['shap_abs_mean', 'perm_importance'].map(tab), figures: [{ src: 'assets/fig/e3_shap_main.png', alt: evil, caption: evil }] },
    e4: { tables: [tab('e4_repeat')] },
  });
  const h9 = s9Html({ e7: { tables: [tab('rain_ratio'), tab('uniform_invariance')] },
    e1: { tables: [{ id: 'summary', rows: [{ scope: evil, unit: '100m 칸', input: '(b) x', ranker: 'G1', cap10: 0.1 }] }] },
    rain_rate: { years: [evil], share2022_all: 0.5, bins: [{ lo: null, hi: 20, n: 5, k: evil, rate: null, share2022: null },
      { lo: 20, hi: null, n: 50, k: 10, rate: 0.2, share2022: 0.5 }] } });
  assert.ok(h9.includes('data-table="rain_rate"') && !h9.includes(`${evil}년`));
  for (const h of [h7, h8, h5, h9]) {
    assert.ok(!h.includes('<img src=x'), h);
    assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;'));
  }
  assert.ok(!h8.includes('" onload="'));
  assert.equal(count(h5, 'data-ev="s5"'), S5_TABLE_COUNT);
  assert.equal(count(h5, 'class="ev-curve"'), 2);
});

// 가짜 절 요소: querySelector('[data-ev-body]')가 innerHTML만 가진 몸체를 돌려준다
function fakeSection(id) {
  const body = { innerHTML: `<p class="placeholder">${PLACEHOLDER}</p>` };
  return { id, body, querySelector: (sel) => (sel === '[data-ev-body]' ? body : null) };
}

function stubFetch(t, respond) {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return respond(String(url));
  };
  t.after(() => { globalThis.fetch = orig; });
  return calls;
}

const json = (doc) => ({ ok: true, status: 200, json: async () => doc });
const status = (code) => ({ ok: false, status: code, json: async () => ({}) });

test('EVIDENCE_SECTIONS lists the sections this module draws', () => assert.deepEqual(EVIDENCE_SECTIONS, ['s7', 's8', 's5', 's9', 's6']));

test('index.html gives every evidence section a [data-ev-body] slot', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  for (const id of EVIDENCE_SECTIONS) {
    const sec = html.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`))[0];
    assert.equal(count(sec, 'data-ev-body'), 1, id);
  }
});

// 예보 Task 6: ⑥은 evidence 밖 생성물 rain_rate.json(자료 폴더 바로 아래)도 받는다. 없으면(404) 그 상자만 대체문이다
test('initEvidence ⑤ loads e1–e4, ⑥ loads e7, e1 and rain_rate.json, ⑦ loads nothing', async (t) => {
  const docs = { ...realS5(), e7: readData('evidence/e7.json'), rain_rate: readData('rain_rate.json') };
  let rateMissing = false;
  const calls = stubFetch(t, (url) => (url.endsWith('/rain_rate.json') ? (rateMissing ? status(404) : json(docs.rain_rate))
    : json(docs[url.match(/(e\d)\.json$/)[1]])));
  const s5 = fakeSection('s5');
  await initEvidence(s5, { base: 'data/' });
  assert.deepEqual(calls.splice(0).sort(), ['data/evidence/e1.json', 'data/evidence/e2.json', 'data/evidence/e3.json', 'data/evidence/e4.json']);
  assert.equal(count(s5.body.innerHTML, 'data-ev="s5"'), S5_TABLE_COUNT);
  const s9 = fakeSection('s9');
  await initEvidence(s9, { base: 'data/' });
  assert.deepEqual(calls.splice(0).sort(), ['data/evidence/e1.json', 'data/evidence/e7.json', 'data/rain_rate.json']);
  assert.equal(count(s9.body.innerHTML, 'data-ev="s9"'), 4);
  assert.ok(s9.body.innerHTML.includes('data-table="rain_rate"'));
  rateMissing = true;
  const s9b = fakeSection('s9');
  await initEvidence(s9b, { base: 'data/' });
  calls.splice(0);
  assert.equal(count(s9b.body.innerHTML, 'data-ev="s9"'), 3);
  assert.ok(boxWith(s9b.body.innerHTML, 'data-slide="⑥-4"').includes(PLACEHOLDER));
  const s6 = fakeSection('s6');
  await initEvidence(s6, { base: 'data/' });
  assert.deepEqual(calls, []);
  assert.equal(count(s6.body.innerHTML, 'data-limit='), 15);
});

test('initEvidence loads a section on the first visit only; 404 shows the could-not-load notice', async (t) => {
  const calls = stubFetch(t, () => status(404));
  const root = fakeSection('s8');
  await initEvidence(root, { base: 'data/' });
  await initEvidence(root, { base: 'data/' });
  assert.deepEqual(calls, ['data/evidence/e6.json']);
  assert.ok(root.body.innerHTML.includes(PLACEHOLDER));
  assert.equal(count(root.body.innerHTML, 'data-ev="s8"'), 1);
  assert.ok(root.body.innerHTML.includes(esc(S8_LIMITS[0])));
});

test('initEvidence ③ loads e1, e2, e5 and uses ctx.indicators', async (t) => {
  const docs = realS7();
  const calls = stubFetch(t, (url) => json(docs[url.match(/(e\d)\.json$/)[1]]));
  const root = fakeSection('s7');
  await initEvidence(root, { base: '/fx/', indicators: readData('indicators.json') });
  assert.deepEqual(calls.sort(), ['/fx/evidence/e1.json', '/fx/evidence/e2.json', '/fx/evidence/e5.json']);
  assert.equal(count(root.body.innerHTML, 'data-ev="s7"'), 1);
  assert.equal(count(root.body.innerHTML, 'data-card="'), 8);
});

test('initEvidence: a load failure other than 404 is shown in the section and retried on the next visit', async (t) => {
  const calls = stubFetch(t, () => status(500));
  const root = fakeSection('s8');
  await initEvidence(root, { base: 'data/' });
  assert.match(root.body.innerHTML, /근거 자료를 불러오지 못했습니다/);
  await initEvidence(root, { base: 'data/' });
  assert.equal(calls.length, 2);
  await assert.rejects(initEvidence(fakeSection('s3'), { base: 'data/' }), RangeError);
});

// 최종 검토 B5(12-07): ③-2 지표 카드의 식은 아래 첨자를 <sub>로 그린다(먼저 이스케이프하고 `_{…}`와 라틴 글자 뒤 `_한 글자`만 바꾼다).
// indicators.json은 바꾸지 않는다. 실제 식 문자열로 본다
test('formulaHtml renders the real card formulas with <sub> subscripts, escaping first', () => {
  const cards = readData('indicators.json').cards;
  const shown = Object.fromEntries(cards.map((c) => [c.id, formulaHtml(titleLabel(c.formula))]));
  assert.deepEqual(shown, {
    flq_gu: 'FLQ(구, u, s) = [Σ<sub>i∈u</sub> p̂<sub>i</sub>(s) / N<sub>u</sub>] ÷ [Σ<sub>i∈g</sub> p̂<sub>i</sub>(s) / N<sub>g</sub>]',
    flq_seoul60: 'FLQ(서울, u) = [Σ<sub>i∈u</sub> p̂<sub>i</sub>(60) / N<sub>u</sub>] ÷ [Σ<sub>i∈서울</sub> p̂<sub>i</sub>(60) / N]',
    s_share: 'S<sub>u</sub>(s) = Σ<sub>i∈u</sub> p̂<sub>i</sub>(s) ÷ Σ<sub>i∈g</sub> p̂<sub>i</sub>(s)',
    p4_count: 'N<sub>u</sub>',
    p4_density: 'N<sub>u</sub> ÷ A<sub>u</sub>',
    p65: '65세 이상 인구 ÷ 총인구',
    pbasic: '기초생활수급자 ÷ 총인구',
  });
  assert.equal(formulaHtml(TIER_CARD.formula), esc(TIER_CARD.formula));
  // 이스케이프가 먼저: 자료 글자가 태그가 되지 않고, 바꾸는 꼴은 아래 첨자 둘뿐(코드·한글 뒤 밑줄·두 글자 이상은 그대로)
  assert.equal(formulaHtml('<b>x</b>_{<i>}'), '&lt;b&gt;x&lt;/b&gt;<sub>&lt;i&gt;</sub>');
  assert.equal(formulaHtml('FLQ_서울60 · a_bc · snake_case · 1_2'), 'FLQ_서울60 · a_bc · snake_case · 1_2');
  assert.equal(formulaHtml(undefined), '');
  // 화면 카드: 식·단위의 아래 첨자는 <sub>, 정의식 글자(숫자·기호)는 그대로
  const h = s7Html(realS7(), readData('indicators.json'));
  assert.ok(h.includes(`<dt>식</dt><dd>${shown.flq_gu}</dd>`));
  assert.ok(h.includes('<dt>단위</dt><dd>필지/km²(A<sub>u</sub>: EPSG:5179 면적)</dd>'));
  assert.doesNotMatch(unfolded(h), /_\{/);
  // 후속 수정 M2: 접힌 시점·출처도 식 칸과 같은 아래 첨자(N_g·Σ_{i∈g}), 반지하 주택 표기. 아래 첨자는 줄이 갈리지 않는다(CSS)
  assert.ok(h.includes('구 평균(N<sub>g</sub>)은 선택 구의 반지하 주택 30곳 이상 동 필지로 구함'));
  assert.ok(h.includes('Σ<sub>i∈g</sub>는 선택 구의 반지하 주택 30곳 이상 동 필지 합'));
  assert.doesNotMatch(h, /_\{|N_g|P4/); // Part 1 잔여 R5: 그림 안 약어 줄이 없어져 예외도 없다
  assert.match(readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8'), /\.ind-kv sub \{ white-space: nowrap; \}/);
});

// 후속 수정 M4: 좁은 화면(≤400px)에서 ⑤-2 표 머리 연도가 가운데에서 끊기지 않게(body overflow-wrap: anywhere를 표 머리에서 끈다)
test('wrapping table heads do not break inside a word (overflow-wrap normal)', () => {
  assert.match(readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8'), /\.ev th\.wrap \{[^}]*overflow-wrap: normal;[^}]*\}/);
});

// 후속 수정 m1: ⑤ 핵심 2의 예보 9개 구 합계도 계산에 든 구 수를 밝힌다(e1 summary 예보 9개 구 합계 n_gu 8, ⑤-5 보는 법과 같은 꼴)
test('⑤ key line 2 names the gu count behind the forecast-9 pooled area', () => {
  const pooled = tableOf('e1', 'summary').rows.filter((r) => r.scope === '예보 9개 구 합계(기록 가중)');
  assert.deepEqual([...new Set(pooled.map((r) => r.n_gu))], [8]);
  assert.ok(S5_KEYS[1].includes(' · 예보 9개 구 합계(기록 가중, 계산에 든 구 8개) 포착 곡선 면적은 경사 지수 0.704 > AI 모형 0.648'), S5_KEYS[1]);
});

// 최종 검토 B5: 여러 카드(3장 이상)에 같은 글자로 반복되는 해석 문장은 상자 맨 위 공통 줄로 한 번만 두고 카드에서는 뺀다. 줄마다 적용 카드 이름을
// 밝히고, 카드 고유 문장은 그대로 둔다. 공통 줄 + 카드 남은 문장 = 카드 원래 문장(빠진 정보 없음).
// 후속 수정 M3: 다른 지표를 말하는 대조 문장("위험 지표는 …", 비위험 카드 4장)은 공통 줄로 올리지 않고 카드에 둔다(올리면 네 지표가 위험 지표처럼 읽힌다)
test('③-2 hoists interpretation sentences repeated on 3+ cards into common lines without losing any sentence', () => {
  const cards = [...readData('indicators.json').cards, TIER_CARD];
  const parts = (t) => String(titleLabel(t)).split(/\.\s+/).filter(Boolean);
  const { lines, interpretation, hoisted } = cardCommon(cards);
  assert.deepEqual(lines, [
    '공통 해석(구 안 상대 위험 · 입지 민감도 · 구 안 위험 점유율): 2020–24 침수 기록과의 연관을 학습한 값이며 인과 효과가 아님 · '
      + '사건 수준이 모호해 절대 확률은 보정하지 않았고 상대 값만 표시함 · 반지하 주택 필지 단위 값이며 가구 수가 아님(필지 ≠ 가구)',
  ]);
  const contrast = '위험 지표는 사건 수준이 모호해 절대 확률을 보정하지 않음';
  assert.ok(!hoisted.has(contrast));
  for (const id of ['p4_count', 'p4_density', 'p65', 'pbasic']) assert.ok(interpretation(cards.find((c) => c.id === id)).endsWith(contrast), id);
  for (const t of lines) assert.ok(isSlideLine(t) && !CODE_RE.test(t), t);
  for (const c of cards) {
    const left = interpretation(c) === '' ? [] : interpretation(c).split('. ');
    assert.ok(left.every((s) => !hoisted.has(s)), c.id);
    assert.deepEqual(new Set([...left, ...parts(c.interpretation).filter((s) => hoisted.has(s))]), new Set(parts(c.interpretation)), c.id);
    assert.ok(left.length > 0, `${c.id}: 카드 고유 문장이 남는다`);
  }
  assert.equal(interpretation(cards[0]), '선택 구 평균 대비 동의 상대 위험. 1보다 크면 구 평균보다 높음');
  // 두 장에만 같은 문장(65세 이상·기초생활수급자)은 카드에 남는다
  assert.ok(interpretation(cards.find((c) => c.id === 'p65')).includes('75백분위(선형 보간) 이상을 취약 1순위로 표시'));
  // 화면: 공통 줄은 카드 격자 바로 앞, 카드의 해석 칸에는 공통 문장이 없다
  const h = s7Html(realS7(), readData('indicators.json'));
  // 상자 하나 = ③-2 머리부터 ③-3 앞까지(카드도 <article>이라 boxWith로 자르면 첫 카드에서 끊긴다)
  const box = h.slice(h.indexOf('data-slide="③-2"'), h.indexOf('data-slide="③-3"'));
  assert.ok(box.indexOf('<ul class="ev-lines ind-common">') >= 0 && box.indexOf('<ul class="ev-lines ind-common">') < box.indexOf('<div class="ind-grid">'));
  for (const t of lines) assert.ok(box.includes(`<li>${esc(t)}</li>`), t);
  const dds = [...box.matchAll(/<dt>해석<\/dt><dd>([\s\S]*?)<\/dd>/g)].map((m) => m[1]);
  assert.equal(dds.length, 8);
  for (const d of dds) for (const s of hoisted) assert.ok(!d.includes(esc(s)), s);
  assert.ok(guideOf(box, '보는 법').some((t) => t.startsWith('맨 위 공통 해석 = ')));
  // 카드가 없으면(indicators.json 없음) 공통 줄도 없다
  assert.ok(!s7Html({}, undefined).includes('ind-common'));
});

// 최종 검토 C12(12-07): 화면 글에서 "칸"은 구·호우 칸(구 × 사건)만 뜻한다. 100m 격자는 "100m 구역"(Part 1 잔여 R5: 그림 글자도 다시 그려 예외 없음)
test('visible text uses 칸 only for 구·호우 칸; the 100m grid is 100m 구역 everywhere', () => {
  const ind = readData('indicators.json');
  for (const [name, h] of [['s7', s7Html(realS7(), ind)], ['s8', s8Html({ e6: readData('evidence/e6.json') })], ['s5', s5Html(realS5())],
    ['s9', s9Html(realS9())], ['s6', s6Html()]]) {
    const texts = [...visibleLines(h), ...shownBits(h), ...tableBits(h)];
    const bad = texts.filter((t) => /(?<!구·호우 )칸/.test(t.replace(/&middot;/g, '·')));
    assert.deepEqual(bad, [], name);
    assert.ok(!texts.some((t) => t.includes('100m 칸')), name);
  }
  assert.equal(titleLabel('100m 칸'), '100m 구역');
});
// 후속 수정 G4(12-07 사용자 "미정 이런 거 떼"): 사실(한계·미확인 사항)은 그대로 두고 '임시값'·'미정'·'준비 중' 꼴 표현만 바꾼다.
// 한계 12·시사점 1은 ⑦ = publish.py = README(c12 생성 블록) 세 곳이 같다(test_publish.test_limits_match_web, README는 readPublic)
test('G4: limit 12 and implication 1 keep the facts without provisional wording; README follows', () => {
  assert.equal(LIMITS[11], '가상 강우 집중, 색 구간, 점검 단계 비율(5·10·20%) 등 일부 설정값 = 문헌·자료 근거 없이 정한 값(목록은 README)');
  assert.equal(IMPLICATIONS[0], '구 단위 예보만으로는 구 안 순서 정보 없음 → 지형·건축물·과거 침수흔적 조건의 순위로 구 안 순서 보완');
  const readme = readPublic('README.md');
  assert.ok(readme.includes(`12. ${LIMITS[11]}`), 'README limit 12');
  assert.ok(readme.includes(`1. ${IMPLICATIONS[0]}`), 'README implication 1');
  // 그 목록을 가리키는 README 제목·문장도 같은 말(c12 limits_block)
  assert.ok(readme.includes('### 근거 없이 정한 설정값 목록'));
  assert.doesNotMatch(readme, /임시값|순서 미정/);
  // 파일 없음·실패 대체문
  assert.equal(VE_PLACEHOLDER, PLACEHOLDER);
});