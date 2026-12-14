// Вся графика: неоновый вектор, параллакс, свечение, частицы.
import { VIEW_H } from './level.js';
import { clamp, hash, TAU } from './util.js';

const C = {
  cyan: '#6ef9ff',
  cyanDeep: '#2ea8b8',
  magenta: '#ff4fd8',
  violet: '#a06bff',
  amber: '#ffd166',
  green: '#5dffb0',
  danger: '#ff4d6d',
  white: '#f2feff',
  ink: '#dff7ff',
};

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.scale = 1;
    this.viewW = 960;
    this.viewH = VIEW_H;
    this.t = 0;
    this._bgCache = null;
    this.resize();
  }

  resize() {
    const cssW = this.canvas.clientWidth || window.innerWidth;
    const cssH = this.canvas.clientHeight || window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(cssW * this.dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * this.dpr));
    this.scale = cssH / VIEW_H;
    this.viewW = cssW / this.scale;
    this.viewH = VIEW_H;
    this._bgCache = null;
  }

  render(game, cam) {
    const ctx = this.ctx;
    const d = this.dpr * this.scale;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    this.drawBackground(cam, game.t);
    this.drawAbyss(cam);

    const sx = cam.shakeX || 0;
    const sy = cam.shakeY || 0;
    ctx.setTransform(d, 0, 0, d, -(cam.x + sx) * d, -(cam.y + sy) * d);

    this.drawWorld(game);
    this.drawParticles(game);

    ctx.setTransform(d, 0, 0, d, 0, 0);
    this.drawScreenFx(game);
  }

  // ------------------------------------------------------------- background

  drawBackground(cam, t) {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#04050c');
    g.addColorStop(0.45, '#080a1c');
    g.addColorStop(0.78, '#150a28');
    g.addColorStop(1, '#1b0a2b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // sun / moon
    const sunX = W * 0.63;
    const sunY = H * 0.4;
    const sunR = Math.min(W, H) * 0.165;
    const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.1);
    halo.addColorStop(0, 'rgba(255,79,216,0.26)');
    halo.addColorStop(0.35, 'rgba(160,60,200,0.13)');
    halo.addColorStop(1, 'rgba(120,40,180,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - sunR * 3.2, sunY - sunR * 3.2, sunR * 6.4, sunR * 6.4);

    const sun = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sun.addColorStop(0, 'rgba(255,209,102,0.95)');
    sun.addColorStop(0.45, 'rgba(255,110,190,0.9)');
    sun.addColorStop(1, 'rgba(180,50,160,0.55)');
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.clip();
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) {
      const y = sunY + sunR * 0.1 + i * sunR * 0.115;
      const h = 2 + i * 0.9;
      ctx.fillRect(sunX - sunR, y, sunR * 2, h);
    }
    ctx.restore();

    // stars
    ctx.save();
    const starOff = (cam.x * 0.04) % 1400;
    for (let i = 0; i < 90; i++) {
      const sx = ((hash(i * 3.7) * 1400 - starOff) % 1400 + 1400) % 1400;
      if (sx > W) continue;
      const sy = hash(i * 7.1) * H * 0.55;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.6) + i));
      ctx.globalAlpha = tw * 0.75;
      ctx.fillStyle = i % 5 === 0 ? C.cyan : '#cfe9ff';
      const s = hash(i * 1.3) * 1.6 + 0.5;
      ctx.fillRect(sx, sy, s, s);
    }
    ctx.restore();

    // city layers
    this.drawCity(cam, 1, t);
    this.drawCity(cam, 2, t);

    // grid
    ctx.save();
    ctx.strokeStyle = 'rgba(110,249,255,0.075)';
    ctx.lineWidth = 1;
    const gx = 96;
    const gy = 76;
    const ox = -((cam.x * 0.5) % gx);
    const oy = -((cam.y * 0.5) % gy);
    ctx.beginPath();
    for (let x = ox; x < W; x += gx) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = oy; y < H; y += gy) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.restore();

    // bottom haze
    const haze = ctx.createLinearGradient(0, H * 0.55, 0, H);
    haze.addColorStop(0, 'rgba(90,20,90,0)');
    haze.addColorStop(1, 'rgba(120,20,110,0.22)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
  }

  // туман бездны: скрывает силуэты города в провалах между платформами
  drawAbyss(cam) {
    const ctx = this.ctx;
    const y0 = 618 - cam.y;
    if (y0 > this.viewH) return;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 150);
    g.addColorStop(0, 'rgba(5,6,15,0.15)');
    g.addColorStop(0.5, 'rgba(5,6,15,0.75)');
    g.addColorStop(1, 'rgba(5,6,15,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, this.viewW, this.viewH - y0);
  }

  drawCity(cam, layer, t) {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const near = layer === 2;
    const par = near ? 0.22 : 0.1;
    const unit = near ? 78 : 96;
    // силуэты «привязаны» к миру: их основания всегда чуть ниже пола
    const baseY = (near ? 706 : 698) - cam.y;
    const offset = (cam.x * par) % (unit * 40);
    ctx.save();
    // город живёт только над линией пола — в провалах видно пустоту, а не дома
    const horizon = 620 - cam.y + 6;
    ctx.beginPath();
    ctx.rect(0, 0, W, Math.max(0, horizon));
    ctx.clip();
    for (let i = -1; i < Math.ceil(W / unit) + 2; i++) {
      const seed = i + Math.floor((cam.x * par) / (unit * 40)) * 40;
      const bw = unit * (0.45 + hash(seed * 2.1) * 0.5);
      const bh = (near ? 90 : 60) + hash(seed * 5.3) * (near ? 190 : 120);
      const x = i * unit - offset;
      const y = baseY - bh;
      ctx.fillStyle = near ? 'rgba(6,6,18,0.92)' : 'rgba(10,8,26,0.75)';
      ctx.fillRect(x, y, bw, bh);
      // neon roof edge
      ctx.strokeStyle = near ? 'rgba(255,79,216,0.35)' : 'rgba(110,249,255,0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + bw, y);
      ctx.stroke();
      // windows
      if (near) {
        ctx.fillStyle = 'rgba(110,249,255,0.20)';
        for (let wy = y + 12; wy < baseY - 8; wy += 18) {
          for (let wx = x + 8; wx < x + bw - 8; wx += 16) {
            if (hash(wx * 0.37 + wy * 1.7) > 0.62) {
              const flick = 0.5 + 0.5 * Math.sin(t * 0.8 + wx * 0.05 + wy);
              ctx.globalAlpha = 0.5 + flick * 0.5;
              ctx.fillRect(wx, wy, 3, 5);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      // antenna
      if (hash(seed * 9.1) > 0.72) {
        const ax = x + bw * 0.5;
        ctx.strokeStyle = 'rgba(255,79,216,0.4)';
        ctx.beginPath();
        ctx.moveTo(ax, y);
        ctx.lineTo(ax, y - 22);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,79,216,0.9)';
        ctx.beginPath();
        ctx.arc(ax, y - 24, 1.8, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------- world

  drawWorld(game) {
    const ctx = this.ctx;
    const lvl = game.world;

    for (const s of lvl.solids) this.drawSolid(s);
    for (const h of lvl.hazards) this.drawHazard(h, game.t);
    for (const cp of game.checkpoints) this.drawCheckpoint(cp, game.t);
    for (const o of game.orbs) this.drawOrb(o, game.t);
    for (const p of game.pickups) this.drawPickup(p, game.t);
    for (const b of game.lootBoxes) this.drawLootBox(b, game.t);

    if (game.boss) this.drawBoss(game.boss, game.player, game.t);

    for (const e of game.enemies) {
      if (e.dead) continue;
      if (e.type === 'walker') this.drawWalker(e);
      else if (e.type === 'turret') this.drawTurret(e);
      else if (e.type === 'drone') this.drawDrone(e);
    }

    this.drawBullets(game);
    for (const gr of game.grenades) this.drawGrenade(gr, game.t);
    if (game.player.alive) this.drawPlayer(game.player, game.t);
    this.drawArenaBarrier(game);
  }

  drawSolid(s) {
    const ctx = this.ctx;
    const floor = s.kind === 'floor';
    const hue = floor ? '#3fd8ea' : C.magenta;
    ctx.save();
    ctx.fillStyle = floor ? 'rgba(6,12,26,0.97)' : 'rgba(12,8,28,0.9)';
    rr(ctx, s.x, s.y, s.w, s.h, 3);
    ctx.fill();

    ctx.save();
    rr(ctx, s.x, s.y, s.w, s.h, 3);
    ctx.clip();
    ctx.strokeStyle = floor ? 'rgba(63,216,234,0.075)' : 'rgba(255,79,216,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (floor) {
      for (let x = s.x + 28; x < s.x + s.w; x += 28) {
        ctx.moveTo(x, s.y + 6);
        ctx.lineTo(x, s.y + Math.min(s.h, 190));
      }
      ctx.moveTo(s.x, s.y + 34);
      ctx.lineTo(s.x + s.w, s.y + 34);
    } else {
      for (let x = s.x + 18; x < s.x + s.w; x += 18) {
        ctx.moveTo(x, s.y + 3);
        ctx.lineTo(x, s.y + s.h - 1);
      }
    }
    ctx.stroke();
    ctx.restore();

    // верхняя неоновая кромка
    ctx.strokeStyle = hue;
    ctx.lineWidth = 2.4;
    glow(ctx, hue, 16);
    ctx.beginPath();
    ctx.moveTo(s.x + 2, s.y + 1.2);
    ctx.lineTo(s.x + s.w - 2, s.y + 1.2);
    ctx.stroke();
    noGlow(ctx);

    // свет под кромкой
    const lg = ctx.createLinearGradient(0, s.y, 0, s.y + 46);
    lg.addColorStop(0, floor ? 'rgba(63,216,234,0.16)' : 'rgba(255,79,216,0.13)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(s.x + 2, s.y + 2, s.w - 4, 46);
    ctx.restore();
  }

  drawHazard(h, t) {
    const ctx = this.ctx;
    const n = Math.max(1, Math.floor(h.w / 18));
    const step = h.w / n;
    ctx.save();
    glow(ctx, C.danger, 14);
    ctx.fillStyle = 'rgba(255,77,109,0.22)';
    ctx.strokeStyle = C.danger;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = h.x + i * step;
      ctx.moveTo(x, h.y + h.h);
      ctx.lineTo(x + step / 2, h.y + 2 + Math.sin(t * 3 + i) * 1.5);
      ctx.lineTo(x + step, h.y + h.h);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    noGlow(ctx);
    ctx.restore();
  }

  drawCheckpoint(cp, t) {
    const ctx = this.ctx;
    const y = cp.y;
    ctx.save();
    const active = cp.active;
    const col = active ? C.cyan : 'rgba(255,79,216,0.55)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    glow(ctx, col, active ? 18 : 8);
    ctx.beginPath();
    ctx.moveTo(cp.x, y);
    ctx.lineTo(cp.x, y - 52);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cp.x, y - 58, 8, 0, TAU);
    ctx.stroke();
    noGlow(ctx);

    if (active) {
      const pulse = 0.35 + 0.25 * Math.sin(t * 3);
      const g = ctx.createLinearGradient(0, y - 90, 0, y);
      g.addColorStop(0, 'rgba(110,249,255,0)');
      g.addColorStop(1, `rgba(110,249,255,${pulse * 0.35})`);
      ctx.fillStyle = g;
      ctx.fillRect(cp.x - 14, y - 90, 28, 90);
      ctx.beginPath();
      ctx.arc(cp.x, y - 58, 13 + Math.sin(t * 3) * 2, 0, TAU);
      ctx.strokeStyle = 'rgba(110,249,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawOrb(o, t) {
    if (o.taken) return;
    const ctx = this.ctx;
    const y = o.y + Math.sin(t * 2.2 + o.x * 0.01) * 5;
    const s = 9 + Math.sin(t * 3 + o.x) * 1.2;
    ctx.save();
    ctx.translate(o.x, y);
    ctx.rotate(t * 1.4);
    glow(ctx, C.amber, 16);
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.75, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.75, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,209,102,0.22)';
    ctx.fill();
    noGlow(ctx);
    ctx.restore();
  }

  drawPickup(p, t) {
    if (p.taken) return;
    const ctx = this.ctx;
    const y = p.y + Math.sin(t * 2 + p.x) * 4;
    ctx.save();
    ctx.translate(p.x, y);
    glow(ctx, C.green, 18);
    ctx.strokeStyle = C.green;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + t * 0.5;
      const x = Math.cos(a) * 15;
      const yy = Math.sin(a) * 15;
      i === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(93,255,176,0.14)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.lineWidth = 3;
    ctx.stroke();
    noGlow(ctx);
    ctx.restore();
  }

  drawLootBox(box, t) {
    if (box.taken) return;
    const ctx = this.ctx;
    const hot = box.kind === 'smg';
    const col = hot ? C.amber : C.magenta;
    const y = box.y + Math.sin(t * 2 + box.t) * 4;
    ctx.save();
    const g = ctx.createLinearGradient(0, y - 84, 0, y);
    g.addColorStop(0, hot ? 'rgba(255,209,102,0)' : 'rgba(255,79,216,0)');
    g.addColorStop(1, hot ? 'rgba(255,209,102,0.16)' : 'rgba(255,79,216,0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(box.x - 16, y - 84, 32, 84);
    ctx.translate(box.x, y);
    ctx.rotate(Math.sin(t * 1.4 + box.t) * 0.06);
    ctx.fillStyle = 'rgba(10,16,32,0.96)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    glow(ctx, col, 12);
    rr(ctx, -18, -14, 36, 28, 5);
    ctx.fill();
    ctx.stroke();
    noGlow(ctx);
    ctx.strokeStyle = hot ? 'rgba(255,209,102,0.55)' : 'rgba(255,79,216,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(18, -4);
    ctx.stroke();
    if (hot) {
      ctx.fillStyle = col;
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(i * 7 - 2, -1, 4, 11);
      }
    } else {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 3, 6, 0, TAU);
      ctx.moveTo(0, -3);
      ctx.lineTo(3, -8);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawGrenade(gr, t) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(gr.x, gr.y);
    ctx.rotate(gr.rot);
    ctx.fillStyle = 'rgba(26,11,10,1)';
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2;
    glow(ctx, C.amber, 10);
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(3, -12);
    ctx.stroke();
    noGlow(ctx);
    ctx.restore();
    if (gr.fuse < 0.45) {
      ctx.strokeStyle = `rgba(255,77,109,${0.4 * (1 - gr.fuse / 0.45)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(gr.x, gr.y, 24, 0, TAU);
      ctx.stroke();
    }
  }

  drawBullets(game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of game.bullets) {
      const isP = b.owner === 'player';
      const col = b.color != null ? '#' + b.color.toString(16).padStart(6, '0') : isP ? C.cyan : '#ff8a5c';
      const ang = Math.atan2(b.vy, b.vx);
      const len = isP ? 22 : 12;
      ctx.strokeStyle = isP ? 'rgba(110,249,255,0.35)' : 'rgba(255,138,92,0.28)';
      ctx.lineWidth = b.r * 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(ang) * len, b.y - Math.sin(ang) * len);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // ------------------------------------------------------------- player

  drawPlayer(p, t) {
    const ctx = this.ctx;
    const blink = p.invuln > 0 ? 0.3 + 0.7 * Math.abs(Math.sin(t * 17)) : 1;
    const hurt = p.hitFlash > 0;
    const line = hurt ? '#ffffff' : C.cyan;
    const dim = hurt ? 'rgba(255,255,255,0.7)' : 'rgba(110,249,255,0.5)';
    const fill = hurt ? 'rgba(255,255,255,0.94)' : 'rgba(6,22,34,0.95)';
    const bob = p.grounded ? Math.sin(p.runPhase * 2) * 1.2 : 0;
    const stride = p.grounded ? Math.sin(p.runPhase * 2) * 9 : 0;
    const speedK = Math.min(1, Math.abs(p.vx) / 300);
    const twitch = Math.sin(t * 6.5) * 2.2;

    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(p.cx, p.bottom + bob);
    ctx.scale(p.facing, 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // шлейф скорости
    if (speedK > 0.55 && p.grounded) {
      ctx.strokeStyle = `rgba(110,249,255,${0.1 + speedK * 0.12})`;
      ctx.lineWidth = 2.5;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-9 - i * 6, -32 + i * 5);
        ctx.lineTo(-22 - i * 8, -24 + i * 6);
        ctx.stroke();
      }
    }

    // кабель-хвост с искрой
    if (speedK > 0.1) {
      const w = Math.sin(t * 9) * 4;
      ctx.strokeStyle = `rgba(160,107,255,${0.28 + speedK * 0.42})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -30);
      ctx.quadraticCurveTo(-13 - speedK * 7, -33 + w, -21 - speedK * 13, -24 + w * 1.4);
      ctx.stroke();
      ctx.fillStyle = '#c9a6ff';
      ctx.shadowColor = C.violet;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(-21 - speedK * 13, -24 + w * 1.4, 1.8, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // ---- лапы (заячьи, длинные)
    glow(ctx, C.cyan, 7);
    if (p.grounded) {
      // дальняя
      ctx.strokeStyle = dim;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-4, -17);
      ctx.lineTo(-7.5 - stride * 0.35, -9);
      ctx.lineTo(-6.5 - stride * 0.85, -2.5);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-6.5 - stride * 0.85, -2.5);
      ctx.lineTo(1 - stride * 0.85, -2.5);
      ctx.stroke();
      // ближняя
      ctx.strokeStyle = line;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(4, -17);
      ctx.lineTo(8 + stride * 0.35, -9);
      ctx.lineTo(7 + stride * 0.85, -2.5);
      ctx.stroke();
      ctx.lineWidth = 5.6;
      ctx.beginPath();
      ctx.moveTo(7 + stride * 0.85, -2.5);
      ctx.lineTo(15 + stride * 0.85, -2.5);
      ctx.stroke();
    } else {
      // в воздухе — поджаты
      ctx.strokeStyle = dim;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-4, -17);
      ctx.lineTo(-9, -12);
      ctx.lineTo(-7, -5);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-7, -5);
      ctx.lineTo(0, -5);
      ctx.stroke();
      ctx.strokeStyle = line;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(4, -17);
      ctx.lineTo(11, -13);
      ctx.lineTo(10, -6);
      ctx.stroke();
      ctx.lineWidth = 5.6;
      ctx.beginPath();
      ctx.moveTo(10, -6);
      ctx.lineTo(16, -6);
      ctx.stroke();
      // сопла
      if (p.vy < -40 && !hurt) {
        const a = Math.min(1, -p.vy / 700);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(160,107,255,${0.32 * a})`;
        ctx.beginPath();
        ctx.moveTo(-6, -20);
        ctx.lineTo(-9 - 5 * a, -9 - 8 * a);
        ctx.lineTo(-2.5, -18);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    noGlow(ctx);

    // ---- корпус
    ctx.fillStyle = fill;
    ctx.strokeStyle = line;
    ctx.lineWidth = 2.2;
    rr(ctx, -7, -33.5, 14, 17, 4.5);
    ctx.fill();
    ctx.stroke();

    // панели
    ctx.strokeStyle = dim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4.6, -29.5);
    ctx.lineTo(4.6, -29.5);
    ctx.moveTo(-4.6, -21.5);
    ctx.lineTo(4.6, -21.5);
    ctx.stroke();

    // реактор в груди
    const pulse = 0.8 + 0.2 * Math.sin(t * 6);
    ctx.fillStyle = hurt ? '#fff' : C.cyan;
    ctx.shadowColor = C.cyan;
    ctx.shadowBlur = 13 * pulse;
    ctx.beginPath();
    ctx.arc(0.5, -26, 3.4, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(6,22,34,0.9)';
    ctx.beginPath();
    ctx.arc(0.5, -26, 1.5, 0, TAU);
    ctx.fill();

    // ---- уши (за головой): широкие, с изгибом
    const drawEar = (bx, by, tipX, tipY, w0, w1, bend) => {
      const dx = tipX - bx;
      const dy = tipY - by;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const mx = (bx + tipX) / 2 + nx * bend;
      const my = (by + tipY) / 2 + ny * bend;
      ctx.beginPath();
      ctx.moveTo(bx - nx * w0, by - ny * w0);
      ctx.quadraticCurveTo(mx - nx * w1 * 1.25, my - ny * w1 * 1.25, tipX - nx * w1, tipY - ny * w1);
      ctx.quadraticCurveTo(tipX + nx * w1 * 1.55, tipY + ny * w1 * 1.55, tipX + nx * w1, tipY + ny * w1);
      ctx.quadraticCurveTo(mx + nx * w1 * 1.25, my + ny * w1 * 1.25, bx + nx * w0, by + ny * w0);
      ctx.closePath();
      ctx.fillStyle = hurt ? 'rgba(255,255,255,0.9)' : 'rgba(7,26,40,0.96)';
      ctx.strokeStyle = line;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(mx, my, tipX - nx * 0.5, tipY - ny * 0.5);
      ctx.strokeStyle = hurt ? '#fff' : 'rgba(255,77,129,0.85)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    };

    drawEar(-2.5, -47, -12 + twitch * 0.5, -60, 3.4, 2.1, -1.6);
    drawEar(2.5, -47, 5 + twitch, -66, 3.5, 2.2, 1.4);

    // ---- голова
    ctx.fillStyle = fill;
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    rr(ctx, -7, -48, 15, 15, 5);
    ctx.fill();
    ctx.stroke();

    // болтик на виске
    ctx.strokeStyle = dim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.4, -46.4);
    ctx.lineTo(-5.4, -44.8);
    ctx.moveTo(-4.4, -46.4);
    ctx.lineTo(-4.4, -44.8);
    ctx.stroke();

    // бешеный глаз
    ctx.fillStyle = '#1a0510';
    ctx.beginPath();
    ctx.arc(2.7, -42.4, 4.7, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = hurt ? '#fff' : 'rgba(255,77,109,0.85)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = '#ff4d6d';
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 13 + 3 * Math.sin(t * 12);
    ctx.beginPath();
    ctx.arc(2.9, -42.4, 2.7, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#12030a';
    ctx.beginPath();
    ctx.ellipse(3.2, -42.4, 0.8, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(1.6, -43.7, 0.9, 0, TAU);
    ctx.fill();

    // второй сенсор
    ctx.fillStyle = hurt ? '#fff' : 'rgba(110,249,255,0.85)';
    ctx.beginPath();
    ctx.arc(-4.2, -43, 1.35, 0, TAU);
    ctx.fill();

    // зубастая ухмылка
    ctx.fillStyle = '#0b0209';
    ctx.beginPath();
    ctx.moveTo(-1.2, -37.2);
    ctx.quadraticCurveTo(3.2, -33.2, 7.6, -37.2);
    ctx.quadraticCurveTo(3.2, -35.6, -1.2, -37.2);
    ctx.fill();
    ctx.strokeStyle = hurt ? '#fff' : '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0.2, -36.4);
    ctx.lineTo(1.9, -34.6);
    ctx.lineTo(3.4, -36.2);
    ctx.lineTo(5.0, -34.6);
    ctx.lineTo(6.5, -36.3);
    ctx.stroke();

    // ---- рука-пушка
    ctx.strokeStyle = line;
    ctx.lineWidth = 3.4;
    glow(ctx, C.cyan, 7);
    ctx.beginPath();
    ctx.moveTo(5, -29.5);
    ctx.lineTo(10, -29);
    ctx.stroke();
    noGlow(ctx);

    ctx.fillStyle = hurt ? '#fff' : 'rgba(12,34,48,0.98)';
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.8;
    rr(ctx, 9, -32, 11, 6.5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = dim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14.4, -32);
    ctx.lineTo(14.4, -25.5);
    ctx.stroke();

    ctx.strokeStyle = hurt ? '#fff' : '#9ffbff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(20, -28.7);
    ctx.lineTo(23, -28.7);
    ctx.stroke();

    // ---- вспышка выстрела
    if (p.muzzle > 0) {
      const a = p.muzzle / 0.06;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(110,249,255,${0.9 * a})`;
      ctx.beginPath();
      ctx.arc(24, -28.7, 4 + 6 * a, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -28.7);
      ctx.lineTo(36 + 9 * a, -28.7);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.restore();
  }

  // ------------------------------------------------------------- enemies

  drawWalker(e) {
    const ctx = this.ctx;
    const flash = e.flash > 0;
    const col = flash ? '#ffffff' : C.danger;
    const legPhase = Math.sin(e.anim) * 6;
    ctx.save();
    ctx.translate(e.x, e.y);
    glow(ctx, C.danger, 12);
    ctx.fillStyle = flash ? 'rgba(255,255,255,0.9)' : 'rgba(60,10,26,0.92)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    rr(ctx, -e.w / 2, -e.h / 2, e.w, e.h - 6, 7);
    ctx.fill();
    ctx.stroke();
    // ножки
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-8, e.h / 2 - 6);
    ctx.lineTo(-8 + legPhase, e.h / 2);
    ctx.moveTo(8, e.h / 2 - 6);
    ctx.lineTo(8 - legPhase, e.h / 2);
    ctx.stroke();
    // шипы
    ctx.beginPath();
    ctx.moveTo(-10, -e.h / 2 + 2);
    ctx.lineTo(-6, -e.h / 2 - 7);
    ctx.lineTo(-2, -e.h / 2 + 2);
    ctx.moveTo(2, -e.h / 2 + 2);
    ctx.lineTo(6, -e.h / 2 - 7);
    ctx.lineTo(10, -e.h / 2 + 2);
    ctx.stroke();
    noGlow(ctx);
    // глаза
    ctx.fillStyle = flash ? '#000' : '#ff9aa8';
    ctx.shadowColor = C.danger;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-6 * e.dir, -2, 2.6, 0, TAU);
    ctx.arc(2 * e.dir, -2, 2.6, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawTurret(e) {
    const ctx = this.ctx;
    const flash = e.flash > 0;
    ctx.save();
    ctx.translate(e.x, e.y);

    // опоры
    ctx.strokeStyle = flash ? '#fff' : 'rgba(160,107,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-11, e.h / 2 - 6);
    ctx.lineTo(-15, e.h / 2);
    ctx.moveTo(11, e.h / 2 - 6);
    ctx.lineTo(15, e.h / 2);
    ctx.stroke();

    // ствол
    ctx.save();
    ctx.rotate(e.angle);
    ctx.translate(-e.recoil * 4, 0);
    glow(ctx, C.violet, 12);
    ctx.strokeStyle = flash ? '#fff' : '#d9c6ff';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(23, 0);
    ctx.stroke();
    ctx.strokeStyle = flash ? '#fff' : 'rgba(255,79,216,0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(27, 0);
    ctx.stroke();
    noGlow(ctx);
    ctx.restore();

    // корпус
    glow(ctx, C.violet, 14);
    ctx.fillStyle = flash ? 'rgba(255,255,255,0.92)' : 'rgba(24,10,44,0.96)';
    ctx.strokeStyle = flash ? '#fff' : C.violet;
    ctx.lineWidth = 2.2;
    const R = 17;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6;
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R * 0.86 + 2;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ядро
    const ch = Math.min(1, e.charge / 0.5);
    ctx.fillStyle = flash ? '#fff' : ch > 0 ? '#ffd166' : '#a06bff';
    ctx.shadowColor = ch > 0 ? '#ffd166' : C.violet;
    ctx.shadowBlur = 12 + ch * 20;
    ctx.beginPath();
    ctx.arc(0, 2, 5 + ch * 2.5, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawDrone(e) {
    const ctx = this.ctx;
    const flash = e.flash > 0;
    const y = e.y + e.hover;
    ctx.save();
    ctx.translate(e.x, y);
    glow(ctx, '#7dff9b', 12);
    ctx.strokeStyle = flash ? '#fff' : '#7dff9b';
    ctx.lineWidth = 2.2;
    ctx.fillStyle = flash ? 'rgba(255,255,255,0.85)' : 'rgba(8,30,20,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(e.w / 2, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-e.w / 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    noGlow(ctx);

    // роторы
    ctx.strokeStyle = 'rgba(125,255,155,0.5)';
    ctx.lineWidth = 1.4;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * (e.w / 2 + 5), -4, 9, 3, Math.sin(e.spin * 4 + sx) * 0.3, 0, TAU);
      ctx.stroke();
    }
    // глаз
    const ch = e.charge;
    ctx.fillStyle = ch > 0.2 ? '#ffe066' : '#d8ffe4';
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 8 + ch * 14;
    ctx.beginPath();
    ctx.arc(0, 2, 3.4, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // ------------------------------------------------------------- boss

  drawBoss(b, player, t) {
    const ctx = this.ctx;
    const flash = b.flash > 0;
    const col = b.dead ? 'rgba(255,120,160,0.5)' : C.magenta;
    const dying = b.dead ? 1 - b.deathT / 1.9 : 1;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.globalAlpha = b.dead ? Math.max(0, dying) : 1;

    // аура
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 150);
    aura.addColorStop(0, 'rgba(255,79,216,0.30)');
    aura.addColorStop(0.5, 'rgba(160,50,200,0.12)');
    aura.addColorStop(1, 'rgba(120,20,160,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, TAU);
    ctx.fill();

    // внешние дуги
    ctx.strokeStyle = flash ? '#fff' : 'rgba(255,79,216,0.65)';
    ctx.lineWidth = 2.4;
    glow(ctx, C.magenta, 18);
    for (let i = 0; i < 3; i++) {
      const a0 = b.ringSpin + (i / 3) * TAU;
      ctx.beginPath();
      ctx.arc(0, 0, 76, a0, a0 + 1.5);
      ctx.stroke();
    }
    noGlow(ctx);

    // внутреннее кольцо
    ctx.strokeStyle = flash ? '#fff' : 'rgba(200,150,255,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, TAU);
    ctx.stroke();

    // осколки-спутники
    for (let i = 0; i < 3; i++) {
      const a = -b.ringSpin * 1.7 + (i / 3) * TAU;
      const sx = Math.cos(a) * 92;
      const sy = Math.sin(a) * 92;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + t);
      ctx.fillStyle = flash ? '#fff' : 'rgba(255,120,220,0.85)';
      ctx.shadowColor = C.magenta;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;

    // панцирь
    ctx.fillStyle = flash ? 'rgba(96,16,84,0.96)' : 'rgba(30,6,40,0.96)';
    ctx.strokeStyle = flash ? '#ffffff' : C.magenta;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + b.ringSpin * 0.3;
      const x = Math.cos(a) * 46;
      const y = Math.sin(a) * 46;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // зрачок следит за игроком
    const dx = player.cx - b.x;
    const dy = player.cy - b.y;
    const da = Math.atan2(dy, dx);
    const look = Math.min(1, Math.hypot(dx, dy) / 400);
    const px = Math.cos(da) * 9 * look;
    const py = Math.sin(da) * 9 * look;

    ctx.fillStyle = flash ? '#ffffff' : b.phase === 3 ? '#ff4d6d' : '#ffd166';
    ctx.shadowColor = b.phase === 3 ? C.danger : C.amber;
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#12030f';
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, TAU);
    ctx.fill();

    // блик
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(-6, -7, 3.5, 0, TAU);
    ctx.fill();

    // телеграф атаки
    if (!b.dead && b.intro <= 0) {
      const warn = 1 - clamp(b.attackCd / 0.55, 0, 1);
      if (warn > 0.05) {
        ctx.strokeStyle = `rgba(255,77,109,${warn * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 100 + warn * 18, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawArenaBarrier(game) {
    if (!game.bossLocked) return;
    const ctx = this.ctx;
    const x = 4180;
    ctx.save();
    const g = ctx.createLinearGradient(x - 30, 0, x + 10, 0);
    g.addColorStop(0, 'rgba(255,79,216,0)');
    g.addColorStop(0.7, 'rgba(255,79,216,0.16)');
    g.addColorStop(1, 'rgba(255,79,216,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, 200, 40, 430);
    ctx.strokeStyle = 'rgba(255,120,230,0.75)';
    ctx.lineWidth = 2.5;
    glow(ctx, C.magenta, 20);
    ctx.beginPath();
    ctx.moveTo(x, 190);
    ctx.lineTo(x, 640);
    ctx.stroke();
    noGlow(ctx);
    for (let i = 0; i < 7; i++) {
      const y = 210 + ((i * 71 + game.t * 60) % 420);
      ctx.strokeStyle = 'rgba(255,150,240,0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 4, y + 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(game) {
    game.particles.draw(this.ctx);
  }

  drawScreenFx(game) {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const p = game.player;

    // красная кромка при низком HP
    if (game.state === 'playing' && p.alive && p.hp <= 1) {
      const pulse = 0.35 + 0.25 * Math.sin(game.t * 5);
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(255,40,80,0)');
      g.addColorStop(1, `rgba(255,40,80,${0.32 * pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // белая вспышка урона
    if (game.damageFlash > 0) {
      ctx.fillStyle = `rgba(255,90,120,${game.damageFlash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}
