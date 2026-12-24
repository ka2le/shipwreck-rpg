"""Sculpt the features of the muzzle and the paired mineral dishes."""
import numpy as np
from mesh import (X,Y,Z,tau,mesh,unit,col,norm,dot,smooth,mix,grid,patch,ball,tube,
                  material,rng)
from sculpt_ox import sides
from coat_ox import lock, noise, textured

eye = np.array([18.8,115.9,141.5])


def face(s,k):
    # Reflective globes focus across the muzzle. Rings of ochre surround
    # a slightly elongated dark pupil. Both eyelids overlap in a blink.
    center = eye*[s,1,1]
    normal = unit([s*.61,.037,.83])
    right = unit(np.cross(Y,normal))
    up = np.cross(normal,right)
    a = np.arange(30)[None,:]*tau/30
    ca,sa = np.cos(a),np.sin(a)
    direction = col(ca)*right+col(sa)*up
    ball('Glaze','Skull',center,5.04,[46,26,17],sides=18,rows=10)
    r = np.array([.002,.31,.39,.42,.49,.59,.65,.76])[:,None]
    v = r*(1-.24*sa**2*smooth(.67,.4,r))
    n = unit(col(v)*direction+col(np.sqrt(1-v*v))*normal-.225*s*right)
    iris = mix([11,8,7],[136,70,23],smooth(.39,.5,r)*smooth(.73,.58,r))
    iris = iris*col(.94-.43*sa+.12*np.sin(17*a)+.11*np.cos(11*a))
    patch('Glaze','Skull',center+5.17*n,iris,n,n)
    for dx,dy,r in [(-.26,.24,.53),(.22,.31,.18)]:
        ball('Reflections','Skull',center+5.17*unit(normal+right*(dx-.225*s)+up*dy),r*.81,
             [218,242,241],rows=5,sides=7)
    a = np.linspace(0,np.pi,19)[None,:]
    for h in [-1,1]:
        pivot = 'Lid'+k if h>0 else 'Skull'
        radii,fade = np.array([[1.03,0],[1.13,.03],[1.18,.19],[1.24,.39],
                               [1.32,.56],[1.38,.8],[1.48,1.08]]).T[:,:,None]
        lat = np.sin(a)*((.52 if h>0 else .44)+fade*.93)+np.cos(a)*s*h*.05
        lon = np.cos(a)*(1.08+.71*fade)
        n = col(np.sin(lon)*np.cos(lat))*right+col(h*np.sin(lat))*up+col(np.cos(lon)*np.cos(lat))*normal
        c = mix([46,21,15],[149,102,64],smooth(.1,.98,fade))
        c = c*col(.7+.24*np.sin(a)) + col(26*np.exp(-((fade-.2)/.085)**2))
        patch('Ear',pivot,center+col(radii*5.04)*n,c,n,loop=False)
        path = center+5.42*n[0]
        tube('Whetstone',pivot,np.column_stack((path,.24+.17*np.sin(a[0]))),
             [52,24,16],sides=5,rows=13)
    # A flared teardrop and rolled fleshy edge to the nares.
    c = [s*10.4,84,159.2]
    axis = unit([s*.45,.09,1])
    right = unit(np.cross(Y,axis))
    a = np.arange(26)[None,:]*tau/26
    radius,depth = np.array([[.01,-3],[.42,-2],[.62,.21],[.81,1.6],[1,2.4],
                             [1.24,2.13],[1.57,.82],[1.94,-4.8]]).T[:,:,None]
    dx = np.cos(a)*3.83*radius*(1+.14*np.sin(a))
    dy = np.sin(a)*4.34*radius+s*.53*dx-.065*dx**2
    p = c+col(dx)*right+col(dy)*Y+col(depth-.05*dx**2)*axis
    tint = mix([26,13,9],[211,178,132],smooth(.47,1.35,radius)+.12*np.sin(a))
    uv = np.stack(np.broadcast_arrays(a/tau,radius/3),-1)
    patch('Leather','Nose'+k,p,tint,axis,uv=uv)
    for j in range(14):
        y = rng.uniform(71,81)
        tube('Ear','Skull',[[s*12,y,152,.104],[s*18,y-2,156,.079],
                           [s*rng.uniform(21,27),y-rng.uniform(5,13),159,.008]],
             [214,188,144],rows=5,sides=3)
    tube('Whetstone','Skull',[[0,73.4,156,.84],[s*9,73.4,156,.77],
         [s*14,75,151,.47],[s*17,80,143,.2]],[75,46,34],sides=7,rows=14)


def anatomy(legs):
    for s,k in sides:
        face(s,k)
        # Velvet leaf tucked immediately behind the horn base.
        bone = 'Ear'+k
        t = np.linspace(0,1,12)[:,None]
        a = np.arange(16)[None,:]*tau/16
        shape = .012+np.sin(t*np.pi)**.72
        p = np.stack(np.broadcast_arrays(
            s*(25+28*t)+0*a,119-17*t*t+10*shape*np.cos(a),
            106-11*t+4.5*shape*np.sin(a)-5*shape*np.maximum(0,np.sin(a))**2),-1)
        c = mix([125,107,74],[120,66,45],np.maximum(0,np.sin(a))*shape)
        patch('Ear',bone,p,c,Z)
        for _ in range(19):
            v = rng.uniform(-1,1)
            tint = np.array([166,141,96])*rng.uniform(.76,1.23)
            lock(bone,[[s*27,118+v*5,106,4],[s*40,114+v*10,104,4.7],
                       [s*48,106+v*8,100,4],[s*rng.uniform(52,56),rng.uniform(91,98)+v*9,98,2]],tint,[s*.5,0,.8])
        for leg,path in legs.items():
            x,_,z = path[-1]
            for half in [-1,1]:
                a = np.arange(16)[None,:]*tau/16
                # Two toes, worn at the outside and stained on their digging edges.
                h,r = np.array([[0,.05],[0,.91],[1.3,1],[4.4,.986],[9,.91],
                                [12,.76],[15,.69],[16,.58]]).T[:,:,None]
                along = r*np.sin(a)
                across = r*np.cos(a)
                p = np.stack(np.broadcast_arrays(
                    s*x+half*(6.47+across*6.13+along*.91),
                    h*(1-.18*along),z+8.5-.44*h+along*(17 if leg=='Fore' else 14)),-1)
                n = np.stack(np.broadcast_arrays(half*np.cos(a),.25+0*h,np.sin(a)),-1)
                c = mix([57,40,27],[165,133,91],.78*smooth(0,12,h)+.14*np.sin(h+6*a))
                uv = np.stack(np.broadcast_arrays(a/tau,h/19),-1)
                patch('Scutes',leg+'Hoof'+k,p,c,n,uv=uv)
                ball('Whetstone',leg+'Hoof'+k,[s*x+half*5,11,z-8],
                     [2.4,4.1,3.2],[78,57,46],rows=5,sides=7)


def horn():
    # Ivory ridges are chipped and algae-darkened in the sheltered grooves.
    grain = noise((6,.7))*.55+noise(.52)*.44+noise(4)*.5
    grain += .72*noise((1,9))+.46*noise(17)
    textured('Mineral horn',.49,214+26*grain,grain,.51)
    for s,k in sides:
        # Curl continuously from the underside up to the enamel rim and
        # back down into the cavity. The front notch is the overflow lip.
        # Radius, elevation, band colour, connection to the temple.
        rows = np.array([
            [.001,104,67,0],[.27,104,86,0],[.54,106,114,.06],[.71,109,131,.33],
            [.84,113,109,.72],[.93,118,148,.94],[.976,124,111,1],
            [.995,129,130,.92],[1,133,166,.8],[.994,137,156,.68],
            [.978,139,220,.53],[.947,139,238,.33],[.926,137.8,202,.13],
            [.915,136,135,.04],[.908,134,84,0],[.894,131.8,98,0],
            [.88,129,133,0],[.858,126,108,0],[.826,123,169,0],
            [.778,120,128,0],[.71,117,95,0],[.57,114,86,0],[.38,112,113,0],
            [.19,111,96,0],[.001,111,74,0]
        ])
        r,y,light,base = rows.T[:,:,None]
        a = np.linspace(0,tau,89)[None,:]
        ca,sa = np.cos(a),np.sin(a)
        hinge = np.maximum(0,-ca)**8
        ripple = (.017*np.sin(3*a+.42*s)+.018*np.sin(7*a+.91*s)+.008*np.sin(19*a+.24*s))
        chip = (np.sin(29*a+1.6*s)+.63*np.cos(37*a+s))*.48
        shape = r*(1+ripple+.008*chip)
        notch = 2*np.maximum(0,sa)**9
        # Inside wall and dynamic liquid share this displaced elliptical rim.
        x = 93+48*ca*shape
        z = 133+43*sa*shape
        height = y-smooth(112,139,y)*(8.5*sa+notch+1.8*ca-chip)
        weight = base*hinge
        x -= 30*weight
        z -= 17*weight
        height += weight*11
        p = np.stack([s*x,height,z],-1)
        stain = .16*np.sin(a*14+.02*y)+.083*np.sin(27*a+s)+.091*np.sin(41*a+.17*y)
        pale = smooth(110,229,light)
        dye = mix([1,.76,.49],[1,.91,.76],pale)
        c = dye*col(light*(1+stain+.066*chip))
        c = mix(c,[68,67,35],.69*smooth(123,115,height)*smooth(17,21,np.arange(len(y))[:,None]))
        uv = np.stack(np.broadcast_arrays(a/tau*6,np.linspace(0,1.9,len(r))[:,None]),-1)
        # Oriented faces. The long inner surface faces the sky.
        out = np.broadcast_to(np.array([0,-1,0]),p.shape).copy()
        out[11:] = [0,1,0]
        patch('Mineral horn','Skull',p,c,out,uv=uv,loop=False)
        # Heavily ridged root knits into the dish beneath the eroded lip.
        t = np.linspace(0,1,26)[:,None]
        a = np.linspace(0,tau,34)[None,:]
        ca,sa = np.cos(a),np.sin(a)
        rings = np.sin(45*t+1.24*np.sin(4*a)+.49*np.sin(7*a))
        ridge = (1+.025*rings+.011*np.sin(23*a))
        x = s*(22+43*t+2.6*sa)
        y = 131-15.5*t+ridge*(15.1-9.2*t+2.2*t*t)*ca
        z = 117+14*t+ridge*(16.1-9*t+16*t*t)*sa
        p = np.stack(np.broadcast_arrays(x,y,z),-1)
        tint = mix([93,69,41],[198,165,114],.37+.18*rings+.24*np.sin(8*a+.18*rings)+.12*ca)
        uv = np.stack(np.broadcast_arrays(t*1.41,a/tau*2),-1)
        out = np.stack([0*ca,ca,sa],-1)
        patch('Mineral horn','Skull',p,tint,np.broadcast_to(out,p.shape),uv=uv,loop=False)
