"""Reduce the master after grooming to retain its exact posture and markings."""
from pathlib import Path
import struct
import subprocess

import numpy as np
from PIL import Image

from geometry import maps, parts, materials

BUDGET = {
    'Marbled hide': 23500,
    'Suction rims': 10400,
    'Soft tissue': 1960,
    'Nose and lids': 1300,
    'Cornea': 820,
    'Catchlight': 192,
    'Tactile whiskers': 3350,
}


def reduce_surface(attrs, faces, limit):
    p = attrs['POSITION']
    extra = np.column_stack((attrs['NORMAL'], attrs['COLOR_0']/255))
    arrays = [p.astype('<f4'), extra.astype('<f4'), faces.astype('<u4')]
    data = struct.pack('<3I', len(p), faces.size, limit)+b''.join(a.tobytes() for a in arrays)
    script = Path(__file__).with_name('simplify.mjs')
    result = subprocess.run(['node', str(script)], input=data, stdout=subprocess.PIPE, check=True)
    return np.frombuffer(result.stdout, dtype='<u4').reshape(-1,3)


def optimize():
    for name, fragments in parts.items():
        attrs = {key:np.concatenate([a[key] for a,_ in fragments]) for key in fragments[0][0]}
        offsets = np.cumsum([0]+[len(a['POSITION']) for a,_ in fragments[:-1]])
        faces = np.concatenate([f+o for (_,f),o in zip(fragments, offsets)])
        if name in BUDGET:
            faces = reduce_surface(attrs, faces, BUDGET[name])
        else:
            # Thin by whole locks, keeping the original colour, lay and length.
            # Widen the remaining fibres slightly for continuity at a distance.
            locks = name=='Wet underfur'
            size, triangles, keep = (6,4,3950) if locks else (5,3,2260)
            p = attrs['POSITION'].reshape(-1,size,3)
            width = (p[:,1]-p[:,0])*(.23 if locks else .20)
            p[:,0:4:2] -= width[:,None]
            p[:,1:4:2] += width[:,None]
            if locks:
                p[:,4] -= width
                p[:,5] += width
            p[:,:,1] = np.maximum(.0005,p[:,:,1])
            faces = faces[:triangles*keep]
        used, inverse = np.unique(faces.ravel(), return_inverse=True)
        parts[name] = [({key:a[used] for key,a in attrs.items()}, inverse.reshape(-1,3))]
    for key, tex in maps.items():
        maps[key] = tex.resize((tex.width//2,tex.height//2),Image.Resampling.LANCZOS)
    materials['Wet underfur']['alphaCutoff'] = .26
