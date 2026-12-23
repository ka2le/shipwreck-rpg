"""Fleshy ear shells, wet facial details and the two rows of gripping discs."""
import numpy as np
from scipy.spatial import cKDTree
from anatomy import limbs, section
from geometry import X, Y, Z, ball, circles, col, dot, material, mix, patch, rng, smooth, tube, unit

skin = material('Soft tissue', .54, both=True)
wet = material('Nose and lids', .36)
cornea = material('Cornea', .18)
highlight = material('Catchlight', .22, emission=[.18,.24,.31])
bristle = material('Tactile whiskers', .51)
pad = material('Suction rims', .42, both=True)


def eye(side):
    # The upper lid rides lower towards the snout over a small, dark globe.
    c = [section(451)[0]+side*63, 176, 451]
    out = unit(np.array([side*.87,.24,.47]))
    across = unit(np.cross(out, Y))*side
    up = unit(np.cross(across, out))*side
    basis = [across,up,out]
    def pigment(n):
        x,y,z = n.transpose(2,0,1)
        ring = smooth(.44,.67,z)*smooth(.91,.82,z)
        iris = (.86+.13*np.sin(23*np.arctan2(y,x))-.21*y)*ring
        return mix([9,8,7],[56,36,19],iris)
    ball(cornea, c, [12.4,11.9,12.4], pigment, basis, 40, 26)
    a = circles(48)
    dx,dy = np.cos(a), np.sin(a)
    direction = col(dx)*across+col(dy-.15*dx)*up
    points, colors = [],[]
    for w,h,l,c0 in [
        (10.4,8.7,5.2,[29,16,15]),(11.5,9.3,7.8,[56,35,27]),
        (12.9,10.6,7.0,[89,59,46]),(14,11.6,4.6,[47,30,27]),
        (16,13.4,3.8,[75,51,42]),(20,16.3,1,[100,70,53]),
        (24,20.0,-7,[73,50,37]),(22,18,-16,[65,45,34]),
    ]:
        points.append(c+col(w*dx)*across+col(h*(dy-.14*dx))*up+col(l+1.6*dy)*out)
        colors.append(col(.79-.08*dy)*c0)
    patch(skin, np.array(points), np.array(colors), np.broadcast_to(out,np.shape(points)))
    # A muted reflection of the sky remains legible even in a viewer
    # without image-based lighting.
    for du,dv,w,h in [(-.22,.47,1.75,1.0),(.035,.43,.54,.43)]:
        n = unit(du*across+dv*up+out)
        tangent = unit(np.cross(n, up))
        ball(highlight, c+n*12.23, [w,h,.22], [154,178,201],
             [tangent,np.cross(tangent,n),n], 12, 8)


def ear(side):
    # One cupped pinna folds back into the crown. The lip rolls all the
    # way over the rim into a darker, recessed concha.
    root = np.array([22+side*101, 196, 354] if side<0 else [131,198,337])
    out = unit(np.array([side*.91, .21, .34]))
    up = unit(np.array([side*.21, .94,-.32]))
    across = unit(np.cross(up,out))*side
    a = circles(56)
    x,y = np.cos(a),np.sin(a)
    x *= (1+.15*y-.05*x)
    y += .14*x
    center = root+9*up+4*out
    pts,colors = [],[]
    for r,depth,pigment in [
        (.005,-17,[75,46,36]),(.48,-14,[78,51,39]),(.87,-7,[85,59,44]),
        (.99,-1,[108,73,53]),(1,4,[132,89,61]),(.98,8,[162,112,77]),
        (.945,10,[193,136,95]),(.89,10,[181,124,86]),(.85,8,[132,87,64]),
        (.84,6,[112,72,54]),(.85,3,[89,56,42]),(.80,0,[109,69,55]),
        (.73,-1,[125,78,61]),(.62,-1,[133,83,65]),(.52,-1.7,[123,76,58]),
        (.44,-1,[92,55,42]),(.36,1,[105,63,46]),(.28,-1,[83,50,37]),
        (.17,-6,[53,30,25]),(.05,-8,[31,19,17]),(.001,-8,[30,19,17])
    ]:
        fold = r**2*(10*y*y+2*x*y+2*np.sin(3*a)) + 6*r*x
        p = center + col(23*r*x)*across + col(28*r*y)*up + col(depth+fold)*out
        p += col(r*r*smooth(.12,.96,y)*10)*(-up+out)
        colors.append(col(.62+.19*y*r+rng.normal(0,.044,len(a)))*pigment)
        pts.append(p)
    patch(skin, np.array(pts), np.array(colors), np.broadcast_to(out,np.shape(pts)))
    tube(skin,[np.r_[center-6*up-12*across,2.1],np.r_[center-6*up-7*across+6*out,3.8],
               np.r_[center-5*up+1*across+5*out,2.4],np.r_[center-7*up+7*across,1.0]],
         [78,54,39],16,8)


def snout():
    # Shape the nasal leather around the nostril dimples.
    a,b = circles(76)[None,:],np.linspace(-1.567,1.567,46)[:,None]
    x,y,z = np.broadcast_arrays(np.cos(a)*np.cos(b), np.sin(b), np.sin(a)*np.cos(b))
    lip = np.sqrt(((abs(x)-.54)/.21)**2+((y-.01-.32*abs(x))/.18)**2)
    pit = smooth(1.09,.57,lip)*smooth(.04,.5,z)
    ridge = np.exp(-((lip-1.08)/.32)**2)*smooth(.06,.6,z)
    grain = rng.normal(0,.065,x.shape)
    shape = np.stack((x*(1+.18*y),y,z-.11*abs(x)+.11*y),-1)
    p = [1,119,555] + shape*[20.4,17.4,18.7]+col(grain+.7*ridge-4*pit)*shape
    color = mix([86,46,34],[154,96,72],.55+.47*y+grain+.17*ridge)
    color = mix(color,[37,18,16],pit)
    patch(wet, p, color, shape)


def whiskers(side):
    # Offset the follicles in three loose rows across the padded muzzle.
    for i in range(24):
        u = (i+rng.random())/24
        rise = -.57 + 1.68*u
        reach = rng.uniform(114,173)*(1-.24*abs(u-.42))
        z = rng.uniform(509,549)
        y = 116+rise*19+rng.normal(0,4)
        x = section(z)[0]+side*(36-.18*max(0,z-535))
        root = np.array([x,y,z])
        direction = unit(np.array([side*(.79-.32*u),rise,rng.uniform(-.36,.74)+.18*u]))
        bend = np.array([side*.11,-.24,.02])*reach
        # Brush the hide with a soft curl instead of crossing through it.
        bend[1] = max(bend[1], 6 - y - direction[1]*reach)
        rows = [np.r_[root+reach*t*direction+t*t*bend, w] for t,w in
                [(0,.62),(.22,.585),(.52,.46),(.80,.31),(1,.064)]]
        tint = rng.uniform(.84,1.08)
        tube(bristle,rows,lambda t: mix([105,72,50],[238,218,180],smooth(.0,.56,t))*tint,18,5)
    for i in range(4):
        base = np.array([14+side*48,195,441+i*8])
        end = base+np.array([side*rng.uniform(32,61),rng.uniform(48,85),rng.uniform(-20,17)])
        tube(bristle,[np.r_[base,.44],np.r_[(base+end)/2+[0,7,0],.30],np.r_[end,.05]],
             [177,141,104],12,5)


def suction(p, normals):
    tree = cKDTree(p)
    for index,limb in enumerate(limbs):
        t = .49 if index<2 else .56
        while t<.981:
            radius = np.clip(limb.curve(t)[3]*.214,2.2,9.9)
            step = 2.40*radius/limb.length
            for sign in (-1,1):
                at = min(.984,t + sign*step*.11)
                center,u,v,along,w,h = limb.frame(at)
                width = radius*rng.uniform(.91,1.01)
                point = center - h*.951*v + sign*.31*w*u
                point[1] = max(.65,point[1])
                # Project the saddle of the disc onto the smoothed arm.
                for _ in range(3):
                    d,j = tree.query(point, 12)
                    weights = 1/(.4+d*d)
                    n = unit(np.average(normals[j], axis=0, weights=weights))
                    point += n*np.average(dot(p[j]-point,n),weights=weights)
                disc(point, n, along, width)
            t += step


def disc(p, n, along, r):
    # At contact the wall compresses and the lip spreads to a flat seal.
    across = unit(np.cross(n,along))
    along = unit(np.cross(across,n))
    a = circles(14)
    d = col(np.cos(a))*along + col(1.04*np.sin(a))*across
    pts,colors = [],[]
    for scale, depth, pigment in [
        (.79,-.56,[123,77,49]),(1.01,.22,[159,106,65]),
        (.99,.47,[201,153,98]),(.81,.59,[234,196,146]),
        (.56,.57,[230,194,141]),(.43,.44,[151,104,68]),
        (.37,.23,[86,56,35]),(.01,.13,[68,43,29])
    ]:
        q = p+r*(scale*d+depth*n)
        pressure = smooth(.1,.55,depth)
        q[:,1] = np.maximum(0,q[:,1])+(1-pressure)*smooth(2.,0,q[:,1])*.36
        pts.append(q)
        colors.append(np.broadcast_to(pigment,q.shape))
    # Keep a finite normal when a whole row lies on the contact plane.
    ns = np.asarray([unit(d*radial+n*axial) for radial,axial in
                     [(1,0),(1,.1),(.8,.67),(.31,.97),(-.47,.90),(-.94,.39),(-.7,.76),(0,1)]])
    patch(pad, np.array(pts), np.array(colors), ns, ns)


def detail(p,n):
    suction(p,n)
    for side in (-1,1):
        ear(side)
        eye(side)
        whiskers(side)
    snout()
