"""Build the original Barkjaw skin. Use --reuse to skip remeshing."""
import sys
import json
import struct
import numpy as np
import sculpt_ox
import coat_ox
import mesh
import mouth


def tangents(attrs, faces):
    a,b,c = faces.T
    p,uv,n = [attrs[k] for k in ('POSITION', 'TEXCOORD_0', 'NORMAL')]
    ab,ac = p[b]-p[a], p[c]-p[a]
    du,dv = (uv[b]-uv[a]).T
    eu,ev = (uv[c]-uv[a]).T
    handed = np.sign(du*ev-dv*eu)
    tang = mesh.unit(mesh.col(ev)*ab-mesh.col(dv)*ac)*mesh.col(handed)
    bitang = mesh.unit(mesh.col(du)*ac-mesh.col(eu)*ab)*mesh.col(handed)
    u,v = np.zeros_like(n), np.zeros_like(n)
    for i in faces.T:
        np.add.at(u,i,tang)
        np.add.at(v,i,bitang)
    u -= n*mesh.col(mesh.dot(n,u))
    missing = mesh.norm(u)<1e-8
    if missing.any():
        normals = n[missing]
        u[missing] = np.cross(normals,np.eye(3)[np.argmin(abs(normals),axis=1)])
    w = np.where(mesh.dot(np.cross(n,u),v)<0,-1.,1.)
    return np.column_stack((mesh.unit(u),w))


def export():
    # The shared GLB writer uses mm. Convert our centimetres, then give
    # the exported skin and skeleton their species-specific names.
    for _,pivot in mesh.joints.values():
        pivot *= 10
    for (_,name),parts in mesh.batches.items():
        for attrs,faces in parts:
            attrs['POSITION'] *= 10
            attrs['JOINTS_0'][attrs['WEIGHTS_0']==0] = 0
            if 'normalTexture' in mesh.mats[name]:
                attrs['TANGENT'] = tangents(attrs,faces)
    path = sculpt_ox.TEMP/'bind.glb'
    mesh.export(path)
    buf = path.read_bytes()
    size = struct.unpack_from('<I',buf,12)[0]
    scene = json.loads(buf[20:20+size])
    binary = buf[20+size:]
    scene['asset']['generator'] = 'Shipwreck RPG / Barkjaw'
    scene['skins'][0]['name'] = 'Ox'
    scene['meshes'][0]['name'] = scene['nodes'][-1]['name'] = 'Barkjaw'
    js = json.dumps(scene,separators=(',', ':')).encode()
    js += b' '*(-len(js)%4)
    header = struct.pack('<4sIII4s',b'glTF',2,20+len(js)+len(binary),len(js),b'JSON')
    (sculpt_ox.HOME/'barkjaw.glb').write_bytes(header+js+binary)


if __name__ == '__main__':
    sculpt_ox.rig()
    coat_ox.textures()
    coat_ox.hide(*sculpt_ox.body('--reuse' in sys.argv))
    coat_ox.mane()
    coat_ox.hooves()
    mouth.face()
    export()
