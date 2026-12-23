"""One skin, including the fingers and webbing. Work on a finer lattice near the hands."""
import struct
import subprocess
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
from mesh import HERE, OUT, Y, col, norm, dot, unit, smooth, joint, joints, curve

turn = .289
B = np.array([[np.cos(turn),0,-np.sin(turn)], Y, [np.sin(turn),0,np.cos(turn)]])
skull = np.array([-6,92,42])
eyes = [([30.4,23.1,43], 8.15, .41), ([44,21.1,34.5], 5.18, .72)]


def head(p):
    return skull + np.asarray(p) @ B


arms = {
    'Brace': [
        [-47,72,-54,31],[-76,82,-42,27],[-98,95,-30,23],[-110,97,-14,22],
        [-110,90,8,19.5],[-104,75,32,21],[-97,62,54,18],[-86,53,85,14.2],
        [-79,49,102,14.5],[-75,46,114,15.2]],
    'Reach': [
        [31,76,-36,31],[51,88,-27,28],[75,107,-13,25],[96,124,-2,23],
        [115,131,11,24.5],[130,127,24,22.5],[142,117,43,23.5],[154,108,63,20],
        [169,97,88,16.3],[181,92,105,14.8],[189,90,117,17]]
}
# Radius swells along the first knuckle and the last tactile pad. End each
# claw in a hook clear of the pad. Coordinates of the prize are (197,22,159).
digits = {
    'Reach': [
        [[177,86,115,13],[158,79,123,11.6],[146,67,131,10],[141,50,140,9.3],
         [145,37,148,9.4],[155,30,155,12.3],[163,27,158,13.2],[166.4,26,159,10.4]],
        [[188,96,125,10],[199,91,134,9.3],[208,78,144,7.3],[215,61,155,7.6],
         [214,48,162,6.1],[212.6,41.2,165,5.9],[212.1,37,165.5,4.3]],
        [[203,92,117,10],[220,90,123,9],[233,76,132,7.1],[241,57,144,7.8],
         [239,42,153,6.7],[235,31,158,6.9],[230,25,160,5.3]],
        [[201,85,106,9.6],[209,76,102,8.3],[215,61,107,7.5],[216,43,121,7.2],
         [212,30,138,6.1],[207,26,147,6.1],[203,23,152,4.4]]
    ],
    'Brace': [
        [[-84,45,115,13],[-95,46,123,11],[-102,41,131,10.7],[-105,34,136,9.8],
         [-106,30,137,8.4]],
        [[-82,48,124,9.5],[-79,48,141,8.3],[-80,41,157,6.3],[-84,30,165,6.1],
         [-92,17,163,5.2],[-99,13,157,4.2]],
        [[-69,47,122,9.8],[-59,43,139,8.1],[-56,35,155,6.6],[-60,24,164,6.4],
         [-68,12,164,5.3],[-74,8,157,4.5]],
        [[-59,41,114,9.3],[-46,36,128,7.7],[-38,27,144,6.4],[-39,17,156,6.2],
         [-45,8,159,5.3],[-52,5,157,4.4]]
    ],
}
hooks = {
    'Reach': [
        [[212.5,39.4,166,4.45],[211,34,168,3.54],[207,29,168,2],[202.4,27.5,165,.23]],
        [[232,27.2,161,5.13],[227,21.5,163,3.84],[220,18.3,163,2.1],[214.6,18.6,162,.23]],
        [[205.5,24,151,4],[200,21.4,153,3.1],[196,22.1,155,1.8],[192,24,156,.22]]
    ],
    'Brace': [
        [[-97,14,158,4.2],[-102,13,154,3.3],[-106,15,149,2],[-107,18,145,.24]],
        [[-73,9,158,4.4],[-79,8,153,3.3],[-82,10,148,2],[-83,14,146,.24]],
        [[-51,5,157,4.4],[-55,5,152,3.1],[-57,7,147,1.9],[-58,10,144,.2]]
    ]
}
toes = []
for sign in (-1,1):
    for i in range(3):
        x = sign*(43+i*11)-19
        z = -95-i*11
        toes.append([[sign*50-19,15,-128,13],[x,10,z-5,8],[x+sign*3,7,z+5,6.6],
                     [x+sign*4,5,z+13,4.3]])


def name(hand, i):
    return hand + [' thumb',' first',' middle',' little'][i]


def rig():
    joint('Burrow', None, [0,0,0])
    joint('Ribs','Burrow',[-14,65,-60])
    joint('Head','Ribs',head([0,-4,-27]))
    for side in (-1,1):
        joint('Fan'+str(side),'Head',head([side*6,-8,91]))
    for hand, path in arms.items():
        joint(hand+' shoulder','Ribs',path[0][:3])
        joint(hand+' elbow',hand+' shoulder',path[-7][:3])
        joint(hand+' wrist',hand+' elbow',path[-2][:3])
        for i,knots in enumerate(digits[hand]):
            joint(name(hand,i),hand+' wrist',knots[0][:3])


def axis(*steps):
    return np.concatenate([np.arange(a,b,step,dtype='f') for (a,step),(b,_) in zip(steps,steps[1:])])


class Field:
    def __init__(self):
        self.axes = [axis((-157,1.65),(-122,1.07),(-29,1.46),(119,1.04),(265,0)),
                     axis((-10,1.14),(168,0)),
                     axis((-226,1.96),(37,1.19),(94,.93),(188,0))]
        shape = [len(t) for t in self.axes]
        self.d = np.full(shape, 60., dtype='f')
        self.bone = np.zeros(shape, dtype='B')

    def box(self, c, size):
        spans = [slice(*np.searchsorted(a,[b-r,b+r])) for a,b,r in zip(self.axes,c,size)]
        return tuple(spans), np.ix_(*(a[s]-np.float32(b) for a,b,s in zip(self.axes,c,spans)))

    def stamp(self, box, d, k, bone):
        old = self.d[box]
        if bone:
            self.bone[box][d<old] = list(joints).index(bone)
        else:
            d, old = d, -old
        result = np.minimum(old,d) - .25*k*np.maximum(0, 1-np.abs(old-d)/k)**2
        self.d[box] = result if bone else -result

    def oval(self, bone, c, r, k, basis=None):
        box,(x,y,z) = self.box(c,np.full(3,max(r)*(1+(k+3)/min(r))))
        if basis is not None:
            def project(q):
                i,j,l = q.astype('f')
                return x*i + y*j + z*l
            x,y,z = [project(q) for q in basis]
        a,b,d = np.asarray(r,'f')
        dist = (np.sqrt((x/a)**2 + (y/b)**2 + (z/d)**2)-1)*min(a,b,d)
        self.stamp(box,dist,k,bone)

    def sweep(self, bone, knots, k):
        a = np.array(knots)
        size = np.max(a[:,3])+k+6
        span = np.ptp(a[:,:3],axis=0)*.5
        box, _ = self.box(a[:,:3].min(0)+span, span+size)
        field = np.full_like(self.d[box], 60.)
        length = norm(np.diff(a[:,:3],axis=0)).sum()
        for x,y,z,r in curve(knots)(np.linspace(0,1,int(length/1.65)+2)):
            b,(i,j,l) = self.box([x,y,z],[r+k+5]*3)
            b = tuple(slice(max(0,t.start-s.start),max(0,t.stop-s.start)) for s,t in zip(box,b))
            d = np.sqrt(i*i+j*j+l*l)-np.float32(r)
            np.minimum(field[b],d,out=field[b])
        self.stamp(box, field, k, bone)

    def carve(self):
        for c,r,k in [
            ((-21,55,-119),(59,58,77),27),((-16,56,-61),(61,56,86),25),
            ((-10,69,-4),(67,59,61),22),((-8,73,28),(53,53,53),17),
        ]:
            self.oval('Burrow' if c[2]<-70 else 'Ribs', c,r,k)
        for s in (-1,1):
            self.oval('Burrow',[s*45-20,47,-130],[25,43,50],17)
            self.oval('Burrow',[s*51-19,23,-134],[18,26,45],10)
        for path in toes:
            self.sweep('Burrow',path,4)
        # Cheeks wrap beneath a divided crown. The muzzle pinches like a wedge
        # between the orbits before broadening at the base of the fans.
        for c,r,k in [
            ([0,3,7],[56,45,54],13),([0,-17,27],[45,32,42],12),
            ([0,-10,52],[29,23,29],10),([0,-10,68],[19,15,20],8),
            ([0,-9,80],[13,10,12],6),([0,5,48],[20,25,22],11)
        ]:
            self.oval('Head',head(c),r,k,B)
        for s in (-1,1):
            for c,r,k in [
                ([s*23,26,13],[32,30.5,33],7),([s*37,2,21],[20,27,25],9),
                ([s*31,34,30],[22,13.3,20],6),([s*24,-3,42],[19,20,19],10),
                ([s*7,-9,78],[8,9,12],5)
            ]:
                self.oval('Head',head(c),r,k,B)
            for c,r,_ in eyes:
                self.oval(None,head([s*c[0],*c[1:]]),[r+.8,r+.46,r+1.15],3.2,B)
        for hand, path in arms.items():
            cut = len(path)-7
            self.sweep(hand+' shoulder',path[:cut+1],15)
            self.sweep(hand+' elbow',path[cut:],3.7)
            if hand=='Brace':
                self.oval(hand+' wrist',[-75,44,117],[25,13,17],7)
            else:
                self.oval(hand+' wrist',[189,89,116],[25,14.5,18.5],8)
            for i, knots in enumerate(digits[hand]):
                self.sweep(name(hand,i),knots,4.5 if i else 5.6)
        floor = self.axes[1][None,:,None]
        self.d[:] = np.maximum(self.d,-floor) + .25*4*np.maximum(0,1-np.abs(self.d+floor)/4)**2
        self.d = gaussian_filter(self.d,.6)

    def extract(self):
        q, f, _, _ = marching_cubes(self.d, 0, allow_degenerate=False, gradient_direction='ascent')
        def sample(offset):
            return map_coordinates(self.d,q.T+col(offset),order=1,mode='nearest')
        p, grad = [], []
        for i, (a,e) in enumerate(zip(self.axes,np.eye(3))):
            def coords(x):
                return np.interp(x,np.arange(len(a)),a)
            p.append(coords(q[:,i]))
            step = coords(q[:,i]+1) - coords(q[:,i]-1)
            grad.append((sample(e)-sample(-e))/step)
        p = np.column_stack(p)
        n = unit(np.column_stack(grad))
        # Estimate local occlusion from signed distance in front of the surface.
        ao = np.ones(len(p))
        for dist, weight in [(5,.21),(16,.22),(32,.16)]:
            v = np.stack([np.interp(x,np.asarray(a),np.arange(len(a))) for x,a in zip((p+n*dist).T,self.axes)])
            ao -= weight*np.clip(1-map_coordinates(self.d,v,order=1,mode='nearest')/dist,0,1)
        bones = map_coordinates(self.bone,q.T,order=0)
        if dot(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),n[f[:,0]]).sum()<0:
            f = f[:,::-1]
        binary = OUT/'surface.bin'
        binary.write_bytes(struct.pack('<I',len(p))+p.astype('f').tobytes()+n.astype('f').tobytes()+f.astype('I').tobytes())
        result = OUT/'kept.bin'
        subprocess.run(['node',HERE/'reduce.mjs',binary,result,'44000'], check=True)
        kept, ff = np.unique(np.fromfile(result,dtype='I'),return_inverse=True)
        p, n, ao, bones = p[kept], n[kept], ao[kept], bones[kept]
        ff = ff.reshape(-1,3)
        ji, wt = weights(p,ff,bones)
        return p, ff, n, ao, ji, wt


def weights(p,f,bones):
    # Diffuse across actual surface edges. Nearby fingers never influence
    # one another across a gap, and hairs inherit precisely their skin weights.
    ww = np.eye(len(joints))[bones]
    for hand in arms:
        elbow = list(joints).index(hand+' elbow')
        wrist = list(joints).index(hand+' wrist')
        band = bones==elbow
        t = smooth(76,111,p[band,2])
        ww[band,elbow] = 1-t
        ww[band,wrist] = t
    i,j = f.ravel(),np.roll(f,1,1).ravel()
    adj = coo_matrix((1/np.maximum(.3,norm(p[i]-p[j])),(i,j)),shape=(len(p),)*2).tocsr()
    adj = adj.multiply(1/np.maximum(.01,adj.sum(axis=1))).tocsr()
    for _ in range(10):
        ww = .4*ww + .6*(adj@ww)
    idx = np.argsort(-ww,axis=1)[:,:4]
    w = np.take_along_axis(ww,idx,axis=1)
    w[w<.0002] = 0
    idx[w==0] = 0
    return idx,w/w.sum(1,keepdims=True)


def body(cache=False):
    path = OUT/'shape.npz'
    if not cache or not path.exists():
        field = Field()
        field.carve()
        np.savez(path,*field.extract())
    return tuple(np.load(path).values())
