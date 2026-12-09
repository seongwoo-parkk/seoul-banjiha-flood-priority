// 화면 표시 이름(labels.js) 시험. 화면 v3 Task 5 용어 풀어쓰기(설계 2026-12-06-screen-v3-design.md 6.7).
// evidence JSON 값은 그대로 두고 화면 그리는 쪽이 대응표로 바꾼다: 순위 코드는 termLabel, 표 제목·열 이름·그림 설명·
// 지표 카드 글자는 TITLE_LABELS(문자열 전체가 같을 때만). 값에 약어가 남지 않고 숫자·비교 기호가 그대로인지,
// 대응표의 키가 실제 자료 문자열인지(죽은 항목 없음), 약어가 든 자료 문자열이 모두 대응표에 있는지 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TERM_LABELS, termLabel, TITLE_LABELS, titleLabel, CODE_RE, NOTE_LABELS, noteLabel, INTERNAL_RE } from '../../web/js/labels.js';
import { sentences, screenText, moranNote } from '../../web/js/view_evidence.js';

const readData = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url), 'utf8'));
const EVIDENCE = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map((n) => readData(`evidence/${n}.json`));
const CARDS = readData('indicators.json').cards;
// 지표 카드에서 보이는 칸(view_evidence CARD_FIELDS + 이름 + 접힌 시점·출처). 후속 수정 G5: 접힌 시점·출처도 화면 표기로 바꾼다
const CARD_SHOWN = ['name', 'formula', 'unit', 'interpretation', 'time', 'source'];
const RANK_KEYS = new Set(['ranker', 'model']);
const CODE_G = new RegExp(CODE_RE.source, 'g');

// 설계 6.7 표의 약어 행(지금 → 화면 표기). H1011d만 최종 검토 C11(12-07 컨트롤러 판정)으로 화면 전체 변수 이름
// "2010·2011년 침수흔적 거리"에 맞췄다(설계 표의 "침수흔적 거리"와 같은 뜻, 그림 축 이름·담당자 탭 표기와 같은 이름)
const SPEC = {
  G1: 'AI 모형', L1: '기준 통계 모형(로지스틱)', G2: '제약 없는 AI 모형', L0: '경사 지수', I1: '경사·흔적 거리 지수',
  H1011: '2010–11 침수흔적 안', H1011d: '2010·2011년 침수흔적 거리', H2024: '2020–24 기록 이력', DENS: '반지하 밀도', RAIN: '강우만',
  ORACLE: '실제 기록 기준 상한', FLQ_구: '구 안 상대 위험', FLQ_서울60: '입지 민감도(서울 60mm 기준)', E1: '2025년 호우 검증',
  E2: '2020–24 교차검증', rain60: '1시간 최대 강우', 겹밖: '교차검증에서 뺀 구', P4: '반지하 주택',
};

test('termLabel: an exact key gives the screen name, anything else comes back unchanged', () => {
  assert.equal(termLabel('G1'), 'AI 모형');
  assert.equal(termLabel('기타'), '기타');
  for (const v of ['G1 ', ' G1', 'g1', 'G1 AI 모형', '', 'constructor', 'toString', '__proto__']) assert.equal(termLabel(v), v);
  assert.equal(termLabel(undefined), undefined);
  assert.equal(termLabel(null), null);
  assert.equal(termLabel(3), 3);
});

test('TERM_LABELS carries every abbreviation row of spec 6.7, and no value is itself a code', () => {
  assert.deepEqual(Object.keys(TERM_LABELS).sort(), Object.keys(SPEC).sort());
  for (const [k, v] of Object.entries(SPEC)) assert.equal(TERM_LABELS[k], v, k);
  for (const v of Object.values(TERM_LABELS)) assert.ok(!CODE_RE.test(v), v);
  for (const k of Object.keys(TERM_LABELS).filter((k) => k !== '겹밖')) assert.ok(CODE_RE.test(k), k); // 겹밖은 한글 낱말
});

test('CODE_RE catches the codes on their own and not inside longer words', () => {
  for (const s of ['G1', 'AI 모형(G1)', 'L0·I1', 'H1011d 거리', 'FLQ_서울60과', 'rain60 = 60mm', 'E2 선택', 'P4 30필지', 'ORACLE 상한']) {
    assert.ok(CODE_RE.test(s), s);
  }
  for (const s of ['AG1', 'G10', 'L1a', 'E1x', 'FLQ', '2010–11', 'EPSG:5179', 'H2024a']) assert.ok(!CODE_RE.test(s), s);
});

// 해 범위 줄임 표기("2010–11")는 두 해("2010", "2011")로 센다(최종 검토 C11: "2010·2011년"으로 풀어 써도 같은 해)
const years = (s) => s.replace(/\b(\d{2})(\d{2})–(\d{2})\b/g, '$1$2 $1$3');
const INTERNAL_G = new RegExp(INTERNAL_RE.source, 'g');
const nums = (s) => (years(s.replace(INTERNAL_G, ' ')).match(/\d+(?:[.,]\d+)*/g) ?? []);
const tally = (xs) => xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
// 대응표 한 쌍: 값에 내부 코드가 없고, 키의 숫자(코드 안 숫자 제외)와 비교·연산 기호가 값에 그대로 있다
function assertFaithful(k, v) {
  assert.equal(typeof v, 'string', k);
  assert.ok(!INTERNAL_RE.test(v), `code left: ${v}`);
  const have = tally(nums(v));
  for (const [n, c] of tally(nums(k))) assert.ok((have.get(n) ?? 0) >= c, `number ${n} lost: ${k} → ${v}`);
  for (const sign of ['>', '<', '≥', '≤', '−', '≠', '=', '÷', 'Σ']) assert.equal(v.split(sign).length, k.split(sign).length, `${sign}: ${k} → ${v}`);
}

test('TITLE_LABELS: no code in any value, and every number and comparison sign of the key is kept', () => {
  assert.ok(Object.keys(TITLE_LABELS).length >= 30);
  for (const [k, v] of Object.entries(TITLE_LABELS)) assertFaithful(k, v);
});

// 후속 수정 G5: 접힌 자료 주석·판정 문장은 문장 단위 대응표(NOTE_LABELS, 정확 일치)로 화면 문장이 된다.
// all = 결과 파일의 모든 주석·판정 문장(키 검사), 화면에 나오는 것 = view_evidence가 자료 주석으로 그리는 것(e3 문서 주석, e6 Moran's I 문장,
// 그리는 표의 주석, 그림 설명, e1 판정 문장 12개, e2 선택 판정)
const EV = Object.fromEntries(['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map((n, i) => [n, EVIDENCE[i]]));
const SHOWN_TABLES = { e1: ['by_gu', 'parcel_2025'], e2: ['strata_auc_60', 'event_out', 'capture_2022_summary'], e3: ['shap_abs_mean', 'perm_importance'],
  e4: ['e4_repeat'], e5: ['indicator_validity'], e6: ['maup', 'resid_class', 'lisa_resid'], e7: ['rain_ratio', 'uniform_invariance'] };
function noteSentences({ shownOnly = false } = {}) {
  const out = new Set();
  const add = (text) => { if (typeof text === 'string') for (const s of sentences(screenText(text))) out.add(s); };
  for (const [name, d] of Object.entries(EV)) {
    if (!shownOnly) add(d.note);
    for (const t of d.tables ?? []) if (!shownOnly || SHOWN_TABLES[name]?.includes(t.id)) add(t.note);
    for (const f of d.figures ?? []) add(titleLabel(f.caption));
    for (const c of d.claims ?? []) if (!shownOnly || name === 'e1' || c.id === 'selection') { add(c.text); if (name === 'e1' && typeof c.text === 'string') out.add(c.text); } // e1 판정은 문장 하나씩 목록으로
  }
  add(EV.e3.note);
  add(moranNote(EV.e6.note));
  return out;
}

test('NOTE_LABELS: whole real sentences only, values code-free with every number and sign kept', () => {
  const real = noteSentences();
  assert.ok(Object.keys(NOTE_LABELS).length >= 40);
  for (const [k, v] of Object.entries(NOTE_LABELS)) {
    assert.ok(real.has(k), `not a sentence of the evidence files: ${k}`);
    assertFaithful(k, v);
    assert.ok(!/\((a|b)\)|입력 \(|100m 칸|겹밖|층 안|SE /.test(v), v); // 입력 꼬리표·옛 이름 없음
  }
  assert.equal(noteLabel('없는 문장'), '없는 문장');
  assert.equal(noteLabel(undefined), undefined);
});

test('every evidence note sentence and claim shown on screen with a team code gets a code-free screen sentence', () => {
  assert.ok(noteSentences({ shownOnly: true }).size > 80);
  for (const s of noteSentences({ shownOnly: true })) {
    if (!INTERNAL_RE.test(s)) continue;
    assert.ok(!INTERNAL_RE.test(noteLabel(s)), `${s} → ${noteLabel(s)}`);
  }
});

// 자료 문자열: evidence의 표 제목·열 이름·칸 글자·그림 alt·caption, 지표 카드의 펼쳐 보이는 칸
function dataStrings() {
  const out = [];
  for (const d of EVIDENCE) {
    for (const t of d.tables ?? []) {
      out.push({ s: t.title, kind: 'title' });
      for (const c of t.columns ?? []) out.push({ s: c.label, kind: 'label' });
      for (const r of t.rows ?? []) for (const [k, v] of Object.entries(r)) if (typeof v === 'string') out.push({ s: v, kind: RANK_KEYS.has(k) ? 'rank' : 'cell' });
    }
    for (const f of d.figures ?? []) out.push({ s: f.alt, kind: 'alt' }, { s: f.caption, kind: 'caption' });
  }
  for (const c of CARDS) for (const k of CARD_SHOWN) out.push({ s: c[k], kind: 'card' });
  return out.filter((x) => typeof x.s === 'string');
}

test('TITLE_LABELS keys are real strings of the evidence files or indicator cards (no dead entries)', () => {
  const all = new Set(dataStrings().map((x) => x.s));
  for (const k of Object.keys(TITLE_LABELS)) assert.ok(all.has(k), `not in data: ${k}`);
});

test('every evidence title, column label, cell, caption, alt and shown card text with a code gets a code-free screen label', () => {
  for (const { s, kind } of dataStrings()) {
    if (!CODE_RE.test(s)) continue;
    const shown = kind === 'rank' ? termLabel(s) : titleLabel(s);
    assert.ok(!CODE_RE.test(shown), `${kind}: ${s} → ${shown}`);
  }
});

// 수정 1회차 판정 R1: 채점 기준 기법 이름(AUC·SHAP·LISA·MAUP·순열 중요도)이 있던 제목·열 이름·그림 설명은 괄호로 남긴다
test('TITLE_LABELS keeps the rubric technique names of its key in parentheses', () => {
  for (const [k, v] of Object.entries(TITLE_LABELS)) {
    for (const name of ['AUC', 'SHAP', 'LISA', 'MAUP', '순열 중요도']) {
      if (!k.replace(/PR-AUC/g, '').includes(name)) continue;
      assert.match(v, new RegExp(`\\([^()]*${name}[^()]*\\)`), `${name}: ${k} → ${v}`);
    }
  }
  // 판정 R2: 입력 (a)·(b)는 짧은 표기(60mm 균일·실제 강우)로, 곡선 면적은 포착 곡선 면적으로
  for (const v of Object.values(TITLE_LABELS)) {
    assert.ok(!/\((a|b)\)|입력 \(/.test(v), v);
    assert.ok(!/(?<!포착 |재현율 )곡선 면적/.test(v), v); // 정밀도-재현율 곡선 면적(PR-AUC)은 다른 지표(후속 수정 G5 판정 표기)
  }
  assert.equal(titleLabel('2025 서울 필지 지표(입력 (b))'), '2025 서울 필지 지표(2025년 실제 강우 입력)');
  assert.equal(titleLabel('(a) 60mm 균일'), '60mm 균일');
  assert.equal(titleLabel('(b) 2025 실황 강우'), '2025 실제 강우');
});

test('titleLabel: TITLE_LABELS first, then a pure code, else unchanged', () => {
  assert.equal(titleLabel('L0 경사 지수'), '경사 지수');
  assert.equal(titleLabel('G1'), 'AI 모형');
  assert.equal(titleLabel('범위'), '범위');
  assert.equal(titleLabel(undefined), undefined);
  assert.equal(titleLabel('hasOwnProperty'), 'hasOwnProperty');
});
