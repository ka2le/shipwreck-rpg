"""Small deterministic GLB writer. Art coordinates in mm, pigments in sRGB."""
from collections import defaultdict
from pathlib import Path
import io
import json
import struct
import numpy as np
from scipy.interpolate import CubicSpline

HERE = Path(__file__).parent.resolve()
OUT = HERE.parents[2] / 'artifacts/mole-artist'
OUT.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(35862)
X, Y, Z = np.eye(3)
tau = 2*np.pi
mats, maps, joints = {}, {}, {}
batches = defaultdict(list)
clips = {}


def col(v):
    return np.asarray(v)[..., None]


def dot(a, b):
    return (a*b).sum(-1)


def norm(a):
    return np.linalg.norm(a, axis=-1)


def unit(a):
    return a / col(np.maximum(1e-14, norm(a)))


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def mix(a, b, t):
    return np.asarray(a)*(1-col(t)) + np.asarray(b)*col(t)


def curve(knots):
    a = np.array(knots, dtype=float)
    t = np.r_[0, np.cumsum(norm(np.diff(a[:, :3], axis=0)))]
    return CubicSpline(t/t[-1], a, bc_type='natural')


def joint(name, parent, pivot):
    joints[name] = (parent, np.array(pivot, dtype=float))


def material(name, rough=.6, metal=0, texture=None, mask=False, both=False, emission=None, bump=None):
    pbr = dict(roughnessFactor=rough, metallicFactor=metal)
    m = mats[name] = dict(name=name, pbrMetallicRoughness=pbr)
    if texture:
        pbr['baseColorTexture'] = dict(index=list(maps).index(texture))
    if mask:
        m.update(alphaMode='MASK', alphaCutoff=.38)
    if both:
        m['doubleSided'] = True
    if emission:
        m['emissiveFactor'] = emission
    if bump:
        m['normalTexture'] = dict(index=list(maps).index(bump[0]), scale=bump[1])
    return name


def grid(rows, sides, loop=True):
    ids = np.arange(rows*sides).reshape(rows, sides)[:-1]
    a, b = (ids, np.roll(ids, -1, 1)) if loop else (ids[:, :-1], ids[:, 1:])
    return np.stack([a, b, a+sides, a+sides, b, b+sides], -1).reshape(-1, 3)


def mesh(mat, skin, p, f, color, normals=None, uv=None, out=None, tangent=None):
    p = np.asarray(p, dtype=float).reshape(-1, 3)
    f = np.asarray(f, dtype=int).reshape(-1, 3)
    if normals is None or out is not None:
        a, b, c = p[f].transpose(1, 0, 2)
        fn = np.cross(b-a, c-a)
        if out is not None and dot(fn, np.broadcast_to(np.asarray(out).reshape(-1,3), p.shape)[f[:,0]]).sum()<0:
            f = f[:, ::-1]
            fn = -fn
        if normals is None:
            normals = np.zeros_like(p)
            for i in f.T:
                np.add.at(normals, i, fn)
    c = np.broadcast_to(np.asarray(color).reshape(-1, 3), p.shape)
    attrs = dict(POSITION=p*.001, NORMAL=unit(np.asarray(normals).reshape(-1, 3)), COLOR_0=c)
    if uv is not None:
        attrs['TEXCOORD_0'] = np.asarray(uv).reshape(-1, 2)
    if tangent is not None:
        attrs['TANGENT'] = np.asarray(tangent).reshape(-1, 4)
    if isinstance(skin, str) and skin in joints:
        ji = np.zeros((len(p), 4), dtype=int)
        ji[:,0] = list(joints).index(skin)
        skin = (ji, np.broadcast_to([1.,0,0,0], ji.shape))
    if isinstance(skin, tuple):
        attrs['JOINTS_0'], attrs['WEIGHTS_0'] = skin
        skin = 'Wreck mole'
    assert all(len(v)==len(p) and np.isfinite(v).all() for v in attrs.values()), mat
    assert (norm(attrs['NORMAL'])>.999).all(), mat
    batches[skin, mat].append((attrs, f))


def patch(mat, skin, p, color, out, normals=None, loop=True, uv=None):
    mesh(mat, skin, p, grid(*p.shape[:2], loop), color, normals, uv, out)


def ball(mat, skin, center, radii, color, basis=None, sides=12, rows=8):
    a, b = np.arange(sides)[None,:]*tau/sides, np.linspace(-1.569, 1.569, rows)[:,None]
    n = np.stack(np.broadcast_arrays(np.cos(a)*np.cos(b), np.sin(b), np.sin(a)*np.cos(b)), -1)
    basis = np.eye(3) if basis is None else np.asarray(basis)
    p = center+n*radii@basis
    normal = unit((n/radii)@basis)
    patch(mat, skin, p, color(n) if callable(color) else color, normal, normal)


def frames(direction):
    u = np.eye(3)[np.argmin(abs(direction[0]))]
    vec = []
    for axis in direction:
        u = unit(u-axis*dot(u,axis))
        vec.append(u)
    return np.asarray(vec), np.cross(direction, vec)


def tube(mat, skin, knots, color, sides=7, rows=12):
    path = curve(knots)
    t = np.linspace(0, 1, rows)
    a = path(t)
    axis = unit(path(t,1)[:,:3])
    u, v = frames(axis)
    s = np.arange(sides)*tau/sides
    n = col(np.cos(s))*u[:,None,:] + col(np.sin(s))*v[:,None,:]
    p = a[:,None,:3] + n*a[:,None,3:4]
    c = color(t) if callable(color) else np.asarray(color)
    if c.ndim==2:
        c = np.broadcast_to(c[:,None,:], p.shape)
    patch(mat, skin, p, c, n, n)


def export(path):
    binary = bytearray()
    g = dict(asset=dict(version='2.0', generator='Shipwreck RPG / Wreck mole'), scene=0,
             scenes=[dict(nodes=[])], nodes=[], skins=[], meshes=[], materials=[],
             bufferViews=[], accessors=[], images=[], textures=[], animations=[])

    def push(b, target=None):
        binary.extend(bytes(-len(binary)%4))
        v = dict(buffer=0, byteOffset=len(binary), byteLength=len(b))
        if target:
            v['target'] = target
        binary.extend(b)
        g['bufferViews'].append(v)
        return len(g['bufferViews'])-1

    def accessor(a, dtype='f', bounds=False, target=34962, normalized=False):
        x = np.asarray(a, dtype=dtype)
        desc = dict(bufferView=push(x.tobytes(), target),
                    componentType={'f':5126,'B':5121,'H':5123,'I':5125}[dtype],
                    count=len(x), type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[x.size//len(x)])
        if bounds:
            desc.update(min=np.atleast_1d(x.min(0)).tolist(), max=np.atleast_1d(x.max(0)).tolist())
        if normalized:
            desc['normalized'] = True
        g['accessors'].append(desc)
        return len(g['accessors'])-1

    def node(name, parent=None, **kw):
        nodes[name] = len(g['nodes'])
        if parent:
            g['nodes'][nodes[parent]].setdefault('children', []).append(nodes[name])
        else:
            g['scenes'][0]['nodes'].append(nodes[name])
        g['nodes'].append(dict(name=name, **kw))

    nodes, pivots = {}, []
    for name, (parent, pivot) in joints.items():
        local = pivot - (joints[parent][1] if parent else 0)
        node(name, parent, translation=(local*.001).tolist())
        inv = np.eye(4)
        inv[3,:3] = -pivot*.001
        pivots.append(inv)
    g['skins'].append(dict(name='Gatherer', joints=list(nodes.values()), skeleton=0,
                           inverseBindMatrices=accessor(pivots, target=None)))
    for name, image in maps.items():
        buf = io.BytesIO()
        image.save(buf, format='PNG')
        g['textures'].append(dict(source=len(g['images'])))
        g['images'].append(dict(name=name, mimeType='image/png', bufferView=push(buf.getvalue())))
    objects = {}
    tris = 0
    for (group, mat), parts in batches.items():
        if group not in objects:
            node(group, mesh=len(g['meshes']), **({'skin':0} if group=='Wreck mole' else {}))
            objects[group] = dict(name=group, primitives=[])
            g['meshes'].append(objects[group])
        p = [a for a, _ in parts]
        offset = np.cumsum([0]+[len(a['POSITION']) for a in p[:-1]])
        f = np.concatenate([frag[1]+k for frag,k in zip(parts,offset)])
        attrs = {}
        for attr in p[0]:
            v = np.concatenate([a[attr] for a in p])
            if attr=='COLOR_0':
                srgb = np.clip(v/255, 0, 1)
                linear = np.where(srgb<=.04045, srgb/12.92, ((srgb+.055)/1.055)**2.4)
                attrs[attr] = accessor(np.column_stack((np.rint(linear*65535),np.full(len(v),65535))), 'H', normalized=True)
            elif attr=='JOINTS_0':
                attrs[attr] = accessor(v, 'B')
            elif attr=='WEIGHTS_0':
                packed = np.rint(v*65535).astype(int)
                packed[:,0] += 65535-packed.sum(1)
                attrs[attr] = accessor(packed, 'H', normalized=True)
            else:
                attrs[attr] = accessor(v, bounds=attr=='POSITION')
        assert len(v)>f.max() and f.min()>=0, mat
        idx = accessor(f.ravel(), 'H' if len(v)<65535 else 'I', target=34963)
        if mats[mat] not in g['materials']:
            g['materials'].append(mats[mat])
        objects[group]['primitives'].append(dict(attributes=attrs, indices=idx, material=g['materials'].index(mats[mat])))
        print(f'{mat:25s}{len(v):7d} verts, {len(f):7d} tris')
        tris += len(f)
    for name, channels in clips.items():
        animation = dict(name=name, channels=[], samplers=[])
        times = {}
        for (bone, prop), (time, values) in channels.items():
            if tuple(time) not in times:
                times[tuple(time)] = accessor(time, bounds=True, target=None)
            sampler = dict(input=times[tuple(time)], output=accessor(values, target=None), interpolation='LINEAR')
            animation['channels'].append(dict(sampler=len(animation['samplers']), target=dict(node=nodes[bone],path=prop)))
            animation['samplers'].append(sampler)
        g['animations'].append(animation)
    for field in ('animations','textures','images'):
        if not g[field]:
            del g[field]
    binary.extend(bytes(-len(binary)%4))
    g['buffers'] = [dict(byteLength=len(binary))]
    js = json.dumps(g, separators=(',', ':')).encode('utf-8')
    js += b' '*(-len(js)%4)
    head = struct.pack('<4sIII4s', b'glTF', 2, 28+len(js)+len(binary), len(js), b'JSON')
    path.write_bytes(head+js+struct.pack('<I4s',len(binary),b'BIN')+binary)
    print(path, path.stat().st_size, 'bytes', tris, 'triangles')
