"""Build the Thorn Prowler GLB. Centimetres, facing +Z. See README.md."""
from pathlib import Path
import sys
import struct
import json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
from fast_simplification import simplify

HOME = Path(__file__).parent.resolve()
sys.path.insert(0, str(HOME.parents[2] / 'prototypes/wreck-mole-01/model'))
from sculpt import Field
from mesh import (X, Y, Z, joints, batches, material, joint, ball, curve, tube,
                  mesh, patch, export, dot, col, norm, unit, smooth, mix, tau)

rng = np.random.default_rng(2323)
sides = [(-1, 'R'), (1, 'L')]
legs = {
    'Fore': [[17,93,42],[21,57,32],[21,18,53],[21,9,59]],
    'Hind': [[16,95,-56],[19,60,-31],[19,35,-66],[19,9,-59]]
}
skull = np.array([0,99,93])
tail = [[0,96,-71,9],[0,88,-95,11],[0,72,-111,13],[0,54,-129,14],
        [0,46,-147,10],[0,45,-162,5],[0,48,-169,1.3]]


def rig():
    joint('Chest', None, [0,93,0])
    joint('Neck', 'Chest', [0,96,49])
    joint('Head', 'Neck', skull)
    joint('Jaw', 'Head', skull+[0,-9,10])
    joint('Crest', 'Chest', [0,114,42])
    joint('Collar', 'Neck', [0,112,74])
    parent = 'Chest'
    for i, j in enumerate([0,1,3]):
        name = 'Brush'+str(i)
        joint(name, parent, tail[j][:3])
        parent = name
    for s, side in sides:
        joint('Ear'+side, 'Head', skull+[s*10,9,0])
        joint('Eye'+side, 'Head', skull+[s*10,3,20])
        for leg, path in legs.items():
            parent = 'Chest'
            for part, pivot in zip(['', 'Bend', 'Wrist', 'Paw'], path):
                name = leg+part+side
                joint(name, parent, np.array(pivot)*[s,1,1])
                parent = name


class Skin(Field):
    def __init__(self, lo, hi, step):
        self.axes = [np.arange(a,b,step,dtype='f') for a,b in zip(lo,hi)]
        shape = [len(x) for x in self.axes]
        self.d = np.full(shape,60,dtype='f')
        self.bone = np.zeros(shape,dtype='B')
        self.step = step

    def sweep(self, bone, knots, k):
        # Bound the spline itself since the arched shoulders curve outside
        # the span of their knots.
        path = curve(knots)
        length = norm(np.diff(np.asarray(knots)[:,:3],axis=0)).sum()
        samples = path(np.linspace(0,1,int(length/self.step)+2))
        lo = np.min(samples[:,:3]-samples[:,3:4],axis=0)
        hi = np.max(samples[:,:3]+samples[:,3:4],axis=0)
        box,_ = self.box((lo+hi)*.5,(hi-lo)*.5+k+5)
        field = np.full_like(self.d[box],60.)
        for x,y,z,r in samples:
            inner,(dx,dy,dz) = self.box([x,y,z],[r+k+4]*3)
            b = tuple(slice(a.start-s.start,a.stop-s.start) for a,s in zip(inner,box))
            np.minimum(field[b],np.sqrt(dx*dx+dy*dy+dz*dz)-np.float32(r),out=field[b])
        self.stamp(box,field,k,bone)

    def surface(self, count):
        self.d = gaussian_filter(self.d,.53)
        q, f, _, _ = marching_cubes(self.d,0,allow_degenerate=False)
        q, f = simplify(q,f,target_count=count)
        p = q*self.step + [a[0] for a in self.axes]
        def distance(q):
            return map_coordinates(self.d,q.T,order=1,mode='nearest')
        n = unit(np.column_stack([distance(q+e)-distance(q-e) for e in np.eye(3)]))
        if dot(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),n[f[:,0]]).sum()<0:
            f = f[:,::-1]
        ao = np.ones(len(p))
        for d,w in [(2,.18),(7,.16),(16,.12)]:
            ao -= w*np.clip(1-distance(q+n*d/self.step)/d,0,1)
        return p, f, n, ao, map_coordinates(self.bone,q.T,order=0)


def weights(p,f,ids):
    # Diffuse across the skin, never through an air gap between legs.
    a,b = f.ravel(),np.roll(f,1,axis=1).ravel()
    graph = coo_matrix((1/np.maximum(.3,norm(p[a]-p[b])),(a,b)),shape=(len(p),)*2).tocsr()
    graph = graph.multiply(1/np.maximum(.001,graph.sum(axis=1))).tocsr()
    w = np.eye(len(joints))[ids]
    for _ in range(10):
        w = .3*w + .7*(graph@w)
    i = np.argsort(-w,axis=1)[:,:4]
    w = np.take_along_axis(w,i,axis=1)
    w[w<.001] = 0
    return i, w/w.sum(1,keepdims=True)


def body():
    b = Skin([-43,-3,-175],[43,143,150],.72)
    # Haunch, loin, barrel, breast and low slung neck.
    for c,r,k in [
        ([0,91,-55],[25,28,30],14), ([0,96,-24],[20,23,45],10),
        ([0,90,9],[25,32,49],10), ([0,88,36],[26,36,37],9),
        ([0,90,53],[21,30,26],10), ([0,108,33],[18,21,32],6)
    ]:
        b.oval('Chest',c,r,k)
    b.oval('Neck',[0,99,65],[22,27,34],9)
    b.oval('Neck',[0,99,81],[19,22,25],9)
    b.oval('Neck',[0,83,63],[19,21,19],9)
    for i,(l,r) in enumerate([(0,2),(1,4),(3,len(tail))]):
        b.sweep('Brush'+str(i),tail[l:r],4)

    for s,side in sides:
        for leg, pivots in legs.items():
            a,m,w,paw = np.array(pivots)*[s,1,1]
            first,mid,last,foot = [leg+t+side for t in ('','Bend','Wrist','Paw')]
            if leg=='Fore':
                b.oval(first,[s*18,91,40],[14,27,19],6)
                b.sweep(first,[[s*16,110,28,9],[s*20,94,44,13],[s*21,76,44,12],[*m,10]],5)
                b.sweep(mid,[[*m,10],[21*s,42,38,9],[21*s,29,46,6.6],[*w,6.1]],4)
            else:
                b.oval(first,[s*16,89,-54],[15,26,26],7)
                b.sweep(first,[[*a,14],[s*16,76,-40,15],[*m,11]],5)
                b.oval(first,[s*17,78,-57],[11,22,15],6)
                b.sweep(mid,[[*m,10.5],[s*19,49,-49,9],[*w,5.3]],4)
                b.sweep(mid,[[s*18,73,-59,6],[s*19,55,-61,5],[s*19,36,-68,4.6]],4)
            b.sweep(last,[[*w,5.7],[*paw,5.9]],3)
            b.oval(foot,paw+[0,-1,2],[9,7.8,11],2.7)
            for i in [-1.5,-.5,.5,1.5]:
                o = np.array([4.75*i,-3,13-2.7*abs(i)])
                b.oval(foot,paw+o,[3.2,6.7,6.9],1.3)
                # Hooked, fluted claws pass just above the ground.
                path = [[*(paw+o+[x*i,y,z]),r] for x,y,z,r in
                        [(0,.3,4,2.1),(.4,0,6.5,1.8),(.65,-1.4,8.9,1.28),(.8,-5.7,11,.12)]]
                tube('Horn',foot,path,lambda t:mix([24,20,19],[109,79,51],t**2),7,6)
    b.d = np.maximum(b.d,-b.axes[1][None,:,None])
    # Facial plane, brow shelf, split jowl and actual recessed sockets.
    for c,r,k in [
        ([0,0,4],[18.5,17.4,21],5), ([0,1,13],[16,14,14],4),
        ([0,-1,22],[10,10,12],4), ([0,-6,32],[7.8,8,12],4),
        ([0,-9,41],[7.8,6.6,8.2],3)
    ]:
        b.oval('Head',skull+c,r,k)
    for s,side in sides:
        b.oval('Head',skull+[s*13,-3,7],[7.5,11,12],4)
        b.oval('Head',skull+[s*4,-11,39],[5.3,5.5,9],2)
        b.sweep('Head',[[*(skull+[s*x,y,z]),r] for x,y,z,r in
                         [(6.4,5.3,23.4,2.9),(10.9,7.5,20.3,4.1),(15,8,13,3.6)]],2.8)
        b.oval(None,skull+[s*11.8,2.84,21],[4.4,2.91,4.82],.89)
    p,f,n,ao,ids = b.surface(21200)
    ji,wt = weights(p,f,ids)
    x,y,z = p.T
    # Teal saddle, pale belly, ochre flank, warm stockings and a dark mask.
    noise = rng.normal(0,1,len(p))+np.sin(z*.39+y*.18)
    flank = y+noise+np.sin(.08*z)*3
    c = mix([33,46,46],[60,86,86],smooth(122,82,flank))
    c = mix(c,[120,103,73],smooth(72,59,flank)*.71)
    c = mix(c,[218,194,163],smooth(74,54,flank)*smooth(9,43,z)*.74)
    c = mix(c,[45,67,65],smooth(67,50,flank)*smooth(-94,-60,z))
    c = mix(c,[161,140,111],smooth(37,6,flank)*smooth(-100,-58,z))
    c = mix(c,[97,99,79],smooth(-125,-167,z))
    c = mix(c,mask(p-skull),smooth(80,96,z))
    c *= col(ao*(.76+.24*smooth(-.86,.52,n[:,1]))*(1+noise*.053))
    # Flow of comb lines follows the leg, snout and curving bushy tail.
    leg = smooth(82,51,y)*smooth(-100,-66,z)
    u = z+.38*x+.25*y+(y-81)*leg
    v = y+.66*abs(x) - 3*np.sin(.07*z) + np.maximum(z-106,0)*.35
    v += leg*((z-np.sign(z)*51)*1.1-.58*(y-81))
    v -= smooth(-80,-137,z)*(y-47)*.56
    uv = np.column_stack((u,v))/45
    mesh('Pelt',(ji,wt),p,f,c,n,uv)
    fur(p,f,n,c,ji,wt)
    mantle(b)


def mask(p):
    x,y,z = p.T
    x = abs(x)
    orbit = np.sqrt((x-11.2)**2+(y-3)**2+(.71*(z-21))**2)
    eyebrow = np.sqrt((x-10)**2+1.6*(y-8)**2+.4*(z-20)**2)
    cheek = y+.28*z-.46*x+rng.normal(0,.66,len(y))
    c = mix([30,42,45],[73,95,89],smooth(15,1,y))
    c = mix(c,[218,188,144],smooth(-.2,-6,cheek))
    c = mix(c,[235,220,192],smooth(4,-1,cheek)*smooth(22,39,z))
    c = mix(c,[84,78,66],smooth(20,40,z)*smooth(1,6,cheek))
    c = mix(c,[42,40,36],smooth(42,49,z))
    c = mix(c,[146,112,72],smooth(6.6,1,eyebrow))
    c = mix(c,[26,23,23],smooth(6.2,2.6,orbit))
    return c


def fur(p,f,n,c,ji,wt):
    a,b,d = p[f].transpose(1,0,2)
    area = norm(np.cross(b-a,d-a))
    area *= 1+1.7*smooth(50,91,a[:,2])+1.18*smooth(-80,-119,a[:,2])
    area *= smooth(125,110,a[:,2])*smooth(6,14,a[:,1])
    ids = rng.choice(len(f),10900,p=area/area.sum())
    r = rng.dirichlet([1.5]*3,len(ids))
    def interp(A):
        return np.sum(A[f[ids]]*r[:,:,None],axis=1)
    q, normal, hue = interp(p), unit(interp(n)), interp(c)
    x,y,z = q.T
    leg = smooth(83,49,y)*smooth(-101,-69,z)
    cheek = smooth(76,93,z)*smooth(116,103,z)
    length = rng.uniform(2.1,5.8,len(q))*(1+.34*cheek+1.3*smooth(-82,-126,z))
    length *= (1-.79*smooth(103,117,z))*(1-.63*smooth(35,12,y))
    comb = unit(np.stack((.031*x*cheek, -.49-.57*leg+.52*cheek*smooth(96,114,y), -1+.79*leg),1))
    comb += rng.normal(0,.144,q.shape)
    comb += normal*col(.48-dot(comb,normal))
    dr = unit(comb)*col(length)
    span = unit(np.cross(normal,dr))*col(length*rng.uniform(.016,.077,len(q)))
    root = q-.35*normal
    tufts = np.stack((root-span,root+span,q+dr),1)
    hue *= col(rng.uniform(.73,1.28,len(hue)))
    tint = np.stack((hue*.69,hue*.8,hue*1.22+5),1)
    keep = f[ids][:,0]
    mesh('Wire',(np.repeat(ji[keep],3,0),np.repeat(wt[keep],3,0)),tufts,
         np.arange(len(ids)*3).reshape(-1,3),tint,np.repeat(normal,3,0),out=np.repeat(normal,3,0))


def features():
    # The gum line slopes down from the hinge. Lower canines pass in front
    # of the upper pair when the jaws close.
    jaw = Skin([-14,-25,2],[14,2,52],.49)
    jaw.sweep('Jaw',[[0,-10,11,7],[0,-14,21,6.7],[0,-17.8,35,5],[0,-18.4,42,3.8]],3)
    jaw.oval('Jaw',[0,-17,34],[7.2,4,11],2)
    p,f,n,ao,_ = jaw.surface(1284)
    x,y,z = p.T
    c = mix([213,196,171],[46,34,32],smooth(-17,-14,y+.11*(z-36)))
    mesh('Pelt','Jaw',p+skull,f,c*col(ao),n,p[:,[2,1]]/30)
    ball('Soft','Head',skull+[0,-13,28],[7.6,2.4,16.9],[40,20,23])
    ball('Soft','Jaw',skull+[0,-13.1,29],[5.3,2.2,14.1],[156,76,74])
    nose = Skin([-10,-19,38],[10,0,55],.32)
    nose.oval('Head',[0,-8,47],[7.6,4.6,4.4],1)
    nose.oval('Head',[0,-10.7,47],[4.4,3.7,3.9],1)
    for s,side in sides:
        nose.oval('Head',[s*4.9,-7.2,48],[3.3,3.3,3],.9)
        nose.oval(None,[s*4.95,-7.3,50.7],[1.84,1.52,2.53],.6)
        nose.oval(None,[s*6.53,-8.22,49.94],[1.43,.67,2.2],.4)
    p,f,n,ao,_ = nose.surface(1020)
    hue = mix([45,43,46],[9,9,10],smooth(.63,-.26,n[:,2]))
    mesh('Horn','Head',p*[.85,.89,.86]+skull+[0,-.96,6.39],f,hue*col(ao),n)
    for s,side in sides:
        def path(knots):
            return [[*(skull+[s*x,y,z]),r] for x,y,z,r in knots]
        tube('Soft','Head',path([(9.8,-10,14,.26),(7.91,-11.1,23,.66),(7.74,-13,31,.91),
             (8.2,-15,38,.82),(6.6,-15.21,44,.71),(0,-13.8,47,.23)]),[34,26,26],7,17)
        tube('Soft','Jaw',path([(8,-10,16,.8),(6.76,-13.4,27,.91),(6.5,-16,38,.73),
             (4,-16.2,42,.53),(0,-16,45,.26)]),[35,23,25],6,13)
        for bone,base,d in [('Head',-11.84,-1),('Jaw',-16,1)]:
            for z,h in [(25,3.5),(29,2.8),(33,2.4),(37,6.9),(42,2.4)]:
                x = 6.51 if d==-1 else 5.94
                y = base+.11*(34-z)
                if z==42:
                    x = 4
                if d==1 and h>4:
                    z += 3
                    h = 4.1
                tooth = path([(x,y, z,h*.14+.51),(x+.19,y+d*h*.54,z-.39,h*.1+.24),
                              (x+.18,y+d*h,z-1.6,.09)])
                tube('Soft',bone,tooth,lambda t:mix([145,111,77],[255,243,210],t**.5),6,4)
        for i in range(10):
            z = rng.uniform(33,43)
            y = -10.71+(i%3)*1.14
            x = 8.82-.065*abs(z-38)
            ball('Soft','Head',skull+[s*x,y,z],[.47,.38,.45],[57,46,38],sides=5,rows=4)
            end = 19+rng.uniform(-2,3)
            tube('Soft','Head',path([(x-.68,y,z,.114),(14,y+1,z+2,.072),(end,y+1+rng.uniform(-5,5),z+2,.02)]),
                 [179,163,137],3,4)
        eye(s,side)
        ear(s,side)


def eye(s,side):
    # The outer corner is higher than the tear duct. Keep the iris forward
    # facing even on the side plane of the skull.
    at = skull+[s*10.56,3,20.72]
    bone = 'Eye'+side
    out = unit(np.array([s*.51,.05,1]))
    across = unit(np.array([s,.32,-.526]))
    up = unit(np.cross(out,across))*s
    basis = [across,up,out]
    ball('Horn',bone,at,[4.02,2.34,2.62],[25,15,12],basis,16,8)
    ball('Amber',bone,at+out*2.08,[2.51,1.89,.94],
         lambda v:mix([235,137,28],[71,30,7],smooth(1,-.12,v[:,:,2])),basis,18,8)
    ball('Horn',bone,at+out*2.88,[1.1,1.18,.34],[13,9,8],basis,12,7)
    ball('Soft',bone,at+out*3.1+up*.69+across*.58,[.32,.29,.21],[254,250,234],basis,7,5)
    for sign in [-1,1]:
        knots=[]
        for t in np.linspace(-1,1,7):
            h = np.cos(t*1.57)
            q = at+4.29*across*t+up*(sign*h*1.98-.15)+out*(1.27+h*1.08)
            knots.append([*q,.38+(.86 if sign==1 else .28)*h])
        tube('Soft',bone,knots,[33,22,18],6,14)


def ear(s,side):
    pivot = skull+[s*10,9,0]
    t = np.linspace(0,1,13)[:,None]
    a = np.arange(20)*tau/20
    # Tapered pinna swept back at the tip, with a folded rim.
    radius = (.63+.56*np.sin(np.pi*t**.74))*(1-.96*t**2)
    u = radius*8.3*np.sin(a)
    w = np.cos(a)
    depth = radius*(5*w-6.3*smooth(.28,.99,w))
    p = pivot+np.stack(np.broadcast_arrays(
        s*(u+t*9.5), t*28-1.03*u*(1-t)*.35, depth-6*t*t-.4*u),2)
    inner = smooth(.21,.76,w)*smooth(.04,.44,t)
    c = mix([39,47,45],[214,152,91],inner)
    c = mix(c,[39,27,19],smooth(1,.37,t)*smooth(.57,.98,w))
    c += col(41*smooth(.61,.97,t)+22*np.sin(3*a))
    patch('Pelt','Ear'+side,p,c,p-p.mean(1,keepdims=True),uv=np.stack(np.broadcast_arrays(t,a*.29),2))
    for _ in range(34):
        h = rng.integers(2,10)
        j = rng.choice([2,3,4,-2,-3,-4])
        q = p[h,j]
        length = rng.uniform(.72,2.97)
        tube('Soft','Ear'+side,[[*q,.116],[*(q+[-np.sign(j)*s*length,length*rng.uniform(-.31,1.8),1.2]),.02]],
             [136,107,74],3,2)


def mantle(b):
    # Ring by ring, plant the petiole beneath the hide. Taper the width and
    # turn the blade down across the shoulder. The midrib lifts on a snarl.
    row = np.linspace(0,1,11)[:,None]
    u = np.array([-.99,-.48,0,.48,.99])[None,:]
    for z, count, arc, length in [
        (-20,6,.72,36),(-5,7,.82,34),(10,8,1.12,38),(24,9,1.27,37),
        (38,10,1.26,41),(51,11,1.38,34),(62,12,1.43,31),(70,13,2.14,31),
        (77,12,2.18,26),(82,11,2.31,20)
    ]:
        bone, lift = ('Neck','Collar') if z>50 else ('Chest','Crest')
        for a in np.linspace(-arc,arc,count)+rng.normal(0,.063,count):
            flare = smooth(.22,1.84,abs(a))
            radial = np.array([np.sin(a),np.cos(a),0])
            along = unit(np.array([np.sin(a)*.35,-flare*.83,-1]))
            cross = unit(np.cross(radial,along))
            normal = unit(np.cross(along,cross))
            centre = np.array([0,95,z+rng.uniform(-4,4)])
            scan = centre+col(np.arange(4,52))*radial
            q = (scan-np.array([axis[0] for axis in b.axes]))/b.step
            hit = np.argmax(map_coordinates(b.d,q.T,order=1,cval=10)>0)
            base = scan[max(0,hit-4)]
            length_ = length*rng.uniform(.85,1.18)
            width = (3.5+1.81*rng.random())*(.63+.37*length/40)
            vein = width*(.14+np.sin(tau*.5*row**.64)**.74)*(1-.99*row**3)
            curl = (1.24*row-1.024*row**2)*length_*rng.uniform(.65,1.09)
            twist = u*row*width*rng.uniform(-.6,.6)
            fold = width*.32*(1-abs(u))*np.sin(tau*.5*row)
            edge = (.99*abs(u))**6*np.cos(row*31)*.41
            vein = vein*(1+edge*.34)
            p = base+col(row*length_)*along+col(u*vein+row**2*rng.uniform(-5,5))*cross
            p = p+col(curl+twist+fold+edge)*normal
            c = mix([44,78,59],[120,146,69],rng.random()**1.64)
            hue = c*col(.44+.61*smooth(.06,.68,row)+.07*np.cos(18*row+u))
            hue = mix(hue,[189,145,67],smooth(.54,1,abs(u))*.44+smooth(.83,1,row)*.34)
            wt = smooth(.16,.96,row)*np.ones_like(u)*(.88-.21*flare)
            weights = np.column_stack((1-wt.ravel(),wt.ravel(),np.zeros((p.size//3,2))))
            ids = np.tile([list(joints).index(bone),list(joints).index(lift),0,0],(p.size//3,1))
            uv = np.stack(np.broadcast_arrays(.5+.5*u,row),2)
            patch('Blade',(ids,weights),p,hue,normal,loop=False,uv=uv)


def bracers():
    # Horn follows the lateral and anterior planes of the forelimb.
    segments = [
        ('Fore',[[23,114,50,2],[30,98,49,3.8],[30,84,49,3.5],[29,71,44,3.21],[27,58,37,2.5]]),
        ('ForeBend',[[27,58,37,2.5],[27,50,42,3.6],[24,41,47,3],[24,25,54,2.1],[23,18,58,1.5]]),
        ('ForeWrist',[[23,18,58,1.5],[23,15,61,1.7],[24,12,65,.23]])
    ]
    for s,side in sides:
        for i,(name,knots) in enumerate(segments):
            path = np.array(knots)*[s,1,1,1]
            bone = name+side
            curve_ = curve(path)
            tube('Horn',bone,path,lambda t:mix([83,38,30],[132,66,45],np.sin(t*7)**2),9,22)
            for sign in (-1,1):
                # Ridges running between the barbs.
                rib = path.copy()
                rib[:,:3]+=col(rib[:,3])*[s*(.65+.37*sign),0,.6-.31*sign]
                rib[:,3]*=.12
                tube('Horn',bone,rib,[156,86,49],4,15)
            for t in np.linspace(.075,.96,12 if i<2 else 4):
                x,y,z,r = curve_(t)
                root = np.array([x,y,z])
                a = t*22+.74
                out = unit(np.array([s*(.56+.86*np.sin(a)),.3,.57+.82*np.cos(a)]))
                length = r*rng.uniform(2.9,4.8)
                hook = [[*(root+length*(out*h+Y*turn)),r*w] for h,turn,w in
                        [(.34,0,.79),(.62,.17,.4),(.85,.31,.16),(1,.49,.024)]]
                tube('Horn',bone,hook,lambda t:mix([95,44,29],[207,143,79],t**1.65),6,5)


def textures():
    y,x = np.indices((512,512),dtype='f')/512
    def noise(u,v,n,m):
        return map_coordinates(rng.normal(0,1,(m,n)),[v*m,u*n],order=3,mode='grid-wrap')
    def save(name,c):
        Image.fromarray(np.uint8(np.clip(c,0,255))).convert('RGB').save(
            HOME/(name+'.webp'),quality=92,method=5)
    comb = y+.008*noise(x,y,5,6)+.002*noise(x,y,18,33)
    strand = noise(x,comb,33,448)*37+noise(x,comb,17,139)*24+noise(x,y,121,512)*14
    save('wiry',215+strand)
    u = (x-.5)*2
    v = y-.157*abs(u)**1.39+.009*noise(x,y,7,9)
    veins = np.abs((v*8+.5)%1-.5)
    grain = noise(x,y,186,381)*14+noise(x,y,33,85)*17+noise(x,v,8,78)*16
    base = 196+grain*.69-79*smooth(.103,0,veins)+93*smooth(.032,0,veins)
    ribs = smooth(.062,.011,abs(u))+.73*smooth(.92,.98,abs(u))
    hue = mix(np.stack((base,base,base),2),[255,218,122],ribs)
    save('holly',hue)


def bake():
    rig()
    material('Pelt',.8)
    material('Wire',.74)
    material('Horn',.31)
    material('Soft',.65)
    material('Amber',.26)
    material('Blade',.44,both=True)
    body()
    features()
    bracers()
    textures()
    # The shared writer uses millimetres. Convert bind pose and skin alike.
    for _,pivot in joints.values():
        pivot *= 10
    for parts in batches.values():
        for attrs,_ in parts:
            attrs['POSITION'] *= 10
    path = HOME/'prowler.glb'
    export(path)
    buf = path.read_bytes()
    size = struct.unpack_from('<I',buf,12)[0]
    gltf = json.loads(buf[20:20+size])
    gltf['asset']['generator']='Shipwreck RPG / Thorn Prowler'
    gltf['skins'][0]['name']='Prowler'
    gltf['meshes'][0]['name']=gltf['nodes'][-1]['name']='Thorn Prowler'
    js = json.dumps(gltf,separators=(',',':')).encode()
    js += b' '*(-len(js)%4)
    binary = buf[20+size:]
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(js)+len(binary),len(js),b'JSON')+js+binary)


if __name__ == '__main__':
    bake()
