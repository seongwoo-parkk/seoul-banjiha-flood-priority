// 화면 문구 시험(2026-11-30 쉬운 말 명세).
// 화면에 개발 용어가 남지 않았는지 본다: index.html·404.html 본문(HTML 주석 제외)과 화면 모듈(view_*.js, map.js, main.js)의
// 문자열 상수(주석 제외)에 개발 용어가 없어야 한다. 화면 모듈의 주석과 데이터 계약 파일(web/data/*)은 보지 않는다.
// index.html은 절 단위로 범위를 나눠 본다(F6, 아래 TERM_SCOPE): 소개 절 #s1·#s2와 절 밖(머리·탭·하위 내비·띠·바닥글)은 모두 금지,
// 담당자 탭(#s3·#s4)은 '시나리오'만 허용, 발표용 분석 절(#s5–#s9)은 분석 용어를 써야 해서 용어 금지 검사에서 뺀다.
// 화면 모듈 중 담당자 탭 ③을 그리는 view_scenario.js(F12)는 고정 용어 "강우 시나리오"만 허용한다(SCREEN_FIXED_TERMS).
// 구역 상세 패널 view_panel.js(F14)는 담당자 탭 #s3 마크업과 같이 '시나리오'를 허용한다(브리프 고정 꼴 "시간당 Nmm(시나리오)").
// 담당자 탭 금지어 시험(F16에서 이 파일로 모음): 담당자 탭 화면 모듈(③ view_scenario.js·view_list.js·view_panel.js, ④ view_dong.js)과
// 문안 모듈 report.js의 문자열 상수(주석 제외), index.html #s3·#s4 마크업(주석 제외)에 OFFICIAL_FORBIDDEN이 없어야 한다.
// 예외는 고정 문구 "침수 확률 아님"과 건축물 값 꼬리표 "구역 평균"이다. 담당자 탭 알림은 합니다체 한 문장이다.
// 안내 문장이 합니다체인지도 본다(index.html 본문 전체 — 발표용 분석 절 포함 — 와 화면 고정 문구 상수).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  NOTICE_TEXT, HEADER, SUBHEADER, USAGE_TITLE, USAGE_LINES, FIXED_NOTICES, LEGEND_CAPTION, legendRows, LEGEND_LINES, NO_RANK_NOTICE,
  CELLS_LOADING, cellsFailedText, RAIN_LEGEND_CAPTION, scenarioTag,
} from '../../web/js/view_scenario.js';
import { COPY_OK, COPY_FAIL } from '../../web/js/view_list.js';
import { RANK_BASIS } from '../../web/js/report.js';
import { INFO_FAIL, NO_TIER_NOTICE, PANEL_BASIS } from '../../web/js/view_panel.js';
import { CARD_TEXT, CAUTION, cautionHtml } from '../../web/js/view_dong.js';
import { FACT_TEMPLATES } from '../../web/js/view_story.js';
import { SECTIONS, TABS } from '../../web/js/state.js';
import { refsHtml } from '../../web/js/refs.js';
import { s7Html, s8Html, s5Html, s9Html, s6Html } from '../../web/js/view_evidence.js';
import { courseHtml } from '../../web/js/view_course.js';
import { INTERNAL_RE } from '../../web/js/labels.js';

const read = (rel) => readFileSync(new URL(`../../web/${rel}`, import.meta.url), 'utf8');

// 명세 "시험" 절의 9개 용어와, 명세 원칙 1·용어표에서 바꾼 표기(칸·필지 수·가림·최대 60분·동 카드·우선 구역·구 평균 대비)
const SPEC_TERMS = ['P4', '상대 위험', '실황', '점검량', '기록 창', 'FLQ', '입지 민감도', '시나리오', '모형값'];
const MORE_TERMS = ['칸', '필지 수', '가림', '최대 60분', '동 카드', '우선 구역', '평균 대비'];
const TERMS = [...SPEC_TERMS, ...MORE_TERMS];
// 기존 화면 모듈은 모두 본다. 발표용 분석 절을 그리는 view_evidence.js(F8)는 분석 용어(FLQ·입지 민감도·시나리오)를 써야 해서 넣지 않는다
// 구역 카드 색 근거(why.js, 설명 Task 3)도 담당자 탭 화면 모듈이다
const SCREEN_JS = ['js/view_scenario.js', 'js/view_list.js', 'js/view_panel.js', 'js/view_dong.js', 'js/view_story.js', 'js/map.js', 'js/main.js', 'js/why.js'];
// 담당자 탭 금지어(Global Constraints, F16 브리프). 예외(고정 문구 "침수 확률 아님", 건축물 값 꼬리표 "구역 평균")를 지운 뒤
// 낱말 목록과 정규식을 본다. 검사 대상은 담당자 탭 화면 모듈·문안 모듈의 문자열 상수와 index.html #s3·#s4 마크업이다.
// 설명 계획(2026-12-12)이 정한 색 근거 구절 넷은 글자 그대로만 예외다(낱말 "구 평균" 단독은 여전히 걸린다):
// ×1 정의(흐름도 5단계·카드 머리·문안), 카드 곱 줄 끝 둘(강우 미적용·적용, Ruling 18), 양의 몫이 없을 때 요약
const OFFICIAL_FORBIDDEN = ['점수', '구 평균', '서울 평균', '배수', '위험도', '상대 위험', '확률', '모형값', '조건 유사도', '영향도'];
const OFFICIAL_FORBIDDEN_RE = /평균의 [\d.]+배/g;
const OFFICIAL_EXCEPTIONS = ['침수 확률 아님', '구역 평균', '×1 = 조건 몫이 모두 구 평균인 경우', '조건 몫이 모두 구 평균인 경우 대비 이 구역 값',
  '조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값', '모든 조건이 구 평균 조건 이하'];
// 흐름도(flow.js, 담당자 탭 접힌 상자 #s3-how에도 보인다)와 색 근거(why.js)도 같은 금지어 목록으로 본다(설명 Task 4 검토 이월)
const OFFICIAL_JS = ['js/view_scenario.js', 'js/view_list.js', 'js/view_panel.js', 'js/view_dong.js', 'js/report.js', 'js/flow.js', 'js/why.js'];
const OFFICIAL_SECTIONS = ['s3', 's4'];
/** 담당자 탭 금지어 일치 목록(예외를 지운 뒤). 빈 배열이면 통과. */
// 정규식은 예외를 지우기 전 글자에 쓴다("구역 평균의 3배"처럼 예외 꼬리표에 붙은 배수 표현도 걸리게)
function officialHits(text) {
  const t = OFFICIAL_EXCEPTIONS.reduce((s, e) => s.replaceAll(e, ''), text);
  return [...OFFICIAL_FORBIDDEN.filter((w) => t.includes(w)), ...(text.match(OFFICIAL_FORBIDDEN_RE) ?? [])];
}
// 담당자 탭 알림·안내 문장은 한 문장이다: 괄호 안을 뺀 뒤 공백·끝 앞의 마침표가 하나(날짜 2026.10 같은 숫자 사이 점은 세지 않는다)
const withoutParens = (t) => t.replace(/\([^)]*\)/g, '');
const sentenceCount = (t) => (withoutParens(t).match(/\.(?=\s|$)/g) ?? []).length;
// 화면 모듈별로 허용하는 고정 용어. 담당자 탭 ③(view_scenario.js)의 메뉴 이름·표지·고정 안내에 든 "강우 시나리오"(설계 §5.10)만 뺀 뒤
// 나머지 용어를 모두 검사한다(낱말 '시나리오' 단독이나 다른 꼴은 여전히 걸린다)
const SCREEN_FIXED_TERMS = { 'js/view_scenario.js': ['강우 시나리오'], 'js/view_panel.js': ['시나리오'] };
const screenHits = (file, text) => termHits((SCREEN_FIXED_TERMS[file] ?? []).reduce((t, fixed) => t.replaceAll(fixed, ''), text), TERMS);

// index.html 용어 금지 범위(F6). 모든 절(state.SECTIONS)이 범위를 하나씩 가져야 한다(새 절이 검사에서 조용히 빠지지 않게).
// - 담당자 탭: '시나리오'만 허용한다(고정 용어 "강우 시나리오", 설계 §5.10)
// - 발표용 분석 절 s5–s9: 분석 용어를 써야 해서 용어 금지 검사에서 뺀다(합니다체 검사는 한다)
// - 참고문헌 절 s10(화면 v3 Task 7): 마크업은 제목과 목록 자리뿐(목록은 refs.js가 그린다)이라 소개 절 #s1·#s2처럼 모두 금지
// - 수업 대응 절 s11(화면 v3 Task 6): 과제 기준 문장과 분석 절 이름(FLQ·강우 시나리오 등)을 옮겨 적어 분석 절처럼 뺀다
// - 절 밖(머리·탭 막대·하위 내비·띠·바닥글): 모두 금지하되, 하위 내비의 분석 절 제목 "⑥ 강우 시나리오 분석"에 든 고정 용어
//   "강우 시나리오"만 허용한다(낱말 '시나리오' 단독이나 다른 꼴은 여전히 걸린다)
const OFFICIAL_TERMS = TERMS.filter((t) => t !== '시나리오');
const NO_TERMS = [];
const TERM_SCOPE = {
  s1: TERMS, s2: TERMS, s3: OFFICIAL_TERMS, s4: OFFICIAL_TERMS, s5: NO_TERMS, s6: NO_TERMS, s7: NO_TERMS, s8: NO_TERMS, s9: NO_TERMS,
  s10: TERMS, s11: NO_TERMS,
};
const OUTSIDE_FIXED_TERM = '강우 시나리오';
const termHits = (text, terms) => terms.filter((t) => text.includes(t));
const outsideHits = (text) => termHits(text.replaceAll(OUTSIDE_FIXED_TERM, ''), TERMS);

/**
 * HTML(주석을 뺀 것)을 바깥 절과 그 밖으로 나눈다. 바깥 절은 <main> 안의 `<section id="sN"`에서 시작해 다음 바깥 절의 시작이나
 * </main> 앞에서 끝난다. 안쪽 절(`<section class=…>`, `id="s2-…"` 같은 id)은 바깥 절에 들어간다.
 * @returns {{ outside: string, sections: Record<string, string> }} outside = <main> 앞·뒤와 <main> 안 첫 절 앞
 */
function pageParts(html) {
  const open = html.indexOf('<main>');
  const close = html.indexOf('</main>');
  assert.ok(open >= 0 && close > open, 'main element');
  const sections = {};
  let outside = html.slice(0, open);
  for (const chunk of html.slice(open + '<main>'.length, close).split(/(?=<section id="s\d+")/)) {
    const id = chunk.match(/^<section id="(s\d+)"/)?.[1];
    if (!id) outside += chunk;
    else {
      assert.ok(!Object.hasOwn(sections, id), `duplicate section ${id}`);
      sections[id] = chunk;
    }
  }
  return { outside: outside + html.slice(close), sections };
}

// 정규식 글자값으로 읽는 '/' 앞의 글자와 낱말(그 밖의 글자·낱말 뒤의 '/'는 나눗셈)
const REGEX_AFTER_CHAR = new Set([...'(,=:[!&|?{;+-*%<>~^']);
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);

/**
 * JS 소스의 문자열 상수('…', "…", `…`의 글자 부분). 주석(//, /* … *\/)과 정규식 글자값(/…/flags)은 건너뛴다.
 * 템플릿의 ${…} 안은 코드로 읽는다(안의 문자열·중첩 템플릿도 모은다).
 * 한계: '/'가 정규식인지 나눗셈인지는 앞 글자·낱말로만 판별한다(파서 없음). 그래서 ')' ']' '}' 뒤에 오는 정규식
 * (예: `if (x) /re/.test(y)`, 블록 끝 `}` 다음 줄의 `/re/`)은 나눗셈으로 잘못 읽어 그 안의 따옴표를 문자열 시작으로
 * 볼 수 있다. 화면 모듈에는 그런 꼴이 없고, 판별 규칙은 아래 자체 시험의 예제 소스로 확인한다.
 */
function jsStrings(src) {
  const out = [];
  let i = 0;
  const isRegexStart = () => {
    let j = i - 1;
    while (j >= 0 && /\s/.test(src[j])) j -= 1;
    if (j < 0) return true;
    if (REGEX_AFTER_CHAR.has(src[j])) return true;
    let k = j;
    while (k >= 0 && /[\w$]/.test(src[k])) k -= 1;
    return REGEX_AFTER_WORD.has(src.slice(k + 1, j + 1));
  };
  const regex = () => {
    let inClass = false;
    i += 1;
    while (i < src.length && src[i] !== '\n') {
      if (src[i] === '\\') i += 2;
      else {
        if (src[i] === '[') inClass = true;
        else if (src[i] === ']') inClass = false;
        else if (src[i] === '/' && !inClass) break;
        i += 1;
      }
    }
    i += 1;
    while (i < src.length && /[a-z]/.test(src[i])) i += 1; // 플래그
  };
  const quoted = (q) => {
    let s = '';
    i += 1;
    while (i < src.length && src[i] !== q) {
      if (src[i] === '\\') { s += src[i + 1]; i += 2; } else { s += src[i]; i += 1; }
    }
    i += 1;
    out.push(s);
  };
  const template = () => {
    let s = '';
    i += 1;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { s += src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') {
        i += 2;
        s += ' ';
        code(true);
        i += 1; // 닫는 }
      } else { s += src[i]; i += 1; }
    }
    i += 1;
    out.push(s);
  };
  function code(inTemplate) {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { const j = src.indexOf('\n', i); i = j < 0 ? src.length : j; continue; }
      if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 2; continue; }
      if (c === '/' && isRegexStart()) { regex(); continue; }
      if (c === "'" || c === '"') { quoted(c); continue; }
      if (c === '`') { template(); continue; }
      if (c === '{') depth += 1;
      else if (c === '}') {
        if (depth === 0 && inTemplate) return;
        depth -= 1;
      }
      i += 1;
    }
  }
  code(false);
  return out;
}

const htmlText = (html) => html.replace(/<!--[\s\S]*?-->/g, ''); // 주석만 뺀다(속성 aria-label·title도 본다)

// ③ 지도 틀(<div class="map-wrap">)의 [시작, 닫는 </div> 위치]. div 깊이를 세어 짝 맞는 닫는 태그를 찾는다
function mapFrame(s3) {
  const wrapAt = s3.indexOf('<div class="map-wrap">');
  assert.ok(wrapAt >= 0, 'map frame');
  const divs = /<div\b|<\/div>/g;
  divs.lastIndex = wrapAt;
  let depth = 0;
  for (let m = divs.exec(s3); m; m = divs.exec(s3)) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (depth === 0) return [wrapAt, m.index];
  }
  assert.fail('map frame is not closed');
}

// 자체 시험은 시험 안의 예제 소스만 쓴다(화면 모듈의 주석 내용에 기대지 않는다)
test('jsStrings reads string constants, skips comments and regex literals (self-check on example source)', () => {
  const src = [
    String.raw`// 상대 위험 주석: it's "quoted" /x/ (/y/`,
    "const a = '위험도'; /* P4 'x' \"y\" */ const b = `구 ${x ? `안 ${'중첩'}` : \"밖\"} 끝`; // 시나리오",
    String.raw`const r = /['"\/]+/g; const c = (n) / 2 / m; const d = '나눗셈 뒤'; // FLQ 'z'`,
    String.raw`if (/a'b[/]c/.test(s)) e = 'ok'; const f = x.split(/,/)[0];`,
    String.raw`function g(t) { return /"/.test(t) ? 'yes' : 'no'; }`,
    '/* 여러 줄',
    "   주석 '모형값' */ const h = \"끝\";",
  ].join('\n');
  assert.deepEqual(jsStrings(src).sort(), ['위험도', '구   끝', '안  ', '중첩', '밖', '나눗셈 뒤', 'ok', 'yes', 'no', '끝'].sort());
  // 주석·정규식 안의 용어와 따옴표는 문자열로 읽지 않는다
  for (const t of ['상대 위험', 'P4', '시나리오', 'FLQ', '모형값', 'x', 'y', 'z']) assert.ok(!jsStrings(src).includes(t), t);
  // 나눗셈은 정규식으로 읽지 않는다: 나눗셈 뒤의 문자열이 남는다
  assert.deepEqual(jsStrings("const q = a / b; const w = 'w'; const v = c / d / 'e';"), ['w', 'e']);
  // 실제 화면 모듈에서도 문자열을 읽는다
  for (const f of SCREEN_JS) assert.ok(jsStrings(read(f)).length > 0, f);
  assert.ok(jsStrings(read('js/view_scenario.js')).some((s) => s.includes('점검 범위')));
  assert.ok(jsStrings(read('js/view_dong.js')).some((s) => s.includes('주민 구성 (동 전체 기준)')));
});

test('screen fixed-term allowance: only "강우 시나리오" in view_scenario.js, everything else still caught (self-check)', () => {
  assert.deepEqual(screenHits('js/view_scenario.js', '강우 시나리오 적용 중'), []);
  assert.deepEqual(screenHits('js/view_scenario.js', '가상 시나리오'), ['시나리오']);
  assert.deepEqual(screenHits('js/view_scenario.js', '강우 시나리오 · 칸 · 상대 위험'), ['상대 위험', '칸']);
  assert.deepEqual(screenHits('js/view_dong.js', '강우 시나리오'), ['시나리오']); // 다른 화면 모듈에는 허용하지 않는다
  assert.ok(jsStrings(read('js/view_scenario.js')).some((s) => s.includes('강우 시나리오'))); // 허용이 실제로 쓰인다
  // 구역 상세 패널: #s3 마크업과 같이 '시나리오'만 허용(나머지 용어는 걸린다)
  assert.deepEqual(screenHits('js/view_panel.js', '시간당 80mm(시나리오)'), []);
  assert.deepEqual(screenHits('js/view_panel.js', '시나리오 · 칸 · 모형값'), ['모형값', '칸']);
  assert.ok(jsStrings(read('js/view_panel.js')).some((s) => s.includes('(시나리오)')));
});

// 범위 나누기 자체 시험은 시험 안의 예제 HTML만 쓴다
test('pageParts splits outer sections from the rest; term scopes apply per part (self-check on example HTML)', () => {
  const ex = '<header><nav data-tab-nav="intro"><a>⑥ 강우 시나리오 분석</a></nav></header><main><p>앞</p>'
    + '<section id="s1" hidden><h1>①</h1><section class="s2-col" aria-labelledby="s2-before"><h2 id="s2-before">안쪽</h2></section>FLQ</section>'
    + '<section id="s3"><p>강우 시나리오 메뉴</p></section><section id="s7"><p>FLQ·입지 민감도·시나리오</p></section></main><footer>끝</footer>';
  const p = pageParts(ex);
  assert.deepEqual(Object.keys(p.sections), ['s1', 's3', 's7']);
  assert.ok(p.sections.s1.includes('<h2 id="s2-before">안쪽</h2>') && p.sections.s1.endsWith('FLQ</section>')); // 안쪽 절은 바깥 절에 든다
  assert.equal(p.outside, '<header><nav data-tab-nav="intro"><a>⑥ 강우 시나리오 분석</a></nav></header><p>앞</p></main><footer>끝</footer>');
  assert.deepEqual(termHits(p.sections.s1, TERM_SCOPE.s1), ['FLQ']);
  assert.deepEqual(termHits(p.sections.s3, TERM_SCOPE.s3), []); // 담당자 탭: '시나리오' 허용
  assert.deepEqual(termHits(p.sections.s3, TERM_SCOPE.s1), ['시나리오']); // 같은 문장이 소개 절이면 걸린다
  assert.deepEqual(termHits(p.sections.s7, TERM_SCOPE.s7), []); // 분석 절: 검사하지 않는다
  assert.deepEqual(outsideHits(p.outside), []); // 절 밖: 고정 용어 "강우 시나리오"만 허용
  assert.deepEqual(outsideHits('<nav><a>가상 시나리오</a><a>칸</a></nav>'), ['시나리오', '칸']);
  assert.throws(() => pageParts('<main><section id="s1"></section><section id="s1"></section></main>'), /duplicate section s1/);
});

test('every section has a term scope; the official tab allows only 시나리오', () => {
  assert.deepEqual(Object.keys(TERM_SCOPE), [...SECTIONS]);
  for (const s of TABS.official) assert.deepEqual(TERM_SCOPE[s], OFFICIAL_TERMS, s);
  assert.deepEqual(TERMS.filter((t) => !OFFICIAL_TERMS.includes(t)), ['시나리오']);
  for (const s of ['s1', 's2']) assert.deepEqual(TERM_SCOPE[s], TERMS, s); // 소개 절 중 문제·현재 대응 절은 모두 금지
});

test('no developer terms in the page body: outside sections, #s1 #s2, official tab (index.html, 404.html without comments)', () => {
  const { outside, sections } = pageParts(htmlText(read('index.html')));
  assert.deepEqual(Object.keys(sections).sort(), [...SECTIONS].sort()); // 절을 모두 찾았다(빈 검사가 아니다)
  for (const marker of ['<nav id="tabs"', 'data-tab-nav="official"', 'data-tab-nav="intro"', '<footer']) assert.ok(outside.includes(marker), marker);
  assert.deepEqual(outsideHits(outside), [], 'outside sections');
  for (const [id, text] of Object.entries(sections)) assert.deepEqual(termHits(text, TERM_SCOPE[id]), [], `#${id}`);
  const text404 = htmlText(read('404.html'));
  for (const t of TERMS) assert.ok(!text404.includes(t), `404.html: ${t}`);
  assert.ok(read('index.html').includes('<!--')); // 주석은 있고 빼고 본다
});

// ⑧ 참고문헌(#s10) 화면 글자: refs.js가 그리는 상자 제목·안내 줄도 #s10 범위(TERMS 모두 금지)로 본다. 인용 항목(li[data-ref])만 뺀다
// (문헌 제목·학술지명을 원문 그대로 옮겨 적는 자리라서. 요소 단위로만 빼고, 뺀 수 = 항목 수)
test('no developer terms in the references screen copy (refsHtml outside the citation entries)', () => {
  const h = refsHtml();
  const entries = h.match(/<li data-ref="[^"]+">[\s\S]*?<\/li>/g) ?? [];
  assert.equal(entries.length, h.split('data-ref=').length - 1);
  const text = h.replace(/<li data-ref="[^"]+">[\s\S]*?<\/li>/g, '').replace(/<[^>]+>/g, ' ');
  assert.ok(text.includes('형식과 꼬리표') && text.includes('보는 법')); // 상자 제목·안내 줄을 실제로 본다
  assert.deepEqual(termHits(text, TERM_SCOPE.s10), []);
  assert.deepEqual(termHits('확인하지 못한 칸(쪽 등)', TERM_SCOPE.s10), ['칸']); // 자체 확인: 같은 범위가 옛 안내 줄을 잡는다
});

// 탭 막대·하위 내비 문구와 순서(F6 인터페이스). 소개 탭 하위 내비 이름은 그 절의 제목과 같다.
// 화면 v3 Task 6: 셋째 탭 "수업 대응"(절 s11 하나)은 하위 내비가 없다. Task 7: 소개 탭 하위 내비 끝에 "⑧ 참고문헌"(s10)
test('tab bar and sub-navs: labels, order from state TABS, intro labels equal the section titles', () => {
  const html = htmlText(read('index.html'));
  assert.match(html, /<nav id="tabs"[^>]*>\s*<a href="#s3" data-tab="official">담당자용<\/a>\s*<a href="#s1" data-tab="intro">서비스 소개·검증<\/a>\s*<a href="#s11" data-tab="course">수업 대응<\/a>\s*<\/nav>/);
  assert.deepEqual([...html.matchAll(/<a href="#(s\d+)" data-tab="(\w+)">/g)].map((m) => [m[2], m[1]]),
    Object.entries(TABS).map(([tab, secs]) => [tab, secs[0]])); // 탭 링크 = TABS 순서, 그 탭의 첫 절
  assert.ok(!html.includes('data-tab-nav="course"'), 'the course tab has no sub-nav');
  assert.equal(html.match(/<h1 id="s11-title">([^<]+)<\/h1>/)?.[1], '수업 대응');
  const navLinks = (tab) => {
    const m = html.match(new RegExp(`<nav [^>]*data-tab-nav="${tab}"[^>]*>([\\s\\S]*?)</nav>`));
    assert.ok(m, tab);
    return [...m[1].matchAll(/<a href="#(s\d+)" data-section="\1">([^<]+)<\/a>/g)].map((x) => [x[1], x[2]]);
  };
  const title = (s) => html.match(new RegExp(`<h1 id="${s}-title">([^<]+)</h1>`))?.[1];
  assert.deepEqual(navLinks('official'), [['s3', '점검 순위'], ['s4', '동별 현황']]);
  assert.deepEqual(navLinks('official').map(([s]) => s), TABS.official);
  const intro = navLinks('intro');
  assert.deepEqual(intro.map(([s]) => s), TABS.intro);
  assert.deepEqual(intro.map(([, label]) => label),
    ['① 호우마다 다른 피해 지역', '② 현재 대응과 빈틈', '③ 지표', '④ 공간분석', '⑤ 예측·검증', '⑥ 강우 시나리오 분석', '⑦ 한계·시사점', '⑧ 참고문헌']);
  for (const [s, label] of intro) assert.equal(title(s), label, s);
  assert.equal(title('s3'), '비 오기 전 반지하 점검·연락 순서'); // 12-13 사용자 결정(다가오는 비가 메인)
  assert.equal(title('s4'), '동별 현황');
});

test('no developer terms in screen strings of view_*.js, map.js and main.js (comments excluded)', () => {
  for (const f of SCREEN_JS) {
    const strings = jsStrings(read(f));
    assert.ok(strings.length > 0, f);
    for (const s of strings) assert.deepEqual(screenHits(f, s), [], `${f}: ${JSON.stringify(s)}`);
  }
});

// 금지어 검사 자체 시험(예제 글자만 쓴다)
test('officialHits: forbidden words and 평균의 N배 are caught; only the listed exceptions are allowed (self-check)', () => {
  // 색 근거 구절 넷은 글자 그대로만 지운다: 같은 낱말의 다른 꼴은 걸린다
  assert.deepEqual(officialHits('×1 = 조건 몫이 모두 구 평균인 경우'), []);
  assert.deepEqual(officialHits('모두 곱하면 ×2.1 = 조건 몫이 모두 구 평균인 경우 대비 이 구역 값'), []);
  assert.deepEqual(officialHits('모든 조건이 구 평균 조건 이하'), []);
  assert.deepEqual(officialHits('모두 곱하면 ×2.8 = 조건·강우 몫이 모두 구 평균인 경우 대비 이 구역 값'), []);
  assert.deepEqual(officialHits('조건·강우 몫이 모두 구 평균인 경우'), ['구 평균']);
  assert.deepEqual(officialHits('조건 몫이 모두 구 평균인 경우'), ['구 평균']);
  assert.deepEqual(officialHits('구 평균 조건 대비 이 구역 값'), ['구 평균']);
  assert.deepEqual(officialHits('×1 = 구 평균'), ['구 평균']);
  assert.equal(OFFICIAL_EXCEPTIONS.length, 6);
  assert.deepEqual(officialHits('구 평균의 1.9배'), ['구 평균', '평균의 1.9배']);
  assert.deepEqual(officialHits('서울 평균의 2배 · 위험도 · 점수'), ['점수', '서울 평균', '위험도', '평균의 2배']);
  assert.deepEqual(officialHits('침수 확률'), ['확률']);
  assert.deepEqual(officialHits('상대 위험 · 모형값 · 조건 유사도 · 영향도 · 배수'), ['배수', '상대 위험', '모형값', '조건 유사도', '영향도']);
  assert.deepEqual(officialHits('참고자료 · 침수 확률 아님'), []); // 고정 문구
  assert.deepEqual(officialHits('3세대 (구역 평균)'), []); // 건축물 값 꼬리표
  assert.deepEqual(officialHits('침수 확률 아님 · 확률'), ['확률']); // 예외를 지운 나머지는 본다
  assert.deepEqual(officialHits('구역 평균의 3배'), ['평균의 3배']);
  assert.equal(OFFICIAL_FORBIDDEN.length, 10);
});

test('no official-tab forbidden words: string constants of view_scenario/list/panel/dong.js and report.js, #s3 #s4 markup', () => {
  for (const f of OFFICIAL_JS) {
    const strings = jsStrings(read(f));
    assert.ok(strings.length > 0, f);
    for (const s of strings) assert.deepEqual(officialHits(s), [], `${f}: ${JSON.stringify(s)}`);
  }
  const { sections } = pageParts(htmlText(read('index.html')));
  for (const id of OFFICIAL_SECTIONS) {
    assert.ok(sections[id]?.length > 0, id);
    assert.deepEqual(officialHits(sections[id]), [], `#${id}`);
  }
  // 실제로 읽는다(빈 검사가 아니다): 목록 제목, 패널 산정 근거(예외 문구), ④ 블록 제목, 문안 순위 기준, #s3·#s4 마크업
  assert.ok(jsStrings(read('js/view_list.js')).some((s) => s.includes('동 주민센터별 점검 대상')));
  assert.ok(jsStrings(read('js/view_panel.js')).some((s) => s.includes('침수 확률 아님')));
  assert.ok(jsStrings(read('js/view_dong.js')).some((s) => s.includes('과거 침수 기록')));
  assert.ok(jsStrings(read('js/report.js')).includes(RANK_BASIS));
  assert.ok(jsStrings(read('js/flow.js')).some((s) => s.includes('×1 = 조건 몫이 모두 구 평균인 경우')));
  assert.ok(jsStrings(read('js/why.js')).some((s) => s.includes('조건끼리 영향이 섞인 몫 포함')));
  assert.ok(sections.s3.includes('id="zone-panel"') && sections.s4.includes('id="s4-empty"'));
});

test('official-tab notices and notes are one 합니다 sentence each', () => {
  // 화면 모듈의 알림·안내 상수
  const notices = [...Object.values(NOTICE_TEXT), NO_RANK_NOTICE, CELLS_LOADING, cellsFailedText('HTTP 404'), COPY_OK, COPY_FAIL, INFO_FAIL,
    NO_TIER_NOTICE, ...Object.values(CARD_TEXT).filter((t) => t.endsWith('.'))];
  // index.html #s3·#s4의 문장(마침표로 끝나는 <p> 글자)
  const { sections } = pageParts(htmlText(read('index.html')));
  const paras = OFFICIAL_SECTIONS.flatMap((id) => [...sections[id].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)]
    .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()).filter((t) => t.endsWith('.')));
  // #s3 가상 강우 집중 입력 안내(class note) 2개와 #s4 빈 화면 안내. 반지하 주택 정의·침수흔적 거리 두 줄은 주의사항 상자의 명사형
  // 항목(<li>, 마침표 없음)이라 여기서 세지 않는다(화면 v3 §6.4)
  assert.ok(paras.length >= 3, String(paras.length));
  for (const t of [...notices, ...paras]) {
    assert.equal(sentenceCount(t), 1, t);
    assert.match(withoutParens(t), /(니다|십시오)\.$/, t); // 합니다체(명령은 -십시오)
  }
  // 세기 자체: 괄호 안·숫자 사이 점은 세지 않는다
  assert.equal(sentenceCount('계산했습니다(강우 10–120mm. 반경 1–10km).'), 1);
  assert.equal(sentenceCount('자료 기준 2026.10입니다.'), 1);
  assert.equal(sentenceCount('밖입니다. 약해집니다.'), 2);
});

// 주의사항 상자(화면 v3 §6.4): 반지하 주택 정의와 2010·2011년 침수흔적 거리 안내 두 줄을 ③(index.html #s3 지도 아래)과
// ④(view_dong cautionHtml, 동 안 구역 지도 아래)가 같은 마크업으로 보인다. 두 줄은 담당자 탭에서 유일하게 명사 어미다(합니다체 아님).
// 해 표기는 다른 담당자 탭 문구와 같은 "2010·2011년"이다
const HOMES = '반지하 주택 수 = 지하층에 사람이 사는 건물이 있는 필지(땅) 수 · 가구 수 아님';
// 최종 검토 C11(컨트롤러 판정): 같은 뜻, 변수 이름만 화면 전체 표기 "2010·2011년 침수흔적 거리"로 통일(나머지는 사용자 문구 그대로)
const TRACE = '2010·2011년 침수흔적 거리 = 순서 계산에만 사용 · 침수 위험 명단 아님';
const CAUTION_MARKUP = '<aside class="caution" aria-label="주의사항"><p class="caution-title">주의사항</p>'
  + `<ul><li>${HOMES}</li><li>${TRACE}</li></ul></aside>`;
const tightMarkup = (html) => html.replace(/>\s+</g, '><').trim(); // 태그 사이 공백·줄바꿈만 지운다(index.html은 여러 줄로 쓴다)

test('caution box: CAUTION holds the two lines verbatim and cautionHtml() renders the fixed markup', () => {
  assert.equal(CAUTION.title, '주의사항');
  assert.deepEqual(CAUTION.items, [HOMES, TRACE]);
  assert.ok(Object.isFrozen(CAUTION) && Object.isFrozen(CAUTION.items));
  assert.equal(cautionHtml(), CAUTION_MARKUP);
  assert.equal(cautionHtml(CAUTION), CAUTION_MARKUP);
  // 넘긴 글자는 HTML로 해석되지 않게 바꾼다
  assert.equal(cautionHtml({ title: 'a<b', items: ['x & "y"'] }),
    '<aside class="caution" aria-label="a&lt;b"><p class="caution-title">a&lt;b</p><ul><li>x &amp; &quot;y&quot;</li></ul></aside>');
  // 명사 어미: 마침표 없음, 다·요로 끝나지 않음
  for (const t of CAUTION.items) assert.doesNotMatch(t, /[.다요]$/, t);
});

test('caution box: index.html #s3 carries the same markup as view_dong cautionHtml(), under the map', () => {
  const { sections } = pageParts(htmlText(read('index.html')));
  const boxes = sections.s3.match(/<aside class="caution"[\s\S]*?<\/aside>/g) ?? [];
  assert.equal(boxes.length, 1);
  assert.equal(tightMarkup(boxes[0]), cautionHtml());
  // 지도 칸: 지도 틀(.map-wrap) 다음, 오른쪽 칸(고정 안내·사용 시점) 앞. 범례는 지도 틀 안이다
  // (화면 v3 Task 3: 넓은 화면에서 지도 왼쪽 아래에 뜬 카드, 좁은 화면에서 지도 바로 아래)
  const at = (marker) => sections.s3.indexOf(marker);
  const [wrapAt, wrapEnd] = mapFrame(sections.s3);
  assert.ok(wrapAt < at('id="s3-legend"') && at('id="s3-legend"') < wrapEnd, 'legend inside the map frame');
  assert.ok(wrapEnd < at('<aside class="caution"') && at('<aside class="caution"') < at('<div class="panel">'));
  // ④는 같은 상자를 cautionHtml()로 그린다(주석을 뺀 소스에서 부르는 곳이 있다)
  assert.match(read('js/view_dong.js').replace(/\/\/.*$/gm, ''), /cautionHtml\(\)/);
});

test('the two caution lines no longer appear as the old 합니다 sentences anywhere on screen', () => {
  const page = read('index.html'); // 주석까지 본다
  const strings = [...SCREEN_JS, 'js/view_evidence.js', 'js/report.js'].flatMap((f) => jsStrings(read(f)));
  for (const old of ['가구 수가 아닙니다', '침수 위험 명단이 아닙니다', '순서를 정하는 데만 쓰며']) {
    assert.equal(page.split(old).length - 1, 0, `index.html: ${old}`);
    assert.ok(!strings.some((s) => s.includes(old)), `screen strings: ${old}`);
  }
  assert.ok(!Object.hasOwn(CARD_TEXT, 'homes') && !Object.hasOwn(CARD_TEXT, 'traceNote')); // ④도 두 안내 대신 상자 하나
  const { sections } = pageParts(htmlText(page));
  // 소개 절 ①의 정의(12-06 발표형 개편: 명사형 개조식 꼴)는 그대로다
  assert.ok(sections.s1.includes('반지하 주택 = 지하층에 사람이 사는 건물이 있는 필지(땅) 수, 가구 수 아님'));
  assert.ok(!page.includes('반지하 주택: 지하층'));
  for (const id of OFFICIAL_SECTIONS) assert.ok(!sections[id].includes('2010–11'), id);
});

// 오른쪽 칸의 맨 앞은 고정 안내(우선 대응 가구 등), 그다음 사용 시점이다. 구역 상세는 화면 v3 Task 4부터 지도 틀(.map-wrap) 안의
// 지도 위 카드(좁은 화면은 아래 시트)라 오른쪽 칸에 없다. 카드는 지도·범례 다음에 와서 키보드 순서가 지도 → 범례 → 카드다
test('#s3 right column: fixed notices first, then the usage block; the zone panel is a card inside the map frame', () => {
  const html = htmlText(read('index.html'));
  const col = html.match(/<div class="panel">([\s\S]*?)\r?\n {6}<\/div>\r?\n {4}<\/div>/)?.[1];
  assert.ok(col, 'panel column');
  const at = (marker) => col.indexOf(marker);
  for (const m of ['<ul id="s3-fixed"', '<div class="usage">']) assert.ok(at(m) >= 0, m);
  assert.match(col, /^\s*<ul id="s3-fixed"/);
  assert.ok(at('<ul id="s3-fixed"') < at('<div class="usage">'));
  assert.ok(!col.includes('id="zone-panel"'), 'zone panel left the right column');
  // 12-13: 권고 단계 상자·4–7일 뒤 상자는 지도 격자 위 "다가오는 비" 띠로 옮겼다(구역 카드 도킹이 오른쪽 칸을 감춰도 보이게)
  for (const id of ['s3-action', 's3-midterm']) assert.ok(!col.includes(`id="${id}"`), `${id} left the right column`);
  const { sections } = pageParts(html);
  const [wrapAt, wrapEnd] = mapFrame(sections.s3);
  const s3At = (marker) => sections.s3.indexOf(marker);
  assert.equal(sections.s3.split('<aside id="zone-panel"').length - 1, 1);
  assert.ok(wrapAt < s3At('id="map"') && s3At('id="map"') < s3At('id="s3-legend"') && s3At('id="s3-legend"') < s3At('<aside id="zone-panel"')
    && s3At('<aside id="zone-panel"') < wrapEnd, 'zone panel inside the map frame, after the map and the legend');
});

// 합니다체: 문장 끝 "다."는 "니다."여야 한다(구어체 "요."도 없어야 한다)
const plainEndings = (text) => [...text.matchAll(/(.)다\./g)].filter((m) => m[1] !== '니').map((m) => m[0]);

test('guide sentences use the 합니다 style (page body and fixed screen strings)', () => {
  const body = htmlText(read('index.html')).replace(/<[^>]+>/g, ' ');
  assert.deepEqual(plainEndings(body), []);
  assert.doesNotMatch(body, /요\./);
  const fixed = [...Object.values(NOTICE_TEXT), HEADER, SUBHEADER, USAGE_TITLE, ...USAGE_LINES, ...FIXED_NOTICES, LEGEND_CAPTION,
    ...legendRows().map((r) => r.label), ...LEGEND_LINES, NO_RANK_NOTICE, CELLS_LOADING, cellsFailedText('x'), RAIN_LEGEND_CAPTION,
    scenarioTag({ kind: 'preset', id: 'p2025' }), COPY_OK, COPY_FAIL, INFO_FAIL, NO_TIER_NOTICE, PANEL_BASIS, ...Object.values(CARD_TEXT),
    ...FACT_TEMPLATES.map((p) => p.filter((x) => typeof x === 'string').join(''))];
  for (const t of fixed) {
    assert.deepEqual(plainEndings(t), [], t);
    assert.doesNotMatch(t, /요\./, t);
  }
  assert.deepEqual(plainEndings(htmlText(read('404.html')).replace(/<[^>]+>/g, ' ')), []);
});

test('footer states both coordinate systems', () =>
  assert.ok(readFileSync('web/index.html', 'utf8').includes('좌표계: 분석 EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)')));

// 제작 주체 표기(화면 v3 Task 3 수정 1회차, 명세 반목표 "정부 서비스로 오인될 화면"): 파란 상단 막대·담당자용 탭만 보면 서울시·공공기관 서비스로
// 읽힐 수 있어 바닥글에 한 줄을 둔다(띠가 아님). 문구는 정확히 이 한 줄, index.html에 한 번, 바닥글 안이다. 팀원 이름은 적지 않는다
const MAKER_LINE = '수업 프로젝트 시제품(스마트도시데이터분석 2026-2) · 공공기관 공식 서비스 아님';
test('footer carries the maker line once: a course prototype, not an official public service', () => {
  const html = read('index.html');
  assert.equal(html.split(MAKER_LINE).length - 1, 1);
  const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  assert.ok(footer.includes(`<p>${MAKER_LINE}</p>`), 'a plain paragraph inside the footer');
  assert.ok(!/<div class="band|role="alert"/.test(footer));
});

// 후속 수정 G3(12-07 사용자 "시제품 꼬리표 떼고"): 최종 검토 B1에서 머리 제목 옆에 붙인 "수업 프로젝트 시제품" 표지를 뗀다. 머리는 B1 이전으로
// (제목 글자만, 480px 이하 머리 규칙 없음). 제작 주체는 바닥글 줄 하나로만 밝힌다(작업 전부터 있던 줄 그대로)
test('the header carries the brand title only (no prototype chip); the maker line stays in the footer, once', () => {
  const html = read('index.html');
  const top = html.slice(html.indexOf('<header class="top">'), html.indexOf('</header>'));
  assert.ok(top.includes('<p class="brand">서울 반지하 침수 점검 우선순위</p>'), 'brand line is the title only');
  assert.ok(!html.includes('proto-chip'), 'no chip markup');
  assert.equal(html.split('수업 프로젝트 시제품').length - 1, 1); // 바닥글 줄만
  assert.ok(html.slice(html.indexOf('<footer')).includes(MAKER_LINE));
  const css = read('css/main.css');
  assert.ok(!css.includes('.proto-chip'), 'no chip rule');
  assert.doesNotMatch(css, /@media \(max-width: 480px\) \{\s*\.brand/, 'no narrow-screen header rule added for the chip');
  assert.match(css, /\.brand \{ margin: 0; font-size: 16px; font-weight: 700; line-height: 48px; white-space: nowrap; \}/);
});

// ---- 후속 수정 G4·G5(12-07 사용자 "시제품 꼬리표 떼고 내부용어나 미정 이런 거 떼. 보기 안 좋아") ----
// 모든 절의 화면 글자: index.html 본문(주석·바닥글 제외), 화면 모듈 문자열(①② view_story, ③④ 담당자 탭 모듈·문안, 지도·진입점),
// ③–⑦ 절 빌더 출력(실자료, 접힌 표·자료 주석·판정 문장 포함), ⑧ 참고문헌(인용 항목 = 서지 원문 제외), 수업 대응(저장소 파일 링크 이름 제외).
// 그림 안 약어 줄(PNG 안 글자 풀이)은 Part 1 잔여 R5에서 그림 글자를 화면 표기로 다시 그려 없앴다(예외 없음, 그림 글자 자체는
// tests/course/test_figures.py가 같은 INTERNAL_RE로 본다)
const readData = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url), 'utf8'));
const decodeHtml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const htmlLines = (html) => decodeHtml(html.replace(/<(?:li|p|dt|dd|th|td|h\d|summary|figcaption|title|caption)\b/g, '\n$&').replace(/<[^>]+>/g, ' '))
  .split('\n').map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
const attrTexts = (html) => [...html.matchAll(/\b(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => decodeHtml(m[1]));
const FIG_ABBR_LINE = /그림 안 약어/;
function screenTexts() {
  const ev = Object.fromEntries(['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map((n) => [n, readData(`evidence/${n}.json`)]));
  const page = htmlText(read('index.html'));
  const body = page.slice(0, page.indexOf('<footer')) + page.slice(page.indexOf('</footer>'));
  const builders = {
    s7: s7Html({ e1: ev.e1, e2: ev.e2, e5: ev.e5 }, readData('indicators.json')), s8: s8Html({ e6: ev.e6 }),
    s5: s5Html({ e1: ev.e1, e2: ev.e2, e3: ev.e3, e4: ev.e4 }), s9: s9Html({ e7: ev.e7, e1: ev.e1, rain_rate: readData('rain_rate.json') }), s6: s6Html(),
    s10: refsHtml().replace(/<li data-ref="[^"]+">[\s\S]*?<\/li>/g, ''),
    s11: courseHtml().replace(/(<a [^>]*target="_blank"[^>]*>)[^<]*(<\/a>)/g, '$1$2'),
  };
  // 수업 대응의 과제 원문 줄(과제 안내 문장, 설명 Task 6 B안: 요구사항 칸 아래 작은 회색 줄)은 따로 표시한다(G5 표준 약어 규칙의 예외: 과제 안내의 기법 이름 그대로)
  const criteria = [...builders.s11.matchAll(/<p class="course-orig">([\s\S]*?)<\/p>/g)].map((m) => decodeHtml(m[1]));
  assert.ok(criteria.length > 30, String(criteria.length)); // 원문 줄을 실제로 찾았다(표지 이름이 바뀌면 예외가 조용히 넓어지지 않게)
  builders.s11 = builders.s11.replace(/<p class="course-orig">[\s\S]*?<\/p>/g, '');
  const out = criteria.map((text) => ({ where: 's11-criterion', text }));
  for (const t of [...htmlLines(body), ...attrTexts(body)]) out.push({ where: 'index.html', text: t });
  for (const f of ['js/view_story.js', 'js/view_scenario.js', 'js/view_list.js', 'js/view_panel.js', 'js/view_dong.js', 'js/report.js', 'js/map.js', 'js/main.js',
    'js/why.js']) {
    for (const t of jsStrings(read(f))) out.push({ where: f, text: t });
  }
  for (const [id, h] of Object.entries(builders)) for (const t of [...htmlLines(h), ...attrTexts(h)]) out.push({ where: id, text: t });
  return out;
}

// G4: 미정·임시 꼴 표현(사실은 그대로, 표현만 바꿈). ⑧ 서지 원문 제목은 인용 항목이라 범위 밖
const UNDECIDED = /미정|임시|미확인|준비 중|미구현|확인 필요|예정|추후|TBD|Part 2/;
test('G4: no undecided or provisional wording anywhere on screen (all sections, folded tables and notes included)', () => {
  const all = screenTexts();
  assert.ok(all.length > 1500, String(all.length)); // 실제로 모든 절을 읽는다
  for (const id of ['index.html', 's7', 's8', 's5', 's9', 's6', 's10', 's11', 'js/view_scenario.js']) assert.ok(all.some((x) => x.where === id), id);
  assert.deepEqual(all.filter((x) => UNDECIDED.test(x.text)).map((x) => `${x.where}: ${x.text}`), []);
});

test('G4: ② limit line and the initial section placeholders', () => {
  const html = read('index.html');
  assert.ok(html.includes('<li>서울시 대응 내용 = 공개 보도·설명자료 기준(자치구별 실제 점검·연락 방식은 다루지 않음)</li>'));
  // 절 자리의 첫 글자 = 적재 중 안내(파일을 받기 전). 받지 못하면 빌더가 "자료를 불러오지 못했습니다."로 바꾼다
  assert.equal(html.split('<p class="placeholder">불러오는 중입니다.</p>').length - 1, 7);
  assert.ok(!html.includes('준비 중'));
});

// G5: 팀 안에서만 쓰는 코드(labels.INTERNAL_RE: 순위·변수 코드, 검증 단계·계획 번호, 결과 파일 이름, 팀 요건 번호) 없음.
// 예외: 바닥글, ⑧ 인용 항목, 수업 대응 저장소 파일 링크 이름(실제 파일·노트북 이름). 그림 안 약어 줄은 Part 1 잔여 R5에서 없앴다
test('G5: no team-internal codes in any screen text (all sections, folded tables, notes, cards, legends and copies)', () => {
  const all = screenTexts();
  const hits = all.filter((x) => INTERNAL_RE.test(x.text));
  assert.deepEqual(hits.map((x) => `${x.where}: ${x.text}`), []);
  assert.equal(all.filter((x) => FIG_ABBR_LINE.test(x.text)).length, 0); // 그림 안 약어 줄 없음(그림 글자를 다시 그림)
  // 자체 확인: 코드 정규식이 옛 자료 주석·판정 문장 꼴을 잡는다(F1은 표준 지표 이름이라 잡지 않는다)
  for (const s of ['E2 선택 서비스 모형 G1', 'rain60은', 'L0·I1보다', 'p_perm 0.3568', '겹밖 예측', 'c12 블록', 'F15 판정', 'D17 질문', 'Task 8', 'R1-1', 'e1.json'])
    assert.ok(INTERNAL_RE.test(s), s);
  for (const s of ['정밀도·재현율 조화 평균(F1)', 'FABDEM V1-2', 'EPSG:5179', 'R1 목표 설정', '2010–11', 'CC BY-NC-SA 4.0']) assert.ok(!INTERNAL_RE.test(s), s);
});

// G5: 표준 약어(AUC·PR-AUC·F1·SHAP·MAUP·LISA·Moran's I·EPSG)는 쉬운 우리말 이름 뒤 괄호 안에서만 쓴다(상자·표 제목의 채점 기법 괄호 포함).
// 예외: 수업 대응 과제 기준 칸(과제 안내 원문), 좌표계 문장(바닥글 #crs·README와 같은 글자, 과제 R4가 좌표계 명시를 요구)
const STD_ABBR = /(?<![A-Za-z0-9_-])(PR-AUC|AUC|F1|SHAP|MAUP|LISA|Moran's I|EPSG)(?![A-Za-z0-9_])/g;
const CRS_PHRASE = 'EPSG:5179(UTM-K), 지도 표시 EPSG:3857(웹 메르카토르)';
const insideParens = (text, at) => {
  let depth = 0;
  for (let i = 0; i < at; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') depth = Math.max(0, depth - 1);
  }
  return depth > 0;
};
const bareAbbr = (text) => [...text.replaceAll(CRS_PHRASE, '').matchAll(STD_ABBR)].filter((m) => !insideParens(text.replaceAll(CRS_PHRASE, ''), m.index)).map((m) => m[1]);
test('G5: standard abbreviations appear only in parentheses after a plain Korean name', () => {
  assert.deepEqual(bareAbbr('정밀도-재현율 곡선 면적(PR-AUC) · 맞힐 확률(AUC)'), []); // 자체 확인
  assert.deepEqual(bareAbbr('서울 전체 AUC: 0.9 · F1(5%)'), ['AUC', 'F1']);
  const hits = screenTexts().filter((x) => x.where !== 's11-criterion' && bareAbbr(x.text).length);
  assert.deepEqual(hits.map((x) => `${x.where}: ${x.text}`), []);
});

// 후속 수정 m11: 공개로 나가는 파일(publish.py 반출 목록: web/**, tests/web/** …)의 주석에 비공개 연구 갈래 이름을 남기지 않는다(중립 문구)
test('public web and test files do not mention the private research track', () => {
  const track = ['논문', '트랙'].join(' ');
  const dir = (rel) => readdirSync(new URL(`../../${rel}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${rel}/${f}`);
  const files = [...dir('web/js'), ...dir('tests/web')];
  assert.ok(files.length > 30);
  for (const f of files) assert.ok(!readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').includes(track), f);
});