"""FK for the face and digits, two-link IK to plant the bracing hand."""
import numpy as np
from scipy.spatial.transform import Rotation
from mesh import joints, clips, smooth, unit, dot, norm
from sculpt import name


def swing(a, b):
    a,b = unit(a),unit(b)
    cross = np.cross(a,b)
    return Rotation.from_rotvec(unit(cross)*np.arctan2(norm(cross),dot(a,b)))


def solve(hand, delta, attitude):
    # The pole is the rest elbow projected off the shoulder-to-hand axis.
    # This preserves which side of the body the elbow points away from.
    upper, lower, palm = (hand+t for t in (' shoulder',' elbow',' wrist'))
    s,e,w = [joints[k][1] for k in (upper,lower,palm)]
    target = w+delta
    a,b = norm(e-s),norm(w-e)
    axis = unit(target-s)
    pole = unit((e-s)-axis*dot(axis,e-s))
    distance = np.clip(norm(target-s),abs(a-b)+.02,a+b-.02)
    along = (a*a+distance*distance-b*b)/(2*distance)
    elbow = s+along*axis+pole*np.sqrt(max(0,a*a-along*along))
    first = swing(e-s,elbow-s)
    second = swing(w-e,target-elbow)
    return {upper:first,lower:first.inv()*second,palm:second.inv()*attitude}


def degrees(x=0,y=0,z=0):
    return Rotation.from_euler('xyz',[x,y,z],degrees=True)


def pose(t, retreat):
    if retreat:
        # Snout curls first. Both wrists clear their props before the plunge.
        fold = smooth(.005,.174,t)
        pull = smooth(.107,.46,t)
        opening = smooth(.004,.091,t)*(1-smooth(.22,.41,t))
        lift = smooth(.027,.136,t)*(1-smooth(.218,.495,t))
        hide = smooth(.178,.74,t)
        travel = np.array([-24*hide,-256*hide,-215*hide])
        head = degrees(27*fold,-11*pull,-3*fold)
        reach = np.array([-105*pull,51*lift-22*pull,-81*pull])
        brace = np.array([3*pull,65*lift+16*pull,-40*pull])
        reach_rotation = degrees(8*pull,-27*pull,-22*pull)
        brace_rotation = degrees(14*pull,11*pull,18*pull)
        fan = -61*fold
        flex = -7*fold
    else:
        # Begin and end on the portrait pose, so the loop can be paused at grip.
        pull = smooth(.49,1.39,t)*(1-smooth(1.69,2.44,t))
        opening = smooth(.31,.58,t)*(1-smooth(2.42,2.65,t))
        lift = smooth(.47,.94,t)*(1-smooth(2.06,2.51,t))
        travel = np.zeros(3)
        head = degrees(-9*pull+1.6*np.sin(t*np.pi/1.4),-12*pull,-6*pull)
        reach = np.array([-27*pull,38*lift-7*pull,-59*pull])
        brace = np.zeros(3)
        reach_rotation = degrees(-8*pull,-8*pull,-7*pull)
        brace_rotation = degrees()
        fan = 17*pull+4*np.sin(t*np.pi/1.4)
        flex = 6*np.sin(t*np.pi/.7)
    r = {'Head':head}
    for side in (-1,1):
        r['Fan'+str(side)] = degrees(flex,fan*side,side*flex*.5)
    r.update(solve('Reach',reach,reach_rotation))
    r.update(solve('Brace',brace,brace_rotation))
    for hand, spread in [('Reach',[-14,13,16,-4]),('Brace',[-10,1,7,12])]:
        for i,degrees_open in enumerate(spread):
            amount = opening if hand=='Reach' or retreat else 0
            curl = (-17 if hand=='Brace' else -7)*amount
            if i==3 and hand=='Reach':
                curl = 17*amount
            r[name(hand,i)] = degrees(curl,0,degrees_open*amount)
    return r,travel*.001


def animate():
    for key, duration, count in [('Reach',2.8,71),('Retreat',.78,40)]:
        frames = np.linspace(0,duration,count)
        poses = [pose(t,key=='Retreat') for t in frames]
        channels = {}
        for bone in poses[0][0]:
            q = np.stack([r[bone].as_quat() for r,d in poses])
            for i in range(1,len(q)):
                if dot(q[i-1],q[i])<0:
                    q[i] *= -1
            if np.max(abs(q-q[:1]))>1e-6:
                channels[bone,'rotation'] = frames,q
        if key=='Retreat':
            channels['Burrow','translation'] = frames,np.stack([d for r,d in poses])
        clips[key] = channels
