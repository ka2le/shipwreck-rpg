"""Cuphorn. Carve a single weighted hide, then comb hair out of the surface.
All coordinates here are cm, +Z forward. Runtime asset is in metres.
"""
from pathlib import Path
import struct
import json
import sys
import numpy as np
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).resolve().parent
TEMP = HERE.parents[2] / 'artifacts/cuphorn-artist'
TEMP.mkdir(parents=True, exist_ok=True)
# Share the field sampler, fur atlas, curve strips and GLB writer with Barkjaw.
# This entry point's name must not hide the mole's sculpt.py module.
sys.path.insert(0, str(HERE.parent/'barkjaw'))
from build import tangents
import sculpt_ox
sculpt_ox.TEMP = TEMP
from sculpt_ox import sides, sculpt
from coat_ox import textures, tufts, lock, image
from mesh import (X,Y,Z,tau,mesh,unit,col,norm,dot,smooth,mix,grid,
                  joint,joints,batches,mats,maps,rng,export)
from detail import anatomy, horn, eye

legs = {
    # Hip joint, carpal joint or hock, fetlock
    'Fore': [[34,104,50],[39,52,79],[41,14,81]],
    'Hind': [[32,99,-64],[35,52,-96],[37,14,-81]]
}


def rig():
    joint('Origin',None,[0,0,0])
    joint('Loins','Origin',[0,98,-61])
    joint('Withers','Origin',[0,103,49])
    joint('Skull','Origin',[0,119,99])
    joint('Forelock','Skull',[0,151,117])
    joint('Brush','Loins',[0,119,-105])
    joint('Tip','Brush',[0,81,-128])
    for s,k in sides:
        for leg, path in legs.items():
            parent = 'Withers' if leg=='Fore' else 'Loins'
            for suffix,xyz in zip(['','Knee','Hoof'],path):
                bone = leg+suffix+k
                joint(bone,parent,np.array(xyz)*[s,1,1])
                parent = bone
        joint('Ear'+k,'Skull',[s*25,119,106])
        joint('Lid'+k,'Skull',eye*[s,1,1])
        joint('Nose'+k,'Skull',[s*10,84,157])


class Cuphorn(sculpt_ox.Ox):
    def __init__(self):
        # Higher sampling density on the nose and around the eyelids.
        self.axes = [sculpt.axis((-84,1.58),(-32,.92),(32,1.58),(84,0)),
                     sculpt.axis((-5,1.52),(59,.99),(154,1.42),(194,0)),
                     sculpt.axis((-154,1.57),(100,.83),(184,0))]
        self.d = np.full([len(a) for a in self.axes],60.,dtype='f')
        self.bone = np.zeros_like(self.d,dtype='B')

    def carve(self):
        stamp = self.oval
        for c,r,k in [
            ([0,95,-69],[45,45,46],19),([0,91,-31],[46,44,58],23),
            ([0,95,13],[50,52,64],20),([0,111,43],[46,49,44],19),
            ([0,134,58],[38,31,34],17),([0,115,78],[39,43,35],16),
            ([0,89,71],[36,36,39],18),([0,75,64],[19,31,33],14)
        ]:
            stamp('Loins' if c[2]<0 else 'Withers',c,r,k)
        self.sweep('Brush',[[0,120,-100,7],[0,113,-122,5],[0,81,-128,3.8]],6)
        self.sweep('Tip',[[0,81,-128,4],[1,62,-127,7],[-2,48,-125,2.4]],3)
        for s,k in sides:
            # Hump and paired blades over the rib cage.
            stamp('Withers',[s*32,115,51],[23,38,35],16)
            stamp('Withers',[s*32,105,79],[12,26,22],14)
            for leg,path in legs.items():
                front = leg=='Fore'
                a,b,c = np.asarray(path)*[s,1,1]
                stamp(leg+k,a,[21,37,29] if front else [20,39,35],15)
                elbow = [s*35,78,49 if front else -58,17 if front else 19]
                self.sweep(leg+k,[[*a,19],elbow,[*b,12 if front else 10]],10)
                self.sweep(leg+'Knee'+k,[[*b,12 if front else 10],
                           [c[0],32,c[2]-5,8.7],[*c,10.8]],5)
                stamp(leg+'Hoof'+k,c+[0,2,2],[13.2,9,13.2],5)
        for c,r,k in [
            ([0,120,110],[32,36,32],15),([0,128,124],[27,29,25],9),
            ([0,104,120],[27,30,27],9),([0,92,134],[22,23,21],9),
            ([0,105,144],[17,25,11],6),([0,84,145],[19,16,19],7),
            ([0,76,144],[16,12,16],3.2)
        ]:
            stamp('Skull',c,r,k)
        for s,k in sides:
            for c,r,f in [
                ([s*26,131,117],[11,16,17],10),
                ([s*18,123,136],[9,9,11],7),
                ([s*20,105,125],[10,18,14],8),
                ([s*14,94,137],[7,15,12],5),
                ([s*9,85,151],[9,11,11],5)
            ]:
                stamp('Skull',c,r,f)
            stamp(None,eye*[s,1,1],[5.6,5.1,5.7],2.65)
            stamp(None,[s*10,84,159],[4.4,5.3,5],1.7)
        # Interlabial groove and the little dimple under the nose.
        stamp(None,[0,73.4,156],[15,1.1,7],1.2)
        stamp(None,[0,78,164],[1.3,6,2.4],1.2)
        self.d = gaussian_filter(self.d,.53)


def nap():
    # Fine, sparse wavy tufts. Give both faces the same outward normals
    # by ordering each patch individually and drawing only the front.
    atlas = np.zeros((384,4*192,4))
    t = np.linspace(0,1,384)[:,None]
    x = np.arange(192)[None,:]
    for k in range(4):
        tile = atlas[:,k*192:(k+1)*192]
        tile[:,:,:3] = [182,169,150]
        for _ in range(28):
            u = rng.uniform(-85,85)
            a = t/rng.uniform(.65,1.04)
            arc = 96+u*(1-.38*a)+rng.uniform(-20,20)*a
            arc += rng.uniform(2,7)*np.sin(5.1*a+.84*k)+np.sin(k*2+10*a)*4
            w = rng.uniform(1,2.77)*(1-a**2.5)*smooth(-.026,.19,a)
            alpha = np.clip(w-abs(arc-x)+.75,0,1)
            c = rng.uniform(.72,1.21)*col(.62+.52*t)*np.array([247,236,227])
            tile[:,:,:3] = mix(tile[:,:,:3],c,alpha)
            tile[:,:,3] = np.maximum(tile[:,:,3],alpha*255)
    maps['Wave'] = image(atlas)
    for name in ['Shag','Bangs']:
        mats[name]['alphaCutoff'] = .28
        mats[name]['doubleSided'] = False


def coat(p,f,n,ao,ji,wt):
    x,y,z = p.T
    brow = smooth(100,134,z)
    crown = smooth(130,152,y)*smooth(78,116,z)
    orbit = norm(np.stack([abs(x),y,z],-1)-eye)
    nose = norm((p-[0,82,157])/[19,15,13])
    blanket = smooth(55,151,y)
    bare = np.maximum(smooth(1.32,.89,nose),smooth(10,6,orbit))
    tail = smooth(-115,-126,z)
    legs_low = smooth(77,28,y)*(1-tail)
    # Nap changes direction below the hump. A darker forelock and tear lines
    # frame a scalloped ivory mask on either side of the nasal bridge.
    curl = np.sin(.34*x-.16*y+.27*z)+.64*np.sin(.18*x+.25*y+.05*z)
    stains = smooth(-.09,1.13,curl+.66*np.sin(.43*z)+rng.normal(0,.27,len(p)))
    moss = smooth(92,142,y)*smooth(129,89,z)+smooth(57,46,y)*smooth(28,59,y)
    tint = mix([89,65,41],[144,122,75],blanket)
    tint = mix(tint,[112,117,43],moss*(.45+.53*stains))
    tint = mix(tint,[147,129,82],legs_low*.72)
    tint = mix(tint,[53,40,28],tail)
    mask = smooth(9,24,abs(x)+smooth(124,92,y)*23)
    tint = mix(tint,[222,194,151],brow*(.12+.85*mask))
    tint = mix(tint,[242,221,184],smooth(117,86,y)*brow)
    tint = mix(tint,[112,86,47],crown)
    tint += col(7*curl+9*stains+rng.normal(0,4,len(p)))
    tint = mix(tint,[61,38,27],smooth(14,5,orbit))
    tint = mix(tint,[217,181,137],smooth(1.27,.85,nose))
    tint = mix(tint,[64,37,25],smooth(2.4,.51,abs(y-73.4))*smooth(149,155,z))
    tint *= col(ao*(.63+.37*smooth(0,24,y)))
    slope = np.argmax(abs(n[f].sum(1)),axis=1)
    for k,(u,v) in enumerate([(Z,Y),(X,Z),(X,Y)]):
        for hide,mat in enumerate(['Winter nap','Leather']):
            i,ff = np.unique(f[(slope==k)&((bare[f].mean(1)>.65)==hide)],return_inverse=True)
            if i.size:
                uv = np.column_stack((p[i]@u,p[i]@v))/(17 if hide else 34)
                mesh(mat,(ji[i],wt[i]),p[i],ff,tint[i],n[i],uv)
    flow = np.stack([.71*np.tanh(x*.14)+.13*curl,-.84+.13*curl,-.61+.28*legs_low+.29*tail+.11*curl],-1)
    flow = mix(flow,np.stack([np.tanh(.08*x),-.92+0*y,.35+0*y],-1),brow)
    flow = mix(flow,np.stack([.12*curl,-1+0*y,1+0*y],-1),crown)
    length = (10+5*blanket+3*smooth(17,70,z)-12*brow-6*legs_low+9*tail)*(1-.99*bare)
    length *= .17+.83*smooth(11,24,orbit)
    length *= .33+.67*smooth(12,31,y)
    a,b,d = p[f].transpose(1,0,2)
    density = smooth(.85,.12,bare)*(.57+.36*blanket+.36*brow+.25*stains)
    prob = norm(np.cross(b-a,d-a))*density[f].mean(1)
    count = 3170
    tri = f[rng.choice(len(f),count,p=prob/prob.sum())]
    bc = rng.exponential(size=tri.shape)
    bc /= bc.sum(1,keepdims=True)
    def sample(data):
        return (col(bc)*data[tri]).sum(1)
    normal = unit(sample(n))
    direction = sample(flow)
    across = unit(np.cross(normal,direction))
    tangent = unit(np.cross(across,normal))
    src = tri[np.arange(count),np.argmax(bc,axis=1)]
    l = col(length[src]*rng.uniform(.71,1.27,count))
    spread = col(np.minimum(l[:,0]*.37,rng.uniform(2.67,4.52,count)))
    across = unit(across+normal*rng.normal(0,.37,(count,1)))
    lift = rng.uniform(.19,.46,(count,1))
    root = sample(p)-.42*normal
    points = []
    bend = rng.normal(0,.24,(count,1))
    for k in [0,.38,.73,1]:
        path = root+l*(tangent*k+normal*lift*(k+.28*np.sin(k*np.pi))+across*bend*k*k-.23*k*k*Y)
        radius = spread*(1-.35*k*k)
        points.extend([path-across*radius,path+across*radius])
    tufts(np.stack(points,axis=1),normal,sample(tint)*rng.uniform(.97,1.43,(count,1)),
          (np.repeat(ji[src],8,0),np.repeat(wt[src],8,0)))
    # Forehead swirl, beard and shaggy dewlap.
    for _ in range(52):
        x = rng.uniform(-17,17)
        u = x/17
        reach = rng.uniform(116,134)+11*abs(u)
        lock('Forelock',[[.73*x,148,128,4],[x,154-9*u*u,141-8*u*u,6.6],
                         [x*.88+2,143,150-6*u*u,4.7],[x*.53,reach,156-8*u*u,2.4]],
             np.array([146,116,69])*rng.uniform(.81,1.43),[u,.3,.85])
    for _ in range(43):
        x = rng.uniform(-13,13)
        u = abs(x)/13
        lock('Skull',[[x,74,144,2.3],[x,67+4*u,149,2.2],
                      [x*1.14,rng.uniform(57,64)+4*u,146,1.7]],
             np.array([196,166,124])*rng.uniform(.81,1.34),[0,-.52,.88])


def write():
    for _,pivot in joints.values():
        pivot *= 10
    for (_,name),parts in batches.items():
        for attrs,faces in parts:
            attrs['POSITION'] *= 10
            if name in ['Shag','Bangs']:
                a,b,c = attrs['POSITION'][faces].transpose(1,0,2)
                inward = dot(np.cross(b-a,c-a),attrs['NORMAL'][faces[:,0]])<0
                faces[inward] = faces[inward,::-1]
            if 'normalTexture' in mats[name]:
                attrs['TANGENT'] = tangents(attrs,faces)
    # Name the mesh and rig in the shared writer's GLB.
    path = TEMP/'bind.glb'
    export(path)
    buf = path.read_bytes()
    size = struct.unpack_from('<I',buf,12)[0]
    scene = json.loads(buf[20:20+size])
    binary = buf[20+size:]
    scene['asset']['generator'] = 'Shipwreck RPG / Cuphorn'
    scene['skins'][0]['name'] = 'Grazer'
    scene['meshes'][0]['name'] = scene['nodes'][-1]['name'] = 'Cuphorn'
    js = json.dumps(scene,separators=(',',':')).encode()
    js += b' '*(-len(js)%4)
    header = struct.pack('<4sIII4s',b'glTF',2,20+len(js)+len(binary),len(js),b'JSON')
    (HERE/'cuphorn.glb').write_bytes(header+js+binary)


if __name__ == '__main__':
    rig()
    cache = TEMP/'hide.npz'
    if '--reuse' not in sys.argv or not cache.exists():
        field = Cuphorn()
        field.carve()
        np.savez(cache,*field.decimate())
    textures()
    nap()
    coat(*np.load(cache).values())
    anatomy(legs)
    horn()
    write()
