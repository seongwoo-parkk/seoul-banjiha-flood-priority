// 점검 단계(순수 모듈, DOM·Leaflet 없음).
// 구 안 칸을 idx로 줄 세우고, 앞 칸들의 반지하 주택 수(n_p4) 누적 비율로 단계를 정한다.
// 단계는 칸 수가 아니라 반지하 주택 수 기준이다: 큰 칸 하나가 5%를 넘으면 그 칸 혼자 최우선이 되고 다음 단계가 빌 수 있다
// (Review Focus 1). 빈 단계도 0으로 집계한다.

export const TIERS = [{ key: 't1', label: '최우선', pct: 5 }, { key: 't2', label: '우선', pct: 10 }, { key: 't3', label: '차순위', pct: 20 }];
export const OTHER = { key: 't0', label: '그 외' };

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// 칸 순위. idx 내림차순, 동점은 id 오름차순. rank는 1부터 차례로 매긴다. 입력 배열은 바꾸지 않는다.
export function rankCells(cells, idxOf) {
  return cells
    .map((cell) => ({ cell, idx: idxOf(cell) }))
    .sort((a, b) => b.idx - a.idx || byCode(a.cell.id, b.cell.id))
    .map((r, i) => ({ cell: r.cell, rank: i + 1, idx: r.idx }));
}

// 단계 배정. b = 그 칸을 더하기 전의 누적 n_p4 ÷ 전체 n_p4이고, b가 처음으로 pct% 미만인 단계를 준다(어디에도 없으면 t0).
// n_p4는 정수이므로 b < pct/100을 누적·100 < pct·전체로 비교해 경계(예: 3/60 = 5%)에서 부동소수 오차를 피한다.
// total은 구 안 칸 수다(문안 "구 내 {total}개 구역 중 {rank}위").
// cumPct = b × 100(그 칸 앞 누적 비율, 0–100. 계산 사슬 rankChainText의 표시값이고 판정에는 쓰지 않는다)
export function assignTiers(ranked) {
  const sumP4 = ranked.reduce((s, r) => s + r.cell.n_p4, 0);
  const total = ranked.length;
  const out = new Map();
  let cum = 0;
  for (const r of ranked) {
    const tier = TIERS.find((t) => cum * 100 < t.pct * sumP4)?.key ?? OTHER.key;
    out.set(r.cell.id, { tier, rank: r.rank, total, cumPct: (cum * 100) / sumP4 });
    cum += r.cell.n_p4;
  }
  return out;
}

// 단계별 누적 비율 구간 글자: t1 "5% 미만", t2 "5% 이상 10% 미만", t3 "10% 이상 20% 미만", t0 "20% 이상"
function tierRange(tier) {
  if (tier === OTHER.key) return `${TIERS[TIERS.length - 1].pct}% 이상`;
  const i = TIERS.findIndex((t) => t.key === tier);
  if (i < 0) throw new RangeError(`unknown tier: ${tier}`);
  return `${i > 0 ? `${TIERS[i - 1].pct}% 이상 ` : ''}${TIERS[i].pct}% 미만`;
}

/**
 * 구 내 순위 값과 계산 사슬(설명 Task 2): "{rank} / {total} · 앞선 구역 반지하 주택 누적 {cumPct}% → {구간} = {단계}".
 * 표시 %는 소수 1자리 버림이다(반올림하면 4.96%가 "5.0% → 5% 미만"으로 판정과 어긋난다. 정수 경계 3/60 = 5%는 "5.0%"로 우선).
 * tier가 없거나(null) cumPct가 수가 아니면(사슬 자료 없음) "{rank} / {total}"만 돌려준다
 * @param {{rank: number, total: number, cumPct?: number, tier: string | null}} t assignTiers의 항목
 */
export function rankChainText({ rank, total, cumPct, tier }) {
  const head = `${rank} / ${total}`;
  if (tier == null || !Number.isFinite(cumPct)) return head;
  const pct = (Math.floor(cumPct * 10) / 10).toFixed(1);
  return `${head} · 앞선 구역 반지하 주택 누적 ${pct}% → ${tierRange(tier)} = ${tierLabel(tier)}`;
}

// 점검 범위: 범위 비율(5·10·20) 이하의 단계가 범위 안이다. 5 → t1, 10 → t1·t2, 20 → t1·t2·t3. t0은 늘 범위 밖이다.
export function inScope(tier, budgetPct) {
  const t = TIERS.find((x) => x.key === tier);
  return t !== undefined && t.pct <= budgetPct;
}

export function tierLabel(tier) {
  if (tier === OTHER.key) return OTHER.label;
  const t = TIERS.find((x) => x.key === tier);
  if (t === undefined) throw new RangeError(`unknown tier: ${tier}`);
  return t.label;
}

// 동별 단계 집계. t1·t2·t3는 단계별 칸 수, cells·p4는 점검 범위 안의 칸 수·반지하 주택 수다.
// 칸이 있는 동은 범위 안 칸이 없어도 모두 넣는다. 정렬은 p4 내림차순, 동점은 dong 오름차순.
// tierMap에 없는 칸은 t0으로 본다.
export function tierCountsByDong(cells, tierMap, budgetPct) {
  const rows = new Map();
  for (const c of cells) {
    const row = rows.get(c.dong) ?? { dong: c.dong, t1: 0, t2: 0, t3: 0, cells: 0, p4: 0 };
    const tier = tierMap.get(c.id)?.tier ?? OTHER.key;
    if (tier !== OTHER.key) row[tier] += 1;
    if (inScope(tier, budgetPct)) {
      row.cells += 1;
      row.p4 += c.n_p4;
    }
    rows.set(c.dong, row);
  }
  return [...rows.values()].sort((a, b) => b.p4 - a.p4 || byCode(a.dong, b.dong));
}

// 구 안 백분위(5% 단위, 올림, 최소 5). rank = 1 + (그 방향으로 v보다 앞선 값의 수)라서 동점은 같은 앞 순위를 받는다.
// dir 'asc'는 작은 값이 앞(예: "낮은 순 상위 N%"), 'desc'는 큰 값이 앞이다.
export function percentileInGu(values, v, dir) {
  if (dir !== 'asc' && dir !== 'desc') throw new RangeError(`unknown direction: ${dir}`);
  const n = values.length;
  if (n === 0) throw new RangeError('no values');
  const ahead = values.filter((x) => (dir === 'asc' ? x < v : x > v)).length;
  const rank = 1 + ahead;
  return Math.max(5, Math.ceil((100 * rank) / n / 5) * 5);
}
