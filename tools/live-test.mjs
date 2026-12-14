// Живой тест: настоящие события клавиатуры через CDP + проверка состояния игры.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9800 + Math.floor(Math.random() * 100);
const profile = mkdtempSync(join(tmpdir(), 'nr-live-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad',
  '--no-first-run', '--hide-scrollbars', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let version;
for (let i = 0; i < 100; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    if (r.ok) { version = await r.json(); break; }
  } catch (_) {}
  await sleep(150);
}
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);
await send('Page.navigate', { url: 'http://127.0.0.1:8123/?autostart=1' }, sessionId);
await sleep(1400);

const evalJson = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: `JSON.stringify(${expr})`, returnByValue: true }, sessionId);
  return r.result.value ? JSON.parse(r.result.value) : null;
};

const boot = await evalJson('({frames: window.__frames, state: window.__game.state, x: Math.round(window.__game.player.x), y: Math.round(window.__game.player.y), grounded: window.__game.player.grounded})');

const key = async (type, code, keyName) => {
  await send('Input.dispatchKeyEvent', {
    type, code, key: keyName, windowsVirtualKeyCode: code === 'Space' ? 32 : code === 'ArrowRight' ? 39 : 0,
    nativeVirtualKeyCode: code === 'Space' ? 32 : code === 'ArrowRight' ? 39 : 0,
  }, sessionId);
};

const x0 = await evalJson('window.__game.player.x');
await key('keyDown', 'ArrowRight', 'ArrowRight');
await sleep(700);
const x1 = await evalJson('window.__game.player.x');
await key('keyUp', 'ArrowRight', 'ArrowRight');
await sleep(150);

await key('keyDown', 'Space', ' ');
await sleep(220);
const jump = await evalJson('({y: Math.round(window.__game.player.y), vy: Math.round(window.__game.player.vy), grounded: window.__game.player.grounded, hp: window.__game.player.hp})');
await key('keyUp', 'Space', ' ');
await sleep(900);
const landed = await evalJson('({y: Math.round(window.__game.player.y), grounded: window.__game.player.grounded})');

// пауза через Esc
await key('keyDown', 'Escape', 'Escape');
await key('keyUp', 'Escape', 'Escape');
await sleep(200);
const paused = await evalJson('({state: window.__game.state, pauseVisible: !document.getElementById("overlay-pause").classList.contains("hidden")})');

const result = {
  boot,
  moved: { x0: Math.round(x0), x1: Math.round(x1), delta: Math.round(x1 - x0) },
  jump,
  landed,
  paused,
};
console.log(JSON.stringify(result, null, 1));
ws.close(); chrome.kill('SIGKILL');
process.exit(0);
