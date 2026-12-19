// Игровые сущности: игрок, враги, босс. Рендер — в render.js.

import { clamp, approach, rand, dist, lerp } from './util.js';
import { solidAt, ARENA } from './level.js';

const GRAVITY = 2300;
const MAX_FALL = 1150;

export const PLAYER_MAX_HP = 4;

export class Player {
  constructor(x, y) {
    this.w = 22;
    this.h = 44;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.speed = 300;
    this.facing = 1;

    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.airJumps = 1;
    this.jumped = false;

    this.invuln = 0;
    this.shootCd = 0;
    this.muzzle = 0;
    this.runPhase = 0;
    this.animTime = 0;
    this.hitFlash = 0;

    this.hp = PLAYER_MAX_HP;
    this.maxHp = PLAYER_MAX_HP;
    this.alive = true;

    // оружие
    this.weapon = 'pistol';   // 'pistol' | 'smg'
    this.smgAmmo = 0;
    this.grenades = 0;
    this.grenadeCd = 0;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get bottom() { return this.y + this.h; }
  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }

  respawn(x, y, hp = this.maxHp) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.hp = hp;
    this.alive = true;
    this.invuln = 1.6;
    this.grounded = false;
    this.airJumps = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumped = false;
  }

  update(dt, inp, world) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.shootCd = Math.max(0, this.shootCd - dt);
    this.muzzle = Math.max(0, this.muzzle - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.animTime += dt;
    this.runPhase += dt * (3 + Math.abs(this.vx) / 52);

    if (inp.jumpPressed) this.jumpBuffer = 0.12;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.grounded) {
      this.coyote = 0.1;
      this.airJumps = 1;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }

    let jumpedNow = 0;
    if (this.jumpBuffer > 0) {
      if (this.grounded || this.coyote > 0) {
        this.vy = -790;
        this.grounded = false;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.jumped = true;
        jumpedNow = 1;
      } else if (this.airJumps > 0) {
        this.airJumps--;
        this.vy = -690;
        this.jumpBuffer = 0;
        this.jumped = true;
        jumpedNow = 2;
      }
    }
    if (!inp.jump && this.vy < -260 && this.jumped) {
      this.vy *= 0.5;
      this.jumped = false;
    }

    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir) this.facing = dir;
    const targetVx = dir * this.speed;
    const accel = this.grounded ? 2700 : 1750;
    this.vx = approach(this.vx, targetVx, accel * dt);
    if (!dir && !this.grounded) this.vx = approach(this.vx, 0, 260 * dt);

    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);

    this.x += this.vx * dt;
    this.collideX(world);
    const prevBottom = this.bottom;
    this.y += this.vy * dt;
    this.collideY(world, prevBottom);

    if (this.x < 0) { this.x = 0; this.vx = Math.max(0, this.vx); }
    if (this.x + this.w > world.w) { this.x = world.w - this.w; this.vx = Math.min(0, this.vx); }

    return jumpedNow;
  }

  collideX(world) {
    for (const s of world.solids) {
      if (s.oneWay) continue;
      const hit = this.x < s.x + s.w && this.x + this.w > s.x && this.y < s.y + s.h && this.y + this.h > s.y;
      if (!hit) continue;
      if (this.vx > 0) { this.x = s.x - this.w; this.vx = 0; }
      else if (this.vx < 0) { this.x = s.x + s.w; this.vx = 0; }
    }
  }

  collideY(world, prevBottom) {
    this.grounded = false;
    for (const s of world.solids) {
      const hit = this.x < s.x + s.w && this.x + this.w > s.x && this.y < s.y + s.h && this.y + this.h > s.y;
      if (!hit) continue;
      if (s.oneWay) {
        if (this.vy >= 0 && prevBottom <= s.y + 2) {
          this.y = s.y - this.h;
          this.vy = 0;
          this.grounded = true;
        }
        continue;
      }
      if (this.vy > 0) {
        this.y = s.y - this.h;
        this.vy = 0;
        this.grounded = true;
      } else if (this.vy < 0) {
        this.y = s.y + s.h;
        this.vy = 0;
      }
    }
  }
}

// ---------------------------------------------------------------- enemies

export class Enemy {
  constructor(x, y, w, h, hp) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.hp = hp;
    this.maxHp = hp;
    this.dead = false;
    this.flash = 0;
    this.t = rand(Math.PI * 2);
    this.contactDamage = 1;
    this.score = 100;
  }

  get rect() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }

  hurt(dmg) {
    this.hp -= dmg;
    this.flash = 0.09;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      return true;
    }
    return false;
  }

  update() {}
}

export class Walker extends Enemy {
  // мини-человек в тёмном плаще на розовой свинье: подъезжает и взрывается
  constructor(x, groundY, patrol) {
    super(x, groundY - 17, 40, 34, 2);
    this.type = 'walker';
    this.surface = groundY;
    this.patrol = patrol || [x - 200, x + 200];
    this.dir = -1;
    this.speed = 118;
    this.anim = 0;
    this.state = 'ride';   // 'ride' | 'armed'
    this.fuse = 0;
    this.waiting = false;
    this.score = 150;
  }

  update(dt, game) {
    const p = game.player;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (!p.alive || this.dead) return;

    if (this.state === 'armed') {
      this.fuse -= dt;
      this.anim += dt * 30;
      if (this.fuse <= 0) game.bomberExplode(this);
      return;
    }

    const dx = p.cx - this.x;
    const dy = p.cy - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 96) {
      this.state = 'armed';
      this.fuse = 1.15;
      this.dir = dx > 0 ? 1 : -1;
      this.waiting = true;
      return;
    }

    const dir = dx > 0 ? 1 : -1;
    const ahead = this.x + dir * (this.w / 2 + 14);
    const noGround = !solidAt(ahead, this.y + this.h / 2 + 14);
    const wall = solidAt(ahead, this.y - 2);
    if (noGround || wall) {
      this.waiting = true;
      this.dir = dir;
    } else {
      this.waiting = false;
      this.dir = dir;
      this.x += dir * this.speed * dt;
    }
    this.anim += dt * (this.waiting ? 3 : 10);
  }
}

export class Turret extends Enemy {
  constructor(x, groundY) {
    super(x, groundY - 22, 30, 44, 3);
    this.type = 'turret';
    this.surface = groundY;
    this.angle = Math.PI;
    this.charge = 0;
    this.cool = 1.5;
    this.burst = 0;
    this.burstCd = 0;
    this.recoil = 0;
    this.score = 150;
  }

  update(dt, game) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.recoil = Math.max(0, this.recoil - dt * 4);
    const p = game.player;
    if (!p.alive) { this.charge = Math.max(0, this.charge - dt * 3); return; }

    const dx = p.cx - this.x;
    const dy = p.cy - this.y;
    const d = Math.hypot(dx, dy);
    this.angle = Math.atan2(dy, dx);

    if (this.burst > 0) {
      this.burstCd -= dt;
      if (this.burstCd <= 0) {
        this.burst--;
        this.burstCd = 0.13;
        this.recoil = 1;
        game.enemyShoot(
          this.x + Math.cos(this.angle) * 24,
          this.y + Math.sin(this.angle) * 24,
          this.angle + rand(0.05, -0.05),
          380
        );
        game.addShake(1.2);
      }
      return;
    }

    if (d < 500) {
      if (this.cool > 0) {
        this.cool -= dt;
      } else {
        this.charge += dt;
        if (this.charge >= 0.5) {
          this.charge = 0;
          this.burst = 3;
          this.burstCd = 0;
          this.cool = 2.2;
        }
      }
    } else {
      this.charge = Math.max(0, this.charge - dt * 3);
    }
  }
}

export class Drone extends Enemy {
  constructor(x, y) {
    super(x, y, 38, 32, 2);
    this.type = 'drone';
    this.baseX = x;
    this.baseY = y;
    this.phase = rand(Math.PI * 2);
    this.cool = rand(2.4, 1.0);
    this.charge = 0;
    this.hover = 0;
    this.spin = rand(Math.PI * 2);
    this.score = 120;
  }

  update(dt, game) {
    this.t += dt;
    this.spin += dt * 3.4;
    this.flash = Math.max(0, this.flash - dt);
    const p = game.player;
    const dx = p.cx - this.x;
    const dy = p.cy - this.y;
    const d = Math.hypot(dx, dy);

    let tx = this.baseX;
    let ty = this.baseY;
    if (p.alive && d < 620) {
      tx = this.baseX + clamp(dx * 0.6, -160, 160);
      ty = this.baseY + clamp(dy * 0.55, -140, 140);
    }
    this.x = approach(this.x, tx, 95 * dt);
    this.y = approach(this.y, ty, 75 * dt);
    this.hover = Math.sin(this.t * 2.4 + this.phase) * 7;

    if (p.alive && d < 540) {
      this.cool -= dt;
      if (this.cool <= 0) {
        this.cool = 2.5;
        this.charge = 1;
        game.enemyShoot(this.x, this.y + this.hover, Math.atan2(dy, dx), 300);
      }
    }
    this.charge = Math.max(0, this.charge - dt * 2.2);
  }
}

export class Heavy extends Enemy {
  // супер-тяжёлый штурмовик с дробовиком: медленный, толстый, бьёт веером
  constructor(x, groundY, patrol) {
    super(x, groundY - 26, 38, 52, 9);
    this.type = 'heavy';
    this.surface = groundY;
    this.patrol = patrol || [x - 140, x + 140];
    this.dir = -1;
    this.speed = 46;
    this.anim = 0;
    this.cool = 1.8;
    this.charge = 0;
    this.score = 350;
    this.contactDamage = 1;
  }

  update(dt, game) {
    const p = game.player;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (!p.alive || this.dead) return;

    const dx = p.cx - this.x;
    const dy = p.cy - this.y;
    const d = Math.hypot(dx, dy);
    this.dir = dx > 0 ? 1 : -1;

    if (this.charge > 0) {
      this.charge -= dt;
      if (this.charge <= 0) {
        const ang = Math.atan2(dy, dx);
        // один тяжёлый снаряд, летит не дальше трети экрана
        game.enemyShoot(this.x + this.dir * 18, this.y - 4, ang + rand(0.03, -0.03), 400, 11, 300);
        game.addShake(6);
        game.sfx('explode');
        this.cool = 2.2;
      }
      return;
    }

    this.cool -= dt;
    if (d < 320 && d > 64 && this.cool <= 0) {
      this.charge = 0.45;
      return;
    }
    if (d > 150) {
      const ahead = this.x + this.dir * (this.w / 2 + 12);
      const noGround = !solidAt(ahead, this.y + this.h / 2 + 14);
      const wall = solidAt(ahead, this.y);
      if (!noGround && !wall && this.x > this.patrol[0] && this.x < this.patrol[1]) {
        this.x += this.dir * this.speed * dt;
        this.anim += dt * 5;
        return;
      }
    }
    this.anim += dt * 1.5;
  }
}

export class PigDrone extends Enemy {
  // летающий свинодрон: подлетает и взрывается
  constructor(x, y) {
    super(x, y, 40, 28, 2);
    this.type = 'pigdrone';
    this.state = 'fly';
    this.fuse = 0;
    this.dir = -1;
    this.speed = 125;
    this.anim = 0;
    this.score = 120;
  }

  update(dt, game) {
    const p = game.player;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (!p.alive || this.dead) return;

    if (this.state === 'armed') {
      this.fuse -= dt;
      this.anim += dt * 30;
      if (this.fuse <= 0) game.bomberExplode(this);
      return;
    }
    this.anim += dt * 9;

    const dx = p.cx - this.x;
    const dy = p.cy - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 86) {
      this.state = 'armed';
      this.fuse = 1.1;
      this.dir = dx > 0 ? 1 : -1;
      return;
    }
    if (d > 1) {
      this.x += (dx / d) * this.speed * dt;
      this.y += (dy / d) * this.speed * 0.8 * dt;
      this.dir = dx > 0 ? 1 : -1;
    }
  }
}

// ---------------------------------------------------------------- boss

export class Boss {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 104;
    this.h = 104;
    this.hp = 34;
    this.maxHp = 34;
    this.dead = false;
    this.flash = 0;
    this.t = 0;
    this.phase = 1;
    this.attackCd = 2.2;
    this.pattern = 0;
    this.deathT = 0;
    this.intro = 1.8;
    this.ringSpin = 0;
    this.contactDamage = 1;
    this.score = 2000;
  }

  get cx() { return this.x; }
  get cy() { return this.y; }
  get rect() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }

  hurt(dmg) {
    if (this.dead) return false;
    this.hp -= dmg;
    this.flash = 0.05;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.deathT = 1.9;
      return true;
    }
    return false;
  }

  update(dt, game) {
    this.t += dt;
    this.ringSpin += dt * 0.9;
    this.flash = Math.max(0, this.flash - dt);

    if (this.dead) {
      // побеждённый босс падает на землю
      this.deathT = Math.max(0, this.deathT - dt);
      this.vy = (this.vy || 0) + 1900 * dt;
      this.y += this.vy * dt;
      const floorY = 620 - 52;
      if (this.y >= floorY) {
        this.y = floorY;
        this.vy = 0;
      }
      return;
    }

    this.intro = Math.max(0, this.intro - dt);
    const frac = this.hp / this.maxHp;
    this.phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;

    const p = game.player;
    const amp = this.phase === 3 ? 210 : this.phase === 2 ? 180 : 150;
    const tx = ARENA.bossX + Math.sin(this.t * 0.55) * amp;
    const ty = ARENA.bossY + Math.sin(this.t * 1.25) * 44 - (this.phase === 3 ? 52 : 0);
    this.x = lerp(this.x, tx, 1 - Math.exp(-1.9 * dt));
    this.y = lerp(this.y, ty, 1 - Math.exp(-2.6 * dt));

    if (this.intro > 0) return;

    this.attackCd -= dt;
    if (this.attackCd <= 0 && p.alive) {
      this.attack(game, p);
    }
  }

  attack(game, p) {
    const aim = Math.atan2(p.cy - this.y, p.cx - this.x);
    this.pattern++;
    const speed = this.phase === 3 ? 360 : 320;

    if (this.phase === 1) {
      this.attackCd = 2.15;
      for (let i = -1; i <= 1; i++) {
        game.enemyShoot(this.x, this.y, aim + i * 0.17, speed, 8);
      }
      game.sfx('laser');
      game.addShake(2);
      return;
    }

    if (this.phase === 2) {
      this.attackCd = 1.75;
      if (this.pattern % 2 === 0) {
        for (let i = -2; i <= 2; i++) {
          game.enemyShoot(this.x, this.y, aim + i * 0.15, speed, 8);
        }
      } else {
        const n = 10;
        for (let i = 0; i < n; i++) {
          game.enemyShoot(this.x, this.y, (i / n) * Math.PI * 2 + this.t, speed * 0.78, 7);
        }
        game.addShake(4);
      }
      game.sfx('laser');
      return;
    }

    // phase 3
    this.attackCd = 1.35;
    const mode = this.pattern % 3;
    if (mode === 0) {
      for (let i = -2; i <= 2; i++) game.enemyShoot(this.x, this.y, aim + i * 0.13, speed, 8);
    } else if (mode === 1) {
      const n = 14;
      for (let i = 0; i < n; i++) {
        game.enemyShoot(this.x, this.y, (i / n) * Math.PI * 2 + this.t * 1.4, speed * 0.72, 7);
      }
    } else {
      game.spawnDrone(this.x + rand(120, -120), this.y + rand(60, -40));
      for (let i = -2; i <= 2; i++) game.enemyShoot(this.x, this.y, aim + i * 0.18, speed, 8);
    }
    game.sfx('laser');
    game.addShake(3);
  }
}
