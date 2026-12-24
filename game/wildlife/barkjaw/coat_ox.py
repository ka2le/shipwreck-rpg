"""A short nap over the hide, shaped locks over the neck, and a long,
parted forelock. Narrow tufts inherit the hide's deformations at their roots."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from sculpt_ox import X,Y,Z,eye,sides,legs
from mesh import (curve,dot,col,norm,unit,smooth,mix,maps,rng,material,mesh,
                  patch,grid,joints,tau,ball,tube)


def image(a):
    return Image.fromarray(np.uint8(np.clip(a,0,255)))


def noise(scale,size=256):
    v = gaussian_filter(rng.normal(size=(size,size)),scale,mode='wrap')
    return v/v.std()


def textured(name,rough,pigment,height,relief):
    dy,dx = np.gradient(height)
    n = unit(np.stack([-dx,dy,np.ones_like(dx)],-1))
    maps[name] = image(col(pigment)*[1,.996,.987])
    maps[name+' relief'] = image(127.5*(1+n))
    material(name,rough,texture=name,bump=(name+' relief',relief))


def textures():
    y,x = np.mgrid[0:256,0:256]
    warp = 3*noise(13)
    hair = map_coordinates(noise((26,.76)),[y,x+warp],mode='wrap')
    nap = .53*hair+.41*noise((9,.58))+.24*noise(.57)
    textured('Winter nap',.93,203+39*nap,nap,.49)
    grain = noise(2)*.7+noise(.53)*.39
    textured('Leather',.56,219+21*grain,grain,.58)
    vein = np.sin((y+1.5*warp)*tau/13)
    shell = .54*grain+.5*noise((.47,6))+.3*vein
    textured('Scutes',.42,210+28*shell+14*noise(9),shell,.59)
    # Curly groups rather than single hairs so the silhouette survives mipmapping.
    atlas = np.zeros((512,4*256,4))
    t = np.linspace(0,1,512)[:,None]
    x = np.arange(256)[None,:]*.75
    for k in range(4):
        strip = atlas[:,k*256:(k+1)*256]
        strip[:,:,:3] = [176,157,138]
        for j in range(38):
            start = rng.uniform(5,187)
            length = rng.uniform(.72,1.04)
            a = t/length
            mid = 96+(start-96)*(1-.65*a)+rng.uniform(-14,14)*a
            mid += rng.uniform(-5,9)*np.sin(5.3*a+.3*k)+np.sin(k*2+10*a)*6
            w = rng.uniform(.86,3.22)*(1-a**2.4)*smooth(-.026,.19,a)
            alpha = np.clip(w-abs(mid-x)+.75,0,1)
            c = rng.uniform(.68,1.25)*col(.64+.46*t)*np.array([247,236,227])
            strip[:,:,:3] = mix(strip[:,:,:3],c,alpha)
            strip[:,:,3] = np.maximum(strip[:,:,3],alpha*255)
    maps['Wave'] = image(atlas)
    material('Shag',.88,texture='Wave',mask=True,both=True)
    material('Bangs',.88,texture='Wave',mask=True,both=True)
    material('Ear',.78,both=True)
    material('Whetstone',.38)
    material('Glaze',.19)
    material('Reflections',.2,emission=[.59,.66,.72])


def pigment(p,ao):
    x,y,z = p.T
    nose = norm((p-[0,129,160])/[17,10,9])
    lip = norm((p-[0,100,152])/[23,23,17])
    orbit = norm(np.stack([abs(x),y,z],-1)-eye)
    # The long hair parts at the spine and brushes back over the shoulders.
    roll = smooth(22,70,z)*smooth(105,60,y)
    brow = smooth(99,128,z)
    crown = smooth(137,160,y)*smooth(90,119,z)
    mask = np.maximum.reduce([smooth(1.45,.82,lip),smooth(1.47,.86,nose),smooth(13,6,orbit)])
    legs = smooth(70,23,y)
    swish = smooth(-118,-135,z)
    flow = np.stack([.23*np.sin(z*.047)+np.tanh(.17*x)*.55,
                     -.7+.125*np.sin(z*.18+x*.046),
                     -.59+.11*np.sin(.18*y)+.16*np.sin(.31*x)],-1)
    flow[:,2] += .55*roll+.43*legs+.34*swish
    flow = mix(flow,np.stack([np.tanh(x*.08),.5*np.tanh((133-y)*.12)-.33,-.72+0*y],-1),brow)
    flow = mix(flow,np.stack([np.tanh((x-2)*.12),-1+0*y,.77+0*y],-1),crown)
    tint = mix([91,52,37],[168,95,52],smooth(57,151,y))
    tint = mix(tint,[95,53,36],smooth(-16,37,z)*smooth(115,89,z)*.66)
    tint = mix(tint,[175,96,46],brow*.76)
    tint = mix(tint,[205,131,75],crown*.6)
    tint = mix(tint,[167,103,63],smooth(66,21,y)*.87)
    tint = mix(tint,[66,41,35],swish)
    tint += col(7*np.sin(.41*x+.53*z)+6*np.sin(x*.068-y*.099+z*.159)+rng.normal(0,4,len(p)))
    tint = mix(tint,[74,38,28],smooth(13,5,orbit))
    tint = mix(tint,[32,14,12],smooth(1.2,.89,lip))
    tint = mix(tint,[94,61,45],smooth(1.36,.74,nose))
    tint *= col(ao*(.7+.3*smooth(0,21,y)))
    length = 15+4*smooth(-59,36,z)+2*roll-9*legs-13*brow+7*swish
    length = length*(1-.96*mask)*(.21+.79*smooth(15,35,y))
    length *= .15+.85*smooth(9,21,orbit)
    return flow,tint,mask,length


def hide(p,f,n,ao,ji,wt):
    flow,c,mask,length = pigment(p,ao)
    x,y,z = p.T
    # Box mapping splits at changes of dominant surface normal. Run strands
    # down the sides and along the longitudinal axis of the back.
    slope = np.argmax(abs(n[f].sum(1)),axis=1)
    skin = (mask[f].mean(1)>.64)
    for k, (s,t) in enumerate([(Z,Y),(X,Z),(X,Y)]):
        for bare,mat in enumerate(['Winter nap','Leather']):
            ii,ff = np.unique(f[(slope==k)&(skin==bare)],return_inverse=True)
            if not len(ii):
                continue
            uv = np.column_stack((p[ii]@s,p[ii]@t))/(28 if not bare else 15)
            mesh(mat,(ji[ii],wt[ii]),p[ii],ff,c[ii],n[ii],uv)
    a,b,d = p[f].transpose(1,0,2)
    area = norm(np.cross(b-a,d-a))
    density = smooth(.72,.08,mask)*(.72+.28*smooth(22,75,y))*(1+.87*smooth(76,125,z)+.35*n[:,1])
    prob = area*density[f].mean(1)
    count = 3920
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
    l = col(length[src]*rng.uniform(.63,1.32,count))
    spread = col(np.minimum(l[:,0]*.32,rng.uniform(2.35,4.35,count)))
    u = rng.normal(0,.27,(count,1))
    across = unit(across+normal*u)
    lift = rng.uniform(.18,.42,(count,1))
    root = sample(p)-.52*normal
    # Four curved stations. Carry the outward normal through every tip.
    fall = col(smooth(2,18,l[:,0]))
    points = []
    bend = rng.normal(0,.17,(count,1))
    for k in [0,.38,.73,1]:
        path = root+l*(tangent*k+normal*lift*(k+.28*np.sin(k*np.pi))+across*bend*k*k-.25*k*k*Y*fall)
        radius = spread*(1-.35*k*k)
        points.extend([path-across*radius,path+across*radius])
    tufts(np.stack(points,axis=1),normal,
          sample(c)*rng.uniform(.98,1.36,(count,1)),
          (np.repeat(ji[src],8,0),np.repeat(wt[src],8,0)))


def tufts(p,n,c,skin,mat='Shag'):
    count, width = p.shape[:2]
    base = grid(width//2,2,False).ravel()
    f = col(np.arange(count)*width)+base
    uv = np.tile(np.array([[.005,.003],[.245,.003]]),(count,width//2,1))
    uv[:,:,1] = np.repeat(np.linspace(.003,.997,width//2),2)
    uv[:,:,0] += col(rng.integers(0,4,count)*.25)
    color = np.linspace(.71,1.08,width)[None,:,None]*c[:,None,:]
    qn = np.repeat(n[:,None,:],width,1)
    mesh(mat,skin,p,f,color,qn,uv,out=qn)


def lock(skin,knots,tint,normal):
    path = curve(knots)
    t = np.linspace(0,1,8)
    d = path(t)
    across = unit(np.cross(normal,path(t,1)[:,:3]))
    w = across*d[:,3:4]
    p = np.stack([d[:,:3]-w,d[:,:3]+w],1)
    tufts(p.reshape(1,-1,3),unit(np.array([normal])),np.array([tint]),skin,'Bangs')


def mane():
    # Keep a deliberate part either side of the eye socket.
    for i in range(53):
        u = rng.uniform(-1,1)
        x = 26*u
        reach = rng.uniform(143,158)+6*abs(u)
        sign = np.sign(u)
        outer = 1 if abs(x)>15 else 0
        z = 150-21*u*u
        tip = x*.53 if not outer else sign*(29+rng.uniform(2,7))
        y = reach-outer*14-4*(1-abs(u))
        tint = np.array([185,105,56])*rng.uniform(.81,1.44)
        lock('Locks',[[x*.6,165,117,6],[x,171-13*u*u,z-12,7],
                      [tip*.82+x*.21,161-9*u*u,z+2,4.2],[tip,y,z+6,3]],
             tint,[u,.31,.76])
    for s, suffix in sides:
        # Rounded ear cup with a concave coral velvet lining.
        bone = 'Ear'+suffix
        t = np.linspace(0,1,11)[:,None]
        a = np.arange(16)[None,:]*tau/16
        shape = (.02+np.sin(t*np.pi)**.72)
        p = np.stack(np.broadcast_arrays(
            s*(25+28*t)+0*a, 145-2*t-17*t*t+10*shape*np.cos(a),
            106-7*t*t+5*shape*np.sin(a)-5*shape*np.maximum(0,np.sin(a))**2),-1)
        c = mix([129,72,37],[99,48,35],np.maximum(0,np.sin(a))*shape)
        patch('Ear',bone,p,c,Z)
        for _ in range(26):
            v = rng.uniform(-1,1)
            tint = np.array([182,114,64])*rng.uniform(.75,1.47)
            lock(bone,[[s*27,144+v*6,106,4],[s*38,140+v*10,110,4.7],
                       [s*50,130+v*9,108,5],[s*rng.uniform(51,58),rng.uniform(111,124)+v*9,102,2]],tint,[s*.5,0,.8])
        for _ in range(22):
            y = rng.uniform(92,127)
            lock('Poll',[[s*27,y+11,118,5],[s*36,y+7,125,6],
                         [s*38,y-4,120,5],[s*rng.uniform(30,40),y-23,109,3]],
                 np.array([169,94,52])*rng.uniform(.81,1.51),[s*.7,.1,.7])


def hooves():
    for s,side in sides:
        for leg,path in legs.items():
            x,_,z = path[-1]
            for half in [-1,1]:
                a = np.arange(16)[None,:]*tau/16
                # Horn curls under a bevelled, flat sole. Broad on the outside
                # and nearly vertical where the two toes meet.
                h,r = np.array([[0,.05],[0,.91],[1.3,1],[4.4,.986],[9,.91],
                                [12,.76],[15,.69],[16,.58]]).T[:,:,None]
                along = r*np.sin(a)
                across = r*np.cos(a)
                p = np.stack(np.broadcast_arrays(
                    s*x+half*(5.72+across*5.45+along*.92),
                    h*(1-.18*along),z+8-.41*h+along*14),-1)
                n = np.stack(np.broadcast_arrays(half*np.cos(a),.25+0*h,np.sin(a)),-1)
                c = mix([43,32,28],[97,73,55],.45+.35*along+.2*np.sin(h))
                uv = np.stack(np.broadcast_arrays(a/tau,h/19),-1)
                patch('Scutes',leg+'Heel'+side,p,c,n,uv=uv)
                ball('Whetstone',leg+'Heel'+side,[s*x+half*4.8,12,z-7.5],
                     [2.4,4.1,3.2],[78,57,46],rows=5,sides=7)
