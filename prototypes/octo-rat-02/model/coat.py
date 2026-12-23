"""One comb field carries the marbled mantle into the thinning arms."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from anatomy import limbs, section
from geometry import X, Y, Z, col, dot, maps, material, mesh, mix, rng, smooth, unit


def textures():
    def blur(a, scale):
        x = gaussian_filter(a, scale, mode='wrap')
        return x/x.std()
    def bump(name, height):
        x,y = [np.roll(height,1,i)-np.roll(height,-1,i) for i in [1,0]]
        n = unit(np.stack((x,y,np.ones_like(x)),axis=-1))
        maps[name] = Image.fromarray(np.uint8(127.5+127.5*n))

    # A pore field remains visible between the coarse hairs towards the tips.
    seed = rng.normal(size=(512,512))
    fine = blur(seed,.76)
    flecks = blur(seed,2.4)
    folds = blur(seed,(7,1.8))
    pigment = 222+12*fine+11*flecks+6*folds+6*blur(seed,11)
    maps['Melanin'] = Image.fromarray(np.uint8(np.clip(pigment,72,255))).convert('RGB')
    bump('Grain', .14*fine+.20*abs(flecks)+.15*folds)

    # Sixteen different locks. Each alpha island is a bundle of tapered hairs
    # straying from a common bend. The normal map catches light along the shaft.
    atlas = np.empty((1024,1024,4), np.uint8)
    for i in range(16):
        tile = Image.new("RGBA",(512,512),(221,221,221,0))
        pen = ImageDraw.Draw(tile)
        for j in range(17):
            t = np.linspace(0,1,16)
            x = rng.uniform(27,485)
            tip = rng.normal(256,86)
            tip = np.clip(tip,23,489)
            curl = rng.normal(0,21)
            width = rng.uniform(6,14) if j<10 else rng.uniform(3.2,9)
            scale = rng.uniform(.54,.91) if j<13 else rng.uniform(.84,.988)
            c = int(rng.uniform(163,228) if j<12 else rng.uniform(203,256))
            mid = x+(tip-x)*t**1.48+curl*np.sin(4*t)+8*np.sin(6*t+i)
            spread = width*(1-t**1.45)
            side = 4+500*scale*t
            poly = np.column_stack((np.r_[mid-spread,(mid+spread)[::-1]],np.r_[side,side[::-1]]))
            pen.polygon(list(map(tuple,poly)),(c,c,c,255))
        a,b = (i%4)*256,(i//4)*256
        atlas[b:b+256,a:a+256] = np.asarray(tile.resize((256,256),Image.Resampling.LANCZOS))
    maps['Damp locks'] = Image.fromarray(atlas)
    bump('Combed fibres', gaussian_filter(atlas[...,3].astype(float)/255,1.65)*1.44+
         blur(rng.normal(size=atlas.shape[:2]),(11,1.6))*.32)


# The irregular dapples follow the turn of the hip and the long forearm.
# (x, y, z, radius, brightness)
SPOTS = [
    (-142,288,-237,17,.92),(-116,248,-124,14,.60),(-185,198,-113,23,.95),
    (-214,212,-166,12,.76),(-220,145,-245,20,.62),(-148,282,-314,13,.83),
    (-171,201,-357,22,.55),(-99,261,-420,19,.74),(-50,309,-325,13,.53),
    (1,274,-131,15,.66),(-29,238,-6,16,.91),(-146,213,78,15,.86),
    (-75,253,158,17,.90),(-62,243,246,13,.74),(-174,211,200,11,.77),
    (-121,219,242,14,.72),(-183,182,259,18,1.0),(-250,177,212,16,1.0),
    (-239,143,275,14,.90),(-331,126,271,17,.95),(-398,108,288,16,1.0),
    (-511,77,326,17,.92),(-535,64,406,20,.88),(-506,64,481,13,.75),
    (-310,72,-188,14,.61),(-340,60,-119,10,.63),(72,237,-10,11,.95),
    (148,285,-271,19,.89),(-4,299,-203,12,.55),(197,43,599,17,.88),
    (223,26,677,12,.61),(-94,144,376,17,.53),(38,263,179,11,.72),
    (100,259,-375,21,.94),(165,201,-345,17,.84),(184,211,-144,20,.89),
    (218,174,-244,27,.91),(239,136,-314,16,.96),(271,85,-431,13,.91),
    (204,64,-579,10,.64),(127,172,3,17,.83),(172,213,171,19,.91),
    (217,181,124,13,.89),(286,139,220,16,.9),(289,102,358,16,.92),
    (216,88,449,25,.89),(246,75,533,16,.77),(65,229,343,15,.70),
]


def coat(p, n):
    x,y,z = p.T
    cx,level,width,height = section(np.clip(z,-540,566)).T
    relative = (y-level)/height
    a = abs(x-cx)
    # Drift over the spine then follow the contour towards the underside.
    side = np.tanh((x-cx)/48)
    flow = -Z + col(.42*side)*X - col(.30-.28*relative)*Y
    flow += col(-.53*smooth(-212,-530,z))*Y
    muzzle = smooth(318,555,z)*smooth(190,71,a)
    flow += col(muzzle*.49*side)*X
    eye = np.sqrt((a-63)**2+(y-176)**2+(z-451)**2)
    orbit = smooth(55,20,eye)
    bib = smooth(.08,-.62,relative)
    limb,roll,progress = np.zeros((3,len(p)))
    for i,arm in enumerate(limbs):
        dist,j = arm.tree.query(p)
        t = arm.t[j]
        center,u,v,along,w,h = arm.frame(t)
        if i<2:
            reach = (x-cx)*(-1 if i==0 else 1)
            blend = smooth(58,226,reach)*smooth(.03,.34,t)
            blend = np.maximum(blend,smooth(.38,.57,t)*smooth(237,125,dist))
        else:
            blend = smooth(83,202,(-x if i==2 else x))*smooth(.08,.38,t)
            blend = np.maximum(blend,smooth(.40,.63,t)*smooth(160,84,dist))
        blend *= smooth(2.28,1.09,dist/(w+10))
        if i>=2:
            # Comb the hair back around the top of the tucked knee.
            around = unit(col(np.sign(center[:,0]))*X-.82*Y-1.08*Z)
            along = mix(around,along,smooth(.25,.55,t))
        flow = mix(flow,along+col(-.28+.16*t)*Y,blend)
        facing = dot(n,v)
        bib = bib*(1-blend)+blend*smooth(-.23,-.83,facing)
        roll = np.maximum(roll,blend*smooth(-.32,-.86,facing)*smooth(.31,.59,t))
        limb = np.maximum(limb,blend)
        progress = np.maximum(progress,t*blend)
    # Traces of ochre under the mantle. Diffuse the edges of each marking
    # along the nap so the colour breaks up naturally as the hairs separate.
    noise = np.sin(z/19+x/17)+np.sin(y/13-z/27)+np.sin(x/11+y/17+z/9)
    small = np.sin(y/4+x/3)+np.sin(z/5+x/4)+np.cos(y/2-z/4)
    flow += col(.10*noise)*Y + col(.075*np.sin(y/13+z/12))*X
    tangent = unit(flow-col(dot(n,flow))*n)
    spots = np.array(SPOTS)
    dist,j = cKDTree(spots[:,:3]).query(p)
    d = p-spots[j,:3]
    size = np.sqrt(np.maximum(0,dot(d,d)-.43*dot(d,tangent)**2))/spots[j,3]
    size += .08*noise+.055*small
    marking = smooth(1.6,.38,size)*spots[j,4]
    # Dark chocolate saddle, warm sides, cream throat and muted brown grip.
    flank = np.clip(.45-.36*relative+.19*limb+.062*noise+.027*small,0,1)
    c = mix([52,46,43],[113,83,60],flank)
    c = mix(c,[187,136,82],marking)
    c = mix(c,[233,196,151],smooth(.80,.19,size)*marking)
    c = mix(c,[200,166,118],bib*.91)
    c = mix(c,[210,179,127],muzzle*smooth(.13,-.57,relative))
    c = mix(c,[55,37,29],orbit)
    c = mix(c,[119,80,61],smooth(533,560,z)*smooth(63,24,a))
    c = mix(c,[123,89,72],smooth(.69,.97,progress)*.66)
    c = mix(c,[169,119,76],roll)
    c *= col(1+.024*noise+.018*small)
    length = (42 + 3*smooth(146,291,y) - 3*limb - 10*progress)
    length *= (1-.76*muzzle)*(1-.68*orbit)
    length *= 1-.22*bib
    density = smooth(.98,.65,progress)*(1-roll)*smooth(3,26,y)*(1-.32*bib)
    density *= smooth(12,21,eye)
    density *= 1-smooth(544,564,z)*smooth(65,32,a)
    return c,tangent,length,density


def groom(p, f, n, shade):
    textures()
    base = material('Marbled hide',.64,'Melanin','Grain',.29)
    locks = material('Wet underfur',.62,'Damp locks','Combed fibres',.26,cut=True)
    guard = material('Gold guard hairs',.45,both=True)
    c,tan,length,density = coat(p,n)
    c *= col(shade)
    # Diverging projection lines keep the fine pores on the vertical outer
    # margins, while the connected hide stays one welded surface.
    x,y,z = p.T
    uv = np.stack((x*(1-.00160*y),z*(1-.00076*y)),-1)
    uv += np.stack((np.sin(y/3.6+z/6), np.cos(x/5-y/3.9)),-1)*1.21
    uv /= 137
    u = unit(np.cross(n, col(1-.00076*y)*Z-col(.00076*z)*Y))
    flip = np.sign(dot(u,col(1-.0016*y)*X-col(.0016*x)*Y))
    tangent = np.column_stack((u*col(flip),flip))
    mesh(base,p,f,c*col(1.08-.15*density),n,uv,n,tangent)
    # Area sampling avoids clustering at the irregular marching cube edges.
    tri = p[f]
    area = np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=-1)
    sizes = length[f].mean(1)
    weight = area*density[f].mean(1)/np.maximum(sizes,12)**1.39
    for fine,count in [(False,24200),(True,31900)]:
        samples = f[rng.choice(len(f),count,p=weight/weight.sum())]
        bc = rng.exponential(size=(count,3,1))
        bc /= bc.sum(1,keepdims=True)
        def interp(a):
            return (a[samples]*bc).sum(1)
        root = interp(p)
        normal = unit(interp(n))
        axis = unit(interp(tan))
        length0 = interp(col(length))
        flow = unit(axis+np.cross(normal,axis)*rng.normal(0,.092 if fine else .055,(count,1)))
        side = unit(np.cross(normal,flow))
        roll = rng.normal(0,.27 if fine else .102,(count,1))
        across = unit(side+normal*roll)
        hair = length0*rng.uniform(.76,1.41 if fine else 1.18,(count,1))
        flare = rng.uniform(.034,.151 if fine else .091,(count,1))
        arc = normal*hair
        curve = side*hair*rng.normal(0,.067,(count,1))
        start = root-.05*arc
        mid = root+arc*(.044+.39*flare)+hair*flow*.46+.25*curve
        tip = root+arc*flare+hair*flow+curve
        width = hair*(.014 if fine else .32)
        if fine:
            width = np.clip(width,.34,1.05)*rng.uniform(.78,1.52,(count,1))
        half = across*width*.5
        points = [start-half,start+half,mid-half,mid+half]
        faces = [[0,2,1],[1,2,3]]
        if fine:
            points += [tip]
            faces += [[2,4,3]]
            uv,tangents = None,None
            gain = [.54,.54,1.,1.,1.16]
            color = interp(c)*rng.uniform(.95,1.91,(count,1))
            gold = rng.random(count)
            color = mix(color,[213,177,142],.82*smooth(.839,.91,gold))
            color = mix(color,[255,243,226],smooth(.961,.999,gold))
        else:
            points += [tip-half,tip+half]
            faces += [[2,4,3],[3,4,5]]
            gain = [.83,.83,1.08,1.08,1.26,1.26]
            color = interp(c)*rng.uniform(.85,1.30,(count,1))
            tile = rng.integers(0,4,(count,1,2))
            uv = (tile+np.array([[.005,.005],[.995,.005],[.005,.46],[.995,.46],[.005,.995],[.995,.995]]))*.25
        v = np.stack(points,axis=1)
        v[...,1] = np.maximum(v[...,1],.54)
        idx = np.array(faces)[None,...]+np.arange(count)[:,None,None]*len(points)
        hair_normal = unit(normal-flow*flare*.52-side*roll)
        normals = np.broadcast_to(hair_normal[:,None],v.shape)
        if not fine:
            tangent = np.column_stack((unit(np.cross(hair_normal,flow)),-np.ones(count)))
            tangents = np.broadcast_to(tangent[:,None],(*v.shape[:2],4))
        colors = color[:,None]*np.array(gain)[None,:,None]
        mesh(guard if fine else locks,v,idx,colors,normals,uv,tangent=tangents)
