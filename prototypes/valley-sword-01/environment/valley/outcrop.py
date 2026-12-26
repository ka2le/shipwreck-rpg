"""Bake the valley's shelf stone as glTF 2.0 with embedded buffers.
Offline only. Python 3.11, numpy, scipy, scikit-image, fast-simplification, trimesh.
The top is near local y=0. One local unit typically spans 4–10 metres.
"""
import base64
import json
from pathlib import Path

import fast_simplification
import numpy as np
from scipy import ndimage as nd
from skimage.measure import marching_cubes
import trimesh

# The north ridge bends round a long narrow cove. Two fingers reach south,
# separated by a deep reentrant. Preserve the bays down to the buried foot.
RIDGE = np.array([
    [-1.02, -.16], [-.91, -.38], [-.65, -.42], [-.59, -.25], [-.43, -.29],
    [-.33, -.63], [-.12, -.70], [.11, -.59], [.22, -.35], [.58, -.52],
    [.76, -.38], [.81, -.14], [.55, .013], [.99, .12], [1.04, .26], [.88, .43],
    [.55, .39], [.45, .53], [.18, .49], [.11, .26], [.02, .28], [-.11, .68],
    [-.29, .79], [-.49, .72], [-.59, .48], [-.41, .18], [-.72, .23], [-.79, .31], [-.99, .24],
])
ORIGIN = np.array([-1.18, -1.50, -.93])
CELL = .011


def ramp(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def bevel(a, b, radius):
    return np.maximum(a, b) + np.maximum(radius-abs(a-b), 0)**2/(4*radius)


def coast(x, z):
    inside = np.zeros_like(x+z, dtype=bool)
    nearest = np.full_like(x+z, 4)
    for (a, b), (u, v) in zip(RIDGE, np.roll(RIDGE, 1, axis=0)):
        i, j = u-a, v-b
        t = np.clip(((x-a)*i+(z-b)*j)/(i*i+j*j), 0, 1)
        nearest = np.minimum(nearest, (x-a-t*i)**2 + (z-b-t*j)**2)
        inside ^= ((b > z) != (v > z)) & (x < (u-a)*(z-b)/(v-b)+a)
    return np.sqrt(nearest)*np.where(inside, -1, 1).astype('f')


def sculpt():
    x, y, z = [np.arange(a, b, CELL, dtype='f').reshape(shape)
               for a, b, shape in zip(ORIGIN, [1.19, .23, .95],
                                      [(-1, 1, 1), (1, -1, 1), (1, 1, -1)])]
    rng = np.random.default_rng(433)

    def grain(across, vertical=0):
        shape = (x.size, y.size if vertical else 1, z.size)
        size = np.maximum(1, np.rint(np.multiply(shape, [across, vertical, across])*CELL)).astype(int)
        data = rng.standard_normal(size, dtype='f')
        return nd.zoom(data, np.divide(shape, size), order=1, mode='reflect')

    # Two families of fractures cross the crown. Each carries on down the wall
    # at a different rake. The east tip has slipped down and the south prow stands proud.
    edge = coast(x, z) + .032*grain(6) + .012*grain(17)
    depth = grain(3)
    west = .05*grain(4) + .018*grain(13)
    floor = .018*grain(3) + .009*grain(9) + .003*grain(31)
    floor += .05*ramp(.36, .52, z)*ramp(.01, -.2, x)
    floor -= .097*ramp(.61, .685, x+.17*z) + .036*ramp(-.54, -.59, x-.27*z)
    floor += .028*ramp(.16, .21, z-.13*x)
    u = x + .24*z + .24*y + west*.30
    v = z - .36*x - .15*y - west*.18
    fracture = np.maximum.reduce([
        ramp(.042, .007, abs(u-.655))*ramp(-.28, .13, z),
        ramp(.032, .003, abs(u+.543))*ramp(.18, -.12, z),
        ramp(.027, .001, abs(u-.214))*ramp(.19, .32, z),
        ramp(.041, .005, abs(v-.462))*ramp(.07, -.15, x),
        ramp(.032, .004, abs(v+.328))*ramp(.14, .51, x),
        ramp(.043, .005, abs(v+.474))*ramp(.27, -.05, x),
        ramp(.024, .004, abs(u+.112))*ramp(-.28, -.59, z),
    ])
    # A shallow broad wave of resistant stone overhangs the soft shale below.
    bed = y + .091*x - .11*z + .029*depth + .019*grain(7)
    line = bed + .302
    hollow = ramp(-.24, -.044, line)*ramp(.105, .011, line)
    buttress = ramp(-.43, .73, depth) * ramp(.12, -.04, line)
    wall = edge + .084*hollow*(1-.66*buttress) + .021*ramp(-.034, -.13, line)
    wall -= .075*buttress*ramp(.055, -.12, line)
    wall += .046*ramp(-.033, .013, abs(v+.171))*ramp(.3, .88, x)
    wall -= .055*ramp(-.015, .026, u-.39)*ramp(.08, .31, z)*ramp(.31, .28, z)
    wall += .031*ramp(-.015, .035, u+.27)*ramp(-.16, -.6, z)
    wall -= .04*ramp(-.055, .011, v+.59)*ramp(.56, .82, x)*ramp(-.32, -.6, y)
    wall -= .023*ramp(-.51, -.86, y)
    wall += .053*ramp(.061, .003, abs(bed+.598-.105*x))
    wall += .026*grain(5, 3) + .017*grain(13, 9) + .008*grain(24, 21)
    wall += .031*np.sin(19*u+west*5)*ramp(.018, -.07, y)

    # Smaller fallen shoulders along two low joints.
    def shoulder(x0, z0, h, width, reach):
        a, b = x-x0+.18*(y-h), z-z0-.09*(y-h)
        side = np.maximum(abs(a)-width, abs(b)-reach)
        side = np.maximum(side, abs(a*.72+b*.91)-.69*(width+reach))
        return bevel(side, y-h-.14*a+.36*b, .065) + .019*grain(9, 8)

    wall = np.minimum(wall, shoulder(-.76, .23, -.46, .137, .162))
    wall = np.minimum(wall, shoulder(.38, -.41, -.32, .217, .154))
    field = bevel(wall, y-floor, .058+.017*depth)
    field += fracture*(.028+.108*ramp(-.29, -.03, edge))
    field = bevel(field, -y-1.383, .117)
    field = bevel(field, abs(x)-1.065, .077)
    field = bevel(field, abs(z)-.842, .11)
    # Fill pinholes and shed tiny isolated chips before decimation.
    field = nd.grey_closing(nd.grey_opening(field, size=8), size=6)
    return nd.gaussian_filter(field, .98)


def light(field, mesh):
    # Trace the unsimplified solid in a Fibonacci hemisphere around each
    # vertex. Exposed ridges catch light, recesses retain damp slate.
    points = mesh.vertices
    normals = mesh.vertex_normals.copy()
    smooth = nd.gaussian_filter(field, 2.2)

    def sample(points):
        return nd.map_coordinates(smooth, ((points-ORIGIN)/CELL).T,
                                  order=1, mode='constant', cval=2.)

    slope = np.array([sample(points+v)-sample(points-v) for v in np.eye(3)*.016]).T
    slope /= np.maximum(1e-6, np.linalg.norm(slope, axis=1, keepdims=True))
    normals += slope*.65
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    total = np.zeros(len(points))
    shaded = total.copy()
    for i, t in enumerate(np.linspace(-.99, .99, 72)):
        a = i*2.39996323
        d = np.array([np.sqrt(1-t*t)*np.cos(a), t, np.sqrt(1-t*t)*np.sin(a)])
        cos = np.maximum((normals*d).sum(axis=1), 0)
        open_sky = np.ones_like(total)
        for dist in [.046, .082, .144, .235, .35, .50]:
            gap = sample(points+normals*.018+dist*d)
            open_sky *= ramp(-.02, .018, gap)
        total += cos
        shaded += cos*open_sky

    # Estimate edge wear over a larger radius than a single facet.
    n = normals*.055
    wear = sample(points+n)+sample(points-n)-2*sample(points)
    sky = np.clip(shaded/total, .035, 1)
    return normals, np.stack([sky, ramp(.001, .056, wear), ramp(-.002, -.055, wear), np.ones_like(sky)], axis=1)


def bake():
    field = sculpt()
    vertices, faces, _, _ = marching_cubes(field, 0, allow_degenerate=False)
    master = trimesh.Trimesh(ORIGIN + vertices*CELL, faces)
    master = max(master.split(only_watertight=False), key=lambda m: len(m.faces))
    gltf = dict(asset=dict(version='2.0', generator='outcrop.py'), scene=0,
                nodes=[], meshes=[], scenes=[], buffers=[], bufferViews=[], accessors=[])

    def attribute(data, kind, component, **options):
        size = len(gltf['accessors'])
        buffer.extend(bytes((-len(buffer)) % 4))
        gltf['bufferViews'].append(dict(buffer=len(gltf['buffers']),
                                        byteOffset=len(buffer), byteLength=data.nbytes))
        gltf['accessors'].append(dict(bufferView=size, componentType=component, type=kind,
                                      count=len(data), **options))
        buffer.extend(data.tobytes())
        return size

    for level, count in [('near', 4300), ('light', 1500), ('mid', 920), ('far', 216)]:
        v, f = fast_simplification.simplify(master.vertices.copy(), master.faces.copy(),
                                            target_count=count, agg=6)
        mesh = trimesh.Trimesh(v, f)
        assert mesh.is_volume and mesh.euler_number == 2, level
        print(level, len(mesh.faces), mesh.bounds.round(3))
        normal, relief = light(field, mesh)
        buffer = bytearray()
        v = mesh.vertices.astype('<f4')
        attributes = dict(POSITION=attribute(v, 'VEC3', 5126, min=v.min(0).tolist(), max=v.max(0).tolist()),
                          NORMAL=attribute(normal.astype('<f4'), 'VEC3', 5126),
                          _RELIEF=attribute(np.rint(relief*255).astype('u1'), 'VEC4', 5121, normalized=True))
        indices = attribute(mesh.faces.ravel().astype('<u2'), 'SCALAR', 5123)
        encoded = base64.b64encode(buffer).decode('ascii')
        gltf['buffers'].append(dict(byteLength=len(buffer), uri='data:application/octet-stream;base64,'+encoded))
        gltf['scenes'].append(dict(name=level, nodes=[len(gltf['nodes'])]))
        gltf['nodes'].append(dict(name='Shelf '+level, mesh=len(gltf['meshes'])))
        gltf['meshes'].append(dict(primitives=[dict(attributes=attributes, indices=indices)]))
    gltf['extras'] = dict(footprint=RIDGE.tolist())
    Path(__file__).with_suffix('.gltf.json').write_text(json.dumps(gltf, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    bake()
