"""Paired irises, micro-lids, a wet split nose and pleated sensory sails."""
import numpy as np
from PIL import Image
from mesh import (Y,tau,unit,col,smooth,mix,rng,maps,
                  ball,tube,patch,material)
from sculpt import head, B, eyes


def iris_texture():
    y,x = np.mgrid[-1:1:512j,-1:1:512j]
    r = np.hypot(x,y)
    a = np.arctan2(y,x) + .019*np.sin(14*r+4*x)
    rays = .14*np.sin(157*a+.85*np.sin(53*a))+.16*np.cos(a*48+r*4)+.09*np.cos(246*a+r*3)
    rays += .06*rng.normal(size=x.shape)
    light = (.69+.51*y+rays)*(.47+.53*smooth(.98,.73,r))
    amber = mix([120,56,14],[232,133,19],.5+.45*np.cos(6.6*r+3))*col(light)
    amber = mix(amber,[19,10,5],smooth(.81,1,r))
    amber = mix(amber,[10,6,6],smooth(.46,.41,r))
    amber += col(.19*smooth(-.04,-.76,y))*[152,177,214]
    maps['Iris'] = Image.fromarray(np.uint8(np.clip(amber,0,255)))


def look(s, c, r, angle):
    # Outer pair sits further around the face. Both large eyes track the coin.
    center = head([s*c[0],*c[1:]])
    axis = np.array([s*np.sin(angle),.05,np.cos(angle)])@B
    axis = unit(axis)
    forward = unit(.76*axis + .24*unit([.78,-.2,1]))
    across = unit(np.cross(Y,forward))
    up = np.cross(forward,across)
    a = np.arange(32)*tau/32
    ball('Sclera','Head',center,r,[35,17,12],sides=24,rows=13)
    rho = np.linspace(.001,.812,10)[:,None]
    radial = col(np.cos(a))*across + col(np.sin(a))*up
    n = col(rho)*radial + col(np.sqrt(1-rho*rho))*forward
    uv = .5 + col(rho/.812)*np.column_stack([np.cos(a),-np.sin(a)])*.495
    patch('Amber','Head',center+r*1.014*n,[255]*3,n,n,uv=uv)
    for dx,dy,size in [(-.28,.41,.105),(.22,.49,.038)]:
        sun = unit(forward + across*dx + up*dy)
        ball('Gleam','Head',center+sun*r*1.012,r*size,[252,244,215],sides=8,rows=6)
    # Thick, fleshy upper rim and fine tear line all the way around the socket.
    side = unit(np.cross(Y,axis))
    vertical = np.cross(axis,side)
    rings = np.array([[.824,.59],[.89,.61],[.994,.59],[1.164,.42],[1.3,.16],[1.22,-.52]])
    radial = col(np.cos(a))*side + col(np.sin(a)*.936+.085*s*np.cos(a))*vertical
    lid = (rings[:,0,None,None]*radial+
           (rings[:,1,None,None]+col(np.maximum(0,np.sin(a))**2)*.076)*axis)
    c = np.array([[45,22,15],[85,51,39],[65,39,29],[46,27,24],[28,19,18],[18,10,8]])
    patch('Skin','Head',center+r*lid,np.broadcast_to(c[:,None,:],lid.shape),axis)


def fold(s, u, v):
    # Sweep the fan from the philtrum to a fluted edge. Each crease grows
    # broader and thinner toward the rim, and curves around the cheek.
    angle = -2.06+v*4.16
    crest = np.cos(tau*v*9 + .55*np.sin(v*11) + .39*np.sin(u*4))
    width = 25.8 + (23.6+.93*crest)*np.cos(angle)
    x = s*(5.2+(width-5.2)*u)
    y = -8.7 + (4.4+u*(16.6+1.12*crest))*np.sin(angle)+u*4.6+.7*np.sin(tau*u)
    z = 92.4 + 3.2*np.sin(u*3.4) - 5.2*u - 5*u**2 * np.sin(angle)**2
    z += (crest+.28*crest**2)*(.37+1.42*u)
    return np.stack(np.broadcast_arrays(x,y,z),-1),crest


def sensors(s):
    bone = 'Fan'+str(s)
    u,v = np.meshgrid(np.linspace(0,1,14),np.linspace(0,1,91),indexing='ij')
    xyz,crest = fold(s,u,v)
    color = mix([107,41,38],[220,130,79],.84*u**1.6+.145*crest)
    color += col(crest)*[12,9,7]+col(rng.normal(0,5,u.shape))
    color += col(smooth(.92,1,u))*[25,34,32]
    patch('Fan',bone,head(xyz),color,B[2],loop=False)
    # Fine raised ridges double as the stems of the sensing filaments.
    for j in range(1,9):
        v = j/9
        xyz,_ = fold(s,np.linspace(0,1,13),v)
        xyz[:,2] += .11
        path = np.column_stack((head(xyz),np.linspace(.52,.21,len(xyz))))
        tube('Skin',bone,path,[182,95,71],sides=4,rows=13)
    ends = {3:(64,-24,1.3),4:(77,-11,2.14),5:(70,1.7,2.04)}
    if s==1:
        ends = {3:(67,-26,1.15),4:(80,-9,2.09),5:(73,3.8,2.22),6:(63,12.5,2.39)}
    for j,(reach,level,bead) in ends.items():
        xyz,_ = fold(s,np.linspace(.06,1,9),j/9)
        xyz[:,2] += .63
        xyz = np.vstack([xyz,[s*(reach-11),.6*level+.4*xyz[-1,1]-4.3,92],[s*(reach-2.8),level-4.3,94],
                         [s*reach,level,96]])
        path = np.column_stack((head(xyz),np.r_[np.linspace(1.04,.74,9),.64,.56,.52]))
        tube('Skin',bone,path,lambda t:mix([129,54,49],[230,136,92],t),sides=6,rows=41)
        ball('Skin',bone,head(xyz[-1]),bead,[224,140,96])
    # Whiskers sweep past the fans and also drop from under the chin.
    for i in range(17):
        a = rng.uniform(-1.31,.64)
        p0 = np.array([s*11,-10+np.sin(a)*8,78])
        extent = rng.uniform(33,67)
        tip = np.array([s*(8+extent*np.cos(a)), -8+extent*np.sin(a),rng.uniform(43,95)])
        path = np.array([p0,p0*.64+tip*.36+[s*3,3,1],p0*.21+tip*.79+[s*2,4,1],tip])
        tube('Fibres','Head',np.column_stack((head(path),[.25,.182,.113,.016])),
             rng.choice([[142,111,82],[171,131,84],[100,77,59]]),rows=7,sides=3)


def face():
    iris_texture()
    material('Sclera',.19)
    material('Amber',.218,texture='Iris',emission=[.01,.003,.001])
    material('Gleam',.14,emission=[.62,.65,.7])
    material('Fan',.395,both=True,emission=[.069,.016,.005])
    material('Skin',.42)
    material('Fibres',.64,both=True)
    for s in (-1,1):
        for row in eyes:
            look(s,*row)
        sensors(s)
        ball('Skin','Head',head([s*3.1,-8.65,89.6]),[5.8,5.9,5.5],[137,68,55],B,sides=19,rows=13)
        axis = unit(np.array([s*.29,.01,1])@B)
        across = unit(np.cross(Y,axis))
        v = np.cross(axis,across)
        basis = [across*.865+s*v*.501,v*.865-s*across*.501,axis]
        ball('Sclera','Head',head([s*3.34,-8.63,94.7]),[2.25,1.01,.55],[28,12,9],basis)
        for _ in range(15):
            q = np.array([s*rng.uniform(3.8,8.2),rng.uniform(-11,-5.7),0])
            h = max(0,1-((abs(q[0])-3.1)/5.8)**2-((q[1]+8.65)/5.9)**2)
            q[2] = 89.6+5.5*np.sqrt(h)
            ball('Skin','Head',head(q),rng.uniform(.12,.34),[171,87,68],sides=5,rows=4)
    line = head([[0,-8,94.17],[0,-10,94],[0,-13,92],[0,-14,89]])
    tube('Sclera','Head',np.column_stack((line,[.21,.32,.38,.16])),[38,17,13],rows=7,sides=5)
