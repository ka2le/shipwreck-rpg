"""Directional velvet nap, bronze guard hairs, bare finger creases and tactile pads."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from mesh import (X,Y,Z,tau,unit,dot,col,norm,curve,smooth,mix,rng,maps,
                  frames,mesh,tube,material)
from sculpt import B, skull, eyes, digits, arms, hooks, name, toes


def pigment(a):
    return Image.fromarray(np.uint8(np.clip(a,0,255)))


def texture(name, values, height, strength=1):
    dy,dx = np.gradient(height)
    n = unit(np.stack([-dx*strength,dy*strength,np.ones_like(dx)],-1))
    maps[name] = pigment(values)
    maps[name+' relief'] = pigment(127.5*(1+n))


def noise(scale):
    v = gaussian_filter(rng.normal(size=(512,512)),scale,mode='wrap')
    return v/v.std()


def textures():
    y,x = np.mgrid[0:512,0:512]/512
    # Short velvet undercoat, eroded by a little grit.
    nap = .52*noise((21,1.3))+.31*noise((7,.65))+.18*noise(.56)
    c = col(185+35*nap)*np.array([1.,.992,.98])
    texture('Nap',c,nap,.93)
    # Ridged pads wrap around each digit in its own transported frame.
    angle = x*tau
    wave = 3.1*np.sin(3*angle)-1.2*np.sin(angle*5+tau*y)+.36*noise(4)
    ripple = np.sin(tau*16*y+wave)
    crease = (.5+.5*ripple)**3.6
    pebble = noise(2)*.58+noise(.91)*.32
    c = col(214+16*pebble-50*crease+9*noise(8))*np.array([1.,.98,.96])
    texture('Ridges',c,.83*pebble-1.6*crease+.2*noise(.65),.9)
    material('Velvet',.82,texture='Nap',bump=('Nap relief',.54))
    material('Touch',.51,texture='Ridges',bump=('Ridges relief',.71))
    # Each strip carries a different group of curled hair shafts.
    atlas = np.zeros((512,1024,4))
    t = np.linspace(0,1,512)[:,None]
    x = np.arange(256)[None,:]
    for k in range(4):
        strip = atlas[:,k*256:(k+1)*256]
        for j in range(24):
            start = rng.uniform(5,251)
            length = rng.uniform(.69,1.02)
            s = t/length
            mid = start*(1-.29*s)+128*.29*s+rng.uniform(-18,18)*s
            mid += rng.uniform(-12,11)*np.sin(5*s)+np.sin(k*2+9*s)*4
            w = rng.uniform(1.65,3.8)*(1-s**1.5)*smooth(-.02,.16,s)
            alpha = np.clip(w-abs(mid-x)+1,0,1)
            c = rng.uniform(.68,1.15)*col(.53+.63*t)*np.array([240,220,210])
            strip[:,:,:3] = mix(strip[:,:,:3],c,alpha)
            strip[:,:,3] = np.maximum(strip[:,:,3],alpha*255)
        # Pad the unlit gaps before mipmapping.
        mask = strip[:,:,3]==0
        strip[:,:,:3][mask] = [159,146,142]
    maps['Wisps'] = pigment(atlas)
    material('Pelage',.73,texture='Wisps',mask=True,both=True)
    material('Guard hairs',.58,both=True)
    material('Keratin',.385)


def grooming(p,n):
    x,y,z = p.T
    h = (p-skull)@B.T
    a,b,d = h.T
    shoulder = smooth(55,83,abs(x+9))*smooth(-89,-33,z)
    crown = smooth(-11,34,d)*(1-shoulder)
    flow = np.stack([-.17*np.sin(z*.03),-.36*np.ones(len(x)), -np.ones(len(x))],-1)
    hed = np.stack([1.01*np.tanh(a*.077),.85*np.tanh((b+2)*.14),-.35-d*.003],-1)@B
    flow = mix(flow,hed,crown)
    for sign,hand in [(-1,'Brace'),(1,'Reach')]:
        path = curve(arms[hand])
        t = np.linspace(0,1,135)
        _,ix = cKDTree(path(t)[:,:3]).query(p)
        direction = unit(path(t[ix],1)[:,:3])
        flow = mix(flow,direction,shoulder*(x*sign>0))
    flow += np.stack([.12*np.sin(.18*y),.1*np.cos(.13*z),.14*np.sin(.16*x)],-1)
    flow = unit(flow-col(dot(flow,n))*n)
    muzzle = smooth(66,86,d)*(1-smooth(11,25,abs(a)))*smooth(22,9,abs(b+9))
    hand = smooth(81,123,z)*smooth(27,36,abs(x))
    hand = np.maximum(hand,smooth(165,206,x)*smooth(65,96,z))
    hand = np.maximum(hand,smooth(48,26,y)*smooth(113,131,z)*smooth(16,32,abs(x)))
    rear = smooth(-144,-91,z)*smooth(-58,-86,z)*smooth(27,10,y)
    bare = np.maximum.reduce([hand,muzzle,rear])
    for c,r,_ in eyes:
        dist = norm(np.stack([abs(a)-c[0],b-c[1],d-c[2]],-1))
        bare = np.maximum(bare,smooth(r+7,r+1.85,dist))
    return flow,bare,crown,shoulder,hand,muzzle,rear


def hide(p,f,n,ao,ji,wt):
    flow,bare,crown,shoulder,hand,muzzle,rear = grooming(p,n)
    x,y,z = p.T
    h = (p-skull)@B.T
    a,b,d = h.T
    # Dorsal pigment is slightly cooler. A ring of muted copper rims each brow.
    c = mix([57,43,33],[43,40,44],smooth(40,130,y))
    c += col(4*np.sin(.15*x+.12*z)+2*np.sin(.35*y-.14*x)+rng.normal(0,3,len(x)))
    for eye,r,_ in eyes:
        dist = norm(np.stack([abs(a)-eye[0],b-eye[1],d-eye[2]],-1))
        c += col(smooth(r+13,r+1,dist))*[27,16,7]
    c = mix(c,[121,70,61],muzzle**1.9)
    c = mix(c,[132,79,67],np.maximum(hand,rear))
    c *= col(ao*(.69+.31*smooth(0,20,y)))
    cards(p,f,n,ji,wt,flow,bare,ao,crown,shoulder)
    # Split the fur by dominant normal so the undercoat has no stretched poles.
    fingers = np.maximum(hand,rear)[f].mean(1)>.55
    group = np.argmax(abs(n[f].sum(1)),axis=1)
    for i in range(3):
        ii,ff = np.unique(f[~fingers & (group==i)],return_inverse=True)
        s,t = [(Y,Z),(X,Z),(X,Y)][i]
        u,v = p[ii]@s,p[ii]@t
        uv = np.column_stack((u/39,v/45))
        tangent = unit(s-col(n[ii]@s)*n[ii])
        handiness = np.where(np.cross(n[ii],tangent)@t>0,1,-1)
        mesh('Velvet',(ji[ii],wt[ii]),p[ii],ff,c[ii],n[ii],uv,tangent=np.column_stack((tangent,handiness)))
    fingertips(p,n,f[fingers],c,ji,wt,ao)


def fingertips(p,n,f,c,ji,wt,ao):
    # Project each finger along its curled centreline. The plane transported
    # along the curve keeps the pad ridges transverse through a bent knuckle.
    paths = digits['Reach'] + digits['Brace'] + toes
    samples = [curve(k)(np.linspace(0,1,140)) for k in paths]
    tree = cKDTree(np.concatenate(samples)[:,:3])
    owners = tree.query(p[f].mean(1))[1]//140
    for j,path in enumerate(samples):
        ii,ff = np.unique(f[owners==j],return_inverse=True)
        if not len(ii):
            continue
        centers = path[:,:3]
        arc = np.r_[0,np.cumsum(norm(np.diff(centers,axis=0)))]
        _,k = cKDTree(centers).query(p[ii])
        along = unit(np.gradient(centers,axis=0))
        u,v = frames(along)
        delta = p[ii]-centers[k]
        phase = np.arctan2(dot(delta,v[k]),dot(delta,u[k]))/tau
        length = arc[k]+dot(delta,along[k])
        tex = np.column_stack([phase,length/28])
        tangent = unit(np.cross(along[k],n[ii]))
        tangent = np.column_stack((tangent,np.ones(len(ii))))
        ff = ff.reshape(-1,3)
        seam = np.ptp(phase[ff],axis=1)>.5
        bridge = np.where(phase[ff]<0,ff+len(ii),ff)
        ff[seam] = bridge[seam]
        gold = smooth(.67,.89,length/arc[-1]) if j<8 else np.zeros(len(ii))
        if j in [0,4]:
            gold = smooth(.46,.79,length/arc[-1])
        pigment = mix(c[ii],col(ao[ii])*[188,134,61],gold)
        duplicate = np.unique(ff[ff>=len(ii)])-len(ii)
        remap = np.r_[np.arange(len(ii)),np.full(len(ii),-1)]
        remap[duplicate+len(ii)] = len(ii)+np.arange(len(duplicate))
        q = np.r_[np.arange(len(ii)),duplicate]
        uv = tex[q]
        uv[len(ii):,0] += 1
        idx = ii[q]
        mesh('Touch',(ji[idx],wt[idx]),p[idx],remap[ff],pigment[q],n[idx],uv,tangent=tangent[q])


def cards(p,f,n,ji,wt,flow,bare,ao,crown,shoulder):
    a,b,c = p[f].transpose(1,0,2)
    area = norm(np.cross(b-a,c-a))
    density = (1-smooth(.05,.81,bare))*(1+crown*2+shoulder*.65)*smooth(1,18,p[:,1])*(1+.44*n[:,1])
    prob = area*density[f].mean(1)
    count = 11600
    tri = f[rng.choice(len(f),count,p=prob/prob.sum())]
    bc = rng.exponential(size=tri.shape)
    bc /= bc.sum(1,keepdims=True)
    w = col(bc)
    root = (w*p[tri]).sum(1)
    normal = unit((w*n[tri]).sum(1))
    tangent = unit((w*flow[tri]).sum(1))
    across = unit(np.cross(normal,tangent))
    tangent = unit(np.cross(across,normal))
    src = tri[np.arange(count),np.argmax(bc,axis=1)]
    thickness = (1-.6*bare[src])*(.72+.26*rng.random(count))
    length = rng.uniform(6,11.8,count)*thickness
    h = (root-skull)@B.T
    h[:,0] = abs(h[:,0])
    for c,r,_ in eyes:
        distance = norm(h-c)
        length *= .3+.7*smooth(r+2,r+12,distance)
    width_scale = np.clip(length/6,.39,1.)
    width = rng.uniform(2.1,4.7,count)*thickness*width_scale
    bend = rng.normal(0,.15,count)
    lift = rng.uniform(.12,.4,count)
    root -= col(.31*thickness)*normal
    tip = root + col(length)*(tangent+col(bend)*across+col(lift)*normal)
    spread = col(width*.5)*across
    quads = np.stack([root-spread,root+spread,tip-spread,tip+spread],1)
    qn = np.repeat(normal[:,None,:],4,axis=1)
    ids = np.arange(count)*4
    ff = ids[:,None]+np.array([0,2,1,1,2,3])
    uv = np.repeat(np.array([[[.003,.002],[.247,.002],[.003,.998],[.247,.998]]]),count,0)
    uv[:,:,0] += col(rng.integers(0,4,count)*.25)
    tint = mix([57,51,48],[96,74,60],rng.random(count)**3)
    tint *= col(ao[src])
    colors = col(np.array([.59,.59,1.08,1.08]))*tint[:,None,:]
    def skin(ids, reps):
        return np.repeat(ji[ids],reps,0),np.repeat(wt[ids],reps,0)
    mesh('Pelage',skin(src,4),quads,ff,colors,qn,uv)
    # A few individual guard hairs taper out past the dense nap.
    m = 7400
    base = root[:m]
    end = base+1.26*(tip[:m]-base)
    end -= col(.07*length[:m])*normal[:m]
    mid = base*.56+end*.44+col(.115*length[:m])*normal[:m]
    r = col(rng.uniform(.067,.195,m))*across[:m]
    p = np.stack([base-r,base+r,mid-r*.68,mid+r*.68,end],1)
    c = mix([66,56,48],[223,171,103],rng.random(m)**3)*col(ao[src[:m]])
    color = col([.52,.52,.9,.9,1.16])*c[:,None,:]
    f = col(np.arange(m)*5)+[0,2,1,1,2,3,2,4,3]
    mesh('Guard hairs',skin(src[:m],5),p,f,color,np.repeat(normal[:m,None,:],5,axis=1))


def nails():
    for hand, paths in hooks.items():
        for i,k in enumerate(paths):
            tube('Keratin',name(hand,i+1),k,lambda t:mix([88,49,26],[199,145,73],t**.84),sides=10,rows=12)
    for k in toes:
        x,y,z,r = k[-1]
        tube('Keratin','Burrow',[[x,y,z,r*.84],[x,4,z+5,2.4],[x,1.2,z+9,.23]],
             lambda t:mix([83,53,35],[201,158,105],t),sides=7,rows=6)
