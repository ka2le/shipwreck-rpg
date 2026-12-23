"""Two removable pieces of staging. The struck coin carries a tiny sailing vessel."""
import numpy as np
from coat import noise, texture
from mesh import grid, mesh, tau, col, unit, curve, Z, frames, rng, tube, ball, patch, material

COIN = np.array([197,22,159])


def mint():
    material('Old brass',.348,.67)
    # Revolve the rim and the recessed field together. The raised edge has a
    # fine nick every few degrees, with the most wear along the outer crown.
    a = np.arange(144)*tau/144
    radial = np.column_stack((np.cos(a),np.sin(a),np.zeros_like(a)))
    lathe = np.array([[.001,-1.47,157],[13,-1.5,160],[18,-1.48,148],[19,-1.9,192],
                      [20.4,-1.52,159],[21.5,-1.98,187],[21.99,-1.5,206],
                      [22,1.5,179],[21.64,1.99,225],[21.25,2.1,214],[20.7,1.62,134],
                      [19.25,1.57,128],[18.68,1.93,238],[18.15,1.51,153],
                      [17.71,1.48,127],[13.2,1.48,179],[8,1.48,159],[.08,1.48,174]])
    p = COIN+lathe[:,0,None,None]*radial+lathe[:,1,None,None]*Z
    p[6:8] -= col((1+np.cos(a*72))*.094)*radial
    p[9:-1] += col(rng.normal(0,.038,p[9:-1].shape[:2]))*Z
    p[-2:,:,2] = 160.48
    color = col(lathe[:,2,None]+rng.normal(0,12,p.shape[:2]))*np.array([1.13,.77,.36])
    patch('Old brass','Coin',p,color,np.broadcast_to(radial,p.shape))
    for i in range(60):
        d = np.array([np.sin(i*tau/60),np.cos(i*tau/60),0])
        ball('Old brass','Coin',COIN+19.91*d+1.57*Z,.53,[219,159,74],sides=5,rows=4)
    gold = [237,181,96]
    def relief(line,thickness=.46,color=gold):
        path = [[197+x,22+y,160.55,thickness] for x,y in line]
        tube('Old brass','Coin',path,color,rows=max(3,3*len(line)),sides=6)
    for s in (-1,1):
        relief([(s*9,-11),(s*14,-6),(s*15.25,1),(s*13,8),(s*9,12)],.28)
        for t in np.linspace(-.53,.61,7):
            x,y = np.cos(t)*15.2*s,np.sin(t)*15.2
            relief([(x,y),(x-s*1.1,y+.69),(x-s*1.84,y+1.94)],.38)
    relief([(-10,-3),(-7,-6),(0,-7.2),(8,-5),(11,-1.5)],.74)
    relief([(-11,-2.5),(-1,-4.5),(7,-3.3),(12,-1)],.41)
    relief([(-1.3,-4.5),(-1,11.8)],.51)
    relief([(-1,11.8),(2,12.6),(5,11.8),(7,12.7)],.48)
    relief([(-8,8.5),(-1,8.7),(6.1,9.3)],.46)
    for i in range(6):
        x = i*.78
        relief([(-6+x,8.3),(-5+x,3.8),(-7+x,-1.6)],.48)
        relief([(.3+x*.38,8.7),(2.1+x,4.4),(1+x*1.9,-1.26+x*.14)],.49)
    for i in [-9.1,-11.6]:
        relief([(-7,i),(-3.9,i-.8),(0,i+.1),(3,i-.6),(7,i+.5)],.44)
    for angle in np.linspace(0,tau,9)[:-1]:
        x,y = 197+10*np.cos(angle),22+10*np.sin(angle)
        tube('Old brass','Coin',[[197,22,157.5,1.4],[x,y,157.5,.18]],gold,sides=5,rows=3)


def root():
    grain = .52*noise((2,21))+.23*noise((1,5))+.16*noise(.51)+.14*noise(6)
    texture('Fissures',col(190+56*grain)*np.array([1.,.992,.98]),grain,1.9)
    material('Root bark',.86,texture='Fissures',bump=('Fissures relief',.79))
    paths = [
        [[-135,0,125,1],[-128,4,137,6],[-118,10,146,11],[-104,15,144,9.6],
         [-93,21,144,10.6],[-80,26,145,13.4],[-68,23,145,13.5],[-58,19,144,11.8],
         [-49,16,144,9.4],[-40,12,140,8.8],[-29,8,138,8],[-18,4,143,5],[-5,0,153,.65]],
        [[-117,9,147,6.1],[-121,6,155,4],[-115,2,170,2.1],[-110,.4,178,.3]],
        [[-40,11,139,5],[-36,7,128,4],[-37,3,118,2.2],[-29,.3,104,.2]],
        [[-126,5,140,3.4],[-129,2,156,2.4],[-138,.25,160,.25]],
        [[-22,5,143,4.1],[-27,3,153,2.5],[-24,1,166,1.6],[-29,.1,172,.2]]
    ]
    for j,k in enumerate(paths):
        path = curve(k)
        t = np.linspace(0,1,73 if not j else 19)
        a = np.arange(35 if not j else 9)*tau/(35 if not j else 9)
        v = path(t)
        u,b = frames(unit(path(t,1)[:,:3]))
        angle = a+col(.91*t+.28*np.sin(t*7))
        n = col(np.cos(angle))*u[:,None,:]+col(np.sin(angle))*b[:,None,:]
        groove = .36*np.sin(11*a+col(t*8))+.41*np.cos(5*a+col(t*9))
        relief = groove+rng.normal(0,.28,angle.shape)
        p = v[:,None,:3]+col(col(v[:,3])*(1+.12*relief))*n
        p[:,:,1] = np.maximum(0,p[:,:,1])
        c = col(1+.36*relief+.29*rng.normal(size=angle.shape))*np.array([81,54,34])
        c *= col(.55+.45*np.clip(p[:,:,1]/18,0,1))
        uv = np.stack(np.broadcast_arrays(col(t*2.7),a[None,:]/tau),-1)
        tangent = unit(np.gradient(p,axis=0))
        tangent = unit(tangent-col((tangent*n).sum(-1))*n)
        tangent = np.concatenate((tangent,-np.ones_like(tangent[:,:,:1])),-1)
        mesh('Root bark','Root',p,grid(*p.shape[:2]),c*1.21,n,uv,n,tangent)
