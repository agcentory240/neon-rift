// Данные уровня: платформы, опасности, враги, чекпоинты, арена босса.
// Всё в «игровых единицах»: высота кадра всегда 540, ширина зависит от экрана.

export const VIEW_H = 480;

export const WORLD = { w: 23400, h: 900 };

export const SPAWN = { x: 96, y: 620 - 44 };

export const ARENA = {
  x1: 22600,
  x2: 23400,
  trigger: 22650,
  bossX: 23180,
  bossY: 340,
  wallX: 22600,
};

// Платформы. kind: 'floor' — толстый пол, 'ledge' — тонкая односторонняя платформа.
export const SOLIDS = [
  // Зона 1 — разгон
  { x: 0, y: 620, w: 1000, h: 280, kind: 'floor' },
  { x: 1120, y: 620, w: 520, h: 280, kind: 'floor' },
  { x: 380, y: 480, w: 140, h: 18, kind: 'ledge', oneWay: true },
  { x: 770, y: 470, w: 150, h: 18, kind: 'ledge', oneWay: true },
  { x: 1300, y: 500, w: 150, h: 18, kind: 'ledge', oneWay: true },

  // Зона 2 — подъём
  { x: 1700, y: 520, w: 150, h: 18, kind: 'ledge', oneWay: true },
  { x: 1920, y: 420, w: 150, h: 18, kind: 'ledge', oneWay: true },
  { x: 2140, y: 330, w: 150, h: 18, kind: 'ledge', oneWay: true },
  { x: 2380, y: 240, w: 160, h: 18, kind: 'ledge', oneWay: true },
  { x: 2620, y: 340, w: 150, h: 18, kind: 'ledge', oneWay: true },
  { x: 2860, y: 460, w: 150, h: 18, kind: 'ledge', oneWay: true },

  // Зона 3 — коридор и арена
  { x: 3020, y: 620, w: 4780, h: 280, kind: 'floor' },
  { x: 4180, y: 470, w: 170, h: 18, kind: 'ledge', oneWay: true },
  // новая секция 4200–6780
  { x: 4620, y: 500, w: 170, h: 18, kind: 'ledge', oneWay: true },
  { x: 4900, y: 400, w: 160, h: 18, kind: 'ledge', oneWay: true },
  { x: 5180, y: 310, w: 160, h: 18, kind: 'ledge', oneWay: true },
  { x: 5480, y: 430, w: 170, h: 18, kind: 'ledge', oneWay: true },
  { x: 5800, y: 520, w: 170, h: 18, kind: 'ledge', oneWay: true },
  { x: 6100, y: 390, w: 160, h: 18, kind: 'ledge', oneWay: true },
  { x: 6400, y: 300, w: 160, h: 18, kind: 'ledge', oneWay: true },
  // арена
  { x: 6880, y: 470, w: 170, h: 18, kind: 'ledge', oneWay: true },
  { x: 7560, y: 470, w: 170, h: 18, kind: 'ledge', oneWay: true },
];

// Опасные зоны (шипы) — наносят урон при касании.
export const HAZARDS = [
  { x: 3260, y: 600, w: 150, h: 20 },
  { x: 3560, y: 600, w: 150, h: 20 },
  { x: 5020, y: 600, w: 140, h: 20 },
  { x: 5620, y: 600, w: 140, h: 20 },
];

export const CHECKPOINTS = [
  { x: 1160, y: 620 },
  { x: 2430, y: 240 },
  { x: 3070, y: 620 },
  { x: 4130, y: 620 },
  { x: 4420, y: 620 },
  { x: 6120, y: 620 },
];

export const PICKUPS = [
  { kind: 'hp', x: 1430, y: 452 },
  { kind: 'hp', x: 2680, y: 292 },
  { kind: 'hp', x: 4000, y: 566 },
];

// лут-боксы: открывают оружие. y — центр бокса.
export const LOOT_BOXES = [
  { kind: 'smg', x: 640, y: 574 },
  { kind: 'grenade', x: 1230, y: 574 },
  { kind: 'smg', x: 2215, y: 288 },
  { kind: 'grenade', x: 2450, y: 200 },
  { kind: 'smg', x: 3120, y: 574 },
  { kind: 'grenade', x: 3900, y: 574 },
  { kind: 'smg', x: 4320, y: 430 },
  { kind: 'grenade', x: 5000, y: 574 },
  { kind: 'smg', x: 5220, y: 292 },
  { kind: 'grenade', x: 6180, y: 360 },
];

export const ORBS = [
  { x: 220, y: 540 }, { x: 455, y: 424 }, { x: 840, y: 412 },
  { x: 1345, y: 444 }, { x: 1520, y: 372 }, { x: 1770, y: 462 },
  { x: 1990, y: 362 }, { x: 2210, y: 272 }, { x: 2450, y: 182 },
  { x: 2760, y: 300 }, { x: 2930, y: 402 }, { x: 3120, y: 540 },
  { x: 3310, y: 536 }, { x: 4680, y: 440 }, { x: 5240, y: 250 }, { x: 5850, y: 460 }, { x: 6450, y: 240 }, { x: 3860, y: 536 }, { x: 4620, y: 300 },
];

// y — «поверхность» для ходячих и турелей, центр — для дронов.
export const ENEMIES = [
  { type: 'walker', x: 300, y: 620, patrol: [60, 960] },
  { type: 'walker', x: 640, y: 620, patrol: [60, 960] },
  { type: 'turret', x: 880, y: 620 },
  { type: 'walker', x: 1300, y: 620, patrol: [1140, 1620] },
  { type: 'turret', x: 1375, y: 500 },
  { type: 'drone', x: 1520, y: 360 },
  { type: 'turret', x: 1775, y: 520 },
  { type: 'drone', x: 2010, y: 300 },
  { type: 'turret', x: 2215, y: 330 },
  { type: 'drone', x: 2320, y: 180 },
  { type: 'turret', x: 2905, y: 460 },
  { type: 'walker', x: 3180, y: 620, patrol: [3040, 3240] },
  { type: 'turret', x: 3430, y: 620 },
  { type: 'walker', x: 3800, y: 620, patrol: [3720, 3980] },
  { type: 'drone', x: 3890, y: 400 },
  { type: 'turret', x: 4020, y: 620 },
  { type: 'drone', x: 4080, y: 360 },
  { type: 'pigdrone', x: 1520, y: 380 },
  { type: 'pigdrone', x: 2620, y: 300 },
  { type: 'pigdrone', x: 3620, y: 400 },
  { type: 'pigdrone', x: 4560, y: 300 },
  { type: 'heavy', x: 3380, y: 620, patrol: [3060, 3440] },
  { type: 'heavy', x: 3980, y: 620, patrol: [3720, 4060] },
  { type: 'heavy', x: 4700, y: 620, patrol: [4250, 4980] },
  { type: 'gunner', x: 4950, y: 400 },
  { type: 'gunner', x: 6140, y: 390 },
  { type: 'heavy', x: 5560, y: 620, patrol: [5300, 5780] },
  { type: 'heavy', x: 6450, y: 620, patrol: [6250, 6700] },
  { type: 'drone', x: 5100, y: 330 },
  { type: 'drone', x: 5900, y: 360 },
  { type: 'pigdrone', x: 5400, y: 300 },
  { type: 'pigdrone', x: 6300, y: 340 },
  { type: 'walker', x: 4600, y: 620, patrol: [4300, 4980] },
  { type: 'walker', x: 6000, y: 620, patrol: [5860, 6250] },
];

export function solidAt(x, y) {
  for (const s of SOLIDS) {
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s;
  }
  return null;
}

// Верхняя поверхность под точкой (для расстановки эффектов).
export function groundAt(x, fromY) {
  let best = null;
  for (const s of SOLIDS) {
    if (x >= s.x && x <= s.x + s.w && s.y >= fromY - 4) {
      if (!best || s.y < best.y) best = s;
    }
  }
  return best;
}


// ---------------------------------------------------------------- промзона 2
// Процедурное расширение: комнаты с полом, уступами, шипами и врагами.
(() => {
  let seed = 20241212;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const kinds = ['walker', 'drone', 'pigdrone', 'turret', 'heavy'];
  let x = 7900;
  let room = 0;
  while (x < 22000) {
    const w = int(950, 1350);
    SOLIDS.push({ x, y: 620, w, h: 280, kind: 'floor' });

    for (let i = 0, n = int(2, 3); i < n; i++) {
      SOLIDS.push({
        x: x + int(90, w - 300),
        y: 620 - int(90, 185),
        w: int(130, 190),
        h: 18,
        kind: 'ledge',
        oneWay: true,
      });
    }
    if (rnd() < 0.6) HAZARDS.push({ x: x + int(140, w - 320), y: 600, w: 140, h: 20 });

    ENEMIES.push({
      type: kinds[int(0, kinds.length - 1)],
      x: x + int(140, w - 220),
      y: 620,
      patrol: [x + 40, x + w - 40],
    });
    if (rnd() < 0.5) {
      ENEMIES.push({
        type: rnd() < 0.5 ? 'drone' : 'pigdrone',
        x: x + int(200, w - 200),
        y: 340,
      });
    }
    for (let i = 0, n = int(2, 3); i < n; i++) {
      ORBS.push({ x: x + int(80, w - 80), y: 620 - int(90, 320) });
    }
    if (room % 2 === 1) CHECKPOINTS.push({ x: x + 60, y: 620 });
    if (room % 3 === 2) {
      LOOT_BOXES.push({ kind: rnd() < 0.5 ? 'smg' : 'grenade', x: x + int(120, w - 160), y: 574 });
    }
    if (room % 4 === 3) PICKUPS.push({ kind: 'hp', x: x + int(150, w - 200), y: 566 });

    x += w + int(140, 185);
    room++;
  }

  // сплошной пол до конца уровня: арена и подход к ней
  SOLIDS.push({ x, y: 620, w: 23400 - x, h: 280, kind: 'floor' });

  // арена на новом месте
  SOLIDS.push({ x: 22720, y: 470, w: 170, h: 18, kind: 'ledge', oneWay: true });
  SOLIDS.push({ x: 23220, y: 470, w: 170, h: 18, kind: 'ledge', oneWay: true });
})();


// ---------------------------------------------------------------- равномерная плотность
// Переставляем врагов по всему уровню с одинаковым шагом.
(() => {
  ENEMIES.length = 0;
  const ground = ['walker', 'turret', 'heavy', 'gunner', 'walker', 'heavy'];
  const floorAt = (x) =>
    SOLIDS.some((s) => s.kind === 'floor' && s.y === 620 && x > s.x + 80 && x < s.x + s.w - 80);
  let i = 0;
  for (let x = 420; x < 22400; x += 470) {
    i++;
    if (floorAt(x)) {
      ENEMIES.push({
        type: ground[i % ground.length],
        x,
        y: 620,
        patrol: [Math.max(0, x - 160), x + 160],
      });
    }
    if (i % 3 === 0) {
      ENEMIES.push({ type: i % 2 === 0 ? 'pigdrone' : 'drone', x: x + 170, y: 330 });
    }
    if (i % 7 === 0) {
      ENEMIES.push({ type: 'drone', x: x + 90, y: 290 });
    }
  }
})();

export const WORLD_DATA = {
  w: WORLD.w,
  h: WORLD.h,
  solids: SOLIDS,
  hazards: HAZARDS,
  solidAt,
};
