"""More things for the Office Studio, all drawn here from scratch. build_studio_art.py packs them.

Pictures are drawn at half size and doubled, like the rest of the art. Seats fill a 16 x 32 cell, one
per person. A seated person covers rows 5 to 29 of it.
"""
import math
import random

from PIL import Image, ImageDraw, ImageOps

OUT = (58, 58, 80, 255)
METAL = (146, 154, 172)
DARK = (74, 78, 98)
WOOD = (196, 138, 88)
COLOURS = {
    'slate': (154, 160, 187), 'grey': (150, 152, 160), 'coral': (217, 123, 105), 'blue': (84, 142, 214), 'teal': (75, 179, 171),
    'caramel': (189, 132, 80), 'green': (98, 176, 116), 'red': (212, 78, 84), 'purple': (142, 104, 196), 'yellow': (238, 190, 92),
    'oak': (214, 172, 112), 'brown': (140, 99, 83), 'white': (236, 234, 242), 'dark': (78, 74, 92), 'orange': (232, 146, 72),
    'pink': (240, 132, 176),
}


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c[:3]) + (255,)


def new(w, h):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def double(im):
    return im.resize((im.width * 2, im.height * 2), Image.NEAREST)


def block(d, x0, y0, x1, y1, c, top):
    """A box seen from the front and a little above: a light top and a darker front."""
    d.rectangle((x0, y0, x1, y1), fill=shade(c, .84), outline=OUT)
    if top > 0:
        d.rectangle((x0 + 1, y0 + 1, x1 - 1, y0 + top), fill=shade(c, 1.06))
        d.line((x0 + 1, y0 + 1, x1 - 1, y0 + 1), fill=shade(c, 1.2))
        d.line((x0 + 1, y0 + top + 1, x1 - 1, y0 + top + 1), fill=shade(c, .64))


def soft(d, box, c, r=3):
    """A padded shape, lit along its top."""
    x0, y0, x1, y1 = box
    d.rounded_rectangle(box, r, fill=shade(c, 1), outline=OUT)
    d.line((x0 + r, y0 + 1, x1 - r, y0 + 1), fill=shade(c, 1.2))
    d.line((x0 + r, y1 - 1, x1 - r, y1 - 1), fill=shade(c, .78))


def flame(d, cx, foot, s=1.0):
    for w, h, c in ((5, 11, (232, 96, 58)), (3.4, 8, (248, 160, 64)), (1.8, 4.6, (255, 230, 140))):
        w, h = w * s, h * s
        d.polygon([(cx - w, foot - h * .3), (cx - w * .5, foot - h * .72), (cx - w * .1, foot - h * .55), (cx + w * .15, foot - h), (cx + w * .6, foot - h * .55), (cx + w, foot - h * .3), (cx + w * .5, foot), (cx - w * .5, foot)], fill=c + (255,))


# ---------------------------------------------------------------- office
def projector_screen(slide):
    im, d = new(42, 27)
    d.rectangle((0, 0, 41, 3), fill=shade(METAL, 1), outline=OUT)
    d.rectangle((2, 3, 39, 24), fill=(248, 248, 252, 255), outline=OUT)
    d.rectangle((1, 24, 40, 26), fill=shade(METAL, .9), outline=OUT)
    if slide:
        d.rectangle((3, 4, 38, 23), fill=(66, 92, 160, 255))
        d.rectangle((6, 7, 20, 8), fill=(248, 248, 252, 255))
        for i, w in enumerate((12, 9, 11)):
            d.line((6, 12 + i * 3, 6 + w, 12 + i * 3), fill=(166, 188, 236, 255))
        for i, h in enumerate((5, 9, 7, 12)):
            d.rectangle((24 + i * 3, 21 - h, 25 + i * 3, 21), fill=((250, 196, 92), (112, 206, 180))[i % 2] + (255,))
    return im


def podium():
    im, d = new(18, 25)
    block(d, 3, 7, 14, 23, WOOD, 0)
    d.rectangle((5, 12, 12, 20), fill=shade(WOOD, .98), outline=shade(WOOD, .62))
    d.rectangle((1, 22, 16, 24), fill=shade(WOOD, .7), outline=OUT)
    d.polygon([(1, 9), (3, 3), (14, 3), (16, 9)], fill=shade(WOOD, 1.16), outline=OUT)
    d.rectangle((5, 5, 11, 7), fill=(250, 250, 252, 255))
    d.line((13, 4, 13, 0), fill=OUT)
    d.rectangle((12, 0, 14, 1), fill=OUT)
    return im


def divider(c):
    """A folding screen with three panels."""
    im, d = new(40, 29)
    for i in range(3):
        x, y = 1 + i * 13, 1 + (i % 2) * 2
        d.rectangle((x, y, x + 12, y + 24), fill=shade(WOOD, .92), outline=OUT)
        d.rectangle((x + 2, y + 2, x + 10, y + 21), fill=shade(c, 1.08 if i % 2 else .96), outline=shade(WOOD, .62))
        d.line((x + 6, y + 3, x + 6, y + 20), fill=shade(c, .86))
        d.line((x + 3, y + 11, x + 9, y + 11), fill=shade(c, .86))
        for fx in (x, x + 11):
            d.rectangle((fx, y + 24, fx + 1, y + 25), fill=OUT)
    return im


def cubicle_wall(c):
    im, d = new(48, 24)
    block(d, 0, 0, 47, 21, METAL, 2)
    for x in (2, 25):
        d.rectangle((x, 5, x + 20, 18), fill=shade(c, 1), outline=shade(c, .74))
        for y in range(7, 18, 3):
            for k in range(x + 2 + y % 2, x + 20, 3):
                d.point((k, y), fill=shade(c, .88))
    for x in (1, 23, 45):
        d.rectangle((x, 21, x + 1, 23), fill=OUT)
    return im


def cubicle_side(c):
    im, d = new(6, 48)
    d.rectangle((0, 0, 5, 45), fill=shade(METAL, 1.12), outline=OUT)
    d.line((2, 2, 2, 27), fill=shade(METAL, 1.3))
    d.rectangle((1, 28, 4, 44), fill=shade(c, .92))
    d.line((1, 27, 4, 27), fill=OUT)
    d.rectangle((1, 46, 4, 47), fill=OUT)
    return im


def filing_cabinet(c):
    im, d = new(16, 26)
    block(d, 0, 0, 15, 24, c, 4)
    for y in (6, 12, 18):
        d.rectangle((2, y, 13, y + 5), fill=shade(c, .96), outline=shade(c, .58))
        d.line((6, y + 2, 9, y + 2), fill=OUT)
        d.point((4, y + 2), fill=(250, 250, 252, 255))
    d.line((1, 25, 14, 25), fill=OUT)
    return im


def bin_(c):
    im, d = new(11, 14)
    d.polygon([(1, 3), (9, 3), (8, 13), (2, 13)], fill=shade(c, .92), outline=OUT)
    for x in (4, 6):
        d.line((x, 5, x, 11), fill=shade(c, .7))
    d.rounded_rectangle((0, 1, 10, 5), 1, fill=shade(c, 1.15), outline=OUT)
    d.line((2, 3, 8, 3), fill=(52, 54, 70, 255))
    d.rectangle((5, 0, 7, 2), fill=(246, 246, 250, 255), outline=(196, 198, 210, 255))
    return im


# ---------------------------------------------------------------- seats
def feet(d, y, *xs):
    for x in xs:
        d.rectangle((x, y, x + 1, y + 1), fill=OUT)


def armchair(c, way):
    im, d = new(16, 32)
    if way == 'down':
        soft(d, (1, 8, 14, 20), c, 4)
        d.rectangle((3, 18, 12, 24), fill=shade(c, 1.12), outline=shade(c, .66))
        d.rectangle((3, 24, 12, 27), fill=shade(c, .8), outline=OUT)
        soft(d, (0, 15, 3, 27), c, 1)
        soft(d, (12, 15, 15, 27), c, 1)
        feet(d, 28, 1, 13)
    elif way == 'up':
        soft(d, (0, 15, 3, 27), c, 1)
        soft(d, (12, 15, 15, 27), c, 1)
        soft(d, (1, 12, 14, 27), shade(c, .94), 4)
        d.line((4, 19, 11, 19), fill=shade(c, .76))
        feet(d, 28, 1, 13)
    else:
        soft(d, (9, 8, 14, 25), c, 3)
        d.rectangle((1, 17, 10, 22), fill=shade(c, 1.12), outline=OUT)
        d.rectangle((1, 20, 13, 27), fill=shade(c, .84), outline=OUT)
        soft(d, (1, 16, 11, 20), c, 1)
        feet(d, 28, 2, 12)
    return im


def gaming_chair(c, way):
    im, d = new(16, 32)
    base = lambda: (d.rectangle((7, 24, 8, 27), fill=shade(METAL, .8)), d.rectangle((3, 27, 12, 28), fill=OUT), feet(d, 29, 2, 7, 12))
    black = (64, 66, 84)
    if way == 'down':
        base()
        d.rounded_rectangle((3, 5, 12, 20), 3, fill=shade(black, 1), outline=OUT)
        d.line((4, 8, 4, 18), fill=shade(c, 1.1), width=2)
        d.line((10, 8, 10, 18), fill=shade(c, 1.1), width=2)
        d.rectangle((6, 7, 9, 9), fill=shade(c, 1.15))
        d.rounded_rectangle((2, 18, 13, 24), 2, fill=shade(black, 1.25), outline=OUT)
        d.line((3, 22, 12, 22), fill=shade(c, 1))
        for x in (0, 13):
            d.rectangle((x, 16, x + 2, 18), fill=shade(black, 1.3), outline=OUT)
    elif way == 'up':
        base()
        d.rounded_rectangle((2, 11, 13, 24), 3, fill=shade(black, 1.1), outline=OUT)
        d.line((4, 13, 7, 21), fill=shade(c, 1.1), width=1)
        d.line((11, 13, 8, 21), fill=shade(c, 1.1), width=1)
        d.line((5, 13, 7, 18), fill=shade(c, .85))
        d.line((10, 13, 8, 18), fill=shade(c, .85))
    else:
        base()
        d.polygon([(10, 6), (13, 6), (13, 22), (9, 22)], fill=shade(black, 1.1), outline=OUT)
        d.line((11, 8, 11, 20), fill=shade(c, 1.1))
        d.rounded_rectangle((2, 19, 12, 24), 2, fill=shade(black, 1.25), outline=OUT)
        d.line((3, 22, 11, 22), fill=shade(c, 1))
        d.rectangle((3, 15, 9, 16), fill=shade(black, 1.3), outline=OUT)
    return im


def booth(c, way, end):
    """Half of a diner booth: a padded bench with a high back and a white stripe."""
    im, d = new(16, 32)
    left, right = (0, 16) if end == 'l' else (-1, 15)
    white = (244, 240, 236, 255)
    if way == 'down':
        d.rectangle((left, 4, right, 19), fill=shade(c, 1), outline=OUT)
        d.rectangle((left + 1, 5, right - 1, 6), fill=white)
        for x in range(3, 16, 4):
            d.line((x, 8, x, 17), fill=shade(c, .8))
            d.line((x + 1, 8, x + 1, 17), fill=shade(c, 1.14))
        d.rectangle((left, 18, right, 24), fill=shade(c, 1.12), outline=OUT)
        d.line((left + 1, 19, right - 1, 19), fill=shade(c, 1.26))
        d.rectangle((left, 24, right, 29), fill=shade(METAL, 1.05), outline=OUT)
        d.line((left + 1, 26, right - 1, 26), fill=shade(METAL, .8))
    else:
        d.rectangle((left, 12, right, 29), fill=shade(c, .92), outline=OUT)
        d.rectangle((left + 1, 13, right - 1, 14), fill=white)
        d.rectangle((left + 1, 25, right - 1, 28), fill=shade(METAL, 1.05))
        d.line((left + 1, 24, right - 1, 24), fill=OUT)
        for x in range(3, 16, 4):
            d.line((x, 16, x, 23), fill=shade(c, .76))
    return im


def picnic_bench(c, end):
    im, d = new(16, 32)
    left, right = (0, 16) if end == 'l' else (-1, 15)
    x = 3 if end == 'l' else 11
    d.rectangle((x, 24, x + 1, 28), fill=shade(c, .6), outline=OUT)
    d.rectangle((left, 19, right, 25), fill=shade(c, 1.04), outline=OUT)
    d.line((left + 1, 22, right - 1, 22), fill=shade(c, .74))
    d.line((left + 1, 20, right - 1, 20), fill=shade(c, 1.18))
    return im


def picnic_table(c):
    im, d = new(38, 23)
    for x in (5, 29):
        d.polygon([(x, 16), (x + 3, 16), (x + 4, 22), (x - 1, 22)], fill=shade(c, .64), outline=OUT)
    d.rectangle((0, 0, 37, 18), fill=shade(c, 1.08), outline=OUT)
    for y in (4, 8, 12):
        d.line((1, y, 36, y), fill=shade(c, .76))
        d.line((1, y + 1, 36, y + 1), fill=shade(c, 1.2))
    d.rectangle((1, 16, 36, 17), fill=shade(c, .8))
    d.line((1, 15, 36, 15), fill=shade(c, .6))
    return im


def garden_chair(c, way):
    im, d = new(16, 32)
    if way == 'down':
        d.rounded_rectangle((2, 7, 13, 21), 3, fill=shade(c, 1.02), outline=OUT)
        for x in (5, 8, 11):
            d.line((x, 8, x, 19), fill=shade(c, .72))
        d.rectangle((2, 19, 13, 25), fill=shade(c, 1.1), outline=OUT)
        for y in (21, 23):
            d.line((3, y, 12, y), fill=shade(c, .76))
        for x in (0, 13):
            d.rectangle((x, 17, x + 2, 24), fill=shade(c, 1.16), outline=OUT)
            d.rectangle((x, 24, x + 2, 28), fill=shade(c, .72), outline=OUT)
    else:
        d.polygon([(10, 7), (13, 7), (13, 23), (8, 23)], fill=shade(c, .96), outline=OUT)
        d.line((11, 9, 10, 21), fill=shade(c, .72))
        d.polygon([(1, 20), (12, 22), (12, 25), (1, 23)], fill=shade(c, 1.1), outline=OUT)
        d.rectangle((1, 16, 11, 18), fill=shade(c, 1.16), outline=OUT)
        for x in (2, 11):
            d.rectangle((x, 24 if x == 2 else 25, x + 1, 28), fill=shade(c, .72), outline=OUT)
        d.line((3, 19, 3, 20), fill=OUT)
    return im


# ---------------------------------------------------------------- lounge
def fireplace():
    im, d = new(42, 38)
    brick, stone = (182, 96, 82), (214, 206, 200)
    d.rectangle((3, 5, 38, 35), fill=shade(brick, 1), outline=OUT)
    for r, y in enumerate(range(9, 35, 4)):
        d.line((4, y, 37, y), fill=shade(brick, .74))
        for x in range(8 + (r % 2) * 4, 38, 8):
            d.line((x, y - 3, x, y), fill=shade(brick, .74))
    d.rectangle((0, 0, 41, 6), fill=shade(stone, 1), outline=OUT)
    d.line((1, 1, 40, 1), fill=shade(stone, 1.14))
    d.line((1, 5, 40, 5), fill=shade(stone, .74))
    d.rounded_rectangle((10, 14, 31, 36), 6, fill=(48, 42, 54, 255), outline=OUT)
    d.rectangle((10, 26, 31, 35), fill=(48, 42, 54, 255))
    d.rectangle((14, 31, 27, 33), fill=(124, 82, 60, 255), outline=(78, 52, 44, 255))
    flame(d, 20.5, 32, 1.25)
    d.rectangle((6, 35, 35, 37), fill=shade(stone, .9), outline=OUT)
    return im


def floor_lamp(c):
    im, d = new(15, 37)
    d.rectangle((7, 11, 7, 34), fill=OUT)
    d.ellipse((3, 33, 11, 36), fill=shade(METAL, .8), outline=OUT)
    d.polygon([(4, 1), (10, 1), (14, 11), (0, 11)], fill=shade(c, 1.06), outline=OUT)
    d.line((5, 3, 3, 9), fill=shade(c, 1.24))
    d.line((2, 10, 12, 10), fill=(255, 240, 186, 255))
    return im


def fish_tank():
    im, d = new(34, 32)
    block(d, 1, 17, 32, 30, WOOD, 0)
    d.line((16, 21, 16, 29), fill=shade(WOOD, .6))
    for x in (13, 19):
        d.point((x, 25), fill=OUT)
    d.rectangle((0, 0, 33, 20), fill=(96, 184, 224, 255), outline=OUT)
    d.rectangle((1, 1, 32, 3), fill=shade(DARK, 1.1))
    d.line((1, 4, 32, 4), fill=(190, 232, 246, 255))
    d.rectangle((1, 17, 32, 19), fill=(226, 200, 142, 255))
    for x, h in ((4, 8), (6, 5), (27, 10), (29, 6)):
        for k in range(h):
            d.point((x + (k // 2) % 2, 16 - k), fill=(62, 158, 104, 255))
    for x, y, c, f in ((10, 8, (244, 142, 62), 1), (20, 11, (250, 214, 92), -1), (15, 14, (238, 104, 134), 1)):
        d.rectangle((x, y, x + 3, y + 1), fill=c + (255,))
        d.point((x - 1 if f > 0 else x + 4, y), fill=c + (255,))
        d.point((x - 1 if f > 0 else x + 4, y + 1), fill=c + (255,))
        d.point((x + 3 if f > 0 else x, y), fill=OUT)
    for x, y in ((23, 6), (24, 8), (13, 6)):
        d.point((x, y), fill=(224, 246, 252, 255))
    feet(d, 30, 2, 30)
    return im


def piano(c):
    im, d = new(44, 33)
    block(d, 1, 0, 42, 18, c, 4)
    d.rectangle((14, 7, 29, 13), fill=(250, 250, 246, 255), outline=OUT)
    for y in (9, 11):
        d.line((16, y, 21, y), fill=(150, 152, 164, 255))
        d.line((23, y, 27, y), fill=(150, 152, 164, 255))
    d.rectangle((0, 16, 43, 23), fill=shade(c, 1), outline=OUT)
    d.rectangle((3, 17, 40, 21), fill=(250, 250, 246, 255))
    for x in range(5, 40, 2):
        d.line((x, 17, x, 21), fill=(206, 206, 216, 255))
        if (x // 2) % 7 not in (2, 6):
            d.line((x, 17, x, 19), fill=OUT)
    d.rectangle((4, 23, 39, 30), fill=shade(c, .7), outline=OUT)
    for x in (1, 40):
        d.rectangle((x, 23, x + 2, 31), fill=shade(c, .9), outline=OUT)
    for x in (20, 23):
        d.rectangle((x, 30, x + 1, 31), fill=(232, 190, 92, 255))
    return im


def guitar(c):
    im, d = new(16, 31)
    d.line((3, 29, 7, 21), fill=OUT)
    d.line((12, 29, 8, 21), fill=OUT)
    d.rectangle((6, 0, 9, 4), fill=shade(WOOD, .62), outline=OUT)
    d.rectangle((7, 4, 8, 15), fill=shade(WOOD, .72))
    d.line((6, 4, 6, 14), fill=OUT)
    d.line((9, 4, 9, 14), fill=OUT)
    d.ellipse((3, 12, 12, 20), fill=shade(c, 1.05), outline=OUT)
    d.ellipse((1, 17, 14, 28), fill=shade(c, 1.05), outline=OUT)
    d.rectangle((4, 16, 11, 20), fill=shade(c, 1.05))
    d.ellipse((5, 16, 10, 21), fill=(60, 44, 48, 255))
    d.line((7, 14, 7, 24), fill=(240, 236, 226, 255))
    d.rectangle((5, 24, 10, 25), fill=shade(c, .55))
    d.point((4, 19), fill=shade(c, 1.3))
    d.point((3, 21), fill=shade(c, 1.3))
    return im


def jukebox():
    im, d = new(24, 34)
    red = (196, 70, 86)
    d.rounded_rectangle((0, 0, 23, 32), 10, fill=shade(red, 1), outline=OUT)
    d.rectangle((0, 14, 23, 32), fill=shade(red, 1), outline=None)
    d.line((0, 12, 0, 32), fill=OUT)
    d.line((23, 12, 23, 32), fill=OUT)
    d.line((0, 32, 23, 32), fill=OUT)
    d.arc((2, 2, 21, 22), 180, 360, fill=(252, 206, 98, 255), width=2)
    d.arc((4, 4, 19, 20), 180, 360, fill=(110, 214, 206, 255), width=1)
    d.rectangle((2, 13, 3, 29), fill=(252, 206, 98, 255))
    d.rectangle((20, 13, 21, 29), fill=(252, 206, 98, 255))
    d.rounded_rectangle((6, 6, 17, 15), 4, fill=(76, 92, 150, 255), outline=OUT)
    d.ellipse((8, 8, 15, 13), fill=(40, 42, 58, 255))
    d.rectangle((11, 10, 12, 11), fill=(244, 112, 112, 255))
    d.rectangle((6, 17, 17, 19), fill=(250, 246, 232, 255), outline=OUT)
    d.rectangle((6, 21, 17, 29), fill=(92, 50, 66, 255), outline=OUT)
    for x in range(8, 17, 2):
        d.line((x, 22, x, 28), fill=(224, 176, 96, 255))
    feet(d, 32, 2, 20)
    return im


def neon(kind):
    im, d = new(28, 22)
    d.rounded_rectangle((0, 0, 27, 21), 3, fill=(44, 42, 66, 255), outline=OUT)
    glow = {'heart': (255, 112, 168), 'star': (255, 220, 104), 'bolt': (104, 220, 255)}[kind]
    if kind == 'heart':
        pts = [(14, 17), (7, 10), (7, 6), (10, 4), (14, 7), (18, 4), (21, 6), (21, 10), (14, 17)]
    elif kind == 'star':
        pts = [(14 + math.cos(-math.pi / 2 + i * math.pi / 5) * (8.6 if i % 2 == 0 else 3.8), 11.5 + math.sin(-math.pi / 2 + i * math.pi / 5) * (8.6 if i % 2 == 0 else 3.8)) for i in range(11)]
    else:
        pts = [(16, 3), (9, 12), (13, 12), (11, 19), (19, 9), (14, 9), (16, 3)]
    d.line(pts, fill=shade(glow, .5), width=3)
    d.line(pts, fill=glow + (255,), width=1)
    return im


# ---------------------------------------------------------------- food
def mug(d, x, y, c):
    d.rectangle((x, y + 1, x + 5, y + 6), fill=shade(c, 1), outline=OUT)
    d.rectangle((x + 1, y + 2, x + 4, y + 2), fill=(112, 74, 58, 255))
    d.line((x + 1, y + 4, x + 1, y + 5), fill=shade(c, 1.15))
    d.rectangle((x + 6, y + 3, x + 7, y + 5), outline=OUT)


def cups():
    im, d = new(18, 13)
    mug(d, 0, 0, (246, 246, 250))
    mug(d, 9, 5, (236, 118, 104))
    return im


def fruit_bowl():
    im, d = new(17, 14)
    for x, y, c in ((2, 3, (232, 84, 78)), (9, 3, (250, 172, 72)), (5, 0, (142, 200, 88)), (6, 4, (232, 84, 78))):
        d.ellipse((x, y, x + 5, y + 5), fill=c + (255,), outline=shade(c, .58))
        d.point((x + 2, y + 1), fill=shade(c, 1.35))
    d.arc((10, -2, 17, 7), 20, 110, fill=(250, 220, 96, 255), width=2)
    d.chord((0, 0, 16, 13), 10, 170, fill=(116, 162, 214, 255), outline=OUT)
    d.line((2, 8, 14, 8), fill=(172, 206, 240, 255))
    return im


def pizza():
    im, d = new(24, 20)
    d.rectangle((0, 1, 23, 19), fill=(226, 196, 156, 255), outline=OUT)
    d.line((1, 18, 22, 18), fill=(184, 150, 112, 255))
    d.ellipse((3, 2, 20, 17), fill=(222, 160, 84, 255), outline=(150, 96, 56, 255))
    d.ellipse((5, 4, 18, 15), fill=(250, 210, 104, 255))
    for x, y in ((8, 6), (13, 5), (15, 10), (7, 11), (11, 12), (11, 8)):
        d.rectangle((x, y, x + 1, y + 1), fill=(210, 72, 62, 255))
    for x, y in ((10, 6), (14, 8), (9, 10)):
        d.point((x, y), fill=(86, 158, 86, 255))
    d.line((12, 4, 12, 15), fill=(214, 150, 78, 255))
    d.line((5, 10, 18, 10), fill=(214, 150, 78, 255))
    return im


def cake():
    im, d = new(20, 20)
    d.ellipse((0, 12, 19, 19), fill=(238, 240, 246, 255), outline=OUT)
    d.rectangle((3, 8, 16, 15), fill=(240, 176, 120, 255))
    d.ellipse((3, 12, 16, 17), fill=(240, 176, 120, 255), outline=OUT)
    d.rectangle((4, 9, 15, 14), fill=(240, 176, 120, 255))
    d.line((3, 8, 3, 15), fill=OUT)
    d.line((16, 8, 16, 15), fill=OUT)
    d.line((4, 12, 15, 12), fill=(250, 246, 240, 255))
    d.ellipse((3, 5, 16, 10), fill=(250, 158, 188, 255), outline=OUT)
    for x in (5, 8, 11, 14):
        d.line((x, 9, x, 11), fill=(250, 158, 188, 255))
    for x, c in ((6, (108, 190, 236)), (10, (250, 220, 104)), (13, (142, 208, 120))):
        d.line((x, 3, x, 7), fill=c + (255,))
        d.point((x, 2), fill=(255, 158, 60, 255))
        d.point((x, 1), fill=(255, 226, 130, 255))
    return im


# ---------------------------------------------------------------- outdoors
STONE = (184, 190, 200)


def fountain():
    im, d = new(48, 46)
    water, light = (92, 176, 222, 255), (186, 228, 246, 255)
    d.ellipse((0, 18, 47, 45), fill=shade(STONE, .78), outline=OUT)
    d.ellipse((0, 14, 47, 40), fill=shade(STONE, 1.08), outline=OUT)
    d.ellipse((4, 17, 43, 37), fill=water, outline=shade(STONE, .6))
    for k in range(10):
        a = k / 10 * math.tau
        x, y = 23.5 + math.cos(a) * 21.8, 27 + math.sin(a) * 11.4
        d.line((x, y - 1, x, y + 1), fill=shade(STONE, .72))
    d.arc((9, 20, 38, 34), 200, 330, fill=light)
    d.arc((13, 22, 34, 33), 20, 150, fill=light)
    d.rectangle((21, 14, 26, 29), fill=shade(STONE, .9), outline=OUT)
    d.ellipse((18, 26, 29, 31), fill=shade(STONE, .9), outline=OUT)
    d.chord((12, 5, 35, 19), 0, 180, fill=shade(STONE, .88), outline=OUT)
    d.ellipse((12, 9, 35, 15), fill=shade(STONE, 1.1), outline=OUT)
    d.ellipse((15, 10, 32, 14), fill=water)
    d.rectangle((22, 3, 25, 11), fill=light)
    d.rectangle((23, 1, 24, 4), fill=(236, 250, 255, 255))
    for s in (-1, 1):
        d.line((23.5 + s * 2, 3, 23.5 + s * 5, 6), fill=light)
        d.line((23.5 + s * 5, 6, 23.5 + s * 6, 11), fill=light)
        for y in range(15, 26, 2):
            d.line((23.5 + s * 10.5, y, 23.5 + s * 10.5, y), fill=light)
            d.line((23.5 + s * 7.5, y + 1, 23.5 + s * 7.5, y + 1), fill=light)
        d.ellipse((23.5 + s * 9 - 3, 25, 23.5 + s * 9 + 3, 28), outline=(236, 250, 255, 255))
    return im


def campfire():
    im, d = new(26, 23)
    d.ellipse((2, 11, 23, 21), fill=(96, 84, 82, 255))
    d.line((7, 18, 18, 13), fill=OUT, width=4)
    d.line((8, 18, 17, 14), fill=(150, 100, 70, 255), width=2)
    d.line((18, 18, 7, 13), fill=OUT, width=4)
    d.line((17, 18, 8, 14), fill=(168, 114, 80, 255), width=2)
    flame(d, 12.5, 17, 1.4)
    for k in range(12):
        a = k / 12 * math.tau
        x, y = 12.5 + math.cos(a) * 10.4, 16 + math.sin(a) * 4.8
        if math.sin(a) > -.4 or abs(math.cos(a)) > .5:
            g = (150, 172, 162)[k % 3]
            d.ellipse((x - 2.2, y - 1.8, x + 2.2, y + 1.8), fill=(g, g + 4, g + 12, 255), outline=(78, 86, 100, 255))
    return im


def tent(c):
    im, d = new(52, 40)
    d.ellipse((1, 32, 50, 39), fill=(150, 190, 152, 255))
    d.polygon([(18, 2), (36, 2), (50, 34), (32, 36)], fill=shade(c, .82), outline=OUT)
    d.line((24, 3, 40, 34), fill=shade(c, .7))
    d.line((30, 3, 45, 34), fill=shade(c, .7))
    d.polygon([(18, 2), (32, 36), (3, 36)], fill=shade(c, 1.08), outline=OUT)
    d.line((17, 5, 5, 34), fill=shade(c, 1.28))
    d.polygon([(18, 11), (26, 36), (12, 36)], fill=(58, 50, 66, 255), outline=OUT)
    d.polygon([(18, 11), (15, 26), (9, 36), (12, 36)], fill=shade(c, 1.24), outline=OUT)
    d.line((17, 0, 19, 0), fill=OUT)
    d.line((18, 0, 18, 2), fill=OUT)
    for x0, x1 in ((3, 0), (50, 51)):
        d.line((x0, 34, x1, 38), fill=OUT)
    return im


def barbecue():
    im, d = new(24, 30)
    for x0, x1 in ((7, 4), (16, 19)):
        d.line((x0, 16, x1, 28), fill=OUT, width=2)
    d.line((6, 23, 17, 23), fill=shade(METAL, .8))
    d.ellipse((2, 26, 6, 29), fill=shade(DARK, .8), outline=OUT)
    d.ellipse((17, 26, 21, 29), fill=shade(DARK, .8), outline=OUT)
    d.chord((1, 1, 22, 21), 0, 180, fill=(196, 70, 74, 255), outline=OUT)
    d.line((5, 15, 9, 18), fill=(232, 116, 110, 255))
    d.ellipse((1, 6, 22, 15), fill=shade(DARK, .78), outline=OUT)
    for x in range(5, 20, 3):
        d.line((x, 8, x, 13), fill=shade(METAL, .92))
    for x, y in ((6, 8), (12, 10)):
        d.rounded_rectangle((x, y, x + 5, y + 2), 1, fill=(190, 104, 66, 255), outline=(112, 58, 48, 255))
    for x, y in ((9, 4), (10, 2), (15, 4), (14, 1)):
        d.point((x, y), fill=(214, 218, 228, 255))
    return im


def umbrella(c):
    im, d = new(44, 46)
    white = (250, 246, 238)
    d.ellipse((16, 40, 27, 45), fill=(226, 206, 152, 255), outline=(170, 146, 100, 255))
    d.rectangle((21, 16, 22, 42), fill=(238, 234, 226, 255), outline=OUT)
    top = (21.5, 2)
    edge = [(1, 19), (8, 24), (17, 26), (26, 26), (35, 24), (42, 19)]
    # The far half first, then stripes from the tip to the rim.
    d.pieslice((1, 2, 42, 36), 180, 360, fill=shade(c, 1), outline=OUT)
    for i in range(5):
        d.polygon([top, edge[i], edge[i + 1]], fill=shade(c if i % 2 == 0 else white, 1.04 if i < 3 else .9), outline=None)
    for i in range(6):
        d.line((top, edge[i]), fill=shade(c, .66))
    d.line(edge, fill=OUT)
    d.line((21, 0, 22, 2), fill=OUT)
    return im


def palm_tree():
    im, d = new(56, 64)
    bark = (176, 130, 92)
    d.ellipse((17, 56, 37, 63), fill=(120, 178, 128, 255))
    for i in range(36):
        x = 26 + math.sin(i / 36 * 1.6) * 3.4
        y = 59 - i
        w = 3.2 - i * .035
        d.rectangle((x - w - 1, y, x + w + 1, y), fill=OUT)
        d.rectangle((x - w, y, x + w, y), fill=shade(bark, .74 if i % 4 == 0 else 1.05))
        d.point((x + w, y), fill=shade(bark, .7))
    cx, cy = 29, 23
    leaf = (86, 178, 98)
    for ang, length in ((200, 25), (340, 25), (165, 24), (15, 24), (225, 22), (315, 22), (145, 19), (35, 19), (265, 17)):
        a = math.radians(ang)
        pts = []
        for k in range(13):
            t = k / 12
            pts.append((cx + math.cos(a) * length * t, cy + math.sin(a) * length * .62 * t + 13 * t * t - 3 * math.sin(t * 3.1)))
        for off, f, w in ((0, None, 7), (0, .8, 5), (-1, 1.12, 2)):
            for k in range(12):
                t = k / 12
                ww = max(1, round(w * (1 - abs(t - .4) * 1.15)))
                d.line((pts[k][0], pts[k][1] + off, pts[k + 1][0], pts[k + 1][1] + off), fill=(38, 82, 66, 255) if f is None else shade(leaf, f), width=ww)
    for x, y in ((26, 25), (30, 26), (28, 28)):
        d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(134, 92, 66, 255), outline=(78, 52, 46, 255))
    return im


def stepping_stones():
    im, d = new(48, 15)
    for x, y, w, h in ((1, 4, 13, 8), (17, 1, 13, 8), (33, 5, 13, 8)):
        d.ellipse((x, y + 1, x + w, y + h + 1), fill=(120, 150, 128, 255))
        d.ellipse((x, y, x + w, y + h), fill=shade(STONE, 1.02), outline=(122, 132, 142, 255))
        d.line((x + 4, y + 2, x + 8, y + 2), fill=shade(STONE, 1.2))
        d.point((x + 8, y + 5), fill=shade(STONE, .8))
    return im


def stump():
    im, d = new(22, 18)
    bark = (142, 98, 70)
    d.ellipse((0, 11, 21, 17), fill=(120, 178, 128, 255))
    d.polygon([(4, 5), (17, 5), (18, 13), (20, 15), (1, 15), (3, 13)], fill=shade(bark, .95), outline=OUT)
    for x in (7, 11, 14):
        d.line((x, 10, x, 14), fill=shade(bark, .7))
    d.ellipse((3, 0, 18, 9), fill=(224, 184, 132, 255), outline=OUT)
    d.ellipse((6, 2, 15, 7), outline=(182, 136, 92, 255))
    d.rectangle((10, 4, 11, 5), fill=(182, 136, 92, 255))
    return im


# ---------------------------------------------------------------- fun
def pixels(rows, colours):
    im, _ = new(max(len(r) for r in rows), len(rows))
    px = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in colours:
                px[x, y] = colours[ch]
    return im


CAT = [
    '..#...#.......',
    '.#a#.#a#......',
    '.#aa#aa#......',
    '#aaaaaaa#.....',
    '#aeaaaea#..##.',
    '#aaapaaa#.#aa#',
    '.#awwwa#..#ba#',
    '..#aaa####.#a#',
    '.#aaaaaaab##a#',
    '.#awwaaaaba#a#',
    '.#awwaaabaaaa#',
    '.#aawaaaaaaa#.',
    '.#a#a#aaaaa#..',
    '.#w#w##www##..',
    '..#.#..###....',
]

DOG = [
    '..####........',
    '.#aaaa#.......',
    '#baaaab#......',
    '#baeaeab#.....',
    '#baaaaab#.....',
    '#bawnwab#.....',
    '.#awwwa#....#.',
    '..#wrw#....#a#',
    '..#cccc##..#a#',
    '..#awyaaa##a#.',
    '..#awwaaaaaa#.',
    '..#awwaaaaaa#.',
    '..#aaaaaabaa#.',
    '..#a#a#aabba#.',
    '..#a#a#aaaaa#.',
    '..#w#w##wwww#.',
    '...#.#..####..',
]

DUCK = [
    '...###.......',
    '..#www#......',
    '..#wew#......',
    '.oowww#......',
    '.oo#ww#...##.',
    '...#www###w#.',
    '..#wwwwwwww#.',
    '..#wwwgggw#..',
    '..#wwwwggw#..',
    '...#wwwww#...',
    '....#####....',
    '.....o.o.....',
]


def animal(rows, main, dark, extra=None):
    return pixels(rows, {'#': OUT, 'a': main + (255,), 'b': dark + (255,), 'w': (250, 246, 240, 255), 'e': (44, 44, 60, 255), 'p': (240, 146, 160, 255),
                         'n': (44, 44, 60, 255), 'r': (238, 120, 134, 255), 'c': (214, 72, 82, 255), 'y': (250, 206, 92, 255), 'o': (246, 158, 62, 255),
                         'g': (214, 212, 216, 255), **(extra or {})})


def ducks():
    im, _ = new(30, 15)
    im.alpha_composite(animal(DUCK, (0, 0, 0), (0, 0, 0)), (0, 0))
    small = ['.##...', '#ye#..', 'oyy#.#', '.#yyy#', '.#yyy#', '..###.', '..o.o.']
    for x, y in ((15, 7), (23, 8)):
        im.alpha_composite(pixels(small, {'#': (150, 116, 60, 255), 'y': (252, 222, 104, 255), 'e': (44, 44, 60, 255), 'o': (246, 158, 62, 255)}), (x, y))
    return im


def balloons(colours):
    im, d = new(27, 44)
    knot = (13, 40)
    spots = [(3, 9), (15, 7), (9, 1)]
    for x, y in spots:
        d.line((x + 4, y + 13, knot[0], knot[1]), fill=(112, 116, 136, 255))
    for (x, y), c in zip(spots, colours):
        d.polygon([(x + 4, y + 11), (x + 2, y + 14), (x + 6, y + 14)], fill=shade(c, .8), outline=OUT)
        d.ellipse((x, y, x + 9, y + 12), fill=shade(c, 1), outline=OUT)
        d.line((x + 2, y + 3, x + 2, y + 5), fill=shade(c, 1.45))
        d.point((x + 3, y + 2), fill=shade(c, 1.45))
    d.rectangle((10, 38, 16, 43), fill=(236, 190, 92, 255), outline=OUT)
    d.line((13, 39, 13, 42), fill=(214, 78, 84, 255))
    return im


def extras():
    f = {
        'screen-blank': projector_screen(False), 'screen-slides': projector_screen(True), 'podium': podium(),
        'fireplace': fireplace(), 'fish-tank': fish_tank(), 'jukebox': jukebox(),
        'cups': cups(), 'fruit-bowl': fruit_bowl(), 'pizza': pizza(), 'cake': cake(),
        'fountain': fountain(), 'campfire': campfire(), 'barbecue': barbecue(), 'palm-tree': palm_tree(),
        'stepping-stones': stepping_stones(), 'stump': stump(), 'ducks': ducks(),
    }
    C = COLOURS
    for c in ('teal', 'coral', 'slate'):
        f[f'divider-{c}'] = divider(C[c])
    for c in ('slate', 'blue', 'green', 'coral'):
        f[f'cubicle-{c}'], f[f'cubicle-side-{c}'] = cubicle_wall(C[c]), cubicle_side(C[c])
    for c in ('grey', 'teal', 'oak'):
        f[f'filing-{c}'] = filing_cabinet(C[c])
    for c in ('grey', 'blue', 'green'):
        f[f'bin-{c}'] = bin_(C[c])
    turned = {'armchair': (armchair, ('slate', 'coral', 'blue', 'teal', 'green', 'caramel'), 'dlu'), 'gaming': (gaming_chair, ('red', 'blue', 'green', 'purple'), 'dlu'),
              'gardenchair': (garden_chair, ('oak', 'white', 'teal'), 'dl')}
    for name, (draw, colours, ways) in turned.items():
        for c in colours:
            for way in ('down', 'left', 'up'):
                if way[0] in ways:
                    f[f'{name}-{c}-{way}'] = draw(C[c], way)
            f[f'{name}-{c}-right'] = ImageOps.mirror(f[f'{name}-{c}-left'])
    for c in ('red', 'teal', 'blue'):
        for way in ('down', 'up'):
            for end in 'lr':
                f[f'booth-{c}-{way}-{end}'] = booth(C[c], way, end)
    for c in ('oak', 'brown'):
        f[f'picnic-{c}'] = picnic_table(C[c])
        for end in 'lr':
            f[f'picnic-bench-{c}-{end}'] = picnic_bench(C[c], end)
    for c in ('yellow', 'coral', 'white'):
        f[f'floorlamp-{c}'] = floor_lamp(C[c])
    for c in ('dark', 'brown', 'white'):
        f[f'piano-{c}'] = piano(C[c])
    for c in ('oak', 'red', 'blue'):
        f[f'guitar-{c}'] = guitar(C[c])
    for k in ('heart', 'star', 'bolt'):
        f[f'neon-{k}'] = neon(k)
    for c in ('orange', 'green', 'blue'):
        f[f'tent-{c}'] = tent(C[c])
    for c in ('red', 'blue', 'yellow'):
        f[f'umbrella-{c}'] = umbrella(C[c])
    for c, main, dark in (('orange', (240, 164, 88), (206, 120, 60)), ('grey', (164, 168, 182), (120, 124, 142)), ('dark', (84, 82, 102), (62, 60, 78))):
        f[f'cat-{c}'] = animal(CAT, main, dark)
    for c, main, dark in (('tan', (226, 178, 118), (164, 110, 72)), ('brown', (156, 108, 82), (110, 74, 62)), ('white', (244, 240, 236), (104, 90, 96))):
        f[f'dog-{c}'] = animal(DOG, main, dark)
    f['balloons-bright'] = balloons([(236, 84, 88), (84, 150, 236), (250, 202, 84)])
    f['balloons-soft'] = balloons([(244, 164, 196), (156, 206, 240), (196, 178, 238)])
    return {name: double(im) for name, im in f.items()}


if __name__ == '__main__':  # A contact sheet, to look at while drawing.
    import sys

    sheet = Image.new('RGBA', (1000, 1000), (216, 238, 218, 255))
    x = y = row = 4
    for name, im in extras().items():
        if x + im.width > 990:
            x, y, row = 4, y + row + 6, 0
        sheet.alpha_composite(im, (x, y))
        x += im.width + 6
        row = max(row, im.height)
    sheet.crop((0, 0, 1000, y + row + 4)).save(sys.argv[1])
