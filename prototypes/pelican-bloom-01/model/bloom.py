"""Build the meadow's Pelican bloom. Distances in millimetres, Y up, bill toward X."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from bloom_glb import X, Y, Z, PI, PHASES, col, mix, smooth, unit, uv, patch, export
from surfaces import finishes

rng = np.random.default_rng(77461)


def curve(controls, t):
    return CubicSpline(np.linspace(0,1,len(controls)), controls, bc_type='natural')(t)


def dew(poses, count, size):
    """Anchor a few flattened beads directly to moving patches."""
    poses = np.asarray(poses)
    rows, cols = poses.shape[1:3]
    for _ in range(count):
        i = rng.integers(rows//3,rows-1)
        j = rng.integers(0,cols)
        centers = poses[:,i,j]
        w = rng.uniform(.26, .8)
        centers = centers*(1-w)+poses[:,i+1,j]*w
        az = np.arange(6)[None, :]*PI/3
        el = np.array([-1.34,-.53,.39,1.3])[:, None]
        n = col(np.cos(el))*(col(np.cos(az))*X + col(np.sin(az))*Z)+col(np.sin(el))*Y
        n = np.broadcast_to(n,(len(poses),4,6,3))
        r = rng.uniform(.38,1)**1.25*size
        p = centers[:,None,None,:]+n*r*[1,.9,1]
        p[...,1] = np.maximum(0,p[...,1])
        c = mix([49,53,43],[232,247,247],smooth(-.35,.92,np.sin(el)))
        patch('Dew',p,c,normals=n,loop=True,flip=True)


def leaf(tier, azimuth):
    # Three nested jade rows and three successively smaller rings of scales.
    ground, outer, inner, flower, scale, crown = (tier==j for j in range(6))
    armour = tier < 3
    radial = X*np.cos(azimuth)+Z*np.sin(azimuth)
    side = Z*np.cos(azimuth)-X*np.sin(azimuth)
    heading = max(0,radial[0])
    rows = (17,20,26,17,12,10)[tier]
    cols = (26,32,36,26,20,16)[tier]
    t = np.linspace(0,1,rows)[:,None]
    angle = np.arange(cols)[None,:]*2*PI/cols
    u, v = np.sin(angle), np.cos(angle)
    wave = rng.uniform(0,2*PI)
    offset = rng.uniform(-1,1)
    bend = rng.uniform(-.065,.065)
    length = rng.uniform(.926,1.056)
    width = rng.uniform(.93,1.07)
    chip = (1-.057*smooth(.87,1,np.sin(wave+37*t))*smooth(.89,.99,np.abs(u)))
    breadth = np.sin(PI*(.135+t*.8647))**.93*(1+.24*t)
    ribs = np.cos(u*PI*5 + .31*np.sin(t*7+wave))
    rib = smooth(.18,1,ribs)**2
    # A gentle spiral allows each plate to sit over one neighbor and under the next.
    poses = []
    for s in ([0] if ground else PHASES):
        if armour:
            high = (0,5,71)[tier]*(1-heading**2)
            end = (493,524,427)[tier]*length
            facing = max(0,radial[2])
            top = (52,119,152)[tier]+.92*high+offset*15-facing*40
            tip = (2,34,87)[tier]+high+offset*20-facing*56
            if ground:
                tip, top = 2+offset, 54+offset*5
            if radial[0]>.86:
                top, tip = (43,83,98)[tier], (2,38,53)[tier]
            steps = [[64,17],[.411*end,.53*top],[.65*end,top*.96],[.84*end,top*.83],[end,max(1,tip)]]
            if ground:
                k = 0
                controls = steps
            else:
                start = (.032 if inner else .24)+.57*heading**2+.395*facing**4
                if radial[0]>.86:
                    start = .72
                k = smooth(start,min(1,.70+start*.55),s)
                if inner:
                    lift = [[81,25],[253,77],[346,213],[286,357],[237 if radial[0]>.86 else 118,392]]
                    closed = [[81,27],[288,55],[336,225],[201,348],[-67,381]]
                else:
                    lift = [[96,19],[249,51],[371,138],[404,240],[363,288]]
                    closed = [[96,19],[281,31],[385,99],[378,220],[299,276]]
                lift = np.array(lift,float)
                lift[3:,1] += 18*offset
                closed = np.array(closed,float)
                closed[1:,1] += offset*np.array([3,5,7,13])
                controls = PchipInterpolator([0,.52,1],[steps,lift,closed])(k)
            r, y = curve(controls,t).transpose(2,0,1)
            w0 = (159,146,112)[tier]*width
            w = ((1-k)*w0+k*(150 if inner else 173))*breadth
            half = (11,18,19)[tier]
            depth = (1.1 + (half+rib*3.1+3*smooth(.84,1,ribs))*breadth)*np.sign(v)*abs(v)**.93
            arc = ((-1+k)*(.21+.063*offset)*w + k*w*w/665)*u*u
            roll = (offset*.094+.155*k)*u*w
            sweep = (bend*2.7 + k*(.21 if inner else .14))*t*r
            if inner:
                sweep += 19*k*t*t
            if outer:
                sweep += 69*k*t*t
        else:
            k = smooth(.39+.10*heading,.76,s)
            reach = (262,207,117)[tier-3]*length
            root = (47,52,10)[tier-3]
            high = (314,177,216)[tier-3]*(1+.12*offset)
            if flower:
                high -= 161*heading**4 + 96*max(0,radial[2])
            if crown:
                high -= 42*heading
            final_r = (189,163,91)[tier-3]*(1-.30*heading**2)
            final_h = (158,99,140)[tier-3]*(1-.45*heading**2)
            curl = .67+.12*offset if flower else .74
            controls = [[root,36],[.52*reach,high*.34],[curl*reach,high*.76],[reach,high]]
            folded = [[root,31],[final_r*.79,58],[final_r,final_h*.74],[final_r*.80,final_h]]
            r, y = curve(mix(controls,folded,k),t).transpose(2,0,1)
            w = (65,59,38)[tier-3]*width*breadth*(1-k*.2)
            depth = (1+((19,17,18)[tier-3]+1.8*rib)*breadth)*np.sign(v)*abs(v)**.87
            arc = .18*w*u*u
            roll = (.1+offset*.08)*u*w
            sweep = (bend*2.7+.072)*t*r
        # The transverse section turns with the petal. At full curl the
        # exposed convex surface is the back, as in a real bracing rosette.
        dr, dy = np.gradient(r,axis=0), np.gradient(y,axis=0)
        tangent = unit(col(dr)*radial+col(dy)*Y)
        N = np.cross(side,tangent)
        waviness = (1.7 if armour else .9)*np.sin(17*t+wave+2*u)*u*u*breadth
        p = (col(r)*radial+col(y)*Y + col(u*w*chip+sweep)*side +
             col(arc+depth+roll+waviness)*N)
        if s <= .72 and (not armour or k<.03):
            under = smooth(100,185,p[...,0]) * smooth(133,76,abs(p[...,2]))
            roof = 111 if armour else 121
            p[...,1] -= under*np.maximum(0,p[...,1]-roof)
        # Soft contact keeps broad blades from being sheared off at the soil.
        p[...,1] = np.maximum(0,np.logaddexp(p[...,1]/6,0)*6-.05)
        poses.append(p)
    edge = smooth(.936,.998,abs(u))
    if armour:
        c = mix([42,48,18],[93,123,65],smooth(.29,.72,t))
        c = mix(c,[80,117,91], .55*smooth(.3,1,t))
        c = mix(c,[249,202,99],edge*.94)
        c = mix(c,[238,148,91],smooth(.83,1,t)*(.36+.60*edge))
        c = mix(c,[179,107,55],smooth(.97,1,t))
        c = c*col(.85+.21*rib)+col(smooth(.94,1,ribs))*[23,21,14]
        c += col(np.exp(-u*u*132))*[32,22,10]
        if ground:
            c *= .78
    elif flower:
        c = mix([107,81,35],[255,227,103],smooth(.1,.61,t))
        c = mix(c,[251,111,59],smooth(.63,.98,t+edge*.092))
        c = mix(c,[224,73,71],smooth(.83,1,t))
        c = mix(c,[255,224,145],edge*.24)
    else:
        c = mix([59,65,21] if scale else [107,77,32],
                [126,142,58] if scale else [231,195,114],smooth(.05,.81,t))
        c = mix(c,[231,159,93],.31*edge+.6*smooth(.69,1,t))
    c *= rng.uniform(.89,1.12)
    c *= col(.84+.16*smooth(.02,.73,t)+.04*rib)
    # The upper and lower surfaces share a grain across the rounded edge.
    center = rng.uniform(.175,.46) if armour else rng.uniform(.785,.87)
    span = (.19 if armour else .108)
    tex = uv(center+span*u,.022+(offset*.5+.5)*.24+t*.713)
    patch('Armour' if armour else 'Florets',poses,c,tex,loop=True,tangent=(side,1))
    if armour or flower:
        dew(poses,(4,9,12,3)[tier], (2.4,3.8,3.6,2.2)[tier])


def rosette():
    # Bulb at the soil line. All six rings emerge from the same swollen root.
    t = np.linspace(0,1,11)[:,None]
    az = np.arange(32)[None,:]*PI/16
    r = 162*np.sin(PI*(.158+.841*t))**.61*(1+.05*np.cos(az*10+t))
    y = 113*smooth(.28,1,t)
    bulb = col(r*np.cos(az))*X+col(y)*Y+col(r*np.sin(az))*Z
    patch('Armour',[bulb],mix([48,31,20],[104,99,50],t),
          uv(.061+az*.085,.15+t*.6),loop=True,flip=True,
          tangent=(col(-np.sin(az))*X+col(np.cos(az))*Z,-1))
    for tier,(count,offset) in enumerate([(9,-.08),(8,.37),(8,.004),(10,.257),(11,.14),(9,.32)]):
        for i in range(count):
            angle = 2*PI*i/count+offset+rng.uniform(-.036,.036)
            leaf(tier,angle)


# Centreline sections for upper blade and the two jaw rails. One shared
# receptacle draws back under the rosette once the pouch is pleated.
UPPER = [
    [[-29,93],[-30,203],[3,328],[84,435],[170,520],[256,595],[328,642],[364,659]],
    [[-73,79],[-40,184],[16,306],[126,383],[221,436],[309,481],[387,511],[423,521]],
    [[-100,81],[-65,166],[-4,249],[98,281],[219,280],[326,277],[417,276],[480,274]],
    [[-187,69],[-155,126],[-81,206],[14,238],[80,239],[151,227],[212,214],[248,202]],
    [[-217,58],[-193,98],[-115,163],[-28,202],[69,204],[139,198],[187,185],[217,174]],
    [[-230,51],[-196,86],[-112,136],[-25,168],[43,177],[109,171],[152,159],[179,148]],
]
LOWER = [
    [[-10,92],[28,190],[78,258],[161,289],[268,316],[372,354],[448,391],[508,426]],
    [[-25,85],[8,184],[78,238],[178,270],[285,293],[382,325],[459,359],[500,382]],
    [[-62,78],[-23,150],[58,218],[125,231],[225,237],[321,241],[395,244],[492,249]],
    [[-143,71],[-98,125],[-39,173],[39,188],[112,192],[173,193],[231,187],[260,176]],
    [[-188,55],[-129,95],[-58,132],[15,153],[92,160],[157,165],[207,157],[232,149]],
    [[-206,51],[-138,81],[-63,114],[6,133],[62,137],[116,136],[161,130],[193,123]],
]


def blade():
    rows, cols = 57, 34
    t = np.linspace(0,1,rows)[:,None]
    angle = np.arange(cols)[None,:]*2*PI/cols
    u, v = np.sin(angle), np.cos(angle)
    ridge = smooth(.31,.997,np.cos(u*PI*5))
    poses = []
    for k, spine in enumerate(UPPER):
        x, y = spine[-1]
        hook = [[x+16,y+1],[x+29,y-4],[x+35,y-15],[x+34,y-27]]
        p = curve(spine+hook,t)
        axis = unit(np.gradient(p,axis=0))
        n = col(-axis[...,1])*X+col(axis[...,0])*Y
        hx = col(p[...,0])*X+col(p[...,1])*Y
        width = PchipInterpolator(np.linspace(0,1,12),[45,59,61,56,46,34,21,11,9,7,5,.45])(t)
        width *= [1,1,.95,.91,.85,.77][k]
        height = PchipInterpolator(np.linspace(0,1,12),[24,26,24,16,14,12,8,7.3,6.6,5.3,3.8,.4])(t)
        height *= [1,1,.89,.86,.81,.76][k]
        arch = (1-u*u)*width*.19
        relief = height*(1+ridge*.196)*np.sign(v)*abs(v)**.74
        poses.append(hx+col(arch+relief)*n+col(width*u)*Z)
    c = mix([149,109,48],[169,171,54],smooth(.046,.27,t))
    c = mix(c,[245,178,40],.45*smooth(.17,.55,-v)+.8*smooth(.92,1,abs(u)))
    c = mix(c,[202,144,42],smooth(.50,1,t))
    c *= col(.86+.38*ridge)
    patch('Bill',poses,c,uv(.825+.14*u,t*.976+.012),loop=True,tangent=(Z,1))
    dew(poses,42,2.8)


def pouch():
    rows, cols = 59, 43
    t = np.linspace(0,1,rows)[:,None]
    u = np.linspace(-1,1,cols)[None,:]
    a = u*PI*.50
    bag = []
    rails = [[],[]]
    for k, spine in enumerate(LOWER):
        p = curve(spine,t)
        depth = PchipInterpolator(np.linspace(0,1,8),[2,25,53,89,126,133,77,1.3])(t)
        width = PchipInterpolator(np.linspace(0,1,8),[3,31,64,100,107,94,58,1.5])(t)
        sag = [1,.88,.57,.45,.36,.33][k]
        stretch = [1,.97,.74,.57,.47,.44][k]
        fold = [0,.28,1,.85,.78,.70][k]
        depth *= sag
        width *= stretch
        z = width*np.sin(a)
        # Cheeks rounding out beneath the rails. As they draw together,
        # four off-axis ridges gather excess membrane along the jaw.
        hanging = np.maximum(0,np.cos(a))**.81
        pleat = (1-abs(u)**3)*np.sin(PI*(abs(u)*6.8+.51*np.sin(8*t+a)-.28*np.cos(17*t)))
        z *= 1+.115*hanging+.42*pleat*fold+.012*np.sin(a*12+t*7)
        y = p[...,1]-depth*hanging*(1+.035*pleat*fold+.13*fold*np.sin(t*17+2*u))
        x = p[...,0] - .15*depth*hanging*(.4+smooth(.37,.95,t))
        bag.append(col(x)*X + col(y)*Y + col(z)*Z)
        for j, sign in enumerate([-1,1]):
            # Continue the gold margin down around the lip.
            tip_x, tip_y = spine[-1]
            end = [[tip_x+8,tip_y+.3],[tip_x+13,tip_y-3],[tip_x+14,tip_y-11]]
            h = np.linspace(0,1,rows+15)[:,None]
            path = np.concatenate((p,curve([spine[-1]]+end,np.linspace(0,1,16)[1:,None])))
            reach = np.concatenate((width,np.linspace(width[-1],0,16)[1:]))
            pts = col(path[...,0])*X+col(path[...,1])*Y+sign*col(reach)*Z
            axis = unit(np.gradient(pts,axis=0))
            normal = unit(np.cross(Z,axis))
            side = np.cross(axis,normal)
            theta = np.arange(19)[None,:]*2*PI/19
            ru, rv = np.sin(theta), np.cos(theta)
            radius = PchipInterpolator([0,.086,.165,.29,.45,.63,.79,.9,1],
                                         [29,31,25,10,5.7,4.6,5.2,4.2,.36])(h)
            radius *= [1,1,.91,.86,.78,.75][k]
            rib = smooth(.34,.98,np.cos(ru*PI*3))
            rails[j].append(pts + col((1+.12*rib)*radius*ru)*side+col(radius*rv)*normal)
    cream = mix([133,79,31],[251,187,78],smooth(.07,.33,h))
    cream = mix(cream,[255,224,129],smooth(.18,.93,rv)*.6)
    for trail in rails:
        patch('Bill',trail,cream,uv(.85+.118*ru,.015+h*.96),loop=True,tangent=(Z,1))
        dew(trail,19,1.9)
    # Pouch UV runs from root to hook and around the hollow section.
    c = mix([107,47,24],[255,243,216],smooth(.17,.43,t))
    patch('Pouch',bag,c,uv(t*.996+.002,u*.498+.5),flip=True,tangent=(np.gradient(bag[0], axis=0),1))


if __name__ == '__main__':
    finishes()
    rosette()
    blade()
    pouch()
    export()
