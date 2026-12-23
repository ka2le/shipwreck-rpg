"""Sculpt the cranium, muzzle, jaw and back as fields. Comb the resulting pelt."""
import numpy as np
from skimage.measure import marching_cubes
from sculpt import (V,X,Y,Z,rng,unit,dot,sat,smooth,mix,mat,joints,weights,mesh)

velvet = mat('Undercoat',.77,'Velvet','Fibres',.24)
tufts = mat('Layered wet fur',.58,'Guard hair',cut=True)
hairs = mat('Fine guard hairs',.46,both=True)


def union(a,b,k):
    return np.minimum(a,b)-.25*k*sat(1-abs(a-b)/k)**2


def ellipsoid(x,y,z,c,r,pitch=0):
    x,y,z = x-c[0],y-c[1],z-c[2]
    if pitch:
        y,z = (y-z*pitch)/np.hypot(1,pitch),(z+y*pitch)/np.hypot(1,pitch)
    return (np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2)-1)*min(r)


def body_field(x,y,z):
    a = abs(x)
    # Back, massive haunch, heavy mantle and a narrow bony ridge.
    p = ellipsoid(x,y,z,(0,331,-160),(174,184,313),-.095)
    for c,r,k,pitch in [
        ((75,321,-288),(118,150,151),48,-.17),
        ((0,399,-165),(80,127,245),38,-.1),
        ((83,323,41),(94,127,142),45,-.09),
        ((0,337,158),(135,133,173),41,.03),
        ((0,354,251),(141,127,141),35,-.18),
        ((83,301,292),(69,82,80),26,-.32),
        ((0,326,370),(98,78,130),38,-.32),
        ((0,292,455),(63,53,79),21,-.26),
        ((38,269,471),(47,50,61),17,-.11),
        ((92,404,336),(39,29,60),20,-.41),
        ((96,262,361),(32,30,61),14,.16),
    ]:
        p = union(p,ellipsoid(a,y,z,c,r,pitch),k)
    # Incised sockets below the tilted supraorbital ridges.
    p = -union(-p,ellipsoid(a,y,z,(105,366,363),(42,45,43),-.22),12)
    return p


def chin_field(x,y,z):
    p = ellipsoid(x,y,z,(0,210,382),(67,32,104),-.28)
    p = union(p,ellipsoid(x,y,z,(0,184,448),(47,23,48),-.2),15)
    return p


def field(fn,start,end,h):
    axes = [np.arange(a,b+h,h,dtype=np.float32) for a,b in zip(start,end)]
    vol = fn(*np.ix_(*axes))
    p,f,n,_ = marching_cubes(vol,0,spacing=(h,)*3,allow_degenerate=False)
    return p.astype(float)+start,f,-n.astype(float)


def fur_color(p,chin):
    x,y,z = p.T
    a = abs(x)
    # Soot and rust guard hairs grade into a pale bib under the jaw.
    stripe = np.sin(z/22+x/27)+np.sin(y/17-z/40)+np.sin(a/14+y/23)
    base = mix([72,60,55],[151,111,75],.32+.34*smooth(50,150,a)+.07*stripe)
    back = smooth(362,510,y)*smooth(256,65,z)
    base = mix(base,[47,48,53],back*(.4+.6*smooth(150,0,a)))
    ruff = smooth(180,281,z)*smooth(420,340,z)
    base = mix(base,[187,136,82],ruff*smooth(51,163,a)*.88)
    bib = smooth(248,156,y)*smooth(-350,260,z)
    muzzle = smooth(374,474,z)*smooth(350,261,y)
    base = mix(base,[221,193,148],np.maximum(bib,muzzle))
    if chin:
        base = mix(base,[219,196,161],smooth(284,442,z))
    orbital = np.sqrt(((a-108)/65)**2+((y-364)/64)**2+((z-360)/69)**2)
    base = mix(base,[43,31,28],smooth(1.38,.56,orbital))
    # Narrow ragged streak from the orbit to the cheek.
    eye_line = smooth(27,5,abs(y-352-(z-346)*.38))*smooth(226,315,z)*smooth(408,357,z)
    base = mix(base,[54,38,33],eye_line*smooth(49,120,a)*.88)
    brow = smooth(51,6,abs(y-417+(z-339)*.36))*ruff*smooth(43,102,a)
    base = mix(base,[214,173,111],brow*.76)
    bridge = smooth(24,7,a+stripe*2)*smooth(213,367,z)*smooth(536,467,z)*smooth(317,375,y)
    base = mix(base,[184,158,121],bridge*.8)
    return base*(1+.042*stripe[:,None])


def comb(p,n,chin):
    x,y,z = p.T
    ax = abs(x)
    length = 54-22*smooth(-139,365,z)+19*smooth(380,490,y)
    length *= 1-.64*smooth(320,480,z)
    orbital = np.sqrt((ax-105)**2+(y-366)**2+(z-363)**2)
    length *= .21+.79*smooth(34,71,orbital)
    length *= .48+.52*smooth(530,465,z)
    # Short, dense stubble near the incisors.
    length *= 1-.76*smooth(264,207,y)*smooth(315,443,z)
    sgn = np.tanh(x/23)
    flow = -Z + (-.5+.72*smooth(327,463,y))[:,None]*Y
    flow += (.37*sgn*smooth(-380,310,z))[:,None]*X
    flow += .14*np.sin(z/29+x/47)[:,None]*Y
    # Short hair radiates back from the split of the muzzle.
    flow += (.78*sgn*smooth(365,496,z))[:,None]*X
    if chin:
        length = 22-10*smooth(352,471,z)
        flow = np.broadcast_to(-Z-.48*Y,(len(x),3))
    tang = unit(flow-n*dot(flow,n)[:,None])
    return length,tang


def rig(p,chin):
    if chin:
        return joints['Jaw'][0]
    z = p[:,2]
    a = np.where(z<0,joints['Hips'][0],joints['Mantle'][0])
    b = np.where(z<0,joints['Mantle'][0],joints['Skull'][0])
    t = np.where(z<0,smooth(-242,0,z),smooth(0,230,z))
    return weights(a,b,t)


def pelt(chin=False):
    if chin:
        p,f,n = field(chin_field,[-88,140,263],[88,291,519],4.6)
    else:
        p,f,n = field(body_field,[-217,114,-500],[217,558,557],8.3)
    color = fur_color(p,chin)
    # The long axis of the pile runs along texture V.
    uv = np.stack((p[:,0]+.73*p[:,1],p[:,2]-.32*p[:,1]),-1)/275
    if chin:
        inside = (smooth(.12,.43,n[:,1])*smooth(65,40,abs(p[:,0]))*
                  smooth(482,460,p[:,2]))
    else:
        inside = smooth(-.34,-.6,n[:,1])*smooth(76,51,abs(p[:,0]))*smooth(311,388,p[:,2])*smooth(500,459,p[:,2])
    color = mix(color,[67,26,24],inside)
    mesh(velvet,p,f,color*.91,rig(p,chin),normals=n,uv=uv,outward=n)

    # Area-weighted barycentric scatter. Pack short fibres more densely
    # around the muzzle so card outlines never define the profile.
    count = 1030 if chin else 14100
    tri = p[f]
    area = np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=-1)
    sizes,_ = comb(tri.mean(1),unit(n[f].sum(1)),chin)
    area /= np.maximum(14,sizes)**1.11
    area *= 1-smooth(.007,.16,inside[f].mean(1))
    samples = f[rng.choice(len(f),count*2,p=area/area.sum())]
    bc = rng.exponential(size=(len(samples),3,1))
    bc /= bc.sum(1,keepdims=True)
    root = (p[samples]*bc).sum(1)
    norm = unit((n[samples]*bc).sum(1))
    lengths,dirs = comb(root,norm,chin)
    colors = fur_color(root,chin)
    place_hair(root,norm,lengths,dirs,colors,rig(root,chin))


def place_hair(root,norm,lengths,dirs,colors,bind):
    count = len(root)//2
    for fine,material in enumerate([tufts,hairs]):
        group = slice(fine*count,(1+fine)*count)
        pos,nrm,lon,d,c = [a[group] for a in (root,norm,lengths,dirs,colors)]
        lon = lon*rng.uniform(.72,1.27,count)
        flare = rng.uniform(.14,.46,count)
        if fine:
            lon *= rng.uniform(.87,1.59,count)
            flare += .09
        bias = rng.normal(0,.15 if fine else .1,(count,1))
        side = unit(np.cross(nrm,d))
        d = unit(d+side*bias)
        span = unit(np.cross(nrm,d))
        roll = rng.normal(0,.32 if fine else .18,(count,1))
        span = unit(span+nrm*roll)
        width = np.clip(lon*(.021 if fine else .38), .22 if fine else 4,1.04 if fine else 26)
        offset = (lon[:,None]*nrm)
        base = pos-offset*.067
        mid = pos+offset*(.094+flare[:,None]*.44)+d*lon[:,None]*.43
        tip = pos+offset*(.01+flare[:,None])+d*lon[:,None]
        half = span*width[:,None]*.5
        points = [base-half,base+half,mid-half,mid+half]
        levels = [.44,.44,1,1]
        faces = [[0,2,1],[1,2,3]]
        if fine:
            points += [tip]
            levels += [1.32]
            faces += [[2,4,3]]
            uv = None
        else:
            points += [tip-half,tip+half]
            levels += [1.19,1.19]
            faces += [[2,4,3],[3,4,5]]
            tile = rng.integers(0,4,(count,1,2))
            uv = (tile+np.array([[.005,.005],[.995,.005],[.005,.45],[.995,.45],[.005,.995],[.995,.995]]))*.25
        extent = len(points)
        v = np.stack(points,axis=1)
        idx = np.array(faces)[None,...]+np.arange(count)[:,None,None]*extent
        c = c*mix([.66,.62,.56],[1.41,1.38,1.35],rng.uniform(0,1,count))*(1.12 if not fine else 1)
        c = c[:,None]*V(levels)[None,:,None]
        normals = np.broadcast_to(unit(nrm-.5*d*flare[:,None]-span*roll)[:,None],v.shape)
        weight = bind if np.ndim(bind)==0 else np.repeat(bind[group],extent,axis=0)
        mesh(material,v,idx,c,weight,normals,uv)
