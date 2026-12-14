// Частицы: искры, взрывы, пыль, кольца. Рисуются аддитивно поверх сцены.
import { rand } from './util.js';

// css-цвет -> число (для Phaser-рендера)
function toNum(c) {
  if (typeof c === 'number') return c;
  const s = String(c).trim();
  if (s.startsWith('#')) {
    if (s.length === 4) return parseInt(s[1] + s[1] + s[2] + s[2] + s[3] + s[3], 16);
    return parseInt(s.slice(1, 7), 16);
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(',').map((v) => parseFloat(v));
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  }
  return 0xffffff;
}

export class Particles {
  constructor(max = 700) {
    this.list = [];
    this.max = max;
  }

  clear() {
    this.list.length = 0;
  }

  add(p) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({
      x: p.x,
      y: p.y,
      vx: p.vx || 0,
      vy: p.vy || 0,
      life: p.life || 0.5,
      maxLife: p.life || 0.5,
      size: p.size || 3,
      color: p.color || '#6ef9ff',
      colorNum: toNum(p.color || '#6ef9ff'),
      gravity: p.gravity ?? 0,
      drag: p.drag ?? 1.6,
      shape: p.shape || 'dot',
      additive: p.additive !== false,
      spin: p.spin || 0,
      rot: p.rot || 0,
    });
  }

  burst(x, y, { n = 10, color = '#6ef9ff', speed = 220, life = 0.45, size = 3, spread = Math.PI * 2, dir = 0, gravity = 0, drag = 2.2 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dir + rand(spread / 2, -spread / 2);
      const s = speed * rand(1.15, 0.35);
      this.add({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * rand(1.25, 0.6),
        size: size * rand(1.2, 0.6),
        color,
        gravity,
        drag,
        shape: 'line',
      });
    }
  }

  explosion(x, y, { scale = 1, color = '#ff4fd8', color2 = '#ffe066' } = {}) {
    this.burst(x, y, { n: 18 * scale, color, speed: 330 * scale, life: 0.55, size: 3.4 * scale, drag: 2.6 });
    this.burst(x, y, { n: 10 * scale, color: color2, speed: 180 * scale, life: 0.4, size: 2.6 * scale, drag: 2 });
    this.ring(x, y, color, 34 * scale, 0.42);
    this.ring(x, y, '#ffffff', 18 * scale, 0.22);
  }

  ring(x, y, color = '#6ef9ff', size = 30, life = 0.4) {
    this.add({ x, y, life, size, color, shape: 'ring', drag: 0, additive: true });
  }

  dust(x, y, n = 5, color = 'rgba(150,220,255,0.55)') {
    for (let i = 0; i < n; i++) {
      this.add({
        x: x + rand(8, -8),
        y,
        vx: rand(70, -70),
        vy: rand(-30, -110),
        life: rand(0.45, 0.2),
        size: rand(3.5, 1.5),
        color,
        gravity: 260,
        drag: 3.2,
        shape: 'dot',
      });
    }
  }

  hitSpark(x, y, color = '#ffe066') {
    this.burst(x, y, { n: 7, color, speed: 260, life: 0.25, size: 2.2, drag: 4 });
  }

  trail(x, y, color, size = 2) {
    this.add({ x, y, life: 0.22, size, color, drag: 2, shape: 'dot' });
  }

  update(dt) {
    const arr = this.list;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.rot += p.spin * dt;
    }
  }

  draw(ctx) {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const t = Math.max(0, p.life / p.maxLife);
      const a = t * t;
      if (p.shape === 'ring') {
        const r = p.size * (1 - t) + p.size * 0.15;
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 3 * t);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'line') {
        const len = Math.min(26, Math.hypot(p.vx, p.vy) * 0.035);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * t + 0.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, p.size * t), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prev;
  }
}
