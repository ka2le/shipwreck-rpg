"""Perioral muscle, hinged walnut scutes, grasping incisors and the crop."""
import numpy as np
from sculpt_ox import sides,eye,eye_r,mouth
from mesh import (X,Y,Z,tau,unit,dot,curve,smooth,col,norm,mix,joints,
                  ball,tube,patch,grid,mesh,rng)


def eyes(s,side):
    center = eye*[s,1,1]
    normal = unit([s*.62,.06,.86])
    right = unit(np.cross(Y,normal))
    up = np.cross(normal,right)
    a = np.arange(24)[None,:]*tau/24
    ca, sa = np.cos(a), np.sin(a)
    direction = col(ca)*right+col(sa)*up
    ball('Glaze','Poll',center,eye_r,[48,24,16],sides=18,rows=10)
    r = np.array([.002,.32,.38,.43,.48,.61,.66,.76])[:,None]
    n = col(r)*direction+col(np.sqrt(1-r*r))*normal
    iris = mix([11,8,7],[170,88,21],smooth(.34,.44,r)*smooth(.72,.58,r))
    iris = iris*col(.9-.31*sa+.11*np.sin(17*a)+.06*np.cos(11*a))
    patch('Glaze','Poll',center+eye_r*1.025*n,iris,n,n)
    for dx,dy,r in [(-.26,.27,.54),(.22,.31,.16)]:
        ball('Reflections','Poll',center+eye_r*1.03*unit(normal+right*dx+up*dy),r,
             [218,242,241],rows=5,sides=7)
    a = np.linspace(0,np.pi,19)[None,:]
    for h in [-1,1]:
        upper = h>0
        # The upper lid swings about a transverse axis. Vary aperture to
        # meet the lower lid at both corners, like a resting bovine eye.
        radii,fade = np.array([[1.03,0],[1.13,.03],[1.18,.19],[1.24,.39],
                               [1.32,.56],[1.38,.8],[1.48,1.08]]).T[:,:,None]
        lat = np.sin(a)*((.41 if upper else .52)+fade*.93)+np.cos(a)*s*h*.05
        lon = np.cos(a)*(1.08+.71*fade)
        n = col(np.sin(lon)*np.cos(lat))*right+col(h*np.sin(lat))*up+col(np.cos(lon)*np.cos(lat))*normal
        c = mix([46,21,15],[152,89,55],smooth(.1,.98,fade))
        c = c*col(.7+.24*np.sin(a)) + col(26*np.exp(-((fade-.2)/.085)**2))
        patch('Ear','Lid'+side if upper else 'Poll',center+col(radii*eye_r)*n,c,n,loop=False)
        path = center+eye_r*1.083*n[0]
        tube('Whetstone','Lid'+side if upper else 'Poll',
             np.column_stack((path,.27+.16*np.sin(a[0]))),[60,32,20],sides=5,rows=13)
    # Thick folded nose rim, soft enough to seal against sawdust.
    c = np.array([s*10.4,129,161.5])
    axis = unit([s*.47,0,1])
    right = unit(np.cross(Y,axis))
    a = np.arange(24)[None,:]*tau/24
    radius, depth = np.array([[.01,.92],[.54,.93],[.84,1.14],[1,1.65],[1.19,1.88],
                              [1.44,.95],[1.76,-.7],[1.88,-4.8]]).T[:,:,None]
    dx = np.cos(a)*4.12*radius
    dy = np.sin(a)*2.59*radius+s*.56*dx-.065*dx**2
    p = c+col(dx)*right+col(dy)*Y+col(depth-.05*dx**2)*axis
    tint = mix([16,9,10],[121,79,58],smooth(.7,1.7,radius)+.12*np.sin(a))
    uv = np.stack(np.broadcast_arrays(a/tau,radius/3),-1)
    patch('Leather','Nostril'+side,p,tint,axis,uv=uv)
    for k in range(10):
        p = [s*rng.uniform(12,17),rng.uniform(120,126),rng.uniform(148,154)]
        tube('Ear','Poll',[p+[.155],[s*20,p[1],157,.096],
                           [s*rng.uniform(23,33),p[1]-rng.uniform(0,5),161,.015]],
             [196,143,94],rows=5,sides=3)


def annulus(bone,profile,teeth,tint,finish='Whetstone'):
    a = np.arange(teeth*4)[None,:]*tau/(teeth*4)
    r,z = np.array(profile).T[:,:,None]
    lobe = np.cos(a*teeth-r*.29)
    ripple = .5+.5*lobe
    p = mouth+np.stack([(r+.33*ripple)*np.cos(a),(r+.33*ripple)*np.sin(a),
                        z+.79*ripple],-1)
    c = mix([39,18,16],tint,.1+.77*ripple)
    c *= col(.41+.59*smooth(z.min(),z.max(),z))
    patch(finish,bone,p,c,Z)


def crop():
    # Black oesophagus, two rings of independently mobile tooth files,
    # and a pleated lip. The radial teeth on the outer row point inwards.
    ball('Ear','Poll',mouth-Z*8,[17.6,17,1.8],[16,8,11],sides=24,rows=6)
    annulus('Gullet',[(2.5,-8),(3,-3),(6,-.9),(8,-1.7),(9,-5)],25,[157,89,48])
    annulus('Baleen',[(7,-3.8),(8,-.4),(10,1.6),(12,1.4),(14,-.3),(14.8,-4)],31,[154,85,49])
    annulus('Poll',[(13.5,-4),(14.4,1),(15.3,1.8),(16,1.3),(16.4,.4),
                    (17.2,1.7),(18,1.6),(19,.5),(20,-1.8),(20.5,-6)],37,[125,58,40],'Ear')
    for radius,count,bone,depth in [(11,29,'Baleen',1.64),(6.1,23,'Gullet',-.7)]:
        for i in range(count):
            angle = i*tau/count
            radial = np.array([np.cos(angle),np.sin(angle),0])
            axis = unit(np.cross(Z,radial))
            centre = mouth+radius*radial+depth*Z
            # Chipped, split crown of each of the grinding teeth.
            t = np.linspace(0,1,5)[:,None]
            a = np.arange(7)[None,:]*tau/7
            scale = (.2+.8*np.sin(np.pi*t)**.48)*(radius/11)**.45
            p = centre + col((.45-t)*4.6)*radial+col(np.cos(a)*scale*(1.06-.33*t)+t*.54)*axis
            p += col(np.sin(a)*scale*1.12+1.6*t*t-.47)*Z
            c = mix([59,30,18],[189,134,79],(.91*t+.28*np.sin(a))*rng.uniform(.73,1.1))
            patch('Whetstone',bone,p,c,p-centre)
    for s,side in sides:
        # Each inner hook turns on its own tendon. Slight lateral stagger
        # lets them pass one another as they rake strips towards the crop.
        bone = 'Hook'+side
        path = [[3.2,14,147,4.2],[3,15,154,4.4],[2.5,14,158,3.54]]
        tube('Ear',bone,np.array(path)*[s,s,1,1]+[0,100,0,0],
             lambda t:mix([97,48,31],[176,96,59],t),sides=11,rows=7)
        path = [[2.74,14,156,3.58],[3,13,163,3.14],[3.3,10,169,2.38],[2.84,5,171,1.47],[2.25,1.2,169,.29]]
        tube('Whetstone',bone,np.array(path)*[s,s,1,1]+[0,100,0,0],
             lambda t:mix([130,77,34],[254,215,145],t**.63),sides=11,rows=12)


def arm(s,side,h,row):
    key = row+side
    root = 'Root'+key
    knuckle = 'Knuckle'+key
    turn = np.array([s,h,1,1])
    # Stretching cheek gusset between the lip and both mouth limbs.
    u = np.linspace(0,1,10)[:,None]
    a = np.linspace(-.75,1.04,16)[None,:]
    membr = np.cos(14*a+.57*u)
    p = np.stack([s*(17*np.cos(a)+u*(12+4*np.sin(a))),
                  100+h*(16*np.sin(a)+2+u*(8+3*np.sin(a))),
                  145+1.23*membr+u*(4*np.sin(a)-3)],-1)
    c = mix([69,29,25],[181,92,69],.31+.41*u+.14*membr)
    # Interpolate the moving border into the fixed lip.
    w = np.broadcast_to(smooth(0,.94,u),p.shape[:2]).ravel()
    j = np.tile([list(joints).index('Poll'),list(joints).index(root),0,0],(w.size,1))
    mesh('Ear',(j,np.stack([1-w,w,w*0,w*0],-1)),p,grid(*p.shape[:2],False),c,out=Z)

    def form(bone, knots, rows, scales=False):
        spline = curve(np.array(knots)*turn+[0,100,0,0])

        def surface(t,a,offset=0):
            q = spline(t)
            v = unit(spline(t,1)[...,:3])
            side = unit(np.cross(v,Y))*s
            up = unit(np.cross(side,v))*h*s
            radial = col(np.cos(a))*side+col(np.sin(a))*up
            r = q[...,3]
            if not scales:
                r = r*(1+.075*np.sin(38*t+.54*np.sin(3*a)))
            p = q[...,:3]+col(r+offset)*radial
            return p,radial

        t = np.linspace(0,1,rows)[:,None]
        a = np.arange(16)[None,:]*tau/16
        p,n = surface(t,a)
        uv = np.stack(np.broadcast_arrays(t*1.7,a/tau),-1)
        if scales:
            c = mix([64,40,31],[249,191,99],smooth(.59,1,t)**1.43)
            c = c*col(.84+.12*np.sin(a)+.11*np.sin(29*a+4*t))
            patch('Scutes',bone,p,c,n,uv=uv)
        else:
            c = mix([94,44,32],[215,128,95],.58+.35*np.sin(38*t+.54*np.sin(3*a)))
            c *= col(.92-.39*t)
            patch('Leather',bone,p,c,n,uv=uv)
            return
        # Overlapping angular scales. Each grows a worn raised lip and
        # tapers down to the next one toward the business end of the claw.
        for band in range(4):
            for sector in range(6):
                u = np.array([0,.17,.72,.96,1])[:,None]
                v = np.linspace(-1,1,5)[None,:]
                centre = sector*tau/6 + band*.41
                t = .015+band*.157+u*(.29-.092*abs(v)**2+.021*np.sin(centre*11))
                a = centre+.557*v+.22*t
                d = .91+.35*u-.69*v*v-.96*(u==1)
                p,n = surface(t,a,d)
                c = mix([55,36,29],[156,101,55],.58*(abs(v)==1)+.57*(u>.83)+.19*band/4)
                c *= rng.uniform(.86,1.27)
                uv = np.stack(np.broadcast_arrays(.7*t,a/tau),-1)
                patch('Scutes',bone,p,c,n,loop=False,uv=uv)

    form(root,[[24,14.4,133,10.8],[30,18,141,11.3],[34.6,21,154,8.5],[36,23,165,7.3]],30)
    ball('Whetstone',root,[s*36,100+h*23,162],[8.35,8.4,8.3],[62,38,27],sides=10,rows=7)
    form(knuckle,[[36,23,159.7,7.6],[36,23.4,165,8.8],[32,24.3,175,8.5],
                   [22,23,183,6.53],[10,17,185,3.92],[3,10,183,.22]],19,True)


def face():
    crop()
    for s,side in sides:
        eyes(s,side)
        for h,row in [(-1,'Low'),(1,'High')]:
            arm(s,side,h,row)
