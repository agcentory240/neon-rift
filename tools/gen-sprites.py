#!/usr/bin/env python3
"""Генератор спрайт-листов героя (пиксель-арт, робот-заяц).

Лист: 11 кадров по 48x64 — idle(2), run(6), jump, fall, hurt.
Версии: с пистолетом и с автоматом.
"""
from PIL import Image, ImageDraw
import os

W, H = 48, 64
FRAMES = 11

P = {
    '.': (0, 0, 0, 0),
    'v': (160, 107, 255, 255),
    'g': (125, 255, 155, 255),
    'r': (255, 77, 109, 255),
    'R': (60, 10, 26, 255),
    'p': (255, 154, 168, 255),
    'k': (16, 12, 30, 255),
    'K': (32, 22, 54, 255),
    'P': (255, 143, 199, 255),
    'Q': (214, 90, 160, 255),
    'o': (255, 209, 102, 255),
    '1': (10, 26, 38, 255),      # тёмный корпус
    '2': (18, 58, 78, 255),      # корпус середина
    '3': (110, 249, 255, 255),   # неон
    '4': (46, 168, 184, 255),    # неон тёмный
    '5': (255, 77, 109, 255),    # глаз
    '6': (255, 154, 176, 255),   # блик глаза
    '7': (255, 209, 102, 255),   # зубы / ствол
    '8': (255, 79, 216, 255),    # внутреннее ухо
    '9': (255, 255, 255, 255),   # белый
}


class Pen:
    def __init__(self, d):
        self.d = d

    def px(self, x, y, c):
        if 0 <= x < W and 0 <= y < H:
            self.d.point((x, y), P[c])

    def rect(self, x0, y0, x1, y1, c):
        self.d.rectangle([x0, y0, x1, y1], fill=P[c])

    def line(self, x0, y0, x1, y1, c, w=1):
        self.d.line([x0, y0, x1, y1], fill=P[c], width=w)

    def circle(self, cx, cy, r, c):
        self.d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=P[c])


def draw_leg(pen, hx, hy, kx, ky, fx, fy, c):
    pen.line(hx, hy, kx, ky, c, 3)
    pen.line(kx, ky, fx, fy, c, 3)
    pen.line(fx, fy, fx + (4 if fx < 24 else -4), fy, c, 3)


def frame(phase=0.0, air=False, hurt=False, gun='pistol'):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pen = Pen(d)

    body = '2'
    deep = '1'
    edge = '9' if hurt else '3'
    dim = '9' if hurt else '4'

    # --- уши (толстые, с неоновой кромкой и розовой жилкой)
    sway = int(round(2 * phase)) if not air else 1
    d.polygon([(16, 24), (21, 24), (13 + sway, 4), (9 + sway, 5)], fill=P[body], outline=P[edge], width=1)
    d.line([(18, 22), (11 + sway, 5)], fill=P['8'], width=1)
    d.polygon([(28, 24), (33, 24), (37 + sway, 2), (33 + sway, 1)], fill=P[body], outline=P[edge], width=1)
    d.line([(30, 22), (35 + sway, 3)], fill=P['8'], width=1)

    # --- ноги
    if air:
        draw_leg(pen, 18, 50, 14, 56, 16, 62, dim)
        draw_leg(pen, 30, 50, 34, 55, 37, 62, edge)
    else:
        sw = int(round(6 * phase))
        draw_leg(pen, 18, 50, 15 - sw // 2, 56, 12 - sw, 62, dim)
        draw_leg(pen, 30, 50, 33 + sw // 2, 56, 36 + sw, 62, edge)

    # --- корпус
    pen.rect(16, 38, 32, 51, body)
    pen.line(15, 37, 33, 37, edge, 1)
    pen.line(15, 37, 15, 52, edge, 1)
    pen.line(33, 37, 33, 52, edge, 1)
    pen.line(15, 52, 33, 52, edge, 1)
    # панели
    pen.line(18, 42, 30, 42, deep, 1)
    pen.line(18, 47, 30, 47, deep, 1)
    # реактор
    pen.circle(24, 45, 3, deep)
    pen.circle(24, 45, 2, '3' if not hurt else '9')
    pen.px(23, 44, '9')

    # --- голова
    pen.rect(14, 20, 34, 38, body)
    pen.line(13, 19, 35, 19, edge, 1)
    pen.line(13, 19, 13, 39, edge, 1)
    pen.line(35, 19, 35, 39, edge, 1)
    pen.line(13, 39, 35, 39, edge, 1)
    pen.line(14, 20, 34, 20, '9' if not hurt else '9', 0)

    # болтик
    pen.px(16, 24, dim)
    pen.px(16, 26, dim)

    # --- глаз в тёмной оправе
    pen.circle(27, 29, 5, deep)
    pen.circle(27, 29, 4, '5')
    pen.rect(26, 26, 27, 32, deep)
    pen.px(25, 27, '6')
    pen.px(24, 30, '6')

    # --- пасть
    pen.rect(19, 34, 28, 35, '7')
    pen.px(20, 36, '7')
    pen.px(24, 36, '7')
    pen.px(27, 36, '7')

    # --- рука-пушка
    if gun == 'smg':
        pen.line(31, 45, 36, 45, edge, 2)
        pen.rect(34, 42, 43, 47, body)
        pen.line(34, 42, 43, 42, edge, 1)
        pen.line(34, 47, 43, 47, edge, 1)
        pen.line(43, 42, 43, 47, edge, 1)
        pen.rect(36, 44, 38, 45, dim)
        pen.rect(38, 48, 40, 51, '7')
        pen.px(44, 44, '7')
        pen.px(44, 45, '7')
    else:
        pen.line(31, 45, 35, 45, edge, 2)
        pen.rect(33, 42, 39, 47, body)
        pen.line(33, 42, 39, 42, edge, 1)
        pen.line(33, 47, 39, 47, edge, 1)
        pen.px(40, 44, '7')
        pen.px(41, 44, '7')

    return img


def build(gun, out):
    sheet = Image.new('RGBA', (W * FRAMES, H), (0, 0, 0, 0))
    run_phases = [0.0, 0.33, 0.66, 1.0, 1.33, 1.66]
    frames = [
        frame(0.0, False, False, gun),        # idle 1
        frame(0.5, False, False, gun),        # idle 2
        *[frame(p, False, False, gun) for p in run_phases],
        frame(0.6, True, False, gun),         # jump
        frame(0.2, True, False, gun),         # fall
        frame(0.0, False, True, gun),         # hurt
    ]
    for i, f in enumerate(frames):
        sheet.paste(f, (i * W, 0))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sheet.save(out)
    print(f'{out}: {sheet.size[0]}x{sheet.size[1]}')


build('pistol', 'assets/hero-pistol.png')
build('smg', 'assets/hero-smg.png')

# крупный превью для проверки
prev = Image.new('RGBA', (W * FRAMES * 3, H * 3), (10, 12, 26, 255))
for name in ['assets/hero-pistol.png', 'assets/hero-smg.png']:
    sh = Image.open(name).convert('RGBA')
    prev.alpha_composite(sh.resize((sh.width * 3, sh.height * 3), Image.NEAREST), (0, 0 if 'pistol' in name else H * 3))
prev.save('/tmp/hero-preview.png')
print('preview: /tmp/hero-preview.png')



# ============================================================ враги

RW, RH = 60, 46      # наездник на свинье
BW, BH = 36, 30      # злая птичка
TW, TH = 44, 40      # турель


def rider_frame(phase, bob=0):
    img = Image.new('RGBA', (RW, RH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    step = int(round(4 * phase))
    by = bob

    # хвост
    d.arc([2, 30 + by, 10, 40 + by], 200, 340, fill=P['Q'], width=2)
    # лапы свиньи
    for i, lx in enumerate([14, 22, 32, 40]):
        off = step if i % 2 == 0 else -step
        d.line([(lx, 38 + by), (lx + off, 44)], fill=P['Q'], width=3)
    # туловище свиньи
    d.ellipse([8, 22 + by, 46, 40 + by], fill=P['P'], outline=P['Q'], width=2)
    # уши
    d.polygon([(14, 25 + by), (17, 17 + by), (22, 25 + by)], fill=P['P'], outline=P['Q'])
    d.polygon([(30, 25 + by), (35, 17 + by), (39, 25 + by)], fill=P['P'], outline=P['Q'])
    # пятачок
    d.ellipse([42, 28 + by, 52, 36 + by], fill=P['Q'], outline=P['P'])
    d.point((45, 31 + by), P['K'])
    d.point((48, 31 + by), P['K'])
    # глаз свиньи
    d.ellipse([36, 26 + by, 39, 29 + by], fill=P['K'])

    # наездник: плащ
    d.polygon([(18, 24 + by), (40, 24 + by), (37, 9 + by), (21, 9 + by)],
              fill=P['k'], outline=P['v'])
    # голова
    d.rounded_rectangle([23, 2 + by, 35, 15 + by], radius=3, fill=P['K'], outline=P['v'])
    # прорезь для глаз
    d.rectangle([25, 7 + by, 33, 9 + by], fill=P['9'])
    # поводья
    d.line([(36, 20 + by), (46, 30 + by)], fill=P['v'], width=1)
    return img


def bird_frame(wing):
    img = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = 17, 16
    # крылья
    d.polygon([(cx - 6, cy - 2), (cx - 16, cy - 6 - wing), (cx - 4, cy + 2)],
              fill=P['K'], outline=P['v'])
    d.polygon([(cx + 2, cy - 2), (cx + 12, cy - 6 - wing), (cx + 6, cy + 2)],
              fill=P['K'], outline=P['v'])
    # тело
    d.ellipse([cx - 9, cy - 7, cx + 9, cy + 7], fill=P['k'], outline=P['v'])
    # хвост
    d.line([(cx - 9, cy), (cx - 15, cy - 3)], fill=P['v'], width=2)
    # клюв
    d.polygon([(cx + 8, cy - 1), (cx + 15, cy + 1), (cx + 8, cy + 3)], fill=P['o'])
    # злые глаза
    d.ellipse([cx + 1, cy - 5, cx + 5, cy - 1], fill=P['r'])
    d.ellipse([cx + 5, cy - 5, cx + 8, cy - 1], fill=P['r'])
    d.point((cx + 2, cy - 4), P['9'])
    d.point((cx + 6, cy - 4), P['9'])
    # брови
    d.line([(cx, cy - 7), (cx + 8, cy - 5)], fill=P['r'], width=1)
    return img


def turret_frame(charged):
    img = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = TW // 2, TH // 2 + 1
    pts = []
    for i in range(6):
        a = (i / 6) * 6.28318 + 0.5236
        pts.append((cx + 17 * __import__('math').cos(a), cy + 14 * __import__('math').sin(a)))
    d.polygon(pts, fill=P['k'], outline=P['v'])
    d.line([(cx - 9, TH - 12), (cx - 13, TH - 4)], fill=P['v'], width=2)
    d.line([(cx + 9, TH - 12), (cx + 13, TH - 4)], fill=P['v'], width=2)
    core = P['o'] if charged else P['v']
    d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=P['k'], outline=core, width=2)
    d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=core)
    return img


def build_enemies():
    sheet = Image.new('RGBA', (RW * 4, RH), (0, 0, 0, 0))
    for i, ph in enumerate([0, 1, 0, -1]):
        sheet.paste(rider_frame(ph, 0 if i % 2 == 0 else 1), (i * RW, 0))
    sheet.save('assets/rider.png')

    sheet = Image.new('RGBA', (BW * 4, BH), (0, 0, 0, 0))
    for i, w in enumerate([0, 3, 5, 2]):
        sheet.paste(bird_frame(w), (i * BW, 0))
    sheet.save('assets/bird.png')

    sheet = Image.new('RGBA', (TW * 2, TH), (0, 0, 0, 0))
    sheet.paste(turret_frame(False), (0, 0))
    sheet.paste(turret_frame(True), (TW, 0))
    sheet.save('assets/turret.png')

    prev = Image.new('RGBA', (1300, 200), (8, 10, 22, 255))
    x = 10
    for name, scale in [('rider', 2), ('bird', 3), ('turret', 3)]:
        sh = Image.open(f'assets/{name}.png').convert('RGBA')
        big = sh.resize((sh.width * scale, sh.height * scale), Image.NEAREST)
        prev.alpha_composite(big, (x, 10))
        x += big.width + 24
    prev.save('/tmp/enemies-preview.png')
    print('assets: rider.png, bird.png, turret.png')


build_enemies()


# ============================================================ стрелок (вместо турели)

GW, GH = 32, 46


def gunner_frame(eyes):
    """eyes: 0 — открыты, 1 — полуприкрыты, 2 — закрыты."""
    img = Image.new('RGBA', (GW, GH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rim = P['v']
    cloth = (8, 8, 16, 255)
    deep = (3, 3, 8, 255)

    # ноги
    d.rectangle([11, 34, 14, 45], fill=cloth, outline=rim)
    d.rectangle([17, 34, 20, 45], fill=cloth, outline=rim)
    # плащ
    d.polygon([(9, 16), (23, 16), (25, 38), (7, 38)], fill=cloth, outline=rim)
    # капюшон
    d.polygon([(9, 17), (23, 16), (22, 4), (12, 3)], fill=cloth, outline=rim)
    d.rectangle([10, 3, 22, 17], fill=cloth, outline=rim)
    # тень внутри капюшона
    d.rectangle([12, 8, 21, 15], fill=deep)
    # прорезь для глаз
    d.rectangle([12, 10, 21, 13], fill=deep, outline=rim)
    # глаза
    if eyes == 0:
        d.ellipse([13, 11, 16, 13], fill=P['9'])
        d.ellipse([18, 11, 21, 13], fill=P['9'])
        d.point((14, 11), P['3'])
        d.point((19, 11), P['3'])
    elif eyes == 1:
        d.rectangle([13, 12, 16, 13], fill=P['4'])
        d.rectangle([18, 12, 21, 13], fill=P['4'])
    # рука с пистолетом
    d.line([(22, 22), (27, 23)], fill=rim, width=2)
    d.rectangle([26, 21, 31, 24], fill=cloth, outline=rim)
    d.point((31, 23), P['o'])
    return img


def build_gunner():
    sheet = Image.new('RGBA', (GW * 4, GH), (0, 0, 0, 0))
    for i, e in enumerate([0, 1, 2, 1]):
        sheet.paste(gunner_frame(e), (i * GW, 0))
    sheet.save('assets/gunner.png')
    prev = Image.open('assets/gunner.png').convert('RGBA')
    prev.resize((prev.width * 3, prev.height * 3), Image.NEAREST).save('/tmp/gunner-preview.png')
    print('assets/gunner.png')


build_gunner()


# ============================================================ летающая свинья-дрон

PW, PH = 46, 34


def pigdrone_frame(wing):
    img = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = 23, 20
    # крылья
    d.polygon([(cx - 8, cy - 2), (cx - 21, cy - 10 - wing), (cx - 10, cy + 4)], fill=P['P'], outline=P['Q'])
    d.polygon([(cx + 8, cy - 2), (cx + 21, cy - 10 - wing), (cx + 10, cy + 4)], fill=P['P'], outline=P['Q'])
    # туловище
    d.ellipse([cx - 13, cy - 8, cx + 13, cy + 9], fill=P['P'], outline=P['Q'], width=2)
    # уши
    d.polygon([(cx - 8, cy - 7), (cx - 5, cy - 13), (cx - 1, cy - 7)], fill=P['P'], outline=P['Q'])
    d.polygon([(cx + 1, cy - 7), (cx + 5, cy - 13), (cx + 9, cy - 7)], fill=P['P'], outline=P['Q'])
    # пятачок
    d.ellipse([cx + 11, cy - 3, cx + 20, cy + 4], fill=P['Q'])
    d.point((cx + 13, cy), P['K'])
    d.point((cx + 16, cy), P['K'])
    # глаз
    d.ellipse([cx + 3, cy - 5, cx + 6, cy - 2], fill=P['r'])
    # хвост
    d.arc([cx - 20, cy - 2, cx - 13, cy + 5], 200, 340, fill=P['Q'])
    # мини-пропеллер сверху
    d.line([(cx - 5, cy - 14), (cx + 5, cy - 14 + wing)], fill=P['v'], width=1)
    return img


def build_pigdrone():
    sheet = Image.new('RGBA', (PW * 4, PH), (0, 0, 0, 0))
    for i, w in enumerate([0, 3, 6, 3]):
        sheet.paste(pigdrone_frame(w), (i * PW, 0))
    sheet.save('assets/pigdrone.png')
    prev = Image.open('assets/pigdrone.png').convert('RGBA')
    prev.resize((prev.width * 3, prev.height * 3), Image.NEAREST).save('/tmp/pigdrone-preview.png')
    print('assets/pigdrone.png')


build_pigdrone()


# ============================================================ тяжёлый солдат с дробовиком

HW, HH = 44, 52


def heavy_frame(leg, aim=False):
    img = Image.new('RGBA', (HW, HH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    steel = (22, 20, 32, 255)
    deep = (8, 8, 14, 255)
    amber = P['o']
    step = leg

    # сапоги
    d.rectangle([12, 40, 19, 51], fill=deep, outline=amber)
    d.rectangle([25, 40, 32, 51], fill=deep, outline=amber)
    d.rectangle([11 + step, 48, 20 + step, 51], fill=deep, outline=amber)
    d.rectangle([24 - step, 48, 33 - step, 51], fill=deep, outline=amber)
    # торс-броня
    d.rounded_rectangle([9, 20, 35, 42], radius=3, fill=steel, outline=amber)
    d.line([(9, 28), (35, 28)], fill=amber)
    d.line([(14, 33), (30, 33)], fill=deep)
    # наплечники
    d.rounded_rectangle([5, 19, 13, 30], radius=2, fill=steel, outline=amber)
    d.rounded_rectangle([31, 19, 39, 30], radius=2, fill=steel, outline=amber)
    # шлем
    d.rounded_rectangle([13, 6, 31, 21], radius=4, fill=steel, outline=amber)
    d.rectangle([15, 11, 29, 15], fill=deep)
    if not aim:
        d.rectangle([16, 12, 28, 14], fill=P['r'])
        d.point((18, 12), P['9'])
        d.point((26, 12), P['9'])
    else:
        d.rectangle([16, 12, 28, 14], fill=P['o'])
    # дробовик
    d.line([(30, 30), (38, 31)], fill=amber, width=2)
    d.rectangle([35, 28, 43, 33], fill=deep, outline=amber)
    d.rectangle([43, 29, 44, 32], fill=amber)
    d.point((37, 26), amber)
    return img


def build_heavy():
    sheet = Image.new('RGBA', (HW * 4, HH), (0, 0, 0, 0))
    for i, l in enumerate([0, 2, 0, 2]):
        sheet.paste(heavy_frame(l), (i * HW, 0))
    sheet.paste(heavy_frame(0, True), (2 * HW, 0))
    sheet.save('assets/heavy.png')
    prev = Image.open('assets/heavy.png').convert('RGBA')
    prev.resize((prev.width * 3, prev.height * 3), Image.NEAREST).save('/tmp/heavy-preview.png')
    print('assets/heavy.png')


build_heavy()
