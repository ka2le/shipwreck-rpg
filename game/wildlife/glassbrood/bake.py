"""Bake the adult's tiled skin, travertine and branching egg vessels. NumPy & Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

out = Path(__file__).parent
rng = np.random.default_rng(1717)
size = 512
v, u = np.indices((size, size), dtype="f") / size


def field(n, m=None):
    m = m or n
    g = rng.uniform(-1, 1, (m, n)).astype("f")
    x, y = u * n, v * m
    i, j = x.astype("i"), y.astype("i")
    a, b = (x - i).astype("f"), (y - j).astype("f")
    a *= a * (3 - 2 * a)
    b *= b * (3 - 2 * b)
    return sum(g[(j + dy) % m, (i + dx) % n] * p * q for dx, p in enumerate((1-a, a))
               for dy, q in enumerate((1-b, b)))


def cells(x, y, n):
    x, y = x*n, y*n
    ox, oy, pigment = rng.uniform(.14, .86, (3, n, n)).astype("f")
    i, j = np.floor(x).astype("i"), np.floor(y).astype("i")
    best = np.full_like(x, 100)
    second = best.copy()
    p = 0
    for a in range(-1, 2):
        for b in range(-1, 2):
            k = (j+b) % n, (i+a) % n
            d = ((x-i-a-ox[k])**2 + (y-j-b-oy[k])**2).astype("f")
            p = np.where(d < best, pigment[k], p)
            second = np.minimum(second, np.maximum(best, d))
            best = np.minimum(d, best)
    return np.sqrt(best), np.sqrt(second) - np.sqrt(best), p


def bake(name, r, g, b, quality=91):
    rgb = np.clip(np.stack([r, g, b], axis=-1), 0, 255).astype("uint8")
    Image.fromarray(rgb).save(out / (name + ".webp"), quality=quality)


# Rounded dermal glands with different depths of pigment in each one.
coarse = field(4) + .43*field(12) + .29*field(32)
fine = field(68) + .37*field(150) + .21*field(246)
noise = rng.normal(0, 1, u.shape).astype("f")
x = u + .007*coarse + .0025*fine
y = v + .011*field(7) + .005*field(24) + .0013*field(96)
d, gap, p = cells(x, y, 26)
pearl = np.exp(-(d * (2.1-.72*p))**2) * np.minimum(1, gap*4+.26)
seam = np.exp(-gap*19)
pore, _, kind = cells(x, y, 74)
pits = np.exp(-pore*pore*21) * (kind > .68)
fleck = np.clip((p-.83)*9, 0, 1) * np.clip(.37+coarse*.52+fine*.31, 0, 1)
grain = 132 + 58*p + 34*pearl - 54*seam + 22*coarse + 28*fine + noise*14 - pits*57
bake("skin", grain + 72*fleck, grain + 48*fleck + 9*coarse, grain - 72*fleck - 18*coarse)
height = 1.16*pearl + .19*p - .09*pits + .12*fine + .024*noise - .165*seam
nx = np.roll(height, 1, 1)-np.roll(height, -1, 1)
ny = np.roll(height, -1, 0)-np.roll(height, 1, 0)
nz = 1 / np.sqrt(1 + nx*nx + ny*ny)
bake("glands", 128 + nx*nz*127, 128 + ny*nz*127, 128 + nz*127, 94)

# Mineral accretion in shallow irregular terraces, with fresh pale edges.
d, _, cluster = cells(x, y, 4)
bands = 114*d + 6*coarse + .74*fine
rim = np.maximum(0, np.cos(bands))**4
chalk = 36*rim + 23*noise + 42*coarse + 33*fine + 25*p
base = 154 + 24*cluster + chalk
bake("travertine", base + 14, base + .23*chalk, base + .51*chalk - 24)

# Longitudinal vessels split towards the crown of the amnion.
mask = Image.new("L", (1536, 768))
pen = ImageDraw.Draw(mask)


def vein(x, y, a, length, w, level):
    for i in range(13):
        b = a + rng.normal(0, .23)
        px, py = x+np.sin(b)*length/13, y-np.cos(b)*length/13
        for offset in (-1536, 0, 1536):
            pen.line((x+offset, y, px+offset, py), fill=255, width=round(1+w*(1-i/15)))
        if level and i in (3, 8):
            vein(px, py, b+rng.choice([-1, 1])*.86, length*.45, w*.64, level-1)
        x, y, a = px, py, b*.97


for i in range(15):
    vein(i*102.4, 478, rng.uniform(-.6, .6), rng.uniform(216, 440), 5, 3)
mask = mask.resize((512, 256), Image.Resampling.LANCZOS)
mask.save(out/"vessels.webp", quality=96)
