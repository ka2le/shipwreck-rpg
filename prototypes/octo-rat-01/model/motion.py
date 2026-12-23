"""Author a seamless idle and a planted, telegraphed bite in the rig's local space."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation
from arms import limbs, tail
from sculpt import V, X, Y, Z, dot, unit, smooth, tau


def pulse(t, onset, peak, end):
    return smooth(onset,peak,t)*smooth(end,peak,t)


def tip_motion(path, offsets, gain):
    # Align tissue and individual suction cups to the deformed axis. The first
    # few rings that bear the animal's weight stay planted as the tip rolls up.
    rest = V(path)[:,:3]
    a = unit(np.gradient(rest,axis=0))
    b = unit(np.gradient(rest[None]+offsets,axis=1))
    v = np.cross(a,b)
    theta = np.arctan2(np.linalg.norm(v,axis=-1),dot(a,b))
    omega = unit(v)*(theta*gain)[...,None]
    return Rotation.from_rotvec(omega.reshape(-1,3)).as_euler('xyz',degrees=True).reshape(omega.shape)


def motion(attack):
    duration = 1.84 if attack else 4.8
    t = np.linspace(0,duration,round(duration*30)+1)
    w = tau*t/duration
    n = len(t)
    zero = np.zeros(n)
    poses = {}

    def vec(x=0,y=0,z=0):
        return np.stack(np.broadcast_arrays(zero+x,zero+y,zero+z),-1)

    def set_pose(name,loc=None,rot=None,scale=None):
        d = poses[name] = {}
        for key,val in [('translation',loc),('rotation',rot),('scale',scale)]:
            if val is not None:
                d[key] = val

    if attack:
        def curve(pairs):
            return PchipInterpolator([0,*pairs[::2],duration],[0,*pairs[1::2],0])(t)
        cock = pulse(t,.04,.43,.70)
        drive = curve([.40,0,.49,.065,.66,1,.75,.98,1.08,.64,1.55,.09])
        lift = pulse(t,.42,.645,.82)
        strike = pulse(t,.59,.79,1.19)
        rebound = pulse(t,.95,1.22,1.58)
        open_jaw = curve([.17,6,.366,14,.529,29,.642,32,.765,0,.85,0,1.13,8,1.5,2])
        hips = vec(3*cock,-42*cock+16*lift-22*strike, -58*cock+113*drive)
        mantle = vec(-5*cock,-48*cock+48*lift-32*strike-9*rebound,-77*cock+182*drive)
        head = vec(-7*cock,-4*cock+7*lift-4*strike, -19*cock+36*drive)
        neck = vec(2*cock-3*lift+2*strike,0,-1.7*cock+1.4*strike)
        skull = vec(-8*cock-14*lift+4*strike-6*rebound, -3*cock+2*drive,3*cock-2*strike)
        set_pose('Hips',hips,vec(-5*cock+4*lift),vec(1+.064*cock,1-.045*cock,1+.03*drive))
        set_pose('Mantle',mantle,neck,vec(1+.061*cock-.041*drive,1-.024*cock,1+.039*drive))
        set_pose('Skull',head,skull)
        set_pose('Jaw',rot=vec(open_jaw))
        for s in (-1,1):
            fold = pulse(t,.25,.58,1.04)+.35*pulse(t,1.16+.11*s,1.31+.11*s,1.40+.11*s)
            set_pose('Pinna_'+str(s),rot=vec(-28*fold,s*16*fold,-s*12*fold))
    else:
        sniff = pulse(t,.46,.66,.9)+pulse(t,.79,1.024,1.24)+.78*pulse(t,3.8,4,4.34)
        breathe = .78*np.sin(w*3)+.22*np.sin(w*6)
        glance = pulse(t,1.18,1.98,2.77)-.73*pulse(t,2.67,3.25,3.95)
        hips = vec(3*np.sin(w),6*np.sin(w*3),-3*np.sin(w*2))
        mantle = vec(3*np.sin(w)+2*glance,11*breathe,6*breathe+6*sniff)
        set_pose('Hips',hips,vec(.95*breathe),vec(1+.018*breathe,1+.014*breathe,1))
        set_pose('Mantle',mantle,vec(-.74*breathe,1.3*glance,.87*np.sin(w)),
                 vec(1+.034*breathe,1+.025*breathe,1))
        set_pose('Skull',vec(5*glance,3*sniff,4*sniff),
                 vec(1.7*np.sin(w*2)-4.5*sniff-3.1*abs(glance),9.2*glance,-4.3*glance))
        set_pose('Jaw',rot=vec(1.8*(1-np.cos(w*3))+3*sniff))
        for s in (-1,1):
            a = 1.47+.17*s
            b = 3.48-.08*s
            ear = pulse(t,a,a+.12,a+.29)+.74*pulse(t,b,b+.084,b+.21)
            set_pose('Pinna_'+str(s),rot=vec(-14*ear+2*sniff,s*11*ear+s*3*glance,-s*6*ear))

    for j,(name,path) in enumerate(limbs.items()):
        forward = name.startswith('Grip')
        side = 1 if name.endswith('_R') else -1
        driver = mantle if forward else hips
        k = np.arange(len(path))
        muscle = smooth(4,.65,k)
        free = smooth(8.1,len(path)-1,k)
        excursion = driver[:,None]*muscle[None,:,None]
        tip = k[None]/(len(k)-1)
        if attack:
            # Release the arms in sequence, vault the muzzle between the
            # spread grips, plant, then peel the pads off in reverse order.
            elbow = np.exp(-((k-2.2)/1.12)**2)*smooth(4,3,k)
            excursion += np.outer(cock*36+drive*18,elbow)[...,None]*X*side
            excursion += np.outer(-cock*9+drive*8,elbow)[...,None]*Y
            if forward:
                delay = .019*side
                todo = t[:,None]-delay
                hold = smooth(.49,.715,todo)*smooth(1.5,1.105,todo)
                peel = np.sin(np.pi*smooth(.425,.766,todo))
                reset = np.sin(np.pi*smooth(1.065,1.563,todo))
                arc = peel*82+reset*29
                palm = smooth(1.3,4,k)
                excursion += ((hold*169+peel*18)*palm)[...,None]*Z
                excursion += ((peel*58+hold*18+reset*8)*palm)[...,None]*X*side
                excursion += (arc*palm)[...,None]*Y
                # A pressure wave passes over the curl after its base sticks.
                wave = pulse(todo,.31+.19*tip,.525+.21*tip,.93+.23*tip)
                excursion += (wave*free)[...,None]*(X*side*39+Y*43+Z*65)
                excursion += (reset*free)[...,None]*Y*23
            else:
                wave = pulse(t[:,None],.21+.19*tip,.485+.18*tip,.85+.3*tip)
                excursion += (wave*free)[...,None]*(X*side*21+Y*45-Z*14)
        else:
            wave = w[:,None]*(2+j%2)-3.4*tip+1.7*j
            # Traveling bend with the first and last sample both at rest.
            sx = np.sin(wave)-np.sin(wave[:1])
            sy = np.cos(wave)-np.cos(wave[:1])
            excursion += (sx*free)[...,None]*(X*side*14+Z*8)
            excursion += (sy*free)[...,None]*Y*(10 if name!='Grip_L' else 3.2)
            exhale = np.outer(breathe,np.exp(-((k-2)/1.1)**2)*smooth(4,3,k))
            excursion += exhale[...,None]*X*side*6
        # The middle joints define each rigid patch of ground contact.
        gain = .65*smooth(4,2,k)+.87*smooth(8,10,k)
        rot = tip_motion(path,excursion,gain)
        for i in k:
            set_pose(f'{name}_{i:02}',excursion[:,i],rot[:,i])

    s = np.linspace(0,1,len(tail))[None]
    if attack:
        whip = pulse(t[:,None],.257+.38*s,.48+.41*s,.99+.32*s)
        locations = hips[:,None]*(1-.65*s[...,None])
        locations += (whip*s)[...,None]*(X*69+Y*117-Z*25)
    else:
        wave = w[:,None]*2-4*s
        sway = np.sin(wave)-np.sin(wave[:1])
        bend = np.cos(wave)-np.cos(wave[:1])
        locations = hips[:,None]*(1-s[...,None])
        locations += (sway*s)[...,None]*(X*29+Z*12)+(bend*s)[...,None]*Y*21
    rot = tip_motion(tail,locations,.95)
    for i in range(len(tail)):
        set_pose(f'Tail_{i:02}',locations[:,i],rot[:,i])
    # Numeric loop closure, including all the end effectors.
    for values in poses.values():
        for data in values.values():
            assert np.max(abs(data[0]-data[-1]))<1e-6
            data[-1] = data[0]
    return ('Lunge' if attack else 'Idle',t,poses)
