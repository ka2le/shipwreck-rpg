"""Inspect the actual embedded data, including skinning at every animation key."""
from pathlib import Path
import json
import struct
import numpy as np
from scipy.spatial.transform import Rotation


def inspect(path):
    data = path.read_bytes()
    magic,version,length,js_size,typ = struct.unpack_from('<4sIII4s',data)
    assert (magic,version,length,typ)==(b'glTF',2,len(data),b'JSON')
    model = json.loads(data[20:20+js_size])
    binary = memoryview(data)[28+js_size:]
    assert len(binary)==model['buffers'][0]['byteLength']
    assert all('bufferView' in img for img in model['images'])

    def read(index):
        a = model['accessors'][index]
        view = model['bufferViews'][a['bufferView']]
        d = {5121:'B',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        b = np.frombuffer(binary,dtype=d,count=view['byteLength']//np.dtype(d).itemsize,
                          offset=view['byteOffset']).reshape(a['count'],-1)
        if a.get('normalized'):
            return b/np.iinfo(d).max
        return b

    skin = model['skins'][0]
    nodes = model['nodes']
    names = [nodes[i]['name'] for i in skin['joints']]
    inverse = read(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    verts,triangles,indices,weights = [],0,[],[]
    for primitive in model['meshes'][0]['primitives']:
        attrs = {k:read(i) for k,i in primitive['attributes'].items()}
        assert all(np.isfinite(arr).all() for arr in attrs.values())
        assert np.allclose(np.linalg.norm(attrs['NORMAL'],axis=1),1)
        assert np.allclose(attrs['WEIGHTS_0'].sum(1),1)
        assert np.all(attrs['WEIGHTS_0'][:,2:]==0)
        f = read(primitive['indices'])
        assert f.max()<len(attrs['POSITION'])
        triangles += len(f)//3
        verts.append(attrs['POSITION'])
        indices.append(attrs['JOINTS_0'][:,:2])
        weights.append(attrs['WEIGHTS_0'][:,:2])
    pos = np.concatenate(verts)
    idx = np.concatenate(indices)
    weights = np.concatenate(weights)
    print(f'{len(pos):,} vertices, {triangles:,} triangles, {len(names)} joints, {len(model["materials"])} materials')
    print('Bounds in metres',np.round(pos.min(0),4),np.round(pos.max(0),4))
    parent = {child:i for i,node in enumerate(nodes) for child in node.get('children',[])}
    assert [a['name'] for a in model['animations']]==['Idle','Lunge']
    labels = ['Grip_R','Grip_L','Thrust_R','Thrust_L']
    # Select the contact zone, chin, teeth and lowest tail vertices for
    # floor checks. All more elevated vertices still undergo rig validation.
    mask = (pos[:,1]<.073)|((pos[:,2]>.22)&(pos[:,1]<.236))|((pos[:,2]<-.5)&(pos[:,1]<.18))
    coords = np.column_stack((pos[mask],np.ones(mask.sum())))
    a,b = idx[mask].T
    u,v = weights[mask].T
    subsets = []
    for name in labels:
        start = names.index(name+'_00')
        limb = ((a>=start)&(a<=start+14)&(u>0))|((b>=start)&(b<=start+14)&(v>0))
        subsets.append(limb)
        near = coords[limb&(coords[:,1]<.0001)]
        assert len(near)>25
        print(name,'contact area bounds x/z',np.round(near.min(0)[[0,2]],3),np.round(near.max(0)[[0,2]],3))

    for animation in model['animations']:
        samplers = animation['samplers']
        times = read(samplers[0]['input'])[:,0]
        assert np.all(np.diff(times)>0)
        total = len(times)
        local = np.tile(np.eye(4),(total,len(nodes),1,1))
        for i,node in enumerate(nodes):
            local[:,i,:3,3] = node.get('translation',[0,0,0])
        for channel in animation['channels']:
            track = samplers[channel['sampler']]
            target = channel['target']
            key = target['path']
            values = read(track['output'])
            assert np.allclose(values[0],values[-1])
            assert len(values)==total
            i = target['node']
            if key=='translation':
                local[:,i,:3,3] = values
            if key=='rotation':
                local[:,i,:3,:3] = Rotation.from_quat(values).as_matrix()
            if key=='scale':
                local[:,i,:3,:3] *= values[:,None,:]
        for i in skin['joints']:
            if i in parent:
                local[:,i] = local[:,parent[i]]@local[:,i]
        transforms = local[:,skin['joints']]@inverse
        assert np.allclose(transforms[0],np.eye(4),atol=1e-6)
        height = []
        mins = []
        for matrix in transforms:
            plane = matrix[:,1]
            y = np.einsum('ij,ij->i',plane[a],coords)*u+np.einsum('ij,ij->i',plane[b],coords)*v
            height.append([y[which].min() for which in subsets])
            mins.append(y.min())
        print(animation['name'],total,'frames, minimum mm',round(min(mins)*1000,3),
              'maximum grip clearance (mm)',np.round(np.max(height,0)*1000,2))
        assert min(mins)>-.00001
        assert np.max(np.array(height)[:,2:])<.0005
        if animation['name']=='Idle':
            assert np.max(height)<.0005
        else:
            assert np.min(np.max(height,0)[:2])>.06


if __name__ == '__main__':
    inspect(Path(__file__).with_name('octo-rat.glb'))
