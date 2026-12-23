"""A muscular hydrostat per limb, with paired acetabula and a rolling, exposed tip."""
import numpy as np
from sculpt import (X,Y,Z,V,rng,unit,sat,smooth,mix,mat,dot,angle,
                    joint,weights,grid,mesh,patch,sweep,frames)
from coat import place_hair, fur_color

web = mat('Mottled mantle',.32,'Freckles','Skin pores',.46)
sucker = mat('Suction rings',.35)
tail_skin = mat('Annulated tail',.45,'Freckles','Skin pores',.31)
papillae = mat('Chromatophores',.39)

# x, y, z, radius, then the radial direction in which the sucker field turns.
# The arm tips roll outward so their suction cups can be seen as the animal braces.
limbs = {
    'Grip_R': [
        [94,270,66,94,-.25,-1,.4],[178,286,91,88,-.25,-.68,1],
        [248,253,123,80,-.5,-.35,1],[293,187,172,67,-.79,-.5,.87],
        [308,99,230,60,-.65,-.9,.2],[291,53,303,51,-.39,-1,.02],
        [303,42,387,42,-.33,-1,.02],[360,42,462,35,-.1,-.99,.23],
        [445,68,519,31,.14,-.69,.67],[531,116,541,26,.17,-.41,.99],
        [574,183,536,22,.12,-.06,1],[558,234,529,17,.03,.3,1],
        [515,247,527,13,.1,.36,1],[491,224,537,9,.4,.18,1],
        [499,199,542,5,.3,.04,1],[516,197,548,.55,.09,-.19,1]],
    'Grip_L': [
        [-95,268,69,94,.47,-1,.2],[-184,277,100,85,.19,-.7,1],
        [-246,235,166,76,.51,-.49,1],[-274,157,230,68,.76,-.38,.69],
        [-265,90,305,57,.76,-.8,.18],[-243,48,387,46,.55,-1,.09],
        [-249,41,474,39,.32,-1,.21],[-286,44,542,32,.12,-.72,.84],
        [-350,70,578,28,.02,-.11,1],[-420,109,568,22,-.15,.22,1],
        [-487,113,539,17,-.37,.59,.79],[-516,77,506,13,-.37,.74,.54],
        [-511,36,485,8,-.52,.46,.74],[-488,16,477,4,-.54,-.27,.92],
        [-469,10,488,.52,-.41,-.49,1]],
    'Thrust_R': [
        [88,290,-256,107,-.17,-1,.3],[184,315,-217,94,.11,-1,.26],
        [249,288,-198,86,.49,-.5,.92],[292,212,-230,73,.61,-.58,.85],
        [310,114,-282,64,.55,-.82,.45],[339,56,-356,53,.28,-1,.11],
        [405,45,-396,42,.35,-1,.17],[481,48,-385,36,.4,-.84,.49],
        [532,60,-327,32,.83,-.47,.64],[544,92,-255,26,.83,.09,.38],
        [534,136,-207,21,.98,.44,.47],[510,179,-209,16,.91,.24,.66],
        [483,186,-239,12,.85,.39,.69],[470,165,-263,8,.78,.26,.75],
        [465,139,-259,4,.63,-.21,.77],[474,127,-245,.5,.75,-.38,.65]],
    'Thrust_L': [
        [-87,287,-235,105,.16,-1,.24],[-183,299,-225,93,.03,-.94,.39],
        [-248,277,-244,89,-.39,-.64,.84],[-280,211,-310,74,-.45,-.76,.64],
        [-289,129,-385,65,-.69,-.74,.32],[-316,66,-467,52,-.56,-.9,.21],
        [-376,40,-519,42,-.44,-.91,-.06],[-454,40,-523,35,-.48,-.67,-.54],
        [-513,63,-475,30,-.76,-.19,-.62],[-524,104,-412,23,-.88,.29,-.39],
        [-491,131,-355,19,-.76,.48,.39],[-435,129,-345,15,-.47,.63,.66],
        [-402,98,-369,11,.16,.29,.88],[-393,65,-401,8,.59,.04,.86],
        [-405,39,-432,4,.41,-.33,.81],[-425,30,-446,.52,.45,-.49,.72]],
}

tail = [
    [0,311,-380,45],[-19,267,-477,36],[-10,225,-565,32],[44,192,-632,29],
    [128,165,-668,26],[219,164,-670,23],[295,201,-650,19],[319,253,-602,16],
    [299,305,-568,13],[246,325,-550,10],[199,309,-558,7],[176,279,-588,4],
    [178,247,-630,.72]
]

DROP = 40
for name,arm in limbs.items():
    for i,pt in enumerate(arm):
        pt[1] -= DROP*smooth(4.5,2,i)
        pt[1] -= (13 if name == 'Thrust_R' else 8)*smooth(3.5,5,i)*smooth(9,7,i)
for i,pt in enumerate(tail):
    pt[1] -= DROP*smooth(9,1,i)


def chain(name,path):
    # Independent handles in the root frame allow weighted bends to move the
    # elbow and tip without disturbing the row of attached discs.
    for i,pt in enumerate(path):
        joint(f'{name}_{i:02}',pt[:3],'Root')
    d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(V(path)[:,:3],axis=0),axis=-1))]
    start = joint(f'{name}_00',path[0][:3])
    def influence(t):
        k = np.interp(t,d/d[-1],np.arange(len(path)))
        i = np.minimum(k.astype(int),len(path)-2)
        return weights(start+i,start+i+1,k-i)
    return influence


def contact(p):
    # Flatten the gripping edge below the load line.
    y = p[...,1]
    p[...,1] = np.where(y<12,np.maximum(0,y)**1.4/12**.4,y)
    return p


def rings(pos,u,v,t,r,weight):
    n = 13
    a = angle(n)
    # A stalk, rounded lip, lighter rim, throat and a recessed opening.
    radius = V([.56,.74,.97,1,.85,.63,.51,.31,.05])
    height = V([-.37,.21,.53,.73,.92,.89,.73,.45,.39])
    radial = np.outer(np.cos(a),v)+np.outer(np.sin(a),t)
    scl = 1+.031*np.sin(7*a+r)
    p = pos+r*(radial[None]*radius[:,None,None]*scl[None,:,None]+u*height[:,None,None])
    c = V([[112,44,49],[165,72,65],[195,104,75],[231,150,108],[255,208,157],
           [230,156,111],[138,59,48],[88,30,31],[51,19,25]])
    c = c[:,None]*(1+.065*np.sin(a*7+r))[None,:,None]
    desired = np.broadcast_to(radial,p.shape).copy()
    desired[-3:] *= -1
    desired[4:6] = u
    # Keep the rim broad as the load presses it into the ground.
    c *= (.46+.54*smooth(0,47,p[...,1]))[...,None]
    if p[...,1].min()<2:
        normal = unit(np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1)))
        normal *= np.sign(dot(normal,desired).sum())
        patch(sucker,contact(p),c,weight,desired,normals=normal)
    else:
        patch(sucker,p,c,weight,desired)


def tentacle(name,path):
    influence = chain(name,path)
    count,sides = 144,44
    a = sweep(path,count)
    center,r = a[:,:3],a[:,3]
    u,v,tang = frames(center,a[:,4:7])
    along = np.linspace(0,1,count)
    phi = np.linspace(-np.pi,np.pi,sides+1)[None]
    theta = phi+.033*np.sin(along[:,None]*56+phi*2.7)
    f = np.cos(phi)[...,None]*u[:,None]+np.sin(phi)[...,None]*v[:,None]
    # The outer edge of the pad forms a folded frill on both sides.
    ridges = smooth(.27,.12,abs(abs(theta)-.92))*smooth(.05,.4,along[:,None])
    broad = (r*(1+.023*np.sin(77*along)+.009*np.cos(along*183)))[:,None]
    across = broad*(1+.093*ridges-.044*np.exp(-((abs(theta)-1.12)/.12)**2))
    p = contact(center[:,None]+f*across[...,None])
    # Countershading, disruptive dark bands, pale lateral stripe and
    # minute pigment cells break up the scaled-up diameter of the legs.
    phase = along[:,None]*43+.75*np.cos(5*theta)+.23*np.sin(7*theta+along[:,None]*89)
    q = .55+.24*np.cos(phase)+.17*np.sin(phase*1.79+.4*theta)
    pigment = mix([49,43,60],[132,74,70],q)
    distal = smooth(.46,.93,along[:,None])
    pigment = mix(pigment,[169,71,55],distal*.45)
    pigment = mix(pigment,[78,52,48],smooth(.31,0,along[:,None])*.79)
    coral = mix([155,54,49],[235,137,104],q)
    pigment = mix(pigment,coral,smooth(1.48,.67,abs(theta)))
    pigment = mix(pigment,[245,162,100],ridges*.75)
    pigment = mix(pigment,[212,120,72],smooth(.11,.01,abs(abs(theta)-1.36))*.66)
    pigment *= (.64+.4*smooth(.018,.28,along[:,None]))[...,None]
    pigment *= (.48+.52*smooth(0,49,p[...,1]))[...,None]
    uv = np.stack(np.broadcast_arrays(phi*.35,along[:,None]*4.3),-1)
    w = np.repeat(influence(along),sides+1,axis=0)
    # Calculate normals across the UV seam explicitly.
    normal = unit(np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1)))
    normal *= np.where(dot(normal,f)<0,-1.,1.)[...,None]
    normal[:,0] = normal[:,-1] = unit(normal[:,0]+normal[:,-1])
    normal = np.where(np.linalg.norm(normal,axis=-1,keepdims=True)<.3,f,normal)
    patch(web,p,pigment,w,f,uv,loop=False,normals=normal)

    # A short fringe on each shoulder bridges the pelt to the bare pad.
    i = rng.integers(7,38,1460)
    j = rng.choice([*range(0,16),*range(28,44)],len(i))
    n = normal[i,j]
    root = p[i,j]
    fur = fur_color(root+Y*DROP,False)
    fur = mix(fur,[70,43,38],smooth(19,31,i))
    flow = unit(tang[i]-.33*Z)
    direction = unit(flow-n*dot(flow,n)[:,None])
    place_hair(root,n,39-33*smooth(14,37,i),direction,fur,influence(along[i]))

    # Offset the two rows along the arc. A single tiny terminal row follows.
    d = np.r_[0,np.cumsum(np.linalg.norm(np.diff(center,axis=0),axis=1))]
    for offset in [-1,1]:
        dist = 127+offset*11
        while dist<d[-1]-12:
            t = dist/d[-1]
            point = sweep_point(a,d,dist)
            i = np.argmin(abs(d-dist))
            radius = point[3]
            if radius<4:
                break
            if radius<14 and offset<0:
                break
            spread = offset*(.43+.036*np.sin(28*t))*smooth(9,18,radius)
            down = unit(u[i]*np.cos(spread)+v[i]*np.sin(spread))
            side = unit(np.cross(tang[i],down))
            size = radius*(.325+.037*smooth(.9,.2,t))
            rings(point[:3]+down*radius*.93,down,side,tang[i],size,influence(t))
            dist += max(4.5,size*2.46)

    # Irides and freckles sit flush with the muscle. Dark central ring and a
    # cream core pick up grazing light along alternate ridges.
    for _ in range(168):
        i = rng.integers(16,count-11)
        j = rng.choice([*range(1,14),*range(30,44)])
        if p[i,j,1]<23:
            continue
        normal = unit(f[i,j])
        c = p[i,j]
        side = unit(np.cross(tang[i],normal))
        basis = np.outer(np.sin(angle(6)),side)+np.outer(np.cos(angle(6)),tang[i])
        size = rng.uniform(.023,.105)*r[i]
        dots = c+np.array([1,.74,.29,.025])[:,None,None]*basis[None]*size
        dots += np.array([-.31,.05,.15,.18])[:,None,None]*normal*size
        color = [179,128,100] if rng.random()<.78 else [253,195,131]
        c = V([[52,25,32],[62,29,39],color,color])[:,None]
        patch(papillae,dots,np.broadcast_to(c,dots.shape),influence(along[i]),np.broadcast_to(normal,dots.shape))


def sweep_point(a,d,dist):
    i = np.clip(np.searchsorted(d,dist),1,len(d)-1)
    return mix(a[i-1],a[i],(dist-d[i-1])/(d[i]-d[i-1]))


def rat_tail():
    influence = chain('Tail',tail)
    sections,sides = 412,24
    points = sweep(tail,sections)
    pos,r = points[:,:3],points[:,3]
    u,v,t = frames(pos,None)
    a = np.linspace(0,2*np.pi,sides+1)[None]
    s = np.linspace(0,1,sections)[:,None]
    n = np.cos(a)[...,None]*u[:,None]+np.sin(a)[...,None]*v[:,None]
    rings = 2*np.pi*(s*49+s*s*14)+.26*np.cos(11*a+.74*np.cos(s*34))
    wrinkle = .5+.5*np.cos(rings)
    p = pos[:,None]+n*r[:,None,None]*(1+.08*wrinkle[...,None])
    c = mix([101,57,51],[179,102,83],smooth(.03,.91,s))
    c = mix(c,[219,151,117],smooth(.47,-.74,n[...,1])*.59)
    c *= (.75+.4*wrinkle+.07*np.cos(13*a+s*22))[...,None]
    uv = np.stack(np.broadcast_arrays(a*.16,s*5.7),-1)
    patch(tail_skin,p,c,np.repeat(influence(s[:,0]),sides+1,axis=0),n,uv,loop=False)
