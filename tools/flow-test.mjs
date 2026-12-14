// Проверка потока: чекпоинт → смерть → рестарт с чекпоинта → победа.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9700 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-breakpad', '--no-first-run',
  '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'nr-flow-'))}`, `--remote-debugging-port=${PORT}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let v;
for (let i = 0; i < 100; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) { v = await r.json(); break; } } catch (_) {} await sleep(150); }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);
await send('Page.navigate', { url: 'http://127.0.0.1:8123/?autostart=1' }, sessionId);
await sleep(1000);
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  return r.result.value;
};

const out = {};
out.start = await ev('({state:__game.state, x:Math.round(__game.player.x), hp:__game.player.hp})');

// ставим игрока на второй чекпоинт
await ev('__game.player.x = 2430; __game.player.y = 190; __game.player.vx = 0; __game.player.vy = 0; __game.snapCamera();');
await sleep(500);
out.checkpoint = await ev('({idx:__game.checkpointIndex, active:__game.checkpoints.filter(c=>c.active).length, hp:__game.player.hp})');

// смерть
await ev('__game.hurtPlayer(99)');
await sleep(200);
out.dying = await ev('({state:__game.state})');
await sleep(1600);
out.dead = await ev('({state:__game.state, deadVisible:!document.getElementById("overlay-dead").classList.contains("hidden"), score:document.getElementById("dead-score").textContent})');

// рестарт с чекпоинта
await ev('document.getElementById("btn-retry").click()');
await sleep(400);
out.retry = await ev('({state:__game.state, x:Math.round(__game.player.x), y:Math.round(__game.player.y), hp:__game.player.hp, overlayHidden:document.getElementById("overlay-dead").classList.contains("hidden")})');

// проходим к боссу и убиваем его
await ev('__game.player.x = 4300; __game.player.y = 520; __game.snapCamera();');
await sleep(300);
await ev('__game.boss.hp = 1; __game.boss.hurt(1); __game.onBossKilled();');
await sleep(3200);
out.won = await ev('({state:__game.state, winVisible:!document.getElementById("overlay-win").classList.contains("hidden"), best:localStorage.getItem("neonrift.best")})');

// тач-кнопки: pointerdown/up должны менять состояние ввода
out.touch = await ev(`(() => {
  const left = document.querySelector('[data-act="left"]');
  const fire = document.querySelector('[data-act="fire"]');
  const jump = document.querySelector('[data-act="jump"]');
  const down = (el, id) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: id, pointerType: 'touch' }));
  const up = (el, id) => el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: id, pointerType: 'touch' }));
  down(left, 1); down(fire, 2);
  const pressed = { left: __input.state.left, fire: __input.state.fire };
  up(left, 1); up(fire, 2);
  down(jump, 3);
  const jumped = __input.state.jumpPressed && __input.state.jump;
  up(jump, 3);
  const released = { left: __input.state.left, fire: __input.state.fire, jump: __input.state.jump };
  return { pressed, jumped, released };
})()`);

console.log(JSON.stringify(out, null, 1));
ws.close(); chrome.kill('SIGKILL'); process.exit(0);
