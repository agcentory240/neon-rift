// Мини-утилита для точных скриншотов через Chrome DevTools Protocol.
// Использование: node tools/shot.mjs <url> <out.png> <w> <h> [waitMs] [mobile]
// Chrome запускается с --remote-debugging-port и эмуляцией нужного вьюпорта.

import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, w = '1280', h = '720', waitMs = '1500', mobile = '0'] = process.argv.slice(2);
const W = Number(w);
const H = Number(h);
const WAIT = Number(waitMs);
const MOBILE = mobile === '1';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), 'nr-cdp-'));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-breakpad',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  `--user-data-dir=${profile}`,
  `--remote-debugging-port=${PORT}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevtools() {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return await res.json();
    } catch (_) {}
    await sleep(150);
  }
  throw new Error('devtools не поднялся');
}

const version = await waitForDevtools();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});

let seq = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
  }
});

const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });

await send('Page.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', {
  width: W,
  height: H,
  deviceScaleFactor: MOBILE ? 2 : 1,
  mobile: MOBILE,
}, sessionId);
if (MOBILE) {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sessionId);
}

await send('Page.navigate', { url }, sessionId);

// ждём, пока игра реально стартует (прелоад спрайтов асинхронный)
const deadline = Date.now() + Math.max(WAIT, 6000);
let ready = false;
while (Date.now() < deadline) {
  await sleep(120);
  const r = await send('Runtime.evaluate', {
    expression: '!!(window.__game && window.__game.t > 0.25 && (window.__phaser ? !window.__phaser.scene.getScene("play").load.isLoading() : true))',
    returnByValue: true,
  }, sessionId);
  if (r.result.value) { ready = true; break; }
}
await sleep(250);

const shot = await send('Page.captureScreenshot', {
  format: 'png',
  clip: { x: 0, y: 0, width: W, height: H, scale: 1 },
  captureBeyondViewport: false,
}, sessionId);

writeFileSync(out, Buffer.from(shot.data, 'base64'));

// диагностика: реальные размеры вьюпорта
const diag = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,frames:window.__frames||0,errors:window.__errors||[],state:window.__game?window.__game.state:null,ready:true,title:document.getElementById("overlay-title").className})',
  returnByValue: true,
}, sessionId);
console.log(out, diag.result.value);

ws.close();
chrome.kill('SIGKILL');
process.exit(0);
