"""Builds the art the Office Studio uses: public/assets/studio/studio.png and src/studio/frames.json.

Furniture is cut from the tilesets the game already ships, some of it recoloured. Trees, bushes, the
pond, windows and wall art are drawn here, and more objects in studio_extras.py. Needs Pillow. Run from anywhere:

    python client/tools/build_studio_art.py
"""
import colorsys
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

from studio_extras import extras

CLIENT = Path(__file__).resolve().parent.parent
ASSETS = CLIENT / 'public' / 'assets'
SHEETS = {
    'M': 'tileset/Modern_Office_Black_Shadow.png',
    'G': 'tileset/Generic.png',
    'C': 'tileset/Classroom_and_library.png',
    'B': 'tileset/Basement.png',
    'chair': 'items/chair.png',
    'computer': 'items/computer.png',
    'whiteboard': 'items/whiteboard.png',
    'vending': 'items/vendingmachine.png',
}
sheets = {k: Image.open(ASSETS / p).convert('RGBA') for k, p in SHEETS.items()}
frames = {}


def cut(sheet, x0, y0, x1, y1, trim=True):
    """A piece of a sheet, in tiles, with the empty edge removed."""
    im = sheets[sheet].crop(tuple(round(v * 32) for v in (x0, y0, x1, y1)))
    box = im.getbbox()
    return im.crop(box) if trim and box else im


def recolour(im, hue, sat=1.0, val=1.0, only=None):
    """Moves every coloured pixel to one hue. Greys get a little colour too when sat is absolute (only=None)."""
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 200:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if v < 0.36 or (only and not only(h, s, v)):
                continue  # outlines and feet keep their colour
            r, g, b = colorsys.hsv_to_rgb(hue, min(1, sat * (0.75 + 0.5 * (1 - v))), min(1, v * val))
            px[x, y] = (round(r * 255), round(g * 255), round(b * 255), a)
    return out


# ---------------------------------------------------------------- furniture cut from the sheets
CUTS = {
    'table-big-check': ('M', 1, .4, 4, 3.2), 'table-big-oak': ('M', 6, .4, 9, 3.2), 'table-big-grey': ('M', 11, .4, 14, 3.2),
    'table-big-light': ('M', 1, 4.4, 4, 7.2), 'table-big-white': ('M', 6, 4.4, 9, 7.2),
    'desk-oak': ('M', 7, 28.4, 9.9, 30), 'desk-grey': ('M', 10, 28.4, 12.8, 30), 'desk-white': ('M', 1, 30.3, 3.8, 32),
    'desk-check': ('M', 4, 30.3, 6.8, 32), 'desk-light': ('M', 7, 30.3, 9.9, 32),
    'plant-bush': ('M', 6, 7.5, 7, 9.4), 'plant-fern': ('M', 6, 10.2, 7, 11.7), 'plant-spiky': ('M', 6, 12.6, 7, 14.5),
    'cert-blue': ('M', 7, 8.6, 8, 9.8), 'cert-wide': ('M', 8, 8.6, 10, 9.8), 'cert-green': ('M', 7, 10.6, 8, 11.8), 'cert-red': ('M', 8, 10.6, 9, 11.8),
    'popart': ('M', 0, 12.3, 2, 13.8), 'pinboard': ('M', 15, .4, 16, 1.7), 'corkboard': ('M', 15, 2.4, 16, 3.7),
    'shelf-full': ('M', 7, 12.4, 9, 14.5), 'shelf-empty': ('M', 7, 15.5, 9, 17.5), 'aircon': ('M', 11, 11, 13, 12), 'water': ('M', 12, 15.4, 13, 17.4),
    'papers-stack': ('M', 2, 14.7, 3, 16), 'papers': ('M', 1, 15, 2, 16), 'files': ('M', 0, 14.7, 1, 16),
    'lamp-desk': ('M', 10, 16, 11, 17.4), 'laptop': ('M', 14, 15, 15, 16.6), 'monitor': ('M', 14, 12.1, 15, 13.1), 'desk-phone': ('M', 10, 9.2, 11, 10.3),
    'printer-dark': ('M', 8, 18.5, 9.9, 19.9), 'printer-light': ('M', 8, 20.5, 9.9, 21.9),
    'snacks': ('M', 2, 23.2, 3.9, 25.6), 'fridge-mini': ('M', 4.3, 23.9, 5.8, 25.6),
    'coffee-oak': ('M', 6.1, 18, 8, 19.4), 'coffee-yellow': ('M', 6.1, 19.9, 8, 21.4), 'coffee-orange': ('M', 6.1, 22, 8, 23.4),
    'square-light': ('M', 12.5, 20, 14, 21.8), 'square-orange': ('M', 14.5, 20, 16, 21.9), 'square-yellow': ('M', 14.5, 22, 16, 23.9),
    'round-small': ('G', 5, 5, 6, 6), 'lounge-table': ('G', 5.2, 6.4, 7.8, 7.8),
    'dining-orange': ('G', .7, 5, 3.3, 7.5), 'dining-yellow': ('G', .7, 8, 3.3, 10.5),
    'plank-dark': ('G', .7, 33.9, 3.3, 36.5), 'plank-birch': ('G', 5.7, 33.9, 8.3, 36.5), 'plank-oak': ('G', .7, 36.9, 3.3, 39.5), 'plank-red': ('G', 5.7, 36.9, 8.3, 39.5),
    'rug-red': ('G', 9.1, 4.2, 12.9, 6.8), 'rug-blue': ('G', 9.1, 7.2, 12.9, 9.8), 'rug-grey': ('G', 8.1, 13.1, 10.9, 15), 'rug-purple': ('G', 12.2, 21.1, 15.9, 24.9),
    'rug-olive': ('G', 9.1, 31.1, 10.9, 33), 'rug-crimson': ('G', 3, 22.1, 5, 23.9), 'rug-green': ('G', 6, 24.1, 8, 25.9), 'rug-navy': ('G', 3, 25.1, 5, 26.9),
    'rug-leaf': ('G', .1, 44.1, 2.95, 46), 'rug-straw': ('G', 0, 46.1, 3, 48),
    'mat-red': ('G', 9.2, 10.5, 10.9, 11.8), 'mat-green': ('G', 11.1, 10.5, 12.9, 11.8), 'mat-blue': ('G', 11.1, 12.5, 12.9, 13.7),
    'pic-chalk': ('G', .3, 13.5, 1.7, 14.6), 'pic-sunrise': ('G', 2, 13.5, 4, 14.6), 'pic-lake': ('G', 4, 13.5, 6, 14.6),
    'bench-light': ('G', 0, 15.8, 2, 17.2), 'bench-red': ('G', 2, 15.8, 4, 17.2),
    'drawers-yellow': ('G', 3, 20.2, 4, 21.8), 'drawers-orange': ('G', 4, 20.2, 5, 21.8), 'drawers-tan': ('G', 5, 20.2, 6, 21.8),
    'palm': ('G', 13.2, 25.3, 14.8, 27.6), 'topiary': ('G', 13.3, 28.5, 14.7, 30.6), 'ficus': ('G', 8.2, 56.5, 9.8, 58.6), 'ficus-small': ('G', 6, 57, 7, 58.7), 'ficus-tall': ('G', 7, 56.6, 8, 58.7),
    'win-red': ('G', 6.1, 43.4, 7.9, 44.8), 'win-tan': ('G', 8.1, 43.4, 9.9, 44.8), 'win-dark': ('G', 10.1, 43.4, 11.9, 44.8), 'win-orange': ('G', 12.1, 43.4, 13.9, 44.8),
    'curtain-red': ('G', 5.3, 45.4, 7.8, 47.3), 'curtain-lilac': ('G', 8.3, 45.4, 10.8, 47.3), 'curtain-tan': ('G', 11.3, 45.4, 13.8, 47.3),
    'wall-screen': ('G', 3.2, 44.3, 4.8, 45.6), 'coat-hooks': ('G', 0, 48.6, 1, 49.8), 'phone-red': ('G', 12.3, 41.4, 13.6, 42.4),
    'glass-tan': ('G', 4, 53.9, 6, 55.7), 'glass-oak': ('G', 6, 53.9, 8, 55.7), 'glass-orange': ('G', 8, 53.9, 10, 55.7),
    'dresser-grey': ('G', 0, 66.4, 3, 69.1), 'dresser-oak': ('G', 0, 69.4, 3, 72.1), 'dresser-brown': ('G', 1.02, 72.4, 4, 75.1),
    'sink': ('G', 11, 69.9, 13, 71.8), 'boxes': ('G', 12, 60, 14, 61),
    'lamp-grey': ('G', 4, 63, 5, 64), 'lamp-green': ('G', 7, 65, 8, 66), 'lamp-blue': ('G', 4, 65, 5, 66),
    'globe-gold': ('C', 13, .9, 14, 2.4), 'globe-silver': ('C', 14, .9, 15, 2.4), 'chalkboard': ('C', 10, 4.9, 12, 6.7), 'locker': ('C', 12, 5, 13, 7),
    'noticeboard': ('C', .1, 5.9, 1.9, 6.95), 'calendar': ('C', 12.9, 3.4, 15, 4.9), 'lectern': ('C', 14.4, 14.7, 15.7, 16.7), 'books': ('C', 12, 15.2, 14, 17),
    'bookcase-orange': ('C', 0, 22.4, 3, 25.8), 'bookcase-birch': ('C', 0, 26.4, 3, 29.8), 'bookcase-oak': ('C', 0, 30.4, 3, 33.8),
    'bookcase-wide-orange': ('C', 3.1, 22.4, 7, 25.8), 'bookcase-wide-birch': ('C', 3.1, 26.4, 7, 29.8), 'bookcase-wide-oak': ('C', 3.1, 30.4, 7, 33.8),
    'shelf-low-oak': ('C', 8.1, 13.6, 9.9, 15.7), 'shelf-low-birch': ('C', 8.1, 16.5, 9.9, 18.7), 'shelf-low-orange': ('C', 8.1, 19.6, 9.9, 21.7),
    'round-tan': ('B', .7, .8, 2.3, 2.4), 'round-red': ('B', .7, 3.8, 2.3, 5.4), 'round-oak': ('B', .7, 6.8, 2.3, 8.4),
    'pingpong-blue': ('B', .4, 12.1, 2.5, 15.5), 'pingpong-green': ('B', 3.4, 12.1, 5.55, 15),
    'pool-green': ('B', 4.4, 25.5, 7.6, 28), 'pool-blue': ('B', 4.4, 28.5, 7.6, 31), 'pool-teal': ('B', .4, 27.5, 3.6, 30),
    'bar-red': ('B', 6.7, 13.8, 9.3, 15.5), 'tv-dark': ('B', 12, 29.4, 13.95, 31), 'tv-light': ('B', 14, 29.4, 16, 31),
    'flower-blue': ('B', 15, 2.2, 16, 3.5), 'flower-pink': ('B', 15, 4.2, 16, 5.5), 'flower-yellow': ('B', 15, 6.2, 16, 7.5),
    'cushion-yellow': ('B', 12, .7, 13, 1.6), 'cushion-blue': ('B', 13, .7, 14, 1.6), 'cushions': ('B', 13, 2.6, 15, 3.7),
}
for name, spec in CUTS.items():
    frames[name] = cut(*spec)



def widen(im, w):
    """Repeats the middle of a desk to make it wider."""
    half, gap = im.width // 2, w - im.width
    out = Image.new('RGBA', (w, im.height), (0, 0, 0, 0))
    out.paste(im.crop((0, 0, half, im.height)), (0, 0))
    out.paste(im.crop((half - gap, 0, half, im.height)), (half, 0))
    out.paste(im.crop((half, 0, im.width, im.height)), (half + gap, 0))
    return out


for name in [n for n in frames if n.startswith('desk-') and n != 'desk-phone']:
    frames[name] = widen(frames[name], 112)
frames.pop('desk-phone')

for i in range(5):
    frames[f'computer-{i}'] = sheets['computer'].crop((i * 96, 0, i * 96 + 96, 64))
for i in range(3):
    frames[f'whiteboard-{i}'] = sheets['whiteboard'].crop((0, i * 64, 64, i * 64 + 64))
frames['vending'] = sheets['vending'].copy()

# ---------------------------------------------------------------- seats: always a 32 x 64 cell, one per person
HUES = {'red': (.985, .72, 1.0), 'blue': (.59, .68, 1.0), 'teal': (.49, .55, .95), 'green': (.36, .5, .9)}


def chair_cell(i):
    return sheets['chair'].crop((0, i * 64, 32, i * 64 + 64))


for d, grey, orange in (('down', 1, 7), ('left', 2, 8), ('right', 3, 9), ('up', 5, 11)):
    frames[f'chair-grey-{d}'] = chair_cell(grey)
    frames[f'chair-orange-{d}'] = chair_cell(orange)
    for c, (h, s, v) in HUES.items():
        frames[f'chair-{c}-{d}'] = recolour(chair_cell(orange), h, s, v)
frames['bean-grey'], frames['bean-sky'] = chair_cell(12), chair_cell(13)
for c in ('red', 'green'):
    frames[f'bean-{c}'] = recolour(chair_cell(13), HUES[c][0], .55, .97)
for d, x in (('down', 0), ('right', 4), ('left', 5)):
    frames[f'woodchair-{d}'] = cut('G', x, 11, x + 1, 13, trim=False)
for c, x, y in (('oak', 14, 19), ('blue', 14, 13), ('red', 14, 17), ('yellow', 14, 15)):
    frames[f'stool-{c}'] = cut('B', x, y, x + 1, y + 2, trim=False)

SOFA = {'slate': None, 'grey': 'grey', 'coral': (.03, .5, 1.14), 'blue': (.58, .66, 1.18), 'teal': (.48, .5, 1.05), 'caramel': (.075, .58, 1.05)}
for c, how in SOFA.items():
    fx, by = (6, 10) if how == 'grey' else (3, 8)
    for d, x0, y0 in (('down', fx, 0), ('up', 7, by)):
        for n, dx in (('l', 0), ('m', 1), ('r', 2)):
            cell = cut('B', x0 + dx, y0, x0 + dx + 1, y0 + 2, trim=False)
            if d == 'up':  # a lower back, so the head of whoever sits there shows over it
                low = Image.new('RGBA', cell.size, (0, 0, 0, 0))
                low.paste(cell.crop((0, 0, 32, 28)), (0, 23))
                low.paste(cell.crop((0, 42, 32, 55)), (0, 51))
                cell = low
            frames[f'sofa-{c}-{d}-{n}'] = recolour(cell, *how) if isinstance(how, tuple) else cell

# ---------------------------------------------------------------- drawn here, at half size and doubled, like the rest of the art
INK = (38, 52, 58, 255)


def double(im):
    return im.resize((im.width * 2, im.height * 2), Image.NEAREST)


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c[:3]) + (255,)


def grow(mask):
    out = mask
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        out = ImageChops.lighter(out, ImageChops.offset(mask, dx, dy))
    return out


def leafy(w, h, balls, base, seed, ink=INK):
    """Overlapping balls of leaves, lit from the top left."""
    rnd = random.Random(seed)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    whole = Image.new('L', (w, h), 0)
    tones = [shade(base, .62), shade(base, .8), shade(base, 1.0), shade(base, 1.17)]
    for bx, by, r in balls:
        px = im.load()
        m = whole.load()
        for y in range(max(0, by - r - 1), min(h, by + r + 2)):
            for x in range(max(0, bx - r - 1), min(w, bx + r + 2)):
                ang = math.atan2(y - by, x - bx)
                edge = r + .9 * math.sin(ang * 7 + bx) * (r > 5)
                d = math.hypot(x - bx, (y - by) * 1.08)
                if d > edge:
                    continue
                light = -((x - bx) * .55 + (y - by) * .85) / r + rnd.uniform(-.16, .16)
                tone = 3 if light > .52 else 2 if light > -.12 else 1 if light > -.62 else 0
                if d > edge - 1.1 and light < .1:
                    tone = 0
                px[x, y] = tones[tone]
                m[x, y] = 255
    line = ImageChops.subtract(grow(whole), whole)
    im.paste(ink, (0, 0), line)
    return im


def tree(w, h, balls, base, trunk, seed, birch=False):
    """Leaves on a trunk, with grass at its foot. trunk = (centre x, top, half width)."""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    tx, ty, tw = trunk
    foot = h - 4
    d.ellipse((tx - tw - 5, foot - 3, tx + tw + 5, foot + 3), fill=(120, 178, 128, 255))
    bark = (222, 224, 226) if birch else (139, 94, 66)
    d.polygon([(tx - tw, ty), (tx + tw, ty), (tx + tw, foot - 2), (tx + tw + 2, foot), (tx - tw - 2, foot), (tx - tw, foot - 2)], fill=shade(bark, 1), outline=INK)
    d.line((tx + tw - 1, ty, tx + tw - 1, foot - 1), fill=shade(bark, .72))
    if birch:
        for k in range(ty + 3, foot - 1, 4):
            d.line((tx - tw + 1, k, tx - tw + 2 + k % 2, k), fill=(84, 88, 96, 255))
    for k in range(-tw - 4, tw + 5, 3):
        d.line((tx + k, foot + 1, tx + k, foot - 1), fill=(92, 150, 104, 255))
    im.alpha_composite(leafy(w, h, balls, base, seed))
    return double(im)


def pine(w, h, layers, base, seed):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, foot = w // 2, h - 4
    d.ellipse((cx - 7, foot - 3, cx + 7, foot + 3), fill=(120, 178, 128, 255))
    d.rectangle((cx - 2, foot - 7, cx + 1, foot), fill=(128, 86, 62, 255), outline=INK)
    mask = Image.new('L', (w, h), 0)
    leaf = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px, m = leaf.load(), mask.load()
    span = foot - 6
    for i in reversed(range(layers)):
        top, bottom = round(span * i / layers * .82) + 1, round(span * (i + 1) / layers)
        half = 3 + (w / 2 - 4) * (i + 1) / layers
        for y in range(top, bottom + 1):
            reach = half * ((y - top) / max(1, bottom - top)) ** .8
            for x in range(w):
                dx = x - cx + .5
                if abs(dx) > reach + (1 if (y + i) % 3 == 0 else 0):
                    continue
                light = -dx / max(1, reach) * .6 + (bottom - y) / (bottom - top + 1) * .7 + rnd.uniform(-.2, .2)
                f = 1.18 if light > .72 else 1.0 if light > .2 else .8 if light > -.2 else .64
                if y >= bottom - 1:
                    f = .58
                px[x, y] = shade(base, f)
                m[x, y] = 255
    leaf.paste(INK, (0, 0), ImageChops.subtract(grow(mask), mask))
    im.alpha_composite(leaf)
    return double(im)


LIME, FOREST, SAGE, SPRUCE = (118, 200, 98), (74, 158, 108), (96, 178, 120), (66, 140, 104)
frames['tree-birch'] = tree(52, 62, [(14, 24, 10), (38, 23, 10), (20, 36, 9), (35, 37, 9), (26, 14, 12), (27, 27, 11)], LIME, (27, 38, 3), 3, birch=True)
frames['tree-oak'] = tree(48, 58, [(13, 26, 10), (35, 26, 10), (24, 35, 11), (24, 15, 13)], LIME, (24, 38, 3), 5)
frames['tree-maple'] = tree(48, 56, [(12, 28, 9), (36, 28, 9), (24, 33, 11), (18, 17, 11), (31, 17, 11)], FOREST, (24, 38, 3), 8)
frames['tree-autumn'] = tree(48, 58, [(13, 26, 10), (35, 26, 10), (24, 35, 11), (24, 15, 13)], (232, 152, 72), (24, 38, 3), 6)
frames['tree-blossom'] = tree(48, 56, [(12, 28, 9), (36, 28, 9), (24, 33, 11), (18, 17, 11), (31, 17, 11)], (240, 164, 190), (24, 38, 3), 9)
frames['pine-big'] = pine(30, 50, 5, SPRUCE, 2)
frames['pine-small'] = pine(22, 34, 4, SAGE, 4)


def bush(balls, base, seed, dots=None):
    im = leafy(34, 24, balls, base, seed)
    if dots:
        rnd, px = random.Random(seed), im.load()
        for _ in range(60):
            x, y = rnd.randrange(3, 31), rnd.randrange(3, 20)
            if px[x, y][3] and px[x, y] != INK and px[x + 1, y][3]:
                px[x, y] = px[x + 1, y] = dots
    return double(im.crop(im.getbbox()))


ROUND = [(9, 14, 7), (24, 14, 7), (16, 11, 9), (17, 16, 6)]
frames['bush-green'] = bush(ROUND, SAGE, 1)
frames['bush-lime'] = bush(ROUND, LIME, 2)
frames['bush-rose'] = bush(ROUND, SAGE, 3, (238, 120, 150, 255))
frames['bush-white'] = bush(ROUND, FOREST, 4, (250, 246, 230, 255))


def pond():
    w, h = 46, 42
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((5, 5, w - 6, h - 6), fill=(74, 160, 206, 255), outline=(44, 104, 150, 255))
    d.arc((9, 9, w - 10, h - 10), 190, 300, fill=(140, 208, 236, 255))
    d.arc((14, 16, w - 16, h - 14), 20, 120, fill=(56, 132, 182, 255))
    for x, y, c in ((17, 17, (240, 134, 62)), (28, 24, (246, 246, 240)), (22, 29, (240, 134, 62))):
        d.line((x, y, x + 4, y + 1), fill=c + (255,), width=2)
        d.point((x - 1, y), fill=c + (255,))
    for x, y in ((31, 14), (13, 25)):
        d.ellipse((x, y, x + 5, y + 3), fill=(96, 178, 110, 255), outline=(58, 122, 82, 255))
    rnd = random.Random(7)
    for k in range(22):
        a = k / 22 * math.tau
        x, y = w / 2 + math.cos(a) * 19 - .5, h / 2 + math.sin(a) * 17
        r = rnd.choice((2.6, 3.2, 3.6))
        g = rnd.randrange(142, 176)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(g, g + 4, g + 12, 255), outline=(78, 86, 100, 255))
        d.line((x - 1, y - 1.5, x + .5, y - 1.5), fill=(214, 218, 224, 255))
    return double(im)


frames['pond'] = pond()


def flowers(colours):
    w, h = 30, 14
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 4, w - 1, h - 1), 3, fill=(126, 92, 70, 255), outline=(84, 60, 50, 255))
    rnd = random.Random(1)
    for i, x in enumerate(range(3, w - 2, 4)):
        y = 3 + (i % 2) * 3
        d.line((x, y + 2, x, y + 6), fill=(70, 146, 92, 255))
        d.point((x - 1, y + 4), fill=(96, 178, 110, 255))
        c = colours[i % len(colours)] + (255,)
        d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=c)
        d.point((x, y), fill=(255, 226, 122, 255))
    return double(im)


frames['flowers-warm'] = flowers([(238, 96, 96), (250, 178, 84)])
frames['flowers-cool'] = flowers([(136, 128, 232), (240, 150, 200)])


def rock(seed):
    im = Image.new('RGBA', (18, 13), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(2, 11), (1, 7), (5, 2), (11, 1), (16, 6), (16, 11)], fill=(158, 164, 172, 255), outline=(78, 86, 100, 255))
    d.polygon([(5, 3), (11, 2), (13, 5), (6, 6)], fill=(198, 203, 210, 255))
    d.line((9, 7, 12, 10), fill=(122, 130, 142, 255))
    return double(im)


frames['rock'] = rock(1)


def lamppost():
    im = Image.new('RGBA', (12, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((5, 9, 6, 37), fill=(66, 72, 88, 255))
    d.rectangle((3, 36, 8, 39), fill=(66, 72, 88, 255), outline=INK)
    d.rounded_rectangle((1, 1, 10, 10), 3, fill=(255, 232, 150, 255), outline=INK)
    d.rectangle((3, 3, 5, 6), fill=(255, 250, 220, 255))
    return double(im)


frames['lamppost'] = lamppost()


def window(w, frame, glass):
    """A row of tall panes with a sill, for the face of a wall."""
    h = 21
    im = Image.new('RGBA', (w, h), frame + (255,))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w - 1, h - 1), outline=INK)
    panes = max(2, w // 9)
    step = (w - 2) / panes
    for i in range(panes):
        x0, x1 = round(1 + i * step) + 1, round(1 + (i + 1) * step) - 2
        for y0, y1 in ((2, 6), (8, h - 4)):
            d.rectangle((x0, y0, x1, y1), fill=glass + (255,))
            d.line((x0, y0, x1, y0), fill=shade(glass, .82))
            for k in range(3):
                x, y = x1 - 1 - k, y0 + 1 + k
                if x > x0 and y < y1:
                    d.point((x, y), fill=shade(glass, 1.14))
    d.line((1, h - 2, w - 2, h - 2), fill=shade(frame, 1.25))
    return double(im)


for c, frame, glass in (('dark', (58, 70, 86), (112, 206, 236)), ('white', (226, 230, 236), (142, 214, 240)), ('wood', (166, 112, 76), (150, 218, 236))):
    frames[f'pane-{c}'] = window(28, frame, glass)
    frames[f'pane-wide-{c}'] = window(44, frame, glass)


def clock():
    im = Image.new('RGBA', (11, 11), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, 10, 10), fill=(250, 250, 252, 255), outline=INK)
    d.line((5, 5, 5, 2), fill=INK)
    d.line((5, 5, 7, 6), fill=(224, 72, 72, 255))
    return double(im)


frames['clock'] = clock()


def poster(kind):
    im = Image.new('RGBA', (22, 18), (250, 248, 240, 255))
    d = ImageDraw.Draw(im)
    if kind == 'waves':
        for i, c in enumerate(((60, 120, 200), (92, 160, 224), (150, 204, 240), (70, 90, 160))):
            d.polygon([(0, 5 + i * 4)] + [(x, 5 + i * 4 + round(2 * math.sin(x * .6 + i))) for x in range(23)] + [(22, 18), (0, 18)], fill=c + (255,))
        d.ellipse((14, 1, 18, 5), fill=(250, 196, 92, 255))
    else:
        d.rectangle((2, 2, 9, 9), fill=(240, 122, 92, 255))
        d.ellipse((10, 3, 19, 12), fill=(92, 134, 224, 255))
        d.polygon([(4, 16), (10, 7), (16, 16)], fill=(250, 200, 92, 255))
    d.rectangle((0, 0, 21, 17), outline=INK)
    return double(im)


frames['poster-waves'], frames['poster-shapes'] = poster('waves'), poster('shapes')

frames.update(extras())

# ---------------------------------------------------------------- pack everything on one sheet
WIDTH = 1024
x = y = row = 0
places = {}
for name, im in sorted(frames.items(), key=lambda kv: (-kv[1].height, kv[0])):
    if x + im.width > WIDTH:
        x, y, row = 0, y + row + 2, 0
    places[name] = [x, y, im.width, im.height]
    x += im.width + 2
    row = max(row, im.height)
atlas = Image.new('RGBA', (WIDTH, y + row), (0, 0, 0, 0))
for name, (px_, py_, _, _) in places.items():
    atlas.paste(frames[name], (px_, py_))
(ASSETS / 'studio').mkdir(exist_ok=True)
atlas.save(ASSETS / 'studio' / 'studio.png', optimize=True)
body = ',\n'.join(f'  {json.dumps(n)}: {json.dumps(places[n])}' for n in sorted(places))
(CLIENT / 'src' / 'studio' / 'frames.json').write_text('{\n' + body + '\n}\n', encoding='utf8', newline='\n')
print(len(places), 'pictures', atlas.size, (ASSETS / 'studio' / 'studio.png').stat().st_size, 'bytes')
