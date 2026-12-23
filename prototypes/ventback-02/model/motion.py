"""Two looped, grounded performances of the thermoregulatory display."""
import numpy as np
from scipy.spatial.transform import Rotation

from geometry import smooth


def rig(asset,solo):
    g=asset.g
    g['nodes']=solo.g['nodes']
    g['scenes']=solo.g['scenes']
    g['skins']=solo.g['skins']
    g['skins'][0]['inverseBindMatrices']=asset.attr(solo.array(57))
    for guard,duration in ((False,6),(True,4.5)):
        anim={'name':'Guard' if guard else 'Ledge watch','samplers':[],'channels':[]}
        t=np.linspace(0,duration,round(duration*24)+1)
        time=asset.attr(t,'TIME')
        def key(node,path,values):
            # Seal the wrap exactly, including the staggered vents.
            values[-1]=values[0]
            target=dict(path=path,node=node)
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=target))
            anim['samplers'].append(dict(input=time,output=asset.attr(values)))
        def transform(node,pivot=(0,0,0),shift=(0,0,0),angles=None,scale=None):
            centre=np.broadcast_to(pivot,(len(t),3)).copy().astype(float)
            moved=centre.copy()
            if scale is not None:
                s=np.array(np.broadcast_arrays(*scale,t)[:3]).T.copy()
                moved*=s
                key(node,'scale',s)
            if angles is not None:
                q=Rotation.from_euler('xyz', np.array(np.broadcast_arrays(*angles,t)[:3]).T)
                moved=q.apply(moved)
                key(node,'rotation',q.as_quat())
            v=centre-moved+np.array(np.broadcast_arrays(*shift,t)[:3]).T
            key(node,'translation',v)
        def beat(a,b,c,d):
            return smooth(a,b,t)*(1-smooth(c,d,t))

        phase=2*np.pi*t/duration
        breath=.5-.5*np.cos(phase*(1 if guard else 2))
        watch=beat(.35,1.3,2.1,3.8) if guard else beat(1.68,2.43,3.95,5.37)
        brace=beat(.05,.81,2.18,4.09)*guard
        cry=beat(1.1,1.62,2.1,3.02)*guard
        recoil=beat(1.39,1.72,1.85,2.57)*guard
        lift=.016*breath+.098*brace
        transform(3,(-.31,.6,0),(-.057*brace+.03*recoil,lift,0),angles=(0,.009*watch,-.033*brace))
        transform(4,(0,.34,0),scale=(1,1+.013*breath+.019*brace,1+.031*breath+.038*brace))
        transform(5,(-1.41,.84,.025),(0,.018*breath,0),
                  (-.025*watch,.078*watch+.118*brace,-.025*breath-.161*brace+.044*recoil))
        gape=.34*cry-.005*breath
        transform(6,(-1.87,.772,.102),angles=(.198*gape,0,.98*gape))
        for eye,side in ((7,1),(20,-1)):
            blink=beat(3.41,3.52,3.56,3.78) if guard else beat(4.62,4.74,4.78,4.97)
            transform(eye,shift=(.013*side*blink,-.195*blink,.058*side*blink))
            for i in range(4):
                flue=12+i*2+(13 if side==-1 else 0)
                spread=beat(.98+.072*i,1.61+.072*i,2.1+.08*i,3.12+.08*i)*guard
                hinge=([-.86,-.14,.6,1.18][i],[1.61,1.52,1.39,1.33][i],side*.317)
                transform(flue,hinge,angles=(side*(.018*breath+.159*spread),0,.087*spread))
        # Two elbow roots are siblings of the spine. Feet stay on 'planted'.
        for node in (9,22):
            transform(node,shift=(-.018*brace,.04*brace,0))
        for i,pivot in enumerate(((2.9,.55,.64),(3.04,.55,.91),(3.04,.55,1.31),(2.93,.55,1.61))):
            fold=beat(.29+.086*i,1.4+.064*i,2.32+.073*i,4.1+.072*i)*guard
            transform(37+i,pivot,angles=(0,-.015*fold-.005*breath,-.019*fold-.006*breath))
        asset.add('animations',anim)
