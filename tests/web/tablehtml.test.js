// 근거 표 HTML(tablehtml.js) 시험. 11-28 계획 Task 23의 시험 2개(1915–1917행)와 제목·주석·열 이름 이스케이프를 본다. DOM은 쓰지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellText, tableHtml } from '../../web/js/tablehtml.js';

test('escapes cells and formats numbers', () => { const h = tableHtml({ columns: [{ key: 'm', label: '모형' }, { key: 'v', label: '값' }], rows: [{ m: '<b>G1</b>', v: 0.70123 }] });
  assert.ok(h.includes('&lt;b&gt;G1&lt;/b&gt;')); assert.ok(h.includes('0.701')); assert.ok(!h.includes('<b>G1')); });
test('missing column renders empty cell', () => assert.ok(tableHtml({ columns: [{ key: 'a', label: 'A' }], rows: [{}] }).includes('<td></td>')));

// F9: 열 단위 표기로 바꾸면서 정수 열(사건 연도·동 수)에 int 표시를 달았다(예전 규칙은 값이 정수면 열과 무관하게 정수로 썼다)
test('escapes labels, title and note; integers stay whole; null is an empty cell', () => {
  const h = tableHtml({
    title: '표 <1>', note: 'r > 2 & "따옴표"',
    columns: [{ key: 'w', label: '사건<br>', int: true }, { key: 'n', label: '수', int: true }, { key: 'x', label: 'x' }],
    rows: [{ w: 2025, n: 384, x: null }],
  });
  assert.ok(h.includes('<caption>표 &lt;1&gt;</caption>'));
  assert.ok(h.includes('r &gt; 2 &amp; &quot;따옴표&quot;'));
  assert.ok(h.includes('사건&lt;br&gt;') && !h.includes('<br>'));
  assert.ok(h.includes('>2025</td>') && h.includes('>384</td>') && !h.includes('2025.000'));
  assert.ok(h.includes('<td></td>'));
  assert.ok(!/<caption>/.test(tableHtml({ columns: [{ key: 'a', label: 'A' }], rows: [] }))); // 제목이 없으면 caption이 없다
});

test('per-column formatting: int columns stay whole, other numeric columns get 3 decimals (1.0 → 1.000, 0 → 0.000)', () => {
  const h = tableHtml({
    columns: [{ key: 'n', label: '구 수', int: true }, { key: 'v', label: '포착률' }],
    rows: [{ n: 8, v: 1 }, { n: 7, v: 0 }, { n: 2.5, v: 0.25 }],
  });
  const cells = [...h.matchAll(/<td class="num">([^<]+)<\/td>/g)].map((m) => m[1]);
  assert.deepEqual(cells, ['8', '1.000', '7', '0.000', '2.500', '0.250']); // 정수 열의 정수 아닌 값은 소수 3자리
  assert.equal(cellText(1), '1.000');
  assert.equal(cellText(1, true), '1');
  assert.equal(cellText(0.5, true), '0.500');
  assert.equal(cellText('1–4', true), '1–4');
  assert.equal(cellText(Number.NaN), '');
});
