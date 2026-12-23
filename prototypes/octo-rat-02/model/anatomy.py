"""One smooth field for the entire hide, including all four rolled flippers."""
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from geometry import X, Y, Z, spline, unit, dot, col, smooth

# z, spine x, centre y, breadth radius, height radius. The weight shifts
# laterally as the spine uncurls over the splayed forelimbs.
STATIONS = np.array([
    [-540, -32, 127,   2,   2],
    [-521, -28, 132,  76,  65],
    [-482, -24, 139, 121, 104],
    [-420, -19, 151, 149, 133],
    [-316, -11, 163, 151, 151],
    [-198,  -1, 153, 135, 144],
    [-108,   9, 138, 126, 128],
    [ -30,  20, 127, 131, 118],
    [  80,  27, 128, 144, 123],
    [ 171,  29, 130, 143, 124],
    [ 273,  26, 142, 128, 108],
    [ 333,  23, 149, 116, 100],
    [ 382,  19, 150, 100,  91],
    [ 435,  14, 147,  74,  75],
    [ 491,   9, 138,  51,  55],
    [ 526,   5, 125,  39,  39],
    [ 555,   2, 117,  24,  23],
    [ 566,   1, 115,   2,   2],
])
section = CubicSpline(STATIONS[:, 0], STATIONS[:, 1:])

# Each section carries a transverse radius, thickness radius and roll.
# The great arc of the near arm turns its pad face out towards the observer.
ARMS = [
    [
        [-54,132,147,142,107,0],[-146,123,166,135,97,0],
        [-242,98,190,106,82,0],[-337,74,222,82,68,0],
        [-410,53,270,72,57,0],[-464,43,336,69,47,12],
        [-485,48,399,60,44,38],[-472,52,456,52,39,61],
        [-453,52,512,46,32,72],[-452,43,564,37,25,79],
        [-472,26,607,24,18,70],[-499,8,635,10,8,44],
        [-511,2,641,4,4,25],
    ],
    [
        [104,130,148,146,107,0],[186,109,176,139,92,0],
        [246,80,254,106,74,0],[248,56,353,85,57,0],
        [222,43,450,67,46,-7],[220,34,536,51,37,-10],
        [241,29,610,42,32,-14],[259,26,690,33,26,-18],
        [247,17,750,21,17,-24],[222,6,785,8,6,-14],
        [214,2,790,4,4,-10],
    ],
    [
        [-70,166,-288,124,122,0],[-122,168,-210,115,107,0],
        [-180,120,-203,83,81,0],[-225,76,-215,58,60,0],
        [-279,43,-218,43,46,-5],[-326,34,-190,39,39,2],
        [-333,31,-145,38,35,7],[-312,25,-94,32,28,12],
        [-286,18,-54,23,21,14],[-275,10,-10,13,11,26],
        [-286,2,19,4,4,15],
    ],
    [
        [99,163,-308,136,127,0],[149,157,-241,117,105,0],
        [218,103,-267,79,79,0],[258,65,-342,62,62,0],
        [251,44,-427,52,47,-2],[216,35,-505,45,38,-8],
        [193,30,-590,39,34,-16],[168,27,-664,35,30,-17],
        [118,21,-735,27,23,-19],[57,13,-774,18,15,-18],
        [-4,2,-779,5,5,-9],
    ],
]


class Limb:
    def __init__(self, path):
        self.curve = spline(path)
        # Uniform section lookups for the coat and pad placement.
        self.t = np.linspace(0, 1, 241)
        self.centres = self.curve(self.t)[:, :3]
        self.tree = cKDTree(self.centres)
        self.length = np.linalg.norm(np.diff(self.centres, axis=0), axis=1).sum()

    def frame(self, t):
        p = self.curve(t)
        axis = self.curve(t, 1)[..., :3]
        along = unit(axis - col(axis[..., 1])*Y)
        right = np.cross(Y, along)
        a = col(np.deg2rad(p[..., 5]))
        u = np.cos(a)*right - np.sin(a)*Y
        v = np.cos(a)*Y + np.sin(a)*right
        return p[..., :3], u, v, along, p[..., 3], p[..., 4]


limbs = [Limb(path) for path in ARMS]


def union(a, b, k):
    return np.minimum(a, b)-.25*k*np.maximum(0, 1-abs(a-b)/k)**2


def ellipsoid(x, y, z, center, radii, pitch=0):
    x, y, z = x-center[0], y-center[1], z-center[2]
    if pitch:
        y, z = (y-z*pitch)/np.hypot(1,pitch), (z+y*pitch)/np.hypot(1,pitch)
    return (np.sqrt((x/radii[0])**2+(y/radii[1])**2+(z/radii[2])**2)-1)*min(radii)


def trunk(x, y, z):
    cap = np.clip(z, -540, 566)
    center, level, width, height = np.moveaxis(section(cap), -1, 0).astype(np.float32)
    a = abs(x-center)
    d = (np.sqrt((a/width)**2 + ((y-level)/height)**2)-1)*np.minimum(width, height)
    d = np.where(z==cap, d, np.maximum(d, abs(z-cap)-3))
    # Oblique rump and flank creases, the cheek mass and the paired whisker pads.
    for c, r, k, pitch in [
        ((101,152,-293),(106,124,152),39,.11),
        ((124,160,-202),(109,104,121),26,-.27),
        ((100,79,-82),(42,45,173),28,-.12),
        ((95,89,35),(53,44,138),30,-.26),
        ((68,123,373),(44,48,66),26,.27),
        ((47,184,428),(32,34,56),17,-.37),
        ((0,86,456),(45,25,79),17,.16),
        ((20,118,520),(25,28,37),14,-.24),
    ]:
        d = union(d, ellipsoid(a,y,z,c,r,pitch), k)
    # Sockets and the closure line of the lower lip.
    d = -union(-d, ellipsoid(a,y,z,(66,177,451),(19,16,19),-.23), 6)
    d = -union(-d, ellipsoid(a,y,z,(39,92,505),(14,3.8,43),.10), 3)
    return d


def sweep(volume, axes, step, limb, k):
    # Local anisotropic kernels give the whole fleshy root a broad transition,
    # while the last centimetres can curl and roll without inflating the tip.
    field = np.full_like(volume, 200)
    ts = np.linspace(0, 1, int(limb.length/3.8))
    for at,pos,u,v,t,w,h in zip(ts, *limb.frame(ts)):
        r = max(6, w*.62)
        extent = (1 + k*(1-smooth(.25,.57,at))/min(w,h))
        pad = extent*np.sqrt((u*w)**2 + (v*h)**2 + (t*r)**2) + 10
        box = tuple(slice(max(0,int((p-b-a[0])/step)),int((p+b-a[0])/step)+1)
                    for a,p,b in zip(axes,pos,pad))
        x,y,z = np.ix_(*(a[s]-p for a,s,p in zip(axes,box,pos.astype(np.float32))))
        def sq(axis, radius):
            i, j, l = (axis/radius).astype(np.float32)
            return (x*i + y*j + z*l)**2
        d = (np.sqrt(sq(u,w)+sq(v,h)+sq(t,r))-1)*np.float32(min(w,h))
        np.minimum(field[box], d, out=field[box])
    # These are distances to a family of kernels. Only blend at the roots.
    # Localise the smoothing so nearby tips can almost touch with a gap.
    x,y,z = np.ix_(*axes)
    root = limb.centres[0]
    d = np.sqrt((x-root[0])**2 + (y-root[1])**2 + (z-root[2])**2)
    return union(volume, field, 1 + k*smooth(395,183,d))


def sculpt(step=4.2):
    axes = [np.arange(a,b,step,dtype=np.float32) for a,b in
            [(-600,465),(-20,375),(-825,825)]]
    x,y,z = np.ix_(*axes)
    p = trunk(x, y, z)
    for i, limb in enumerate(limbs):
        p = sweep(p, axes, step, limb, 87 if i<2 else 44)
    # Round off the contact line while allowing the undersides to spread.
    p = -union(-p, np.minimum(y-.6, y*.7+2.), 7.)
    p = gaussian_filter(p, .49)
    verts, f, _, _ = marching_cubes(p, 0, allow_degenerate=False, gradient_direction='ascent')
    # Smooth the irregular sampling of oblique sections before applying the
    # surface pigment. The normals come directly from the continuous field.
    def sample(field, offset):
        return map_coordinates(field, verts.T+col(offset), order=1, mode='nearest')
    n = unit(np.stack([sample(p,d)-sample(p,-d) for d in np.eye(3)], axis=-1).astype(float))
    points = verts.astype(float)*step + np.array([a[0] for a in axes])
    # Darken creases and undercuts with two local occlusion radii.
    dense = (p<0).astype(np.float32)
    cavity = sum(sample(gaussian_filter(dense, sigma/step), (0,0,0)) for sigma in (11, 28))
    shade = 1-.28*smooth(.90,1.42,cavity)
    return points, f, n, shade
