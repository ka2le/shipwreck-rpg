"""Check the packed geometry, ground contact and all authored animation keys."""
import numpy as np
from scipy.spatial.transform import Rotation

from geometry import HERE, Solo


def check_motion(model, parts):
    g=model.g
    assert [(a['name'],model.array(a['samplers'][0]['input'])[-1,0]) for a in g['animations']]==[('Ledge watch',6),('Guard',4.5)]
    skin=g['skins'][0]
    assert np.allclose(model.array(skin['inverseBindMatrices']).reshape(-1,4,4),np.eye(4))
    parent={child:i for i,n in enumerate(g['nodes']) for child in n.get('children',[])}
    points=np.vstack([p.p for p in parts])
    joints=np.vstack([p.a['JOINTS_0'] for p in parts])
    weights=np.vstack([p.a['WEIGHTS_0'] for p in parts])/255.
    assert np.allclose(weights.sum(1),1)
    planted=next(i for i,node in enumerate(skin['joints']) if g['nodes'][node]['name']=='planted')
    locked=((joints==planted)&(weights==1.)).any(1)&(points[:,1]==0)
    assert locked.sum()>400
    for a in g['animations']:
        count=len(model.array(a['samplers'][0]['input']))
        local=np.tile(np.eye(4),(count,len(g['nodes']),1,1))
        for ch in a['channels']:
            values=model.array(a['samplers'][ch['sampler']]['output'])
            assert len(values)==count and np.array_equal(values[0],values[-1])
            node,path=ch['target']['node'],ch['target']['path']
            if path=='rotation':
                local[:,node,:3,:3]=Rotation.from_quat(values).as_matrix()
            elif path=='translation':
                local[:,node,:3,3]=values
            elif path=='scale':
                local[:,node,:3,:3]=np.eye(3)*values[:,:,None]
        for i in range(len(g['nodes'])):
            if i in parent:
                assert i>parent[i]
                local[:,i]=local[:,parent[i]]@local[:,i]
        assert np.allclose(local[:,skin['joints'][planted]],np.eye(4))
        # Blend the vertical component of each joint transform at every key.
        p4=np.c_[points,np.ones(len(points))]
        ymin=np.inf
        for frame in local[:,skin['joints'],1,:]:
            height=np.zeros(len(points))
            for joint,w in zip(joints.T,weights.T):
                idx=w>0
                height[idx]+=w[idx]*(frame[joint[idx]]*p4[idx]).sum(1)
            assert np.allclose(height[locked],0)
            ymin=min(ymin,height.min())
        print(a['name'],count,'keys,',int(locked.sum()),'planted vertices, min Y',ymin)
        assert ymin>=-1.e-5


def main():
    animal=Solo(HERE/'ventback.glb')
    clutch=Solo(HERE/'clutch.glb')
    parts=list(animal.parts())
    props=list(clutch.parts())
    for model in [animal,clutch]:
        assert all('bufferView' in img and 'uri' not in img for img in model.g['images'])
    for p in parts+props:
        assert np.isfinite(p.p).all() and p.p[:,1].min()>=-1.e-6
        assert p.tri.min()>=0 and p.tri.max()<len(p.p)
    # Ground contact per island. Hide islands include the four feet, the
    # sixteen pads and the belly. All claws have an individual contact.
    for p,expected in [(parts[0],21),(parts[1],16),(props[0],3)]:
        grounded=np.unique(p.group[p.p[:,1]==0])
        assert len(grounded)==expected, (p.mat,len(grounded),expected)
    lining=parts[3]
    assert len(np.unique(lining.group))==8
    for i in np.unique(lining.group):
        avg=lining.a['NORMAL'][lining.group==i].mean(0)
        assert avg[1]>0 and avg[2]*(1 if i<4 else -1)>0
    check_motion(animal,parts)
    print('Eight outward vent mouths, sixteen claws, four feet and three grounded eggs verified.')


if __name__=='__main__':
    main()
