"""Tileable pigments and bump fields for the living carapace. NumPy, Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image

out = Path(__file__).parent
rng = np.random.default_rng(1313)
v, u = np.indices((640, 640), dtype="f") / 640


def field(x, y, nx, ny=None):
    ny = ny or nx
    grid = rng.uniform(-1, 1, (ny, nx)).astype("f")
    X, Y = x * nx, y * ny
    i, j = np.floor(X).astype("i"), np.floor(Y).astype("i")
    fx, fy = (X-i).astype("f"), (Y-j).astype("f")
    fx *= fx*(3-2*fx)
    fy *= fy*(3-2*fy)
    return sum(grid[(j+a) % ny, (i+b) % nx]*p*q for a,p in enumerate((1-fy, fy))
               for b,q in enumerate((1-fx, fx)))


def fractures(x, y, count, rows):
    # Distance to the two closest neighbouring centres. Warp the joints
    # at several scales before applying the fine edge wear.
    x, y = x*count, y*rows
    i, j = np.floor(x).astype("i"), np.floor(y).astype("i")
    ox, oy, pigment = rng.uniform(.04,.96,(3,rows,count)).astype("f")
    d = np.full_like(x, 100)
    second = d.copy()
    p = 0
    for a in range(-1, 2):
        for b in range(-1, 2):
            k = (j+b) % rows, (i+a) % count
            dist = ((x-i-a-ox[k])**2 + (y-j-b-oy[k])**2).astype("f")
            p = np.where(dist<d, pigment[k], p)
            second = np.minimum(second,np.maximum(dist,d))
            d = np.minimum(d,dist)
    return np.sqrt(second) - np.sqrt(d), p


def save(name, c, warm):
    rgb = np.stack([c+.5*warm,c,c-warm],axis=-1)
    Image.fromarray(np.clip(rgb,0,255).astype("uint8")).save(out/name, quality=89)


fine = rng.normal(0,1,u.shape).astype("f")
large = field(u,v,6) + .62*field(u,v,18) + .4*field(u,v,37)
grit = field(u,v,96) + .68*field(u,v,204) + .27*fine
x = u + .015*large + .003*field(u,v,56) + .0013*grit
y = v + .019*field(u,v,8) + .005*field(u,v,28) + .001*grit
crease, patch = fractures(x, y, 21, 17)
line = np.exp(-27*crease)
rim = np.exp(-350*(crease-.095)**2)
ring = field(x,y,11,101) + .52*field(x,y,61,198)
grain = 23*grit + 17*fine + 19*large
lichen = np.clip(2*large+.36*grit-1,0,1)
save("hide.webp", 177+49*patch+grain+19*ring-124*line+28*rim-21*lichen, 31*large+14*grit)
crack, _ = fractures(x, y, 4, 3)
layer = field(x,y,12,39)+.69*field(x,y,9,119) + .31*field(x,y,57,211)
fault = np.exp(-85*crack)*np.clip(.76+.9*field(x,y,4),0,1)
save("scute.webp", 208+29*layer+grain-152*fault+16*field(x,y,72,17), 14*layer-16*fault)
velvet = field(x,y,51)+.8*field(x,y,82)+.72*field(x,y,178)
save("humus.webp", 178 + 1.64*grain + 44*velvet - 45*line, 25*velvet + 18*large)

# Damp pigment beneath the glaze. Stretched radially across the caps.
dew = field(x,y,27,6) + .47*field(u,v,127,11)
save("honey.webp", (222+13*dew+8*large+9*grit+6*fine)[::2,::2], (7*dew)[::2,::2])
