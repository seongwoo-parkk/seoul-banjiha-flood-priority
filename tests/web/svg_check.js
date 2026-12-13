// 그림 SVG 문자열 공용 검사(용어 풀이 창 개편 Task 2, web/js/figures.js). figures.test.js(와 뒤 작업의 주제 풀이 시험)가 함께 쓴다.
// checkSvg(svg) → 문제 목록(빈 배열 = 통과):
// - 맨 바깥 = <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 H" role="img" aria-labelledby="ID"> 하나(속성은 이 넷만, 이 차례),
//   첫 자식 = <title id="ID">(글자만, 비어 있지 않음), title은 그 하나뿐, id 중복 없음
// - 요소 ∈ SVG_TAGS(svg는 맨 바깥만, tspan은 text 안만), 속성 ∈ SVG_ATTRS(on*·href·xlink:href·style 없음), 값 안 javascript: 없음,
//   url(은 marker-start·mid·end 속성의 url(#id)만
// - 색(fill·stroke) ∈ SVG_COLORS 또는 none, 글꼴 지정 없음(또는 inherit), 숫자 속성은 단위 없는 숫자
// - 글자(<text>): 글자만 또는 <tspan>만(섞지 않음), 글자 크기(자신 또는 조상 g) ≥ 13(viewBox 단위). 둘째 줄부터 tspan마다 x(줄 처음으로 돌아감)
// - 어림 폭(감사 I6): 줄마다 Σ(한글·전각 1.0, 그 밖 0.55) × 글자 크기. 화살표(→)·곱셈(×)·동그라미 숫자도 전각으로 센다(브리프 규칙보다 넉넉함).
//   x 범위(text-anchor start·middle·end)가 0–520, 세로 범위(기준선 − 0.8 × 크기 ~ 기준선 + 0.25 × 크기)가 0–H 안.
//   <g data-box="x,y,w,h">(첫 자식 rect와 같은 값) 안의 글자는 그 상자 안(좌우 여백 BOX_PAD)
// 파싱 결과(svgRoot·svgTexts·svgShapes)는 그림별 뜻 시험(위치·색·차례)에 쓴다.

export const SVG_TAGS = Object.freeze(['svg', 'g', 'title', 'rect', 'line', 'polyline', 'polygon', 'path', 'circle', 'text', 'tspan', 'defs', 'marker']);
export const SVG_COLORS = Object.freeze(['#084594', '#2171b5', '#6baed6', '#d9d9d9', '#3049C9', '#2E3643', '#9AA3AF', '#E1E4EA', '#E8590C']);
export const SVG_ATTRS = Object.freeze([
  'xmlns', 'viewBox', 'role', 'aria-labelledby', 'id', 'data-box',
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'points', 'd', 'dy',
  'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-opacity', 'stroke-opacity', 'opacity',
  'font-size', 'font-weight', 'font-style', 'font-family', 'text-anchor',
  'marker-start', 'marker-mid', 'marker-end', 'markerWidth', 'markerHeight', 'refX', 'refY', 'orient', 'markerUnits',
]);
export const VIEW_W = 520;
export const MIN_FONT = 13;
export const BOX_PAD = 4;

const ROOT_ONLY = new Set(['xmlns', 'viewBox', 'role', 'aria-labelledby']);
const NUM_ATTRS = new Set(['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'dy', 'stroke-width', 'fill-opacity',
  'stroke-opacity', 'opacity', 'font-size']);
const COLORS_UP = new Set(SVG_COLORS.map((c) => c.toUpperCase()));
const TEXT_PARENTS = new Set(['text', 'tspan', 'title']);
const TAG_RE = /<(\/?)([^\s/>]+)([^>]*?)(\/?)>/g;
const ATTR_RE = /\s+([^\s="]+)="([^"]*)"/y;
const ROOT_RE = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 520 (\d+(?:\.\d+)?)" role="img" aria-labelledby="([A-Za-z][\w-]*)">/;
const NUMBER = /^-?\d+(?:\.\d+)?$/;
const WIDE = /[×ᄀ-ᇿ←-⇿①-⓿⺀-鿿가-힯豈-﫿︰-﹏＀-｠￠-￦]/;
const ZERO = /[̀-ͯ]/; // 결합 부호(폭 없음)

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const isEl = (n) => n.tag !== '#text';
const r1 = (v) => Math.round(v * 10) / 10;

/** 어림 폭(viewBox 단위): Σ(한글·전각 1.0, 결합 부호 0, 그 밖 0.55) × 글자 크기. */
export function estWidth(s, size) {
  return [...String(s)].reduce((w, ch) => w + (ZERO.test(ch) ? 0 : WIDE.test(ch) ? 1 : 0.55), 0) * size;
}

/**
 * SVG 문자열 → 노드 나무({tag, attrs, kids, parent}, 글자 노드 {tag: '#text', value}) + 문법 문제 목록.
 * @param {string} svg
 * @returns {{doc: object, errs: string[]}}
 */
export function parseSvg(svg) {
  const errs = [];
  const doc = { tag: '#doc', attrs: {}, kids: [], parent: null };
  const stack = [doc];
  let at = 0;
  const text = (s) => {
    if (!s) return;
    if (/[<>]/.test(s)) errs.push(`raw < or > in text: ${s}`);
    if (/&(?!(?:amp|lt|gt|quot|#39);)/.test(s)) errs.push(`bare & in text: ${s}`);
    if (!s.trim()) return;
    const top = stack.at(-1);
    if (!TEXT_PARENTS.has(top.tag)) errs.push(`text outside text/tspan/title: ${s.trim()}`);
    else top.kids.push({ tag: '#text', value: decode(s), parent: top });
  };
  for (const m of svg.matchAll(TAG_RE)) {
    text(svg.slice(at, m.index));
    at = m.index + m[0].length;
    const [, isClose, tag, rest, selfClose] = m;
    if (isClose) {
      if (rest.trim()) errs.push(`attributes on a closing tag: ${m[0]}`);
      if (stack.length === 1 || stack.at(-1).tag !== tag) {
        errs.push(`unbalanced </${tag}>${stack.length > 1 ? ` (open <${stack.at(-1).tag}>)` : ''}`);
        return { doc, errs };
      }
      stack.pop();
      continue;
    }
    const attrs = {};
    let pos = 0;
    ATTR_RE.lastIndex = 0;
    for (let a = ATTR_RE.exec(rest); a; a = ATTR_RE.exec(rest)) {
      const [, name, value] = a;
      pos = ATTR_RE.lastIndex;
      if (Object.hasOwn(attrs, name)) errs.push(`duplicate attribute ${name} on <${tag}>`);
      attrs[name] = value;
    }
    if (rest.slice(pos).trim()) errs.push(`malformed attributes on <${tag}>: ${rest}`);
    const node = { tag, attrs, kids: [], parent: stack.at(-1) };
    stack.at(-1).kids.push(node);
    if (!selfClose) stack.push(node);
  }
  text(svg.slice(at));
  if (stack.length > 1) errs.push(`unclosed: ${stack.slice(1).map((n) => `<${n.tag}>`).join('')}`);
  return { doc, errs };
}

/** 노드 아래 모든 요소(문서 차례). */
export const elements = (node) => node.kids.filter(isEl).flatMap((k) => [k, ...elements(k)]);
/** 노드 안 글자 전부. */
export const textOf = (node) => node.kids.map((k) => (k.tag === '#text' ? k.value : textOf(k))).join('');
/** 자신 또는 가장 가까운 조상의 속성 값(없으면 undefined). */
export function inherited(node, name) {
  for (let n = node; n && n.tag !== '#doc'; n = n.parent) if (Object.hasOwn(n.attrs, name)) return n.attrs[name];
  return undefined;
}
/** 가장 가까운 <g data-box> 조상(자신 포함)의 [x, y, w, h](없으면 null). */
export function boxOf(node) {
  for (let n = node; n && n.tag !== '#doc'; n = n.parent) {
    if (n.tag === 'g' && Object.hasOwn(n.attrs, 'data-box')) return n.attrs['data-box'].split(',').map(Number);
  }
  return null;
}
/** 맨 바깥 svg 노드(없으면 null). */
export function svgRoot(svg) {
  const { doc } = parseSvg(svg);
  const tops = doc.kids.filter(isEl);
  return tops.length === 1 && tops[0].tag === 'svg' ? tops[0] : null;
}

// <text> 하나의 줄들: [{node, s, x, y}] + 문제 목록
function textLinesOf(t) {
  const errs = [];
  const kids = t.kids.filter(isEl);
  const spans = kids.filter((k) => k.tag === 'tspan');
  if (kids.length !== spans.length) errs.push(`<text> holds elements other than <tspan>: ${textOf(t)}`);
  if (spans.length && t.kids.some((k) => k.tag === '#text' && k.value.trim())) errs.push(`<text> mixes bare text and <tspan>: ${textOf(t)}`);
  const tx = t.attrs.x;
  const ty = t.attrs.y;
  if (tx === undefined || ty === undefined) errs.push(`<text> without x or y: ${textOf(t)}`);
  if (!spans.length) return { lines: [{ node: t, s: textOf(t), x: Number(tx), y: Number(ty) }], errs };
  let cy = Number(ty);
  const lines = spans.map((sp, i) => {
    if (sp.kids.some(isEl)) errs.push(`<tspan> holds elements: ${textOf(sp)}`);
    if (sp.attrs.y !== undefined) cy = Number(sp.attrs.y);
    if (sp.attrs.dy !== undefined) cy += Number(sp.attrs.dy);
    const x = sp.attrs.x ?? (i === 0 ? tx : undefined);
    if (x === undefined) errs.push(`<tspan> line ${i + 1} without x (each line must restart at x): ${textOf(sp)}`);
    return { node: sp, s: textOf(sp), x: Number(x), y: cy };
  });
  return { lines, errs };
}

/**
 * 그림 글자 목록(문서 차례): 글자 요소마다 {lines: 줄 글자[], x, y(첫 줄), anchor, box, node}.
 * @param {string} svg
 */
export function svgTexts(svg) {
  const root = svgRoot(svg);
  if (!root) return [];
  return elements(root).filter((n) => n.tag === 'text').map((t) => {
    const { lines } = textLinesOf(t);
    return { lines: lines.map((l) => l.s), x: lines[0].x, y: lines[0].y, anchor: inherited(t, 'text-anchor') ?? 'start', box: boxOf(t), node: t };
  });
}

/**
 * 그림 도형 목록(문서 차례): tag 요소마다 {attrs, fill·stroke(상속 포함), box, node}.
 * @param {string} svg
 * @param {string} tag
 */
export function svgShapes(svg, tag) {
  const root = svgRoot(svg);
  if (!root) return [];
  return elements(root).filter((n) => n.tag === tag)
    .map((n) => ({ attrs: n.attrs, fill: inherited(n, 'fill'), stroke: inherited(n, 'stroke'), box: boxOf(n), node: n }));
}

/**
 * @param {string} svg 그림 SVG 문자열
 * @returns {string[]} 문제 목록(빈 배열 = 통과)
 */
export function checkSvg(svg) {
  if (typeof svg !== 'string') return ['not a string'];
  const { doc, errs } = parseSvg(svg);
  const head = ROOT_RE.exec(svg);
  if (!head) errs.push('outer element is not <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 H" role="img" aria-labelledby="…">');
  if (!svg.endsWith('</svg>')) errs.push('content after the outer </svg>');
  const tops = doc.kids.filter(isEl);
  if (tops.length !== 1 || tops[0].tag !== 'svg') {
    errs.push('not exactly one outer <svg>');
    return errs;
  }
  const root = tops[0];
  const H = head ? Number(head[1]) : NaN;
  const labelId = head?.[2];
  if (Object.keys(root.attrs).join() !== 'xmlns,viewBox,role,aria-labelledby') errs.push(`outer <svg> attributes: ${Object.keys(root.attrs).join()}`);
  // 이름표: 첫 자식 <title id = aria-labelledby>(글자만), 그 하나뿐
  const first = root.kids.filter(isEl)[0];
  if (!first || first.tag !== 'title' || first.attrs.id !== labelId || Object.keys(first.attrs).join() !== 'id') {
    errs.push('first child is not <title id="(aria-labelledby)">');
  } else if (!textOf(first).trim() || first.kids.some(isEl)) errs.push('<title> is empty or holds elements');
  const all = elements(root);
  if (all.filter((n) => n.tag === 'title').length !== 1) errs.push('more than one <title>');
  const ids = new Set();
  for (const n of [root, ...all]) {
    if (!SVG_TAGS.includes(n.tag)) errs.push(`element outside SVG_TAGS: <${n.tag}>`);
    if (n.tag === 'svg' && n !== root) errs.push('nested <svg>');
    if (n.tag === 'tspan' && n.parent.tag !== 'text') errs.push('<tspan> outside <text>');
    for (const [name, value] of Object.entries(n.attrs)) {
      if (/^on/i.test(name)) errs.push(`event attribute ${name} on <${n.tag}>`);
      else if (/(?:^|:)href$/i.test(name)) errs.push(`link attribute ${name} on <${n.tag}>`);
      else if (name === 'style') errs.push(`style attribute on <${n.tag}>`);
      else if (!SVG_ATTRS.includes(name)) errs.push(`attribute outside SVG_ATTRS: ${name} on <${n.tag}>`);
      if (ROOT_ONLY.has(name) && n !== root) errs.push(`${name} on <${n.tag}> (outer svg only)`);
      if (/javascript:/i.test(value)) errs.push(`script value ${name}="${value}" on <${n.tag}>`);
      if (/url\(/i.test(value) && !(/^marker-(?:start|mid|end)$/.test(name) && /^url\(#[A-Za-z][\w-]*\)$/.test(value))) {
        errs.push(`url( outside a marker reference: ${name}="${value}" on <${n.tag}>`);
      }
      if ((name === 'fill' || name === 'stroke') && value !== 'none' && !COLORS_UP.has(value.toUpperCase())) {
        errs.push(`color outside SVG_COLORS: ${name}="${value}" on <${n.tag}>`);
      }
      if (name === 'font-family' && value !== 'inherit') errs.push(`font-family="${value}" (inherit the page font)`);
      if (NUM_ATTRS.has(name) && !NUMBER.test(value)) errs.push(`non-numeric ${name}="${value}" on <${n.tag}>`);
      if (name === 'font-size' && Number(value) < MIN_FONT) errs.push(`font-size ${value} < ${MIN_FONT} on <${n.tag}>`);
      if (name === 'id') {
        if (ids.has(value)) errs.push(`duplicate id ${value}`);
        ids.add(value);
      }
      if (name === 'data-box') {
        const b = value.split(',');
        const rect = n.kids.filter(isEl)[0];
        if (n.tag !== 'g') errs.push(`data-box on <${n.tag}> (g only)`);
        else if (b.length !== 4 || !b.every((v) => NUMBER.test(v))) errs.push(`data-box="${value}" is not x,y,w,h`);
        else if (!rect || rect.tag !== 'rect' || ['x', 'y', 'width', 'height'].some((k, i) => Number(rect.attrs[k]) !== Number(b[i]))) {
          errs.push(`data-box="${value}": first child is not the rect with the same x, y, width, height`);
        }
      }
    }
  }
  for (const t of all.filter((n) => n.tag === 'text')) {
    const { lines, errs: lineErrs } = textLinesOf(t);
    errs.push(...lineErrs);
    const box = boxOf(t);
    for (const { node, s, x, y } of lines) {
      if (!s.trim()) {
        errs.push('empty text line');
        continue;
      }
      const size = Number(inherited(node, 'font-size'));
      if (!(size >= MIN_FONT)) {
        errs.push(`text without font-size ≥ ${MIN_FONT}: ${s}`);
        continue;
      }
      const w = estWidth(s, size);
      const anchor = inherited(node, 'text-anchor') ?? 'start';
      const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
      const x1 = x0 + w;
      const top = y - 0.8 * size;
      const bottom = y + 0.25 * size;
      if (!(x0 >= 0 && x1 <= VIEW_W)) errs.push(`text outside 0–${VIEW_W}: "${s}" ${r1(x0)}–${r1(x1)}`);
      if (!(top >= 0 && bottom <= H)) errs.push(`text outside 0–${H} vertically: "${s}" ${r1(top)}–${r1(bottom)}`);
      if (box) {
        const [bx, by, bw, bh] = box;
        if (!(x0 >= bx + BOX_PAD && x1 <= bx + bw - BOX_PAD)) errs.push(`text wider than its box ${box}: "${s}" ${r1(x0)}–${r1(x1)}`);
        if (!(top >= by && bottom <= by + bh)) errs.push(`text outside its box ${box} vertically: "${s}" ${r1(top)}–${r1(bottom)}`);
      }
    }
  }
  return errs;
}
