// Игровой менеджер: состояния, физика, столкновения, камера, счёт.
import { WORLD, SPAWN, ARENA, CHECKPOINTS, PICKUPS, ORBS, LOOT_BOXES, ENEMIES, WORLD_DATA } from './level.js';
import { Player, Walker, Turret, Drone, PigDrone, Heavy, Boss, PLAYER_MAX_HP } from './entities.js';
import { Particles } from './particles.js';
import { clamp, lerp, rand } from './util.js';
import { fmtTime } from './hud.js';

const BEST_KEY = 'neonrift.best';

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (_) { return 0; }
}
function writeBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch (_) {}
}

function circleRect(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

export class Game {
  constructor({ audio, hud, input, view }) {
    this.audio = audio;
    this.view = view || { w: 960, h: 540 };
    this.hud = hud;
    this.input = input;
    this.world = WORLD_DATA;
    this.particles = new Particles();
    this.t = 0;
    this.cam = { x: 0, y: 0, shakeX: 0, shakeY: 0 };
    this.best = readBest();
    this.state = 'title';
    this.reset();
    this.snapCamera();
    this.hud.showTitle(this.best);
  }

  // ---------------------------------------------------------------- setup

  reset() {
    this.player = new Player(SPAWN.x, SPAWN.y);
    this.bullets = [];
    this.particles.clear();
    this.enemies = ENEMIES.map((d) =>
      d.type === 'walker' ? new Walker(d.x, d.y, d.patrol)
        : d.type === 'turret' ? new Turret(d.x, d.y)
          : d.type === 'pigdrone' ? new PigDrone(d.x, d.y)
            : d.type === 'heavy' ? new Heavy(d.x, d.y, d.patrol)
            : new Drone(d.x, d.y)
    );
    this.orbs = ORBS.map((o) => ({ x: o.x, y: o.y, taken: false }));
    this.lootBoxes = LOOT_BOXES.map((b) => ({ ...b, taken: false, t: rand(6) }));
    this.grenades = [];
    this.explosions = [];
    this.pickups = PICKUPS.map((p) => ({ ...p, taken: false }));
    this.checkpoints = CHECKPOINTS.map((c) => ({ ...c, active: false }));

    this.boss = null;
    this.bossLocked = false;
    this.victoryTimer = 0;
    this.bossFx = 0;

    this.score = 0;
    this.kills = 0;
    this.playTime = 0;
    this.checkpointIndex = -1;
    this.deathTimer = 0;
    this.damageFlash = 0;
    this.shake = 0;
    this.hitStop = 0;

    this.hud.setBoss(1);
  }

  start() {
    this.reset();
    this.state = 'playing';
    this.hud.showGame();
    this.hud.setHearts(this.player.hp);
    this.hud.setScore(0);
    this.hud.hideBoss();
    this.audio.ensure();
    this.audio.startMusic();
    this.snapCamera();
    this.hud.toast('СЕКТОР 07', false, 2.2);
  }

  retry() {
    this.bullets = [];
    this.grenades = [];
    this.explosions = [];
    this.lootBoxes = LOOT_BOXES.map((b) => ({ ...b, taken: false, t: rand(6) }));
    this.particles.clear();
    this.boss = null;
    this.bossLocked = false;
    this.victoryTimer = 0;
    this.bossFx = 0;
    this.hud.hideBoss();
    this.enemies = ENEMIES.map((d) =>
      d.type === 'walker' ? new Walker(d.x, d.y, d.patrol)
        : d.type === 'turret' ? new Turret(d.x, d.y)
          : d.type === 'pigdrone' ? new PigDrone(d.x, d.y)
            : d.type === 'heavy' ? new Heavy(d.x, d.y, d.patrol)
            : new Drone(d.x, d.y)
    );
    for (let i = 0; i < this.checkpoints.length; i++) {
      this.checkpoints[i].active = i <= this.checkpointIndex;
    }
    const cp = this.checkpointIndex >= 0 ? this.checkpoints[this.checkpointIndex] : null;
    if (cp) this.player.respawn(cp.x - this.player.w / 2, cp.y - this.player.h - 2);
    else this.player.respawn(SPAWN.x, SPAWN.y);

    this.deathTimer = 0;
    this.state = 'playing';
    this.hud.showGame();
    this.hud.setHearts(this.player.hp);
    this.audio.startMusic();
    this.snapCamera();
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.input.releaseAll();
      this.audio.stopMusic();
      this.hud.showPause(this.score);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.hud.hidePause();
      this.audio.startMusic();
    }
  }

  pauseIfPlaying() {
    if (this.state === 'playing') this.togglePause();
  }

  onConfirm() {
    if (this.state === 'title') this.start();
    else if (this.state === 'dead') this.retry();
    else if (this.state === 'won') this.start();
    else if (this.state === 'paused') this.togglePause();
  }

  saveBest() {
    if (this.score > this.best) {
      this.best = this.score;
      writeBest(this.best);
    }
  }

  // ---------------------------------------------------------------- camera

  snapCamera() {
    const r = this.view;
    const p = this.player;
    const maxX = Math.max(0, this.world.w - r.w);
    const maxY = Math.max(0, this.world.h - r.h);
    this.cam.x = clamp(p.cx + 70 - r.w / 2, 0, maxX);
    this.cam.y = clamp(p.cy - r.h * 0.68, -40, maxY);
  }

  updateCamera(dt) {
    const r = this.view;
    const p = this.player;
    let tx;
    let ty;
    if (this.state === 'title') {
      tx = 300 + Math.sin(this.t * 0.16) * 220;
      ty = 130;
    } else if (this.bossLocked && this.boss) {
      // арена: держим в кадре и игрока, и босса
      const midX = (p.cx + this.boss.x) / 2;
      tx = midX - r.w / 2;
      ty = ARENA.bossY - 165;
      const minX = ARENA.x1 - 30;
      const maxX = ARENA.x2 - r.w + 30;
      tx = maxX >= minX ? clamp(tx, minX, maxX) : (ARENA.x1 + ARENA.x2) / 2 - r.w / 2;
    } else {
      tx = p.cx + p.facing * 70 - r.w / 2;
      ty = p.cy - r.h * 0.68;
    }
    const maxX = Math.max(0, this.world.w - r.w);
    const maxY = Math.max(0, this.world.h - r.h);
    tx = clamp(tx, 0, maxX);
    ty = clamp(ty, -40, maxY);
    const k = 1 - Math.exp(-7.5 * dt);
    this.cam.x = lerp(this.cam.x, tx, k);
    this.cam.y = lerp(this.cam.y, ty, k);
    this.cam.shakeX = this.shake ? (Math.random() * 2 - 1) * this.shake : 0;
    this.cam.shakeY = this.shake ? (Math.random() * 2 - 1) * this.shake : 0;
  }

  setViewport(w, h) {
    this.view.w = Math.max(200, w);
    this.view.h = Math.max(200, h);
    while (this.cam.x > Math.max(0, this.world.w - this.view.w)) this.cam.x = Math.max(0, this.world.w - this.view.w);
  }

  addShake(v) {
    this.shake = Math.min(24, this.shake + v);
  }

  sfx(name) {
    this.audio.sfx(name);
  }

  // ---------------------------------------------------------------- loop

  step(dt) {
    this.t += dt;
    this.particles.update(dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 5);
    this.shake *= Math.exp(-6.5 * dt);
    if (this.shake < 0.05) this.shake = 0;

    if (this.state === 'title') {
      this.updateCamera(dt);
      return;
    }
    if (this.state === 'paused' || this.state === 'dead' || this.state === 'won') return;

    this.updateCamera(dt);

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }
    if (this.bossLocked) this.clampToArena();
    if (this.state === 'dying') {
      this.deathTimer -= dt;
      this.updateBullets(dt);
      this.hud.setScore(this.score);
      if (this.deathTimer <= 0) this.openDeathScreen();
      return;
    }

    this.playTime += dt;
    const p = this.player;
    const inp = this.input.state;

    const jumped = p.update(dt, inp, this.world);
    inp.jumpPressed = false;

    if (jumped === 1) {
      this.audio.sfx('jump');
      this.particles.dust(p.cx, p.bottom, 5);
    } else if (jumped === 2) {
      this.audio.sfx('djump');
      this.particles.ring(p.cx, p.cy, '#a06bff', 22, 0.32);
    }

    if (inp.fire && p.shootCd <= 0) this.tryShoot();
    if (inp.grenadePressed) {
      this.throwGrenade();
      inp.grenadePressed = false;
    }
    p.grenadeCd = Math.max(0, p.grenadeCd - dt);

    for (const e of this.enemies) if (!e.dead) e.update(dt, this);
    if (this.boss) this.boss.update(dt, this);

    this.updateBullets(dt);
    this.checkContacts();
    this.updateGrenades(dt);
    this.updateLoot();
    this.updatePickups();
    this.updateCheckpoints();
    this.updateHazards();

    if (p.alive && p.y > this.world.h + 80) this.fallOut();

    if (!this.bossLocked && p.cx > ARENA.trigger) this.startBoss();

    if (this.boss) {
      if (this.boss.dead) {
        this.victoryTimer -= dt;
        // плач и мяуканье падающего босса
        this.deathMood -= dt;
        if (this.deathMood <= 0 && this.boss.deathT > 0.15) {
          this.deathMood = 0.55;
          this.audio.sfx(Math.random() < 0.5 ? 'meow' : 'cry');
        }
        this.bossFx -= dt;
        if (this.bossFx <= 0) {
          this.bossFx = 0.15;
          this.particles.explosion(
            this.boss.x + rand(80, -80),
            this.boss.y + rand(70, -70),
            { scale: 0.85 }
          );
          this.addShake(3.5);
        }
        this.hud.setBoss(0);
        if (this.victoryTimer <= 0 && this.state === 'playing') this.win();
      } else {
        this.hud.setBoss(this.boss.hp / this.boss.maxHp);
      }
    }

    this.hud.setHearts(p.hp);
    this.hud.setScore(this.score);
    this.hud.setGear(p.weapon, p.smgAmmo, p.grenades);
  }

  // ---------------------------------------------------------------- actions

  aimAngle() {
    const p = this.player;
    const ox = p.cx;
    const oy = p.cy - 8;
    let best = null;
    let bestD = Infinity;

    const consider = (tx, ty) => {
      const dx = tx - ox;
      const dy = ty - oy;
      const d = Math.hypot(dx, dy);
      if (d < 26 || d > 680) return;
      const dot = (dx / d) * p.facing;
      if (dot < 0.1) return;
      if (d < bestD) {
        bestD = d;
        best = { x: tx, y: ty };
      }
    };

    for (const e of this.enemies) if (!e.dead) consider(e.x, e.y);
    if (this.boss && !this.boss.dead) consider(this.boss.x, this.boss.y);

    if (best) return Math.atan2(best.y - oy, best.x - ox);
    return p.facing > 0 ? 0 : Math.PI;
  }

  tryShoot() {
    const p = this.player;
    if (p.weapon === 'smg' && p.smgAmmo <= 0) {
      p.weapon = 'pistol';
      this.hud.toast('АВТОМАТ ПУСТ', true, 1.3);
    }
    const smg = p.weapon === 'smg';
    if (smg) p.smgAmmo = Math.max(0, p.smgAmmo - 1);

    p.shootCd = smg ? 0.075 : 0.135;
    p.muzzle = smg ? 0.045 : 0.06;

    const spread = smg ? rand(0.055, -0.055) : 0;
    const ang = this.aimAngle() + spread;
    const bx = p.cx + Math.cos(ang) * 22;
    const by = p.cy - 8 + Math.sin(ang) * 22;
    const speed = smg ? 1250 : 1080;

    this.bullets.push({
      owner: 'player',
      x: bx,
      y: by,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: smg ? 3.6 : 5,
      life: smg ? 0.5 : 0.6,
      dmg: 1,
      color: smg ? 0xffd166 : 0x6ef9ff,
    });
    this.audio.sfx(smg ? 'smg' : 'shoot');
    this.addShake(smg ? 0.5 : 0.7);
    this.particles.burst(bx, by, {
      n: smg ? 2 : 3,
      color: smg ? '#ffd166' : '#9ffbff',
      speed: 150,
      life: 0.12,
      size: 1.7,
      dir: ang,
      spread: 0.9,
      drag: 7,
    });
    if (smg && p.smgAmmo === 0) this.hud.toast('АВТОМАТ ПУСТ', true, 1.3);
  }

  // ---------------------------------------------------------------- гранаты

  throwGrenade() {
    const p = this.player;
    if (p.grenades <= 0 || p.grenadeCd > 0 || !p.alive) return;
    p.grenades--;
    p.grenadeCd = 0.5;
    this.grenades.push({
      x: p.cx + p.facing * 14,
      y: p.cy - 6,
      vx: p.facing * 430 + p.vx * 0.3,
      vy: -430,
      fuse: 1.25,
      r: 7,
      spin: rand(12, -12),
      rot: 0,
    });
    this.audio.sfx('throw');
    this.addShake(1.5);
    this.hud.setGear(p.weapon, p.smgAmmo, p.grenades);
  }

  updateGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.rot += g.spin * dt;
      g.vy += 2100 * dt;

      const nx = g.x + g.vx * dt;
      if (this.hitsSolid(nx, g.y)) {
        g.vx *= -0.5;
        g.x += g.vx * dt;
      } else {
        g.x = nx;
      }
      const ny = g.y + g.vy * dt;
      if (this.hitsSolid(g.x, ny)) {
        if (g.vy > 0) {
          g.vy *= -0.42;
          g.vx *= 0.8;
          if (Math.abs(g.vy) < 70) g.vy = -40;
        } else {
          g.vy *= -0.4;
        }
      } else {
        g.y = ny;
      }

      if (g.x < 16) { g.x = 16; g.vx = Math.abs(g.vx) * 0.6; }
      if (g.x > this.world.w - 16) { g.x = this.world.w - 16; g.vx = -Math.abs(g.vx) * 0.6; }

      if (g.y > this.world.h + 60) {
        this.grenades.splice(i, 1);
        continue;
      }
      if (g.fuse <= 0) {
        this.explode(g.x, g.y);
        this.grenades.splice(i, 1);
      }
    }
  }

  explode(x, y) {
    const R = 96;
    this.particles.explosion(x, y, { scale: 2.1, color: '#ffb347', color2: '#ffffff' });
    this.particles.burst(x, y, { n: 22, color: '#ff8a5c', speed: 420, life: 0.5, size: 3, drag: 2.4 });
    this.particles.ring(x, y, '#ffd166', R, 0.45);
    this.audio.sfx('explode');
    this.addShake(12);
    this.hitStop = 0.055;
    this.damageFlash = Math.max(this.damageFlash, 0.35);

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) < R + e.w * 0.4) {
        if (e.hurt(4)) this.rewardKill(e);
      }
    }
    if (this.boss && !this.boss.dead && Math.hypot(this.boss.x - x, this.boss.y - y) < R + 52) {
      if (this.boss.hurt(5)) this.onBossKilled();
    }

    // вражеские пули в радиусе сгорают
    this.bullets = this.bullets.filter((b) => b.owner === 'player' || Math.hypot(b.x - x, b.y - y) > R);

    // отбрасывает игрока, но не ранит
    const p = this.player;
    const d = Math.hypot(p.cx - x, p.cy - y);
    if (d < R && d > 1) {
      const k = 1 - d / R;
      p.vx += ((p.cx - x) / d) * 260 * k;
      p.vy = Math.min(p.vy, -200 * k - 40);
    }
  }

  bomberExplode(e) {
    const x = e.x;
    const y = e.y + 12;
    e.dead = true;
    this.particles.explosion(x, y, { scale: 1.5, color: '#ff8a5c', color2: '#ffd166' });
    this.particles.burst(x, y, { n: 18, color: '#ff4d6d', speed: 340, life: 0.5, size: 3, drag: 2.4 });
    this.particles.ring(x, y, '#ff4d6d', 120, 0.5);
    this.audio.sfx('explode');
    this.addShake(15);
    this.hitStop = 0.06;
    const p = this.player;
    if (Math.hypot(p.cx - x, p.cy - y) < 128) this.hurtPlayer(1, x);
  }

  rewardKill(e) {
    this.kills++;
    this.score += e.score;
    this.particles.explosion(e.x, e.y, {
      scale: Math.max(0.7, e.w / 34),
      color: '#ff4fd8',
      color2: '#ffd166',
    });
    this.audio.sfx('explode');
    this.addShake(5);
    this.hitStop = 0.045;
    this.hud.setScorePop();
  }

  enemyShoot(x, y, angle, speed, r = 7, dist = 0) {
    this.bullets.push({
      owner: 'enemy',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r,
      life: dist > 0 ? dist / speed : 4,
      dmg: 1,
    });
    this.particles.burst(x, y, {
      n: 2,
      color: '#ff8a5c',
      speed: 90,
      life: 0.12,
      size: 1.6,
      dir: angle,
      spread: 1.2,
      drag: 8,
    });
  }

  spawnDrone(x, y) {
    const d = new Drone(x, y);
    this.enemies.push(d);
    this.particles.ring(x, y, '#7dff9b', 40, 0.5);
    this.audio.sfx('laser');
  }

  // ---------------------------------------------------------------- collisions

  hitsSolid(x, y) {
    for (const s of this.world.solids) {
      if (s.oneWay) continue;
      if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true;
    }
    return false;
  }

  updateBullets(dt) {
    const arr = this.bullets;
    const p = this.player;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let remove = false;

      if (b.life <= 0 || b.x < -80 || b.x > this.world.w + 80 || b.y < -320 || b.y > this.world.h + 200) {
        remove = true;
      }

      if (!remove && this.hitsSolid(b.x, b.y)) {
        this.particles.burst(b.x, b.y, {
          n: 4,
          color: b.owner === 'player' ? '#6ef9ff' : '#ff8a5c',
          speed: 130,
          life: 0.2,
          size: 1.8,
          drag: 5,
        });
        remove = true;
      }

      if (!remove) {
        if (b.owner === 'player') {
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (circleRect(b.x, b.y, b.r, e.rect)) {
              this.hitEnemy(e, b);
              remove = true;
              break;
            }
          }
          if (!remove && this.boss && !this.boss.dead && circleRect(b.x, b.y, b.r, this.boss.rect)) {
            this.hitBoss(b);
            remove = true;
          }
        } else if (p.alive && p.invuln <= 0 && circleRect(b.x, b.y, b.r, p.rect)) {
          this.hurtPlayer(1, b.x);
          remove = true;
        }
      }

      if (b.owner === 'player' && !remove && Math.random() < 0.35) {
        this.particles.trail(b.x, b.y, 'rgba(110,249,255,0.5)', 2);
      }

      if (remove) arr.splice(i, 1);
    }
  }

  hitEnemy(e, b) {
    this.particles.hitSpark(b.x, b.y);
    if (e.hurt(b.dmg || 1)) {
      this.rewardKill(e);
    } else {
      this.audio.sfx('hit');
      this.addShake(1.2);
    }
  }

  hitBoss(b) {
    this.particles.hitSpark(b.x, b.y, '#ff9ae0');
    const killed = this.boss.hurt(1);
    this.audio.sfx('hit');
    this.addShake(1.5);
    if (killed) this.onBossKilled();
  }

  onBossKilled() {
    const boss = this.boss;
    boss.vy = -120;
    this.deathMood = 0;
    this.kills++;
    this.score += boss.score;
    this.hud.setBoss(0);
    this.hud.hideBoss();
    this.audio.sfx('explode');
    this.audio.sfx('boss');
    this.addShake(18);
    this.hitStop = 0.12;
    this.victoryTimer = 2.6;
    this.bossFx = 0;
    this.bullets = this.bullets.filter((b) => b.owner === 'player');
    this.particles.explosion(boss.x, boss.y, { scale: 2.2, color: '#ff4fd8', color2: '#ffffff' });
    this.particles.explosion(boss.x, boss.y, { scale: 1.5, color: '#a06bff', color2: '#ffd166' });
    this.hud.setScorePop();
  }

  checkContacts() {
    const p = this.player;
    if (!p.alive || p.invuln > 0) return;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const r = e.rect;
      if (p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y) {
        this.hurtPlayer(1, e.x);
        return;
      }
    }
    if (this.boss && !this.boss.dead) {
      const r = this.boss.rect;
      if (p.x < r.x + r.w && p.x + p.w > r.x && p.y < r.y + r.h && p.y + p.h > r.y) {
        this.hurtPlayer(1, this.boss.x);
      }
    }
  }

  updateHazards() {
    const p = this.player;
    if (!p.alive || p.invuln > 0) return;
    for (const h of this.world.hazards) {
      if (p.x < h.x + h.w && p.x + p.w > h.x && p.y + p.h > h.y && p.y < h.y + h.h) {
        this.hurtPlayer(1, h.x + h.w / 2);
        p.vy = -520;
        return;
      }
    }
  }

  updatePickups() {
    const p = this.player;
    for (const o of this.orbs) {
      if (o.taken) continue;
      if (Math.abs(p.cx - o.x) < 30 && Math.abs(p.cy - o.y) < 36) {
        o.taken = true;
        this.score += 25;
        this.audio.sfx('pickup');
        this.particles.ring(o.x, o.y, '#ffd166', 22, 0.32);
        this.particles.burst(o.x, o.y, { n: 8, color: '#ffd166', speed: 150, life: 0.35, size: 2, drag: 3 });
        this.hud.setScorePop();
      }
    }
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      if (Math.abs(p.cx - pk.x) < 32 && Math.abs(p.cy - pk.y) < 36) {
        pk.taken = true;
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + 1);
        this.score += 50;
        this.audio.sfx('hp');
        this.particles.ring(pk.x, pk.y, '#5dffb0', 26, 0.4);
        this.particles.burst(pk.x, pk.y, { n: 10, color: '#5dffb0', speed: 170, life: 0.45, size: 2.2, drag: 3 });
        this.hud.setHearts(p.hp);
        this.hud.toast(before < p.hp ? '+1 HP' : 'HP ПОЛНО', false, 1.1);
      }
    }
  }

  updateLoot() {
    const p = this.player;
    if (!p.alive) return;
    for (const b of this.lootBoxes) {
      if (b.taken) continue;
      if (Math.abs(p.cx - b.x) < 32 && Math.abs(p.cy - b.y) < 36) this.collectLoot(b);
    }
  }

  collectLoot(b) {
    const p = this.player;
    b.taken = true;
    this.score += 100;
    if (b.kind === 'smg') {
      p.weapon = 'smg';
      p.smgAmmo = Math.min(240, p.smgAmmo + 160);
      this.hud.toast('АВТОМАТ +160', false, 1.8);
      this.audio.sfx('hp');
      this.particles.ring(b.x, b.y, '#ffd166', 34, 0.5);
      this.particles.burst(b.x, b.y, { n: 16, color: '#ffd166', speed: 220, life: 0.5, size: 2.4, drag: 3 });
    } else {
      p.grenades = Math.min(9, p.grenades + 4);
      this.hud.toast('ГРАНАТЫ ×4', false, 1.8);
      this.audio.sfx('checkpoint');
      this.particles.ring(b.x, b.y, '#ff4fd8', 34, 0.5);
      this.particles.burst(b.x, b.y, { n: 16, color: '#ff4fd8', speed: 220, life: 0.5, size: 2.4, drag: 3 });
    }
    this.hud.setGear(p.weapon, p.smgAmmo, p.grenades);
    this.hud.setScorePop();
  }

  updateCheckpoints() {
    const p = this.player;
    for (let i = 0; i < this.checkpoints.length; i++) {
      if (i <= this.checkpointIndex) continue;
      const c = this.checkpoints[i];
      if (Math.abs(p.cx - c.x) < 46 && p.bottom > c.y - 110 && p.bottom < c.y + 24) {
        this.checkpointIndex = i;
        for (let j = 0; j <= i; j++) this.checkpoints[j].active = true;
        p.hp = Math.min(p.maxHp, p.hp + 1);
        this.score += 50;
        this.audio.sfx('checkpoint');
        this.particles.ring(c.x, c.y - 58, '#6ef9ff', 36, 0.55);
        this.hud.toast('ЧЕКПОИНТ', false, 1.6);
        this.hud.setHearts(p.hp);
      }
    }
  }

  fallOut() {
    const p = this.player;
    if (p.hp <= 1) {
      p.hp = 0;
      this.killPlayer();
      return;
    }
    const hp = p.hp - 1;
    this.damageFlash = 1;
    this.addShake(8);
    this.audio.sfx('hurt');
    this.respawnAtCheckpoint(hp);
    this.hud.setHearts(p.hp);
  }

  respawnAtCheckpoint(hp) {
    const cp = this.checkpointIndex >= 0 ? this.checkpoints[this.checkpointIndex] : null;
    const x = cp ? cp.x - this.player.w / 2 : SPAWN.x;
    const y = cp ? cp.y - this.player.h - 2 : SPAWN.y;
    this.player.respawn(x, y, hp);
    this.player.invuln = 2.0;
    this.particles.ring(this.player.cx, this.player.cy, '#6ef9ff', 44, 0.5);
    this.snapCamera();
  }

  hurtPlayer(dmg, sourceX) {
    const p = this.player;
    if (!p.alive || p.invuln > 0) return;
    p.hp -= dmg;
    p.invuln = 1.45;
    p.hitFlash = 0.14;
    this.damageFlash = 1;
    this.addShake(9);
    this.hitStop = 0.055;
    this.audio.sfx('hurt');
    if (sourceX != null) {
      const dir = p.cx < sourceX ? -1 : 1;
      p.vx = dir * 220;
      p.vy = -250;
    }
    this.particles.burst(p.cx, p.cy, { n: 12, color: '#ff4d6d', speed: 230, life: 0.4, size: 2.6, drag: 2.6 });
    this.hud.setHearts(p.hp);
    if (p.hp <= 0) this.killPlayer();
  }

  killPlayer() {
    const p = this.player;
    if (!p.alive) return;
    p.alive = false;
    p.hp = 0;
    this.state = 'dying';
    this.deathTimer = 1.25;
    this.particles.explosion(p.cx, p.cy, { scale: 1.7, color: '#ff4d6d', color2: '#ffffff' });
    this.audio.sfx('death');
    this.addShake(14);
    this.hitStop = 0.08;
    this.hud.setHearts(0);
  }

  openDeathScreen() {
    this.state = 'dead';
    this.audio.stopMusic();
    this.saveBest();
    this.hud.showDead({ score: this.score, kills: this.kills, time: fmtTime(this.playTime) });
  }

  win() {
    this.state = 'won';
    this.saveBest();
    this.audio.stopMusic();
    this.audio.sfx('win');
    this.hud.showWin({
      score: this.score,
      kills: this.kills,
      time: fmtTime(this.playTime),
      best: this.best,
    });
  }

  startBoss() {
    if (this.boss) return;
    this.boss = new Boss(ARENA.bossX, ARENA.bossY);
    this.bossLocked = true;
    this.audio.sfx('boss');
    this.addShake(10);
    this.hud.showBoss();
    this.hud.toast('АРЕНА ЗАБЛОКИРОВАНА', true, 2.4);
    this.particles.ring(ARENA.bossX, ARENA.bossY, '#ff4fd8', 130, 0.9);
    this.particles.burst(ARENA.bossX, ARENA.bossY, {
      n: 34,
      color: '#ff4fd8',
      speed: 380,
      life: 0.8,
      size: 3,
      drag: 3,
    });
  }

  clampToArena() {
    const p = this.player;
    const minX = ARENA.x1 + 6;
    const maxX = ARENA.x2 - 6 - p.w;
    if (p.x < minX) {
      p.x = minX;
      p.vx = Math.max(0, p.vx);
    }
    if (p.x > maxX) {
      p.x = maxX;
      p.vx = Math.min(0, p.vx);
    }
  }
}
