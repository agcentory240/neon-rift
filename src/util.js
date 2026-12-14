// Небольшие математические помощники, используемые всей игрой.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
export const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export const approach = (v, target, step) =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

export const aabb = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

export const TAU = Math.PI * 2;

// Детерминированный "случайный" шум для декора (звёзды, силуэты города).
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export const smoothstep = (t) => t * t * (3 - 2 * t);

// Тайминговый easing для UI/эффектов
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
