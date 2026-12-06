// smoke 기대 수 계산(F12). 저장소 루트에서 node로 돌린다. web/data를 디스크에서 읽고 tiers.js·scenario.js로 화면과 따로 계산한다.
// 강우 토큰은 화면과 같은 state.parseHash로 읽는다(가상 강우 집중의 강도·반경 정리·간격 맞춤이 화면과 같다).
//   node tests/web/count.mjs inscope <gu_cd> <rainToken> <budget>  → 점검 범위(5·10·20) 안 칸 수
//   node tests/web/count.mjs cells <gu_cd>                          → 그 구의 칸 수
//   node tests/web/count.mjs dongs <gu_cd>                          → 칸이 있는 동 수
//   node tests/web/count.mjs topcell <gu_cd>                        → 강우 시나리오 적용 안 함(none)에서 1위 칸 id
//   node tests/web/count.mjs dongtop <gu_cd>                        → 그 구에서 칸이 가장 많은 동 코드(동점은 코드가 작은 동, F15)
//   node tests/web/count.mjs dongitems <gu_cd> <rainToken> <budget> <dong> → 그 동의 점검 범위 안 칸 수(④ 구역 목록 항목 수, F15).
//     단계는 inscope와 같이 구 전체 칸으로 매긴다
// 결과는 숫자(또는 id) 한 줄이다. 인자가 틀리면 사용법을 stderr에 쓰고 종료 코드 2.
import { readFileSync } from 'node:fs';
import { rankCells, assignTiers, inScope } from '../../web/js/tiers.js';
import { cellIdx } from '../../web/js/scenario.js';
import { parseHash } from '../../web/js/state.js';

const DATA = new URL('../../web/data/', import.meta.url);
const USAGE = 'usage: node tests/web/count.mjs inscope <gu_cd> <rainToken> <5|10|20> | cells <gu_cd> | dongs <gu_cd> | topcell <gu_cd>'
  + ' | dongtop <gu_cd> | dongitems <gu_cd> <rainToken> <5|10|20> <dong>';
const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, DATA), 'utf8'));

function fail(msg) {
  process.stderr.write(`${msg}\n${USAGE}\n`);
  process.exit(2);
}

// 구의 칸을 강우 시나리오로 줄 세워 단계를 매긴다. 칸 값이 유한한 수가 아니면 멈춘다(화면은 이때 순위를 표시하지 않는다)
function tiersOf(cells, rain, levels) {
  const idx = new Map(cells.map((c) => [c.id, cellIdx(c, rain, levels)]));
  const bad = cells.find((c) => !Number.isFinite(idx.get(c.id)));
  if (bad) fail(`non-finite cell value: ${bad.id}`);
  return assignTiers(rankCells(cells, (c) => idx.get(c.id)));
}

const [cmd, gu, ...rest] = process.argv.slice(2);
if (!/^\d{5}$/.test(gu ?? '')) fail(`bad gu code: ${gu}`);
const meta = readJson('meta.json');
if (!meta.gu.some((g) => g.gu_cd === gu)) fail(`unknown gu: ${gu}`);
const cells = readJson(`cells/${gu}.json`).cells;
const rainOf = (token) => parseHash(`#s3/gu=${gu}/rain=${token}`, meta).rain;

// 강우 토큰·점검 범위를 읽어 구 전체 칸의 단계와 범위 %를 낸다(inscope·dongitems 공용)
function scopeOf(token, budget) {
  if (!token) fail('missing rain token');
  if (!['5', '10', '20'].includes(budget)) fail(`bad budget: ${budget}`);
  const rain = rainOf(token);
  if (token !== 'none' && rain.kind === 'none') fail(`rain token opens as none on the screen: ${token}`); // 오타로 none을 세지 않게
  return { tiers: tiersOf(cells, rain, meta.levels), pct: Number(budget) };
}

if (cmd === 'cells') console.log(cells.length);
else if (cmd === 'dongs') console.log(new Set(cells.map((c) => c.dong)).size);
else if (cmd === 'topcell') {
  const tiers = tiersOf(cells, rainOf('none'), meta.levels);
  console.log([...tiers].find(([, v]) => v.rank === 1)[0]);
} else if (cmd === 'inscope') {
  const { tiers, pct } = scopeOf(rest[0], rest[1]);
  console.log(cells.filter((c) => inScope(tiers.get(c.id).tier, pct)).length);
} else if (cmd === 'dongtop') {
  const n = new Map();
  for (const c of cells) n.set(c.dong, (n.get(c.dong) ?? 0) + 1);
  console.log([...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))[0][0]);
} else if (cmd === 'dongitems') {
  const [token, budget, dong] = rest;
  if (!/^\d{10}$/.test(dong ?? '')) fail(`bad dong code: ${dong}`);
  if (!cells.some((c) => c.dong === dong)) fail(`no cells of dong ${dong} in gu ${gu}`); // 오타로 0을 세지 않게
  const { tiers, pct } = scopeOf(token, budget);
  console.log(cells.filter((c) => c.dong === dong && inScope(tiers.get(c.id).tier, pct)).length);
} else fail(`unknown command: ${cmd}`);
