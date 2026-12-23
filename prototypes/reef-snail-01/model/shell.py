"""Shell whorls, nacre, spine clusters and pigmented calcite lamellae.

The two shell surfaces are specified by an angle and a growth coordinate.
The rim turns back under the shell at s=1 and thickens into the mantle.
"""

import numpy as np
from numpy import pi, sin, cos, exp
from scipy.ndimage import zoom
from glb import unit


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def gauss(x, width):
    return exp(-(x/width)**2)


def ramp(x, palette):
    keys, values = zip(*palette)
    return np.stack([np.interp(x, keys, c).astype(np.float32) for c in zip(*values)], -1)


def mix(c, d, x):
    return c + (d-c)*x[...,None]


def noise_source(size, seed):
    rng = np.random.default_rng(seed)

    def noise(h, w):
        a = rng.standard_normal((h, w), dtype=np.float32)
        return zoom(a, (size[0]/h, size[1]/w), grid_mode=True, mode='grid-wrap', order=1)
    return noise


def relief(height, x, y):
    dh = np.stack([(np.roll(height,1,1)-np.roll(height,-1,1))*x,
                   (np.roll(height,1,0)-np.roll(height,-1,0))*y,
                   np.ones_like(height)], -1)
    return 127.5+127.5*unit(dh)


def bands(a, s, fan):
    # Logarithmic growth. The turban adds one large overlapping shoulder per
    # turn. The abalone sends ten narrow flutes into the same coiled apex.
    r = np.minimum(s, 1)**1.47
    wobble = .023*sin(3*a+9*r)+.012*sin(9*a-5*r)+.009*cos(16*a+14*r)
    if fan:
        phase = 10*(a/(2*pi)-.212*np.log1p(48*r))+.12*sin(3*a+r*3)+wobble
    else:
        phase = 4.93*np.log1p(16*r)/np.log(17)-a/(2*pi)-.46+wobble
    ridge = (phase+.5)%1-.5
    return r, phase, ridge


def lip(s):
    # Rounded overhang, then a short return with a substantial cut edge.
    u = np.maximum(0, s-1)
    rad = 1+.029*sin(np.minimum(u/.05,1)*pi) - .38*smooth(.018,.19,u)
    drop = 4.7*smooth(0,.053,u) + 1.8*smooth(.05,.13,u)
    return rad, drop


def surface(a, s, fan):
    a, s = np.broadcast_arrays(a, s)
    r, phase, d = bands(a, s, fan)
    ca, sa = cos(a), sin(a)
    rough = sin(13*a+5*r)+.58*cos(27*a-6*r)+.36*sin(44*a+14*r)+.25*sin(68*a)
    swash = 1.35*sin(6*a+2)+1.08*cos(11*a-3)+.58*rough+.85*cos(4*a)
    arch = exp(-((1-ca)/.234)**1.03)
    rim = smooth(.62, 1, r)
    outer, down = lip(s)
    k = r*outer
    if fan:
        edge = 1.77*sin(12*a-.3)+1.3*sin(5*a+.6)+.82*rough
        wrinkle = cos(phase*2*pi)
        wave = (1.45*gauss(d,.114)+.51*wrinkle)*smooth(0,.22,r)*(1-.70*rim)
        # Origin of the abalone spiral lies on the camera-facing flank.
        # Intersect rays from that point with the oval skirt. Rescale
        # distance along each ray so the youngest turns are roughly circular.
        ex,ez = .223,.467
        along = ex*ca+ez*sa
        length = np.sqrt(along**2+1-ex**2-ez**2)-along
        reach = r*length / (length*(1-r)+r)
        qx,qz = ex+reach*ca, ez+reach*sa
        rho = np.sqrt(qx*qx+qz*qz)
        arch = exp(-((1-qx/np.maximum(.001,rho)).clip(min=0)/.212)**1.10)
        border = 1+(.017*sin(3*a)+.018*cos(5*a))*r
        x = -10+79*qx*outer*border
        z = 67*qz*outer*border
        y = 71 - 49*smooth(.05,1,rho**1.55) - 4*rho
        y += (26*arch+edge*r*(1-arch*.85))*rho**2.75 + wave
        y += 3*rim + .72*swash*r*(1-arch*.75) - 1.32*gauss(r,.054)
    else:
        shoulder = smooth(.008,.37,r) * (1-smooth(.59,.87,r))
        step = 1.17*sin((d-.18)*2*pi)-1.94*gauss(d,.112)
        rad = k*(1+.016*sin(3*a+.9)+.013*sin(5*a))+.0028*rough*k
        rad += .008*shoulder*step
        x = -28+17*r+75*rad*ca
        z = 16-16*r+64*rad*sa
        y = 82-33*r-29*r*r+2.6*r*sin(2*a+2)-27*sa*r*(1-r)
        y += 1.42*(1-gauss(r,.056))*(1-r)
        y += shoulder*step*.67
        y += 25*arch*r**2.45 + .61*swash*r + .81*rim*swash*(1-.82*arch)
        y += 2.1*rim*smooth(.84,1,r)
    y += .22*r*(sin(35*a+16*r)+cos(23*a+7*r)) - down
    underside = smooth(1.055,1.19,s)
    y = (1-underside)*y + underside*(23+2*ca)
    return np.stack((x,y,z),-1)


def shell_maps(fan, size=(1024, 2048)):
    h, w = size
    a = (np.arange(w,dtype=np.float32)[None,:]+.5)/w*(2*pi)-pi
    s = (np.arange(h,dtype=np.float32)[:,None]+.5)/h*1.20
    noise = noise_source(size, 1167)
    r, phase, d = bands(a,s,fan)
    waves = noise(9,24)
    pigment = .46*waves+.44*noise(17,45)+.29*noise(46,111)+.21*noise(98,222)
    mineral = .32*noise(34,68)+.23*noise(87,141)+.17*noise(180,405)+.14*noise(631,1243)
    fibre = .38*noise(10,305)+.27*noise(48,738)+.19*noise(95,1648)
    grit = noise(h,w)
    # Radial striation occasionally cuts right across a new layer.
    weather = (.58*noise(12,178)+.58*noise(32,485)+.30*noise(91,1042))
    cracks = smooth(.57,.98,weather)*smooth(-.33,.16,pigment+.34*mineral)
    fine = phase+.018*pigment+.008*mineral
    scars = smooth(.67,1.18,noise(124,29)+.5*mineral)
    drape = sin(72*r+2.4*sin(5*a)+.43*pigment)
    ribs = (sin(2*pi*fine*5)+.46*sin(2*pi*fine*12)+.28*sin(2*pi*fine*27))
    chalk = smooth(.39,.89,.53*pigment+.83*mineral+.16*grit)
    rim = smooth(.82,.999,r+.017*pigment+.023*mineral)
    top = 1-smooth(.998,1.076,s)
    if fan:
        ridge = gauss(d+.018*mineral+.009*pigment, .070+.029*r)
        wound = gauss(d-.1+.017*mineral, .034)
        center = smooth(.015,.23,r)
        tint = .41*waves + .18*mineral + .33*sin(15*r + 2.1*sin(a*3)+pigment)
        color = ramp(tint, [
            (-1.1,[44,36,37]),(-.45,[68,52,55]),(-.12,[83,75,79]),
            (.22,[86,93,95]),(.53,[85,111,113]),(1,[146,146,143])])
        color = mix(color, np.array([128,107,74],np.float32), ridge*.83)
        color = mix(color, np.array([194,164,108],np.float32), gauss(d,.018)*center)
        # Blue light pools in thinner windows between radial growth ribs.
        windows = (.44+.30*cos(2*pi*d+pi))*(.66+.36*sin(28*r+2*sin(3*a)+.9*pigment))
        pools = gauss(r-.22,.26)*(.79+.23*sin(a+1.1)) + .69*gauss(r-.52,.19)*gauss(cos(a)-.78,.44)
        bright = np.maximum(0,windows*pools*(1-.95*ridge-.87*wound)*(.72+.42*pigment+.54*mineral+.14*drape)-.082)
        glow = ramp(bright, [(0,[1,5,6]),(.17,[6,55,59]),(.38,[17,114,124]),
                              (.62,[44,178,189]),(1,[160,245,242])])
        height = .13*ribs+.56*ridge-.31*wound+.18*drape
        shade = 1-.39*wound-.18*gauss(d+.126,.062)
    else:
        ridge = gauss(d+.013*mineral,.087)
        wound = gauss(d+.01*mineral,.031)
        lines = cos(2*pi*fine*2+.57)
        slits = gauss((fine*3.0+.5)%1-.5,.047)
        color = ramp(r+.032*pigment+.024*mineral, [
            (0,[106,65,41]),(.19,[118,72,48]),(.33,[100,61,44]),(.45,[93,62,54]),
            (.57,[98,72,65]),(.71,[101,82,84]),(.78,[81,87,95]),(.94,[77,113,119])])
        color += (pigment*13)[...,None]*np.array([.32,-.53,-1.25],np.float32)
        warm = .93*gauss(np.cos(a)-.696,.302)*smooth(-.58,.42,sin(a))+.36*gauss(sin(a)+.72,.44)
        thick = (.4-.31*cos(2*pi*d+.18)+.21*lines)*(.84+.19*ribs)
        bright = (warm+.069)*gauss(r-.45,.326)*(thick+.49)*(.86+.25*pigment+.39*fibre+.14*grit+.18*scars)
        bright *= (1-.73*ridge)*(1-.66*wound)*(1-.51*slits)*(1-.56*cracks)
        glow = ramp(bright, [(0,[0,0,0]),(.16,[51,18,4]),(.31,[98,44,9]),
                             (.52,[157,83,16]),(.82,[230,145,26]),(1.26,[255,213,101])])
        height = .11*ribs-.39*slits-.27*wound-.28*ridge+.17*lines
        shade = 1-.39*wound-.32*ridge-.18*slits+.063*lines+.025*ribs
    # Chalk-white rim and purple, green and blue reflections in the lamellae.
    nacre = ramp(sin(53*r+2*cos(7*a)+2*pigment+mineral*2.7), [
        (-1,[138,160,169]),(-.45,[104,151,154]),(.23,[172,166,164]),
        (.72,[129,135,156]),(1,[195,185,170])])
    color = mix(color*shade[...,None]*.77, nacre*.79, rim)
    line = gauss(s-1.011+.002*mineral,.011)
    color = mix(color, np.array([236,221,184],np.float32), .66*line)
    color = mix(np.array([72,45,33],np.float32),color,top)
    color += (13*pigment+20*mineral+23*fibre+5*grit+16*scars)[...,None]
    color += (55*chalk-28*cracks)[...,None]
    edge = gauss(s-.998,.029)*(.71+.24*sin(7*a)+mineral*.52+fibre*.35)
    glow = glow*(top*(1-rim))[...,None]
    glow += np.clip(edge,0,1)[...,None]*np.array([42,87,95] if fan else [45,142,159],np.float32)
    height *= 1-.84*rim
    height += .44*mineral+.28*fibre+.09*grit-.48*cracks+.29*chalk+.14*scars
    return color, relief(height,.61,.41), glow


def add_shell(asset, fan):
    name = 'Abalone flutes' if fan else 'Amber whorls'
    asset.material(name, .333, shell_maps(fan), .60)
    # Pack extra rows at the turned lip, where its radius is smallest.
    s = np.r_[np.linspace(.0008,.96,77 if fan else 95),
              [.98,.992,1,1.006,1.013,1.020,1.030,1.041,1.053,1.072,1.105,1.15,1.19]]
    a, s = np.meshgrid(np.linspace(-pi,pi,241 if fan else 193),s)
    p = surface(a,s,fan)
    asset.grid(name,p,uv=np.stack((a/(2*pi)+.5,s/1.2),-1))
    add_crust(asset, fan)


def add_crust(asset, fan):
    """Folds of chalk, salt and epiphytes rooted directly in the growth ridges."""
    rng = np.random.default_rng(905)
    material = 'Tide-worn scales'
    asset.material(material,.42)
    rand = rng.uniform
    anchors = []
    if fan:
        for i in range(10):
            for s in np.linspace(.29,.92,9)+rand(-.026,.026,9):
                if rand() > .83:
                    continue
                a = 2*pi*(i/10+.212*np.log1p(48*s**1.47))
                for _ in range(4):
                    a -= bands(a,s,fan)[2]*2*pi/10
                anchors.append((a,s,rand(.67,1.67)*s**.5))
    else:
        for a,s in [(.37,.84),(.69,.85),(1.2,.72),(1.56,.81),(1.84,.85),(2.2,.47),
                    (2.5,.62),(2.86,.79),(3.8,.69),(4.2,.84),(5.07,.59),(5.57,.79),
                    (.14,.40),(1.88,.41),(2.43,.88),(3.4,.33),(-.58,.77),(-.34,.66)]:
            for i in range(rng.integers(3,8)):
                anchors.append((a+rand(-.09,.09),s+rand(-.04,.04),rand(.57,2.12)))
    for a,s,scale in anchors:
        o = surface(a,s,fan)
        da = unit(surface(a+.01,s,fan)-surface(a-.01,s,fan))
        ds = unit(surface(a,s+.002,fan)-surface(a,s-.002,fan))
        n = unit(np.cross(da,ds))
        b = unit(np.cross(n,da))
        skew = da*rand(-.51,.51) + b*rand(-.62,.62)
        t = np.linspace(0,2*pi,10)[None,:]
        h = np.array([-1.12,.18,.72,1.06,1.15])[:,None]
        tip = np.array([1.79,1.46,1.21,.73,.01])[:,None]
        w = tip*(.98+.29*sin(3*t+a*5)+.26*sin(5*t))
        leaf = rand(.37,.73)
        width = (w*cos(t))[...,None]*da + (w*sin(t)*leaf)[...,None]*b
        rise = (h + .32*tip*(sin(3*t)+cos(2*t-3*a)))
        p = o + scale*(width+(rise*rand(.45,1.06))[...,None]*n + h[...,None]*skew)
        hue = ramp(h+.11*sin(t*3), [(-.6,[45,28,21]),(.21,[77,60,37]),
                   (.75,[119,97,66]),(1.06,[189,166,135]),(1.4,[113,95,71])])
        asset.grid(material,p,hue*rand(.66,1.19)*(1+.17*sin(5*t+1))[...,None])
