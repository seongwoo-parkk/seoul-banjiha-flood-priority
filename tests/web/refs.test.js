// ⑧ 참고문헌(#s10, refs.js) 시험. 화면 v3 Task 7(설계 docs/superpowers/specs/2026-12-06-screen-v3-design.md 6.5).
// - 다섯 묶음(관련 선행 연구 · 방법 · 자료 · 보도·정책 자료 · 디자인 참고) 순서, 모든 항목에 연도·제목
// - apa(): APA 7판 문자열(학술지명·권, 책·데이터셋·웹 제목은 <i>, 나머지 이스케이프, DOI는 https://doi.org/ 링크). 기대 문자열은
//   컨트롤러가 원문과 대조한 서지 목록(controller-verified list, 2026-12-07)으로 썼다
// - "근거로 씀"은 used 항목에만. 이 서비스에 쓴 기법·자료의 출처는 모두, 관련 선행 연구는 근거 기록이 있는 음정인·김형규(2024)와 임재빈·정기성(2025)뿐
// - 보도·정책 자료 = 화면 ①② 출처 링크 6개(주소·날짜·수정 표기가 화면과 같다. 원문 제목·사이트 이름은 확인 서지 재확인 절 값),
//   자료 = README 데이터 출처 표(제목·주소·접근일)
// - 화면 문장(상자 제목·안내 줄)은 명사형 개조식(isSlideLine). 인용 항목(li[data-ref])만 요소 단위로 뺀다(APA 마침표)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readPublic } from './repo_files.js';
import { REF_GROUPS, REFS_INTRO, apa, refsHtml, initRefs } from '../../web/js/refs.js';
import { isSlideLine } from '../../web/js/view_evidence.js';
import { esc } from '../../web/js/tablehtml.js';

const GROUP_TITLES = ['관련 선행 연구', '방법', '자료', '보도·정책 자료', '디자인 참고'];
const KINDS = ['article', 'paper', 'book', 'report', 'dataset', 'web', 'news'];
const ALL = REF_GROUPS.flatMap((g) => g.refs);
const group = (title) => REF_GROUPS.find((g) => g.title === title).refs;
const count = (s, needle) => s.split(needle).length - 1;
const link = (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`;
const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
/** 제목이 이 글자로 시작하는 항목 하나(없거나 둘 이상이면 실패). */
function byTitle(start) {
  const hits = ALL.filter((r) => r.title.startsWith(start));
  assert.equal(hits.length, 1, start);
  return hits[0];
}
/** refsHtml의 인용 항목(li[data-ref]) 목록: [표지 값, 안쪽 HTML]. 항목 안에는 li가 없다. */
const entries = (h) => [...h.matchAll(/<li data-ref="([^"]+)">([\s\S]*?)<\/li>/g)].map((m) => [m[1], m[2]]);

test('five groups in the spec order, each with at least one reference', () => {
  assert.deepEqual(REF_GROUPS.map((g) => g.title), GROUP_TITLES);
  for (const g of REF_GROUPS) assert.ok(g.refs.length > 0, g.title);
  for (const g of REF_GROUPS) assert.ok(isSlideLine(g.title), g.title);
});

test('every reference has authors, a year (or n.d.), a title and a known kind', () => {
  for (const r of ALL) {
    assert.ok(Array.isArray(r.authors) && r.authors.length > 0 && r.authors.every((a) => typeof a === 'string' && a.trim()), r.title);
    assert.match(r.year, /^(\d{4}|n\.d\.)$/, r.title);
    assert.ok(typeof r.title === 'string' && r.title.trim().length > 0, JSON.stringify(r));
    assert.ok(KINDS.includes(r.kind), `${r.title}: ${r.kind}`);
    if (r.kind === 'article') assert.ok(r.container && r.volume, `${r.title}: journal and volume`);
    if (r.used !== undefined) assert.equal(r.used, true, r.title); // used는 true만(없으면 근거 기록 없음)
    if (r.doi) assert.match(r.doi, /^10\.\d{4,9}\//, r.title);
    if (r.url) assert.match(r.url, /^https:\/\//, r.title);
  }
});

// 기대 문자열 = 확인 서지(controller-verified list, 2026-12-07) 값. 한국어 저자는 쉼표로 잇고, 영어 저자는 APA(마지막 저자 앞 &, HTML에서는 &amp;)
test('apa(): journal articles (English with an article number, Korean with pages)', () => {
  assert.equal(apa(byTitle('Beneath the surface')),
    'Vuong Tai, C., Kim, D., Kronenberg, R., Vorobevskii, I., &amp; Luong, T. T. (2025). Beneath the surface: Exploring relationship between pluvial floods '
    + 'and income disparities for residential basements in Seoul, South Korea. <i>International Journal of Disaster Risk Reduction</i>, <i>123</i>, '
    + `Article 105501. ${link('https://doi.org/10.1016/j.ijdrr.2025.105501')}`);
  assert.equal(apa(byTitle('서울특별시 반지하 가구를 고려한')),
    `음정인, 김형규. (2024). 서울특별시 반지하 가구를 고려한 홍수 취약성 평가. <i>한국기후변화학회지</i>, <i>15</i>(1), 35–46. ${link('https://doi.org/10.15531/KSCCR.2024.15.1.035')}`);
  assert.equal(apa(byTitle('Notes on continuous')),
    `Moran, P. A. P. (1950). Notes on continuous stochastic phenomena. <i>Biometrika</i>, <i>37</i>(1/2), 17–23. ${link('https://doi.org/10.1093/biomet/37.1-2.17')}`);
  // DOI 없는 논문은 링크 없이 쪽으로 끝난다
  assert.equal(apa(byTitle('FVI를 활용한')),
    '한소라, 임재권, 이혜경. (2023). FVI를 활용한 서울시 개별 반지하 주택의 침수 취약성 분석 및 대응 방안: 물리적 취약성과 사회적 대응력을 중심으로. '
    + '<i>한국지역개발학회지</i>, <i>35</i>(4), 105–126.');
});

test('apa(): conference papers (NeurIPS volume without pages, proceedings book with pages)', () => {
  assert.equal(apa(byTitle('LightGBM')),
    'Ke, G., Meng, Q., Finley, T., Wang, T., Chen, W., Ma, W., Ye, Q., &amp; Liu, T.-Y. (2017). LightGBM: A highly efficient gradient boosting decision tree. '
    + `<i>Advances in Neural Information Processing Systems</i>, <i>30</i>. ${link('https://proceedings.neurips.cc/paper_files/paper/2017/hash/6449f44a102fde848669bdd9eb6b76fa-Abstract.html')}`);
  assert.equal(apa(byTitle('A two-dimensional interpolation')),
    'Shepard, D. (1968). A two-dimensional interpolation function for irregularly-spaced data. In <i>Proceedings of the 1968 23rd ACM National Conference</i> '
    + `(pp. 517–524). ACM. ${link('https://doi.org/10.1145/800186.810616')}`);
});

test('apa(): books (edition, series note, no DOI)', () => {
  assert.equal(apa(byTitle('Regression modeling strategies')),
    'Harrell, F. E., Jr. (2015). <i>Regression modeling strategies: With applications to linear models, logistic and ordinal regression, and survival analysis</i> '
    + `(2nd ed.). Springer. ${link('https://doi.org/10.1007/978-3-319-19425-7')}`);
  assert.equal(apa(byTitle('The modifiable areal unit problem')),
    'Openshaw, S. (1984). <i>The modifiable areal unit problem</i> (Concepts and Techniques in Modern Geography No. 38). Geo Books.');
  assert.equal(apa(byTitle('Methods of regional analysis')), 'Isard, W. (1960). <i>Methods of regional analysis: An introduction to regional science</i>. MIT Press.');
});

test('apa(): datasets, the design reference and news items carry the retrieval date only where it is recorded', () => {
  assert.equal(apa(byTitle('서울시 침수흔적도')),
    `서울특별시. (n.d.). <i>서울시 침수흔적도</i> (OA-15636) [데이터셋]. 서울 열린데이터광장. ${link('https://data.seoul.go.kr/dataList/OA-15636/F/1/datasetView.do')} (2026-11-21 접속)`);
  assert.equal(apa(byTitle('OpenStreetMap')), `OpenStreetMap contributors. (n.d.). <i>OpenStreetMap</i> [배경지도 타일]. ${link('https://www.openstreetmap.org/copyright')}`);
  // 디자인 참고: 발행 연도 기록 없음 → n.d., 주소 = 2026-12-06 직접 접속한 주소(확인 서지 재확인 절)
  assert.equal(apa(byTitle('브이월드 지도서비스')),
    `국토교통부. (n.d.). <i>브이월드 지도서비스</i>. ${link('https://map.vworld.kr/map/maps.do')} (2026-12-06 접속, 화면 구성·색만 참고)`);
  // 뉴스 사이트 기사: 원문 제목 기울임, 사이트 이름이 저자와 다르면 사이트 이름(날짜·수정 표기는 화면 그대로)
  assert.equal(apa(byTitle('서울 호우경보 발령')),
    `데일리안. (2025. 8. 13.). <i>서울 호우경보 발령…9개 자치구 침수예보·동부간선 양방향 통제</i>. ${link('https://www.dailian.co.kr/news/view/1535470')}`);
  assert.equal(apa(byTitle('전국 최초')),
    `서울특별시. (2023. 3. 10. 수정). <i>전국 최초 ‘침수 예·경보제’ 시행… ‘동행파트너’가 약자대피 지원</i>. 서울특별시 환경분야 누리집. ${link('https://news.seoul.go.kr/env/archives/522983')}`);
});

test('apa() escapes text and formats 1, 2 and 21+ authors the APA way', () => {
  const base = { year: '2020', title: 'T <b>', kind: 'article', container: 'J&K', volume: '1' };
  assert.equal(apa({ ...base, authors: ['A, B.'] }), 'A, B. (2020). T &lt;b&gt;. <i>J&amp;K</i>, <i>1</i>.');
  assert.equal(apa({ ...base, authors: ['A, B.', 'C, D.'] }), 'A, B., &amp; C, D. (2020). T &lt;b&gt;. <i>J&amp;K</i>, <i>1</i>.');
  const many = Array.from({ length: 22 }, (_, i) => `N${i + 1}, X.`);
  assert.ok(apa({ ...base, authors: many }).startsWith(`${many.slice(0, 19).join(', ')}, . . . N22, X. (2020).`));
  assert.ok(apa({ ...base, authors: ['가'], url: 'https://e.x/?a=1&b=2' }).endsWith('<a href="https://e.x/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">https://e.x/?a=1&amp;b=2</a>'));
  // 기울인 제목이 ?로 끝나면 마침표를 더하지 않고, 뒤에 덧붙임이 있으면 그 뒤에 마침표
  assert.equal(apa({ authors: ['가'], year: 'n.d.', title: '왜?', kind: 'news' }), '가. (n.d.). <i>왜?</i>');
  assert.equal(apa({ authors: ['가'], year: 'n.d.', title: '왜?', kind: 'dataset', desc: 'd' }), '가. (n.d.). <i>왜?</i> [d].');
});

// 근거로 씀(설계 6.5 규칙 1, 빌더 확인 질문 5) = 이 서비스에 쓴 기법·자료의 출처, 관련 선행 연구는 근거 기록이 있는 것만.
// 관련 선행 연구: 음정인·김형규(2024) = 논점 1(취약성 지수 ≠ 실제 피해)·P4 정의 타당성, 임재빈·정기성(2025) = 논점 2(동 단위 집계·MAUP).
// 방법은 모두 서비스에 쓴 기법(Harrell 2015 = 기준 통계 모형의 자연 스플라인, 설계 v4)
test('used flags: every method and data source; related studies only where a record ties them to this service', () => {
  assert.deepEqual(group('관련 선행 연구').filter((r) => r.used).map((r) => r.authors[0]), ['음정인', '임재빈']);
  for (const t of ['방법', '자료', '보도·정책 자료', '디자인 참고']) assert.ok(group(t).every((r) => r.used), t);
  assert.match(REFS_INTRO.lines.find((l) => l.startsWith('근거로 씀')), /이 서비스에 쓴 기법·자료의 출처 · 관련 선행 연구는 근거 기록/);
});

test('within each group: Korean entries (가나다) before English ones (alphabetical); same first author by year, n.d. first', () => {
  const ko = new Intl.Collator('ko');
  const hangul = (r) => /^[가-힣]/.test(r.authors[0]);
  const yearKey = (r) => (r.year === 'n.d.' ? '0000' : r.year);
  for (const g of REF_GROUPS) {
    const flags = g.refs.map(hangul);
    assert.deepEqual(flags, [...flags].sort((a, b) => Number(b) - Number(a)), `${g.title}: Korean first`);
    for (let i = 1; i < g.refs.length; i += 1) {
      const [a, b] = [g.refs[i - 1], g.refs[i]];
      if (hangul(a) !== hangul(b)) continue;
      const c = ko.compare(a.authors[0], b.authors[0]);
      assert.ok(c < 0 || (c === 0 && yearKey(a) <= yearKey(b)), `${g.title}: ${a.title} / ${b.title}`);
    }
  }
});

// 원문 제목·사이트 이름 = 컨트롤러가 링크한 원문 페이지에서 확인한 값(2026-12-07, 확인 서지 재확인 절. 백틱은 원문 작은따옴표 ‘ ’로).
// 데일리안은 저자와 사이트가 같아 사이트 이름을 따로 쓰지 않는다
const NEWS_VERIFIED = {
  'https://www.dailian.co.kr/news/view/1535470': ['서울 호우경보 발령…9개 자치구 침수예보·동부간선 양방향 통제', undefined],
  'https://news.seoul.go.kr/citybuild/archives/520374': ['‘여름 오기 전까지’ 서울시, 반지하 전수조사 및 침수방지시설 설치', '서울특별시 주택분야 누리집'],
  'https://news.seoul.go.kr/env/archives/522983': ['전국 최초 ‘침수 예·경보제’ 시행… ‘동행파트너’가 약자대피 지원', '서울특별시 환경분야 누리집'],
  'https://news.seoul.go.kr/env/archives/204': ['서울시 풍수해대책', '서울특별시 환경분야 누리집'],
  'https://mediahub.seoul.go.kr/archives/2011473': ['[설명자료] 「서울 ‘반지하 물막이판’ 완비? 작년 추산보다 1만가구 부족」보도 관련', '내 손안에 서울'],
  'https://mediahub.seoul.go.kr/archives/2018238': ['골목길 침수까지 AI로 감시…서울시 풍수해 안전망 가동', '내 손안에 서울'],
};
test('news references are the six source links of screens 1 and 2: verified titles and sites, same URLs, dates and 수정 marks as on screen', () => {
  const html = read('web/index.html').replace(/<!--[\s\S]*?-->/g, '');
  const src = [...html.matchAll(/<a class="src" href="([^"]+)"[^>]*>\[([^\]]+)\]<\/a>/g)].map((m) => ({ href: m[1], label: m[2] }));
  assert.equal(src.length, 6);
  const news = group('보도·정책 자료');
  assert.deepEqual(news.map((r) => r.url).sort(), src.map((s) => s.href).sort());
  assert.deepEqual(Object.keys(NEWS_VERIFIED).sort(), src.map((s) => s.href).sort());
  for (const r of news) {
    assert.equal(r.kind, 'news', r.url);
    assert.deepEqual([r.title, r.container], NEWS_VERIFIED[r.url], r.url);
    assert.ok(!r.title.includes('`'), r.url);
    const { label } = src.find((s) => s.href === r.url);
    const [m, d] = r.date.split('.').map((x) => x.trim()).filter(Boolean);
    assert.ok(label.includes(`${r.year}.${m.padStart(2, '0')}.${d.padStart(2, '0')}`), `${label} / ${r.year}. ${r.date}`);
    assert.equal(label.endsWith(' 수정'), r.modified === true, label);
  }
  // 안내 줄: 제목은 원문 페이지와 대조, 날짜는 화면 출처 표기(옛 "원문 제목 대신 내용 설명" 문구 없음)
  const read2 = REF_GROUPS.find((g) => g.title === '보도·정책 자료').read.join(' ');
  assert.match(read2, /원문 페이지와 대조\(2026-12-07\)/);
  assert.match(read2, /날짜 = 화면 ①②의 출처 표기/);
  assert.doesNotMatch(refsHtml(), /원문 제목 대신|미디어허브/);
  // 출처 링크(class src)는 ①②에만 있다: 참고문헌 목록은 그 표지를 쓰지 않는다
  assert.ok(!refsHtml().includes('class="src"'));
});

test('dataset references match the README 데이터 출처 rows: title, URL and access date', () => {
  // 공개 README(이 저장소 public_overlay/README.md, 공개 저장소에서는 뿌리 README.md: repo_files.readPublic)
  const readme = readPublic('README.md');
  const rows = readme.split(/\r?\n/).filter((l) => l.startsWith('| ') && l.includes('https://'))
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  assert.ok(rows.length >= 8, String(rows.length));
  for (const r of group('자료')) {
    assert.equal(r.kind, 'dataset', r.title);
    if (r.authors[0] === 'OpenStreetMap contributors') { // README 이용 조건 줄의 배경지도 고지(접근일 기록 없음)
      assert.equal(r.accessed, undefined);
      assert.ok(readme.includes(r.url), r.url);
      continue;
    }
    const hit = rows.filter((c) => c[0].includes(r.title) && c[3] === r.url);
    assert.equal(hit.length, 1, r.title);
    assert.equal(r.accessed, hit[0][4], r.title);
  }
});

test('refsHtml: an intro box and one wide box per group, one data-ref entry per reference in order', () => {
  const h = refsHtml();
  assert.ok(h.startsWith('<div class="slides">'));
  assert.equal(count(h, '<article class="slide'), REF_GROUPS.length + 1);
  const at = GROUP_TITLES.map((t) => h.indexOf(`<h2>${esc(t)}</h2>`));
  assert.ok(at.every((i, k) => i > 0 && (k === 0 || i > at[k - 1])), 'groups in order');
  const e = entries(h);
  assert.equal(e.length, ALL.length);
  assert.equal(count(h, 'data-ref'), ALL.length); // smoke가 페이지에서 세는 표지: 다른 곳에 같은 글자가 없다
  assert.deepEqual(e.map(([, inner]) => inner.replace(/ <span class="ref-used">근거로 씀<\/span>$/, '')), ALL.map(apa));
  assert.deepEqual(e.map(([k]) => k), REF_GROUPS.flatMap((g, gi) => g.refs.map((_, i) => `${gi + 1}-${i + 1}`)));
});

test('refsHtml: DOI → https://doi.org/ link, otherwise the URL; links open a new tab', () => {
  const e = entries(refsHtml());
  ALL.forEach((r, i) => {
    const hrefs = [...e[i][1].matchAll(/<a ([^>]*)>/g)].map((m) => m[1]);
    const want = r.doi ? `https://doi.org/${r.doi}` : r.url;
    if (!want) return assert.equal(hrefs.length, 0, r.title);
    assert.equal(hrefs.length, 1, r.title);
    assert.ok(hrefs[0].startsWith(`href="${esc(want)}"`), r.title);
    assert.ok(hrefs[0].includes('target="_blank"') && hrefs[0].includes('rel="noopener noreferrer"'), r.title);
  });
  assert.ok(ALL.filter((r) => r.doi).length >= 20); // 학술 문헌 대부분은 DOI가 있다(빈 검사가 아니다)
});

test('refsHtml: 근거로 씀 tag on used references only', () => {
  const e = entries(refsHtml());
  ALL.forEach((r, i) => assert.equal(count(e[i][1], '근거로 씀'), r.used ? 1 : 0, r.title));
  assert.ok(ALL.some((r) => r.used) && ALL.some((r) => !r.used));
});

test('visible lines outside citation entries are noun-style slide lines; only li[data-ref] entries are exempt', () => {
  const h = refsHtml();
  const exempt = entries(h);
  assert.equal(exempt.length, ALL.length); // 뺀 것 = 인용 항목뿐
  const rest = h.replace(/<li data-ref="[^"]+">[\s\S]*?<\/li>/g, '');
  const lines = [...rest.matchAll(/<(li|h2|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, '').trim()).filter(Boolean);
  assert.ok(lines.length >= REF_GROUPS.length + REFS_INTRO.lines.length, String(lines.length));
  for (const t of lines) assert.ok(isSlideLine(t), t);
  for (const t of [...REFS_INTRO.lines, ...REFS_INTRO.read, ...REF_GROUPS.flatMap((g) => g.read ?? [])]) assert.ok(isSlideLine(t), t);
  // 인용 항목은 APA 마침표를 쓰므로(예외가 실제로 필요하다) 같은 규칙으로는 걸린다
  assert.ok(exempt.some(([, inner]) => !isSlideLine(inner.replace(/<[^>]+>/g, ''))));
});

test('refsHtml carries none of the markers other smoke lines count across the whole page', () => {
  const h = refsHtml();
  for (const marker of ['class="src"', 'data-ev=', 'data-limit=', 'data-implication=', 'class="goal"', 'data-dong-row', 'data-zone-item',
    'data-panel-row', 'data-prompt=', 'in-scope', 'data-course-row']) assert.ok(!h.includes(marker), marker);
});

test('refsHtml escapes the text it is given', () => {
  const h = refsHtml([{ title: 'a<b', refs: [{ authors: ['x&y'], year: '2020', title: '"t"', kind: 'news', url: 'https://e.x/?a=1&b=2' }] }]);
  assert.ok(h.includes('<h2>a&lt;b</h2>') && h.includes('x&amp;y.') && h.includes('<i>&quot;t&quot;</i>.') && h.includes('href="https://e.x/?a=1&amp;b=2"'));
  assert.equal(count(h, 'data-ref'), 1);
});

test('initRefs fills the [data-bib-body] slot once with refsHtml()', () => {
  const body = { innerHTML: '<p class="placeholder">불러오는 중입니다.</p>' };
  initRefs({ id: 's10', querySelector: (sel) => (sel === '[data-bib-body]' ? body : null) });
  assert.equal(body.innerHTML, refsHtml());
  assert.throws(() => initRefs({ id: 's10', querySelector: () => null }), /data-bib-body/);
});

test('index.html: #s10 after #s6 and before #s11, a [data-bib-body] slot, no entry markers in the markup (comments too)', () => {
  const html = read('web/index.html');
  const at = (id) => html.indexOf(`<section id="${id}"`);
  assert.ok(at('s6') > 0 && at('s6') < at('s10') && at('s10') < at('s11'));
  const sec = html.slice(at('s10'), html.indexOf('</section>', at('s10')));
  assert.ok(sec.startsWith('<section id="s10" aria-labelledby="s10-title" hidden>'));
  assert.ok(sec.includes('<h1 id="s10-title">⑧ 참고문헌</h1>') && sec.includes('data-bib-body'));
  assert.equal(count(html, 'data-ref'), 0);
});
