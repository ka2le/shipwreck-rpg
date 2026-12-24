"""Rebuild the patagium and damp limestone maps. Python 3, Pillow, NumPy."""
from math import sin, cos, pi
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = Path(__file__).parent
rng = np.random.default_rng(568)
r = Random(113)


def noise(u, v, nx, ny):
    """Periodic, including under domain warping."""
    x = u * nx
    y = v * ny
    i, j = np.floor(x).astype('i'), np.floor(y).astype('i')
    tx = (x - i).astype('f')
    ty = (y - j).astype('f')
    tx *= tx * (3 - 2*tx)
    ty *= ty * (3 - 2*ty)
    g = rng.uniform(-1, 1, (ny, nx)).astype('f')
    return sum(g[(j + a) % ny, (i + b) % nx] * f * h
               for a, f in enumerate([1-ty, ty]) for b, h in enumerate([1-tx, tx]))


def save(name, *channels):
    data = np.clip(np.stack(channels, axis=-1), 0, 255).astype('uint8')
    Image.fromarray(data).save(out / (name + '.webp'), quality=88, method=5)


def patagium():
    w, h = 1536, 1024
    veins = Image.new("L", (w*2, h*2))
    draw = ImageDraw.Draw(veins)

    def vessel(x, y, angle, size, thickness):
        drift = r.uniform(-.08, .08)
        for i in range(12):
            angle += drift + r.uniform(-.45, .45)
            a, b = x + cos(angle)*size/12, y + sin(angle)*size/12
            draw.line((2*x, 2*y, 2*a, 2*b), r.randint(160, 235),
                      width=max(1, round(2*thickness*(1-i*.061))))
            if size > 35 and i in (3, 6, 8, 10):
                vessel(a, b, angle + r.choice([1,-1])*r.uniform(.46, 1.15),
                       size*r.uniform(.29, .57), thickness*.58)
            x, y = a, b

    # Whole sheet in the resting plane of the hand. Secondary vessels
    # run from fingers towards the free margin.
    for j in range(125):
        x, y = r.uniform(90, w-90), r.uniform(30, h-90)
        vessel(x, y, r.uniform(-pi*.29, pi*.73), r.uniform(46, 206), r.uniform(.71, 2.45))
    veins = veins.resize((w, h), Image.Resampling.LANCZOS)
    thin = np.asarray(veins, dtype='f')/255
    red = np.asarray(veins.filter(ImageFilter.GaussianBlur(2.6)), dtype='f')/255
    v, u = np.indices((h, w), dtype='f')
    u /= w
    v /= h
    marbling = noise(u, v, 9, 8)+.59*noise(u, v, 22, 18)+.36*noise(u, v, 64, 46)
    fibres = noise(u, v, 132, 87) + .43*noise(u, v, 324, 302)
    pores = rng.normal(0, 1, v.shape).astype('f')
    small = noise(u, v, 47, 32) + .37*fibres + .21*noise(u, v, 257, 176)
    capillary = np.clip(1-abs(small)*9, 0, 1)
    creases = noise(u, v+.07*noise(u, v, 6, 4), 71, 271)
    mottled = 23*marbling + 13*fibres + 9*pores + 9*creases - 15*capillary
    light = mottled - 60*thin - 44*red
    alpha = np.round((224 - 26*marbling + 43*thin + 37*red)/9)*9
    for x, y, size in [(1.74, 1.06, .016), (1.81, 1.08, .006),
                       (2.43,.68,.019), (2.36,.71,.005), (.41,.41,.018),
                       (1.12,-.12,.009), (2.13,.37,.012), (2.1,.38,.003)]:
        d = np.hypot((u*3.15-.24-x)*.84, 1.475-v*2.1-y) / size + .22*fibres
        light -= 46*np.exp(-((d-1)**2)*7)
        alpha[d<1] = 0
    save('patagium', 152+light+20*red, 87+light, 120+light, alpha)


def calcite():
    v, u = np.indices((768, 768), dtype='f')/768
    dust = rng.normal(0, 1, v.shape).astype('f')
    grain = noise(u, v, 152, 156) + .5*noise(u, v, 321, 344)
    a = u+.038*noise(u, v, 5, 6)+.016*noise(u, v, 9, 17)+.002*grain
    b = v+.068*noise(u, v, 5, 4)+.011*noise(u, v, 19, 13)+.003*grain
    calcite = noise(a,b,13,16)+.62*noise(a,b,39,42)+.23*noise(a,b,115,126)
    crack = np.clip(1-abs(noise(a,b,6,6))*14,0,1)
    vein = np.clip(1-abs(noise(a,b,9,13))*11,0,1)
    stripe = noise(a,b,12,128)
    wet = 168 + 36*calcite + 24*grain + 14*dust + 17*stripe + 29*vein - 72*crack
    save('calcite', wet+6, wet+3, wet)


if __name__ == '__main__':
    patagium()
    calcite()
