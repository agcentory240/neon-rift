// Отрисовка мира на Phaser Graphics (WebGL, без shadowBlur).
// Перенос с Canvas-версии: тот же вид, но через двойной штрих и аддитивное свечение.

import { TAU, hash } from '../src/util.js';
import { ARENA } from '../src/level.js';

export const C = {
  cyan: 0x6ef9ff,
  cyanDeep: 0x2ea8b8,
  magenta: 0xff4fd8,
  violet: 0xa06bff,
  amber: 0xffd166,
  green: 0x5dffb0,
  danger: 0xff4d6d,
  white: 0xf2feff,
  ink: 0xdff7ff,
  sky0: 0x04050c,
  sky1: 0x080a1c,
  sky2: 0x1c1610,
  sky3: 0x241a12,
};


// Мягкий штрих: широкий полупрозрачный проход + яркое ядро.
function neon(g, width, color, alpha, build) {
  if (width > 0.8) {
    g.lineStyle(width * 3.2, color, alpha * 0.16);
    g.beginPath();
    build(g);
    g.strokePath();
  }
  g.lineStyle(width, color, alpha);
  g.beginPath();
  build(g);
  g.strokePath();
}

function glowDot(g, x, y, r, color, strength = 1) {
  g.fillStyle(color, 0.07 * strength);
  g.fillCircle(x, y, r * 2.6);
  g.fillStyle(color, 0.16 * strength);
  g.fillCircle(x, y, r * 1.7);
  g.fillStyle(color, 0.95);
  g.fillCircle(x, y, r);
}

// ------------------------------------------------------------------ фон

export function drawSky(g, view) {
  g.fillGradientStyle(C.sky0, C.sky0, C.sky3, C.sky2, 1);
  g.fillRect(0, 0, view.w, view.h);
  // нижняя фиолетовая дымка
  g.fillGradientStyle(0x150a28, 0x150a28, 0x1b0a2b, 0x1b0a2b, 0, 0, 0.55, 0.55);
  g.fillRect(0, view.h * 0.55, view.w, view.h * 0.45);
}

export function drawBackground(g, cam, view, t) {
  const W = view.w;
  const H = view.h;

  // звёзды
  const starOff = (((cam.x * 0.04) % 1400) + 1400) % 1400;
  for (let i = 0; i < 80; i++) {
    const sx = ((hash(i * 3.7) * 1400 - starOff) % 1400 + 1400) % 1400;
    if (sx > W) continue;
    const sy = hash(i * 7.1) * H * 0.55;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.6) + i));
    g.fillStyle(i % 5 === 0 ? C.cyan : 0xcfe9ff, tw * 0.7);
    const s = hash(i * 1.3) * 1.6 + 0.5;
    g.fillRect(sx, sy, s, s);
  }

  drawCity(g, cam, view, 1, t);

  // сетка
  const gx = 96;
  const gy = 76;
  const ox = -(((cam.x * 0.5) % gx) + gx) % gx;
  const oy = -(((cam.y * 0.5) % gy) + gy) % gy;
  g.lineStyle(1, C.cyan, 0.075);
  g.beginPath();
  for (let x = ox; x < W; x += gx) {
    g.moveTo(x, 0);
    g.lineTo(x, H);
  }
  for (let y = oy; y < H; y += gy) {
    g.moveTo(0, y);
    g.lineTo(W, y);
  }
  g.strokePath();

  // дымка над бездной
  const horizon = Math.max(0, 620 - cam.y);
  if (horizon < H) {
    g.fillGradientStyle(0x05060f, 0x05060f, 0x05060f, 0x05060f, 0.15, 0.15, 0.95, 0.95);
    g.fillRect(0, horizon, W, H - horizon);
  }
}

function drawCity(g, cam, view, layer, t) {
  const W = view.w;
  const near = layer === 2;
  const par = near ? 0.22 : 0.1;
  const unit = near ? 78 : 96;
  const baseY = 620 - cam.y + 4;
  const offset = (cam.x * par) % (unit * 40);

  for (let i = -1; i < Math.ceil(W / unit) + 2; i++) {
    const seed = i + Math.floor((cam.x * par) / (unit * 40)) * 40;
    const bw = unit * (0.45 + hash(seed * 2.1) * 0.5);
    const bh = (near ? 90 : 60) + hash(seed * 5.3) * (near ? 190 : 120);
    const x = i * unit - offset;
    const y = baseY - bh;

    g.fillStyle(near ? 0x060612 : 0x0a081a, near ? 0.94 : 0.75);
    g.fillRect(x, y, bw, bh);

    g.lineStyle(1.2, near ? C.magenta : C.cyan, near ? 0.35 : 0.18);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + bw, y);
    g.strokePath();

    if (near) {
      for (let wy = y + 12; wy < baseY - 8; wy += 18) {
        for (let wx = x + 8; wx < x + bw - 8; wx += 16) {
          if (hash(wx * 0.37 + wy * 1.7) > 0.62) {
            const flick = 0.5 + 0.5 * Math.sin(t * 0.8 + wx * 0.05 + wy);
            g.fillStyle(C.cyan, 0.2 * (0.5 + flick * 0.5));
            g.fillRect(wx, wy, 3, 5);
          }
        }
      }
    }
    if (hash(seed * 9.1) > 0.72) {
      const ax = x + bw * 0.5;
      g.lineStyle(1, C.magenta, 0.4);
      g.beginPath();
      g.moveTo(ax, y);
      g.lineTo(ax, y - 22);
      g.strokePath();
      g.fillStyle(C.magenta, 0.9);
      g.fillCircle(ax, y - 24, 1.8);
    }
  }
}

// ------------------------------------------------------------------ уровень

export function drawLevel(g, solids) {
  for (const s of solids) drawSolid(g, s);
}

function drawSolid(g, s) {
  const floor = s.kind === 'floor';
  const hue = floor ? 0x3fd8ea : C.magenta;


}

export function drawHazards(g, hazards, t) {
  for (const h of hazards) {
    const n = Math.max(1, Math.floor(h.w / 18));
    const step = h.w / n;
    g.lineStyle(1.8, C.danger, 0.95);
    for (let i = 0; i < n; i++) {
      const x = h.x + i * step;
      const peak = h.y + 2 + Math.sin(t * 3 + i) * 1.5;
      g.fillStyle(C.danger, 0.22);
      g.fillTriangle(x, h.y + h.h, x + step / 2, peak, x + step, h.y + h.h);
      g.beginPath();
      g.moveTo(x, h.y + h.h);
      g.lineTo(x + step / 2, peak);
      g.lineTo(x + step, h.y + h.h);
      g.strokePath();
    }
  }
}

export function drawCheckpoint(g, cp, t) {
  const active = cp.active;
  const col = active ? C.cyan : 0xff4fd8;
  const a = active ? 1 : 0.55;

  neon(g, 3, col, a, (gg) => {
    gg.moveTo(cp.x, cp.y);
    gg.lineTo(cp.x, cp.y - 52);
  });
  g.lineStyle(3, col, a);
  g.strokeCircle(cp.x, cp.y - 58, 8);

  if (active) {
    const pulse = 0.35 + 0.25 * Math.sin(t * 3);
    g.fillStyle(C.cyan, pulse * 0.18);
    g.fillRect(cp.x - 14, cp.y - 90, 28, 90);
    g.lineStyle(1.5, C.cyan, 0.5);
    g.strokeCircle(cp.x, cp.y - 58, 13 + Math.sin(t * 3) * 2);
  }
}

export function drawOrb(g, o, t) {
  if (o.taken) return;
  const y = o.y + Math.sin(t * 2.2 + o.x * 0.01) * 5;
  const s = 9 + Math.sin(t * 3 + o.x) * 1.2;
  g.lineStyle(2, C.amber, 1);
  g.beginPath();
  g.moveTo(o.x, y - s);
  g.lineTo(o.x + s * 0.75, y);
  g.lineTo(o.x, y + s);
  g.lineTo(o.x - s * 0.75, y);
  g.lineTo(o.x, y - s);
  g.strokePath();
  g.fillStyle(C.amber, 0.16);
  g.fillPoints([
    { x: o.x, y: y - s },
    { x: o.x + s * 0.75, y },
    { x: o.x, y: y + s },
    { x: o.x - s * 0.75, y },
  ], true);
  glowDot(g, o.x, y, 2.2, C.amber, 0.8);
}

export function drawPickup(g, p, t) {
  if (p.taken) return;
  const y = p.y + Math.sin(t * 2 + p.x) * 4;
  g.lineStyle(2.2, C.green, 1);
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 0.5;
    const x = p.x + Math.cos(a) * 15;
    const yy = y + Math.sin(a) * 15;
    i === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
  }
  g.closePath();
  g.strokePath();
  g.fillStyle(C.green, 0.12);
  g.fillPoints(
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + t * 0.5;
      return { x: p.x + Math.cos(a) * 15, y: y + Math.sin(a) * 15 };
    }),
    true
  );
  g.lineStyle(3, C.green, 1);
  g.beginPath();
  g.moveTo(p.x - 6, y);
  g.lineTo(p.x + 6, y);
  g.moveTo(p.x, y - 6);
  g.lineTo(p.x, y + 6);
  g.strokePath();
}

// ------------------------------------------------------------------ враги

export function drawEnemy(g, e, t) {
  if (e.type === 'walker') return drawWalker(g, e);
  if (e.type === 'turret') return drawTurret(g, e);
  if (e.type === 'drone') return drawDrone(g, e);
}

function drawWalker(g, e) {
  const flash = e.flash > 0;
  const col = flash ? 0xffffff : C.danger;
  const legPhase = Math.sin(e.anim) * 6;
  g.save();
  g.translateCanvas(e.x, e.y);
  g.fillStyle(flash ? 0xffffff : 0x3c0a1a, 0.92);
  g.fillRoundedRect(-e.w / 2, -e.h / 2, e.w, e.h - 6, 7);
  g.lineStyle(2.2, col, 1);
  g.strokeRoundedRect(-e.w / 2, -e.h / 2, e.w, e.h - 6, 7);

  g.lineStyle(3.2, col, 1);
  g.beginPath();
  g.moveTo(-8, e.h / 2 - 6);
  g.lineTo(-8 + legPhase, e.h / 2);
  g.moveTo(8, e.h / 2 - 6);
  g.lineTo(8 - legPhase, e.h / 2);
  g.moveTo(-10, -e.h / 2 + 2);
  g.lineTo(-6, -e.h / 2 - 7);
  g.lineTo(-2, -e.h / 2 + 2);
  g.moveTo(2, -e.h / 2 + 2);
  g.lineTo(6, -e.h / 2 - 7);
  g.lineTo(10, -e.h / 2 + 2);
  g.strokePath();

  g.fillStyle(flash ? 0x000000 : 0xff9aa8, 1);
  g.fillCircle(-6 * e.dir, -2, 2.6);
  g.fillCircle(2 * e.dir, -2, 2.6);
  g.restore();
}

function drawTurret(g, e) {
  const flash = e.flash > 0;
  g.save();
  g.translateCanvas(e.x, e.y);

  g.lineStyle(3, flash ? 0xffffff : C.violet, 0.5);
  g.beginPath();
  g.moveTo(-11, e.h / 2 - 6);
  g.lineTo(-15, e.h / 2);
  g.moveTo(11, e.h / 2 - 6);
  g.lineTo(15, e.h / 2);
  g.strokePath();

  g.save();
  g.rotateCanvas(e.angle);
  g.translateCanvas(-e.recoil * 4, 0);
  g.lineStyle(5.2, flash ? 0xffffff : 0xd9c6ff, 1);
  g.beginPath();
  g.moveTo(4, 0);
  g.lineTo(23, 0);
  g.strokePath();
  g.lineStyle(2.6, flash ? 0xffffff : C.magenta, 0.85);
  g.beginPath();
  g.moveTo(22, 0);
  g.lineTo(27, 0);
  g.strokePath();
  g.restore();

  g.fillStyle(flash ? 0xffffff : 0x180a2c, 0.96);
  g.lineStyle(2.2, flash ? 0xffffff : C.violet, 1);
  g.beginPath();
  const R = 17;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const x = Math.cos(a) * R;
    const y = Math.sin(a) * R * 0.86 + 2;
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.closePath();
  g.fillPath();
  g.strokePath();

  const ch = Math.min(1, e.charge / 0.5);
  glowDot(g, 0, 2, 4 + ch * 2, ch > 0 ? C.amber : C.violet, 1 + ch);
  g.restore();
}

export function drawGunnerSight(g, e, player, t) {
  if (e.charge <= 0.02) return;
  const a = Math.min(1, e.charge / 0.5);
  const sx = e.x + (player.cx > e.x ? 14 : -14);
  const sy = e.y - 1;
  const ang = Math.atan2(player.cy - sy, player.cx - sx);
  const len = 900;
  g.lineStyle(1.6, C.danger, 0.18 + 0.5 * a);
  g.beginPath();
  g.moveTo(sx, sy);
  g.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
  g.strokePath();
  g.fillStyle(C.danger, 0.5 * a);
  g.fillCircle(sx + Math.cos(ang) * 20, sy + Math.sin(ang) * 20, 2.2);
}

export function drawTurretBarrel(g, e) {
  const flash = e.flash > 0;
  g.save();
  g.translateCanvas(e.x, e.y);
  g.save();
  g.rotateCanvas(e.angle);
  g.translateCanvas(-e.recoil * 4, 0);
  g.lineStyle(5.2, flash ? 0xffffff : 0xd9c6ff, 1);
  g.beginPath();
  g.moveTo(4, 0);
  g.lineTo(23, 0);
  g.strokePath();
  g.lineStyle(2.6, flash ? 0xffffff : C.magenta, 0.85);
  g.beginPath();
  g.moveTo(22, 0);
  g.lineTo(27, 0);
  g.strokePath();
  g.restore();
  g.restore();
}

export function drawBomberWarn(g, e, t) {
  if (e.state !== 'armed') return;
  const k = Math.max(0, Math.min(1, 1 - e.fuse / 1.15));
  const pulse = 0.25 + 0.35 * Math.abs(Math.sin(t * 18));
  g.fillStyle(C.danger, 0.05 + 0.09 * k);
  g.fillCircle(e.x, e.y + 8, 128 * k + 8);
  g.lineStyle(2, C.danger, pulse);
  g.strokeCircle(e.x, e.y + 8, 34 + 46 * k);
}

function drawDrone(g, e) {
  const flash = e.flash > 0;
  const y = e.y + e.hover;
  g.save();
  g.translateCanvas(e.x, y);
  g.fillStyle(flash ? 0xffffff : 0x081e14, 0.9);
  g.lineStyle(2.2, flash ? 0xffffff : 0x7dff9b, 1);
  g.beginPath();
  g.moveTo(0, -18);
  g.lineTo(e.w / 2, 0);
  g.lineTo(0, 16);
  g.lineTo(-e.w / 2, 0);
  g.closePath();
  g.fillPath();
  g.strokePath();

  g.lineStyle(1.4, 0x7dff9b, 0.5);
  for (const sx of [-1, 1]) {
    const rx = sx * (e.w / 2 + 5);
    const wob = Math.sin(e.spin * 4 + sx) * 3;
    g.beginPath();
    g.moveTo(rx - 9, -4 + wob * 0.3);
    g.lineTo(rx + 9, -4 - wob * 0.3);
    g.strokePath();
  }
  const ch = e.charge;
  glowDot(g, 0, 2, 3.2, ch > 0.2 ? C.amber : 0xd8ffe4, 0.9 + ch);
  g.restore();
}

// ------------------------------------------------------------------ босс

export function drawBoss(g, b, player, t) {
  const flash = b.flash > 0;
  const dying = b.dead ? 1 - b.deathT / 1.9 : 1;
  const alpha = b.dead ? Math.max(0, dying) : 1;

  g.save();
  g.translateCanvas(b.x, b.y);

  // аура
  for (let i = 10; i >= 1; i--) {
    g.fillStyle(C.magenta, 0.012 * alpha);
    g.fillCircle(0, 0, 165 * (i / 10));
  }

  g.lineStyle(2.4, flash ? 0xffffff : C.magenta, 0.65 * alpha);
  for (let i = 0; i < 3; i++) {
    const a0 = b.ringSpin + (i / 3) * TAU;
    g.beginPath();
    g.arc(0, 0, 76, a0, a0 + 1.5);
    g.strokePath();
  }
  g.lineStyle(1.6, flash ? 0xffffff : 0xc896ff, 0.75 * alpha);
  g.strokeCircle(0, 0, 58);

  for (let i = 0; i < 3; i++) {
    const a = -b.ringSpin * 1.7 + (i / 3) * TAU;
    const sx = Math.cos(a) * 92;
    const sy = Math.sin(a) * 92;
    g.save();
    g.translateCanvas(sx, sy);
    g.rotateCanvas(a + t);
    g.fillStyle(flash ? 0xffffff : 0xff78dc, 0.85 * alpha);
    g.fillPoints([{ x: 0, y: -7 }, { x: 6, y: 0 }, { x: 0, y: 7 }, { x: -6, y: 0 }], true);
    g.restore();
  }

  g.fillStyle(flash ? 0x601054 : 0x1e0628, 0.96 * alpha);
  g.lineStyle(3, flash ? 0xffffff : C.magenta, alpha);
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + b.ringSpin * 0.3;
    const x = Math.cos(a) * 46;
    const y = Math.sin(a) * 46;
    i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.closePath();
  g.fillPath();
  g.strokePath();

  const dx = player.cx - b.x;
  const dy = player.cy - b.y;
  const da = Math.atan2(dy, dx);
  const look = Math.min(1, Math.hypot(dx, dy) / 400);
  const px = Math.cos(da) * 9 * look;
  const py = Math.sin(da) * 9 * look;

  glowDot(g, 0, 0, 18, flash ? 0xffffff : b.phase === 3 ? C.danger : C.amber, 1.4 * alpha);
  g.fillStyle(0x12030f, alpha);
  g.fillCircle(px, py, 9);
  g.fillStyle(0xffffff, 0.9 * alpha);
  g.fillCircle(-6, -7, 3.5);

  if (!b.dead && b.intro <= 0) {
    const warn = 1 - Math.min(1, Math.max(0, b.attackCd / 0.55));
    if (warn > 0.05) {
      g.lineStyle(2, C.danger, warn * 0.6);
      g.strokeCircle(0, 0, 100 + warn * 18);
    }
  }
  g.restore();
}

// ------------------------------------------------------------------ пули

export function drawBullets(g, bullets) {
  for (const b of bullets) {
    const isP = b.owner === 'player';
    const col = b.color != null ? b.color : isP ? C.cyan : 0xff8a5c;
    const ang = Math.atan2(b.vy, b.vx);
    const len = isP ? 26 : 14;
    g.lineStyle(b.r * 1.1, col, 0.30);
    g.beginPath();
    g.moveTo(b.x, b.y);
    g.lineTo(b.x - Math.cos(ang) * len, b.y - Math.sin(ang) * len);
    g.strokePath();
    g.fillStyle(col, 0.16);
    g.fillCircle(b.x, b.y, b.r * 2.1);
    g.fillStyle(col, 0.95);
    g.fillCircle(b.x, b.y, b.r * 0.9);
  }
}

// ------------------------------------------------------------------ герой

export function drawPlayer(g, p, t) {
  const hurt = p.hitFlash > 0;
  const line = hurt ? 0xffffff : C.cyan;
  const dim = hurt ? 0xffffff : C.cyan;
  const dimA = hurt ? 0.7 : 0.5;
  const fill = hurt ? 0xffffff : 0x061622;
  const fillA = hurt ? 0.94 : 0.95;
  const bob = p.grounded ? Math.sin(p.runPhase * 2) * 1.2 : 0;
  const stride = p.grounded ? Math.sin(p.runPhase * 2) * 9 : 0;
  const speedK = Math.min(1, Math.abs(p.vx) / 300);
  const twitch = Math.sin(t * 6.5) * 2.2;

  g.save();
  g.translateCanvas(p.cx, p.bottom + bob);
  g.scaleCanvas(p.facing, 1);

  if (speedK > 0.55 && p.grounded) {
    g.lineStyle(2.5, C.cyan, 0.1 + speedK * 0.12);
    g.beginPath();
    for (let i = 1; i <= 3; i++) {
      g.moveTo(-9 - i * 6, -32 + i * 5);
      g.lineTo(-22 - i * 8, -24 + i * 6);
    }
    g.strokePath();
  }

  if (speedK > 0.1) {
    const w = Math.sin(t * 9) * 4;
    g.lineStyle(2, C.violet, 0.28 + speedK * 0.42);
    g.beginPath();
    g.moveTo(-6, -30);
    g.lineTo(-13 - speedK * 7, -33 + w);
    g.lineTo(-21 - speedK * 13, -24 + w * 1.4);
    g.strokePath();
    glowDot(g, -21 - speedK * 13, -24 + w * 1.4, 1.8, 0xc9a6ff, 1);
  }

  // ---- лапы
  if (p.grounded) {
    g.lineStyle(3.8, dim, dimA);
    g.beginPath();
    g.moveTo(-4, -17);
    g.lineTo(-7.5 - stride * 0.35, -9);
    g.lineTo(-6.5 - stride * 0.85, -2.5);
    g.strokePath();
    g.lineStyle(5, dim, dimA);
    g.beginPath();
    g.moveTo(-6.5 - stride * 0.85, -2.5);
    g.lineTo(1 - stride * 0.85, -2.5);
    g.strokePath();

    g.lineStyle(4.2, line, 1);
    g.beginPath();
    g.moveTo(4, -17);
    g.lineTo(8 + stride * 0.35, -9);
    g.lineTo(7 + stride * 0.85, -2.5);
    g.strokePath();
    g.lineStyle(5.6, line, 1);
    g.beginPath();
    g.moveTo(7 + stride * 0.85, -2.5);
    g.lineTo(15 + stride * 0.85, -2.5);
    g.strokePath();
  } else {
    g.lineStyle(3.8, dim, dimA);
    g.beginPath();
    g.moveTo(-4, -17);
    g.lineTo(-9, -12);
    g.lineTo(-7, -5);
    g.moveTo(-7, -5);
    g.lineTo(0, -5);
    g.strokePath();
    g.lineStyle(4.2, line, 1);
    g.beginPath();
    g.moveTo(4, -17);
    g.lineTo(11, -13);
    g.lineTo(10, -6);
    g.moveTo(10, -6);
    g.lineTo(16, -6);
    g.strokePath();

    if (p.vy < -40 && !hurt) {
      const a = Math.min(1, -p.vy / 700);
      g.fillStyle(C.violet, 0.32 * a);
      g.fillTriangle(-6, -20, -9 - 5 * a, -9 - 8 * a, -2.5, -18);
    }
  }

  // ---- корпус
  g.fillStyle(fill, fillA);
  g.lineStyle(2.2, line, 1);
  g.fillRoundedRect(-7, -33.5, 14, 17, 4.5);
  g.strokeRoundedRect(-7, -33.5, 14, 17, 4.5);

  g.lineStyle(1, dim, dimA * 0.9);
  g.beginPath();
  g.moveTo(-4.6, -29.5);
  g.lineTo(4.6, -29.5);
  g.moveTo(-4.6, -21.5);
  g.lineTo(4.6, -21.5);
  g.strokePath();

  const pulse = 0.8 + 0.2 * Math.sin(t * 6);
  glowDot(g, 0.5, -26, 3.4, hurt ? 0xffffff : C.cyan, pulse);
  g.fillStyle(0x061622, 0.9);
  g.fillCircle(0.5, -26, 1.5);

  // ---- уши
  const ear = (bx, by, tipX, tipY, w0, w1, bend) => {
    const dx = tipX - bx;
    const dy = tipY - by;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (bx + tipX) / 2 + nx * bend;
    const my = (by + tipY) / 2 + ny * bend;
    g.fillStyle(fill, fillA);
    g.lineStyle(2, line, 1);
    g.beginPath();
    g.moveTo(bx - nx * w0, by - ny * w0);
    g.lineTo(tipX - nx * w1, tipY - ny * w1);
    g.lineTo(tipX + nx * w1, tipY + ny * w1);
    g.lineTo(bx + nx * w0, by + ny * w0);
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.lineStyle(1.3, hurt ? 0xffffff : 0xff4d81, 0.85);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(tipX - nx * 0.5, tipY - ny * 0.5);
    g.strokePath();
  };
  ear(-2.5, -47, -12 + twitch * 0.5, -60, 3.4, 2.1, -1.6);
  ear(2.5, -47, 5 + twitch, -66, 3.5, 2.2, 1.4);

  // ---- голова
  g.fillStyle(fill, fillA);
  g.lineStyle(2, line, 1);
  g.fillRoundedRect(-7, -48, 15, 15, 5);
  g.strokeRoundedRect(-7, -48, 15, 15, 5);

  g.lineStyle(1.2, dim, dimA * 0.9);
  g.beginPath();
  g.moveTo(-5.4, -46.4);
  g.lineTo(-5.4, -44.8);
  g.moveTo(-4.4, -46.4);
  g.lineTo(-4.4, -44.8);
  g.strokePath();

  // глаз
  g.fillStyle(0x1a0510, 1);
  g.fillCircle(2.7, -42.4, 4.7);
  g.lineStyle(1.3, hurt ? 0xffffff : C.danger, 0.85);
  g.strokeCircle(2.7, -42.4, 4.7);
  glowDot(g, 2.9, -42.4, 2.7, C.danger, 1.2);
  g.fillStyle(0x12030a, 1);
  g.fillEllipse(3.2, -42.4, 1.7, 4.8);
  g.fillStyle(0xffffff, 0.92);
  g.fillCircle(1.6, -43.7, 0.9);

  g.fillStyle(hurt ? 0xffffff : C.cyan, 0.85);
  g.fillCircle(-4.2, -43, 1.35);

  // ухмылка
  g.fillStyle(0x0b0209, 1);
  g.fillTriangle(0, -36.6, 3.4, -33.6, 7.4, -36.6);
  g.lineStyle(1.5, hurt ? 0xffffff : C.amber, 1);
  g.beginPath();
  g.moveTo(0.2, -36.4);
  g.lineTo(1.9, -34.6);
  g.lineTo(3.4, -36.2);
  g.lineTo(5.0, -34.6);
  g.lineTo(6.5, -36.3);
  g.strokePath();

  // рука-пушка
  g.lineStyle(3.4, line, 1);
  g.beginPath();
  g.moveTo(5, -29.5);
  g.lineTo(10, -29);
  g.strokePath();

  g.fillStyle(hurt ? 0xffffff : 0x0c2230, 0.98);
  g.lineStyle(1.8, line, 1);
  g.fillRoundedRect(9, -32, 11, 6.5, 2);
  g.strokeRoundedRect(9, -32, 11, 6.5, 2);

  g.lineStyle(1, dim, dimA);
  g.beginPath();
  g.moveTo(14.4, -32);
  g.lineTo(14.4, -25.5);
  g.strokePath();

  const smg = p.weapon === 'smg';
  g.lineStyle(2.2, hurt ? 0xffffff : smg ? C.amber : 0x9ffbff, 1);
  g.beginPath();
  g.moveTo(20, -28.7);
  g.lineTo(smg ? 29 : 23, -28.7);
  g.strokePath();
  if (smg) {
    // магазин
    g.fillStyle(hurt ? 0xffffff : 0x2a1a06, 0.95);
    g.lineStyle(1.4, hurt ? 0xffffff : C.amber, 0.9);
    g.fillRoundedRect(12, -25.2, 5, 8, 1.5);
    g.strokeRoundedRect(12, -25.2, 5, 8, 1.5);
  }

  if (p.muzzle > 0) {
    const a = p.muzzle / 0.06;
    g.fillStyle(C.cyan, 0.85 * a);
    g.fillCircle(24, -28.7, 4 + 6 * a);
    g.lineStyle(2, 0xffffff, 0.75 * a);
    g.beginPath();
    g.moveTo(22, -28.7);
    g.lineTo(36 + 9 * a, -28.7);
    g.strokePath();
  }

  g.restore();
}

// ------------------------------------------------------------------ лут

export function drawLoot(g, box, t) {
  if (box.taken) return;
  const hot = box.kind === 'smg';
  const col = hot ? C.amber : C.magenta;
  const bob = Math.sin(t * 2 + box.t) * 4;
  const y = box.y + bob;

  // луч света
  g.fillStyle(col, 0.045);
  g.fillRect(box.x - 15, y - 84, 30, 84);
  g.fillStyle(col, 0.03);
  g.fillRect(box.x - 24, y - 60, 48, 60);

  g.save();
  g.translateCanvas(box.x, y);
  g.rotateCanvas(Math.sin(t * 1.4 + box.t) * 0.06);

  g.fillStyle(0x0a1020, 0.96);
  g.lineStyle(2.2, col, 1);
  g.fillRoundedRect(-18, -14, 36, 28, 5);
  g.strokeRoundedRect(-18, -14, 36, 28, 5);

  g.lineStyle(1.4, col, 0.55);
  g.beginPath();
  g.moveTo(-18, -4);
  g.lineTo(18, -4);
  g.strokePath();

  if (hot) {
    // магазин/патроны
    g.fillStyle(col, 0.9);
    for (let i = -1; i <= 1; i++) {
      g.fillRoundedRect(i * 7 - 2, -1, 4, 11, 1.5);
      g.fillTriangle(i * 7 - 2, -1, i * 7 + 2, -1, i * 7, -4);
    }
  } else {
    // граната
    g.lineStyle(2, col, 0.95);
    g.strokeCircle(0, 3, 6);
    g.beginPath();
    g.moveTo(0, -3);
    g.lineTo(3, -8);
    g.strokePath();
    g.fillStyle(col, 0.25);
    g.fillCircle(0, 3, 6);
  }
  g.restore();

  glowDot(g, box.x, y - 15, 2.2, col, 0.9);
}

// ------------------------------------------------------------------ гранаты

export function drawGrenades(g, list, t) {
  for (const gr of list) {
    g.save();
    g.translateCanvas(gr.x, gr.y);
    g.rotateCanvas(gr.rot);
    g.fillStyle(0x1a0b0a, 1);
    g.lineStyle(2, C.amber, 1);
    g.fillCircle(0, 0, 7);
    g.strokeCircle(0, 0, 7);
    g.lineStyle(2, C.danger, 0.9);
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(3, -12);
    g.strokePath();
    g.restore();

    const blink = Math.sin(t * 22) > 0 ? 1 : 0.3;
    glowDot(g, gr.x + 3, gr.y - 12, 1.7, C.danger, blink);

    if (gr.fuse < 0.45) {
      g.lineStyle(1.4, C.danger, 0.4 * (1 - gr.fuse / 0.45));
      g.strokeCircle(gr.x, gr.y, 24);
    }
  }
}

// ------------------------------------------------------------------ барьер арены

export function drawArenaBarrier(g, game, t) {
  if (!game.bossLocked) return;
  const x = ARENA.x1;
  // мягкое свечение
  for (let i = 3; i >= 1; i--) {
    g.fillStyle(C.magenta, 0.05);
    g.fillRect(x - i * 10, 190, i * 10 + 6, 450);
  }
  g.lineStyle(2.5, 0xff78e6, 0.85);
  g.beginPath();
  g.moveTo(x, 190);
  g.lineTo(x, 640);
  g.strokePath();
  for (let i = 0; i < 7; i++) {
    const y = 210 + ((i * 71 + t * 60) % 420);
    g.lineStyle(1.2, 0xff96f0, 0.5);
    g.beginPath();
    g.moveTo(x - 4, y);
    g.lineTo(x + 4, y + 12);
    g.strokePath();
  }
}

// ------------------------------------------------------------------ частицы

export function drawParticles(g, particles) {
  for (const p of particles.list) {
    const k = Math.max(0, p.life / p.maxLife);
    const a = k * k;
    if (p.shape === 'ring') {
      const r = p.size * (1 - k) + p.size * 0.15;
      g.lineStyle(Math.max(1, 3 * k), p.colorNum, a * 0.9);
      g.strokeCircle(p.x, p.y, Math.max(1, r));
    } else if (p.shape === 'line') {
      const len = Math.min(26, Math.hypot(p.vx, p.vy) * 0.035);
      const ang = Math.atan2(p.vy, p.vx);
      g.lineStyle(Math.max(0.7, p.size * k + 0.7), p.colorNum, a);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
      g.strokePath();
    } else {
      g.fillStyle(p.colorNum, a);
      g.fillCircle(p.x, p.y, Math.max(0.6, p.size * k));
    }
  }
}
