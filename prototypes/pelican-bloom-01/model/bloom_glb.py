"""Indexed patches and a portable, single-clip glTF 2.0 writer."""
from collections import defaultdict
from io import BytesIO
import json
from pathlib import Path
import struct
import numpy as np
from scipy.interpolate import PchipInterpolator

X, Y, Z = np.eye(3)
PI = np.pi
DURATION = 6.0
# Fraction of the closing movement at each sculpted shape.
PHASES = np.array([0, .24, .50, .72, .87, 1.])
meshes = defaultdict(list)
materials = {}
maps = {}


def col(v):
    return np.asarray(v)[..., None]


def unit(v):
    return v / col(np.maximum(np.linalg.norm(v, axis=-1), 1.e-10))


def mix(a, b, t):
    return np.asarray(a) + col(t) * (np.asarray(b) - a)


def smooth(lo, hi, x):
    s = np.clip((x-lo)/(hi-lo), 0, 1)
    return s*s*(3-2*s)


def uv(u, v):
    return np.stack(np.broadcast_arrays(u, v), -1)


def material(name, rough, base=None, bump=None, scale=.4, glow=None, both=False):
    pbr = dict(metallicFactor=0, roughnessFactor=rough)
    m = materials[name] = dict(name=name, pbrMetallicRoughness=pbr)
    if base:
        pbr['baseColorTexture'] = dict(index=list(maps).index(base))
    if bump:
        m['normalTexture'] = dict(index=list(maps).index(bump), scale=scale)
    if both:
        m['doubleSided'] = True
    if glow:
        m['emissiveFactor'] = glow
        if base:
            m['emissiveTexture'] = pbr['baseColorTexture']
    return name


def patch(mat, poses, color, tex=None, *, loop=False, flip=False, tangent=None, normals=None):
    """All poses share topology. Keep stable width tangents across leaf bends."""
    p = np.array(poses, float)
    keys, rows, cols, dim = p.shape
    assert keys in (1, len(PHASES)) and dim == 3
    ids = np.arange(rows*cols).reshape(rows, cols)
    a, b = ids[:-1], np.roll(ids[:-1], -1, axis=1)
    if not loop:
        a, b = a[:, :-1], b[:, :-1]
    f = np.stack([a, b, a+cols, b, b+cols, a+cols], -1).reshape(-1, 3)
    if flip:
        f = f[:, ::-1]
    if normals is None:
        along = np.gradient(p, axis=1)
        across = np.roll(p, -1, axis=2)-np.roll(p, 1, axis=2) if loop else np.gradient(p, axis=2)
        normals = unit(np.cross(across, along)) * (-1 if flip else 1)
    assert np.min(np.linalg.norm(normals, axis=-1)) > .999, mat
    pos = p.reshape(keys, -1, 3)*.001  # mm to m
    nrm = np.asarray(normals).reshape(keys, -1, 3)
    attrs = dict(POSITION=pos[0], NORMAL=nrm[0], COLOR_0=np.broadcast_to(color, p.shape[1:]).reshape(-1, 3))
    if tex is not None:
        attrs['TEXCOORD_0'] = tex.reshape(-1, 2)
        if tangent is not None:
            v, sign = tangent
            t = np.broadcast_to(v, p.shape[1:]).reshape(-1, 3)
            t = unit(t - nrm[0]*col(np.sum(t*nrm[0], axis=-1)))
            attrs['TANGENT'] = np.column_stack((t, np.full(len(t), sign)))
    meshes[mat, keys].append((attrs, f, pos[1:]-pos[0], nrm[1:]-nrm[0]))


def clip():
    # A short reading pause at the half-fold. Release the interlocked seams
    # more slowly than they close. PCHIP keeps the shape weights nonnegative.
    t = np.linspace(0, DURATION, 181)
    knots = [0,.38,.96,1.37,1.62,1.99,2.24,2.56,3.38,3.78,4.07,4.50,5.04,5.72,6]
    phase = PchipInterpolator(knots, [0,0,.24,.49,.51,.72,.87,1,1,.87,.72,.50,.24,0,0])(t)
    basis = np.eye(len(PHASES))
    w = np.column_stack([np.interp(phase, PHASES, v) for v in basis])
    # Ease the abrupt bend between adjacent sculpts with a short convolution.
    w = np.column_stack([np.convolve(row, [1/16,4/16,6/16,4/16,1/16], 'same') for row in w.T])
    return t, w[:, 1:]


def export():
    path = Path(__file__).with_name('pelican-bloom.glb')
    data = bytearray()
    g = dict(asset=dict(version='2.0', generator='Shipwreck RPG / Pelican bloom'),
             scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='Pelican bloom', children=[])],
             meshes=[], materials=list(materials.values()), bufferViews=[], accessors=[], images=[], textures=[])
    anim = dict(name='Brace', samplers=[], channels=[])
    g['animations'] = [anim]

    def push(b, target=None):
        data.extend(bytes(-len(data) % 4))
        v = dict(buffer=0, byteOffset=len(data), byteLength=len(b))
        if target:
            v['target'] = target
        data.extend(b)
        g['bufferViews'].append(v)
        return len(g['bufferViews'])-1

    def accessor(a, dtype='f', bounds=False, target=34962):
        v = np.asarray(a, dtype=dtype)
        assert np.isfinite(v).all()
        desc = dict(bufferView=push(v.tobytes(), target),
                    componentType={'f':5126,'B':5121,'H':5123}[dtype],
                    count=len(v), type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4'}[v.size//len(v)])
        if bounds:
            desc.update(min=np.atleast_1d(v.min(0)).tolist(), max=np.atleast_1d(v.max(0)).tolist())
        if dtype == 'B':
            desc['normalized'] = True
        g['accessors'].append(desc)
        return len(g['accessors'])-1

    for name, image in maps.items():
        buf = BytesIO()
        image.save(buf, format='JPEG', quality=94, subsampling=0, optimize=True)
        g['textures'].append(dict(source=len(g['images'])))
        g['images'].append(dict(name=name, mimeType='image/jpeg', bufferView=push(buf.getvalue())))
    t, w = clip()
    anim['samplers'].append(dict(input=accessor(t, bounds=True, target=None),
                                 output=accessor(w.ravel(), target=None), interpolation='LINEAR'))
    total = 0
    for (mat, keys), fragments in meshes.items():
        attrs, faces, pp, nn = zip(*fragments)
        offsets = np.cumsum([0]+[len(a['POSITION']) for a in attrs[:-1]])
        f = np.concatenate([face+k for face, k in zip(faces, offsets)])
        total += len(f)
        out = {}
        for attr in attrs[0]:
            v = np.concatenate([a[attr] for a in attrs])
            if attr == 'COLOR_0':
                u = np.clip(v/255, 0, 1)
                linear = np.where(u<=.04045, u/12.92, ((u+.055)/1.055)**2.4)
                out[attr] = accessor(np.column_stack((np.rint(linear*255), np.full(len(v),255))), 'B')
            else:
                out[attr] = accessor(v, bounds=attr=='POSITION')
        assert len(v) < 65535
        prim = dict(attributes=out, indices=accessor(f.ravel(), 'H', target=34963),
                    material=list(materials).index(mat))
        node_id = len(g['nodes'])
        name = mat if keys > 1 else mat+' at ground'
        mesh = dict(name=name, primitives=[prim])
        g['nodes'][0]['children'].append(node_id)
        g['nodes'].append(dict(name=name, mesh=len(g['meshes'])))
        g['meshes'].append(mesh)
        if keys > 1:
            mesh['weights'] = [0.]*(keys-1)
            mesh['extras'] = dict(targetNames=['Rising','Pleated','Retracting','Locking','Braced'])
            dp, dn = np.concatenate(pp, axis=1), np.concatenate(nn, axis=1)
            prim['targets'] = [dict(POSITION=accessor(p, bounds=True), NORMAL=accessor(n)) for p, n in zip(dp, dn)]
            anim['channels'].append(dict(sampler=0, target=dict(node=node_id, path='weights')))
        print(f'{name:30s}{len(v):7d} verts, {len(f):7d} tris')
    data.extend(bytes(-len(data) % 4))
    g['buffers'] = [dict(byteLength=len(data))]
    js = json.dumps(g, separators=(',',':')).encode('utf-8')
    js += b' '*(-len(js) % 4)
    head = struct.pack('<4sIII4s', b'glTF', 2, 28+len(js)+len(data), len(js), b'JSON')
    path.write_bytes(head+js+struct.pack('<I4s',len(data),b'BIN\0')+data)
    print(total, 'triangles,', path.stat().st_size, 'bytes')
