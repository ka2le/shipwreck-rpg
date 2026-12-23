"""Facial anatomy, sensory whiskers and irregular shell-shaped pinnae."""
import numpy as np
from sculpt import (X,Y,Z,V,rng,unit,smooth,mix,mat,joint,joints,weights,angle,
                    ball,patch,tube)
from coat import body_field, place_hair

skin = mat('Bare skin',.46)
concha = mat('Veined pinna',.49,'Freckles','Skin pores',.26,both=True)
mouth = mat('Gum and nose',.26)
cornea = mat('Glass bead eyes',.13)
glint = mat('Catchlight',.2,glow=[.68,.74,.8])
enamel = mat('Chisel enamel',.34,'Velvet','Fibres',.24)
silk = mat('Vibrissae',.39)


def eye(s):
    head = joints['Skull'][0]
    c = V([s*100,366,357])
    f = unit(V([s*.726,.063,.685]))
    h = unit(V([s*.678,.305,-.746]))
    u = unit(s*np.cross(f,h))
    h = unit(s*np.cross(u,f))
    ball(skin,c-f*12,[44,39,34],[40,20,19],head,(h,u,f),26,14)
    ball(cornea,c,[30,29,30],[17,11,15],head,(h,u,f),32,18)
    # Convex iris, dark limbus, radially broken copper and gold fibres.
    a = angle(96)[None,:]
    r = np.linspace(.03,23,20)[:,None]
    face = unit(f-.14*h)
    right = unit(s*np.cross(u,face))
    radius = np.sqrt(30.3**2-r*r)
    local = r[...,None]*(np.cos(a)[...,None]*right+np.sin(a)[...,None]*u)+radius[...,None]*face
    col = mix([238,142,40],[114,40,16],smooth(13,22,r))
    stria = (.83+.12*np.sin(29*a+np.cos(r*.45))+.19*np.sin(47*a-r*.17)+.14*np.cos(17*a+r*.3))
    col = col*stria[...,None]*(1-.29*np.sin(a))[...,None]
    col = mix(col,[10,6,9],smooth(13.9,12.9,r))
    col = mix(col,[19,10,12],smooth(20,22,r))
    patch(cornea,c+local,col,head,local,normals=unit(local))
    # A hood of short guard hairs follows the socket instead of ending in
    # an abrupt seam at the temporal edge of the eye.
    a = angle(62)[None]
    k = np.linspace(0,1,16)[:,None]
    x = np.cos(a)*(29+18*k)
    y = np.sin(a)*(np.where(np.sin(a)>0,15,21)+25*k)
    z = np.sqrt(np.maximum(0,30**2-(29*np.cos(a))**2-
                           (np.where(np.sin(a)>0,15,21)*np.sin(a))**2))
    z = z*(1-k)+6*np.sin(k*np.pi)+2.4-12*k*k
    hood = c+x[...,None]*h+y[...,None]*u+z[...,None]*f
    outward = unit(hood-c+f*10)
    pigment = mix([49,21,17],[99,64,43],smooth(.1,.94,k+.05*np.sin(a*7)))
    patch(skin,hood,pigment,head,outward)
    i = rng.integers(3,14,610)
    j = rng.integers(0,hood.shape[1],610)
    tang = unit(hood[i+1,j]-hood[i-1,j])
    out = unit(np.cross(tang,hood[i,(j+1)%hood.shape[1]]-hood[i,j]))
    out *= np.sign((out*outward[i,j]).sum(1))[:,None]
    place_hair(hood[i,j],out,4+.77*i,tang,pigment[i,j],head)
    # A thin mucous rim and a heavier hood over the eye.
    for top in [True,False]:
        t = np.linspace(0,np.pi,24)
        up = np.sin(t)*(15 if top else -21)
        across = np.cos(t)*30
        depth = np.sqrt(np.maximum(0,30**2-across*across-up*up))
        lid = c+np.outer(across,h)+np.outer(up,u)+np.outer(depth,f)
        strength = np.sin(t)
        for width,offset,color in [(3.7,2.1,[65,33,24]),(1.7,-1,[27,12,13])]:
            path = lid+(1 if top else -1)*u*offset
            tube(mouth,np.c_[path,width*(.5+.55*strength)],color,head,rows=26,sides=8)
        if not top:
            tube(mouth,np.c_[lid-u*5+f*.9,1.7*strength+.15],[162,85,56],head,rows=26,sides=6)
    for dx,dy,d in [(-6,8,3.8),(2,6,1.22),(-10,1,1)]:
        n = unit(face*28+dx*X+dy*Y)
        p = c+n*30
        ball(glint,p,[d,d*.84,d*.38],[248,243,216],head,(right,u,n),10,7)


def ear(s):
    pivot = V([s*108,405,212])
    w = joint('Pinna_'+str(s),pivot,'Skull')
    center = V([s*146,473 if s>0 else 467,198 if s>0 else 183])
    h = unit(V([s*.75,-.53,-.42]))
    u = unit(V([s*.42,.82,-.37]))
    f = unit(s*np.cross(h,u))
    h = unit(s*np.cross(u,f))
    # A notch through the left helix and soft corrugations around both rims.
    def surface(r,a):
        notch = 1-(.24 if s>0 else .03)*np.exp(-(((a-.84+np.pi)%(2*np.pi)-np.pi)/.073)**2)
        notch *= 1-.08*np.exp(-(((a-.55+np.pi)%(2*np.pi)-np.pi)/.05)**2)
        shape = (1+.025*np.sin(5*a)+.014*np.cos(9*a))*notch
        x = r*np.cos(a)*shape*(58+15*np.sin(a))
        y = r*np.sin(a)*shape*85
        z = (-18+35*r**2 +6*r*np.sin(4*a+1.5*r)+6*np.sin(a)*r
             +8*np.exp(-((r-.89)/.09)**2)+4*np.cos(a*7)*r**2)
        return center+x[...,None]*h+y[...,None]*u+z[...,None]*f
    a = angle(108)[None]
    r = np.linspace(.003,1,26)[:,None]
    p = surface(r,a)
    c = mix([77,32,31],[200,106,82],smooth(.1,.71,r+.04*np.sin(8*a)))
    c = mix(c,[237,161,117],smooth(.74,.87,r))
    c = mix(c,[78,51,43],smooth(.91,.995,r))
    c *= (.87+.12*np.sin(a)+.045*np.sin(5*a+2*r))[...,None]
    back = p-f*(9+14*(1-r*r))[...,None]
    uv = np.stack(np.broadcast_arrays(.51+.45*r*np.cos(a),.51+.45*r*np.sin(a)),-1)
    patch(concha,p,c,w,np.broadcast_to(f,p.shape),uv)
    patch(concha,back,c*[.72,.72,.75],w,np.broadcast_to(-f,p.shape),uv)
    rim = np.stack([back[-1],p[-1]])
    outward = np.broadcast_to(np.cos(a)[...,None]*h+np.sin(a)[...,None]*u,rim.shape)
    patch(concha,rim,np.broadcast_to(c[-1],rim.shape),w,outward,np.stack([uv[-1],uv[-1]+.025]))
    path = surface(.986,np.linspace(0,2*np.pi,109))
    tube(skin,np.c_[path,np.full(len(path),3.7)],[111,62,47],w,rows=98,sides=8)
    def crease(aa,bb,rr,dd,rad,color,depth=0):
        t = np.linspace(0,1,18)
        path = surface(rr+(dd-rr)*t,aa+(bb-aa)*t+.023*np.sin(22*t))+f*depth
        tube(skin,np.c_[path,.12+rad*np.sin(np.pi*t)**.66],color,w,rows=18,sides=6)
    crease(-1.9,-.6,.81,.62,8,[162,81,62])
    crease(-1.6,-2.8,.47,.74,6,[154,74,60])
    for i in range(10):
        start = i*.41-.5
        end = start+rng.uniform(-.42,.42)
        crease(start,end,.19,.86,rng.uniform(.36,.9),[145,64,59],.24)
        crease(start*.4+end*.6,end+.21,.6,.81,.39,[171,78,67],.35)
    # Short golden fringing around the outer ear.
    for a0 in rng.uniform(-np.pi,np.pi,92):
        base = surface(.992,a0)
        out = unit(base-center)
        end = base+out*rng.uniform(3,10)-f*12
        tube(silk,[[*base,.58],[*(end+f*3),.28],[*end,.05]],[168,130,96],w,rows=4,sides=3)


def snout():
    skull = joints['Skull'][0]
    hinge = joints['Jaw'][0]
    # Tapered leathery rhinarium with a central groove.
    a = angle(46)[None]
    b = np.linspace(-1.55,1.55,21)[:,None]
    x = np.cos(a)*np.cos(b)*(38+12*np.sin(b))
    y = np.sin(b)*23+286+2*np.sin(a)
    z = 533+26*np.sin(a)*np.cos(b)-4*np.exp(-abs(x)/3)
    p = np.stack((x,y,z),-1)
    c = mix([62,29,27],[139,70,62],.5+.29*np.sin(b)+.19*np.sin(a))
    patch(mouth,p,c,skull,p-[0,286,533])
    tube(mouth,[[0,289,554,1.5],[0,272,544,1.4],[0,263,527,.8],[0,252,512,.4]],
         [57,26,21],skull)
    for s in [-1,1]:
        f = unit(V([s*.47,.22,1]))
        h = unit(V([s*.93,.24,-.49]))
        u = unit(s*np.cross(f,h))
        c = V([s*18,291,554])
        ball(mouth,c,[11,6.7,2.4],[23,10,12],skull,(h,u,f))
        a = np.linspace(-1.55,3.76,22)
        p = c+np.outer(np.cos(a)*11.8,h)+np.outer(np.sin(a)*7.3,u)-f*.95
        tube(mouth,np.c_[p,2+.77*np.sin(a)],[110,56,52],skull,rows=21)
        # Lip curls round the corner of the mouth.
        tube(mouth,[[s*18,235,514,4],[s*46,221,478,7],[s*61,232,436,8],
                    [s*65,248,405,8],[s*79,248,380,3]],[81,37,29],skull)
        tube(mouth,[[s*16,197,476,5],[s*38,204,449,7],[s*55,221,405,9],
                    [s*65,233,355,4]],[94,43,37],hinge)
        tooth(s,skull,True)
        tooth(s,hinge,False)
        whiskers(s,skull)
    throat(skull,hinge)


def throat(skull,hinge):
    # Wrap a curved inner cheek around the throat. Its front edge draws back
    # at mid-gape so there is no triangular flap across the fangs.
    a = np.linspace(-2.51,2.51,68)[None]
    t = np.linspace(0,1,15)[:,None]
    spread = np.sin(np.pi*t)
    rim = smooth(1.7,2.51,abs(a))
    x = np.sin(a)*(63-5*spread+8*rim)
    z = 399-70*np.cos(a)-29*rim*spread
    y = 267-.26*(z-335)-t*(42+.047*(z-335))
    cheek = np.stack(np.broadcast_arrays(x,y,z),-1)
    straight = np.broadcast_to(np.sin(a)[...,None]*X-np.cos(a)[...,None]*Z,cheek.shape)
    color = mix([49,13,17],[118,45,40],rim*(.7+.3*np.cos(np.pi*t)))
    patch(mouth,cheek,color,weights(skull,hinge,np.broadcast_to(t,y.shape)),straight,loop=False)
    patch(mouth,cheek-straight*1.6,color*.52,weights(skull,hinge,np.broadcast_to(t,y.shape)),-straight,loop=False)
    for j in [0,-1]:
        p = cheek[:,j]
        tube(mouth,np.c_[p,4.3-2.8*spread[:,0]],[121,47,38],
             weights(skull,hinge,np.repeat(t[:,0],7)),rows=len(t))
    base = [(1,0,0),unit([0,1,.26]),unit([0,-.26,1])]
    ball(mouth,[0,246,416],[63,25,79],[66,22,22],skull,base)
    ball(mouth,[0,218,402],[61,18,77],[83,26,30],hinge,base)
    # Bifid tongue with a central crease and a darker root.
    for s in (-1,1):
        def blush(n):
            return mix([58,17,25],[169,65,66],smooth(-.71,.98,n[...,2]))
        ball(mouth,[s*12,226,414],[25,15,65],blush,hinge,base,sides=23,rows=12)
        tube(mouth,[[s*6,205,474,4],[s*22,207,470,5],[s*36,209,452,6],
                    [s*48,219,430,4]],[122,46,46],hinge)
    tube(mouth,[[0,224,471,1.3],[0,231,446,1],[0,237,411,1.4],[0,243,388,.4]],
         [87,24,29],hinge)
    for z in range(387,452,12):
        a = np.linspace(-1,1,16)
        p = np.stack([a*49,220-.22*(z-410)+a*a*11,z+4*np.cos(a*2)],-1)
        tube(mouth,np.c_[p,3-a*a],[94,32,31],skull,rows=16)


def tooth(s,w,upper):
    a = angle(26)[None]
    t = np.linspace(0,1,18)[:,None]
    def power(x):
        return np.sign(x)*abs(x)**.51
    tip = smooth(.67,1,t)
    if upper:
        cx = 14.5+2*(1-t)
        cy = 249-60*t+(3 if s>0 else 0)*tip
        cz = 493+20*np.sin(t*2.35)
        width,depth = 14,12
    else:
        cx = 12.5+1*t
        cy = 179+49*t
        cz = 459+30*t
        width,depth = 12,9
    x = s*(cx+(width-1.6*t)*power(np.cos(a)))
    y = cy+tip*(2.2*np.cos(a)+(-1 if upper else 1)*2*power(np.sin(a)))
    z = cz+power(np.sin(a))*depth*(1-.88*tip)
    p = np.stack((x,y,z),-1)
    col = mix([160,85,33],[255,236,190],smooth(.18,.93,t+.026*np.cos(8*a)))
    uv = np.stack(np.broadcast_arrays(.38*a,.23*t),-1)
    patch(enamel,p,col,w,p-np.stack(np.broadcast_arrays(s*cx,cy,cz),-1),uv)
    cap = np.stack([p[-1],p[-1]*.015+.985*p[-1].mean(0)])
    patch(skin,cap,[245,214,153],w,np.broadcast_to((-1 if upper else 1)*Y,cap.shape))


def whiskers(s,head):
    # Each follicle is seated on the actual pad contour.
    for i in range(4):
        for j in range(5):
            y = 247+13*i+rng.uniform(-2,2)
            z = 456+14*j+rng.uniform(-4,4)+i*2
            x = np.nonzero(body_field(np.arange(120),y,z)<0)[0].max()
            base = V([s*(x+1),y,z])
            ball(skin,base,[3.2,3.5,4.2],[101,68,44],head,sides=8,rows=5)
            if rng.random()<.24:
                continue
            d = V([s*(115+28*j),42*(i-1.3)+rng.uniform(-17,17),42*(j-2.7)])
            d *= rng.uniform(.72,1.1)
            path = [[*base,1.08],[*(base+.35*d+Y*7+Z*11),.85],
                    [*(base+.71*d+Y*5+Z*9),.61],[*(base+d-Y*rng.uniform(5,38)),.12]]
            tube(silk,path,lambda t:mix([47,34,28],[255,228,188],smooth(.03,.67,t)),head,rows=15,sides=5)
    for i in range(4):
        p = V([s*117,405+i*4,345-i*5])
        d = V([s*(60+i*6),38+14*i,30-24*i])
        tube(silk,[[*p,1.14],[*(p+d*.44+Y*9),.88],[*(p+d),.08]],[169,134,91],head,rows=10,sides=4)
