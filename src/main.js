// Точка входа: сборка систем, цикл, кнопки, отладочные режимы.
import { Renderer } from './render.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { HUD } from './hud.js';
import { Game } from './game.js';

const params = new URLSearchParams(location.search);
const STEP = 1 / 60;
const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();
const input = new Input();
input.attach();

const isTouch =
  params.has('touch') ||
  window.matchMedia('(pointer: coarse)').matches ||
  /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const hud = new HUD(isTouch);
const game = new Game({ audio, hud, input, view: { w: renderer.viewW, h: renderer.viewH } });
window.__game = game;
window.__input = input;
window.__errors = [];

window.addEventListener('error', (e) => {
  window.__errors.push(String(e.message));
});

input.onGesture = () => audio.ensure();
input.onPause = () => game.togglePause();
input.onConfirm = () => game.onConfirm();
input.onAnyKey = () => {
  if (game.state === 'title') game.start();
};
input.onMute = () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-mute').classList.toggle('off', muted);
  document.getElementById('btn-mute').textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
};

// -------- кнопки и оверлеи --------
const startGame = () => {
  audio.ensure();
  game.start();
};

document.getElementById('btn-start').addEventListener('click', (e) => {
  e.stopPropagation();
  startGame();
});
document.getElementById('overlay-title').addEventListener('click', startGame);
document.getElementById('overlay-title').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') {
    e.preventDefault();
    startGame();
  }
});

document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-restart').addEventListener('click', () => {
  hud.hidePause();
  startGame();
});
document.getElementById('btn-retry').addEventListener('click', () => {
  audio.ensure();
  game.retry();
});
document.getElementById('btn-again').addEventListener('click', () => startGame());

const muteBtn = document.getElementById('btn-mute');
muteBtn.classList.toggle('off', audio.muted);
muteBtn.textContent = audio.muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';

for (const el of document.querySelectorAll('[data-act]')) {
  input.bindButton(el, el.dataset.act);
}

// выстрел мышью/пальцем по полю
canvas.addEventListener('pointerdown', (e) => {
  if (game.state === 'title') {
    startGame();
    return;
  }
  if (e.pointerType === 'mouse' && game.state === 'playing') input.mouseFire = true;
});
window.addEventListener('pointerup', () => { input.mouseFire = false; });
window.addEventListener('blur', () => { input.mouseFire = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// -------- resize / visibility --------
let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    renderer.resize();
    game.setViewport(renderer.viewW, renderer.viewH);
    if (game.state !== 'playing') game.snapCamera();
  });
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.pauseIfPlaying();
});

// на телефоне в портретной ориентации — просим повернуть и ставим паузу
const portraitMQ = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
const checkOrientation = () => {
  if (portraitMQ.matches) {
    game.pauseIfPlaying();
  }
};
if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', checkOrientation);
checkOrientation();

if ('ResizeObserver' in window) {
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(canvas);
}

// -------- debug / preview --------
if (params.get('autostart') === '1' || params.get('boss') === '1') startGame();
if (params.has('x')) {
  game.player.x = Number(params.get('x')) || 0;
  if (params.has('y')) game.player.y = Number(params.get('y'));
  game.snapCamera();
}
if (params.get('boss') === '1') {
  game.player.x = 4300;
  game.player.y = 520;
  game.snapCamera();
  game.startBoss();
}

if (params.has('probe')) {
  setTimeout(() => {
    const t = game.enemies.find((e) => e.type === 'turret' && Math.round(e.x) === 4020);
    const pre = document.createElement('pre');
    pre.id = 'probe';
    pre.textContent = 'PROBE ' + JSON.stringify({
      iw: window.innerWidth, ih: window.innerHeight, cw: canvas.clientWidth, ch: canvas.clientHeight, bw: canvas.width, bh: canvas.height,
      viewW: Math.round(renderer.viewW),
      viewH: renderer.viewH,
      scale: Math.round(renderer.scale * 1000) / 1000,
      dpr: renderer.dpr,
      px: Math.round(game.player.x),
      facing: game.player.facing,
      camX: Math.round(game.cam.x),
      camY: Math.round(game.cam.y),
      turret: t ? { x: t.x, y: t.y, angle: Math.round(t.angle * 100) / 100 } : null,
      boss: game.boss ? { x: Math.round(game.boss.x), y: Math.round(game.boss.y), hp: game.boss.hp, dead: game.boss.dead } : null,
      py: Math.round(game.player.y), state: game.state,
      drones: game.enemies.filter((e) => e.type === 'drone').map((e) => e.x),
    });
    document.body.appendChild(pre);
  }, 1200);
}

// ?sim=N&act=run — детерминированно прокрутить игру перед первым кадром (для скриншотов/отладки)
if (params.has('sim')) {
  const seconds = Math.max(0, Math.min(60, Number(params.get('sim')) || 0));
  const act = params.get('act') || 'idle';
  const inp = input.state;
  for (let i = 0; i < seconds * 60; i++) {
    if (act === 'run') {
      inp.right = true;
      inp.fire = true;
      inp.jumpPressed = i % 36 === 0;
      inp.jump = i % 36 < 14;
    } else if (act === 'fight') {
      inp.right = i % 110 < 55;
      inp.left = i % 110 >= 55;
      inp.fire = true;
      inp.jumpPressed = i % 40 === 0;
      inp.jump = i % 40 < 12;
    }
    game.step(STEP);
  }
  inp.right = inp.left = inp.fire = inp.jump = false;
  inp.jumpPressed = false;
  renderer.render(game, game.cam);
}

if (params.has('screen')) {
  const screen = params.get('screen');
  if (screen === 'dead') {
    game.state = 'dead';
    hud.setScore(2810);
    hud.setHearts(2);
    hud.showDead({ score: 2810, kills: 19, time: '1:47' });
  } else if (screen === 'win') {
    game.state = 'won';
    hud.setScore(6420);
    hud.showWin({ score: 6420, kills: 23, time: '2:31', best: 6420 });
  } else if (screen === 'pause') {
    game.togglePause();
  }
}

// -------- главный цикл --------
let acc = 0;
let last = performance.now();
let frames = 0;
window.__frames = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 6) {
    game.step(STEP);
    acc -= STEP;
    guard++;
  }
  if (guard >= 6) acc = 0;
  renderer.render(game, game.cam);
  frames++;
  window.__frames = frames;
  requestAnimationFrame(frame);
}

// -------- автотест логики (headless): ?test=1 --------
function runSelfTest() {
  const errors = [];
  const result = {};
  const takeErrors = (label) => {
    for (const e of window.__errors) errors.push(label + ': ' + e);
    window.__errors.length = 0;
  };

  try {
    game.start();
    game.player.maxHp = 99;
    game.player.hp = 99;
    const inp = input.state;
    const tour = [140, 700, 1200, 1750, 2200, 2450, 2900, 3200, 3700, 4100];
    for (const x of tour) {
      game.player.x = x;
      game.player.y = 540;
      game.player.vx = 0;
      game.player.vy = 0;
      game.snapCamera();
      for (let i = 0; i < 72; i++) {
        inp.right = true;
        inp.left = false;
        inp.fire = true;
        inp.jumpPressed = i === 6;
        inp.jump = i < 16;
        game.step(STEP);
      }
    }
    result.tour = {
      state: game.state,
      x: Math.round(game.player.x),
      score: game.score,
      kills: game.kills,
      enemies: game.enemies.filter((e) => !e.dead).length,
      bullets: game.bullets.length,
    };
  } catch (e) {
    errors.push('tour: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)));
  }
  takeErrors('tour');

  try {
    game.player.x = 4300;
    game.player.y = 520;
    game.player.hp = 99;
    game.snapCamera();
    const inp = input.state;
    for (let i = 0; i < 2400; i++) {
      inp.right = i % 120 < 60;
      inp.left = i % 120 >= 60;
      inp.fire = true;
      inp.jumpPressed = i % 34 === 0;
      inp.jump = true;
      game.step(STEP);
    }
    result.boss = {
      state: game.state,
      bossHp: game.boss ? game.boss.hp : null,
      bossDead: game.boss ? game.boss.dead : null,
      victoryTimer: Math.round(game.victoryTimer * 10) / 10,
      score: game.score,
    };
  } catch (e) {
    errors.push('boss: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)));
  }
  takeErrors('boss');

  result.errors = errors;
  result.ok = errors.length === 0;
  const pre = document.createElement('pre');
  pre.id = 'test-result';
  pre.textContent = 'TESTRESULT ' + JSON.stringify(result);
  document.body.appendChild(pre);
  document.body.setAttribute('data-test', JSON.stringify(result));
}

if (params.has('test')) {
  runSelfTest();
} else {
  requestAnimationFrame(frame);
}
