"""Read the exported animation, check contacts and sample the forward jaw clearance."""
from pathlib import Path
import json
import struct
import numpy as np
from scipy.spatial import cKDTree


data = Path(__file__).with_name('pelican-bloom.glb').read_bytes()
size, = struct.unpack_from('<I',data,12)
doc = json.loads(data[20:20+size])


def read(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    dtype = {5126:'<f4',5123:'<u2'}[a['componentType']]
    x = np.frombuffer(data, dtype, offset=28+size+v['byteOffset'],
                      count=v['byteLength']//np.dtype(dtype).itemsize)
    return x.reshape(a['count'],-1)


def pierced(plates, edges):
    """Count segments crossing plates via a broad phase and ray-triangle test."""
    rc = (plates.min(axis=1)+plates.max(axis=1))*.5
    er = (edges.min(axis=1)+edges.max(axis=1))*.5
    radius = np.linalg.norm(plates-rc[:,None], axis=-1).max()+np.linalg.norm(edges-er[:,None], axis=-1).max()
    pairs = cKDTree(rc).sparse_distance_matrix(cKDTree(er),radius,output_type='coo_matrix')
    i, j = pairs.row, pairs.col
    lo, hi = plates.min(1),plates.max(1)
    keep = (edges.max(1)[j]>=lo[i]).all(1)&(edges.min(1)[j]<=hi[i]).all(1)
    a, b, c = plates[i[keep]].transpose(1,0,2)
    s, t = edges[j[keep]].transpose(1,0,2)
    dot = lambda u,v: np.sum(u*v,axis=1)
    p = np.cross(t-s,c-a)
    q = np.cross(s-a,b-a)
    det = dot(b-a,p)
    with np.errstate(divide='ignore',invalid='ignore'):
        u = dot(s-a,p)/det
        v = dot(t-s,q)/det
        w = dot(c-a,q)/det
    valid = (u>0)&(v>0)&(u+v<1)&(w>0)&(w<1)
    return s[valid]+(t[valid]-s[valid])*w[valid,None]


def check():
    anim, = doc['animations']
    assert anim['name']=='Brace'
    sampler, = anim['samplers']
    time = read(sampler['input']).ravel()
    weights = read(sampler['output']).reshape(len(time),-1)
    assert time[0]==0 and time[-1]==6
    assert (weights>=0).all() and (weights.sum(1)<1.00001).all()
    assert np.array_equal(weights[0],weights[-1]) and not weights[0].any()
    assert weights[90,-1]==1
    meshes = {}
    for mesh in doc['meshes']:
        p, = mesh['primitives']
        base = read(p['attributes']['POSITION'])
        delta = np.array([read(m['POSITION']) for m in p.get('targets',[])])
        faces = read(p['indices']).reshape(-1,3)
        meshes[mesh['name']] = (base,delta,faces)
    tested = overlaps = 0
    for frame, w in enumerate(weights):
        pose = {name:(b + np.einsum('i,ijk->jk',w,d) if len(d) else b)
                for name,(b,d,f) in meshes.items()}
        xyz = np.concatenate(list(pose.values()))
        assert np.isfinite(xyz).all() and abs(xyz[:,1].min())<1.e-6
        if frame in (0,45,90):
            print(f'At {time[frame]:.1f} s, dimensions in mm',np.rint(np.ptp(xyz,0)*1000))
        if frame==90:
            for name in ('Bill','Pouch'):
                assert np.hypot(*pose[name][:,[0,2]].T).max()<.26
                assert pose[name][:,1].max()<.21
        if frame<12 or frame>78:
            continue
        armour, bill = [np.concatenate([pose[k][meshes[k][2]] for k in rows])
                        for rows in [('Armour','Florets'),('Bill','Pouch')]]
        armour = armour[(armour[:,:,0].max(axis=1)>.14)&(np.abs(armour[:,:,2]).min(axis=1)<.145)]
        bill = bill[bill[:,:,0].max(axis=1)>.14]
        hit = []
        for a,b in [(armour,bill),(bill,armour)]:
            e = np.stack((b,np.roll(b,1,axis=1)),2).reshape(-1,2,3)
            hit.extend(pierced(a,e))
        if hit:
            overlaps += 1
            print(f'Frame {frame}, overlap at mm',np.rint(np.max(hit,axis=0)*1000))
        tested += 1
    print(len(time),'grounding checks and',tested,'closure samples')
    assert not overlaps, 'A leaf crosses the front of the bill'


if __name__ == '__main__':
    check()
