// 수식 조판 도구(용어 풀이 창 개편 Task 1, glossary.js가 쓴다). MathML Core 문자열을 만들고, 브라우저가 직접 조판한다(새 라이브러리·CDN 없음).
// - 글자 도구(mi·mn·mo·mtext)는 글자를 tablehtml.esc로 이스케이프한다. mo의 속성은 MATH_ATTRS 안(display·width 제외)만 받고 값도 이스케이프한다
// - 묶음 도구(row·sub·sup·subsup·frac·sqrt·hat·bar·under·underover·block·inline)는 인자의 모양만 본다: 허용 태그(MATH_TAGS)로 시작하지
//   않는 인자(맨 글자, <mark> 같은 다른 태그 등)는 TypeError. 앞부분만 맞는 조각("<mi>a</mi>x")은 통과하므로 보장이 아니다. 보장은 시험의
//   checkMath(tests/web/mathml_check.js)가 최종 문자열을 검사하는 것이다. space는 길이(1em·0.17em 꼴)만 받는다
// - 쓰는 태그·속성 = MATH_TAGS·MATH_ATTRS 안뿐(tests/web/mathml_check.js checkMath가 본다). 맨 바깥은 수식 상자의 식 = <math display="block">
//   (block), 범례 줄 안 기호 = 속성 없는 <math>(inline). display="block"은 맨 바깥 <math>에만
// - MathML Core의 mathvariant는 normal만 지원하므로 굵은·겹선·필기체 글자는 유니코드 글자(𝐱, 𝟙, 𝓕, ∅)를 mi에 직접 넣는다.
//   한 글자 mi는 기울여 조판되고, 여러 글자 mi(logit·AUC·CV)는 바로 선 글자로 조판된다
// 모듈 최상위에서 DOM을 건드리지 않는다(node에서 import한다: tests/web/mathml.test.js, glossary.js).
import { esc } from './tablehtml.js';

/** 허용 태그. */
export const MATH_TAGS = Object.freeze(['math', 'mrow', 'mi', 'mn', 'mo', 'mtext', 'msub', 'msup', 'msubsup', 'mfrac', 'msqrt', 'mover',
  'munder', 'munderover', 'mspace']);

/** 허용 속성. */
export const MATH_ATTRS = Object.freeze(['display', 'accent', 'movablelimits', 'stretchy', 'lspace', 'rspace', 'width']);

const MO_ATTRS = MATH_ATTRS.filter((a) => a !== 'display' && a !== 'width');
const FRAGMENT = new RegExp(`^<(?:${MATH_TAGS.join('|')})[\\s>]`);
const LENGTH = /^\d+(?:\.\d+)?em$/;

// 묶음 도구의 인자 = MathML 조각 모양(문자열, 허용 태그로 시작). 모양 검사일 뿐이다(보장 = 시험의 checkMath)
function join(tool, parts) {
  for (const p of parts) {
    if (typeof p !== 'string' || !FRAGMENT.test(p)) throw new TypeError(`mathml.${tool}: does not start with an allowed MathML tag: ${String(p).slice(0, 40)}`);
  }
  return parts.join('');
}
const wrap = (tag, tool, parts, open = `<${tag}>`) => `${open}${join(tool, parts)}</${tag}>`;

/** 글자(변수·이름) <mi>. */
export const mi = (s) => `<mi>${esc(s)}</mi>`;
/** 숫자 <mn>. */
export const mn = (s) => `<mn>${esc(s)}</mn>`;
/** 연산자·괄호 <mo>. attrs = {stretchy, lspace, rspace, movablelimits, accent} 중에서만. */
export function mo(s, attrs) {
  const a = Object.entries(attrs ?? {}).map(([k, v]) => {
    if (!MO_ATTRS.includes(k)) throw new RangeError(`mathml.mo: attribute not allowed: ${k}`);
    return ` ${k}="${esc(v)}"`;
  }).join('');
  return `<mo${a}>${esc(s)}</mo>`;
}
/** 글 <mtext>. */
export const mtext = (s) => `<mtext>${esc(s)}</mtext>`;

/** 묶음 <mrow>. */
export const row = (...parts) => wrap('mrow', 'row', parts);
/** 아래 첨자 base_s. */
export const sub = (base, s) => wrap('msub', 'sub', [base, s]);
/** 위 첨자 base^s. */
export const sup = (base, s) => wrap('msup', 'sup', [base, s]);
/** 아래·위 첨자 base_s^p. */
export const subsup = (base, s, p) => wrap('msubsup', 'subsup', [base, s, p]);
/** 분수 num/den. */
export const frac = (num, den) => wrap('mfrac', 'frac', [num, den]);
/** 제곱근. */
export const sqrt = (x) => wrap('msqrt', 'sqrt', [x]);
/** 모자 x̂. */
export const hat = (x) => wrap('mover', 'hat', [x, '<mo>^</mo>'], '<mover accent="true">');
/**
 * 윗줄 x̄(\overline). 늘임 표시(stretchy="true")를 단다: Chrome의 Cambria Math에는 가로로 늘인 ¯가 없어 여러 글자 바탕(AUC)에서도 가운데
 * 글자 위에만 짧게 그려지므로(AŪC), main.css(용어 풀이 블록)가 이 표시로 윗줄을 찾아 글자를 숨기고 바탕 위 선으로 그린다.
 * 그래서 다른 accent(hat 등)에는 stretchy="true"를 달지 않는다.
 */
export const bar = (x) => wrap('mover', 'bar', [x, '<mo stretchy="true">¯</mo>'], '<mover accent="true">');
/** 아래 한계만 있는 연산자(∑_i). */
export const under = (base, s) => wrap('munder', 'under', [base, s]);
/** 아래·위 한계가 있는 연산자(∑_{k=1}^{K}). */
export const underover = (op, lo, hi) => wrap('munderover', 'underover', [op, lo, hi]);
/** 빈 틈 <mspace width>(\, = 0.17em, \quad = 1em, \qquad = 2em). */
export function space(width) {
  if (typeof width !== 'string' || !LENGTH.test(width)) throw new RangeError(`mathml.space: not an em length: ${width}`);
  return `<mspace width="${width}"></mspace>`;
}
/** 맨 바깥 <math display="block">(수식 상자의 식). */
export const block = (...parts) => wrap('math', 'block', parts, '<math display="block">');
/** 맨 바깥 글줄 안 <math>(속성 없음: 범례 줄의 기호). */
export const inline = (...parts) => wrap('math', 'inline', parts);
