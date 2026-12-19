"""Босс: круглое тело с глазом и крылья как у ангела. 4 кадра:
[обычный/ярость] x [крыло вверх/вниз]. Без гексагонов и полигональной брони."""
from PIL import Image, ImageDraw
import math

W, H = 224, 148


def feather(length, width):
    img = Image.new('RGBA', (length + 16, width + 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([8, 4, length + 8, width + 4], fill=(48, 38, 30, 255), outline=(130, 90, 58, 255))
    d.polygon([(8, width // 2 + 4), (20, width // 2 + 2), (8, width // 2 - 2)], fill=(48, 38, 30, 255))
    d.line([(16, width // 2 + 2), (length + 2, width // 2 + 2)], fill=(150, 116, 76, 180), width=2)
    return img


def frame(rage, down):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = W // 2, 74
    for sx in (-1, 1):
        for i in range(6):
            a = math.radians(90 - i * 22 + (6 if down else -6))
            L = 64 + i * 7 - i * i * 0.6
            fw = 16 - i
            f = feather(int(L), int(fw)).rotate(math.degrees(a), expand=True, resample=Image.BICUBIC)
            if sx < 0:
                f = f.transpose(Image.FLIP_LEFT_RIGHT)
            rx = cx + sx * (28 + i * 2)
            ry = cy - 4 + (4 if down else -4) - i * 2
            img.alpha_composite(f, (int(rx - f.width / 2), int(ry - f.height / 2)))
    d.ellipse([cx - 34, cy - 34, cx + 34, cy + 34], fill=(34, 30, 28, 255), outline=(120, 84, 54, 255))
    d.ellipse([cx - 28, cy - 28, cx + 28, cy + 28], fill=(22, 17, 15, 255), outline=(90, 64, 44, 255))
    iris = (200, 70, 50, 255) if rage else (200, 160, 70, 255)
    d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill=(26, 8, 16, 255), outline=(140, 100, 70, 255))
    d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=iris)
    d.ellipse([cx - 8, cy - 14, cx + 8, cy + 14], fill=(18, 3, 15, 255))
    d.ellipse([cx - 7, cy - 9, cx - 2, cy - 4], fill=(255, 255, 255, 235))
    return img


sheet = Image.new('RGBA', (W * 4, H), (0, 0, 0, 0))
for i, (r, dn) in enumerate([(False, False), (False, True), (True, False), (True, True)]):
    sheet.paste(frame(r, dn), (i * W, 0))
sheet.save('assets/boss.png')
print('boss angel ok')
