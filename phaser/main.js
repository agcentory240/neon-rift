// Phaser 4: сцена-обёртка над общей игровой логикой (src/game.js).
// Логика, физика, звук, HUD и ввод — общие с Canvas-версией. Здесь только рендер.

import { Game } from '../src/game.js';
import { Input } from '../src/input.js';
import { AudioEngine } from '../src/audio.js';
import { HUD } from '../src/hud.js';
import { VIEW_H } from '../src/level.js';
import {
  drawSky,
  drawBackground,
  drawLevel,
  drawHazards,
  drawCheckpoint,
  drawOrb,
  drawEnemy,
  drawBullets,
  drawPlayer,
  drawParticles,
  drawArenaBarrier,
  drawLoot,
  drawGrenades,
  drawGunnerSight,
  drawBomberWarn,
  C,
} from './draw.js';

const params = new URLSearchParams(location.search);
const isTouch =
  params.has('touch') ||
  window.matchMedia('(pointer: coarse)').matches ||
  /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const STEP = 1 / 60;
let app = null;

window.__errors = window.__errors || [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));


// ---------------------------------------------------------------- кат-сцена

const CUTSCENE_LINES = [
  { who: 'emp', text: 'Связь установлена. Ты меня слышишь, заяц?' },
  { who: 'hero', text: 'Слышу, ваше величество. Что случилось?' },
  { who: 'emp', text: 'Планета пала. Твари захватили промзону и уже у стен столицы.' },
  { who: 'emp', text: 'Их главарь — Страж. Он держит последний сектор. Сними его — и у нас будет шанс.' },
  { who: 'hero', text: 'Значит, мне нужно пробиться через весь сектор.' },
  { who: 'emp', text: 'Да. И помни: свиньи-смертники взрываются. Не подпускай их близко.' },
  { who: 'emp', text: 'Вперёд, заяц. Планета верит в тебя.' },
  { who: 'hero', text: 'Принято. Начинаю.' },
];

let cutsceneActive = false;

function playCutscene(onDone) {
  const root = document.getElementById('cutscene');
  const feed = document.getElementById('cut-feed');
  if (!root || !feed) { onDone(); return; }
  const audio = window.__game ? window.__game.audio : null;

  cutsceneActive = true;
  root.classList.remove('hidden');
  document.getElementById('overlay-title').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('touch').classList.add('hidden');
  feed.innerHTML = '';

  let index = -1;
  let finished = false;
  let typingTimer = null;
  let nextTimer = null;
  let activeText = null;
  let fullText = '';
  let charIdx = 0;

  const clearTimers = () => {
    if (typingTimer) clearInterval(typingTimer);
    typingTimer = null;
    if (nextTimer) clearTimeout(nextTimer);
    nextTimer = null;
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimers();
    root.classList.add('hidden');
    document.removeEventListener('keydown', onKey);
    root.onclick = null;
    document.getElementById('cut-skip').onclick = null;
    cutsceneActive = false;
    onDone();
  };

  const completeTyping = () => {
    if (!typingTimer) return false;
    clearInterval(typingTimer);
    typingTimer = null;
    if (activeText) activeText.textContent = fullText;
    return true;
  };

  const afterLine = () => {
    if (nextTimer) clearTimeout(nextTimer);
    nextTimer = setTimeout(next, 800);
  };

  const speak = (line) => {
    for (const el of feed.children) el.style.opacity = '0.45';

    const el = document.createElement('div');
    el.className = 'cut-msg cut-msg-' + line.who;
    const who = document.createElement('span');
    who.className = 'cut-who';
    who.textContent = line.who === 'emp' ? 'ИМПЕРАТОР' : 'ЗАЯЦ';
    const text = document.createElement('span');
    text.className = 'cut-text';
    el.appendChild(who);
    el.appendChild(text);
    feed.appendChild(el);
    while (feed.children.length > 6) feed.removeChild(feed.firstChild);

    activeText = text;
    fullText = line.text;
    charIdx = 0;
    typingTimer = setInterval(() => {
      charIdx++;
      text.textContent = fullText.slice(0, charIdx);
      if (audio && charIdx % 2 === 0) audio.sfx('type');
      if (charIdx >= fullText.length) {
        clearInterval(typingTimer);
        typingTimer = null;
        afterLine();
      }
    }, 26);
  };

  const next = () => {
    if (finished) return;
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
    if (completeTyping()) { afterLine(); return; }
    index++;
    if (index >= CUTSCENE_LINES.length) { finish(); return; }
    speak(CUTSCENE_LINES[index]);
  };

  const onKey = (e) => {
    if (e.code === 'Escape') finish();
    else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); next(); }
  };

  document.addEventListener('keydown', onKey);
  root.onclick = () => next();
  document.getElementById('cut-skip').onclick = (e) => {
    e.stopPropagation();
    finish();
  };
  next();
}

const asset = (name) => (window.__ASSETS__ && window.__ASSETS__[name]) || `assets/${name}.png`;

class PlayScene extends Phaser.Scene {
  constructor() {
    super('play');
  }

  preload() {
    this.load.spritesheet('hero-pistol', asset('hero-pistol'), { frameWidth: 48, frameHeight: 64 });
    this.load.spritesheet('hero-smg', asset('hero-smg'), { frameWidth: 48, frameHeight: 64 });
    this.load.spritesheet('rider', asset('rider'), { frameWidth: 60, frameHeight: 46 });
    this.load.spritesheet('bird', asset('bird'), { frameWidth: 36, frameHeight: 30 });
    this.load.spritesheet('gunner', asset('gunner'), { frameWidth: 32, frameHeight: 46 });
    this.load.spritesheet('pigdrone', asset('pigdrone'), { frameWidth: 46, frameHeight: 34 });
    this.load.spritesheet('heavy', asset('heavy'), { frameWidth: 44, frameHeight: 52 });
    this.load.image('city-a', asset('city-a'));
    this.load.image('city-b', asset('city-b'));
    this.load.spritesheet('fire', asset('fire'), { frameWidth: 16, frameHeight: 24 });
    this.load.spritesheet('smoke', asset('smoke'), { frameWidth: 24, frameHeight: 24 });
    this.load.image('tile', asset('tile'));
    this.load.spritesheet('boss', asset('boss'), { frameWidth: 224, frameHeight: 148 });
    this.load.image('heart', asset('heart'));
    this.load.image('crate', asset('crate'));
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    this.unit = H / VIEW_H;

    this.makeSunTexture();

    // фон рисуем в «мировых» единицах (540 по высоте), а не в пикселях —
    // иначе горизонт и параллакс разъезжаются с уровнем
    this.skyG = this.add.graphics().setDepth(-10).setScale(this.unit);
    drawSky(this.skyG, { w: W / this.unit, h: VIEW_H });

    this.sun = this.add.image(W * 0.63, H * 0.4, 'sun').setOrigin(0.5).setDepth(-9).setScale(H / 720);

    this.bgG = this.add.graphics().setDepth(-8).setScale(this.unit);
    this.city = this.add.tileSprite(0, 0, 8, 8, 'city-a').setOrigin(0, 1).setDepth(-7.5);
    this.cityKey = 'city-a';
    this.cityClock = 0;
    this.fires = [];
    this.smokes = [];
    const strip = 1024;
    const towerSpots = [[162, 250], [712, 268]];
    for (let i = 0; i < 8; i++) {
      this.fires.push(this.add.sprite(0, 0, 'fire', 0).setOrigin(0.5, 1).setDepth(-6.6).setVisible(false));
      this.smokes.push(this.add.sprite(0, 0, 'smoke', 0).setOrigin(0.5, 1).setDepth(-6.5).setVisible(false));
    }
    this.towerSpots = towerSpots;

    this.worldLayer = this.add.container(0, 0).setDepth(0);
    this.terrainLayer = this.add.container(0, 0);
    this.levelG = this.add.graphics();
    this.entityG = this.add.graphics();
    this.playerG = this.add.graphics();
    this.heroGlow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.hero = null;
    this.enemyLayer = this.add.container(0, 0);
    this.overG = this.add.graphics();
    this.fxG = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.worldLayer.add([this.terrainLayer, this.levelG, this.entityG, this.enemyLayer, this.heroGlow, this.playerG, this.overG, this.fxG]);
    this.enemySprites = new Map();
    this.heroGlow.setVisible(false);
    this.bossSpr = null;
    this.itemSprites = new Map();
    this._itemsRef = null;
    this._lootRef = null;

    this.makeHeroAnims();
    this.useVector = params.get('vector') === '1' || !this.textures.exists('hero-pistol');
    if (!this.useVector) {
      this.hero = this.add.sprite(0, 0, 'hero-pistol', 0).setOrigin(0.5, 1);
      this.textures.get('hero-pistol').setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.textures.get('hero-smg').setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.worldLayer.addAt(this.hero, this.worldLayer.getIndex(this.heroGlow) + 1);
    } else {
      this.useVector = true;
    }

    const audio = new AudioEngine();
    const input = new Input();
    input.attach();
    const hud = new HUD(isTouch);

    const game = new Game({
      audio,
      hud,
      input,
      view: { w: W / this.unit, h: VIEW_H },
    });

    app = { game, audio, input, hud, scene: this };
    window.__game = game;
    window.__input = input;

    drawLevel(this.levelG, game.world.solids);
    if (this.textures.exists('tile')) {
      for (const s2 of game.world.solids) {
        const ts = this.add.tileSprite(s2.x, s2.y, s2.w, s2.h, 'tile');
        ts.setOrigin(0, 0);
        this.terrainLayer.add(ts);
      }
    }
    this.acc = 0;

    this.wireUI();
    this.scale.on('resize', () => this.onResize());
    this.applyDebugParams();

    // диагностика
    if (params.has('probe')) {
      setTimeout(() => {
        const pre = document.createElement('pre');
        pre.id = 'probe';
        pre.textContent =
          'PROBE ' +
          JSON.stringify({
            w: Math.round(this.scale.width),
            h: Math.round(this.scale.height),
            unit: Math.round(this.unit * 1000) / 1000,
            state: game.state,
            x: Math.round(game.player.x),
            y: Math.round(game.player.y),
            cam: { x: Math.round(game.cam.x), y: Math.round(game.cam.y) },
            renderer: this.game.renderer.type === Phaser.WEBGL ? 'webgl' : 'canvas',
            fps: Math.round(this.game.loop.actualFps),
            errors: window.__errors,
          });
        document.body.appendChild(pre);
      }, 1200);
    }
  }

  makeHeroAnims() {
    for (const sheet of ['hero-pistol', 'hero-smg']) {
      if (!this.textures.exists(sheet)) continue;
      const mk = (name, start, end, rate, repeat) =>
        this.anims.create({
          key: `${sheet}:${name}`,
          frames: this.anims.generateFrameNumbers(sheet, { start, end }),
          frameRate: rate,
          repeat,
        });
      mk('idle', 0, 1, 5, -1);
      mk('run', 2, 7, 14, -1);
      mk('jump', 8, 8, 1, 0);
      mk('fall', 9, 9, 1, 0);
      mk('hurt', 10, 10, 1, 0);
    }
  }

  makeSunTexture() {
    if (this.textures.exists('sun')) return;
    const S = 640;
    const tex = this.textures.createCanvas('sun', S, S);
    if (!tex) return;
    const c = tex.getContext();
    const cx = S / 2;
    const cy = S / 2;

    const halo = c.createRadialGradient(cx, cy, 8, cx, cy, S * 0.5);
    halo.addColorStop(0, 'rgba(226,150,80,0.26)');
    halo.addColorStop(0.35, 'rgba(150,96,52,0.11)');
    halo.addColorStop(1, 'rgba(120,80,40,0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, S, S);

    const R = S * 0.165;
    const disc = c.createLinearGradient(0, cy - R, 0, cy + R);
    disc.addColorStop(0, 'rgba(255,222,164,0.95)');
    disc.addColorStop(0.45, 'rgba(228,142,74,0.92)');
    disc.addColorStop(1, 'rgba(150,80,46,0.62)');
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fillStyle = disc;
    c.fill();

    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) {
      const y = cy + R * 0.1 + i * R * 0.115;
      const h = 2 + i * 0.9;
      c.fillRect(cx - R, y, R * 2, h);
    }
    tex.refresh();
  }

  onResize() {
    const W = this.scale.width;
    const H = this.scale.height;
    if (!W || !H || !app) return;
    this.unit = H / VIEW_H;
    this.skyG.setScale(this.unit);
    this.skyG.clear();
    drawSky(this.skyG, { w: W / this.unit, h: VIEW_H });
    this.sun.setPosition(W * 0.63, H * 0.4).setScale(H / 720);
    app.game.setViewport(W / this.unit, VIEW_H);
  }

  wireUI() {
    const { game, audio, input, hud } = app;

    input.onGesture = () => audio.ensure();
    input.onPause = () => game.togglePause();
    input.onConfirm = () => {
      if (!cutsceneActive) game.onConfirm();
    };
    input.onAnyKey = () => {
      if (game.state === 'title' && !cutsceneActive) game.start();
    };
    input.onMute = () => {
      const muted = audio.toggleMute();
      const b = document.getElementById('btn-mute');
      b.classList.toggle('off', muted);
      b.textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
    };

    const startGame = () => {
      audio.ensure();
      if (game.state === 'title' && !cutsceneActive) {
        playCutscene(() => game.start());
        return;
      }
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
    document.getElementById('btn-again').addEventListener('click', startGame);

    const muteBtn = document.getElementById('btn-mute');
    muteBtn.classList.toggle('off', audio.muted);
    muteBtn.textContent = audio.muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';

    for (const el of document.querySelectorAll('[data-act]')) input.bindButton(el, el.dataset.act);

    this.game.canvas.addEventListener('pointerdown', (e) => {
      if (game.state === 'title') {
        startGame();
        return;
      }
      if (e.pointerType === 'mouse' && game.state === 'playing') input.mouseFire = true;
    });
    window.addEventListener('pointerup', () => {
      input.mouseFire = false;
    });
    window.addEventListener('blur', () => {
      input.mouseFire = false;
    });
    this.game.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) game.pauseIfPlaying();
    });

    const portraitMQ = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
    const checkOrientation = () => {
      if (portraitMQ.matches) game.pauseIfPlaying();
    };
    if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', checkOrientation);
    checkOrientation();

    return startGame;
  }

  applyDebugParams() {
    const { game } = app;
    const startGame = () => {
      app.audio.ensure();
      game.start();
    };

    if (params.get('autostart') === '1' || params.get('boss') === '1') startGame();
    if (params.has('x')) {
      game.player.x = Number(params.get('x')) || 0;
      if (params.has('y')) game.player.y = Number(params.get('y'));
      game.snapCamera();
    }
    if (params.get('boss') === '1') {
      game.player.x = 6900;
      game.player.y = 520;
      game.snapCamera();
      game.startBoss();
    }

    if (params.get('cut') === '1') playCutscene(() => game.start());

    if (params.has('sim')) {
      const seconds = Math.max(0, Math.min(60, Number(params.get('sim')) || 0));
      const act = params.get('act') || 'idle';
      const inp = app.input.state;
      for (let i = 0; i < seconds * 60; i++) {
        if (act === 'run') {
          inp.right = true;
          inp.fire = true;
          inp.jumpPressed = i % 36 === 0;
          inp.jump = i % 36 < 14;
        } else if (act === 'boom') {
          inp.right = i % 150 < 90;
          inp.left = i % 150 >= 90 && i % 150 < 120;
          inp.fire = true;
          inp.jumpPressed = i % 60 === 0;
          inp.jump = i % 60 < 10;
          if (i % 70 === 40) inp.grenadePressed = true;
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
      this.renderFrame();
    }

    if (params.has('screen')) {
      const screen = params.get('screen');
      if (screen === 'dead') {
        game.state = 'dead';
        app.hud.setScore(2810);
        app.hud.setHearts(2);
        app.hud.showDead({ score: 2810, kills: 19, time: '1:47' });
      } else if (screen === 'win') {
        game.state = 'won';
        app.hud.setScore(6420);
        app.hud.showWin({ score: 6420, kills: 23, time: '2:31', best: 6420 });
      } else if (screen === 'pause') {
        game.togglePause();
      }
    }

    if (params.has('test')) this.runSelfTest();
  }

  runSelfTest() {
    const { game, input } = app;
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

    // оружие: автомат, гранаты, взрыв
    try {
      game.start();
      const p = game.player;
      p.weapon = 'smg';
      p.smgAmmo = 10;
      p.x = 600;
      p.y = 576;
      const n0 = game.bullets.length;
      game.tryShoot();
      const smgBullet = game.bullets.length > n0;
      const ammoAfter = p.smgAmmo;
      const smgColor = game.bullets[game.bullets.length - 1].color;

      p.grenades = 2;
      game.grenades.length = 0;
      game.throwGrenade();
      const thrown = game.grenades.length === 1;
      const grenadesLeft = p.grenades;

      const target = game.enemies.find((e) => !e.dead);
      const tx = target.x;
      const ty = target.y;
      game.explode(tx, ty);
      const killed = target.dead;

      // лут-бокс
      const box = game.lootBoxes[0];
      p.weapon = 'pistol';
      p.smgAmmo = 0;
      p.grenades = 0;
      game.lootBoxes.forEach((b) => (b.taken = false));
      p.x = box.x - p.w / 2;
      p.y = box.y - 22;
      game.updateLoot();
      const lootTaken = box.taken;
      const afterBox = { weapon: p.weapon, ammo: p.smgAmmo, grenades: p.grenades };

      result.weapons = { smgBullet, ammoAfter, smgColor, thrown, grenadesLeft, killed, lootTaken, afterBox };
    } catch (e) {
      errors.push('weapons: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)));
    }
    takeErrors('weapons');

    result.errors = errors;
    result.ok = errors.length === 0;
    const pre = document.createElement('pre');
    pre.id = 'test-result';
    pre.textContent = 'TESTRESULT ' + JSON.stringify(result);
    document.body.appendChild(pre);
    document.body.setAttribute('data-test', JSON.stringify(result));
  }

  renderEnemies(game, t) {
    const live = new Set();

    for (const e of game.enemies) {
      if (e.dead) continue;
      live.add(e);
      let spr = this.enemySprites.get(e);
      if (!spr) {
        const key = e.type === 'walker' ? 'rider' : e.type === 'drone' ? 'bird' : e.type === 'pigdrone' ? 'pigdrone' : e.type === 'heavy' ? 'heavy' : 'gunner';
        if (!this.textures.exists(key)) continue;
        spr = this.add.sprite(0, 0, key, 0);
        spr.setOrigin(0.5, 1);
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.enemyLayer.add(spr);
        this.enemySprites.set(e, spr);
      }
      spr.setVisible(true);

      if (e.type === 'walker') {
        spr.setPosition(Math.round(e.x), Math.round(e.y + e.h / 2));
        spr.setFlipX(e.dir < 0);
        const frame = Math.floor(e.anim) % 4;
        spr.setFrame(e.waiting && e.state === 'ride' ? 0 : frame);
        if (e.state === 'armed') {
          const k = Math.min(1, 1 - e.fuse / 1.15);
          const on = Math.sin(t * 26) > 0;
          spr.setAlpha(0.35 + 0.65 * Math.abs(Math.sin(t * 22)));
          spr.setTint(on ? 0xff7a7a : 0xffffff);
          spr.x += (Math.random() - 0.5) * 3.5 * k;
          spr.y += (Math.random() - 0.5) * 2.5 * k;
        } else if (e.flash > 0) {
          spr.setAlpha(1);
          spr.setTintFill(0xffffff);
        } else {
          spr.setAlpha(1);
          spr.clearTint();
        }
      } else if (e.type === 'pigdrone') {
        spr.setOrigin(0.5, 0.5);
        spr.setPosition(Math.round(e.x), Math.round(e.y));
        spr.setFlipX(e.dir < 0);
        spr.setFrame(Math.floor(e.anim) % 4);
        if (e.state === 'armed') {
          const k = Math.min(1, 1 - e.fuse / 1.1);
          spr.setAlpha(0.35 + 0.65 * Math.abs(Math.sin(t * 22)));
          spr.setTint(Math.sin(t * 26) > 0 ? 0xff7a7a : 0xffffff);
          spr.x += (Math.random() - 0.5) * 3.5 * k;
          spr.y += (Math.random() - 0.5) * 2.5 * k;
        } else if (e.flash > 0) {
          spr.setAlpha(1);
          spr.setTintFill(0xffffff);
        } else {
          spr.setAlpha(1);
          spr.clearTint();
        }
      } else if (e.type === 'drone') {
        spr.setOrigin(0.5, 0.5);
        spr.setPosition(Math.round(e.x), Math.round(e.y + e.hover));
        spr.setFlipX(e.dir < 0);
        spr.setFrame(Math.floor(t * 9 + e.phase) % 4);
        if (e.flash > 0) spr.setTintFill(0xffffff);
        else if (e.charge > 0.2) spr.setTint(0xffb0b0);
        else spr.clearTint();
      } else if (e.type === 'heavy') {
        spr.setPosition(Math.round(e.x), Math.round(e.y + e.h / 2));
        spr.setFlipX(e.dir < 0);
        spr.setFrame(e.charge > 0 ? 2 : Math.floor(e.anim) % 4 === 1 ? 1 : 0);
        if (e.flash > 0) spr.setTintFill(0xffffff);
        else if (e.charge > 0) spr.setTint(0xffc27a);
        else spr.clearTint();
      } else {
        spr.setPosition(Math.round(e.x), Math.round(e.y + e.h / 2));
        spr.setFlipX(game.player.cx < e.x);
        const bt = (t * 0.85 + e.t * 1.7) % 3.6;
        spr.setFrame(bt > 3.42 ? 2 : bt > 3.24 ? 1 : 0);
        if (e.flash > 0) spr.setTintFill(0xffffff);
        else spr.clearTint();
      }
    }

    for (const [e, spr] of this.enemySprites) {
      if (!live.has(e)) spr.setVisible(false);
    }
  }

  renderFrame() {
    if (!app) return;
    const { game } = app;
    const W = this.scale.width;
    const H = this.scale.height;
    const cam = game.cam;
    const t = game.t;

    this.bgG.setScale(this.unit);
    this.bgG.clear();
    drawBackground(this.bgG, cam, { w: W / this.unit, h: VIEW_H }, t);

    // город-спрайт с параллаксом + огонь и дым в башнях
    const strip = 1024;
    const par = 0.22;
    const off = ((cam.x * par) % strip + strip) % strip;
    const horizon = (620 - cam.y) * this.unit;
    this.cityClock += (this.sys.game.loop.delta || 16) / 1000;
    if (this.cityClock > 0.7) {
      this.cityClock = 0;
      this.cityKey = this.cityKey === 'city-a' ? 'city-b' : 'city-a';
      this.city.setTexture(this.cityKey);
    }
    this.city.setPosition(0, horizon);
    this.city.setSize(W, 384 * this.unit * 0.7);
    this.city.setTileScale(this.unit * 0.7, this.unit * 0.7);
    this.city.setTilePosition(off * this.unit * 0.7, 0);

    const copies = Math.ceil(W / (strip * this.unit)) + 1;
    let slot = 0;
    for (let k = 0; k < copies; k++) {
      for (const [fx, fy] of this.towerSpots) {
        if (slot >= this.fires.length) break;
        const x = (k * strip + fx - off) * this.unit * 0.7;
        const fire = this.fires[slot];
        const smoke = this.smokes[slot];
        if (x < -80 || x > W + 80) { fire.setVisible(false); smoke.setVisible(false); continue; }
        const y = horizon - (384 - fy) * this.unit * 0.7;
        fire.setVisible(true).setScale(this.unit * 0.85);
        fire.setPosition(x, y + 6 * this.unit);
        fire.setFrame(Math.floor(t * 9 + slot) % 4);
        smoke.setVisible(true).setScale(this.unit * 0.8);
        smoke.setPosition(x + Math.sin(t * 0.7 + slot) * 6 * this.unit, y - 6 * this.unit);
        smoke.setFrame(Math.floor(t * 5 + slot) % 4);
        smoke.setAlpha(0.5);
        slot++;
      }
    }
    for (; slot < this.fires.length; slot++) {
      this.fires[slot].setVisible(false);
      this.smokes[slot].setVisible(false);
    }

    const u = this.unit;
    this.worldLayer.setScale(u);
    this.worldLayer.setPosition(-(cam.x + (cam.shakeX || 0)) * u, -(cam.y + (cam.shakeY || 0)) * u);

    this.entityG.clear();
    drawHazards(this.entityG, game.world.hazards, t);
    for (const cp of game.checkpoints) drawCheckpoint(this.entityG, cp, t);
    for (const o of game.orbs) drawOrb(this.entityG, o, t);
    // после reset/retry массивы предметов новые: старые спрайты убираем,
    // иначе они остаются висеть на сцене
    if (this._itemsRef !== game.pickups || this._lootRef !== game.lootBoxes) {
      for (const spr of this.itemSprites.values()) spr.destroy();
      this.itemSprites.clear();
      this._itemsRef = game.pickups;
      this._lootRef = game.lootBoxes;
    }

    for (const pk of game.pickups) {
      let spr = this.itemSprites.get(pk);
      if (!spr && this.textures.exists('heart')) {
        spr = this.add.sprite(0, 0, 'heart', 0);
        this.enemyLayer.add(spr);
        this.itemSprites.set(pk, spr);
      }
      if (!spr) continue;
      spr.setVisible(!pk.taken);
      spr.setPosition(Math.round(pk.x), Math.round(pk.y + Math.sin(t * 2 + pk.x) * 4));
      spr.setScale(1.15);
    }
    for (const lb of game.lootBoxes) {
      let spr = this.itemSprites.get(lb);
      if (!spr && this.textures.exists('crate')) {
        spr = this.add.sprite(0, 0, 'crate', 0);
        this.enemyLayer.add(spr);
        this.itemSprites.set(lb, spr);
      }
      if (!spr) continue;
      spr.setVisible(!lb.taken);
      spr.setPosition(Math.round(lb.x), Math.round(lb.y + Math.sin(t * 2 + lb.t) * 4));
      spr.setScale(1);
      spr.setTint(lb.kind === 'smg' ? 0xd8b070 : 0xb07a6a);
    }
    this.renderEnemies(game, t);
    if (game.boss && this.textures.exists('boss')) {
      if (!this.bossSpr) {
        this.bossSpr = this.add.sprite(0, 0, 'boss', 0);
        this.enemyLayer.add(this.bossSpr);
      }
      const b = game.boss;
      const alive = !b.dead;
      this.bossSpr.setVisible(alive || b.deathT > 0);
      this.bossSpr.setPosition(Math.round(b.x), Math.round(b.y));
      const flap = Math.floor(t * 7) % 2;
      this.bossSpr.setFrame((b.phase === 3 || b.dead ? 2 : 0) + flap);
      this.bossSpr.setRotation(Math.sin(t * 0.7) * 0.05);
      this.bossSpr.setAlpha(1);
      if (b.flash > 0) this.bossSpr.setTintFill(0xffffff);
      else this.bossSpr.clearTint();
    }
    drawBullets(this.entityG, game.bullets);
    drawGrenades(this.entityG, game.grenades, t);
    drawArenaBarrier(this.entityG, game, t);

    const p = game.player;
    const blink = p.invuln > 0 ? 0.3 + 0.7 * Math.abs(Math.sin(t * 17)) : 1;

    this.playerG.clear();
    this.heroGlow.clear();
    if (this.hero && !this.useVector) {
      this.hero.setVisible(p.alive);
      if (p.alive) {
        const sheet = p.weapon === 'smg' ? 'hero-smg' : 'hero-pistol';
        if (this.hero.texture.key !== sheet) this.hero.setTexture(sheet, 0);
        let anim = 'idle';
        if (p.hitFlash > 0) anim = 'hurt';
        else if (!p.grounded) anim = p.vy < 0 ? 'jump' : 'fall';
        else if (Math.abs(p.vx) > 25) anim = 'run';
        this.hero.anims.play(`${sheet}:${anim}`, true);
        if (anim === 'run') this.hero.anims.timeScale = 0.65 + Math.min(1, Math.abs(p.vx) / 300) * 0.7;
        else this.hero.anims.timeScale = 1;

        this.hero.setPosition(Math.round(p.cx), Math.round(p.bottom));
        this.hero.setFlipX(p.facing < 0);
        this.hero.setAlpha(blink);

        // мягкое свечение под спрайтом
        this.heroGlow.fillStyle(C.cyan, 0.05 * blink);
        this.heroGlow.fillCircle(p.cx, p.cy, 34);
        this.heroGlow.fillStyle(C.cyan, 0.05 * blink);
        this.heroGlow.fillCircle(p.cx, p.cy, 24);
      }
    } else if (p.alive) {
      this.playerG.setAlpha(blink);
      drawPlayer(this.playerG, p, t);
    }

    // вспышка выстрела (спрайтовый режим)
    if (this.hero && !this.useVector && p.alive && p.muzzle > 0) {
      const a = p.muzzle / 0.06;
      const mx = p.cx + p.facing * 21;
      const my = p.bottom - 19;
      this.heroGlow.fillStyle(C.cyan, 0.85 * a);
      this.heroGlow.fillCircle(mx, my, 4 + 6 * a);
      this.heroGlow.fillStyle(0xffffff, 0.7 * a);
      this.heroGlow.fillCircle(mx, my, 2 + 2 * a);
    }

    this.overG.clear();
    for (const e of game.enemies) {
      if (e.dead) continue;
      if (e.type === 'turret') drawGunnerSight(this.overG, e, game.player, t);
      if (e.type === 'walker' || e.type === 'pigdrone') drawBomberWarn(this.overG, e, t);
    }

    this.fxG.clear();
    drawParticles(this.fxG, game.particles);

    // отладочное отключение слоёв: ?only=level|entity|player|fx
    const only = params.get('only');
    if (only) {
      this.levelG.setVisible(only === 'level');
      this.entityG.setVisible(only === 'entity');
      this.playerG.setVisible(only === 'player');
      this.fxG.setVisible(only === 'fx');
    }
  }

  update(time, delta) {
    if (!app) return;
    const dt = Math.min(0.1, delta / 1000);
    this.acc += dt;
    let guard = 0;
    while (this.acc >= STEP && guard < 6) {
      app.game.step(STEP);
      this.acc -= STEP;
      guard++;
    }
    if (guard >= 6) this.acc = 0;
    this.renderFrame();
  }
}

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#05060f',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: '100%',
    height: '100%',
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  render: {
    antialias: true,
    roundPixels: false,
    powerPreference: 'high-performance',
  },
  audio: { noAudio: true },
  input: false,
  banner: false,
  scene: [PlayScene],
};

window.__phaser = new Phaser.Game(config);
