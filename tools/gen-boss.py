"""Спрайт босса: броня, глаз, крылья. 4 кадра: [обычный/ярость] x [крыло вверх/вниз]."""
from PIL import Image, ImageDraw
import math

W, H = 176, 128
FW, FH = W // 1, H


def frame(rage, down):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = W // 2, H // 2
    wing_fill = (30, 26, 24, 255)
    wing_edge = (120, 80, 50, 255)
    dy = 26 if down else -30

    for sx in (-1, 1):
        # три пера
        for k, off in enumerate((0, 14, 28)):
            tip_x = cx + sx * (74 - k * 16)
            tip_y = cy + dy + (off if down else -off)
            d.polygon(
                [(cx + sx * 36, cy - 8 + k * 8), (tip_x, tip_y), (cx + sx * 44, cy + 6 + k * 8)],
                fill=wing_fill, outline=wing_edge,
            )
        d.line([(cx + sx * 34, cy), (cx + sx * 60, cy + dy)], fill=wing_edge, width=2)

    hexpts = [(cx + 46 * math.cos(math.radians(a)), cy + 46 * math.sin(math.radians(a))) for a in range(0, 360, 60)]
    d.polygon(hexpts, fill=(34, 30, 28, 255), outline=(200, 160, 90, 255))
    inner = [(cx + 34 * math.cos(math.radians(a + 30)), cy + 34 * math.sin(math.radians(a + 30))) for a in range(0, 360, 60)]
    d.polygon(inner, fill=(16, 13, 12, 255), outline=(120, 80, 50, 255))
    for a in range(0, 360, 60):
        x = cx + 40 * math.cos(math.radians(a))
        y = cy + 40 * math.sin(math.radians(a))
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(70, 54, 40, 255), outline=(200, 160, 90, 200))

    iris = (200, 70, 50, 255) if rage else (200, 160, 70, 255)
    d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], fill=(26, 6, 18, 255), outline=(200, 140, 110, 255))
    d.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=iris)
    d.ellipse([cx - 9, cy - 16, cx + 9, cy + 16], fill=(18, 3, 15, 255))
    d.ellipse([cx - 8, cy - 10, cx - 3, cy - 5], fill=(255, 255, 255, 235))
    return img


sheet = Image.new('RGBA', (FW * 4, FH), (0, 0, 0, 0))
for i, (rage, down) in enumerate([(False, False), (False, True), (True, False), (True, True)]):
    sheet.paste(frame(rage, down), (i * FW, 0))
sheet.save('assets/boss.png')
sheet.resize((FW * 2, FH * 2), Image.NEAREST).save('/tmp/boss-wings.png')
print('boss wings ok')
