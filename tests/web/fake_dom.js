// 시험용 가짜 DOM(F16). 화면 모듈의 init*(root, ctx, setState, onError)를 브라우저 없이 부르는 만큼만 흉내 낸다.
// - root.querySelector(sel)는 선택자마다 요소 하나를 만들어 기억한다(같은 선택자 → 같은 요소, els로 꺼내 본다)
// - globalThis.document에 createElement·addEventListener·activeElement·body를 둔다. 시험 t가 끝나면 원래 값으로 돌린다
// - 요소는 글자(textContent)·hidden·disabled·자식 목록·style·classList 표지만 기억한다. querySelector(All)은 빈 결과다(표 안 링크·단추를 찾지 않는다).
//   크기(clientWidth·offsetHeight 등)는 없다. 필요한 시험이 els의 요소에 직접 넣는다
// - fakeMedia(t, matches)는 globalThis.matchMedia를 흉내 낸다(돌려준 객체의 matches를 바꾸면 화면 폭이 바뀐 것과 같다)
// 이 파일은 시험이 아니다(node --test "tests/web/*.test.js"가 고르지 않는다).

export function fakeElement(tag = 'div') {
  return {
    tagName: tag.toUpperCase(),
    textContent: '',
    className: '',
    hidden: false,
    disabled: false,
    value: '',
    dataset: {},
    style: {},
    attrs: {},
    children: [],
    isConnected: true,
    classList: (() => {
      const on = new Set(); // className과 따로 기억한다(화면 모듈이 classList로 단 표지만 본다)
      return {
        add: (...c) => c.forEach((x) => on.add(x)),
        remove: (...c) => c.forEach((x) => on.delete(x)),
        toggle: (c, force) => { const v = force ?? !on.has(c); if (v) on.add(c); else on.delete(c); return v; },
        contains: (c) => on.has(c),
      };
    })(),
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener() {},
    append(...c) { this.children.push(...c); },
    replaceChildren(...c) { this.children = c; },
    querySelector: () => null,
    querySelectorAll: () => [],
    contains: () => false,
    focus() {},
    select() {},
  };
}

/** @returns {{root: object, els: Map<string, object>}} */
export function fakeDom(t) {
  const els = new Map();
  const root = fakeElement('section');
  root.querySelector = (sel) => {
    if (!els.has(sel)) els.set(sel, fakeElement());
    return els.get(sel);
  };
  const had = Object.hasOwn(globalThis, 'document');
  const orig = globalThis.document;
  globalThis.document = { createElement: fakeElement, addEventListener() {}, activeElement: null, body: fakeElement('body') };
  t.after(() => {
    if (had) globalThis.document = orig;
    else delete globalThis.document;
  });
  return { root, els };
}

/**
 * globalThis.matchMedia 가짜. 어떤 질의든 같은 객체를 돌려준다(화면 모듈은 좁은 화면 질의 하나만 본다). 시험 t가 끝나면 원래 값으로 돌린다.
 * @returns {{matches: boolean}}
 */
export function fakeMedia(t, matches) {
  const media = { matches, addEventListener() {}, removeEventListener() {} };
  const had = Object.hasOwn(globalThis, 'matchMedia');
  const orig = globalThis.matchMedia;
  globalThis.matchMedia = () => media;
  t.after(() => {
    if (had) globalThis.matchMedia = orig;
    else delete globalThis.matchMedia;
  });
  return media;
}

/** 대기 중인 Promise 처리(then·catch)가 모두 돈 뒤로 넘어간다. */
export const settle = () => new Promise((r) => setTimeout(r, 0));
