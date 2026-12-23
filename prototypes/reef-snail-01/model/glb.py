"""A small glTF 2.0 writer for textured parametric surfaces and cyclic shape keys."""

from io import BytesIO
import json
import struct
from collections import defaultdict

import numpy as np
from PIL import Image


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-14)


def normals(p, flip):
    # The first and last column are the same meridian with different UVs.
    rings = p[:, :-1]
    across = np.roll(rings, -1, 1) - np.roll(rings, 1, 1)
    along = np.gradient(rings, axis=0)
    n = unit(np.cross(across, along)) * (-1 if flip else 1)
    tangent = np.concatenate((unit(across), np.full(n.shape[:2] + (1,), -1 if flip else 1)), 2)
    return [np.concatenate((a, a[:, :1]), 1) for a in (n, tangent)]


def linear_colors(rgb):
    x = np.clip(rgb/255, 0, 1)
    linear = np.where(x < .04045, x/12.92, ((x + .055)/1.055)**2.4)
    return np.rint(np.column_stack((linear, np.ones(len(x))))*255)


class Asset:
    def __init__(self, variant):
        self.data = bytearray()
        self.parts = defaultdict(list)
        self.names = []
        self.g = dict(asset=dict(version='2.0', generator='Shipwreck RPG / Reef snail'),
                      scene=0, scenes=[dict(nodes=[0])], meshes=[], accessors=[],
                      nodes=[dict(name='Reef snail · ' + variant, children=[])],
                      bufferViews=[], materials=[], images=[], textures=[],
                      extensionsUsed=['KHR_materials_emissive_strength'])

    def push(self, data, target=None):
        self.data.extend(bytes(-len(self.data) % 4))
        v = dict(buffer=0, byteLength=len(data), byteOffset=len(self.data))
        if target:
            v['target'] = target
        self.g['bufferViews'].append(v)
        self.data.extend(data)
        return len(self.g['bufferViews'])-1

    def accessor(self, x, dtype='f', bounds=False, target=34962):
        v = np.asarray(x, dtype=dtype)
        a = dict(bufferView=self.push(v.tobytes(), target),
                 componentType={'f':5126, 'H':5123, 'B':5121}[dtype],
                 count=len(v), type={1:'SCALAR', 2:'VEC2', 3:'VEC3', 4:'VEC4'}[v.size//len(v)])
        if bounds:
            a.update(min=np.atleast_1d(v.min(axis=0)).tolist(), max=np.atleast_1d(v.max(axis=0)).tolist())
        if dtype == 'B':
            a['normalized'] = True
        self.g['accessors'].append(a)
        return len(self.g['accessors'])-1

    def texture(self, name, data, quality=91):
        image = Image.fromarray(np.uint8(np.clip(data, 0, 255)))
        buf = BytesIO()
        image.save(buf, format='JPEG', quality=quality, subsampling=0)
        ref = len(self.g['images'])
        self.g['images'].append(dict(name=name, mimeType='image/jpeg', bufferView=self.push(buf.getvalue())))
        self.g['textures'].append(dict(source=ref))
        return dict(index=ref)

    def material(self, name, rough, maps=None, strength=1):
        pbr = dict(roughnessFactor=rough, metallicFactor=0)
        mat = dict(name=name, pbrMetallicRoughness=pbr)
        if maps:
            color, normal, emission = maps
            pbr['baseColorTexture'] = self.texture(name+' · pigment', color)
            mat['normalTexture'] = dict(**self.texture(name+' · relief', normal, 94), scale=strength)
            if emission is not None:
                mat['emissiveFactor'] = [1, 1, 1]
                mat['emissiveTexture'] = self.texture(name+' · chambers', emission)
                mat['extensions'] = {'KHR_materials_emissive_strength':{'emissiveStrength':1.68}}
        self.g['materials'].append(mat)
        self.names.append(name)

    def grid(self, name, p, color=None, uv=None, flip=False, motion=None, cap=False):
        """p in mm, outer row direction V, angular column direction U."""
        h, w, _ = p.shape
        a = np.arange(h*w).reshape(h, w)[:-1, :-1]
        f = np.stack((a, a+1, a+w, a+1, a+w+1, a+w), -1).reshape(-1, 3)
        if cap:
            # Close the flat center of the sole, omitting the duplicate seam.
            i = np.arange(1,w-2)
            end = (h-1)*w+np.stack((np.zeros_like(i),i,i+1),-1)
            f = np.concatenate((f,end))
        if flip:
            f = f[:, ::-1]
        n, t = normals(p, flip)
        attrs = dict(POSITION=p*.001, NORMAL=n)
        if uv is not None:
            attrs.update(TANGENT=t, TEXCOORD_0=uv)
        if color is not None:
            attrs['COLOR_0'] = np.broadcast_to(color, p.shape)
        if motion:
            for i, d in enumerate(motion):
                attrs[f'POSITION{i}'] = d*.001
                attrs[f'NORMAL{i}'] = normals(p+d, flip)[0]-n
        self.parts[name].append(({a:v.reshape(-1, v.shape[-1]) for a,v in attrs.items()}, f))

    def export(self, path):
        animated = []
        points = []
        for name, pieces in self.parts.items():
            off = np.cumsum([0]+[len(a['POSITION']) for a,f in pieces[:-1]])
            faces = np.concatenate([f+k for (_,f),k in zip(pieces,off)])
            attrs = {}
            n = len(self.g['nodes'])
            mat = self.names.index(name)
            node = dict(name=name, mesh=n-1)
            mesh = dict(name=name)
            prim = dict(attributes=attrs, material=mat)
            for key in pieces[0][0]:
                a = np.concatenate([seg[key] for seg,f in pieces])
                assert np.isfinite(a).all() and len(a) < 65535
                if key == 'POSITION':
                    points.append(a)
                if key == 'COLOR_0':
                    attrs[key] = self.accessor(linear_colors(a), 'B')
                elif key[-1].isdigit() and key[-2] != '_':
                    prim.setdefault('targets', [{},{}])[int(key[-1])][key[:-1]] = self.accessor(a, bounds=key.startswith('POSITION'))
                else:
                    attrs[key] = self.accessor(a, bounds=key == 'POSITION')
            prim['indices'] = self.accessor(faces.ravel(), 'H', target=34963)
            if 'targets' in prim:
                mesh.update(weights=[0.,0.], extras=dict(targetNames=['Rasp', 'Ripple']))
                animated.append(n)
            mesh['primitives'] = [prim]
            self.g['meshes'].append(mesh)
            self.g['nodes'].append(node)
            self.g['nodes'][0]['children'].append(n)
            print(f'{name:<30} {len(faces):6} tris')
        if animated:
            time = np.linspace(0, 5.6, 113)
            phase = np.pi * 2 * time / time[-1]
            weights = np.stack([np.sin(phase), 1-np.cos(phase)], axis=1)
            weights[-1] = weights[0]
            sampler = dict(input=self.accessor(time, target=None, bounds=True),
                           output=self.accessor(weights.ravel(), target=None), interpolation='LINEAR')
            self.g['animations'] = [dict(name='Graze', samplers=[sampler],
                channels=[dict(sampler=0, target=dict(node=i, path='weights')) for i in animated])]
        self.data.extend(bytes(-len(self.data) % 4))
        self.g['buffers'] = [dict(byteLength=len(self.data))]
        js = json.dumps(self.g, separators=(',', ':')).encode()
        js += b' '*(-len(js) % 4)
        head = struct.pack('<4sIII4s', b'glTF', 2, 28+len(js)+len(self.data), len(js), b'JSON')
        path.write_bytes(head+js+struct.pack('<I4s', len(self.data), b'BIN')+self.data)
        p = np.concatenate(points)
        print(path.name, path.stat().st_size, 'bytes', p.min(0), p.max(0))
