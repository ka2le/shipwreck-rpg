"""Read the packaged surfaces back and check the continuous shell and grip."""
from pathlib import Path
import json
import struct
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def check(path):
    raw = path.read_bytes()
    magic, version, length, size, kind = struct.unpack_from('<4sIII4s', raw)
    assert (magic, version, length, kind) == (b'glTF', 2, len(raw), b'JSON')
    g = json.loads(raw[20:20+size])
    assert len(g['buffers'])==1 and 'uri' not in g['buffers'][0]
    assert all('bufferView' in img for img in g['images'])

    def get(index):
        a = g['accessors'][index]
        view = g['bufferViews'][a['bufferView']]
        off = 28+size+view['byteOffset']
        dtype = {5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        count = a['count']*{'SCALAR':1,'VEC3':3}[a['type']]
        return np.frombuffer(raw, dtype, count, off).reshape(-1,3)

    surfaces = {}
    for part in g['meshes'][0]['primitives']:
        p = get(part['attributes']['POSITION'])
        f = get(part['indices']).astype(np.int32)
        assert np.isfinite(p).all() and f.max()<len(p) and p[:,1].min()>=0
        surfaces[g['materials'][part['material']]['name']] = p,f

    p,f = surfaces['Marbled hide']
    edges = np.concatenate((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]))
    adj = coo_matrix((np.ones(len(edges)), edges.T), shape=(len(p),len(p)))
    assert connected_components(adj,directed=False,return_labels=False)==1
    assert (adj.tocsr()!=adj.T.tocsr()).nnz==0
    assert len(p)-len(edges)//2+len(f)==2

    pads,_ = surfaces['Suction rims']
    planted = pads[pads[:,1]<.00001]
    # The four disjoint regions contain the contact rims. The rolled edge
    # of the nearer forelimb carries additional free cups above this plane.
    x,_,z = planted.T
    contacts = [(x<-.29)&(z>.24), (x>.12)&(z>.31),
                (x<-.18)&(z<.08), (x>-.08)&(z<-.38)]
    counts = [int(a.sum()) for a in contacts]
    assert min(counts)>0, counts
    bounds = np.concatenate([a for a,_ in surfaces.values()])
    print(path.name, sum(len(tri) for _,tri in surfaces.values()),'triangles')
    print('Size in metres',np.ptp(bounds,axis=0).round(4),'contact vertices',counts)


if __name__ == '__main__':
    for name in ['octo-rat.glb','octo-rat-game.glb']:
        check(Path(__file__).with_name(name))
