"""Small sculpt and glTF kit for the Octo-rat. Sculpt in mm, export in metres."""
import io
import json
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation

V = np.asarray
X, Y, Z = np.eye(3)
tau = 2*np.pi
rng = np.random.default_rng(411)
parts, textures, materials, joints = defaultdict(list), {}, {}, {}


def unit(v):
    return v / np.maximum(1e-10, np.linalg.norm(v, axis=-1, keepdims=True))


def sat(t):
    return np.clip(t, 0, 1)


def smooth(a, b, x):
    t = sat((x-a)/(b-a))
    return t*t*(3-2*t)


def mix(a, b, t):
    return V(a)+(V(b)-a)*V(t)[..., None]


def dot(a, b):
    return np.sum(a*b, axis=-1)


def rgb(c):
    return np.where((v := np.clip(c, 0, 255)/255) <= .04045, v/12.92, ((v+.055)/1.055)**2.4)


def angle(n):
    return np.arange(n)*tau/n


def mat(name, roughness, texture=None, normal=None, strength=.4, cut=False, glow=None, both=False):
    pbr = dict(metallicFactor=0, roughnessFactor=roughness)
    m = materials[name] = dict(name=name, pbrMetallicRoughness=pbr)
    if texture:
        pbr['baseColorTexture'] = dict(index=texture)
    if normal:
        m['normalTexture'] = dict(index=normal, scale=strength)
    if glow:
        m['emissiveFactor'] = glow
    if cut or both:
        m['doubleSided'] = True
    if cut:
        m.update(alphaMode="MASK", alphaCutoff=.34)
    return name


def bump(name, height):
    x, y = [np.roll(height, 1, i)-np.roll(height, -1, i) for i in [1, 0]]
    n = unit(np.stack((x, y, np.ones_like(y)), -1))
    textures[name] = Image.fromarray(np.uint8(127.5+127.5*n))


def surface_maps():
    def blur(a, sigma):
        g = gaussian_filter(a, sigma, mode='wrap')
        return g/g.std()
    # Wet, broken pore pattern and cross-wrinkles, seamless in both axes.
    seed = rng.normal(size=(512,512))
    fine = blur(seed,.66)
    folds = blur(seed,(2,9))
    skin = abs(blur(seed,4.2))
    height = .19*fine+.7*skin+.44*folds-.65*sat((fine-1.6)*2)
    bump('Skin pores', height)
    pigment = (12*fine+17*blur(seed,11)+8*blur(seed,25)-14*skin + 6*folds)
    textures['Freckles'] = Image.fromarray(np.uint8(np.clip(242+pigment,110,255))).convert('RGB')
    # Anisotropic striations in enamel and in the velvet beneath the coat.
    striae = blur(seed,(6,.55))+.7*blur(seed,(2,1.1))
    bump('Fibres', striae*.32)
    textures['Velvet'] = Image.fromarray(np.uint8(np.clip(222+27*striae,60,255))).convert('RGB')
    # A strip is a small tuft rather than a single hair. Keep RGB in transparent
    # texels so mipmapping doesn't produce dark fringes around the silhouette.
    atlas = np.full((1024,1024,4), 245, np.uint8)
    atlas[:,:,3] = 0
    for i in range(16):
        tile = Image.new("RGBA",(512,512),(239,239,239,0))
        pen = ImageDraw.Draw(tile)
        for j in range(34):
            scale = rng.uniform(.48,.97) if j<29 else rng.uniform(.91,.995)
            x = rng.uniform(27,485)
            tip = rng.normal(256,95 if i%2 else 64)
            curl = rng.normal(0,20)
            color = int(rng.uniform(151,256))
            width = rng.uniform(3.5,9)
            t = np.linspace(0,1,16)
            mid = x+(tip-x)*t**1.5+curl*np.sin(4*t)
            spread = width*(1-t**1.4)
            side = 4+500*scale*t
            poly = np.column_stack((np.r_[mid-spread,(mid+spread)[::-1]],np.r_[side,side[::-1]]))
            pen.polygon(list(map(tuple,poly)),(color,color,color,255))
        a,b = (i%4)*256,(i//4)*256
        atlas[b:b+256,a:a+256] = np.asarray(tile.resize((256,256),Image.Resampling.LANCZOS))
    textures['Guard hair'] = Image.fromarray(atlas)


def joint(name, center, parent=None):
    if name not in joints:
        joints[name] = (len(joints), V(center, float), parent)
    return joints[name][0]


def weights(a, b, t):
    return np.stack(np.broadcast_arrays(a,b,sat(t)),-1)


def skin(w, n):
    if np.ndim(w)==0:
        return np.tile([w,0,0.],(n,1))
    return np.broadcast_to(V(w).reshape(-1,3),(n,3))


def mesh(name, pos, faces, c, w, normals=None, uv=None, outward=None):
    p = V(pos).reshape(-1,3)
    f = V(faces,dtype=int).reshape(-1,3)
    if normals is None or outward is not None:
        a,b,d = p[f].transpose(1,0,2)
        fn = np.cross(b-a,d-a)
        if outward is not None and dot(fn,V(outward).reshape(-1,3)[f[:,0]]).sum()<0:
            f = f[:,::-1]
            fn = -fn
        if normals is None:
            normals = np.zeros_like(p, dtype=float)
            for i in f.T:
                np.add.at(normals,i,fn)
    c = np.broadcast_to(V(c).reshape(-1,3),p.shape)
    attrs = [p*.001, unit(V(normals).reshape(-1,3)), rgb(c), skin(w,len(p))]
    if uv is not None:
        attrs.append(V(uv).reshape(-1,2))
    assert all(len(a)==len(p) and np.isfinite(a).all() for a in attrs),name
    parts[name].append((attrs,f))


def grid(m,n,loop=True):
    ids = np.arange(m*n).reshape(m,n)
    a = ids[:-1] if loop else ids[:-1,:-1]
    b = np.roll(ids[:-1],-1,axis=1) if loop else ids[:-1,1:]
    return np.stack([a,b,a+n,b,b+n,a+n],-1).reshape(-1,3)


def patch(name, p, color, w, outward, uv=None, loop=True, normals=None):
    mesh(name,p,grid(*p.shape[:2],loop),color,w,normals,uv,outward)


def ball(name, center, radii, color, w, basis=None, sides=18, rows=12):
    a,b = angle(sides)[None,:],np.linspace(-1.568,1.568,rows)[:,None]
    n = np.stack(np.broadcast_arrays(np.cos(a)*np.cos(b),np.sin(b),np.sin(a)*np.cos(b)),-1)
    basis = np.eye(3) if basis is None else V(basis)
    p = center+n*radii@basis
    normal = unit((n/radii)@basis)
    patch(name,p,color(n) if callable(color) else color,w,normal,normals=normal)


def sweep(path, count):
    arr = V(path,dtype=float)
    d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(arr[:,:3],axis=0),axis=1))]
    return CubicSpline(d,arr)(np.linspace(0,d[-1],count))


def frames(p, axis):
    tang = unit(np.gradient(p,axis=0))
    if axis is None:
        ref = np.eye(3)[np.argmin(abs(tang[0]))]
        a = []
        for t in tang:
            ref = unit(ref-t*dot(ref,t))
            a.append(ref)
        a = V(a)
    else:
        a = unit(np.cross(tang,np.cross(axis,tang)))
    return a,unit(np.cross(tang,a)),tang


def tube(name, path, color, w, rows=14, sides=7, axis=None):
    a = sweep(path, rows)
    u,v,_ = frames(a[:,:3],axis)
    n = np.cos(angle(sides))[:,None]*u[:,None,:]+np.sin(angle(sides))[:,None]*v[:,None,:]
    p = a[:,None,:3]+n*a[:,None,3:4]
    t = np.linspace(0,1,rows)
    c = color(t) if callable(color) else V(color)
    if c.ndim==2:
        c = np.broadcast_to(c[:,None,:],p.shape)
    patch(name,p,c,w,n,normals=n)


def tangent_space(p,n,f,uv):
    a,b,c = f.T
    u,v = uv[b]-uv[a],uv[c]-uv[a]
    r,s = p[b]-p[a],p[c]-p[a]
    side = np.sign(u[:,0]*v[:,1]-u[:,1]*v[:,0])[:,None]
    tangent = (r*v[:,1:2]-s*u[:,1:2])*side
    bitangent = (s*u[:,0:1]-r*v[:,0:1])*side
    t = np.zeros_like(n)
    b = np.zeros_like(n)
    for i in f.T:
        np.add.at(t,i,tangent)
        np.add.at(b,i,bitangent)
    t -= n*dot(t,n)[:,None]
    missing = np.linalg.norm(t,axis=1)<1e-10
    t[missing] = np.cross(n[missing],np.eye(3)[np.argmin(abs(n[missing]),axis=1)])
    handedness = np.where(dot(np.cross(n,t),b)<0,-1.,1.)
    return np.column_stack((unit(t),handedness))


def write_glb(path, clips):
    data = bytearray()
    g = dict(asset=dict(version="2.0",generator="Shipwreck RPG / Octo-rat"),scene=0,
             scenes=[dict(nodes=[0,1])],nodes=[dict(name='Octo_rat',mesh=0,skin=0)],
             meshes=[dict(name='Scavenger',primitives=[])],skins=[],animations=[],
             materials=[],bufferViews=[],accessors=[],images=[],textures=[])

    def push(b,target=None):
        data.extend(b'\0'*(-len(data)%4))
        v = dict(buffer=0,byteOffset=len(data),byteLength=len(b))
        if target:
            v['target'] = target
        data.extend(b)
        g['bufferViews'].append(v)
        return len(g['bufferViews'])-1

    def acc(a,dtype='f',normalize=False,bounds=False,target=None):
        x = np.asarray(a,dtype=dtype)
        assert np.isfinite(x).all()
        desc = dict(bufferView=push(x.tobytes(),target),componentType={'f':5126,'B':5121,'H':5123,'I':5125}[dtype],
                    count=len(x),type={1:"SCALAR",2:"VEC2",3:"VEC3",4:"VEC4",16:"MAT4"}[x.size//len(x)])
        if bounds:
            desc.update(min=x.reshape(len(x),-1).min(0).tolist(),max=x.reshape(len(x),-1).max(0).tolist())
        if normalize:
            desc["normalized"]=True
        g['accessors'].append(desc)
        return len(g['accessors'])-1

    ib = []
    for name,(i,center,parent) in joints.items():
        local = center-joints[parent][1] if parent else center
        if parent:
            g['nodes'][1+joints[parent][0]].setdefault('children',[]).append(i+1)
        g['nodes'].append(dict(name=name,translation=(local*.001).tolist()))
        inverse = np.eye(4)
        inverse[3,:3] = -center*.001
        ib.append(inverse)
    g['skins'].append(dict(name='Musculature',inverseBindMatrices=acc(ib),skeleton=1,
                           joints=list(range(1,len(joints)+1))))
    for name,tex in textures.items():
        buf = io.BytesIO()
        tex.save(buf,format="PNG")
        g["textures"].append(dict(source=len(g['images'])))
        g["images"].append(dict(name=name,mimeType='image/png',bufferView=push(buf.getvalue())))
    for matname,frags in parts.items():
        verts = [np.concatenate(a) for a in zip(*(frag[0] for frag in frags))]
        off = np.cumsum([0]+[len(v[0]) for v,_ in frags[:-1]])
        f = np.concatenate([frag[1]+k for frag,k in zip(frags,off)])
        p,n,c,w = verts[:4]
        assert len(p)>f.max() and np.linalg.norm(n,axis=1).min()>.99, matname
        v = np.rint(w[:,2]*65535)
        zero = np.zeros(len(p))
        indices = np.column_stack((w[:,0]*(v<65535),w[:,1]*(v>0),zero,zero))
        attrs = dict(POSITION=acc(p,bounds=True,target=34962),NORMAL=acc(n,target=34962),
                     COLOR_0=acc(np.column_stack((np.round(c*65535),zero+65535)),'H',True,target=34962),
                     JOINTS_0=acc(indices,'B',target=34962),
                     WEIGHTS_0=acc(np.column_stack((65535-v,v,zero,zero)),'H',True,target=34962))
        if len(verts)>4:
            attrs['TEXCOORD_0'] = acc(verts[4],target=34962)
            if 'normalTexture' in materials[matname]:
                attrs['TANGENT'] = acc(tangent_space(p,n,f,verts[4]),target=34962)
        g['meshes'][0]['primitives'].append(dict(attributes=attrs,indices=acc(f.ravel(),'H' if len(p)<65535 else 'I',target=34963),
                                                 material=len(g['materials'])))
        m = materials[matname]
        for tex in (m.get('normalTexture'),m['pbrMetallicRoughness'].get('baseColorTexture')):
            if tex:
                tex['index'] = list(textures).index(tex['index'])
        g['materials'].append(m)
        print(f'{matname:22s}{len(p):7d} verts, {len(f):7d} tris')
    for name, times, poses in clips:
        sampler,channels = [],[]
        time = acc(times,bounds=True)
        for bone,values in poses.items():
            i,center,parent = joints[bone]
            local = center-joints[parent][1] if parent else center
            for key,vals in values.items():
                if key=='rotation':
                    vals = Rotation.from_euler('xyz',vals,degrees=True).as_quat()
                elif key=='translation':
                    vals = (vals+local)*.001
                if np.max(abs(np.atleast_2d(vals)-vals[0]))<1e-7:
                    continue
                channels.append(dict(sampler=len(sampler),target=dict(node=i+1,path=key)))
                sampler.append(dict(input=time,output=acc(vals),interpolation='LINEAR'))
        g['animations'].append(dict(name=name,channels=channels,samplers=sampler))
    if not clips:
        del g['animations']
    data.extend(b'\0'*(-len(data)%4))
    g['buffers']=[dict(byteLength=len(data))]
    js = json.dumps(g,separators=(',',':')).encode('utf-8')
    js += b' '*(-len(js)%4)
    out = struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(data),len(js),b'JSON')
    path.write_bytes(out+js+struct.pack('<I4s',len(data),b'BIN')+data)
    print(path, path.stat().st_size, 'bytes',len(joints),'bones')
