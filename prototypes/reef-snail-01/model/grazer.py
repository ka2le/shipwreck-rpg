"""Build both reef snails from the same grazing animal in millimetres, Y up."""

from pathlib import Path
import numpy as np
from numpy import pi, sin, cos
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator, CubicSpline
from glb import Asset, unit
from shell import add_shell, smooth, gauss, ramp, noise_source, relief


def skin_maps():
    """Tileable, damp pebble skin with irregular sulci and chalk specks."""
    rng = np.random.default_rng(855)
    size = 1024
    noise = noise_source((size,size), 294)
    yy, xx = np.mgrid[:size,:size]/size
    xx += .0028*noise(38,45) + .0013*noise(122,159)
    yy += .0026*noise(49,38) + .001*noise(135,144)
    n = 4400
    cells = cKDTree(rng.random((n,2)),boxsize=1)
    dist, ids = cells.query(np.stack([xx,yy],-1),k=2)
    margin = (dist[:,:,1]-dist[:,:,0])*70
    fold = 1-np.exp(-2.8*margin)
    lump = rng.normal(0,.14,n)[ids[:,:,0]]
    sand = smooth(.40,1.3,1.12*noise(315,339)+.42*noise(size,size))
    fleck = smooth(.16,.27,lump)*fold
    grain = noise(size,size)
    wrinkles = .65*noise(21,137)+.44*noise(17,241)+.17*noise(47,486)
    pigment = .46*noise(16,28)+.28*noise(55,73)+lump
    lightness = 196+16*pigment+19*wrinkles+24*fold+13*grain+52*fleck+24*sand
    color = np.stack((lightness+15*pigment, lightness,lightness-18*pigment),-1)
    height = 1.12*fold*(1+lump)+.16*wrinkles+.09*grain+.21*sand+.35*fleck
    return color, relief(height,.88,.79), None


def parameters(columns, rows):
    return np.meshgrid(np.linspace(0, 2*pi, columns+1),np.linspace(0,1,rows))


def tex(a, t, around, along):
    return np.stack((a/(2*pi)*around, t*along+.04),-1)


def profile(t, points):
    xs, *coords = np.array(points,float).T
    return PchipInterpolator(xs,np.array(coords),axis=1)(t)


def graze(p, tip=None, siphon=False):
    """Two quadrature shape keys. Keep mouth and heel in contact throughout."""
    x,y,z = p.transpose(2,0,1)
    grip = smooth(0,4,y)
    if siphon:
        t = smooth(24,56,y)
        return (np.stack([1.62*t, .79*t, .35*t],-1), np.stack([.12*t,-.58*t,-1.03*t],-1))
    feed = smooth(42,93,x)
    dx = 1.64*feed
    dy = .53*feed*grip
    dz = .72*feed
    ax = -.59*feed
    ay = -.26*feed*grip
    az = -1.02*feed
    if tip is not None:
        t = smooth(.08,1,tip)
        side = np.sign(z)
        dx += (2.24*side-.9)*t
        dy += 2.64*t
        dz += 1.61*side*t
        ax += 1.97*t
        ay += 1.43*side*t
        az -= .89*side*t
    return np.stack((dx,dy,dz),-1),np.stack((ax,ay,az),-1)


def foot(asset):
    # A deep mantle inside the shell falls into a muscular skirt. The sole
    # rolls underneath and runs flat well inside the scalloped outside edge.
    a,t = parameters(168,34)
    r,h = profile(t,[
        (0,.002,32),(.18,.47,29),(.37,.663,22),(.5,.749,14.4),(.67,.91,7.8),
        (.75,.977,5.6),(.81,1,3.54),(.865,.98,.69),(.93,.88,.022),(1,.006,0)])
    rough = .012*sin(16*a+3.1*r)+.009*cos(29*a+5*r)+.004*sin(47*a-3*r)
    ripples = .021*sin(7*a+.5)+.011*cos(11*a+1.9)+rough
    lifted = gauss(sin(a*4.5-1.6+r*4)+.24*sin(5*a),.38)
    wave = .91*sin(8*a+4.4*r)+.71*cos(13*a+1.) + .42*cos(25*a+4.73*r)
    flank = smooth(.54,.97,r)
    radius = r*(1+ripples+.009*sin(3*a+1.7)+.035*flank*sin(5*a+.82))
    x = -9 + (85+3*cos(a))*radius*cos(a) - 2*flank
    z = 67*radius*sin(a)
    up = smooth(.12,.77,t)*(1-smooth(.83,.946,t))
    y = h+up*(wave*1.25+lifted*(3.25+wave)+.53*sin(45*a+4*r))
    y += 6*gauss(cos(a)-.9,.13)*gauss(r-.8,.17)*smooth(.9,.68,t)
    y = np.maximum(y,.035*smooth(.90,.77,t))
    p = np.stack([x,y,z],-1)
    base = ramp(t+.007*sin(11*a),[
        (0,[22,22,18]),(.28,[44,47,40]),(.46,[54,57,51]),(.64,[64,75,72]),
        (.72,[75,84,81]),(.81,[117,116,94]),(.86,[150,134,106]),(1,[131,117,91])])
    base += (wave*5+5*cos(31*a-2*r)+3*sin(47*a+4*r))[...,None]
    phase = x*.173+z*.015
    anchor = smooth(.17,4.8,y)
    edge = smooth(.21,.72,t)*smooth(.95,.83,t)*anchor
    d1 = np.stack((.93*cos(phase),.95*sin(phase),.87*sin(a)*cos(phase)), -1)
    d2 = np.stack((-.93*sin(phase),.95*cos(phase),-.87*sin(a)*sin(phase)), -1)
    asset.grid('Slate mantle',p,base,tex(a,t,8,.79),motion=(d1*edge[...,None],d2*edge[...,None]),cap=True)


def head(asset):
    a,t = parameters(56,50)
    x,top,bottom,width = profile(t,[
        (0,15,33,8,24),(.22,41,36,5,22),(.39,57,33,.52,18.1),
        (.58,69,25,.58,12.9),(.72,80,17.25,.33,10.2),(.79,84,14.61,.14,9.47),
        (.85,86.2,11.44,.05,8.76),(.91,87.6,7.48,.04,8.17),
        (.96,88.3,1.31,.024,7.92),(.98,88.3,.25,.016,7.01),(1,88.3,.04,.01,.027)])
    # Flatten the contact plane, split the lip and lift the brow above each eye.
    y = (top+bottom)*.5+(top-bottom)*.5*cos(a)
    z = width*sin(a)
    x += 5.37*cos(a)*smooth(.695,.965,t)*smooth(1,.976,t)
    x += 1.33*sin(a*3+.3)**2*smooth(.79,.95,t)*smooth(1,.96,t)
    x -= .49*gauss(z,1.13)*smooth(.79,.94,t)
    y += .52*(sin(4*a+5*t)+.5*sin(7*a))*sin(pi*t)
    y += .83*(1+sin(a*5+1.23))*gauss(t-.955,.037)*smooth(.991,.954,t)
    y = np.maximum(y,.012)
    z += 1.3*smooth(.24,.91,t)
    p = np.stack([x,y,z],-1)
    color = ramp(t+.011*sin(9*a),[(0,[36,39,33]),(.23,[48,54,49]),(.49,[72,80,74]),
            (.65,[87,90,76]),(.74,[127,113,91]),(.89,[163,139,112]),(1,[148,121,90])])
    color *= (1-.27*smooth(0,-1,cos(a)))[...,None]
    head_uv = tex(a,t,1,1.32)
    head_uv[...,0] += .041*sin(t*8)
    asset.grid('Slate mantle',p,color,head_uv,motion=graze(p))


def tube_frame(points, t):
    curve = CubicSpline(np.linspace(0,1,len(points)),np.array(points),axis=0)
    axis = unit(curve(t,1))
    across = unit(np.cross(axis,[1,0,0]))
    side = unit(np.cross(axis,across))
    return curve(t), across, side


def feeler(asset, side):
    a,t = parameters(20,25)
    path = [(77,12,side*5+1.16),(79,15.1,side*10+1.21),
            (79.6,18.9,side*16+1.29),(79,21.6,side*22+1.3),(76+side*2,21.61+side*.42,side*29+1.4)]
    p,b,c = tube_frame(path,t)
    rad, = profile(t,[(0,4.7),(.18,2.68),(.47,1.49),(.77,.95),(.91,.82),(.958,.94),(1,.058)])
    rad *= 1+.028*sin(58*pi*t)
    p += rad[...,None]*(cos(a)[...,None]*b+sin(a)[...,None]*c)
    color = ramp(t,[(0,[116,98,73]),(.18,[157,140,110]),(.4,[106,126,118]),
                    (.68,[93,114,106]),(.94,[139,138,111]),(1,[186,161,134])])
    asset.grid('Slate mantle',p,color,tex(a,t,1,.62),motion=graze(p,t))
    # A tiny wet cornea in a raised saddle, at the base rather than the tip.
    for outer in [True,False]:
        a,t = parameters(20,13)
        b = (t-.5)*pi*.999
        n = np.stack((cos(a)*cos(b),sin(b),sin(a)*cos(b)),-1)
        p = np.array([82.64,10.1,side*8.46+1.24])+n*[1.85,1.61,1.57] if outer else \
            np.array([83.46,10.43,side*9.05+1.24])+n*[1.02,.92,.99]
        asset.grid('Eye sockets' if outer else 'Corneas', p, np.array([105,80,52] if outer else [12,16,19]),
                   flip=True, motion=graze(p))


def siphon(asset):
    a,t = parameters(32,38)
    k,r = profile(t,[(0,0,7.5),(.38,.57,5.43),(.64,.968,4.75),(.68,1,4.65),
                      (.72,1.012,4.26),(.76,1,3.76),(.81,.928,3.68),(1,.35,3.44)])
    p,b,c = tube_frame([(34,18,-13),(58,21,-21),(64,31,-29),(63,43,-34),(63,53,-33)],k)
    r *= 1+.014*sin(28*pi*k+.7*cos(a))+.013*cos(3*a)
    p += r[...,None]*(cos(a)[...,None]*b+sin(a)[...,None]*c)
    color = ramp(t,[(0,[53,51,43]),(.28,[66,81,69]),(.54,[112,124,94]),(.66,[137,149,115]),
                  (.705,[183,176,145]),(.74,[147,138,102]),(.81,[60,61,44]),(.94,[18,15,13])])
    color += (5*sin(28*pi*k+.7*cos(a)))[...,None]
    asset.grid('Slate mantle',p,color,tex(a,t,1,.84),motion=graze(p,siphon=True))


def build(fan, skin):
    asset = Asset('Turquoise fan' if fan else 'Amber spiral')
    add_shell(asset,fan)
    asset.material('Slate mantle',.30,skin,.71)
    asset.material('Eye sockets',.362)
    asset.material('Corneas',.145)
    foot(asset)
    head(asset)
    for side in (-1,1):
        feeler(asset,side)
    siphon(asset)
    output = 'reef-snail-turquoise.glb' if fan else 'reef-snail.glb'
    asset.export(Path(__file__).with_name(output))


if __name__ == '__main__':
    skin = skin_maps()
    for fan in (False,True):
        build(fan,skin)
