"""Rebuild the seamless yew colour and tangent maps and the plant atlas with NumPy and Pillow."""
from pathlib import Path
from math import cos, sin, pi
from random import Random

import numpy as np
from PIL import Image, ImageDraw

out = Path(__file__).parent
rng = np.random.default_rng(1937)


def smooth(lo, hi, x):
    s = np.clip((x - lo) / (hi - lo), 0, 1)
    return s * s * (3 - 2*s)


def bark():
    h, w = 1536, 1024
    v, u = np.indices((h, w), dtype='f')
    u /= w
    v /= h

    def noise(nx, ny, x=u, y=v):
        grid = rng.uniform(-1, 1, (ny, nx)).astype('f')
        a, b = x * nx, y * ny
        i, j = np.floor(a).astype('i'), np.floor(b).astype('i')
        tx, ty = smooth(0, 1, a-i), smooth(0, 1, b-j)
        return sum(grid[(j+r) % ny, (i+c) % nx] * f * g
                   for r, f in enumerate([1-ty, ty]) for c, g in enumerate([1-tx, tx]))

    # Dark, torn seams between overlapping scales. Each bank of scales has a
    # different aspect ratio but follows the same wandering fibres.
    def plates(nx, ny, warp, dy):
        x, y = warp * nx, dy * ny
        i, j = np.floor(x).astype('i'), np.floor(y).astype('i')
        p, q, tint = rng.uniform(0, 1, (3, ny, nx)).astype('f')
        first, second, tone = 10, 10, 0
        for a in range(-1, 2):
            for b in range(-1, 2):
                k = ((j+b) % ny, (i+a) % nx)
                dist = ((x-i-a-p[k])**2 + (y-j-b-q[k])**2)
                second = np.minimum(second, np.maximum(first, dist))
                tone = np.where(dist < first, tint[k], tone)
                first = np.minimum(first, dist)
        width = np.sqrt(second) - np.sqrt(first)
        return smooth(.005, .24, width), tone

    grit = rng.normal(0, 1, (h, w)).astype('f')
    chip = noise(112, 137) + .57*noise(274, 313) + .32*noise(701, 813)
    turn = u + .027*noise(4, 3) + .009*noise(11, 6) + .004*noise(31, 16) + .0013*chip
    across = v + .048*noise(8, 5) + .010*noise(19, 17) + .003*chip
    major, base = plates(15, 5, turn, across)
    scale, hue = plates(31, 15, turn, across)
    rag, light = plates(72, 32, turn, across)
    stria = noise(135, 23, turn) + .68*noise(320, 38, turn)
    line = np.abs(noise(16, 5, turn))
    split = smooth(.012, .12, line) * smooth(.06, .48, np.abs(noise(12, 4, turn)))
    grain = .02*grit + .05*chip + .06*stria
    relief = .32*major + .14*scale + .08*rag + .25*base + .17*hue + .06*light
    relief = relief*(.73 + .24*split) + grain
    cracks = .8 + .2*smooth(.0, .35, major)
    lum = 28 + 111*relief*cracks + 34*grain + 11*noise(6, 5)
    age = smooth(.35, 1.1, noise(6, 6)+.5*noise(22, 18)+.64*(base-.5))
    # Powder-blue lichen islands sit proud of the cinnamon flakes.
    fleck = noise(9, 7) + .67*noise(18, 30) + .41*noise(71, 109) + .22*chip
    crust = smooth(1.03, 1.38, fleck)
    relief += crust*(.06 + .07*chip)
    colour = np.stack([lum*(1.09-.13*age), lum*(.665+.17*age+.074*hue), lum*(.47+.23*age)], -1)
    lichen = np.stack([116+22*chip, 124+26*chip, 101+19*chip], -1)
    colour += (lichen-colour)*crust[..., None]
    dx = np.roll(relief, 1, 1) - np.roll(relief, -1, 1)
    dy = np.roll(relief, -1, 0) - np.roll(relief, 1, 0)
    normal = np.stack([dx, dy, .28*np.ones_like(dx)], -1)
    normal = normal/np.linalg.norm(normal, axis=-1)[..., None]*127+128
    for name, data, quality in [('yew', colour, 88), ('relief', normal, 85)]:
        Image.fromarray(np.clip(data, 0, 255).astype('uint8')).save(
            out / (name+'.webp'), quality=quality, method=5)


def moss():
    # Wind-scoured velvet. Mottled alpha breaks up the edges of the mats.
    n = 512
    y,x = np.indices((n,n), dtype='f')
    def field(scale):
        tile = rng.normal(0, 1, (scale,scale)).astype('f')
        a = x*scale/n
        b = y*scale/n
        i,j = a.astype('i'),b.astype('i')
        return sum(tile[(j+t)%scale,(i+s)%scale]*dx*dy
                   for t,dy in [(0,1-b+j),(1,b-j)] for s,dx in [(0,1-a+i),(1,a-i)])
    turf = field(9)*.54 + field(24)*.46 + field(61)*.37 + field(126)*.26
    stems = field(212)*.72 + field(390)*.51 + field(n)*.21
    gold = smooth(.85,1.36,stems)
    l = 77 + 37*turf + 26*stems + 12*gold
    mask = 255*smooth(-.86,.86,turf+.5*stems+.68)
    rgba = np.stack([l*.83+39*gold, l+17*gold, l*.39+20*gold, mask], axis=-1)
    Image.fromarray(np.clip(rgba,0,255).astype('uint8')).save(out/'velvet.webp',quality=84)


def plants():
    rnd = Random(53)
    rand = rnd.uniform
    n = 1536
    canvas = Image.new("RGBA", (2*n, 2*n))
    brush = ImageDraw.Draw(canvas)

    def xy(z):
        return ((ox + z.real*size)*2, (oy + z.imag*size)*2)

    def colour(c, f=1):
        return tuple(min(255, int(k*f)) for k in c)

    def line(p, q, width, c):
        brush.line([xy(p), xy(q)], c, max(1, round(width*size*2)))

    def leaf(p, vec, width, c):
        # A folded blade with a pale rim, dark midrib and upturned tip.
        side = 1j*vec*width
        q = p+vec
        for k, s in [(.75, -1), (1.14, 1)]:
            edge = [p, p+.26*vec+.86*s*side, p+.72*vec+s*side, q]
            brush.polygon([xy(a) for a in edge], colour(c, k))
        line(p, p+.84*vec, .0011, colour(c, 1.42))

    def spray(p, d, length, count=17, fern=False):
        bend = rand(-.22, .22)
        stem = (127, 123, 53) if fern else (111, 77, 42)
        tint = rand(.82, 1.06)
        for i in range(count):
            t = i/count
            q = p+d*length/count
            line(p, q, .012*(1-t)+.003, stem)
            d *= complex(cos(bend/count), sin(bend/count))
            for s in [-1, 1]:
                a = s*(rand(.85, 1.26)-t*t*.6)
                vec = complex(cos(a), sin(a))*d
                if fern:
                    c, w = (97, 130, 48), .135
                else:
                    c, w = (53+30*t, 88+23*t, 45+14*t), .104
                sc = length*.29*rand(.74, 1.18)*(1-.54*t*t)
                leaf(p + d*rand(0, .017), vec*sc, w, colour(c, tint*rand(.65, 1.18)))
            p = q

    for j in range(3):
        size = n/2
        ox, oy = j % 2*size, j//2*size
        p = .5+.930j
        count = 18 if j == 2 else 13
        for i in range(count):
            t = i/count
            q = p + complex((j-1)*.071 + rand(-.05, .06), -.62)/count
            line(p, q, .027*(1-.82*t), (120, 115, 53) if j==2 else (97, 69, 45))
            for side in (-1, 1):
                a = -pi/2 + side*(1.12 - .5*t+rand(-.2, .18))
                if j == 2:
                    length = .29*(1-.71*t*t)*min(1, .53+4*t)
                else:
                    length = rand(.24, .38)*(1-.51*t)
                spray(p+1j*rand(-.016, .014), complex(cos(a), sin(a)), length, 14, j == 2)
            p = q
        spray(p, -1j, .246, 17, j == 2)
        if j == 1:
            for i in range(6):
                t = rnd.random()
                p = .5 + 1j*(.77-t*.6) + (.27-.17*t)*rand(-1, 1)
                for off, r, c in [(0,.018,(106,31,9)),(-.003j,.015,(192,48,13)),
                                  (.003+.004j,.007,(58,23,9)),(-.008-.011j,.003,(248,135,40))]:
                    brush.ellipse([xy(p+off-r*(1+1j)), xy(p+off+r*(1+1j))], c)
    size = n/4
    ox, oy = n/2, n/2
    for _ in range(105):
        p = rand(.1,.9)+.98j
        a = rand(-.09,.09)
        v = (a-1j)*rand(.23,.88)*(1-2*(p.real-.5)**2)
        c = colour((107, 125, 45), rand(.53, 1.23))
        for i in range(5):
            s = p+v*i/6
            leaf(s, v*complex(.22, rand(-.12,.12)), .11, colour(c, .4+i*.16))
    ox += size
    spray(.5+.97j, -1j, .85, 26)
    for j in range(2):
        ox, oy = n/2+j*size, 3*n/4
        c = [(151, 84, 34), (175, 129, 59)][j]
        p = .5+.78j
        line(.5+.96j, p, .022, c)
        for s in [-1, 1]:
            for i in range(12):
                t = i/12
                a = p-.71j*t
                b = p-.71j*(t+1/12)
                def rib(t):
                    w = sin(t*pi)**.66 * (.37+.045*sin(t*35+j))
                    return complex(w*s, -.03*t-.021*sin(t*23))
                brush.polygon([xy(a), xy(b), xy(b+rib(t+1/12)), xy(a+rib(t))],
                              colour(c, rand(.78,1.14)+s*.1))
                line(a, a+rib(t)*.95-.04j, .006, colour(c, 1.24))
        line(p, .5+.045j, .009, colour(c, 1.35))
    canvas.resize((n,n), Image.Resampling.LANCZOS).save(out/'sprays.webp', quality=91, method=5)


if __name__ == '__main__':
    bark()
    moss()
    plants()
