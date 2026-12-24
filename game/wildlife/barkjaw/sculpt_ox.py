"""Barkjaw surface. Model in centimetres, +Z forward. Reuse the mole's
implicit sculpt and batch primitives. The game has no build-time dependencies."""
import sys
import struct
import subprocess
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage.measure import marching_cubes

HOME = Path(__file__).parent.resolve()
ROOT = HOME.parents[2]
TEMP = ROOT / 'artifacts/barkjaw-artist-01'
TEMP.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(ROOT / 'prototypes/wreck-mole-01/model'))
import sculpt
from mesh import joints, joint, Y, X, Z, norm, col, unit, dot

sides = [(-1, 'R'), (1, 'L')]
eye = np.array([21.3, 145.4, 134])
eye_r = 5.19
mouth = np.array([0, 100, 147])
snout = [0, 129, 151]
legs = {
    # Hip, cannon, fetlock. Each foot stays level in stance.
    'Fore': [[33,111,62], [37,55,72], [39,15,67]],
    'Hind': [[31,105,-75], [34,52,-94], [35,15,-84]]
}


def rig():
    joint('Loin', None, [0, 105, -60])
    joint('Withers', 'Loin', [0, 118, 36])
    joint('Poll', 'Withers', [0, 131, 84])
    joint('Tassel', 'Loin', [0, 133, -114])
    joint('Switch', 'Tassel', [0, 82, -137])
    joint('Baleen', 'Poll', mouth)
    joint('Gullet', 'Poll', mouth)
    joint('Locks', 'Poll', [0, 161, 122])
    for s, suffix in sides:
        for leg, pivots in legs.items():
            parent = 'Loin' if leg == 'Hind' else 'Withers'
            for part, position in zip(['', 'Knee', 'Heel'], pivots):
                bone = leg+part+suffix
                joint(bone, parent, np.array(position)*[s, 1, 1])
                parent = bone
        joint('Ear'+suffix, 'Poll', [s*28, 143, 111])
        joint('Lid'+suffix, 'Poll', eye*[s, 1, 1])
        joint('Nostril'+suffix, 'Poll', [s*10.4, 129, 162])
        for h, row in [(-1,'Low'), (1,'High')]:
            key = row+suffix
            joint('Root'+key, 'Poll', [s*25.4, 100+h*15.3, 136])
            joint('Knuckle'+key, 'Root'+key, [s*36, 100+h*23, 162])
        joint('Hook'+suffix,'Poll',[s*3.2,100+s*14,148])


class Ox(sculpt.Field):
    def __init__(self):
        # Denser sample around the mouth and eyelids.
        self.axes = [sculpt.axis((-80,1.8),(-34,1.16),(34,1.8),(80,0)),
                     sculpt.axis((-5,1.84),(77,1.02),(163,1.63),(199,0)),
                     sculpt.axis((-160,1.85),(99,1),(182,0))]
        self.d = np.full([len(a) for a in self.axes], 60., dtype='f')
        self.bone = np.zeros_like(self.d, dtype='B')

    def body(self):
        stamp = self.oval
        for c,r,k in [
            ([0,106,-76],[42,47,49],22), ([0,99,-23],[44,46,74],22),
            ([0,106,23],[47,51,62],18), ([0,114,58],[47,57,51],17),
            ([0,133,77],[41,44,43],13), ([0,102,92],[37,44,40],18),
            ([0,84,76],[19,34,32],15)
        ]:
            stamp('Loin' if c[2]<0 else 'Withers',c,r,k)
        # Neck armour is a roll of hide, strongest at the shoulders.
        for s, side in sides:
            for c,r in [([s*27,127,58],[21,38,38]), ([s*26,115,91],[15,34,24])]:
                stamp('Withers',c,r,14)
            for leg, pivots in legs.items():
                front = leg == 'Fore'
                upper, knee, heel = np.array(pivots)*[s,1,1]
                ax,ay,az = upper
                bx,by,bz = knee
                x,y,z = heel
                stamp(leg+side, upper, [21,40,31] if front else [20,39,35], 16)
                # The hock bends back below the stifle on the rear legs.
                if front:
                    self.sweep(leg+side,[[ax,ay,az,19],[s*36,81,61,17],[bx,by,bz,11]], 8)
                else:
                    self.sweep(leg+side,[[ax,ay,az,20],[s*33,81,-62,19],[bx,by,bz,10]], 9)
                self.sweep(leg+'Knee'+side,[[bx,by,bz,11],[x,34,z-3,8.3],[x,y+3,z,9.3]],4)
                stamp(leg+'Heel'+side, [x,16,z+2], [11,9,13], 4)
        # The fold at the pin bone and the long, pendulous switch.
        self.sweep('Tassel',[[0,133,-111,6],[1,123,-127,5],[2,81,-136,2.4]],4)
        self.sweep('Switch',[[2,81,-136,2.6],[2,63,-139,5],[-3,40,-136,2]],2)
        for c,r,k in [
            ([0,131,112],[34,39,32],14), ([0,136,127],[24,27,19],9),
            ([0,110,117],[30,40,28],10), ([0,94,126],[28,22,23],5),
            ([0,131,140],[16,18,16],7), (snout,[19,10.6,11],5),
            ([0,100,137],[24,23,15],6)
        ]:
            stamp('Poll',c,r,k)
        for s,side in sides:
            stamp('Poll',[s*21,143,120],[12,16,15],6)
            stamp('Poll',[s*22,151,121],[11,8,15],5)
            stamp('Poll',[s*17,122,127],[13,13,16],9)
            # Jaw suspensory muscles. Paired radial clamps in the cheek pouch.
            for h,row in [(-1,'Low'),(1,'High')]:
                c = [s*25,100+h*15,134]
                stamp('Root'+row+side,c,[11,12.5,12],7)
            stamp(None, eye*[s,1,1],[5.5,5,5.25],2.65)
            stamp(None, [s*10.4,129,161], [4.6,3,4], 1.7)
        stamp(None, [0,100,153],[17.6,17.1,18], 1.45)
        self.d = gaussian_filter(self.d,.54)

    def decimate(self):
        q, f, _, _ = marching_cubes(self.d,0,allow_degenerate=False,gradient_direction='ascent')
        p, grad = [], []
        for i, (axis,e) in enumerate(zip(self.axes, np.eye(3))):
            def coord(x):
                return np.interp(x,np.arange(len(axis)),axis)
            def value(t):
                return map_coordinates(self.d,q.T+col(t),order=1,mode='nearest')
            p.append(coord(q[:,i]))
            grad.append((value(e)-value(-e))/(coord(q[:,i]+1)-coord(q[:,i]-1)))
        p, n = np.column_stack(p), unit(np.column_stack(grad))
        if dot(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),n[f[:,0]]).sum()<0:
            f = f[:,::-1]
        binary, reduced = TEMP/'surface.bin', TEMP/'reduced.bin'
        binary.write_bytes(struct.pack('<I',len(p))+p.astype('f').tobytes()+n.astype('f').tobytes()+f.astype('I').tobytes())
        subprocess.run(['node',sculpt.HERE/'reduce.mjs',binary,reduced,'17600'],check=True)
        kept, ff = np.unique(np.fromfile(reduced,dtype='I'),return_inverse=True)
        p, n = p[kept], n[kept]
        ao = np.ones(len(p))
        for dist, strength in [(5,.18),(17,.22),(33,.13)]:
            v = np.stack([np.interp(x,np.asarray(a),np.arange(len(a))) for x,a in zip((p+n*dist).T,self.axes)])
            ao -= strength*np.clip(1-map_coordinates(self.d,v,order=1,mode='nearest')/dist,0,1)
        bones = map_coordinates(self.bone,q[kept].T,order=0)
        ff = ff.reshape(-1,3)
        ji, wt = surface_weights(p,ff,bones)
        return p, ff, n, ao, ji, wt


def surface_weights(p,f,bones):
    # Diffuse across neighbouring faces, preserving the little mouth sockets.
    from scipy.sparse import coo_matrix
    ww = np.eye(len(joints))[bones]
    i,j = f.ravel(),np.roll(f,1,1).ravel()
    adj = coo_matrix((1/np.maximum(.3,norm(p[i]-p[j])),(i,j)),shape=(len(p),)*2).tocsr()
    adj = adj.multiply(1/np.maximum(.01,adj.sum(axis=1))).tocsr()
    for _ in range(10):
        ww = .38*ww + .62*(adj@ww)
    idx = np.argsort(-ww,axis=1)[:,:4]
    w = np.take_along_axis(ww,idx,axis=1)
    w[w<.002] = 0
    idx[w==0] = 0
    return idx,w/w.sum(1,keepdims=True)


def body(cache):
    path = TEMP/'ox.npz'
    if not cache or not path.exists():
        field = Ox()
        field.body()
        np.savez(path,*field.decimate())
    return tuple(np.load(path).values())
