// 데이터 계약 v1.2 검증기(validateDataDir) 시험.
// 합성 fixture가 통과하는지, fixture를 한 곳씩 고치면 해당 규칙 번호로 걸리는지 본다.
// 맨 끝의 DATA_DIR 관문은 실자료(web/data/)를 같은 규칙으로 본다(Task 13·14·15·26·29).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { validateDataDir } from './contract.js';

const FIX = path.join(import.meta.dirname, '..', 'fixtures', 'web_data');

// fixture를 os.tmpdir() 아래 새 폴더에 복사하고 JSON 파일 하나를 fn으로 고친다.
// 시험 t가 끝나면(실패해도) 이 함수가 만든 폴더만 지운다(다른 임시 폴더는 건드리지 않는다).
async function mutate(t, src, file, fn) {
  const d = await mkdtemp(path.join(os.tmpdir(), 'web-contract-'));
  t.after(() => rm(d, { recursive: true, force: true }));
  await cp(src, d, { recursive: true });
  const p = path.join(d, file);
  const j = JSON.parse(await readFile(p, 'utf8'));
  fn(j);
  await writeFile(p, JSON.stringify(j), 'utf8');
  return d;
}

test('fixture passes', async () => assert.deepEqual(await validateDataDir(FIX), []));
test('V3 dong under 30', async (tc) => { const d = await mutate(tc, FIX, 'dong_table.json', (t) => { t.dongs[0].n_p4 = 29; });
  assert.match((await validateDataDir(d)).join('\n'), /V3/); });
test('V4 count field in cell', async (tc) => { const d = await mutate(tc, FIX, 'cells/11380.json', (t) => { t.cells[0].n_rec = 7; });
  assert.match((await validateDataDir(d)).join('\n'), /V4/); });
test('V4 n_p4 must be an integer of at least 5', async (tc) => {
  for (const v of [4, 7.5, '7', null]) {
    const d = await mutate(tc, FIX, 'cells/11380.json', (t) => { t.cells[0].n_p4 = v; });
    assert.match((await validateDataDir(d)).join('\n'), /^V4 cells\/11380: cell 900000_1900000 n_p4/m, String(v));
  }
  const d = await mutate(tc, FIX, 'cells/11380.json', (t) => { delete t.cells[0].n_p4; });
  assert.match((await validateDataDir(d)).join('\n'), /^V4 .*keys/m);
});
test('V13 cell_info keys and ids match the cells file', async (tc) => {
  const extraKey = await mutate(tc, FIX, 'cell_info/11380.json', (t) => { t.cells['900000_1900000'].n_rec = 3; });
  assert.match((await validateDataDir(extraKey)).join('\n'), /^V13 cell_info\/11380: cell 900000_1900000 keys/m);
  const missingId = await mutate(tc, FIX, 'cell_info/11410.json', (t) => { delete t.cells['910000_1890000']; });
  assert.match((await validateDataDir(missingId)).join('\n'), /^V13 cell_info\/11410: ids/m);
  const extraId = await mutate(tc, FIX, 'cell_info/11410.json', (t) => { t.cells['999900_1890000'] = t.cells['910000_1890000']; });
  assert.match((await validateDataDir(extraId)).join('\n'), /^V13 cell_info\/11410: ids/m);
  const noFile = await mutate(tc, FIX, 'cell_info/11380.json', () => {});
  await rm(path.join(noFile, 'cell_info', '11380.json'));
  assert.match((await validateDataDir(noFile)).join('\n'), /^V13 cells\/11380: missing cell_info\/11380\.json/m);
});
test('V13 road with a number token fails', async (tc) => {
  const d = await mutate(tc, FIX, 'cell_info/11380.json', (t) => { t.cells['900000_1900000'].road = '통일로85길 12'; });
  assert.match((await validateDataDir(d)).join('\n'), /^V13 cell_info\/11380: cell 900000_1900000 road/m);
});
// 라벨 꼴은 생성기(address.py _ROAD·_BJD fullmatch)와 같다: 한글·숫자만으로 된 낱말 하나가 '로|길', '동|가'로 끝난다(F10 검토 이월)
test('V13 road and bjd labels must fully match the generator patterns', async (tc) => {
  const badRoad = ['통일로 85길', 'Tongil로', '(구)통일로', '통일-로', '로'];
  const badBjd = ['갈현 동', 'Galhyeon동', '갈현동(일부)', '세종로', '가'];
  for (const [k, values] of [['road', badRoad], ['bjd', badBjd]]) {
    for (const v of values) {
      const d = await mutate(tc, FIX, 'cell_info/11380.json', (t) => { t.cells['900000_1900000'][k] = v; });
      assert.match((await validateDataDir(d)).join('\n'), new RegExp(`^V13 cell_info/11380: cell 900000_1900000 ${k}`, 'm'), `${k} ${v}`);
    }
  }
  const ok = await mutate(tc, FIX, 'cell_info/11380.json', (t) => { Object.assign(t.cells['900000_1900000'], { road: '통일로85길', bjd: '종로1가' }); });
  assert.deepEqual(await validateDataDir(ok), []);
});
test('V13 cell_info value ranges', async (tc) => {
  const bad = { bjd: '갈현', units: -1, grnd: 2.5, units_mean: '3', elev_m: 1.5, slope_deg: -0.1, apr_year: 1899, d1011_m: 125 };
  for (const [k, v] of Object.entries(bad)) {
    const d = await mutate(tc, FIX, 'cell_info/11380.json', (t) => { t.cells['900000_1900000'][k] = v; });
    assert.match((await validateDataDir(d)).join('\n'), new RegExp(`^V13 cell_info/11380: cell 900000_1900000 ${k}`, 'm'), k);
  }
  const ok = await mutate(tc, FIX, 'cell_info/11380.json', (t) => { Object.assign(t.cells['900000_1900000'], { road: null, bjd: null, elev_m: -3, d1011_m: 0 }); });
  assert.deepEqual(await validateDataDir(ok), []);
});
test('V9 cell_info budgets', async () => {
  assert.match((await validateDataDir(FIX, { budgets: { 'cell_info/*.json': 10 } })).join('\n'), /^V9 cell_info\/11380\.json/m);
  assert.match((await validateDataDir(FIX, { budgets: { cell_info_total: 10 } })).join('\n'), /^V9 cell_info: total/m);
});
test('V6 unmasked record', async (tc) => { const d = await mutate(tc, FIX, 'records.json', (t) => { t.dong['1138000001']['2025'] = 3; });
  assert.match((await validateDataDir(d)).join('\n'), /V6/); });
test('V5 idx length', async (tc) => { const d = await mutate(tc, FIX, 'dong_table.json', (t) => { t.dongs[0].idx.pop(); });
  assert.match((await validateDataDir(d)).join('\n'), /V5/); });
test('V2 forbidden key at depth', async (tc) => { const d = await mutate(tc, FIX, 'meta.json', (t) => { t.model.pnu = '1'; });
  assert.match((await validateDataDir(d)).join('\n'), /V2 .*pnu/); });
test('V9 budget', async () => assert.match((await validateDataDir(FIX, { budgets: { 'dong_table.json': 10 } })).join('\n'), /V9/));
test('V10 synthetic refused in trial release', async () => assert.match((await validateDataDir(FIX, { release: 'trial' })).join('\n'), /V10/));
test('V10 final release requires evidence files', async () => {
  const errs = (await validateDataDir(FIX, { release: 'final' })).join('\n');
  for (const e of ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7']) assert.match(errs, new RegExp(`^V10 .*evidence/${e}\\.json`, 'm'));
  assert.doesNotMatch(errs, /indicators\.json/);
});

test('DATA_DIR passes', { skip: !process.env.DATA_DIR }, async () => {
  assert.deepEqual(await validateDataDir(process.env.DATA_DIR, { release: process.env.RELEASE }), []);
});
