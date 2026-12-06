// 화면 smoke(CDP). tests/web/smoke.ps1이 Chrome headless를 원격 디버깅으로 띄운 뒤 부른다(D19).
// node tests/web/smoke.js --url <url> --expect-rows <n> [--pattern <regex> | --pattern-b64 <base64>] [--expect-tiles] [--print-order]
//                         [--out <png>] [--port 9229] [--width 1920] [--height 1080]
// - 기본으로 Network.setBlockedURLs로 OSM 타일 요청을 막는다(OSM 정책: headless 봇이 타일을 받지 않게 한다). --expect-tiles면 막지 않는다
// - 화면 크기는 --width×--height(기본 기준 화면 1920×1080, F16). 900px 이하는 좁은 화면 배치(하단 시트)다
// - 이동 뒤 body.dataset.ready === '1'을 최대 15초 기다리고, 페이지 요청이 0.5초 동안 없을 때까지(최대 10초) 더 기다린다
//   (타일 오류 3회 → 안내, 타일 로드가 끝난 뒤에 센다). 지도를 움직이지 않는다
// - -pattern(기본 data-dong-row: ③ 동 주민센터별 표의 동 줄) 정규식의 document outerHTML 일치 수가 --expect-rows와 다르거나,
//   Runtime.exceptionThrown이 있거나, --expect-tiles인데 img.leaflet-tile-loaded가 0개면 종료 코드 1
// - 오류 띠(#error-band)가 보이거나 보안 로그(CSP 위반 등, Log source security·violation)가 있어도 종료 코드 1이다.
//   단 정규식이 오류 띠나 배경지도 안내(#tiles-notice)를 겨누면(그 요소의 outerHTML에 일치하면) 이 두 검사는 건너뛴다
// - 성공하면 `rows=<n> OK tiles=<k>`, --print-order면 `order=<data-dong-row 값(동 코드), 표 순서, 쉼표 구분>`
// Node 24 전역 WebSocket·fetch를 쓴다(의존성 없음).
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const TILE_BLOCK = ['*tile.openstreetmap.org*'];
const READY_MS = 15000;
const IDLE_MS = 500;
const IDLE_MAX_MS = 10000;
const SETTLE_MS = 300; // 마지막 응답 뒤 이미지 onload·Leaflet 처리 여유
const CHROME_WAIT_MS = 15000;
const ROW_ATTR = 'data-dong-row'; // 기본 정규식·--print-order가 보는 표지(③ 동 주민센터별 표의 동 줄, F13)

const { values: opt } = parseArgs({
  options: {
    url: { type: 'string' },
    'expect-rows': { type: 'string' },
    pattern: { type: 'string', default: ROW_ATTR },
    'pattern-b64': { type: 'string' }, // smoke.ps1이 넘기는 UTF-8 base64(따옴표·한글이 PowerShell 5.1 인자 전달에서 깨지지 않게)
    'expect-tiles': { type: 'boolean', default: false },
    'print-order': { type: 'boolean', default: false },
    out: { type: 'string' },
    port: { type: 'string', default: '9229' },
    width: { type: 'string', default: '1920' },
    height: { type: 'string', default: '1080' },
  },
});
const expectRows = Number(opt['expect-rows']);
const size = [Number(opt.width), Number(opt.height)];
if (!opt.url || !Number.isInteger(expectRows) || expectRows < 0 || !size.every((n) => Number.isInteger(n) && n >= 200 && n <= 4000)) {
  console.error('usage: node tests/web/smoke.js --url <url> --expect-rows <n> [--pattern <regex>] [--expect-tiles] [--print-order] [--out <png>]'
    + ' [--width <200-4000>] [--height <200-4000>]');
  process.exit(2);
}
const VIEWPORT = { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false }; // 기본은 기준 화면 1920×1080
const patternSource = opt['pattern-b64'] ? Buffer.from(opt['pattern-b64'], 'base64').toString('utf8') : opt.pattern;
const pattern = new RegExp(patternSource, 'g');
const SECURITY_SOURCES = new Set(['security', 'violation']);
// 오류 띠·배경지도 안내의 상태와 outerHTML(정규식이 이 띠들을 겨누는지 판정한다)
const BANDS_JS = `(() => { const e = document.getElementById('error-band'); const n = document.getElementById('tiles-notice');
  return { errorShown: !!e && !e.hidden, errorText: e ? e.textContent.trim() : '', html: [e, n].map((x) => (x ? x.outerHTML : '')) }; })()`;
const devtools = `http://127.0.0.1:${opt.port}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Chrome이 원격 디버깅 포트를 열 때까지 기다린 뒤 page 대상의 WebSocket 주소를 얻는다.
async function pageWsUrl() {
  const t0 = Date.now();
  for (;;) {
    try {
      const list = await (await fetch(`${devtools}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
      const created = await (await fetch(`${devtools}/json/new?about:blank`, { method: 'PUT' })).json();
      return created.webSocketDebuggerUrl;
    } catch (e) {
      if (Date.now() - t0 > CHROME_WAIT_MS) throw new Error(`Chrome DevTools not reachable at ${devtools} (${e.message})`);
      await sleep(200);
    }
  }
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const handlers = [];
    let nextId = 1;
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(`${msg.error.message} (${msg.error.code})`));
        else res(msg.result);
      } else if (msg.method) {
        for (const h of handlers) h(msg.method, msg.params);
      }
    });
    ws.addEventListener('error', () => reject(new Error(`WebSocket error: ${wsUrl}`)));
    ws.addEventListener('close', () => {
      for (const { rej } of pending.values()) rej(new Error('WebSocket closed'));
      pending.clear();
    });
    ws.addEventListener('open', () => resolve({
      send: (method, params = {}) => new Promise((res, rej) => {
        const id = nextId++;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
      }),
      on: (h) => handlers.push(h),
      close: () => ws.close(),
    }));
  });
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`evaluate failed: ${expression}`);
  return r.result.value;
}

// 이동 중에는 실행 문맥이 바뀌어 evaluate가 실패할 수 있다. 그때는 아직 준비되지 않은 것으로 본다.
async function isReady(cdp) {
  try {
    return await evaluate(cdp, "document.body?.dataset.ready === '1'");
  } catch {
    return false;
  }
}

async function main() {
  const cdp = await connect(await pageWsUrl());
  try {
    return await run(cdp);
  } finally {
    cdp.close();
  }
}

async function screenshot(cdp) {
  if (!opt.out) return;
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(opt.out, Buffer.from(shot.data, 'base64'));
}

async function run(cdp) {
  const exceptions = [];
  const securityLogs = [];
  const inflight = new Set();
  let lastNet = Date.now();
  cdp.on((method, p) => {
    if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      exceptions.push(`${d.exception?.description ?? d.text} (${d.url ?? ''}:${d.lineNumber + 1})`);
    } else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') {
      console.error(`console.error: ${p.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    } else if (method === 'Log.entryAdded' && p.entry.level === 'error' && p.entry.source !== 'network') {
      console.error(`log(${p.entry.source}): ${p.entry.text}`); // CSP 위반 등. 막은 타일의 네트워크 오류는 찍지 않는다
      if (SECURITY_SOURCES.has(p.entry.source)) securityLogs.push(p.entry.text);
    } else if (method === 'Network.requestWillBeSent') {
      inflight.add(p.requestId);
      lastNet = Date.now();
    } else if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') {
      inflight.delete(p.requestId);
      lastNet = Date.now();
    }
  });

  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (!opt['expect-tiles']) await cdp.send('Network.setBlockedURLs', { urls: TILE_BLOCK });
  await cdp.send('Emulation.setDeviceMetricsOverride', VIEWPORT);
  const nav = await cdp.send('Page.navigate', { url: opt.url });
  if (nav.errorText) throw new Error(`navigate failed: ${nav.errorText}`);

  let t0 = Date.now();
  while (!(await isReady(cdp))) {
    if (Date.now() - t0 > READY_MS) {
      await screenshot(cdp).catch((e) => console.error(`screenshot failed: ${e.message}`));
      console.error(`FAIL body.dataset.ready is not '1' after ${READY_MS / 1000} s`);
      for (const x of exceptions) console.error(`Uncaught ${x}`);
      return 1;
    }
    await sleep(100);
  }
  t0 = Date.now();
  while (!(inflight.size === 0 && Date.now() - lastNet >= IDLE_MS) && Date.now() - t0 < IDLE_MAX_MS) await sleep(100);
  await sleep(SETTLE_MS);

  const html = await evaluate(cdp, 'document.documentElement.outerHTML');
  const rows = (html.match(pattern) ?? []).length;
  const tiles = await evaluate(cdp, "document.querySelectorAll('img.leaflet-tile-loaded').length");
  const order = opt['print-order']
    ? await evaluate(cdp, `[...document.querySelectorAll('[${ROW_ATTR}]')].map((e) => e.getAttribute('${ROW_ATTR}')).join(',')`)
    : null;
  const bands = await evaluate(cdp, BANDS_JS);
  const aimedAtBand = bands.html.some((h) => new RegExp(patternSource).test(h));
  await screenshot(cdp);

  const problems = [];
  if (rows !== expectRows) problems.push(`expected rows=${expectRows}`);
  if (exceptions.length) problems.push(`exceptions=${exceptions.length}`);
  if (opt['expect-tiles'] && tiles === 0) problems.push('expected tiles>=1');
  if (!aimedAtBand && bands.errorShown) problems.push(`error band: ${bands.errorText}`);
  if (!aimedAtBand && securityLogs.length) problems.push(`security log=${securityLogs.length}`);
  if (order !== null) console.log(`order=${order}`);
  for (const x of exceptions) console.error(`Uncaught ${x}`);
  if (problems.length) {
    console.log(`rows=${rows} FAIL tiles=${tiles} (${problems.join(', ')})`);
    return 1;
  }
  console.log(`rows=${rows} OK tiles=${tiles}`);
  return 0;
}

// 어느 단계에서든 멈추면 60초 뒤 실패로 끝낸다(smoke.ps1이 Chrome을 끝낼 수 있게).
setTimeout(() => { console.error('FAIL smoke timed out after 60 s'); process.exit(1); }, 60000).unref();
main().then((code) => { process.exitCode = code; }, (e) => { console.error(`FAIL ${e.message}`); process.exitCode = 1; });
