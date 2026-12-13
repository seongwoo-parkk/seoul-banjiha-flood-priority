// 점검 단계 순수 모듈(tiers.js) 시험(F11).
// 칸 순위(idx 내림차순, 동점은 id 오름차순), 누적 반지하 주택 수 비율로 정하는 단계(최우선 5%·우선 10%·차순위 20%),
// 점검 범위, 동별 단계 집계, 구 안 백분위(5% 단위)를 본다(Review Focus 1: 큰 칸 하나가 5%를 넘는 경우, 빈 단계).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIERS, OTHER, rankCells, assignTiers, inScope, tierLabel, tierCountsByDong, percentileInGu, rankChainText,
} from '../../web/js/tiers.js';
import { isFormalLine } from '../../web/js/view_evidence.js';

const C = (id, dong, n_p4, v) => ({ id, dong, n_p4, v });

test('TIERS and OTHER constants', () => {
  assert.deepEqual(TIERS, [{ key: 't1', label: '최우선', pct: 5 }, { key: 't2', label: '우선', pct: 10 }, { key: 't3', label: '차순위', pct: 20 }]);
  assert.deepEqual(OTHER, { key: 't0', label: '그 외' });
});

test('rankCells: idx desc, ties by id asc, rank from 1', () => {
  const r = rankCells([C('200_100', 'd', 5, 1), C('100_100', 'd', 5, 2), C('300_100', 'd', 5, 1)], (c) => c.v);
  assert.deepEqual(r.map((x) => [x.cell.id, x.rank]), [['100_100', 1], ['200_100', 2], ['300_100', 3]]);
  assert.deepEqual(r.map((x) => x.idx), [2, 1, 1]);
});

test('rankCells does not reorder the input array', () => {
  const cells = [C('200_100', 'd', 5, 1), C('100_100', 'd', 5, 2)];
  rankCells(cells, (c) => c.v);
  assert.deepEqual(cells.map((c) => c.id), ['200_100', '100_100']);
});

test('assignTiers: cumulative n_p4 before the cell decides the tier', () => {
  const cells = Array.from({ length: 20 }, (_, i) => C(`${(i + 1) * 100}_100`, 'd', 5, 100 - i));
  const t = assignTiers(rankCells(cells, (c) => c.v));
  assert.deepEqual(cells.slice(0, 5).map((c) => t.get(c.id).tier), ['t1', 't2', 't3', 't3', 't0']);
  // cumPct = 그 구역 앞 누적 반지하 주택 비율(0–100): 앞선 2개 구역 10곳 ÷ 100곳
  assert.deepEqual(t.get('300_100'), { tier: 't3', rank: 3, total: 20, cumPct: 10 });
  assert.deepEqual(cells.slice(0, 5).map((c) => t.get(c.id).cumPct), [0, 5, 10, 15, 20]);
  assert.equal(t.size, 20);
});

test('assignTiers: one large first cell takes 최우선 alone', () => {
  const t = assignTiers(rankCells([C('100_100', 'd', 50, 3), C('200_100', 'd', 25, 2), C('300_100', 'd', 25, 1)], (c) => c.v));
  assert.deepEqual(['100_100', '200_100', '300_100'].map((id) => t.get(id).tier), ['t1', 't0', 't0']);
});

test('assignTiers: boundaries are exact with integer counts (3 of 60 is exactly 5%)', () => {
  // 누적 3/60 = 5%는 최우선이 아니다(부동소수 0.05 비교에 기대지 않는다)
  const cells = [C('a', 'd', 3, 9), C('b', 'd', 3, 8), C('c', 'd', 6, 7), C('d', 'd', 48, 6)];
  const t = assignTiers(rankCells(cells, (c) => c.v));
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => t.get(id).tier), ['t1', 't2', 't3', 't0']);
});

// 계산 사슬(설명 Task 2): "구 내 순위" 값 = "{순위} / {구역 수} · 앞선 구역 반지하 주택 누적 {cumPct}% → {구간} = {단계}".
// 경계는 판정과 같은 정수 비교(3/60 = 5.0%는 우선), 표시 %는 소수 1자리 버림(반올림하면 4.96%가 "5.0% → 5% 미만"으로 어긋난다)
test('rankChainText: boundary 3 of 60 = 5.0% reads 우선, each tier range wording', () => {
  const cells = [C('a', 'd', 3, 9), C('b', 'd', 3, 8), C('c', 'd', 6, 7), C('d', 'd', 48, 6)];
  const t = assignTiers(rankCells(cells, (c) => c.v));
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => t.get(id).cumPct), [0, 5, 10, 20]);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => rankChainText(t.get(id))), [
    '1 / 4 · 앞선 구역 반지하 주택 누적 0.0% → 5% 미만 = 최우선',
    '2 / 4 · 앞선 구역 반지하 주택 누적 5.0% → 5% 이상 10% 미만 = 우선',
    '3 / 4 · 앞선 구역 반지하 주택 누적 10.0% → 10% 이상 20% 미만 = 차순위',
    '4 / 4 · 앞선 구역 반지하 주택 누적 20.0% → 20% 이상 = 그 외',
  ]);
  assert.equal(rankChainText({ rank: 3, total: 412, cumPct: 2.1, tier: 't1' }), '3 / 412 · 앞선 구역 반지하 주택 누적 2.1% → 5% 미만 = 최우선');
});

test('rankChainText: the shown percent is truncated to 1 decimal, never rounded (4.96% → 4.9%)', () => {
  // 앞선 124곳 ÷ 2,500곳 = 4.96% → 최우선. 반올림이면 "5.0% → 5% 미만"이 된다
  const t = assignTiers(rankCells([C('a', 'd', 124, 3), C('b', 'd', 1, 2), C('c', 'd', 2375, 1)], (c) => c.v));
  assert.equal(t.get('b').tier, 't1');
  assert.equal(rankChainText(t.get('b')), '2 / 3 · 앞선 구역 반지하 주택 누적 4.9% → 5% 미만 = 최우선');
  assert.equal(rankChainText({ rank: 7, total: 50, cumPct: 9.99, tier: 't2' }), '7 / 50 · 앞선 구역 반지하 주택 누적 9.9% → 5% 이상 10% 미만 = 우선');
  // 표시 숫자 = 정수 버림 floor(누적 × 1000 ÷ 전체) ÷ 10(부동소수 곱에서 한 칸 내려가지 않는다), 보이는 수가 단계 구간 안
  for (const sum of [60, 412, 997, 2500, 12345]) {
    const cum = Array.from({ length: sum + 1 }, (_, i) => i);
    for (const c of cum) {
      const d = Math.floor((c * 1000) / sum);
      const pct = (c * 100) / sum;
      const tier = TIERS.find((x) => c * 100 < x.pct * sum)?.key ?? OTHER.key;
      const text = rankChainText({ rank: 1, total: 1, cumPct: pct, tier });
      assert.ok(text.includes(` 누적 ${Math.floor(d / 10)}.${d % 10}% → `), `${c}/${sum}: ${text}`);
    }
  }
});

test('rankChainText: no tier or no cumPct → rank / total only (no chain)', () => {
  assert.equal(rankChainText({ rank: 3, total: 412, cumPct: 2.1, tier: null }), '3 / 412');
  assert.equal(rankChainText({ rank: 3, total: 412, tier: 't1' }), '3 / 412');
  assert.equal(rankChainText({ rank: 3, total: 412, cumPct: NaN, tier: 't1' }), '3 / 412');
});

test('rankChainText lines are formal style (isFormalLine)', () => {
  for (const [tier, cumPct] of [['t1', 2.1], ['t2', 7.35], ['t3', 12], ['t0', 31.5]]) {
    const s = rankChainText({ rank: 12, total: 412, cumPct, tier });
    assert.ok(isFormalLine(s), s);
  }
});

test('inScope by budget', () => {
  assert.ok(inScope('t1', 5)); assert.ok(!inScope('t2', 5)); assert.ok(inScope('t2', 10)); assert.ok(inScope('t3', 20)); assert.ok(!inScope('t0', 20));
  assert.ok(!inScope('t3', 10)); assert.ok(inScope('t1', 20));
});

test('tierLabel for each tier', () => {
  assert.deepEqual(['t1', 't2', 't3', 't0'].map(tierLabel), ['최우선', '우선', '차순위', '그 외']);
  assert.throws(() => tierLabel('t9'), RangeError);
});

test('percentileInGu in 5% steps', () => {
  const v = Array.from({ length: 20 }, (_, i) => i);
  assert.equal(percentileInGu(v, 0, 'asc'), 5); assert.equal(percentileInGu(v, 2, 'asc'), 15);
  assert.equal(percentileInGu(v, 19, 'asc'), 100); assert.equal(percentileInGu(v, 19, 'desc'), 5);
});

test('percentileInGu: ties share the best rank, rounding up to 5, minimum 5', () => {
  assert.equal(percentileInGu([1, 1, 1, 2], 1, 'asc'), 25); // rank 1 of 4
  assert.equal(percentileInGu([1, 1, 1, 2], 2, 'asc'), 100); // rank 4 of 4
  assert.equal(percentileInGu([3, 1, 2], 2, 'asc'), 70); // rank 2 of 3 → 66.7 → 70
  assert.equal(percentileInGu(Array.from({ length: 1000 }, (_, i) => i), 0, 'asc'), 5); // 0.1% → 최소 5
  assert.throws(() => percentileInGu([], 1, 'asc'), RangeError);
  assert.throws(() => percentileInGu([1, 2], 1, 'up'), RangeError);
});

test('tierCountsByDong: in-scope counts per dong sum to the scope, sorted by p4 then dong', () => {
  // 구 전체 반지하 주택 100곳. 누적 비율: A1 0 → t1, B1 4% → t1, A2 8% → t2, C1 12% → t3, B2 16% → t3, C2 20% → t0, D1 30% → t0
  const cells = [C('A1', 'dA', 4, 10), C('B1', 'dB', 4, 9), C('A2', 'dA', 4, 8), C('C1', 'dC', 4, 7), C('B2', 'dB', 4, 6),
    C('C2', 'dC', 10, 5), C('D1', 'dD', 70, 4)];
  const tm = assignTiers(rankCells(cells, (c) => c.v));
  assert.deepEqual(['A1', 'B1', 'A2', 'C1', 'B2', 'C2', 'D1'].map((id) => tm.get(id).tier), ['t1', 't1', 't2', 't3', 't3', 't0', 't0']);
  const row = (dong, t1, t2, t3, n, p4) => ({ dong, t1, t2, t3, cells: n, p4 });
  // 범위 20%: 동점(p4 8)은 dong 오름차순, 범위 안 칸이 없는 동도 넣는다
  assert.deepEqual(tierCountsByDong(cells, tm, 20),
    [row('dA', 1, 1, 0, 2, 8), row('dB', 1, 0, 1, 2, 8), row('dC', 0, 0, 1, 1, 4), row('dD', 0, 0, 0, 0, 0)]);
  // 범위 5%: 단계별 칸 수는 그대로, cells·p4만 범위 안 값
  const r5 = tierCountsByDong(cells, tm, 5);
  assert.deepEqual(r5, [row('dA', 1, 1, 0, 1, 4), row('dB', 1, 0, 1, 1, 4), row('dC', 0, 0, 1, 0, 0), row('dD', 0, 0, 0, 0, 0)]);
  for (const [pct, n] of [[5, 2], [10, 3], [20, 5]]) {
    const rows = tierCountsByDong(cells, tm, pct);
    assert.equal(rows.reduce((s, r) => s + r.cells, 0), n, String(pct));
    assert.equal(rows.reduce((s, r) => s + r.cells, 0), cells.filter((c) => inScope(tm.get(c.id).tier, pct)).length, String(pct));
  }
});
