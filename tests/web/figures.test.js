// 풀이 창 개념도(용어 풀이 창 개편 Task 2, web/js/figures.js) 시험.
// - 그림 7개(id 고정, 얼림), 설명 줄 = 브리프 표 글자 그대로, figureHtml 꼴(<figure class="term-fig" data-fig> + svg + <figcaption>)과 RangeError
// - SVG 규칙(tests/web/svg_check.js checkSvg): 허용 요소·속성만, 금지 꼴 없음, title 첫 자식, viewBox 폭 520, 글자 크기 ≥ 13, 사이트 색만,
//   어림 폭 검사(줄마다 0–520 안, <g data-box> 상자 글자는 상자 안). id는 그림 id로 시작(창 하나에 그림 여럿이 와도 겹치지 않음)
// - 문구(tests/web/copy_check.js): 이름표(title)·설명 줄·그림 안 글자 줄마다 명사형 개조식·내부 코드 없음·인과 없음·괄호 밖 약어 없음·"?" 없음,
//   숫자는 고정 이름표(연도 2010·2011·2020–2025, 5·10·20%, 100m·500m, 47곳, 5개 묶음·묶음 1–5, 8월 13일, =1 기준, 4분면, 상자 번호)만
// - 그림마다 뜻(개념도, 실제 값 없음): 자료 흐름 차례, 계산 사슬 2단, 공간 기법 세 칸, 연도 축, 묶음 대각선, 포착 곡선 위로 볼록, 4분면 자리
// - main.css: 그림 폭 100%·높이 자동, 설명 줄, 512px 이하 그림만 가로 스크롤(최소 폭 480px, 풀이 창 개편 Task 3 컨트롤러 추가)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIGURES, figureHtml } from '../../web/js/figures.js';
import { esc } from '../../web/js/tablehtml.js';
import { checkSvg, estWidth, svgRoot, svgTexts, svgShapes, elements, textOf } from './svg_check.js';
import { wordingProblems } from './copy_check.js';

const IDS = ['fig-data', 'fig-index', 'fig-spatial', 'fig-ai', 'fig-cv', 'fig-capture', 'fig-lisa'];
// 브리프 표 설명 줄(figcaption) 글자 그대로
const CAPTIONS = {
  'fig-data': '자료 흐름: 공개 자료 → 필지 × 연도 자료 → AI 모형 → 100m 구역 순위',
  'fig-index': '계산 사슬: 필지 예측값 → 구역 평균 → 서울 평균 대비 → 구 안 순위 → 누적 5·10·20% → 점검 단계',
  'fig-spatial': '공간 기법: 상대 고도(반경 500m 이웃) · 흔적 최단 거리 · 강우량계 거리 역가중',
  'fig-ai': '학습·시험 구분: 2020–2024년 학습 · 2025년 시험(학습·설정 선택에 미활용)',
  'fig-cv': '자치구 단위 5개 묶음 교차검증: 묶음마다 나머지로 학습 → 검증 묶음 예측',
  'fig-capture': '포착 곡선 개념도(실제 값은 ⑤-5)',
  // 최종 검토 Minor 3(컨트롤러 Important): 점 구름이 실제 결과(군집 뚜렷하지 않음)로 읽히지 않게 설명 줄에도 개념도 표기
  'fig-lisa': '국지 공간 군집 4분면 개념도(실제 값 아님): 가로 = 동 잔차 · 세로 = 이웃 동 잔차 평균',
};
const COLORS = { tier: ['#084594', '#2171b5', '#6baed6', '#d9d9d9'], accent: '#3049C9', ink: '#2E3643', gray: '#9AA3AF', line: '#E1E4EA', test: '#E8590C' };

// 그림 안 숫자는 고정 이름표만(실제 값 없음). 허용 쓰임을 지운 뒤 남는 숫자는 모두 걸린다
const ALLOWED_NUMBER_USES = [
  /[①-⑧]-\d+/g, // 상자 번호
  /(?<!\d)(?:2010|2011|202[0-5])(?!\d)/g, // 연도
  /(?<![\d.])(?:5|10|20)(?:·(?:5|10|20))*%/g, // 점검 범위
  /(?<![\d.])(?:100|500)m(?!m)/g, // 구역 크기·이웃 반경
  /(?<![\d.])47곳/g, // 강우량계 수
  /(?<![\d.])5(?=개 묶음)/g, /묶음 [1-5](?!\d)/g, // 묶음 수·묶음 번호
  /(?<![\d.])8월 13일/g, // 2025년 호우 날짜
  /\(=1 기준\)/g, // 서울 평균 대비 기준
  /(?<![\d.])4분면/g,
];
const numberTokens = (t) => ALLOWED_NUMBER_USES.reduce((s, re) => s.replace(re, ' '), t).match(/\d+(?:[.,]\d+)*/g) ?? [];
const textsOf = (id) => svgTexts(FIGURES[id].svg);
const findText = (id, first) => textsOf(id).find((t) => t.lines[0] === first);
const n = (v) => Number(v);

test('seven figures with fixed ids (frozen), each {svg, caption}; captions exactly as the brief table', () => {
  assert.deepEqual(Object.keys(FIGURES), IDS);
  assert.ok(Object.isFrozen(FIGURES));
  for (const id of IDS) {
    const f = FIGURES[id];
    assert.ok(Object.isFrozen(f), id);
    assert.deepEqual(Object.keys(f), ['svg', 'caption'], id);
    assert.equal(typeof f.svg, 'string', id);
    assert.equal(f.caption, CAPTIONS[id], id);
  }
});

test('every figure passes the SVG rules (allowed elements and attributes, title first, width 520, font ≥ 13, site colors, width estimate)', () => {
  const allIds = new Set();
  for (const id of IDS) {
    const { svg } = FIGURES[id];
    assert.deepEqual(checkSvg(svg), [], id);
    // 이름표 id = 그림 id + "-t", 그 밖 id도 그림 id로 시작(그림 둘이 한 창에 와도 겹치지 않는다)
    assert.ok(svg.includes(`aria-labelledby="${id}-t"><title id="${id}-t">`), id);
    for (const el of elements(svgRoot(svg))) {
      const v = el.attrs.id;
      if (v === undefined) continue;
      assert.ok(v.startsWith(`${id}-`), `${id}: id ${v}`);
      assert.ok(!allIds.has(v), `${id}: id ${v} repeats`);
      allIds.add(v);
    }
    // 글꼴은 상속(지정 없음), 숨은 금지 꼴 다시 확인
    for (const bad of [/font-family/, /<script/, /foreignObject/, /<image/, /<use[\s/>]/, /href/, /\son[a-z]+=/i, /\sstyle=/, /url\(/]) {
      assert.doesNotMatch(svg, bad, id);
    }
    // 작게(수 KB): 한 그림 4KB 미만
    assert.ok(Buffer.byteLength(svg, 'utf8') < 4096, `${id}: ${Buffer.byteLength(svg, 'utf8')} bytes`);
    // 상자 글자는 <g data-box>로 묶는다: 글자 자리가 어떤 rect 안이면 그 글자는 상자 글자(넘침 검사를 상자 폭으로 받는다)
    const rects = svgShapes(svg, 'rect').map((r) => ['x', 'y', 'width', 'height'].map((k) => n(r.attrs[k])));
    for (const t of svgTexts(svg)) {
      if (t.box) continue;
      const inside = rects.find(([x, y, w, h]) => t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h);
      assert.ok(!inside, `${id}: "${t.lines.join(' ')}" sits in a rect ${inside} without <g data-box>`);
    }
  }
  // 상자 글자가 있는 그림
  for (const id of ['fig-data', 'fig-index', 'fig-spatial', 'fig-cv']) assert.ok(FIGURES[id].svg.includes('<g data-box="'), id);
});

test('svg checker catches what the rules forbid (self-check)', () => {
  const ok = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 60" role="img" aria-labelledby="t"><title id="t">시험 그림</title>'
    + '<g data-box="10,10,100,30"><rect x="10" y="10" width="100" height="30" fill="none" stroke="#9AA3AF"/>'
    + '<text x="60" y="30" font-size="13" text-anchor="middle" fill="#2E3643">상자 글자</text></g></svg>';
  assert.deepEqual(checkSvg(ok), []);
  const bad = [
    [ok.replace('<title id="t">시험 그림</title>', ''), /title/],
    [ok.replace('<rect', '<script></script><rect'), /SVG_TAGS/],
    [ok.replace('<rect', '<foreignObject></foreignObject><rect'), /SVG_TAGS/],
    [ok.replace('<rect', '<rect onclick="x()"'), /event attribute/],
    [ok.replace('<rect', '<rect href="#a"'), /link attribute/],
    [ok.replace('<rect', '<rect xlink:href="#a"'), /link attribute/],
    [ok.replace('<rect', '<rect style="fill: red"'), /style attribute/],
    [ok.replace('fill="none"', 'fill="url(#a)"'), /url\(/],
    [ok.replace('#9AA3AF', '#ff0000'), /SVG_COLORS/],
    [ok.replace('font-size="13"', 'font-size="12"'), /font-size/],
    [ok.replace('<text', '<text font-family="Arial"'), /font-family/],
    [ok.replace('상자 글자', '아주 긴 상자 글자 넘침 시험'), /wider than its box/],
    [ok.replace('x="60" y="30"', 'x="60" y="12"'), /outside its box/],
    [ok.replace('viewBox="0 0 520 60"', 'viewBox="0 0 600 60"'), /outer element/],
    [ok.replace('<rect x="10"', '<rect x="12"'), /data-box/],
    [ok.replace('>상자 글자<', '><tspan>상자</tspan><tspan dy="16">글자</tspan><'), /restart at x/],
  ];
  for (const [svg, re] of bad) assert.ok(checkSvg(svg).some((e) => re.test(e)), `${re}: ${checkSvg(svg).join(' | ')}`);
  // 상자 밖 글자는 0–520 안만 본다
  const free = ok.replace('</svg>', '<text x="510" y="50" font-size="13">긴 글자</text></svg>');
  assert.ok(checkSvg(free).some((e) => /outside 0–520/.test(e)), checkSvg(free).join(' | '));
  // 어림 폭 = Σ(한글·전각 1.0, 그 밖 0.55) × 크기(화살표·곱셈 기호는 전각)
  assert.equal(Math.round(estWidth('가나 ab', 10) * 100) / 100, 36.5);
  assert.equal(estWidth('→×', 10), 20);
});

test('wording: title, caption and every text line are formal noun-phrase lines with no codes, causal words, bare abbreviations or "?"; numbers are fixed labels only', () => {
  for (const id of IDS) {
    const { svg, caption } = FIGURES[id];
    const title = textOf(elements(svgRoot(svg)).find((el) => el.tag === 'title'));
    const texts = svgTexts(svg);
    assert.ok(texts.length >= 4, id);
    const all = [title, caption, ...texts.flatMap((t) => t.lines), ...texts.filter((t) => t.lines.length > 1).map((t) => t.lines.join(' '))];
    for (const s of all) {
      assert.deepEqual(wordingProblems(s), [], `${id}: ${s}`);
      assert.deepEqual(numberTokens(s), [], `${id}: numbers outside the fixed labels in ${s}`);
    }
  }
  // 검사 자체: 실제 값처럼 보이는 숫자는 걸린다
  assert.deepEqual(numberTokens('맞힐 확률 0.71 · 기록 49곳 · 2025년 8월 13일 · 묶음 3 · 상위 5·10·20%'), ['0.71', '49']);
});

test('figureHtml: <figure class="term-fig" data-fig="id"> + svg + <figcaption>caption</figcaption>; unknown ids throw', () => {
  for (const id of IDS) {
    const { svg, caption } = FIGURES[id];
    assert.equal(figureHtml(id), `<figure class="term-fig" data-fig="${id}">${svg}<figcaption>${esc(caption)}</figcaption></figure>`);
  }
  assert.throws(() => figureHtml('nope'), RangeError);
  assert.throws(() => figureHtml('toString'), RangeError);
  assert.throws(() => figureHtml(undefined), RangeError);
});

// ---- 그림마다 뜻 ----

test('fig-data: five source boxes on the left → parcel × year data → AI model → 100m zone value and in-district rank; two side branches below', () => {
  const T = textsOf('fig-data');
  const box = (...lines) => {
    const t = T.find((x) => JSON.stringify(x.lines) === JSON.stringify(lines));
    assert.ok(t, lines.join(' / '));
    assert.ok(t.box, `${lines.join(' / ')}: not in a label box`);
    return t.box;
  };
  // 긴 이름은 2줄(감사 I6)
  const sources = [box('침수흔적도'), box('건축물대장·', '건물 위치'), box('FABDEM 표고'), box('강우량계 47곳'), box('2010·2011년 흔적')];
  const chain = [box('필지 × 연도', '자료'), box('AI 모형'), box('100m 구역 값·', '구 안 순위')];
  assert.ok(sources.every((b) => b[0] === sources[0][0]), 'sources share one column');
  for (let i = 1; i < sources.length; i += 1) assert.ok(sources[i][1] >= sources[i - 1][1] + sources[i - 1][3], 'sources stacked top to bottom');
  assert.ok(sources[0][0] + sources[0][2] < chain[0][0], 'sources left of the chain');
  for (let i = 1; i < chain.length; i += 1) assert.ok(chain[i][0] >= chain[i - 1][0] + chain[i - 1][2], 'chain left to right');
  const chainBottom = Math.max(...chain.map((b) => b[1] + b[3]));
  for (const [from, to] of [['기상청 예보', '순위 갱신'], ['인구·수급자', '동 지표 카드']]) {
    const [a, b] = [box(from), box(to)];
    assert.ok(a[0] + a[2] < b[0] && a[1] === b[1], `${from} → ${to}`);
    assert.ok(a[1] >= chainBottom, `${from}: below the main chain`);
  }
  // 모든 글자가 상자 글자
  assert.ok(T.every((t) => t.box), 'every label sits in a box');
});

test('fig-index: two tiers — five chain boxes in order on top, four tier swatches (최우선·우선·차순위·그 외 in the site tier colors) below', () => {
  const T = textsOf('fig-index');
  const chainLines = [['필지 예측값', 'p'], ['구역 평균'], ['서울 평균', '대비', '(=1 기준)'], ['구 안 순위'], ['누적', '5·10·20%']];
  const chain = chainLines.map((lines) => {
    const t = T.find((x) => JSON.stringify(x.lines) === JSON.stringify(lines));
    assert.ok(t?.box, lines.join(' / '));
    return t.box;
  });
  assert.ok(chain.every((b) => b[1] === chain[0][1] && b[3] === chain[0][3]), 'one row');
  for (let i = 1; i < chain.length; i += 1) assert.ok(chain[i][0] >= chain[i - 1][0] + chain[i - 1][2], 'left to right');
  // 필지 예측값 p̂: 글자 p 위 모자(꺾은선)
  const hat = svgShapes(FIGURES['fig-index'].svg, 'polyline').filter((s) => JSON.stringify(s.box) === JSON.stringify(chain[0]));
  assert.equal(hat.length, 1, 'hat over p');
  const chainBottom = chain[0][1] + chain[0][3];
  const swatches = svgShapes(FIGURES['fig-index'].svg, 'rect').filter((s) => COLORS.tier.includes(s.fill));
  assert.deepEqual(swatches.map((s) => s.fill), COLORS.tier);
  for (let i = 0; i < swatches.length; i += 1) {
    const s = swatches[i].attrs;
    assert.ok(n(s.y) >= chainBottom, 'swatch below the chain');
    if (i) assert.ok(n(s.x) > n(swatches[i - 1].attrs.x), 'swatches left to right');
    const label = findText('fig-index', ['최우선', '우선', '차순위', '그 외'][i]);
    assert.ok(label && label.x > n(s.x) + n(s.width) && label.x - (n(s.x) + n(s.width)) <= 10, `label ${i} next to its swatch`);
  }
  assert.ok(findText('fig-index', '점검 단계').y > chainBottom);
});

test('fig-spatial: three panels — (가) neighbor circle on the 100m grid, (나) dashed nearest distance to a trace, (다) gauge lines thinner with distance', () => {
  const { svg } = FIGURES['fig-spatial'];
  const T = svgTexts(svg);
  const heads = ['(가) 상대 고도', '(나) 흔적 거리', '(다) 강우 역가중'].map((h) => T.find((t) => t.lines[0] === h));
  assert.ok(heads.every(Boolean), 'three panel heads');
  const panels = heads.map((h) => h.box);
  assert.ok(panels.every((b) => b && b[1] === panels[0][1] && b[3] === panels[0][3] && b[2] <= 520 / 3), 'three equal panels');
  for (let i = 1; i < 3; i += 1) assert.ok(panels[i][0] >= panels[i - 1][0] + panels[i - 1][2], 'side by side');
  const inPanel = (i, list) => list.filter((s) => JSON.stringify(s.box) === JSON.stringify(panels[i]));
  const lines = (i) => inPanel(i, T).map((t) => t.lines.join(' / '));
  assert.deepEqual(lines(0).slice(1).sort(), ['500m', '상대 고도 = / 구역 − 이웃 평균'].sort());
  assert.deepEqual(lines(1).slice(1).sort(), ['가장 가까운 흔적 도형 / 최단 거리', '필지', '흔적'].sort());
  assert.deepEqual(lines(2).slice(1).sort(), ['가까울수록 큰 비중 / 거리 제곱 역가중', '강우량계', '필지'].sort());
  // (가) 반경 원(이웃) + 가운데 구역(진한 단계 색)
  assert.ok(inPanel(0, svgShapes(svg, 'circle')).some((c) => n(c.attrs.r) >= 30), 'neighbor circle');
  assert.ok(inPanel(0, svgShapes(svg, 'rect')).some((r) => r.fill === COLORS.tier[0]), 'center zone');
  // (나) 흔적 도형 둘 이상 + 점선(최단 거리)
  assert.ok(inPanel(1, svgShapes(svg, 'polygon')).length >= 2);
  assert.ok(inPanel(1, svgShapes(svg, 'line')).some((l) => l.attrs['stroke-dasharray']), 'dashed nearest distance');
  // (다) 강우량계 4곳과 필지를 잇는 선: 길수록 가늘다(거리 역가중)
  const gauges = inPanel(2, svgShapes(svg, 'line')).map((l) => ({
    len: Math.hypot(n(l.attrs.x2) - n(l.attrs.x1), n(l.attrs.y2) - n(l.attrs.y1)), w: n(l.attrs['stroke-width'] ?? l.node.parent.attrs['stroke-width']),
  })).sort((a, b) => a.len - b.len);
  assert.equal(gauges.length, 4);
  for (let i = 1; i < 4; i += 1) assert.ok(gauges[i].w < gauges[i - 1].w && gauges[i].len > gauges[i - 1].len, JSON.stringify(gauges));
});

test('fig-ai: year axis — gray points at 2010·2011 (past traces, input), a blue band over 2020–2024 (training), an orange cell at 2025 (test)', () => {
  const { svg } = FIGURES['fig-ai'];
  const x = (yr) => {
    const t = findText('fig-ai', String(yr));
    assert.ok(t, String(yr));
    return t.x;
  };
  // 해마다 같은 간격(눈금 16개). 2010·2011은 두 점 가운데 이름 하나(따로 쓰면 31 간격에 글자가 붙는다)
  const step = (x(2025) - x(2020)) / 5;
  const ticks = [...svgShapes(svg, 'path')[0].attrs.d.matchAll(/M([\d.]+) /g)].map((m) => Number(m[1]));
  assert.equal(ticks.length, 16);
  ticks.forEach((t, i) => assert.ok(Math.abs(t - (x(2020) - (10 - i) * step)) < 0.5, `tick ${2010 + i}`));
  const dots = svgShapes(svg, 'circle').filter((c) => c.fill === COLORS.gray);
  assert.deepEqual(dots.map((c) => n(c.attrs.cx)), [ticks[0], ticks[1]]);
  assert.ok(Math.abs(x('2010·2011') - (ticks[0] + ticks[1]) / 2) < 0.5, '2010·2011 label between the two points');
  const band = svgShapes(svg, 'rect').filter((r) => r.fill === COLORS.tier[1]);
  assert.equal(band.length, 1);
  const [bx, bw] = [n(band[0].attrs.x), n(band[0].attrs.width)];
  assert.ok(bx < x(2020) && bx + bw > x(2020) + 4 * step && bx + bw < x(2025), 'band = 2020–2024');
  const test2025 = svgShapes(svg, 'rect').filter((r) => r.fill === COLORS.test);
  assert.equal(test2025.length, 1);
  assert.ok(n(test2025[0].attrs.x) < x(2025) && n(test2025[0].attrs.x) + n(test2025[0].attrs.width) > x(2025), 'orange cell = 2025');
  const labels = textsOf('fig-ai').map((t) => t.lines.join(' / '));
  for (const l of ['과거 흔적(입력)', '2020–2024년 학습 / 자치구 5개 묶음 교차검증', '시험 · 2025년 / 8월 13일 호우']) assert.ok(labels.includes(l), l);
});

test('fig-cv: 5 rows × 5 cells, one orange 검증 cell per row on the diagonal, the rest blue 학습; rows 묶음 1–5 on the left', () => {
  const { svg } = FIGURES['fig-cv'];
  const T = svgTexts(svg);
  const cells = svgShapes(svg, 'rect').filter((r) => r.box && [COLORS.tier[2], COLORS.test].includes(r.fill));
  assert.equal(cells.length, 25);
  const rows = [...new Set(cells.map((c) => n(c.attrs.y)))].sort((a, b) => a - b);
  assert.equal(rows.length, 5);
  rows.forEach((y, r) => {
    const row = cells.filter((c) => n(c.attrs.y) === y).sort((a, b) => n(a.attrs.x) - n(b.attrs.x));
    assert.equal(row.length, 5);
    row.forEach((c, i) => {
      assert.equal(c.fill, i === r ? COLORS.test : COLORS.tier[2], `row ${r + 1} cell ${i + 1}`);
      const label = T.find((t) => JSON.stringify(t.box) === JSON.stringify(c.box));
      assert.deepEqual(label?.lines, [i === r ? '검증' : '학습'], `row ${r + 1} cell ${i + 1}`);
    });
    const head = T.find((t) => t.lines[0] === `묶음 ${r + 1}`);
    assert.ok(head && head.x < Math.min(...cells.map((c) => n(c.attrs.x))) && Math.abs(head.y - (y + n(row[0].attrs.height) / 2)) < 8, `묶음 ${r + 1}`);
  });
});

test('fig-capture: dashed diagonal (random order) and a concave curve (model rank) above it; dashed verticals at 5·10·20% on the same scale', () => {
  const { svg } = FIGURES['fig-capture'];
  const labels = textsOf('fig-capture').map((t) => t.lines.join(' / '));
  for (const l of ['점검한 반지하 주택 누적 비율', '포착 기록 비율', '무작위 순서', '모형 순위', '5%', '10%', '20%']) assert.ok(labels.includes(l), l);
  const dashed = svgShapes(svg, 'line').filter((l) => l.attrs['stroke-dasharray']);
  const diag = dashed.find((l) => n(l.attrs.x2) > n(l.attrs.x1) && n(l.attrs.y2) < n(l.attrs.y1));
  assert.ok(diag, 'diagonal');
  const [x0, y0, x1, y1] = ['x1', 'y1', 'x2', 'y2'].map((k) => n(diag.attrs[k]));
  const diagY = (x) => y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  const curve = svgShapes(svg, 'polyline').filter((p) => p.stroke === COLORS.accent);
  assert.equal(curve.length, 1);
  const pts = curve[0].attrs.points.trim().split(/\s+/).map((p) => p.split(',').map(Number));
  assert.ok(pts.length >= 10);
  assert.deepEqual(pts[0], [x0, y0]);
  assert.deepEqual(pts.at(-1), [x1, y1]);
  pts.forEach(([px, py], i) => {
    assert.ok(py <= diagY(px) + 0.5, `point ${i} above the diagonal`);
    if (i) assert.ok(px > pts[i - 1][0] && py <= pts[i - 1][1], `point ${i}: monotone`);
  });
  // 5·10·20% 세로 점선 = 눈금 글자 자리, 같은 축척(10% = 5%의 2배, 20% = 4배). 5%는 선 왼쪽에 붙여(끝 맞춤) 10%와 띄운다
  const xs = ['5%', '10%', '20%'].map((l) => findText('fig-capture', l).x);
  assert.deepEqual(['5%', '10%', '20%'].map((l) => findText('fig-capture', l).anchor), ['end', 'middle', 'middle']);
  for (const xv of xs) assert.ok(dashed.some((l) => n(l.attrs.x1) === xv && n(l.attrs.x2) === xv), `vertical at ${xv}`);
  assert.ok(Math.abs((xs[1] - x0) - 2 * (xs[0] - x0)) < 0.6 && Math.abs((xs[2] - x0) - 4 * (xs[0] - x0)) < 0.6, JSON.stringify(xs));
});

test('fig-lisa: four quadrant labels in place (오른쪽 위 높음-높음 …), axis names, a point cloud and the slope line through the center', () => {
  const { svg } = FIGURES['fig-lisa'];
  const axes = svgShapes(svg, 'line').filter((l) => l.stroke === COLORS.ink);
  const v = axes.find((l) => l.attrs.x1 === l.attrs.x2);
  const h = axes.find((l) => l.attrs.y1 === l.attrs.y2);
  assert.ok(v && h, 'two axes');
  const [cx, cy] = [n(v.attrs.x1), n(h.attrs.y1)];
  const at = (label) => {
    const t = findText('fig-lisa', label);
    assert.ok(t, label);
    return t;
  };
  for (const [label, right, up] of [['높음-높음', true, true], ['낮음-높음', false, true], ['낮음-낮음', false, false], ['높음-낮음', true, false]]) {
    const t = at(label);
    assert.equal(t.x > cx, right, `${label} side`);
    assert.equal(t.y < cy, up, `${label} height`);
  }
  assert.ok(at('동 잔차').y > cy && at('이웃 동 잔차 평균').y < cy);
  at('기울기 = 전역 공간 자기상관');
  assert.ok(svgShapes(svg, 'circle').length >= 12, 'point cloud');
  const slope = svgShapes(svg, 'line').filter((l) => l.stroke === COLORS.accent && l.attrs['stroke-width'] === '2');
  assert.equal(slope.length, 1);
  const [sx1, sy1, sx2, sy2] = ['x1', 'y1', 'x2', 'y2'].map((k) => n(slope[0].attrs[k]));
  assert.ok(sx2 > sx1 && sy2 < sy1, 'rising slope');
  assert.ok(Math.abs(sy1 + ((cx - sx1) / (sx2 - sx1)) * (sy2 - sy1) - cy) < 1, 'slope line through the center');
});

// ---- 모양 ----

test('main.css: figures are full width with auto height and a caption line; at 512px or narrower only the figure scrolls sideways (min width 480px)', () => {
  const css = readFileSync(new URL('../../web/css/main.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* 용어 풀이'), css.indexOf('/* 용어 풀이 끝 */'));
  const rule = (sel) => {
    const m = new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&')} \\{([^}]*)\\}`).exec(block);
    assert.ok(m, `no rule ${sel}`);
    return m[1];
  };
  const svg = rule('.term-fig svg');
  for (const d of ['width: 100%;', 'height: auto;']) assert.ok(svg.includes(d), d);
  const cap = rule('.term-fig figcaption');
  for (const d of ['color: var(--muted);', 'font-size: 12px;']) assert.ok(cap.includes(d), d);
  assert.ok(rule('.term-fig').includes('margin: 14px 0 0;'));
  // 기준 512px(컨트롤러 추가): 시트 내용 폭 = 화면 − 32px이라 512px 화면에서 480px(SVG 글자 13 × 480/520 = 12px). 그보다 좁으면 최소 폭 480px로 가로 스크롤
  assert.ok(block.includes('@media (max-width: 512px) { .term-fig { overflow-x: auto; } .term-fig svg { min-width: 480px; } }'));
  assert.ok(!block.includes('@media (max-width: 480px)'));
  assert.doesNotMatch(block, /url\(/);
});
