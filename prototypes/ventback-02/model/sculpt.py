"""Snow-shelf rest pose in metres, with Y up and nose towards negative X."""
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree

from geometry import smooth, unit


def head(p):
    # The trunk still points down the pass. Only the neck follows the observer.
    yaw = .198
    x,y,z = (p-[-1.42,1.08,0]).T
    return np.c_[1.042*x*np.cos(yaw)+z*np.sin(yaw)-1.44,
                 1.08*y-.086*x+.93,
                 z*np.cos(yaw)-x*np.sin(yaw)]


def curl(p):
    # Refit the entire tail and its overlapping plates around the cove.
    # Lift the last metre above the melt line so the point can settle on the lip.
    before=np.array([[1.48,1.11,0],[1.90,.89,.11],[2.37,.73,.28],[2.87,.52,.62],
                     [3.15,.35,1.03],[3.18,.25,1.44],[3.06,.20,1.83],
                     [2.77,.18,2.06],[2.48,.18,2.17],[2.14,.20,2.23]])
    after=np.array([[1.48,.79,0],[1.89,.61,.09],[2.41,.56,.27],[2.85,.54,.60],
                    [3.06,.56,.96],[3.06,.59,1.35],[2.92,.574,1.63],
                    [2.70,.52,1.85],[2.48,.466,1.98],[2.248,.242,2.154]])
    knots=np.arange(len(before))
    a,b=CubicSpline(knots,before),CubicSpline(knots,after)
    sample=np.linspace(0,len(knots)-1,901)
    t = sample[cKDTree(a(sample)[:,[0,2]]).query(p[:,[0,2]])[1]]
    def basis(sp):
        f=unit(sp(t,1))
        left=unit(np.cross(f,[0,1,0]))
        return np.stack((f,np.cross(left,f),left),axis=1)
    local=np.einsum('ijk,ik->ij',basis(a),p-a(t))
    local[:,1:] *= (1+.16*smooth(0,3,t)+.34*smooth(3,8,t))[:,None]
    return b(t)+np.einsum('ijk,ij->ik',basis(b),local)


def set_pose(part):
    p, mat = part.p, part.mat
    x,y,z = p.T.copy()
    # Move the sternum down and let weight spread out sideways at the ribcage.
    pos = np.c_[x,y-.365+.11*smooth(.38,2.,y),z*(1+.135*(1-smooth(.5,1.85,y)))]
    pos[:,1]-=.042*(1-smooth(.36,.78,y))
    skull = part.weight(3,4,5,18)
    pos += (head(p)-pos)*skull[:,None]
    legs = part.weight(6,7,8,9,19,20,21,22,31)
    if np.any(legs):
        front = x<0
        # The elbow folds back into the shoulder and the wrist extends forward.
        # Sliding rear feet under the hips leaves the nest unobstructed.
        ankle = 1-smooth(.15,.83,y)
        fold = np.exp(-((y-.76)/.36)**2)
        thigh = np.where(front,-1.16,1.30)
        reach = np.where(front,np.where(z>0,.036,.159),np.where(z>0,.392,.17))
        arm = np.c_[x+(.18*(x-thigh))*(.8+.2*ankle)-reach*ankle+
                    np.where(front,.11,.08)*fold,
                    y-.26*smooth(.19,1.28,y)+.016*fold-.005,
                    z*(1+.073*fold+.032*ankle)+
                    (z-np.sign(z)*np.where(front,1.15,1.05))*.225*(1-smooth(.6,1.4,y))]
        if mat==1:
            # Turn the recurved points into the stone and keep a thick claw bed.
            claws = part.weight(31)>.95
            arm[claws,1] += .027*smooth(.012,.13,y[claws])-.015
            # Hook the elbow spurs over the folded wrist and adjacent drift.
            spurs=np.isin(part.group,[18,19,20,21])
            arm[spurs,1] += np.where(front[spurs],.168,.171)*smooth(.059,.601,(x-thigh)[spurs])
            arm[spurs,0] -= np.where(front[spurs],.075,.135)*smooth(.059,.601,(x-thigh)[spurs])
        pos+=(arm-pos)*legs[:,None]
    tails = part.weight(*range(32,39))
    if np.any(tails):
        ids=tails>0
        pos[ids] += (curl(p[ids])-pos[ids])*tails[ids,None]
    for i in range(8):
        vent = part.weight(10+2*i+5*(i>=4),11+2*i+5*(i>=4))>.95
        if not np.any(vent):
            continue
        k = i%4
        cx = [-.52,.157,.801,1.363][k]
        cz = [.635,.625,.519,.403][k] * (1 if i<4 else -1)
        height = [2.85,2.571,2.197,2.071][k]
        w = smooth(height-[.72,.63,.54,.39][k],height-.12,y[vent])
        local = p[vent].copy()
        local[:,0] += w*(x[vent]-cx)*.105
        local[:,1] += w*(-.132*(z[vent]-cz)*np.sign(cz)+.036*(x[vent]-cx))
        local[:,2] += w*((z[vent]-cz)*.143 + np.sign(cz)*.034)
        local[:,1] -= .255
        pos[vent]=local
    # Compress the pads into the ledge. Each digit takes weight at rest.
    if mat==0:
        pads=(legs>.98)&(y<.165)
        pos[pads,1]-=np.where(x[pads]<0,.014,.026)*(1-smooth(.032,.16,y[pads]))
    elif mat==1:
        pos[claws,1]-=.0011
    p[:]=pos
    p[:,1]=np.maximum(0,p[:,1])
    part.c*=(.355+.645*smooth(0,.122,p[:,1]))[:,None]


def plates(part):
    rng = np.random.default_rng(413)
    size=np.bincount(part.group)
    plate_ids=np.flatnonzero(size==136)
    # A scute has eight bands of seventeen vertices from root through
    # chamfer to crown. Preserve the duplicated seam at angle 2 pi.
    start=np.r_[0,np.cumsum(size[:-1])]
    idx=start[plate_ids,None,None]+np.arange(136).reshape(1,8,17)
    assert np.all(part.group[idx]==plate_ids[:,None,None])
    shape=(len(plate_ids),1,1)
    rand=lambda: rng.random(shape)
    phase=rand()*2*np.pi
    theta=np.linspace(0,2*np.pi,17)[None,None,:]
    ring=np.arange(8)[None,:,None]
    p,c=part.p[idx],part.c[idx]
    pole=p[:,:1,:1]
    normal=unit(p[:,7:8,:1]-pole)
    delta=p-pole
    height=(normal*delta).sum(-1,keepdims=True)
    radius=delta-height*normal
    length = np.linalg.norm(radius,axis=-1).max(axis=(1,2),keepdims=True)
    # Scalloped chipped edges, unequal growth and a strong central keel.
    nick=np.maximum(0,np.cos(theta-phase))**36*rand()**2
    shape_noise = .036*np.sin(3*theta+phase)+.022*np.sin(7*theta+2*phase)
    tip=np.maximum(0,np.cos(theta))**9
    scale=1.033+.067*rand()+shape_noise+.105*tip-.176*nick
    rise=((.069*tip+.028*np.cos(4*theta+phase)-.095*nick)*length)*np.sin(ring*np.pi/7)
    ridge=(.023*length*np.maximum(0,np.cos(2*theta))**4)*np.sin(ring*np.pi/7)
    p = pole+radius*scale[...,None]+normal*(height*1.058+(rise+ridge)[...,None])
    part.p[idx]=p
    # Keep the orange articulation bands. Deepen blue slate on older plates.
    mean=c.mean((1,2),keepdims=True)
    rust=(mean[...,0]>mean[...,1]*1.8)
    pale=(mean[...,0]>.13)&~rust
    cool=np.array([.88,.84,.91])
    temp=np.where(rust[...,None],np.array([.92,.81,1.12]),cool)
    c*=temp*(.84+.28*rand()[...,None])
    abrasion=(.021+.075*rand()+.102*nick)*np.exp(-2.*(ring-4.1)**2)
    c+=abrasion[...,None]*np.array([1.,.72,.44])*.78
    c+=np.where(pale[...,None],.003,.009)*np.array([.56,.75,.98])
    part.c[idx]=c
    part.uv[idx]=part.uv[idx]*1.12+np.concatenate((rand()[...,None],rand()[...,None]),axis=3)
    # Horn at the rim is flecked with mineral deposits and soot.
    for j in np.flatnonzero(size==1495):
        ids=np.arange(start[j],start[j]+1495).reshape(23,65)
        angle=np.linspace(0,2*np.pi,65)+j
        streaks = (.85+.108*np.sin(15*angle)+.087*np.cos(24*angle)+.07*np.sin(9*angle))
        part.c[ids[16:21]]*=streaks[None,:,None]*[.96,.882,.87]
        part.c[ids[16]] *= [.78,.62,.56]
        # The last two bands are reassigned to the living lining below.
        part.c[ids[:16]]*=[.91,.73,.755]
    # The bronze buttresses are wet and darker at their roots.
    part.c[(size[part.group]==99)]*=[.79,.65,.69]


def continuous_lining(shell,lining):
    # Move the seam between horn and living tissue out to the top of the lip.
    # A single UV chart now runs from the bevel down the entire throat.
    count=np.bincount(shell.group)
    offset=np.r_[0,np.cumsum(count[:-1])]
    rim=offset[count==1495,None]+np.arange(20*65,23*65)
    inner=np.arange(len(lining.p)).reshape(8,-1)[:,65:]
    seam=np.zeros(len(shell.p),bool)
    seam[rim[:,65:]]=True
    shell.tri=shell.tri[~seam[shell.tri].any(1)]
    for name in lining.a:
        outer=shell.a[name][rim]
        lining.a[name]=np.concatenate((outer,lining.a[name][inner]),axis=1).reshape(-1,outer.shape[-1])
    v,u=np.meshgrid(np.linspace(.002,.998,15),np.linspace(0,1,65),indexing='ij')
    a=np.arange(15*65).reshape(15,65)[:-1,:-1].ravel()
    f=np.vstack((np.c_[a+65,a+1,a],np.c_[a+66,a+1,a+65]))
    # The far-side row mirrors its angular parameter, so reverse that winding.
    lining.tri=np.vstack([(f if i<4 else f[:,::-1])+i*15*65 for i in range(8)])
    lining.uv=lining.a['TEXCOORD_0']=np.tile(np.c_[u.ravel(),v.ravel()],(8,1))
    lining.p=lining.a['POSITION']
    lining.c=lining.a['COLOR_0']
    lining.c[:]=[.342,.068,.025]
    lining.c.reshape(8,15,65,3)[:,0]=[.732,.424,.282]


def claws(part):
    # Longer nail beds are rounded, with the last small section hooked down.
    for i in np.flatnonzero(np.bincount(part.group)==209):
        idx=np.where(part.group==i)[0].reshape(11,19)
        p=part.p[idx]
        centre=p.mean(1)
        tip=centre[-1]
        delta=centre[2]-tip
        bend=np.array([.008,.016,.024,.038,.049,.048,.045,.040,.032,.019,-.006])
        for k in range(2,11):
            a=(k-2)/8
            f=(1-a)**1.39
            target=tip+delta*f
            target[1]=.026+.091*(1-a)+bend[k]
            p[k]=(p[k]-centre[k])*(1.-.425*a)+target
        part.p[idx]=p
        part.c[idx]*=[.93,.94,.95]
    tip=part.group==22
    part.c[tip]*=[.185,.285,.539]


def eyelids(hide,eyes):
    # The upper lid unrolls over the cornea. Keep the globe and glint rigid and
    # use each of the Solo look joints to lower the corresponding free edge.
    for part in eyes:
        part.a['JOINTS_0'][:,0]=3
    for side,group,joint in ((1,32,5),(-1,38,18)):
        top=np.where(hide.group==group)[0].reshape(9,15)
        lower=np.where(hide.group==group-1)[0].reshape(9,15)
        rim=hide.p[top].mean(1)
        bottom=hide.p[lower].mean(1)
        fall=(rim[:,1]-bottom[:,1]).clip(0,.19)/.19
        hide.a['JOINTS_0'][top,0]=3
        hide.a['JOINTS_0'][top,1]=joint
        hide.a['WEIGHTS_0'][top,0]=1-fall[:,None]
        hide.a['WEIGHTS_0'][top,1]=fall[:,None]
        t,x=np.meshgrid(np.linspace(0,1,7),np.arange(9),indexing='ij')
        p=rim[x].copy()
        p[...,1]+=.061*(1-t)*fall[x]
        p[...,2]+=side*fall[x]*(.069*np.sin(t*np.pi)+.021*t-.019*(1-t))
        p[...,2]+=side*np.where(x>=5,.033,0)
        blend=t*fall[x]
        j=np.zeros((t.size,4),int)
        j[:,0]=3
        j[:,1]=joint
        w=np.zeros((t.size,4))
        w[:,1]=blend.ravel()
        w[:,0]=1-w[:,1]
        new=dict(POSITION=p.reshape(-1,3),NORMAL=np.tile([0,0,side],(t.size,1)),
                 TEXCOORD_0=np.c_[x.ravel()*.15,t.ravel()*.65],TANGENT=np.tile([1,0,0,1],(t.size,1)),
                 JOINTS_0=j,WEIGHTS_0=w,COLOR_0=np.tile([.033,.038,.045],(t.size,1)))
        a=len(hide.p)+np.arange(t.size).reshape(t.shape)[:-1,:-1].ravel()
        f=np.vstack((np.c_[a,a+1,a+9],np.c_[a+9,a+1,a+10]))
        hide.tri=np.vstack((hide.tri,f if side==1 else f[:,::-1]))
        for name,val in new.items():
            hide.a[name]=np.vstack((hide.a[name],val.astype(hide.a[name].dtype)))
        hide.p,hide.c,hide.uv=(hide.a[k] for k in ('POSITION','COLOR_0','TEXCOORD_0'))


def shape(parts):
    hide,horn,shell,lining,ember,eye,iris,glint=parts
    plates(shell)
    continuous_lining(shell,lining)
    claws(horn)
    eyelids(hide,(eye,iris,glint))
    horn.c *= [.9,.82,.86]
    tusks=np.isin(horn.group,[8,17,30,38])
    # Resting tusks rake forward, leaving the nostrils clear in profile.
    x,y,z=horn.p[tusks].T.copy()
    horn.p[tusks,0]-=.077*smooth(.72,1.16,y)
    horn.p[tusks,1]=.70+(y-.7)*.715
    horn.p[tusks,2]*=1.036
    hide.c*=[1.05,.96,.935]
    for part in (eye,iris,glint):
        part.p[:,1]=1.168+(part.p[:,1]-1.168)*.89
    # The curved wall inside the flue is coral all the way up to the lip.
    ember.c[:]=[.57,.148,.055]
    for part in parts:
        set_pose(part)
        part.c[:]=part.c.clip(0,1)
        part.smooth_basis()
        if part.mat>=3:
            part.a.pop('TANGENT',None)
    mouths = shell.p[np.isin(shell.group,np.flatnonzero(np.bincount(shell.group)==1495))]
    print("Mouth centres",mouths.reshape(8,23,65,3)[:,19,:64].mean(1).round(3))
    print("Eye centres",iris.p.reshape(2,-1,3).mean(1).round(3))
    print("Bounds", np.min([a.p.min(0) for a in parts],0), np.max([a.p.max(0) for a in parts],0))
