"""Small static-mesh toolbox. Work in millimetres and author colour in sRGB."""
import io
import json
import struct
from collections import defaultdict

import numpy as np
from scipy.interpolate import CubicSpline

X, Y, Z = np.eye(3)
rng = np.random.default_rng(2476)
parts, materials, maps = defaultdict(list), {}, {}


def col(v):
    return np.asarray(v)[..., None]


def dot(a, b):
    return np.sum(a * b, axis=-1)


def unit(v):
    return v / col(np.maximum(np.linalg.norm(v, axis=-1), 1e-12))


def mix(a, b, t):
    return np.asarray(a) + col(t) * (np.asarray(b) - a)


def smooth(a, b, t):
    w = np.clip((t-a)/(b-a), 0, 1)
    return w*w*(3-2*w)


def circles(n):
    return np.arange(n)*np.pi*2/n


def spline(rows):
    a = np.array(rows, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a[:, :3], axis=0), axis=1))]
    return CubicSpline(d/d[-1], a, bc_type='natural')


def material(name, rough, base=None, bump=None, strength=.4, cut=False, both=False, emission=None):
    pbr = dict(metallicFactor=0, roughnessFactor=rough)
    m = materials[name] = dict(name=name, pbrMetallicRoughness=pbr)
    if base:
        pbr['baseColorTexture'] = dict(index=list(maps).index(base))
    if bump:
        m['normalTexture'] = dict(index=list(maps).index(bump), scale=strength)
    if both or cut:
        m['doubleSided'] = True
    if cut:
        m.update(alphaMode='MASK', alphaCutoff=.30)
    if emission:
        m['emissiveFactor'] = emission
    return name


def mesh(name, pos, faces, color, normals=None, uv=None, outward=None, tangent=None):
    p = np.asarray(pos).reshape(-1, 3)
    f = np.asarray(faces, int).reshape(-1, 3)
    if normals is None or outward is not None:
        a, b, c = p[f].transpose(1, 0, 2)
        fn = np.cross(b-a, c-a)
        if outward is not None and dot(fn, np.asarray(outward).reshape(-1, 3)[f[:, 0]]).sum() < 0:
            f = f[:, ::-1]
            fn = -fn
        if normals is None:
            normals = np.zeros_like(p, dtype=float)
            for i in f.T:
                np.add.at(normals, i, fn)
    c = np.broadcast_to(np.asarray(color).reshape(-1, 3), p.shape)
    attrs = dict(POSITION=p*.001, NORMAL=unit(np.asarray(normals).reshape(-1, 3)), COLOR_0=c)
    if uv is not None:
        attrs['TEXCOORD_0'] = np.asarray(uv).reshape(-1, 2)
    if tangent is not None:
        attrs['TANGENT'] = np.asarray(tangent).reshape(-1, 4)
    assert all(len(a)==len(p) and np.isfinite(a).all() for a in attrs.values()), name
    assert np.min(np.linalg.norm(attrs['NORMAL'], axis=-1)) > .999, name
    parts[name].append((attrs, f))


def grid(rows, count, loop=True):
    ids = np.arange(rows*count).reshape(rows, count)
    a = ids[:-1] if loop else ids[:-1, :-1]
    b = np.roll(ids[:-1], -1, axis=1) if loop else ids[:-1, 1:]
    return np.stack([a, b, a+count, b, b+count, a+count], -1).reshape(-1, 3)


def patch(name, p, color, outward, normals=None, loop=True, uv=None):
    mesh(name, p, grid(*p.shape[:2], loop), color, normals, uv, outward)


def ball(name, center, radii, color, basis=None, sides=18, rows=12):
    a, b = circles(sides)[None, :], np.linspace(-1.568, 1.568, rows)[:, None]
    n = np.stack(np.broadcast_arrays(np.cos(a)*np.cos(b), np.sin(b), np.sin(a)*np.cos(b)), -1)
    basis = np.eye(3) if basis is None else np.asarray(basis)
    p = center+n*radii@basis
    normal = unit((n/radii)@basis)
    patch(name, p, color(n) if callable(color) else color, normal, normal)


def tube(name, path, color, rows=14, sides=7):
    t = np.linspace(0, 1, rows)
    a = spline(path)(t)
    axis = unit(np.gradient(a[:, :3], axis=0))
    ref = np.eye(3)[np.argmin(abs(axis[0]))]
    u = []
    for d in axis:
        ref = unit(ref-d*dot(d, ref))
        u.append(ref)
    u = np.asarray(u)
    v = np.cross(axis, u)
    n = col(np.cos(circles(sides)))*u[:, None, :] + col(np.sin(circles(sides)))*v[:, None, :]
    p = a[:, None, :3] + n*a[:, None, 3:4]
    c = color(t) if callable(color) else np.asarray(color)
    if c.ndim==2:
        c = np.broadcast_to(c[:, None, :], p.shape)
    patch(name, p, c, n, n)


def export(path):
    data = bytearray()
    mesh = dict(name='Whale-side scavenger', primitives=[])
    g = dict(asset=dict(version='2.0', generator='Shipwreck RPG / Grip study'), scene=0,
             scenes=[dict(nodes=[0])], nodes=[dict(name='Octo-rat', mesh=0)], meshes=[mesh],
             materials=[], bufferViews=[], accessors=[], images=[], textures=[])

    def push(b, target=None):
        data.extend(bytes(-len(data)%4))
        v = dict(buffer=0, byteOffset=len(data), byteLength=len(b))
        if target:
            v['target'] = target
        data.extend(b)
        g['bufferViews'].append(v)
        return len(g['bufferViews'])-1

    def accessor(a, dtype='f', bounds=False, target=34962):
        x = np.asarray(a, dtype=dtype)
        desc = dict(bufferView=push(x.tobytes(), target),
                    componentType={'f':5126,'B':5121,'H':5123,'I':5125}[dtype],
                    count=len(x), type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4'}[x.size//len(x)])
        if bounds:
            desc.update(min=x.min(0).tolist(), max=x.max(0).tolist())
        if dtype=='B':
            desc['normalized'] = True
        g['accessors'].append(desc)
        return len(g['accessors'])-1

    for name, image in maps.items():
        buf = io.BytesIO()
        image.save(buf, format='PNG')
        g['textures'].append(dict(source=len(g['images'])))
        g['images'].append(dict(name=name, mimeType='image/png', bufferView=push(buf.getvalue())))
    for name, fragments in parts.items():
        p = [a for a, _ in fragments]
        off = np.cumsum([0]+[len(a['POSITION']) for a in p[:-1]])
        f = np.concatenate([frag[1]+k for frag, k in zip(fragments, off)])
        attrs = {}
        for attr in p[0]:
            v = np.concatenate([a[attr] for a in p])
            if attr=='COLOR_0':
                srgb = np.clip(v/255, 0, 1)
                linear = np.where(srgb<=.04045, srgb/12.92, ((srgb+.055)/1.055)**2.4)
                attrs[attr] = accessor(np.column_stack((np.rint(linear*255), np.full(len(v),255))), 'B')
            else:
                attrs[attr] = accessor(v, bounds=attr=='POSITION')
        assert len(v)>f.max() and f.min()>=0, name
        idx = accessor(f.ravel(), 'H' if len(v)<65535 else 'I', target=34963)
        mesh['primitives'].append(dict(attributes=attrs, indices=idx, material=len(g['materials'])))
        g['materials'].append(materials[name])
        print(f'{name:24s}{len(v):7d} verts, {len(f):7d} tris')
    data.extend(bytes(-len(data)%4))
    g['buffers'] = [dict(byteLength=len(data))]
    js = json.dumps(g, separators=(',', ':')).encode('utf-8')
    js += b' '*(-len(js)%4)
    out = struct.pack('<4sIII4s', b'glTF', 2, 28+len(js)+len(data), len(js), b'JSON')
    path.write_bytes(out+js+struct.pack('<I4s', len(data), b'BIN')+data)
    print(path, path.stat().st_size, 'bytes')
