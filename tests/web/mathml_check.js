// 수식 문자열 공용 검사(용어 풀이 창 개편 Task 1, web/js/mathml.js). mathml.test.js·glossary.test.js(와 뒤 작업의 주제 풀이 시험)가 함께 쓴다.
// checkMath(ml, kind?) → 문제 목록(빈 배열 = 통과):
// - 맨 바깥 = <math display="block">(수식 상자의 식) 또는 속성 없는 <math>(범례 줄 안 기호) 하나, 그 뒤에 아무것도 없음, 안에 <math> 없음.
//   kind = 'block' | 'inline'이면 그 꼴만 받는다(없으면 둘 다)
// - 여는·닫는 태그 짝이 맞음, 태그 ∈ MATH_TAGS, 속성 ∈ MATH_ATTRS(중복 없음, display는 맨 바깥 math에만, 값 안 url(·javascript: 없음)
// - 속성 값 어휘(검토 M8): accent·stretchy·movablelimits = true|false, width·lspace·rspace = CSS 길이(0 또는 숫자 + em·ex·px)
// - 글자는 글자 요소(mi·mn·mo·mtext) 안에만, 이스케이프되지 않은 < > &가 없음, 글자 요소 안에 다른 요소 없음
// - 자식 수가 정해진 요소(msub·msup·mfrac·mover·munder 2, msubsup·munderover 3, mspace 0)는 그 수만큼, 맨 바깥 math는 1개 이상
import { MATH_TAGS, MATH_ATTRS } from '../../web/js/mathml.js';

const TOKEN_TAGS = new Set(['mi', 'mn', 'mo', 'mtext']);
const ARITY = { msub: 2, msup: 2, msubsup: 3, mfrac: 2, mover: 2, munder: 2, munderover: 3, mspace: 0 };
const FLAG = /^(?:true|false)$/;
const CSS_LENGTH = /^(?:0|-?\d+(?:\.\d+)?(?:em|ex|px))$/;
const VALUE = { accent: FLAG, stretchy: FLAG, movablelimits: FLAG, width: CSS_LENGTH, lspace: CSS_LENGTH, rspace: CSS_LENGTH };
const TAG_RE = /<(\/?)([^\s/>]+)([^>]*?)(\/?)>/g;
const ATTR_RE = /\s+([^\s="]+)="([^"]*)"/y;
const OUTER = { block: '<math display="block">', inline: '<math>' };

/**
 * @param {string} ml MathML 문자열
 * @param {'block' | 'inline'} [kind] 맨 바깥 꼴(없으면 둘 다 받는다)
 * @returns {string[]} 문제 목록(빈 배열 = 통과)
 */
export function checkMath(ml, kind) {
  if (typeof ml !== 'string') return ['not a string'];
  const errs = [];
  const outers = kind ? [OUTER[kind]] : Object.values(OUTER);
  if (!outers.some((o) => ml.startsWith(o))) errs.push(`outer element is not ${outers.join(' or ')}`);
  const stack = []; // {tag, kids}
  let done = false; // 맨 바깥 math가 닫혔다
  let at = 0;
  const text = (s) => {
    if (!s) return;
    if (/[<>]/.test(s)) errs.push(`raw < or > in text: ${s}`);
    if (/&(?!(?:amp|lt|gt|quot|#39);)/.test(s)) errs.push(`bare & in text: ${s}`);
    if (!s.trim()) return;
    const top = stack.at(-1);
    if (done || !top) errs.push(`text outside the math element: ${s}`);
    else if (!TOKEN_TAGS.has(top.tag)) errs.push(`text directly inside <${top.tag}>: ${s}`);
  };
  const close = (tag) => {
    const top = stack.pop();
    if (!top || top.tag !== tag) {
      errs.push(`unbalanced </${tag}>${top ? ` (open <${top.tag}>)` : ''}`);
      return false;
    }
    if (Object.hasOwn(ARITY, tag) && top.kids !== ARITY[tag]) errs.push(`<${tag}> has ${top.kids} children, needs ${ARITY[tag]}`);
    if (tag === 'math' && top.kids < 1) errs.push('<math> has no children');
    if (!stack.length) done = true;
    return true;
  };
  for (const m of ml.matchAll(TAG_RE)) {
    text(ml.slice(at, m.index));
    at = m.index + m[0].length;
    const [, isClose, tag, rest, selfClose] = m;
    if (isClose) {
      if (rest.trim()) errs.push(`attributes on a closing tag: ${m[0]}`);
      if (!close(tag)) return errs;
      continue;
    }
    if (!MATH_TAGS.includes(tag)) errs.push(`tag outside MATH_TAGS: ${tag}`);
    if (done) errs.push(`content after the outer math: <${tag}>`);
    else if (tag === 'math' && stack.length) errs.push('nested <math>');
    else if (tag !== 'math' && !stack.length) errs.push(`<${tag}> outside <math>`);
    const top = stack.at(-1);
    if (top) {
      top.kids += 1;
      if (TOKEN_TAGS.has(top.tag) || top.tag === 'mspace') errs.push(`element <${tag}> inside <${top.tag}>`);
    }
    // 속성
    const names = new Set();
    let pos = 0;
    ATTR_RE.lastIndex = 0;
    for (let a = ATTR_RE.exec(rest); a; a = ATTR_RE.exec(rest)) {
      const [, name, value] = a;
      pos = ATTR_RE.lastIndex;
      if (!MATH_ATTRS.includes(name)) errs.push(`attribute outside MATH_ATTRS: ${name} on <${tag}>`);
      if (names.has(name)) errs.push(`duplicate attribute ${name} on <${tag}>`);
      names.add(name);
      if (name === 'display' && tag !== 'math') errs.push(`display on <${tag}>`);
      if (/url\(|javascript:/i.test(value)) errs.push(`unsafe attribute value on <${tag}>: ${value}`);
      if (Object.hasOwn(VALUE, name) && !VALUE[name].test(value)) errs.push(`bad ${name} value on <${tag}>: ${value}`);
    }
    if (rest.slice(pos).trim()) errs.push(`malformed attributes on <${tag}>: ${rest}`);
    if (tag === 'math' && rest !== ' display="block"' && rest !== '') errs.push(`<math> attributes are neither display="block" nor none: ${rest}`);
    stack.push({ tag, kids: 0 });
    if (selfClose && !close(tag)) return errs;
  }
  text(ml.slice(at));
  if (stack.length) errs.push(`unclosed: ${stack.map((s) => `<${s.tag}>`).join('')}`);
  if (!done) errs.push('no closed outer <math>');
  return errs;
}
