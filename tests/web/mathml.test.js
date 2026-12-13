// 수식 조판 도구(용어 풀이 창 개편 Task 1, web/js/mathml.js) 시험.
// - 도구마다 출력 문자열 고정(글자 도구 = 이스케이프, 묶음 도구 = 받은 조각을 그대로 잇는다)
// - 허용 태그·속성 목록(MATH_TAGS·MATH_ATTRS) 고정, 목록 밖 mo 속성은 거부, 묶음 도구 인자는 모양 검사만(허용 태그로 시작하는지.
//   보장은 시험의 checkMath)
// - 공용 검사 함수 checkMath(tests/web/mathml_check.js) 자체 확인: 짝 맞는 태그, 허용 목록, 속성 값 어휘, 맨 바깥 <math display="block">(식)
//   또는 속성 없는 <math>(범례 기호, 계획 감사 A)
// - 수식 모음(formulas.js FORMULAS) 전체 불변식: checkMath 통과, 늘임 표시 stretchy="true"는 윗줄(bar)에만(main.css 윗줄 대체 규칙의 약속)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MATH_TAGS, MATH_ATTRS, mi, mn, mo, mtext, row, sub, sup, subsup, frac, sqrt, hat, bar, under, underover, block, inline, space,
} from '../../web/js/mathml.js';
import { FORMULAS } from '../../web/js/formulas.js';
import { checkMath } from './mathml_check.js';

test('allowed tags and attributes are fixed lists', () => {
  assert.deepEqual(MATH_TAGS, ['math', 'mrow', 'mi', 'mn', 'mo', 'mtext', 'msub', 'msup', 'msubsup', 'mfrac', 'msqrt', 'mover', 'munder',
    'munderover', 'mspace']);
  assert.deepEqual(MATH_ATTRS, ['display', 'accent', 'movablelimits', 'stretchy', 'lspace', 'rspace', 'width']);
  assert.ok(Object.isFrozen(MATH_TAGS) && Object.isFrozen(MATH_ATTRS));
});

test('token tools: fixed output strings, text escaped', () => {
  assert.equal(mi('x'), '<mi>x</mi>');
  assert.equal(mi('logit'), '<mi>logit</mi>');
  assert.equal(mi('𝐱'), '<mi>𝐱</mi>'); // 굵은 글자 = 유니코드 글자(mathvariant 없음)
  assert.equal(mn('2'), '<mn>2</mn>');
  assert.equal(mn(1), '<mn>1</mn>');
  assert.equal(mo('='), '<mo>=</mo>');
  assert.equal(mo('<'), '<mo>&lt;</mo>');
  assert.equal(mo('>'), '<mo>&gt;</mo>');
  assert.equal(mtext('a&b'), '<mtext>a&amp;b</mtext>');
  assert.equal(mtext('"q\''), '<mtext>&quot;q&#39;</mtext>');
  assert.equal(mi('<script>'), '<mi>&lt;script&gt;</mi>');
});

test('mo attributes: only allowed names (no display or width on mo), values escaped', () => {
  assert.equal(mo('(', { stretchy: 'false' }), '<mo stretchy="false">(</mo>');
  assert.equal(mo('∑', { movablelimits: 'false' }), '<mo movablelimits="false">∑</mo>');
  assert.equal(mo('|', { lspace: '0', rspace: '0' }), '<mo lspace="0" rspace="0">|</mo>');
  assert.equal(mo('|', { lspace: '0"><x' }), '<mo lspace="0&quot;&gt;&lt;x">|</mo>');
  assert.equal(mo('+', {}), '<mo>+</mo>');
  for (const bad of [{ onclick: 'x' }, { href: '#' }, { style: 'color: red' }, { mathvariant: 'bold' }, { display: 'block' }, { width: '1em' }]) {
    assert.throws(() => mo('x', bad), RangeError, JSON.stringify(bad));
  }
});

test('layout tools: fixed output strings', () => {
  assert.equal(row(mi('a'), mo('+'), mi('b')), '<mrow><mi>a</mi><mo>+</mo><mi>b</mi></mrow>');
  assert.equal(row(), '<mrow></mrow>');
  assert.equal(sub(mi('x'), mi('i')), '<msub><mi>x</mi><mi>i</mi></msub>');
  assert.equal(sup(mi('e'), mi('ψ')), '<msup><mi>e</mi><mi>ψ</mi></msup>');
  assert.equal(subsup(mi('z'), mi('i'), mn('2')), '<msubsup><mi>z</mi><mi>i</mi><mn>2</mn></msubsup>');
  assert.equal(frac(mi('a'), mn('2')), '<mfrac><mi>a</mi><mn>2</mn></mfrac>');
  assert.equal(sqrt(mi('x')), '<msqrt><mi>x</mi></msqrt>');
  assert.equal(hat(mi('p')), '<mover accent="true"><mi>p</mi><mo>^</mo></mover>');
  // 윗줄 = 늘임 표시(stretchy)가 달린 ¯: Chrome·Cambria Math에서는 main.css가 이 표시로 찾아 바탕 위 선으로 그린다(여러 글자 전체)
  assert.equal(bar(mi('AUC')), '<mover accent="true"><mi>AUC</mi><mo stretchy="true">¯</mo></mover>');
  assert.ok(!hat(mi('p')).includes('stretchy'));
  assert.equal(under(mo('∑'), mi('i')), '<munder><mo>∑</mo><mi>i</mi></munder>');
  assert.equal(underover(mo('∑'), row(mi('k'), mo('='), mn('1')), mi('K')),
    '<munderover><mo>∑</mo><mrow><mi>k</mi><mo>=</mo><mn>1</mn></mrow><mi>K</mi></munderover>');
  assert.equal(space('2em'), '<mspace width="2em"></mspace>');
  assert.equal(space('0.17em'), '<mspace width="0.17em"></mspace>');
  assert.equal(block(mi('x')), '<math display="block"><mi>x</mi></math>');
  assert.equal(block(mi('a'), mo('='), mn('1')), '<math display="block"><mi>a</mi><mo>=</mo><mn>1</mn></math>');
  assert.equal(inline(mi('x')), '<math><mi>x</mi></math>');
  assert.equal(inline(sub(mi('k'), mi('g'))), '<math><msub><mi>k</mi><mi>g</mi></msub></math>');
});

test('layout tools: shape check only (each argument must start with an allowed MathML tag); the guarantee is checkMath in the tests; space takes a length only', () => {
  assert.throws(() => row('x'), TypeError);
  assert.throws(() => frac('<b>1</b>', mn('2')), TypeError);
  assert.throws(() => sub(mi('x'), 'i'), TypeError);
  assert.throws(() => block('<script>alert(1)</script>'), TypeError);
  assert.throws(() => inline('k_g'), TypeError);
  assert.throws(() => sqrt(null), TypeError);
  assert.throws(() => hat(1), TypeError);
  // 허용 태그 이름 전체로 본다("<m"로 시작하는 다른 HTML 태그는 거부)
  assert.throws(() => row('<mark>x</mark>'), TypeError);
  assert.throws(() => row('<meta http-equiv="refresh">'), TypeError);
  assert.throws(() => row('<menu></menu>'), TypeError);
  // 알려진 한계: 앞부분만 맞는 조각은 모양 검사를 통과한다. 최종 문자열은 시험의 checkMath가 거부한다
  for (const leaky of ['<mi>a</mi>x', '<mi>a</mi><img src=x onerror=alert(1)>']) {
    assert.doesNotThrow(() => row(leaky), leaky);
    assert.ok(checkMath(block(row(leaky))).length > 0, leaky);
  }
  for (const bad of ['1', 'em', '1em;x', '"1em"', 'url(x)']) assert.throws(() => space(bad), RangeError, bad);
});

test('checkMath: a tool-built block passes; it catches the wrong outer element, unbalanced or unknown tags, unknown attributes, bare text', () => {
  const good = block(sub(mi('z'), mi('d')), mo('='), frac(row(mi('o'), mo('−'), mi('E')), sqrt(mi('E'))), space('1em'), mo('<'));
  assert.deepEqual(checkMath(good), []);
  assert.deepEqual(checkMath('<math display="block"><mspace width="1em"/></math>'), []);
  assert.ok(checkMath('<math><mi>x</mi></math>', 'block').length > 0, 'no block'); // 속성 없는 <math>는 범례 기호(inline)로만
  const bad = {
    'inline display': '<math display="inline"><mi>x</mi></math>',
    'other outer': '<mrow><mi>x</mi></mrow>',
    unclosed: '<math display="block"><mi>x</mi>',
    mismatched: '<math display="block"><mi>x</mo></math>',
    script: '<math display="block"><script>alert(1)</script></math>',
    foreignObject: '<math display="block"><foreignObject></foreignObject></math>',
    onclick: '<math display="block"><mi onclick="x">a</mi></math>',
    href: '<math display="block"><mi href="#">a</mi></math>',
    style: '<math display="block"><mi style="background: url(x)">a</mi></math>',
    mathvariant: '<math display="block"><mi mathvariant="bold">x</mi></math>',
    'inner display': '<math display="block"><mrow display="block"><mi>x</mi></mrow></math>',
    'unsafe value': '<math display="block"><mspace width="url(x)"></mspace></math>',
    'bare text': '<math display="block"><mrow>x</mrow></math>',
    'text in math': '<math display="block">x</math>',
    'bare &': '<math display="block"><mi>a & b</mi></math>',
    'element in token': '<math display="block"><mi><mn>1</mn></mi></math>',
    arity: '<math display="block"><mfrac><mi>a</mi></mfrac></math>',
    'after math': '<math display="block"><mi>x</mi></math><mi>y</mi>',
    'text after math': '<math display="block"><mi>x</mi></math>y',
    nested: '<math display="block"><math display="block"><mi>x</mi></math></math>',
  };
  for (const [name, ml] of Object.entries(bad)) assert.ok(checkMath(ml).length > 0, name);
  assert.deepEqual(checkMath(null), ['not a string']);
});

test('checkMath: inline <math> (no attributes) for legend symbols; kind picks one outer form', () => {
  const sym = inline(sub(mi('k'), mi('g')));
  assert.deepEqual(checkMath(sym), []);
  assert.deepEqual(checkMath(sym, 'inline'), []);
  assert.ok(checkMath(sym, 'block').length > 0);
  const eq = block(mi('x'));
  assert.deepEqual(checkMath(eq, 'block'), []);
  assert.ok(checkMath(eq, 'inline').length > 0);
  for (const ml of ['<math class="x"><mi>x</mi></math>', '<math display="inline"><mi>x</mi></math>', '<math><mi>x</mi></math><math><mi>y</mi></math>',
    '<math><mrow>k_g</mrow></math>']) assert.ok(checkMath(ml).length > 0, ml);
});

test('checkMath: attribute value vocabulary (true|false flags, CSS lengths) and a non-empty outer math', () => {
  const ok = [
    block(mo('(', { stretchy: 'false' }), mi('x'), mo(')', { stretchy: 'true' })),
    block(mo('|', { lspace: '0', rspace: '0.17em' }), mo('∑', { movablelimits: 'false' }), space('2em')),
    '<math display="block"><mover accent="false"><mi>x</mi><mo>^</mo></mover></math>',
    '<math display="block"><mspace width="-0.5em"></mspace></math>',
    '<math display="block"><mo lspace="2px" rspace="0.5ex">=</mo></math>',
  ];
  for (const ml of ok) assert.deepEqual(checkMath(ml), [], ml);
  const bad = [
    '<math display="block"><mover accent="foo"><mi>x</mi><mo>^</mo></mover></math>',
    '<math display="block"><mo stretchy="yes">(</mo></math>',
    '<math display="block"><mo movablelimits="">∑</mo></math>',
    '<math display="block"><mspace width="banana"></mspace></math>',
    '<math display="block"><mspace width="1"></mspace></math>',
    '<math display="block"><mo lspace="thickmathspace">=</mo></math>',
    '<math display="block"><mo rspace="1em 2em">=</mo></math>',
    '<math display="block"></math>',
    '<math></math>',
  ];
  for (const ml of bad) assert.ok(checkMath(ml).length > 0, ml);
});

// 윗줄 대체 규칙(main.css 용어 풀이 블록)의 약속: 늘임 표시 stretchy="true"는 윗줄 ¯에만, accent mover의 마지막 자식으로만 쓴다
// (다른 늘이는 accent(→·⏞·넓은 모자)에 달면 CSS가 그 글자를 숨기고 평평한 선을 그린다). 수식 모음 전체(Task 3이 더하는 주제 풀이 식 포함)를 본다.
// 재검토 N1: 속성이 더 붙은 꼴(<mo lspace="0" stretchy="true">)도 속성 순서와 무관하게 잡는다
const stretchyMisuse = (s) => [...s.matchAll(/<mo\b[^>]*\bstretchy="true"[^>]*>([^<]*)<\/mo>(<\/mover>)?/g)]
  .filter((m) => !(m[1] === '¯' && m[2])).map((m) => m[0]);

test('FORMULAS invariant: every formula and legend symbol passes checkMath; stretchy="true" only as the bar ¯ closing an accent mover', () => {
  // 검사 자체: 윗줄은 통과, 다른 늘이는 accent·마지막이 아닌 자리는 걸린다
  assert.deepEqual(stretchyMisuse(block(bar(mi('AUC')), mo('='), bar(mi('r')))), []);
  assert.equal(stretchyMisuse('<math display="block"><mover accent="true"><mi>v</mi><mo stretchy="true">→</mo></mover></math>').length, 1);
  assert.equal(stretchyMisuse('<math display="block"><mrow><mo stretchy="true">¯</mo><mi>x</mi></mrow></math>').length, 1);
  // 속성이 더 붙은 꼴(순서 무관)도 걸린다(N1)
  for (const tag of ['<mo lspace="0" stretchy="true">', '<mo stretchy="true" rspace="0">', '<mo lspace="0" stretchy="true" rspace="0">']) {
    assert.equal(stretchyMisuse(`<math display="block"><mover accent="true"><mi>v</mi>${tag}→</mo></mover></math>`).length, 1, tag);
    assert.equal(stretchyMisuse(`<math display="block"><mrow>${tag}(</mo><mi>x</mi></mrow></math>`).length, 1, tag);
  }
  // stretchy="false"·다른 속성 이름 끝이 stretchy인 꼴은 늘임 표시가 아니다
  assert.deepEqual(stretchyMisuse(block(mo('(', { stretchy: 'false' }), mi('x'), mo(')', { stretchy: 'false' }))), []);
  assert.deepEqual(stretchyMisuse('<math display="block"><mo xstretchy="true">(</mo></math>'), []);
  const names = Object.keys(FORMULAS);
  assert.ok(names.length >= 15, String(names.length));
  for (const [name, { ml, legend }] of Object.entries(FORMULAS)) {
    assert.deepEqual(checkMath(ml, 'block'), [], name);
    const syms = legend.map(([sym]) => sym).filter((sym) => sym !== null);
    for (const sym of syms) assert.deepEqual(checkMath(sym, 'inline'), [], `${name}: ${sym}`);
    for (const s of [ml, ...syms]) assert.deepEqual(stretchyMisuse(s), [], `${name}: stretchy="true" is reserved for bar() (last child of an accent mover)`);
  }
});
