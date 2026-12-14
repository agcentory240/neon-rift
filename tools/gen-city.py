import random
from PIL import Image, ImageDraw

W, H = 1024, 384
random.seed(7)
TOWERS = [(150, 300), (700, 320)]


def skyline(lit_seed):
    rnd = random.Random(11)
    lr = random.Random(lit_seed)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x = -10
    while x < W + 40:
        bw = rnd.randint(46, 96)
        bh = rnd.randint(90, 250)
        d.rectangle([x, H - bh, x + bw, H], fill=(17, 15, 16, 255))
        d.line([(x, H - bh), (x + bw, H - bh)], fill=(66, 58, 50, 255))
        for wy in range(H - bh + 10, H - 8, 14):
            for wx in range(x + 8, x + bw - 8, 12):
                on = lr.random() < 0.16
                if on:
                    col = (206, 166, 92, 200) if lr.random() < 0.55 else (168, 162, 148, 170)
                    d.rectangle([wx, wy, wx + 3, wy + 4], fill=col)
        x += bw + rnd.randint(4, 16)
    # башни
    for tx, th in TOWERS:
        d.rectangle([tx, H - th, tx + 62, H], fill=(20, 17, 18, 255))
        d.rectangle([tx + 10, H - th - 16, tx + 52, H - th], fill=(20, 17, 18, 255))
        d.line([(tx + 31, H - th - 16), (tx + 31, H - th - 40)], fill=(110, 92, 70, 255))
        for wy in range(H - th + 12, H - 10, 13):
            for wx in range(tx + 8, tx + 54, 12):
                if lr.random() < 0.22:
                    d.rectangle([wx, wy, wx + 3, wy + 4], fill=(196, 128, 72, 180))
        d.line([(tx, H - th), (tx + 62, H - th)], fill=(120, 74, 52, 255))
    return img


for name, seed in [('a', 3), ('b', 9)]:
    skyline(seed).save(f'assets/city-{name}.png')

# огонь и дым
fire = Image.new('RGBA', (16 * 4, 24), (0, 0, 0, 0))
fd = ImageDraw.Draw(fire)
for i in range(4):
    x = i * 16
    h = [18, 22, 16, 20][i]
    fd.polygon([(x + 8, 24 - h), (x + 14, 24), (x + 2, 24)], fill=(255, 120, 40, 230))
    fd.polygon([(x + 8, 24 - h + 6), (x + 11, 24), (x + 5, 24)], fill=(255, 220, 120, 240))
fire.save('assets/fire.png')

smoke = Image.new('RGBA', (24 * 4, 24), (0, 0, 0, 0))
sd = ImageDraw.Draw(smoke)
for i in range(4):
    x = i * 24
    r = [4, 6, 7, 5][i]
    sd.ellipse([x + 12 - r, 12 - r, x + 12 + r, 12 + r], fill=(120, 110, 150, 120))
    sd.ellipse([x + 12 - r + 2, 12 - r - 2, x + 12 + r - 2, 12 + r - 2], fill=(160, 150, 190, 90))
smoke.save('assets/smoke.png')
print('city-a/b, fire, smoke ok')
