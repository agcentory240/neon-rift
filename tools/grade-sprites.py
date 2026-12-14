"""Перекраска спрайтов под индустриальную палитру: приглушаем неон."""
from PIL import Image
import glob, os

FILES = ['hero-pistol', 'hero-smg', 'rider', 'bird', 'gunner', 'heavy', 'pigdrone', 'boss']

for name in FILES:
    path = f'assets/{name}.png'
    if not os.path.exists(path):
        continue
    img = Image.open(path).convert('RGBA')
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            # к тёплой серой гамме: тянем цвет к среднему + лёгкий янтарь
            m = (r + g + b) / 3
            r = int(r * 0.45 + m * 0.55 + 8)
            g = int(g * 0.42 + m * 0.58 + 4)
            b = int(b * 0.34 + m * 0.66 - 6)
            px[x, y] = (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)), a)
    img.save(path)
    print('graded', name)
