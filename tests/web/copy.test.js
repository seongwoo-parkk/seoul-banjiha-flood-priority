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
import { readFileSync } from 'node:fs';
import {
  NOTICE_TEXT, HEADER, SUBHEADER, USAGE_TITLE, USAGE_LINES, FIXED_NOTICES, LEGEND_CAPTION, legendRows, LEGEND_LINES, NO_RANK_NOTICE,
  CELLS_LOADING, cellsFailedText, RAIN_LEGEND_CAPTION, scenarioTag,
} from '../../web/js/view_scenario.js';
import { COPY_OK, COPY_FAIL } from '../../web/js/view_list.js';
import { RANK_BASIS } from '../../web/js/report.js';
import { INFO_FAIL, NO_TIER_NOTICE, PANEL_BASIS } from '../../web/js/view_panel.js';
import { CARD_TEXT } from '../../web/js/view_dong.js';
import { FACT_TEMPLATES } from '../../web/js/view_story.js';
import { SECTIONS, TABS } from '../../web/js/state.js';

const read = (rel) => readFileSync(new URL(`../../web/${rel}`, import.meta.url), 'utf8');

// 명세 "시험" 절의 9개 용어와, 명세 원칙 1·용어표에서 바꾼 표기(칸·필지 수·가림·최대 60분·동 카드·우선 구역·구 평균 대비)
const SPEC_TERMS = ['P4', '상대 위험', '실황', '점검량', '기록 창', 'FLQ', '입지 민감도', '시나리오', '모형값'];
const MORE_TERMS = ['칸', '필지 수', '가림', '최대 60분', '동 카드', '우선 구역', '평균 대비'];
const TERMS = [...SPEC_TERMS, ...MORE_TERMS];
// 기존 화면 모듈은 모두 본다. 발표용 분석 절을 그리는 view_evidence.js(F8)는 분석 용어(FLQ·입지 민감도·시나리오)를 써야 해서 넣지 않는다
const SCREEN_JS = ['js/view_scenario.js', 'js/view_list.js', 'js/view_panel.js', 'js/view_dong.js', 'js/view_story.js', 'js/map.js', 'js/main.js'];
// 담당자 탭 금지어(Global Constraints, F16 브리프). 예외(고정 문구 "침수 확률 아님", 건축물 값 꼬리표 "구역 평균")를 지운 뒤
// 낱말 목록과 정규식을 본다. 검사 대상은 담당자 탭 화면 모듈·문안 모듈의 문자열 상수와 index.html #s3·#s4 마크업이다
const OFFICIAL_FORBIDDEN = ['점수', '구 평균', '서울 평균', '배수', '위험도', '상대 위험', '확률', '모형값', '조건 유사도', '영향도'];
const OFFICIAL_FORBIDDEN_RE = /평균의 [\d.]+배/g;
const OFFICIAL_EXCEPTIONS = ['침수 확률 아님', '구역 평균'];
const OFFICIAL_JS = ['js/view_scenario.js', 'js/view_list.js', 'js/view_panel.js', 'js/view_dong.js', 'js/report.js'];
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
// - 절 밖(머리·탭 막대·하위 내비·띠·바닥글): 모두 금지하되, 하위 내비의 분석 절 제목 "⑥ 강우 시나리오 분석"에 든 고정 용어
//   "강우 시나리오"만 허용한다(낱말 '시나리오' 단독이나 다른 꼴은 여전히 걸린다)
const OFFICIAL_TERMS = TERMS.filter((t) => t !== '시나리오');
const NO_TERMS = [];
const TERM_SCOPE = {
  s1: TERMS, s2: TERMS, s3: OFFICIAL_TERMS, s4: OFFICIAL_TERMS, s5: NO_TERMS, s6: NO_TERMS, s7: NO_TERMS, s8: NO_TERMS, s9: NO_TERMS,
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
  assert.deepEqual(Object.keys(sections).sort(), [...SECTIONS].sort()); // 절 아홉 개를 모두 찾았다(빈 검사가 아니다)
  for (const marker of ['<nav id="tabs"', 'data-tab-nav="official"', 'data-tab-nav="intro"', '<footer']) assert.ok(outside.includes(marker), marker);
  assert.deepEqual(outsideHits(outside), [], 'outside sections');
  for (const [id, text] of Object.entries(sections)) assert.deepEqual(termHits(text, TERM_SCOPE[id]), [], `#${id}`);
  const text404 = htmlText(read('404.html'));
  for (const t of TERMS) assert.ok(!text404.includes(t), `404.html: ${t}`);
  assert.ok(read('index.html').includes('<!--')); // 주석은 있고 빼고 본다
});

// 탭 막대·하위 내비 문구와 순서(F6 인터페이스). 소개 탭 하위 내비 이름은 그 절의 제목과 같다
test('tab bar and sub-navs: labels, order from state TABS, intro labels equal the section titles', () => {
  const html = htmlText(read('index.html'));
  assert.match(html, /<nav id="tabs"[^>]*>\s*<a href="#s3" data-tab="official">담당자용<\/a>\s*<a href="#s1" data-tab="intro">서비스 소개·검증<\/a>\s*<\/nav>/);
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
    ['① 호우마다 다른 피해 지역', '② 현재 대응과 빈틈', '③ 지표', '④ 공간분석', '⑤ 예측·검증', '⑥ 강우 시나리오 분석', '⑦ 한계·시사점']);
  for (const [s, label] of intro) assert.equal(title(s), label, s);
  assert.equal(title('s3'), '반지하 침수 사전 점검 순위');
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
test('officialHits: forbidden words and 평균의 N배 are caught; only the two exceptions are allowed (self-check)', () => {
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
  assert.ok(paras.length >= 5, String(paras.length)); // #s3 안내(class note) 4개와 #s4 빈 화면 안내
  for (const t of [...notices, ...paras]) {
    assert.equal(sentenceCount(t), 1, t);
    assert.match(withoutParens(t), /(니다|십시오)\.$/, t); // 합니다체(명령은 -십시오)
  }
  // 세기 자체: 괄호 안·숫자 사이 점은 세지 않는다
  assert.equal(sentenceCount('계산했습니다(강우 10–120mm. 반경 1–10km).'), 1);
  assert.equal(sentenceCount('자료 기준 2026.10입니다.'), 1);
  assert.equal(sentenceCount('밖입니다. 약해집니다.'), 2);
});

// 반지하 주택 정의 문장은 ③(index.html #s3)과 ④(view_dong CARD_TEXT.homes)가 같은 글자를 쓴다(F16 문체 통일)
test('the 반지하 주택 definition sentence is the same on screens 3 and 4', () => {
  const HOMES = '반지하 주택은 지하층에 사람이 사는 건물이 있는 필지(땅) 수이며 가구 수가 아닙니다.';
  assert.equal(CARD_TEXT.homes, HOMES);
  const { sections } = pageParts(htmlText(read('index.html')));
  assert.ok(sections.s3.includes(`<p class="note">${HOMES}</p>`));
  // 소개 절 ①도 같은 정의를 쓴다(12-06 발표형 개편: 명사형 개조식 꼴)
  assert.ok(sections.s1.includes('반지하 주택 = 지하층에 사람이 사는 건물이 있는 필지(땅) 수, 가구 수 아님'));
  assert.ok(!read('index.html').includes('반지하 주택: 지하층'));
});

// 과거 침수흔적 거리 안내도 ③·④가 같은 글자를 쓰고, 해 표기는 다른 담당자 탭 문구와 같은 "2010·2011년"이다
test('the 2010·2011 trace-distance note is the same on screens 3 and 4', () => {
  const TRACE = '2010·2011년 침수 위치와의 거리는 순서를 정하는 데만 쓰며, 침수 위험 명단이 아닙니다.';
  assert.equal(CARD_TEXT.traceNote, TRACE);
  const { sections } = pageParts(htmlText(read('index.html')));
  assert.ok(sections.s3.includes(`<p class="note">${TRACE}</p>`));
  for (const id of OFFICIAL_SECTIONS) assert.ok(!sections[id].includes('2010–11'), id);
});

// 넓은 화면에서 구역 상세 패널을 열어도 고정 안내(우선 대응 가구 등)가 첫 화면에 남도록, 오른쪽 칸의 맨 앞은 고정 안내다
test('#s3 right column: fixed notices first, then the zone panel, then the usage block', () => {
  const html = htmlText(read('index.html'));
  const col = html.match(/<div class="panel">([\s\S]*?)\r?\n {6}<\/div>\r?\n {4}<\/div>/)?.[1];
  assert.ok(col, 'panel column');
  const at = (marker) => col.indexOf(marker);
  for (const m of ['<ul id="s3-fixed"', '<aside id="zone-panel"', '<div class="usage">']) assert.ok(at(m) >= 0, m);
  assert.match(col, /^\s*<ul id="s3-fixed"/);
  assert.ok(at('<ul id="s3-fixed"') < at('<aside id="zone-panel"') && at('<aside id="zone-panel"') < at('<div class="usage">'));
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
