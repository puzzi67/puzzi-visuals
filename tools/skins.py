#!/usr/bin/env python3
"""Каталог скинов: все рисуются здесь кодом, чужих картинок нет.
python3 tools/skins.py  ->  server/public/img/skins.png (сетка 20 в ряд по 64x64) , server/public/cat/N.png по одному и server/public/skins.json"""
import json, random, colorsys, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "server", "public")

def hx(s): return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
def mix(a, b, k): return tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3))
def hsv(h, s, v): return tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h % 1, max(0, min(1, s)), max(0, min(1, v))))
def shade(c, k):
    """тёмное уводим в холод, светлое в тепло: так пиксели не выглядят плоскими"""
    h, s, v = colorsys.rgb_to_hsv(*[x / 255 for x in c])
    return hsv(h + (0.02 if k < 1 else -0.01) * abs(1 - k) * 2, s * (1 + (1 - k) * 0.35), v * k)
BLACK, WHITE = hx("16161a"), hx("f4f2ee")

class Skin:
    def __init__(s, slim, seed):
        s.im = Image.new("RGBA", (64, 64)); s.p = s.im.load(); s.slim = slim; s.r = random.Random(seed)
        a = 3 if slim else 4
        s.base = {"head": (0, 0, 8, 8, 8), "body": (16, 16, 8, 12, 4), "ra": (40, 16, a, 12, 4), "la": (32, 48, a, 12, 4), "rl": (0, 16, 4, 12, 4), "ll": (16, 48, 4, 12, 4)}
        s.over = {"head": (32, 0, 8, 8, 8), "body": (16, 32, 8, 12, 4), "ra": (40, 32, a, 12, 4), "la": (48, 48, a, 12, 4), "rl": (0, 32, 4, 12, 4), "ll": (0, 48, 4, 12, 4)}
    def face(s, part, f, o=False):
        u, v, w, h, d = (s.over if o else s.base)[part]
        return {"right": (u, v + d, d, h), "front": (u + d, v + d, w, h), "left": (u + d + w, v + d, d, h), "back": (u + 2 * d + w, v + d, w, h), "top": (u + d, v, w, d), "bottom": (u + d + w, v, w, d)}[f]
    def dot(s, part, f, x, y, c, o=False, n=0.05):
        X, Y, w, h = s.face(part, f, o)
        if x < 0: x += w
        if y < 0: y += h
        if 0 <= x < w and 0 <= y < h:
            s.p[X + x, Y + y] = (0, 0, 0, 0) if c is None else (*[min(255, (v + 2) // 4 * 4) for v in shade(c, 1 + s.r.choice((-n, 0, 0, n)) * .7)], 255)
    def fill(s, part, c, y0=0, y1=99, o=False, faces=("right", "front", "left", "back"), n=0.05, light=True):
        """полоса вокруг части тела: сверху светлее, к низу и к краям темнее"""
        for f in faces:
            _, _, w, h = s.face(part, f, o)
            for y in range(max(0, y0), min(h, y1)):
                for x in range(w):
                    k = 1.05 - 0.2 * y / h if light else 1
                    if light and x in (0, w - 1): k -= 0.05
                    if light and f in ("right", "left"): k -= 0.04
                    if light and f == "back": k -= 0.05
                    s.dot(part, f, x, y, shade(c, k), o, n)
    def cap(s, part, c, o=False, both=True):
        for f, k in (("top", 1.08), ("bottom", 0.72)) if both else (("top", 1.08),):
            _, _, w, h = s.face(part, f, o)
            for y in range(h):
                for x in range(w): s.dot(part, f, x, y, shade(c, k), o)
    def all(s, part, c, o=False, n=0.05): s.fill(part, c, o=o, n=n); s.cap(part, c, o)
    def art(s, part, f, x, y, rows, pal, o=False, n=0.03):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != "." and ch in pal: s.dot(part, f, x + i, y + j, pal[ch], o, n)

ARMS, LEGS = ("ra", "la"), ("rl", "ll")
TONES = [hx(x) for x in ("ffe0c8", "fbd3b4", "f3c09a", "e2a87c", "c68656", "a0643c", "7a4a2c", "5a3624")]
HAIR = [hx(x) for x in ("2a211d", "4a3024", "6e4527", "a36a35", "d9a955", "f0d58c", "c8502a", "8e2f2b", "eceaea", "5b5f6b")]
DYE = [hx(x) for x in ("ff7fb0", "7fc7ff", "b48cff", "7fe0b0", "ff6a5c", "4b6bff", "ffb25c", "3a3f52")]
EYES = [hx(x) for x in ("4a2f1f", "3f7fd6", "3fa35c", "7a5cd0", "30b0b8", "b0703a", "c23b46")]

# ---------- люди ----------
def body_skin(s, tone):
    for p in s.base: s.all(p, tone, n=0.02)
def eyes(s, col, kind, tone, blush=False, brow=None):
    F = ("head", "front")
    if kind == 0:   # классика: белок и зрачок
        for x, c in ((1, WHITE), (2, col), (5, col), (6, WHITE)): s.dot(*F, x, 4, c, n=0)
    elif kind == 1: # высокие с бликом
        for x, w in ((2, 1), (5, 6)):
            s.dot(*F, x, 4, shade(col, 0.55), n=0); s.dot(*F, x, 5, shade(col, 1.25), n=0); s.dot(*F, w, 4, WHITE, n=0); s.dot(*F, w, 5, WHITE, n=0)
    else:           # чёрные ресницы, широкий взгляд
        for x, w in ((2, 1), (5, 6)):
            s.dot(*F, x, 3, BLACK, n=0); s.dot(*F, w, 3, BLACK, n=0); s.dot(*F, x, 4, col, n=0); s.dot(*F, w, 4, WHITE, n=0); s.dot(*F, x, 5, shade(col, 1.3), n=0); s.dot(*F, w, 5, shade(tone, 0.92), n=0)
    if brow and kind == 0:
        for x in (1, 2, 5, 6): s.dot(*F, x, 3, brow)
    if blush:
        for x in (0, 1, 6, 7): s.dot(*F, x, 6 if kind else 5, mix(tone, hx("ff6a7a"), 0.35), n=0)
    for x in (3, 4): s.dot(*F, x, 6, shade(tone, 0.72), n=0)

# маски: чем ниже строка, тем ближе к подбородку; у боков правый край — к лицу
STYLES = {
    "short": (["########", "########", "##....##", "#......#"], ["########", "########", "#######.", "######..", "####....", "###....."], 6),
    "side": (["########", "########", "######.#", "####...#", "#......."], ["########", "########", "#######.", "######..", "#####..."], 5),
    "messy": (["########", "########", "#.##.###", "#..#..##", "#......."], ["########", "########", "########", "######.#", "####.#..", "#.#....."], 6),
    "curl": (["########", "########", "########", "#.#..#.#", "#......#"], ["########", "########", "########", "########", "######..", "#####..."], 7),
    "mohawk": (["..####..", "..####..", "...##..."], ["........"], 0),
    "buzz": (["########", "########"], ["########", "########", "######..", "#####..."], 4),
    "long": (["########", "########", "##.##.##", "#......#", "#......#", "#......#", "#......#", "#......#"], ["########"] * 4 + ["#######."] * 4, 8),
    "bangs": (["########", "########", "########", "#.####.#", "#......#", "#......#", "#......#", "#......#"], ["########"] * 8, 8),
    "bob": (["########", "########", "#####.##", "###....#", "#......#", "#......#", "#......#"], ["########"] * 7, 7),
    "tails": (["########", "########", "##.##.##", "#......#"], ["########", "########", "########", "#######.", "####....", "###....."], 6),
}
def hair(s, style, c, volume=True):
    fr, sd, back = STYLES[style]
    hi, lo = shade(c, 1.22), shade(c, 0.78)
    col = [s.r.choice((c, c, hi, lo)) for _ in range(12)]  # пряди: у каждого столбца свой оттенок
    def tone(x, y): k = col[x % 12]; return mix(k, c, .6) if (y + x) % 4 == 0 else k
    for o in (False, True) if volume else (False,):
        if style == "mohawk":
            for y in range(8):
                for x in range(2, 6): s.dot("head", "top", x, y, tone(x, y), o)
            for y in range(6):
                for x in range(2, 6): s.dot("head", "back", x, y, tone(x, y), o)
        else:
            for y in range(8):
                for x in range(8): s.dot("head", "top", x, y, tone(x, y), o)
            for y in range(back):
                for x in range(8):
                    if not (o and y == back - 1 and x % 3 == 1): s.dot("head", "back", x, y, tone(x, y + 2), o)
        for j, row in enumerate(fr):
            for i, ch in enumerate(row):
                if ch == "#" and not (o and j == len(fr) - 1 and len(fr) < 6): s.dot("head", "front", i, j, tone(i, j + 1), o)
        for j, row in enumerate(sd):
            for i, ch in enumerate(row):
                if ch == "#" and not (o and j == len(sd) - 1): s.dot("head", "right", i, j, tone(i, j), o); s.dot("head", "left", 7 - i, j, tone(i, j + 3), o)
    if style in ("long", "bangs"):  # пряди на спине и плечах
        for y in range(6 if style == "long" else 4):
            for x in range(8 if y < 4 else 6): s.dot("body", "back", x + (y >= 4), y, tone(x, y), True)
        for y in range(3): s.dot("body", "front", 0, y, tone(0, y), True); s.dot("body", "front", 7, y, tone(1, y), True)
    if style == "tails":
        for f in ("right", "left"):
            for y in range(6):
                for x in range(1, 3): s.dot("body", f, x, y, tone(x, y), True)

def person(s, girl=False, dye=None):
    r = s.r; tone = r.choice(TONES[:6] if r.random() < .8 else TONES)
    body_skin(s, tone)
    c = r.choice(DYE) if (r.random() < (.45 if girl else .22) if dye is None else dye) else r.choice(HAIR[:3] if tone in TONES[5:] else HAIR)
    st = r.choice(("long", "bangs", "bob", "tails", "long", "bangs") if girl else ("short", "side", "messy", "curl", "short", "side", "messy", "buzz"))
    eyes(s, r.choice(EYES), r.choice((1, 2, 2)) if girl else r.choice((0, 0, 1)), tone, blush=girl or r.random() < .2, brow=shade(c, .7))
    hair(s, st, c)
    return tone, c

PRINTS = {
    "bolt": ["..#.", ".##.", "####", ".##.", ".#.."], "heart": ["#.#.", "####", "####", ".##."], "star": [".##.", "####", "####", "#..#"], "cross": [".##.", "####", ".##.", ".##."],
    "smile": ["#..#", "....", "#..#", ".##."], "eye": [".##.", "#oo#", ".##."], "drop": ["..#.", ".##.", "####", ".##."], "block": ["####", "#oo#", "#oo#", "####"], "arrow": [".##.", "####", ".##.", ".##."], "moon": [".##.", "##..", "##..", ".##."],
}
def prnt(s, c, c2=None, o=False, y=3, name=None): s.art("body", "front", 2, y, PRINTS[name or s.r.choice(list(PRINTS))], {"#": c, "o": c2 or shade(c, .6)}, o)
def shoes(s, c, sole=WHITE, h=2):
    for l in LEGS:
        s.fill(l, c, 12 - h, 11); s.fill(l, sole, 11, 12)
        for y in range(4):
            for x in range(4): s.dot(l, "bottom", x, y, shade(sole, .7))
def pants(s, c, h=10, cuff=None, over=True):
    s.fill("body", c, 10, 12)
    for l in LEGS:
        s.fill(l, c, 0, h); s.cap(l, c, both=False)
        s.dot(l, "front", 1, 4, shade(c, .82)); s.dot(l, "front", 2, 5, shade(c, .85)); s.dot(l, "back", 2, 4, shade(c, .8))
        if over: s.fill(l, cuff or shade(c, .9), h - 1, h + 1, o=True)
def belt(s, c, buckle):
    s.fill("body", c, 9, 10); s.dot("body", "front", 3, 9, buckle); s.dot("body", "front", 4, 9, buckle)
def top(s, c, sleeve=12, y1=10, sc=None):
    s.fill("body", c, 0, y1); s.cap("body", c, both=False)
    for a in ARMS: s.fill(a, sc or c, 0, sleeve); s.cap(a, sc or c, both=False)
def hands(s, tone, y=10):
    for a in ARMS: s.fill(a, tone, y, 12, n=.02); s.cap(a, tone); 
def neck(s, tone, deep=1):
    for y in range(deep):
        for x in range(3 - (deep > 1 and y == 0), 5 + (deep > 1 and y == 0)): s.dot("body", "front", x, y, tone)

NICE = [hx(x) for x in ("23242b", "f0efec", "c9343f", "2f6bdc", "2f8f5b", "7b4bd1", "f0a83a", "ef7fae", "37b3b8", "8a5a3c", "6f7785", "e2643a", "27406b", "b8d86b")]
def two(r):
    a = r.choice(NICE); return a, r.choice([c for c in NICE if sum(abs(c[i] - a[i]) for i in range(3)) > 190])
DARKS = [hx(x) for x in ("23252e", "2c3a55", "3b3f4a", "4a3a30", "5b6472", "1c1d22", "6b5a45")]

def hoodie(s, girl=False):
    t, _ = person(s, girl); a, b = two(s.r)
    top(s, a, 10); hands(s, t); pants(s, s.r.choice(DARKS)); shoes(s, s.r.choice((WHITE, BLACK, b)))
    s.fill("body", shade(a, .97), 0, 10, o=True)
    for x in range(1, 7): s.dot("body", "front", x, 7, shade(a, .78), True); s.dot("body", "front", x, 8, shade(a, .88), True)
    for x in (2, 5):
        for y in range(1, 4): s.dot("body", "front", x, y, WHITE if a != NICE[1] else BLACK, True)
    for x in (3, 4): s.dot("body", "front", x, 0, t, True)
    for y in range(3):
        for x in range(1, 7): s.dot("body", "back", x, y, shade(a, .8), True)
    if s.r.random() < .5: prnt(s, b, o=True, y=3)
    for m in ARMS: s.fill(m, shade(a, .85), 9, 10, o=True)
    if s.r.random() < .5:
        for m in ARMS: s.fill(m, b, 4, 6)
def jacket(s, girl=False):
    t, _ = person(s, girl); a, b = two(s.r); tee = s.r.choice((WHITE, BLACK, b))
    top(s, tee, 0); prnt(s, b if tee != b else a, y=4)
    sl = s.r.choice((a, b, WHITE)); 
    for m in ARMS: s.fill(m, sl, 0, 10); s.cap(m, sl, both=False); s.fill(m, sl, 0, 9, o=True); s.fill(m, a, 9, 10, o=True); s.fill(m, b, 8, 9, o=True)
    s.fill("body", a, 0, 10, o=True)
    for y in range(12):
        for x in range(2 if y else 3, 6 if y else 5): s.dot("body", "front", x, y, None, True)
    for x in (0, 1, 6, 7): s.dot("body", "front", x, 9, b, True)
    s.fill("body", b, 9, 10, o=True, faces=("right", "left", "back"))
    s.art("body", "back", 2, 3, s.r.choice(list(PRINTS.values())), {"#": b, "o": shade(b, .7)}, True)
    hands(s, t); neck(s, t); pants(s, s.r.choice(DARKS)); shoes(s, s.r.choice((WHITE, b, BLACK)))
def tee(s, girl=False):
    t, _ = person(s, girl); a, b = two(s.r)
    top(s, a, 4); neck(s, t); prnt(s, b)
    for m in ARMS: s.fill(m, shade(a, .9), 0, 4, o=True)
    if s.r.random() < .5: s.fill("ra", s.r.choice((BLACK, b)), 8, 9)
    pants(s, s.r.choice(DARKS), 10 if s.r.random() < .6 else 6)
    shoes(s, s.r.choice((WHITE, BLACK, b)))
def stripes(s, girl=False):
    t, _ = person(s, girl); a, b = two(s.r); top(s, a, 10)
    for y in range(1, 10, 3): s.fill("body", b, y, y + 1 + (y % 2)); [s.fill(m, b, y, y + 1 + (y % 2)) for m in ARMS]
    hands(s, t); neck(s, t); pants(s, s.r.choice(DARKS)); shoes(s, s.r.choice((WHITE, a, BLACK)))
def plaid(s, girl=False):
    t, _ = person(s, girl); a = s.r.choice([hx(x) for x in ("b8323a", "2f5fa8", "3a7a4c", "c8782c", "5b4a8a", "8a8d96")]); top(s, WHITE, 0)
    for o, part in ((True, "body"), (False, "ra"), (False, "la")):
        for f in ("right", "front", "left", "back"):
            _, _, w, h = s.face(part, f)
            for y in range(10):
                for x in range(w):
                    if part == "body" and f == "front" and 3 <= x <= 4: continue
                    s.dot(part, f, x, y, shade(a, .55 if x % 4 == 1 and y % 4 == 1 else .75 if x % 4 == 1 or y % 4 == 1 else 1.08), o)
    for m in ARMS: s.cap(m, a, both=False)
    hands(s, t); neck(s, t); pants(s, s.r.choice(DARKS)); shoes(s, s.r.choice((hx("6b4a30"), BLACK)), BLACK, 3)
def suit(s, girl=False):
    t, _ = person(s, girl, dye=False); a = s.r.choice([hx(x) for x in ("1f2027", "2a3550", "4b4f5b", "5a2530", "e8e6e0", "2f4a40", "6a5a48")]); tie = s.r.choice(NICE[2:9])
    top(s, WHITE if a != hx("e8e6e0") else BLACK, 11)
    s.fill("body", a, 0, 11, o=True); s.fill("body", a, 0, 11, faces=("right", "left", "back"))
    for m in ARMS: s.fill(m, a, 0, 10); s.cap(m, a, both=False)
    for y in range(5):
        for x in range(8):
            if abs(x - 3.5) < 2.6 - y * .5: s.dot("body", "front", x, y, None, True)
    for y in range(1, 6): s.dot("body", "front", 3, y, tie); s.dot("body", "front", 4, y, shade(tie, .85))
    for y in (6, 8): s.dot("body", "front", 4, y, shade(a, 1.6 if sum(a) < 300 else .6), True)
    s.dot("body", "front", 6, 3, tie, True)
    hands(s, t); pants(s, shade(a, .92), 11, over=False); shoes(s, BLACK, hx("0f0f12"))
def school(s, girl=True):
    t, _ = person(s, girl); a = s.r.choice((hx("2b3a66"), hx("5a2530"), hx("2f4a40"), hx("2a2a33"))); b = s.r.choice(NICE[2:9])
    top(s, WHITE, 10); hands(s, t)
    s.fill("body", a, 2, 10, o=True)
    for y in range(2, 5):
        for x in range(y - 1 + 1, 8 - y): s.dot("body", "front", x, y, None, True)
    for x in (2, 3, 4, 5): s.dot("body", "front", x, 1, b)
    for y in (2, 3): s.dot("body", "front", 3, y, b); s.dot("body", "front", 4, y, shade(b, .85))
    s.fill("body", shade(b, .7), 10, 12)
    for l in LEGS:
        s.fill(l, shade(b, .7), 0, 3, o=True); s.fill(l, shade(b, .95), 2, 3, o=True); s.fill(l, WHITE if s.r.random() < .5 else BLACK, 6, 10)
    shoes(s, hx("3a2620"), BLACK)
def dress(s, girl=True):
    t, h = person(s, True); a, b = two(s.r); top(s, a, 3); neck(s, t, 2)
    s.fill("body", b, 6, 7); s.fill("body", shade(a, .95), 7, 12); s.fill("body", a, 7, 12, o=True)
    for l in LEGS:
        s.fill(l, a, 0, 6, o=True); s.fill(l, shade(a, .85), 0, 5)
        for f in ("right", "front", "left", "back"):
            for x in range(4): s.dot(l, f, x, 5, b if x % 2 else shade(a, 1.15), True); s.dot(l, f, x, 6, b if x % 2 else None, True)
    for m in ARMS: s.fill(m, shade(a, 1.1), 0, 3, o=True)
    shoes(s, b, shade(b, .6))
    for x, y in ((1, 0), (2, 1), (1, 2), (3, 1), (2, 0)): s.dot("head", "right", x + 3, y, b, True)
def overall(s, girl=False):
    t, _ = person(s, girl); a, b = two(s.r); d = s.r.choice((hx("35568c"), hx("6b4a30"), hx("2c2f3a"), hx("c06a86")))
    top(s, a, 5); neck(s, t); pants(s, d)
    s.fill("body", d, 4, 12, o=True)
    for x in (1, 6):
        for y in range(4): s.dot("body", "front", x, y, d, True); s.dot("body", "back", x, y, d, True)
        s.dot("body", "front", x, 4, hx("f2c64a"), True)
    for x in range(2, 6): s.dot("body", "front", x, 6, shade(d, .7), True)
    shoes(s, s.r.choice((WHITE, hx("6b4a30"), b)))
def street(s, girl=False):
    hoodie(s, girl); c = s.r.choice((BLACK, NICE[2], NICE[3], NICE[4], WHITE, NICE[5]))  # кепка
    s.cap("head", c, True, False); s.fill("head", c, 0, 2, o=True)
    s.fill("head", shade(c, .7), 2, 3, o=True, faces=("front",)); s.dot("head", "front", 3, 0, WHITE if c != WHITE else BLACK, True); s.dot("head", "front", 4, 0, WHITE if c != WHITE else BLACK, True)
def headphones(s, girl=False):
    (jacket if s.r.random() < .5 else tee)(s, girl); c = s.r.choice(NICE)
    for x in range(8): s.dot("head", "top", x, 4, shade(c, .8), True)
    for f in ("right", "left"):
        for y in range(1, 6):
            for x in range(3, 6) if y > 2 else (4,): s.dot("head", f, x, y, c if y > 2 else shade(c, .8), True)
        s.dot("head", f, 4, 4, shade(c, 1.5 if sum(c) < 400 else .6), True)

# ---------- животные ----------
#          шерсть    живот     деталь    рисунок морды на капюшоне (строки 0-2), уши
ANIMALS = {
    "Лис": ("e07a34", "fbeedd", "3a2a24"), "Кот": ("8b8f9b", "eceaf0", "f09ab0"), "Чёрный кот": ("2a2a32", "44444f", "f0c04a"), "Панда": ("f2f1ee", "f2f1ee", "222228"),
    "Медведь": ("8a5a38", "cfa477", "3a2418"), "Зайка": ("f3eef0", "ffffff", "f5a3bb"), "Лягушка": ("62b14a", "cfe8a0", "2a3a20"), "Акула": ("5b86ab", "e8eef2", "26313d"),
    "Дракончик": ("56b08a", "f1e4a8", "e0683f"), "Тигр": ("ee9436", "fbeedd", "2a2220"), "Пингвин": ("2a3142", "f4f4f4", "f2a83a"), "Корова": ("f4f2ef", "f7c9c9", "2a2628"),
    "Волк": ("6c7484", "dfe3ea", "2a2e38"), "Уточка": ("f6d14a", "fae99a", "ef8a2f"), "Коала": ("9aa3b2", "e4e8ee", "4a4f5c"),
}
def animal(s, name, alt):
    fur, belly, d = (hx(x) for x in ANIMALS[name]); r = s.r
    if alt: h = r.uniform(-.5, .5) if alt > 2 else (alt - 1.5) * .09; f = colorsys.rgb_to_hsv(*[c / 255 for c in fur]); fur = hsv(f[0] + h, min(.75, f[1] + (.25 if alt > 2 else .04)), f[2] * (1.04 if alt == 1 else .94))
    tone = r.choice(TONES[:6]); body_skin(s, tone); eyes(s, r.choice(EYES), alt % 2, tone, blush=True); hair(s, r.choice(("side", "messy", "short")), r.choice(HAIR), False)
    for p in ("body", *ARMS, *LEGS): s.all(p, fur)
    s.fill("head", fur, o=True); s.cap("head", fur, True)
    for y in range(3, 8):  # вырез капюшона
        for x in range(1, 7): s.dot("head", "front", x, y, None, True)
    for y in range(2, 11):
        for x in range(2, 6):
            if not (y in (2, 10) and x in (2, 5)): s.dot("body", "front", x, y, belly)
    paw = d if name in ("Лис", "Панда", "Волк") else belly if name != "Чёрный кот" else fur
    for a in ARMS: s.fill(a, paw, 9, 12)
    for l in LEGS: s.fill(l, paw, 9, 12)
    H = lambda x, y, c: s.dot("head", "front", x, y, c, True)
    eye = d if name not in ("Чёрный кот",) else hx("f0c04a")
    H(1, 1, eye if name != "Кот" else BLACK); H(6, 1, eye if name != "Кот" else BLACK)
    for x in (3, 4): H(x, 2, d if name not in ("Лягушка",) else shade(fur, .7))
    if name in ("Кот", "Чёрный кот", "Лис", "Волк", "Тигр", "Медведь", "Коала", "Панда"):  # уши на верхушке и по бокам
        e = d if name in ("Панда", "Лис") else shade(fur, .85); inn = hx("f2a7b8") if "кот" in name.lower() or name == "Коала" else belly
        for x in (0, 1, 6, 7):
            for y in (3, 4): s.dot("head", "top", x, y, e if x in (0, 7) else inn, True)
        for f in ("right", "left"):
            for x in (3, 4): s.dot("head", f, x, 0, e, True)
            s.dot("head", f, 3, 1, inn, True)
    if name == "Зайка":
        for x in (1, 2, 5, 6):
            for y in range(7): s.dot("head", "top", x, y, d if x in (2, 5) and 1 <= y <= 5 else WHITE, True)
            for y in range(5): s.dot("head", "back", x, y, d if x in (2, 5) else WHITE, True)
    if name == "Панда":
        for a in ARMS: s.all(a, d)
        for l in LEGS: s.all(l, d)
        s.fill("body", d, 0, 3)
        for x in (0, 7): H(x, 1, d); H(x, 2, d)
    if name == "Тигр":
        for p in ("body", *ARMS, *LEGS):
            for f in ("right", "left", "back"):
                for y in range(1, 11, 3):
                    for x in range(0, 3): s.dot(p, f, x + (y % 2), y, d)
        for x in (2, 5): H(x, 0, d)
        for y in range(1, 8, 2):
            for f in ("right", "left"): s.dot("head", f, 1, y, d, True); s.dot("head", f, 2, y, d, True)
    if name == "Корова":
        for p in ("body", *ARMS, *LEGS):
            for f in ("right", "left", "back", "front"):
                x0, y0 = r.randrange(3), r.randrange(1, 9)
                for y in range(3):
                    for x in range(2): s.dot(p, f, x0 + x, y0 + y, d) if not (p == "body" and f == "front") else None
        for x, y in ((0, 0), (1, 0), (0, 1), (5, 0), (6, 0)): H(x, y, d)
        for x in (3, 4): H(x, 2, hx("f3a3a8"))
    if name in ("Дракончик", "Акула"):
        for y in range(8):
            for x in (3, 4): s.dot("head", "top", x, y, d if name == "Дракончик" else shade(fur, .75), True)
            for x in (3, 4): s.dot("head", "back", x, y, d if name == "Дракончик" and y % 3 < 2 else shade(fur, .75), True)
        for y in range(12):
            if y % 3 < 2: s.dot("body", "back", 3, y, d if name == "Дракончик" else shade(fur, .75), True); s.dot("body", "back", 4, y, d if name == "Дракончик" else shade(fur, .75), True)
        for x in range(1, 7):
            if x % 2 or name == "Акула": s.dot("head", "front", x, 3, WHITE if x % 2 else None, True)
    if name == "Лягушка":
        for x in (1, 2, 5, 6): H(x, 0, WHITE); H(x, 1, WHITE)
        H(2, 1, BLACK); H(5, 1, BLACK)
        for x in range(2, 6): H(x, 2, shade(fur, .6))
    if name in ("Уточка", "Пингвин"):
        for x in range(2, 6): H(x, 2, d); s.dot("head", "front", x, 3, shade(d, .85) if 2 < x < 5 else None, True)
        for l in LEGS: s.fill(l, d, 10, 12)

# ---------- фэнтези ----------
METAL = [hx(x) for x in ("aeb6c4", "d8b04a", "4a4f5e", "7f5a44", "7fb6c8", "8a3a44", "e6e3dc")]
def plates(s, p, m, y0, y1, o=True):
    s.fill(p, m, y0, y1, o=o, n=.08)
    for f in ("right", "front", "left", "back"):
        w = s.face(p, f, o)[2]
        for x in range(w): s.dot(p, f, x, y1 - 1, shade(m, .6), o); s.dot(p, f, x, y0, shade(m, 1.25), o)
def knight(s, i):
    r = s.r; m = METAL[i % len(METAL)]; c = r.choice(NICE[2:9]); g = hx("e0b84a") if m != METAL[1] else hx("8a3a44"); tone = r.choice(TONES[:6]); body_skin(s, tone); eyes(s, r.choice(EYES), 0, tone)
    chain = shade(m, .5)
    for p in ("body", *ARMS, *LEGS): s.all(p, chain, n=.14)
    open_ = i % 3 == 0
    if open_: hair(s, "short", r.choice(HAIR), False)
    s.fill("head", m, o=True, n=.08); s.cap("head", m, True, False)
    if open_:
        for y in range(2, 8):
            for x in range(1, 7): s.dot("head", "front", x, y, None, True)
        for y in (2, 3, 4): s.dot("head", "front", 3, y, m, True) if y < 4 else None
    else:
        for x in range(1, 7): s.dot("head", "front", x, 4, BLACK if x not in (3, 4) else g, True)
        for y in range(5, 8): s.dot("head", "front", 3, y, shade(m, .7), True); s.dot("head", "front", 4, y, shade(m, .8), True)
        for x in (1, 6): s.dot("head", "front", x, 6, BLACK, True)
        for x in (1, 2, 5, 6): s.dot("head", "front", x, 4, r.choice((BLACK, BLACK, shade(c, 1.2))), True) if i % 5 == 4 else None
    for x in range(8): s.dot("head", "front", x, 1, g, True)
    if i % 2:
        for y in range(8): s.dot("head", "top", 3, y, c, True); s.dot("head", "top", 4, y, c, True); s.dot("head", "back", 3, y, c, True); s.dot("head", "back", 4, y, c, True)
    plates(s, "body", m, 0, 8)
    if i % 2 == 0:  # накидка с гербом
        for y in range(1, 12):
            for x in range(2, 6): s.dot("body", "front", x, y, c, True); s.dot("body", "back", x, y, c, True)
        prnt(s, g, WHITE, True, 3)
    for a in ARMS: plates(s, a, m, 0, 4); plates(s, a, m, 7, 11); s.cap(a, m, True, False); s.dot(a, "front", 1, 1, g, True)
    belt(s, hx("5a3a26"), g)
    for l in LEGS: plates(s, l, m, 0, 3); plates(s, l, m, 5, 11); s.fill(l, shade(m, .8), 8, 12)
def wizard(s, i):
    r = s.r; t, h = person(s, i % 2 == 1, dye=i % 3 == 0); a = [hx(x) for x in ("3b2f7a", "1f4a7a", "6a2447", "24563f", "2a2a34", "e9e4d6", "7a4a1c")][i % 7]; g = r.choice((hx("e8c04a"), hx("c8d0e0"), hx("6fe0d8")))
    for p in ("body", *ARMS, *LEGS): s.all(p, a)
    hands(s, t); s.fill("body", a, 0, 12, o=True)
    for l in LEGS: s.fill(l, a, 0, 11, o=True); s.fill(l, g, 10, 11, o=True); s.fill(l, hx("3a2620"), 11, 12)
    for m in ARMS: s.fill(m, a, 0, 10, o=True); s.fill(m, g, 9, 10, o=True)
    for y in range(12): s.dot("body", "front", 3, y, g, True); s.dot("body", "front", 4, y, shade(a, .7), True)
    for _ in range(12): s.dot(r.choice(("body", *LEGS)), r.choice(("right", "left", "back", "front")), r.randrange(4), r.randrange(10), shade(g, 1.1), True)
    s.fill("body", hx("5a3a26"), 8, 9, o=True); s.dot("body", "front", 3, 8, g, True)
    s.fill("head", a, 0, 2, o=True); s.cap("head", a, True, False); s.fill("head", g, 1, 2, o=True)
    if i % 4 == 2 and i % 2 == 0:
        for y in range(5, 8):
            for x in range(1 if y < 7 else 2, 7 if y < 7 else 6): s.dot("head", "front", x, y, hx("e8e6e2"), y > 5)
        for y in range(5):
            for x in range(2, 6): s.dot("body", "front", x, y, hx("dedbd6"), True)
def ninja(s, i):
    r = s.r; tone = r.choice(TONES[:5]); a = [hx(x) for x in ("1d1e25", "26314a", "3a1f26", "27382f", "e6e6ea", "3a2f4a", "4a4d57")][i % 7]; c = NICE[2:9][i % 6]; body_skin(s, tone); eyes(s, r.choice(EYES), 0, tone, brow=shade(a, .8))
    for p in ("body", *ARMS, *LEGS): s.all(p, a)
    s.fill("head", a); s.cap("head", a)
    for x in range(8):
        for y in (3, 4): s.dot("head", "front", x, y, tone, n=.02)
    eyes_row = (hx("4a2f1f"), c)[i % 2]; 
    for x, k in ((1, WHITE), (2, eyes_row), (5, eyes_row), (6, WHITE)): s.dot("head", "front", x, 4, k, n=0)
    s.fill("head", c, 2, 3, o=True)
    for y in range(3, 7): s.dot("head", "back", 3 + y % 2, y, c, True); s.dot("head", "back", 5, y - 1, shade(c, .8), True)
    s.fill("head", shade(a, 1.1), 5, 8, o=True)
    for y in range(8): s.dot("body", "front", y, y, c if y > 0 else a, True); s.dot("body", "front", 7 - y, y, shade(a, 1.5 if sum(a) < 400 else .8), True)
    s.fill("body", c, 8, 9, o=True); 
    for m in ARMS: s.fill(m, shade(a, 1.5 if sum(a) < 400 else .8), 6, 10, o=True); s.fill(m, c, 7, 8, o=True)
    for l in LEGS: s.fill(l, shade(a, 1.5 if sum(a) < 400 else .8), 7, 11, o=True); s.fill(l, c, 3, 4)
def samurai(s, i):
    r = s.r; m = [hx(x) for x in ("8a2430", "26304a", "2a2a30", "2f5a4a", "5a2f6a", "c8862a")][i % 6]; g = hx("e0b84a"); tone = r.choice(TONES[:4]); body_skin(s, tone); eyes(s, EYES[0], 0, tone, brow=BLACK)
    for p in ("body", *ARMS, *LEGS): s.all(p, hx("2a2428"))
    for p, y0, y1 in (("body", 1, 9), ("ra", 0, 5), ("la", 0, 5), ("rl", 0, 5), ("ll", 0, 5)):
        for y in range(y0, y1): s.fill(p, m if y % 2 else shade(m, .62), y, y + 1, o=True)
    for a in ARMS: s.fill(a, m, 7, 10, o=True); s.fill(a, tone, 10, 12)
    for l in LEGS: s.fill(l, m, 7, 11, o=True)
    s.fill("body", g, 9, 10, o=True)
    s.fill("head", m, 0, 3, o=True); s.cap("head", m, True, False); s.fill("head", shade(m, .7), 3, 7, o=True, faces=("right", "left", "back"))
    for x, y in ((1, 0), (6, 0), (2, 1), (5, 1), (3, 2), (4, 2)): s.dot("head", "front", x, y, g, True)
    if i % 2:
        s.fill("head", shade(m, .8), 5, 8, o=True, faces=("front",))
        for x in (1, 3, 4, 6): s.dot("head", "front", x, 6, WHITE, True)
def demon(s, i):
    r = s.r; red = [hx(x) for x in ("b8323a", "7a3a9a", "4a4f6a", "c85a2a", "2f7a6a", "e6d6da")][i % 6]; body_skin(s, red); g = hx("ffcf4a")
    for x, c in ((1, g), (2, hx("ff7a2a")), (5, hx("ff7a2a")), (6, g)): s.dot("head", "front", x, 4, c, n=0)
    for x in (2, 5): s.dot("head", "front", x, 3, shade(red, .5))
    for x in (2, 3, 4, 5): s.dot("head", "front", x, 6, WHITE if x in (2, 5) else shade(red, .4), n=0)
    hair(s, r.choice(("short", "messy", "long", "bangs")), r.choice((BLACK, hx("e8e6ea"), shade(red, .45))))
    bone = hx("e8dcc0")
    for x in (1, 6):
        for y in (0, 1): s.dot("head", "front", x, y, shade(bone, .9 + y * .1), True)
        for y in (6, 7): s.dot("head", "top", x, y, bone, True)
    a = r.choice((BLACK, hx("3a1a22"), hx("2a2438"))); pants(s, a); shoes(s, BLACK, BLACK, 4)
    for y in range(10): s.dot("body", "front", 0, y, a, True); s.dot("body", "front", 7, y, a, True); s.dot("body", "front", 1, y, shade(a, 1.5), True) if y < 6 else None; s.dot("body", "front", 6, y, shade(a, 1.5), True) if y < 6 else None
    s.fill("body", a, 0, 12, o=True, faces=("right", "left", "back"))
    for m in ARMS: s.fill(m, a, 0, 7, o=True); s.fill(m, g, 6, 7, o=True)
    belt(s, hx("5a3a26"), g)
def angel(s, i):
    t, h = person(s, i % 2 == 0, dye=False); g = [hx("f0c84a"), hx("8fd0ff"), hx("ffb0cc"), hx("b8a0ff")][i % 4]; w = hx("f6f3ec")
    for p in ("body", *LEGS): s.all(p, w)
    for a in ARMS: s.fill(a, w, 0, 9); s.cap(a, w, both=False); s.fill(a, g, 8, 9, o=True)
    for l in LEGS: s.fill(l, w, 0, 10, o=True); s.fill(l, g, 9, 10, o=True); s.fill(l, hx("c89a5a"), 11, 12)
    s.fill("body", g, 7, 8, o=True); neck(s, t, 2)
    for y in range(9):
        for x in range(8):
            if abs(x - 3.5) > .6 and y < 9 - abs(x - 3.5) * .8: s.dot("body", "back", x, y, mix(w, g, .25 if (x + y) % 3 == 0 else 0), True)
    s.fill("head", g, 0, 1, o=True)
    for x in range(8):
        for y in range(8):
            if x in (0, 7) or y in (0, 7): s.dot("head", "top", x, y, g, True)

# ---------- космос ----------
def astro(s, i):
    r = s.r; w = [hx(x) for x in ("eceef2", "e8843a", "39404f", "c9d6e8", "b8323a", "e8d08a")][i % 6]; c = NICE[2:9][i % 7]; v = [hx(x) for x in ("1b2440", "d89a2a", "2a5a8a", "5a2a7a", "1f6a5a")][i % 5]
    for p in s.base: s.all(p, w)
    s.fill("head", w, o=True); s.cap("head", w, True)
    for y in range(1, 7):
        for x in range(1, 7):
            if (x, y) in ((1, 1), (6, 1), (1, 6), (6, 6)): continue
            k = .8 + .5 * (x + (6 - y)) / 10; s.dot("head", "front", x, y, shade(v, k), n=.03); s.dot("head", "front", x, y, None, True)
    for x, y in ((2, 2), (3, 2), (2, 3)): s.dot("head", "front", x, y, mix(v, WHITE, .65), n=0)
    for f in ("right", "left"):
        for y in (3, 4):
            for x in (3, 4): s.dot("head", f, x, y, c, True)
    s.fill("body", shade(w, .9), 0, 1, o=True)
    for y in range(3, 7):
        for x in range(2, 6): s.dot("body", "front", x, y, hx("4a5060") if (y in (3, 6) or x in (2, 5)) else r.choice((c, hx("6fe08a"), hx("ff5a5a"), hx("ffd24a"))), True)
    for y in range(1, 9):
        for x in range(1, 7): s.dot("body", "back", x, y, shade(w, .72 if x in (1, 6) or y in (1, 8) else .85), True)
    for a in ARMS: s.fill(a, c, 2, 3); s.fill(a, shade(w, .7), 9, 12); s.fill(a, shade(w, .8), 6, 7, o=True)
    for l in LEGS: s.fill(l, c, 3, 4); s.fill(l, shade(w, .6), 9, 12); s.fill(l, shade(w, .85), 8, 9, o=True)
    s.fill("body", shade(w, .6), 9, 10); s.dot("body", "front", 3, 9, c)
def robot(s, i):
    r = s.r; m = [hx(x) for x in ("9aa4b4", "4a5262", "d8d4ca", "b88a4a", "5a7a9a", "8a4a4a", "4f7a5c")][i % 7]; g = [hx(x) for x in ("4ae0ff", "ff5a4a", "8aff6a", "ffc04a", "d07aff")][i % 5]
    for p in s.base: s.all(p, m, n=.07)
    for p in s.base:
        for f in ("right", "front", "left", "back"):
            _, _, w, h = s.face(p, f)
            for x in range(w): s.dot(p, f, x, h - 1, shade(m, .55)); s.dot(p, f, x, h // 2, shade(m, .72)) if p != "head" else None
            for x in (0, w - 1):
                for y in (1, h - 2): s.dot(p, f, x, y, shade(m, .5))
    k = i % 3
    for x in range(1, 7):
        for y in (3, 4, 5): s.dot("head", "front", x, y, BLACK, n=.02)
    for x in {0: (1, 2, 5, 6), 1: (1, 2, 3, 4, 5, 6), 2: (3, 4)}[k]: s.dot("head", "front", x, 4, g, n=0); s.dot("head", "front", x, 3 if k == 2 else 4, g, n=0)
    for x in range(2, 6): s.dot("head", "front", x, 7, BLACK if x % 2 else shade(m, 1.2))
    s.fill("head", shade(m, .8), 0, 1, o=True); s.cap("head", shade(m, .9), True, False); s.dot("head", "right", 3, 3, g, True); s.dot("head", "left", 4, 3, g, True)
    for y in range(2, 6):
        for x in range(2, 6): s.dot("body", "front", x, y, BLACK if y in (2, 5) or x in (2, 5) else g, n=.02)
    for x in range(1, 7, 2): s.dot("body", "front", x, 8, r.choice((g, hx("ff5a4a"), hx("ffd24a"))))
    for a in ARMS: s.fill(a, shade(m, 1.1), 0, 3, o=True); s.fill(a, g, 7, 8); s.fill(a, shade(m, .6), 10, 12)
    for l in LEGS: s.fill(l, g, 5, 6); s.fill(l, shade(m, .9), 9, 12, o=True)
def cyber(s, i):
    r = s.r; t, h = person(s, i % 2 == 0, dye=True); g = [hx(x) for x in ("22e0ff", "ff3a9a", "9aff3a", "ffb02a", "a05aff", "ff4a3a")][i % 6]; g2 = [hx(x) for x in ("ff3a9a", "22e0ff", "a05aff")][i % 3]; b = (hx("17181f"), hx("222638"), hx("e4e6ec"))[(i // 2) % 3]
    top(s, b, 12); pants(s, shade(b, .9), 10); shoes(s, b, g, 3); s.fill("body", b, 0, 11, o=True)
    for y in range(11): s.dot("body", "front", 3, y, g if y % 4 else shade(b, .7), True, 0)
    for y in range(2, 5):
        for x in (0, 1, 6, 7): s.dot("body", "front", x, y, g2 if (x + y) % 3 == 0 else shade(b, 1.4 if sum(b) < 300 else .85), True, 0)
    for y in range(1, 10): s.dot("body", "back", 7 - y if y < 5 else y - 2, y, g, True, 0)
    for a in ARMS: s.fill(a, g, 3, 4, light=False, n=0); s.fill(a, shade(b, 1.35 if sum(b) < 300 else .85), 5, 10, o=True); s.fill(a, g2, 9, 10, o=True, light=False, n=0)
    for l in LEGS:
        for y in range(1, 9): s.dot(l, "right" if l == "rl" else "left", 1, y, g, False, 0)
        s.fill(l, shade(b, .7), 4, 6, o=True)
    if i % 3 != 1:
        for x in range(0, 8): s.dot("head", "front", x, 4, g if x not in (3, 4) else mix(g, WHITE, .5), True, 0); s.dot("head", "front", x, 3, shade(g, .55), True, 0)
        for f in ("right", "left"):
            for x in range(4, 8) if f == "right" else range(0, 4): s.dot("head", f, x, 4, BLACK, True)
    else:
        s.fill("head", BLACK, 5, 8, o=True, faces=("front",)); s.fill("head", BLACK, 5, 7, o=True, faces=("right", "left")); s.dot("head", "front", 2, 6, g, True, 0); s.dot("head", "front", 5, 6, g, True, 0)
def alien(s, i):
    c = [hx(x) for x in ("7ac86a", "8aa0e0", "c08ae0", "5ac0b0", "e0a05a")][i % 5]; body_skin(s, c); suit_ = [hx(x) for x in ("3a3f5a", "d8dce4", "5a2a5a", "2a4a4a")][i % 4]; g = [hx(x) for x in ("8affc0", "ffd24a", "ff7ab0")][i % 3]
    for x, y in ((1, 3), (2, 4), (1, 4), (2, 5), (6, 3), (5, 4), (6, 4), (5, 5)): s.dot("head", "front", x, y, BLACK, n=0)
    s.dot("head", "front", 1, 3, WHITE, n=0); s.dot("head", "front", 6, 3, hx("40404a"), n=0); s.dot("head", "front", 3, 7, shade(c, .5)); s.dot("head", "front", 4, 7, shade(c, .5))
    for _ in range(14): s.dot("head", s.r.choice(("top", "back", "right", "left")), s.r.randrange(8), s.r.randrange(5), shade(c, .72))
    top(s, suit_, 9); s.fill("body", suit_, 0, 12)
    for l in LEGS: s.all(l, suit_); s.fill(l, g, 8, 9); s.fill(l, shade(suit_, .6), 9, 12)
    for m in ARMS: s.fill(m, g, 8, 9); s.fill(m, shade(suit_, 1.25), 0, 2, o=True)
    prnt(s, g, WHITE, y=2); s.fill("body", g, 9, 10)

# ---------- стихии ----------
ELEM = {"Лава": ("2a1a1a", "ff6a1a", "ffd24a"), "Лёд": ("8ad0f0", "e6faff", "3a8ad0"), "Галактика": ("1a1438", "8a5aff", "ffffff"), "Слизь": ("5ac04a", "a0f07a", "2a6a2a"), "Молния": ("1c2444", "ffe04a", "8ad0ff"), "Вода": ("2a6ad0", "7ad0ff", "e6faff"),
        "Лес": ("4a3524", "5a9a3a", "a0d85a"), "Тень": ("121218", "4a3a6a", "c08aff"), "Кристалл": ("a04ad0", "f0b0ff", "5a1a8a"), "Золото": ("c8962a", "ffe88a", "7a5212"), "Закат": ("3a2a6a", "ff7a5a", "ffd08a"), "Сакура": ("f0a0c0", "ffe4ee", "a8506a")}
def element(s, name, i):
    import math
    a, b, c = (hx(x) for x in ELEM[name]); r = s.r; ph = [r.uniform(0, 6) for _ in range(6)]; f1, f2 = r.uniform(.5, .9), r.uniform(.6, 1.1)
    if i: d = (.045, -.045, .5)[i - 1]; a, b, c = (hsv(*(lambda q: (q[0] + d, q[1], q[2]))(colorsys.rgb_to_hsv(*[v / 255 for v in q]))) for q in (a, b, c))
    off = {"head": 0, "body": 8, "ra": 8, "la": 8, "rl": 20, "ll": 20}
    for p in s.base:
        ring = 0
        for f in ("right", "front", "left", "back", "top", "bottom"):
            _, _, w, h = s.face(p, f)
            for y in range(h):
                for x in range(w):
                    Y = y + off[p] if f not in ("top", "bottom") else off[p] - 1; X = ring + x
                    n = math.sin(X * f1 + ph[0] + 1.6 * math.sin(Y * .5 + ph[1])) + math.sin(Y * f2 + ph[2] + 1.3 * math.sin(X * .7 + ph[3]))
                    if name in ("Галактика", "Тень"): k = max(0, n) * .38; col = mix(a, b, k); col = c if r.random() < .06 else col
                    elif name in ("Лава", "Молния", "Кристалл"): e = abs(n); col = c if e < .13 else b if e < .34 else shade(a, .85 + .25 * r.random())
                    elif name == "Закат": col = mix(mix(c, b, min(1, Y / 14)), a, max(0, (Y - 12) / 20)); col = shade(col, 1 + n * .05)
                    elif name == "Лес": col = b if n > .5 else c if n > .25 else shade(a, .8 + .2 * (X % 3))
                    elif name == "Сакура": col = c if abs(n) < .08 else b if n > .9 else a
                    else: col = mix(a, b, max(0, n) * .45); col = mix(col, c, .5) if n < -1.45 else col
                    s.dot(p, f, x, y, shade(col, 1.03 - .1 * y / h), n=.03)
            if f in ("right", "front", "left", "back"): ring += w
    e = WHITE if name not in ("Лёд", "Сакура", "Золото") else BLACK; gl = mix(b, WHITE, .4) if e == WHITE else shade(c, .6)
    for x in (1, 2, 5, 6): s.dot("head", "front", x, 4, e if x in (1, 6) else gl, n=0); s.dot("head", "front", x, 3, shade(a, .5), n=0)
    if i % 2:
        for x in (1, 2, 5, 6): s.dot("head", "front", x, 5, gl, n=0)
    # объём: осколки и языки на втором слое
    for p in s.over:
        for f in ("right", "front", "left", "back"):
            _, _, w, h = s.face(p, f, True)
            for x in range(w):
                t = r.choice((0, 1, 1, 2, 3)) if p == "head" and f != "front" else r.choice((0, 0, 1, 2)) if p != "head" else 1
                for y in range(t): s.dot(p, f, x, y, mix(b, c, y / 3) if name != "Золото" else b, True)
    for y in range(8):
        for x in range(8):
            if r.random() < .4: s.dot("head", "top", x, y, mix(a, b, r.random()), True)

# ---------- праздники ----------
def santa(s, i):
    c = [hx(x) for x in ("c8303a", "2f7a4a", "2f5fa8", "7a3a9a", "e6e6ea", "ef7fae")][i % 6]; w = hx("f6f3ee"); t, h = person(s, i % 2 == 1, dye=False)
    top(s, c, 10); hands(s, shade(c, .5) if i % 3 else t); pants(s, c, 8, over=False); shoes(s, BLACK, BLACK, 4)
    s.fill("body", c, 0, 12, o=True)
    for y in range(12): s.dot("body", "front", 3, y, w, True); s.dot("body", "front", 4, y, w, True)
    s.fill("body", w, 11, 12, o=True); s.fill("body", BLACK, 8, 9, o=True); s.dot("body", "front", 3, 8, hx("f0c84a"), True); s.dot("body", "front", 4, 8, hx("f0c84a"), True)
    for a in ARMS: s.fill(a, w, 9, 10, o=True)
    for l in LEGS: s.fill(l, w, 7, 8, o=True)
    s.cap("head", c, True, False); s.fill("head", c, 0, 1, o=True); s.fill("head", w, 1, 3, o=True)
    for x, y in ((6, 6), (7, 6), (6, 7), (7, 7)): s.dot("head", "top", x, y, w, True)
    if i % 4 == 0:
        for y in range(5, 8):
            for x in range(8 if y < 7 else 6): s.dot("head", "front", x + (y == 7), y, w, True) if not (y == 5 and 2 <= x <= 5) else None
        for x in (3, 4): s.dot("head", "front", x, 6, hx("c86a6a"), True)
        for y in range(3):
            for x in range(1 + y, 7 - y): s.dot("body", "front", x, y, w, True)
def snowman(s, i):
    w = hx("f4f7fb"); c = NICE[2:9][i % 6]
    for p in s.base: s.all(p, w, n=.02)
    for x in (2, 5): s.dot("head", "front", x, 3, BLACK, n=0)
    for x in (3, 4): s.dot("head", "front", x, 4, hx("f0882a"), n=0); s.dot("head", "front", x, 4, hx("f0882a"), True, 0)
    for x, y in ((1, 5), (2, 6), (3, 6), (4, 6), (5, 6), (6, 5)): s.dot("head", "front", x, y, BLACK, n=0)
    for y in (3, 5, 7): s.dot("body", "front", 3, y, BLACK, True)
    s.fill("body", c, 0, 2, o=True); s.fill("head", BLACK if i % 2 else c, 0, 2, o=True); s.cap("head", BLACK if i % 2 else c, True, False); s.fill("head", c if i % 2 else WHITE, 1, 2, o=True)
    for y in range(2, 7): s.dot("body", "front", 5, y, c, True); s.dot("body", "front", 6, y, shade(c, .8), True)
    for a in ARMS: s.fill(a, hx("6b4a30"), 2, 9); s.fill(a, c, 9, 12)
def pumpkin(s, i):
    o_ = [hx(x) for x in ("e8822a", "d8602a", "e8e0d0", "6aa04a")][i % 4]; g = [hx("ffe04a"), hx("9aff5a"), hx("ff7a4a")][i % 3]; b = [hx(x) for x in ("2a2230", "3a2a20", "23303a", "4a1f3a")][(i // 2) % 4]
    s.all("head", o_)
    for f in ("right", "front", "left", "back"):
        for x in range(0, 8, 3):
            for y in range(8): s.dot("head", f, x, y, shade(o_, .8))
    s.art("head", "front", 0, 2, ["........", ".#....#.", ".##..##.", "........", "#.#..#.#", ".######."], {"#": g}, n=0)
    for x, y in ((3, 3), (4, 3), (3, 4), (4, 4)): s.dot("head", "top", x, y, hx("4a7a2a")); s.dot("head", "top", x, y, hx("4a7a2a"), True)
    for p in ("body", *ARMS, *LEGS): s.all(p, b)
    s.fill("body", b, 0, 12, o=True)
    for y in range(9): s.dot("body", "front", 3, y, o_, True) if y % 2 == 0 else None
    for a in ARMS: s.fill(a, shade(b, 1.3), 0, 8, o=True); s.fill(a, o_, 10, 12)
    for l in LEGS: s.fill(l, o_, 9, 10)
    s.fill("body", o_, 0, 1, o=True)
def skeleton(s, i):
    b = [hx(x) for x in ("ece6d6", "d0d8e0", "f0c84a", "8affc0", "ff9ac0")][i % 5]; k = [hx(x) for x in ("1a1a20", "2a1a2a", "14202a")][i % 3]; e = [hx("ff4a3a"), hx("4ae0ff"), BLACK, hx("ffe04a")][i % 4]
    s.all("head", b)
    s.art("head", "front", 0, 3, ["........", ".##..##.", ".##..##.", "...##...", ".#.##.#."], {"#": k}, n=0)
    if e != BLACK:
        for x in (2, 5): s.dot("head", "front", x, 4, e, n=0)
    for p in ("body", *ARMS, *LEGS): s.all(p, k)
    for f in ("front", "back"):
        s.art("body", f, 0, 0, [".######.", "...##...", ".######.", "...##...", ".######.", "...##...", "..####..", "...##...", "...##...", ".######.", "..####.."], {"#": b})
    for p in (*ARMS, *LEGS):
        for f in ("front", "back", "right", "left"):
            w = s.face(p, f)[2]
            for y in range(12): s.dot(p, f, 1, y, b); s.dot(p, f, 2, y, b if y in (0, 5, 6, 10, 11) else shade(b, .75)) if w > 2 else None
    if i % 2:  # худи поверх костей
        c = NICE[2:9][i % 7]; s.fill("body", c, 0, 10, o=True)
        for y in range(10):
            for x in (3, 4): s.dot("body", "front", x, y, None, True)
        for a in ARMS: s.fill(a, c, 0, 8, o=True)
def vampire(s, i):
    t = hx("e6dce0"); r = s.r; body_skin(s, t); eyes(s, hx("d02a3a"), i % 2, t, brow=BLACK); hair(s, ("side", "long", "short", "bangs")[i % 4], (BLACK, hx("e8e6ea"), hx("5a1a24"))[i % 3])
    for x in (2, 5): s.dot("head", "front", x, 7, WHITE, n=0)
    c = [hx(x) for x in ("a02430", "5a2a7a", "2a4a7a", "c8a04a")][i % 4]; top(s, WHITE, 10); hands(s, t); s.fill("body", BLACK, 0, 11, o=True)
    for y in range(9):
        for x in range(3 if y > 3 else 2, 5 if y > 3 else 6): s.dot("body", "front", x, y, None if y != 1 else c, True)
    for y in range(12):
        for x in range(8): s.dot("body", "back", x, y, c if x in (0, 7) else BLACK, True)
    for a in ARMS: s.fill(a, BLACK, 0, 9, o=True); s.fill(a, c, 8, 9, o=True)
    pants(s, BLACK, 11, over=False); shoes(s, BLACK, c)
def zombie(s, i):
    t = [hx(x) for x in ("7fa06a", "8a9ab0", "a0a07a", "6a8a8a")][i % 4]; body_skin(s, t); hair(s, ("messy", "short", "long", "curl")[i % 4], s.r.choice(HAIR[:4])); a, b = two(s.r)
    for x, c in ((1, WHITE), (2, hx("d04a3a")), (5, BLACK), (6, WHITE)): s.dot("head", "front", x, 4, c, n=0)
    for x in range(2, 6): s.dot("head", "front", x, 6, hx("5a2a2a") if x % 2 else WHITE, n=0)
    top(s, shade(a, .85), 7); prnt(s, shade(b, .8)); pants(s, s.r.choice(DARKS), 8); shoes(s, hx("4a3a30"), BLACK)
    for _ in range(26): p = s.r.choice(("body", *ARMS, *LEGS)); s.dot(p, s.r.choice(("front", "back", "right", "left")), s.r.randrange(4), s.r.randrange(11), s.r.choice((t, shade(t, .7), hx("6a2a2a"))))
    for m in ARMS:
        for x in range(4): s.dot(m, "front", x, 7, shade(a, .7) if x % 2 else t); s.dot(m, "back", x, 7, shade(a, .7) if x % 2 == 0 else t)

# ---------- герои ----------
def hero(s, i):
    r = s.r; a, b = two(r); t, h = person(s, i % 2 == 1, dye=i % 4 == 0)
    top(s, a, 12); s.fill("body", a, 0, 12); 
    for l in LEGS: s.all(l, a if i % 3 else shade(a, .7)); s.fill(l, b, 7, 12, o=True); s.fill(l, b, 8, 12)
    for m in ARMS: s.fill(m, b, 7, 12); s.cap(m, b) ; s.fill(m, a, 0, 1); s.fill(m, b, 7, 9, o=True); s.cap(m, a, both=False)
    s.art("body", "front", 1, 2, [".####.", "######", "######", ".####.", "..##.."], {"#": b}); prnt(s, WHITE if sum(b) < 550 else BLACK, a, y=2)
    s.fill("body", b, 9, 10); s.dot("body", "front", 3, 9, hx("f0c84a")); s.dot("body", "front", 4, 9, hx("f0c84a"))
    for y in range(12):  # плащ
        for x in range(8): s.dot("body", "back", x, y, shade(b, .85 if x % 3 == 1 else 1), True)
    for l in LEGS:
        for y in range(8):
            for x in range(4): s.dot(l, "back", x, y, shade(b, .8 if x % 3 == 1 else .95), True)
    for x in range(8): s.dot("head", "front", x, 3, b, True); s.dot("head", "front", x, 4, None if x in (1, 2, 5, 6) else b, True)
    for f in ("right", "left"):
        for x in range(8): s.dot("head", f, x, 3, b, True)
def masked(s, i):
    r = s.r; a, b = two(r); w = WHITE if sum(a) < 560 else BLACK
    for p in s.base: s.all(p, a)
    big = i % 2
    for x, y in ((0, 3), (1, 3), (1, 4), (2, 4), (2, 5), (7, 3), (6, 3), (6, 4), (5, 4), (5, 5)) if big else ((1, 3), (2, 4), (1, 4), (6, 3), (5, 4), (6, 4)): s.dot("head", "front", x, y, w, n=0)
    if i % 3 == 0:
        for y in range(8): s.dot("head", "front", 3, y, b); s.dot("head", "front", 4, y, b); s.dot("head", "top", 3, y, b); s.dot("head", "top", 4, y, b); s.dot("head", "back", 3, y, b); s.dot("head", "back", 4, y, b)
    elif i % 3 == 1: s.fill("head", b, 6, 8); s.cap("head", b, both=False)
    s.fill("body", b, 7, 12)
    for f in ("front", "back"):
        for y in range(7):
            for x in range(8):
                if (x + y) % 8 == 0 or (7 - x + y) % 8 == 0 or abs(x - 3.5) > 3 - y * .1 and i % 2: s.dot("body", f, x, y, b)
    prnt(s, w, b, True, 2)
    for m in ARMS: s.fill(m, b, 0, 3) if i % 2 else s.fill(m, b, 8, 12); s.fill(m, shade(b, .8), 7, 8, o=True); s.cap(m, b)
    for l in LEGS: s.fill(l, b if i % 4 < 2 else a, 0, 4); s.fill(l, b, 7, 12); s.fill(l, shade(b, 1.1), 7, 8, o=True)
def pirate(s, i):
    t, h = person(s, i % 3 == 1, dye=False); a, b = two(s.r); c = s.r.choice((hx("7a2430"), hx("26304a"), hx("2a2a30"), hx("4a3a24"))); g = hx("e0b84a")
    top(s, WHITE, 10)
    for y in range(1, 10, 2): s.fill("body", a, y, y + 1)
    s.fill("body", c, 0, 12, o=True)
    for y in range(12):
        for x in (2, 3, 4, 5): s.dot("body", "front", x, y, None, True)
        for x in (1, 6): s.dot("body", "front", x, y, g if y % 3 == 0 else shade(c, 1.2), True)
    for m in ARMS: s.fill(m, c, 0, 9); s.cap(m, c, both=False); s.fill(m, g, 8, 9, o=True)
    hands(s, t); belt(s, hx("5a3a26"), g); pants(s, s.r.choice(DARKS), 7, over=False); shoes(s, hx("4a3020"), BLACK, 5)
    for l in LEGS: s.fill(l, hx("5a3a26"), 6, 8, o=True); s.fill(l, c, 0, 4, o=True, faces=("back", "right", "left"))
    k = s.r.choice((BLACK, b, c)); s.fill("head", k, 0, 2, o=True); s.cap("head", k, True, False)
    if i % 2: s.dot("head", "front", 3, 0, WHITE, True); s.dot("head", "front", 4, 0, WHITE, True); s.fill("head", g, 1, 2, o=True)
    else: [s.dot("head", "front", x, 1, WHITE, True) for x in (1, 4, 6)]
    for x, y in ((4, 2), (5, 3), (6, 3), (5, 4), (6, 4), (7, 2)): s.dot("head", "front", x, y, BLACK, True)
def agent(s, i):
    r = s.r; t, h = person(s, i % 3 == 2, dye=False); c = [hx(x) for x in ("4a5a3a", "2a2f3a", "8a7a5a", "3a4a5a", "5a5f66", "b0b4ba")][i % 6]
    for p in ("body", *ARMS, *LEGS): s.all(p, c)
    for p in ("body", *ARMS, *LEGS):  # камуфляж
        for f in ("front", "back", "right", "left"):
            for _ in range(5):
                x, y, k = r.randrange(6), r.randrange(10), r.choice((.65, .8, 1.25))
                for dx, dy in ((0, 0), (1, 0), (0, 1)): s.dot(p, f, x + dx, y + dy, shade(c, k))
    v = r.choice((hx("23252b"), hx("3a3a2c"), hx("4a4034"))); s.fill("body", v, 1, 9, o=True); s.fill("body", BLACK, 9, 10)
    for x in (1, 3, 5):
        for y in (5, 6, 7): s.dot("body", "front", x, y, shade(v, 1.5), True); s.dot("body", "front", x + 1, y, shade(v, 1.25), True)
    s.dot("body", "front", 6, 2, r.choice(NICE[2:6]), True)
    for m in ARMS: s.fill(m, BLACK, 9, 12); s.fill(m, v, 6, 8, o=True)
    for l in LEGS: s.fill(l, BLACK, 9, 12); s.fill(l, v, 4, 6, o=True)
    if i % 2:
        s.fill("head", c, 0, 3, o=True); s.cap("head", c, True, False); s.fill("head", BLACK, 3, 4, o=True, faces=("right", "left"))
        for x in range(1, 7): s.dot("head", "front", x, 1, BLACK if x in (1, 6) else hx("5aa0c8"), True)
    else: s.fill("head", BLACK, 5, 8, o=True, faces=("front", "right", "left"))

# ---------- сборка ----------
def build():
    L = []  # (название, раздел, тонкие руки, функция)
    def add(cat, name, n, fn, slim=lambda i: False):
        for i in range(n): L.append((name, cat, slim(i), fn, i))
    boy = lambda f: (lambda s, i: f(s, False)); girl = lambda f: (lambda s, i: f(s, True)); yes = lambda i: True; odd = lambda i: i % 2 == 1; even = lambda i: i % 2 == 0
    for name, n, f in (("Худи", 9, hoodie), ("Куртка", 9, jacket), ("Футболка", 7, tee), ("Кепка", 7, street), ("Наушники", 6, headphones), ("Рубашка", 6, plaid), ("Костюм", 7, suit), ("Свитер", 5, stripes), ("Комбинезон", 4, overall)): add("boys", name, n, boy(f))
    for name, n, f in (("Худи", 9, hoodie), ("Платье", 10, dress), ("Куртка", 8, jacket), ("Форма", 7, school), ("Наушники", 6, headphones), ("Свитер", 6, stripes), ("Комбинезон", 6, overall), ("Рубашка", 4, plaid), ("Кепка", 4, street)): add("girls", name, n, girl(f), yes)
    for a in ANIMALS: add("animals", a, 4 if a not in ("Чёрный кот", "Панда", "Корова", "Зайка", "Пингвин") else 2, (lambda a: lambda s, i: animal(s, a, i))(a), odd)
    add("fantasy", "Рыцарь", 14, knight); add("fantasy", "Маг", 12, wizard, odd); add("fantasy", "Самурай", 8, samurai); add("fantasy", "Демон", 8, demon); add("fantasy", "Ангел", 6, angel, even)
    add("space", "Космонавт", 12, astro); add("space", "Робот", 12, robot); add("space", "Киберпанк", 14, cyber, even); add("space", "Пришелец", 8, alien)
    for e in ELEM: add("elements", e, 3, (lambda e: lambda s, i: element(s, e, i))(e))
    add("heroes", "Супергерой", 12, hero, odd); add("heroes", "Герой в маске", 12, masked); add("heroes", "Ниндзя", 10, ninja); add("heroes", "Пират", 8, pirate, lambda i: i % 3 == 1); add("heroes", "Спецназ", 8, agent, lambda i: i % 3 == 2)
    add("holidays", "Новый год", 12, santa, odd); add("holidays", "Снеговик", 6, snowman); add("holidays", "Тыква", 8, pumpkin); add("holidays", "Скелет", 8, skeleton); add("holidays", "Вампир", 6, vampire); add("holidays", "Зомби", 6, zombie)
    return L

if __name__ == "__main__":
    items, tiles, seen = [], [], set()
    for k, (name, cat, slim, fn, i) in enumerate(build()):
        for t in range(9):
            s = Skin(slim, f"{cat}/{name}/{i}/{t}"); fn(s, i)
            if s.im.tobytes() not in seen: break
        seen.add(s.im.tobytes()); tiles.append(s.im); items.append({"n": name, "c": cat, **({"s": 1} if slim else {})})
    sheet = Image.new("RGBA", (20 * 64, -(-len(tiles) // 20) * 64))
    os.makedirs(os.path.join(OUT, "cat"), exist_ok=True)
    for k, im in enumerate(tiles):
        sheet.paste(im, (k % 20 * 64, k // 20 * 64)); im.save(os.path.join(OUT, "cat", f"{k}.png"), optimize=True)
    sheet.save(os.path.join(OUT, "img", "skins.png"), optimize=True)
    json.dump(items, open(os.path.join(OUT, "skins.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(items), os.path.getsize(os.path.join(OUT, "img", "skins.png")))
