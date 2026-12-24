"""Rime Antler. Run with numpy, scipy, Pillow, scikit-image, fast-simplification.
Modelling units cm, Y up, nose along +Z. Output is a metre-scale glTF skin."""
from pathlib import Path
import sys
import json
import struct
import fast_simplification
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes

HOME = Path(__file__).parent.resolve()
sys.path.insert(0, str(HOME.parents[2] / 'prototypes/wreck-mole-01/model'))
import sculpt as field
from mesh import (batches, joint, joints, ball, patch, material, mesh,
                  tube, export, mix, smooth, tau, unit, dot, norm, col, Y)

rng = np.random.default_rng(411)
sides = [(-1, 'R'), (1, 'L')]
poll = np.array([0, 138, 144])
legs = {
    # Hip/scapula, stifle/elbow, hock/carpus, fetlock
    'Rear': [[15, 134, -61], [17, 91, -42], [17, 57, -78], [17, 15, -72]],
    'Fore': [[16, 131, 56], [18, 96, 46], [18, 54, 63], [18, 15, 59]]
}


def rig():
    joint('Chest', None, [0, 131, 0])
    joint('Ruff', 'Chest', [0, 138, 56])
    joint('Throat', 'Ruff', [0, 138, 96])
    joint('Poll', 'Throat', poll)
    joint('Chin', 'Poll', poll+[0,-7,7])
    joint('Tail', 'Chest', [0,150,-91])
    for s, side in sides:
        joint('Ear'+side, 'Poll', poll+[s*9,6,-3])
        joint('Lid'+side, 'Poll', poll+[s*12,1,16])
        for leg, pivots in legs.items():
            parent = 'Chest'
            for part, pivot in zip(['', 'Upper', 'Lower', 'Foot'], pivots):
                name = leg+part+side
                joint(name, parent, np.array(pivot)*[s,1,1])
                parent = name


class Hide(field.Field):
    def __init__(self, lo, hi, step):
        self.axes = [np.arange(a,b,step,dtype='f') for a,b in zip(lo,hi)]
        shape = [len(t) for t in self.axes]
        self.d = np.full(shape, 60., dtype='f')
        self.bone = np.zeros(shape, dtype='B')
        self.spacing = step

    def surface(self, count):
        self.d = gaussian_filter(self.d,.57)
        q, f, _, _ = marching_cubes(self.d,0,allow_degenerate=False,gradient_direction='ascent')
        q, f = fast_simplification.simplify(q, f, target_count=count)
        p = q*self.spacing + np.array([a[0] for a in self.axes])
        def sample(t):
            return map_coordinates(self.d,t.T,order=1,mode='nearest')
        n = unit(np.column_stack([sample(q+e)-sample(q-e) for e in np.eye(3)]))
        if dot(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),n[f[:,0]]).sum()<0:
            f = f[:,::-1]
        ao = np.ones(len(p))
        for dist, weight in [(3,.16),(10,.17),(21,.11)]:
            ao -= weight*np.clip(1-sample(q+n*dist/self.spacing)/dist,0,1)
        joint_ids = map_coordinates(self.bone,q.T,order=0)
        return p, f, n, ao, joint_ids


def weights(p,f,ids):
    # Diffuse on the surface, never across the space between the legs.
    w = np.eye(len(joints))[ids]
    a,b = f.ravel(),np.roll(f,1,axis=1).ravel()
    adj = coo_matrix((1/np.maximum(.3,norm(p[a]-p[b])),(a,b)),shape=(len(p),)*2).tocsr()
    adj = adj.multiply(1/np.maximum(.01,adj.sum(axis=1))).tocsr()
    for _ in range(10):
        w = .28*w + .72*(adj@w)
    i = np.argsort(-w,axis=1)[:,:4]
    w = np.take_along_axis(w,i,axis=1)
    w[w<.001] = 0
    i[w==0] = 0
    return i,w/w.sum(1,keepdims=True)


def body():
    b = Hide([-38,0,-122],[38,180,205],.75)
    for centre,radii,k in [
        ([0,131,-58],[26,33,38],15), ([0,132,-20],[23,29,53],12),
        ([0,127,11],[26,33,54],15), ([0,128,45],[26,38,38],12),
        ([0,121,59],[20,30,26],9), ([0,148,49],[17,22,22],10)
    ]:
        b.oval('Chest',centre,radii,k)
    b.sweep('Tail',[[0,150,-87,6],[0,147,-98,7],[0,138,-103,8],[0,126,-104,2]],3)
    # Deep, tapering white throat. Smaller central ridge forms the dewlap.
    b.oval('Ruff',[0,136,77],[19,27,34],10)
    b.oval('Throat',[0,137,111],[14,20,36],7)
    b.oval('Throat',[0,138,130],[11,14,16],7)
    b.oval('Poll',[0,138,140],[10,12,10],6)
    b.oval('Ruff',[0,118,81],[14,13,23],5)
    b.oval('Throat',[0,123,107],[9,9,24],4)
    for s, side in sides:
        for leg, pivots in legs.items():
            hip, elbow, knee, heel = np.array(pivots)*[s,1,1]
            first, mid, last = [leg+k+side for k in ('','Upper','Lower')]
            if leg=='Rear':
                b.oval(first,[s*15,125,-63],[16,34,29],10)
                b.sweep(first,[[s*16,126,-63,14],[s*18,106,-50,13],[*elbow,9]],6)
                b.sweep(mid,[[*elbow,9],[17*s,79,-57,8],[17*s,64,-72,5.6],[*knee,5]],4)
                b.sweep(mid,[[s*17,103,-69,5],[s*17,88,-69,5.2],[s*17,62,-81,3.8]],6)
            else:
                b.oval(first,[s*16,125,54],[14,30,22],10)
                b.sweep(first,[[s*16,127,58,14],[s*18,109,53,13],[*elbow,9]],6)
                b.sweep(mid,[[*elbow,9],[s*18,84,54,8],[s*18,62,62,4.7],[*knee,5]],4)
            x,y,z = knee
            b.oval(mid,knee,[5.8,7.8,6.6],3)
            b.sweep(last,[[*knee,4.9],[x,39,z*.96,3.75],[x,23,heel[2],3.54],[*heel,4.8]],3)
            b.oval(last,heel,[5,6.6,6],3)
            b.sweep(leg+'Foot'+side,[[*heel,4.4],[x,10,heel[2]+2,4.4],[x,7,heel[2]+4,4.7]],3)

    skull(b)
    p,f,n,ao,ids = b.surface(14600)
    x,y,z = p.T
    ji,wt = weights(p,f,ids)
    shade = smooth(52,0,y)*.66 + .11*smooth(110,40,y) + .4*smooth(-.2,-1,n[:,1])
    c = mix([248,246,236],[154,144,135],shade)
    c = mix(c,[219,211,198],.5*smooth(129,152,y)*smooth(-21,-70,z))
    c = mix(c,[151,137,116],.75*smooth(-97,-102,z)*smooth(132,145,y))
    # Algal streaks rubbed onto the shoulder.
    stripe = abs(z-54+.34*(y-135)+4*np.sin(y*.16)+rng.normal(0,2,len(y)))
    c = mix(c,[111,125,52],smooth(22,3,stripe)*smooth(112,164,y)*.87)
    c = mix(c,facial_marks(p-poll),smooth(127,149,z))
    c *= col(ao)
    # Change the grain from horizontal over the ribs to vertical on the legs.
    knee = smooth(121,85,y)
    u = z+.29*x+.2*y
    v = y+.57*np.abs(x)-3*np.sin(.07*z)+np.maximum(z-145,0)*.39
    u += (y-100)*knee
    v += knee*((z-np.sign(z)*54)*.95-.64*(y-100))
    uv = np.column_stack((u, v))/46
    mesh('Rime',(ji,wt),p,f,c,n,uv)
    # Guard hairs break the line of the breast, haunches and throat.
    a,b,c0 = p[f].transpose(1,0,2)
    area = norm(np.cross(b-a,c0-a))
    area *= smooth(143,123,a[:,2])*(1+4*smooth(38,77,a[:,2])*smooth(132,106,a[:,1]))
    ids = rng.choice(len(f),3100,p=area/area.sum())
    r = rng.dirichlet([1.5]*3,len(ids))
    def interp(A):
        return np.sum(A[f[ids]]*r[:,:,None],axis=1)
    q, normal, hue = interp(p), unit(interp(n)), interp(c)
    x,y,z = q.T
    mane = smooth(36,64,z)*smooth(147,114,y)*smooth(141,112,z)
    length = rng.uniform(1,2.9,len(q))*(1+2.49*mane)
    drift = unit(np.stack((-.008*x, -.58-mane*1.1-smooth(88,53,y), -.96+.6*smooth(88,53,y)),1))
    d = unit(drift+normal*.42+rng.normal(0,.15,q.shape))*col(length)
    w = unit(np.cross(normal,d))*col(.154+.12*mane)
    tufts = np.stack((q-w-.17*normal,q+w-.17*normal,q+d),1)
    keep = f[ids][:,0]
    mesh('Guard',(np.repeat(ji[keep],3,0),np.repeat(wt[keep],3,0)),tufts,
         np.arange(len(ids)*3).reshape(-1,3)[:,::-1], np.stack((hue*.79,hue*.81,hue*.97),1),
         np.repeat(normal,3,axis=0),out=np.repeat(normal,3,axis=0))


def skull(h):
    for c,r,k in [
        ([0,-1,4],[12.5,13.3,18],6), ([0,2,14],[13,11,12],5),
        ([0,-2,23],[9.5,9,11],5), ([0,-8,34],[7.3,7,12],4),
        ([0,-13,44],[7.4,6.6,8.5],3), ([0,-16,46],[7.1,4,7],2)
    ]:
        h.oval('Poll',poll+c,r,k)
    h.sweep('Poll',[[*(poll+pt[:3]),pt[3]] for pt in
             [[0,5,14,7],[0,1,24,7],[0,-4,36,5.2],[0,-10,49,4.5]]],2.5)
    for s,side in sides:
        h.oval('Poll',poll+[8*s,-6,9],[6.4,9.3,11],4)
        h.oval('Poll',poll+[9*s,4.5,16],[5.3,2.65,7],3.6)
        h.oval(None,poll+[13.7*s,1,16.9],[4,3.7,4.6],1.3)


def facial_marks(p):
    x,y,z = p.T
    orbit = np.hypot((z-16.5)*.8,y-1)*.84+np.abs(np.abs(x)-13)*.4
    hue = mix([247,241,222],[181,165,146],.57*smooth(22,43,z)*smooth(-9,0,y+z*.46-7))
    hue = mix(hue,[139,109,91],smooth(6.7,2.8,orbit))
    hue = mix(hue,[77,61,51],smooth(12,5,np.hypot((z-51),y+14)))
    return hue


def muzzle():
    # Undershot jaw, soft lips, two recessed nostrils.
    j = Hide([-10,-27,4],[10,-5,54],.62)
    j.sweep('Chin',[[0,-12.5,13,5.7],[0,-15.6,29,5.6],[0,-19.2,45,5],[0,-20,48,3.7]],2)
    j.oval('Chin',[0,-20,45],[6.3,3.7,7.1],2)
    p,f,n,ao,_ = j.surface(620)
    hue = mix([238,228,215],[146,129,111],smooth(40,54,p[:,2]))
    mesh('Rime','Chin',p+poll,f,hue*col(ao),n,p[:,[2,1]]/28)
    nose = Hide([-10,-21,42],[10,-5,57],.31)
    nose.oval('Poll',[0,-13.6,50],[7.48,5.13,4.76],1)
    for s,side in sides:
        nose.oval('Poll',[s*4.74,-12.1,51.57],[3.32,3.07,2.66],1)
        nose.oval(None,[s*5.31,-12.15,54],[1.51,2.14,2.12],.66)
    p,f,n,ao,_ = nose.surface(702)
    hue=mix([51,45,43],[14,12,13],smooth(.52,-.19,n[:,2]))
    mesh('Gloss','Poll',p+poll,f,hue*col(ao),n)
    for s,side in sides:
        tube('Soft','Poll',[[*(poll+[s*x,y,z]),r] for x,y,z,r in
            [(6.45,-14,32,.12),(6,-17,39,.32),(6.4,-19,45,.48),(5,-19.3,49,.55),(0,-18.7,53,.28)]],
            [54,41,38],sides=5,rows=13)
        eye(s,side)
        ear(s,side)


def eye(s,side):
    # Iris along the cheek normal, horizontally elongated pupil.
    out = unit(np.array([s,0,.39]))
    tangent = unit(np.array([-.39*s,0,1]))
    centre = poll+[11.65*s,1,16.25]
    basis = [tangent,Y,out]
    bone = 'Lid'+side
    ball('Gloss',bone,centre,[4.41,2.88,2.79],[42,26,19],basis,16,9)
    ball('Gloss',bone,centre+2.17*out,[2.78,2.16,.98],[121,67,26],basis,16,8)
    ball('Gloss',bone,centre+2.8*out,[2.37,1.49,.66],[18,10,5],basis,14,8)
    ball('Gloss',bone,centre+3.18*out+1.03*Y+.63*tangent,[.61,.46,.27],[248,248,238],basis,7,5)
    for top in [-1,1]:
        knots=[]
        for a in np.linspace(-np.pi/2,np.pi/2,7):
            p = centre + tangent*4.68*np.sin(a) + Y*(top*2.48*np.cos(a)-.74*np.sin(a)) + out*(.62+np.cos(a))
            knots.append([*p,.32+(.53 if top==1 else .27)*np.cos(a)])
        tube('Soft',bone,knots,[67,52,45],6,13)
    for i in range(6):
        a = i*.26-1.11
        p = centre+tangent*4.4*np.sin(a)+Y*(2.85*np.cos(a)-.74*np.sin(a))+out*1.8
        tube('Soft',bone,[[*p,.17],[*(p+1.52*out+Y*.29-tangent*.72),.04]],[53,44,37],3,2)


def ear(s,side):
    # Thin concave ear with rolled white rim and a dark recessed concha.
    base = poll+[s*9,6,-3]
    t = np.linspace(0,1,12)[:,None]
    a = np.arange(20)*tau/20
    radius = (.15+np.sin(np.pi*t**.79)**.77)*(1-.96*t**11)
    u = radius*6.9*np.sin(a)
    inside = smooth(.16,.88,np.cos(a))
    v = radius*(3.74*np.cos(a)-4.87*inside)
    p = base+np.stack((s*(19*t+.76*u+v*.63),18*t-.68*u,-10*t+v-.57*u),2)
    hue = mix([238,228,208],[111,80,74],inside*(1-t*.51))
    hue = mix(hue,[91,83,73],smooth(.72,.96,t)*.84)
    patch('Rime','Ear'+side,p,hue,(p-base-[s*19,18,-10]*t[:,:,None]),uv=p[:,:,[0,1]]/22)
    for i in [-1,1]:
        q = p[:,i*4]
        tube('Soft','Ear'+side,[[*pt,r] for pt,r in zip(q,1-.94*t[:,0])],[245,236,215],6,14)


def hooves():
    for s,side in sides:
        for leg,pivots in legs.items():
            bone = leg+'Foot'+side
            x,_,z = np.array(pivots[-1])*[s,1,1]
            a = np.arange(12)*tau/12
            for toe in [-1,1]:
                rows = []
                for y,w,d,forward in [(10,.56,1,2),(7,2.76,5.34,3),(3.1,2.91,7,4),(.05,3,8.4,5),(-.08,.04,.05,4)]:
                    rows.append(np.column_stack((x+toe*(2.58+.46*np.cos(a))+w*np.sin(a),y+0*a,z+forward+d*np.cos(a))))
                p = np.array(rows)
                c = mix([42,39,40],[100,91,78],p[:,:,1]/10)
                patch('Soft',bone,p,c,p-[x+toe*2.4,4,z+3])
                tube('Soft',bone,[[x+toe*2.4,15,z-3,1.7],[x+toe*2.3,12,z-7,.26]],[65,54,43],5,3)


def antlers():
    a = Hide([0,3,-92],[118,146,101],1.03)
    # Swept beam, palm, trailing spur and the opposing garden forks.
    for path in [
        [[8,9,13,5.4],[13,23,9,6.7],[30,42,-5,5],[49,59,-24,5.7],[65,83,-31,6.3],[81,94,-45,4],[97,109,-66,2],[102,121,-67,.86]],
        [[39,50,-14,5],[43,54,-38,3.8],[39,61,-56,3],[34,75,-68,1.85],[35,82,-66,.76]],
        [[40,59,-51,3.3],[49,65,-60,2],[54,74,-66,.78]],
        [[61,77,-32,7],[66,95,-50,6],[66,115,-59,3.7],[72,131,-63,1.05]],
        [[66,83,-30,6],[71,96,-30,7],[77,117,-36,4.7],[86,135,-39,1]],
        [[66,85,-28,6],[71,97,-15,6],[74,115,-9,4],[82,132,2,1.24]],
        [[58,71,-26,5],[71,88,-8,6],[76,90,16,5.5],[84,98,37,2.77],[91,97,46,1.18]],
        [[73,90,9,4],[70,98,18,3],[69,103,23,.82]],
        [[10,16,11,4.7],[17,20,29,3.5],[24,22,49,4.1],[40,31,66,4.5],[53,45,73,3.4],[59,63,75,1.2]],
        [[32,25,59,3.4],[32,29,77,2.6],[38,39,89,.94]],
        [[48,38,71,3.4],[63,46,74,3],[73,57,79,1.3]],
        [[23,22,47,3.6],[23,34,48,3.1],[22,45,43,.98]]
    ]:
        a.sweep('Poll',path,5)
    for y,z,w,h in [(88,-28,7,17),(98,-32,5,16),(101,-18,4,12),(94,-6,5,9)]:
        a.oval('Poll',[70,y,z],[w,h,25],5)
    p,f,n,ao,_ = a.surface(4180)
    x,y,z = p.T
    g = np.sin(z*.41+x*.51)+np.cos(y*.55+z*.22)+rng.normal(0,.54,len(p))
    blue = mix([42,66,96],[84,144,194],smooth(18,107,y)*.94)
    blue = mix(blue,[173,208,217],.8*smooth(99,135,y)+.41*smooth(62,90,z))
    # Dark damp tide marks where the rhizoids grip the tines.
    moss = smooth(.31,-.68,n[:,1]) * smooth(-.12,2,g+.71)
    blue = mix(blue,[100,117,43],moss)
    uv = np.column_stack((z+x*.58,y-x*.35))/43
    for s,_ in sides:
        side = np.array([s,1,1])
        q = p*side
        q[:,1]+=s*smooth(58,135,y)*3*np.sin(z*.11)
        mesh('Mineral','Poll',q+poll,f if s>0 else f[:,::-1],blue*col(ao),n*side,uv)
        for centre,scale,sign in [([80,92,16],1,1),([36,32,68],.87,-1),([49,57,-30],.7,1)]:
            base = poll+np.array(centre)*side
            spiral = []
            for t in np.linspace(0,1,26):
                r = 2.93*(1-t)+.13
                pt=base+np.array([s*sign*2.3*t,np.cos(13*t)*r,np.sin(13*t)*r])*scale
                spiral.append([*pt,(1-t*.76)*scale])
            tube('Gloss','Poll',spiral,[202,116,55],5,28)
            ball('Gloss','Poll',base,[1.5,2.5,2.5],[98,52,27],sides=8,rows=6)


def textures():
    size = 512
    a,b = np.indices((size,size),dtype='f')
    def grain(x,y,sy,sx):
        v = rng.normal(0,1,(sy,sx))
        return map_coordinates(v,[y*sy/size,x*sx/size],order=3,mode='grid-wrap')
    def save(name,g):
        rgb=np.clip(g,0,255).astype('uint8')
        Image.fromarray(rgb).convert('RGB').save(HOME/(name+'.webp'),quality=91,method=5)
    comb = a + 7*grain(b,a,7,5) + 1.8*grain(b,a,23,14)
    fibres = grain(b,comb,347,34)*17+grain(b,comb,126,24)*11
    save('ermine',234+fibres+grain(b,a,508,82)*6)
    x = b+13*grain(b,a,8,7)+4*grain(b,a,36,33)
    y = a+13*grain(b,a,6,9)
    pores = grain(x,y,128,147)*24+rng.normal(0,23,(size,size))
    scales = grain(x,y,135,17)*21+grain(x,y,17,13)*24
    fracture = smooth(.12,.03,abs(grain(x,y,8,8)))
    flecks = smooth(24,60,pores)*32
    base = 193+scales+pores-84*fracture
    save('veins',np.stack([base+flecks,base+flecks*.73,base+8],2))


def bake():
    rig()
    material('Rime',.84)
    material('Guard',.81)
    material('Gloss',.23)
    material('Soft',.7)
    material('Mineral',.34,.08)
    body()
    muzzle()
    hooves()
    antlers()
    textures()
    # The common exporter takes millimetres. Convert the rig and skin together.
    for _,pivot in joints.values():
        pivot *= 10
    for parts in batches.values():
        for attrs,_ in parts:
            attrs['POSITION'] *= 10
    path = HOME/'stag.glb'
    export(path)
    buf = path.read_bytes()
    size = struct.unpack_from('<I',buf,12)[0]
    gltf = json.loads(buf[20:20+size])
    gltf['asset']['generator']='Shipwreck RPG / Rime Antler'
    gltf['skins'][0]['name']='Stag'
    gltf['meshes'][0]['name']=gltf['nodes'][-1]['name']='Rime Antler'
    js = json.dumps(gltf,separators=(',',':')).encode()
    js += b' '*(-len(js)%4)
    binary = buf[20+size:]
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(js)+len(binary),len(js),b'JSON')+js+binary)


if __name__ == '__main__':
    bake()
