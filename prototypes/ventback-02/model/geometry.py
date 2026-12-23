"""Read the Solo bind mesh, retain calculated tangents and pack two independent GLBs."""
import io
import json
import struct
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import sparse

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / "creatures-01" / "solo.glb"


def smooth(a, b, x):
    u = np.clip((x-a)/(b-a), 0, 1)
    return u*u*(3-2*u)


def unit(x):
    return x / np.maximum(1e-10, np.linalg.norm(x, axis=-1, keepdims=True))


class Solo:
    def __init__(self,path=SOURCE):
        b = path.read_bytes()
        n = struct.unpack_from('<I', b, 12)[0]
        self.g = json.loads(b[20:20+n])
        self.data = memoryview(b)[28+n:]

    def view(self, i):
        v = self.g['bufferViews'][i]
        return self.data[v['byteOffset']:v['byteOffset']+v['byteLength']]

    def array(self, i):
        a = self.g['accessors'][i]
        array = np.frombuffer(self.view(a['bufferView']), {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        return array.reshape(a['count'], -1).copy()

    def image(self, i):
        return np.array(Image.open(io.BytesIO(self.view(self.g['images'][i]['bufferView']))))/255.

    def parts(self):
        for primitive in self.g['meshes'][0]['primitives']:
            a = {name:self.array(i) for name,i in primitive['attributes'].items()}
            yield Part(primitive['material'], a, self.array(primitive['indices']).reshape(-1,3).astype(np.int32))


class Part:
    def __init__(self, mat, attr, tri):
        self.mat, self.a, self.tri = mat, attr, tri
        self.p = attr['POSITION']
        self.c = attr['COLOR_0']
        self.uv = attr.get('TEXCOORD_0')
        # Connected islands in the source identify each horn and overlapping scale.
        idx = tri.reshape(-1)
        graph = sparse.coo_matrix((np.ones(len(idx)), (idx,tri[:,[1,2,0]].ravel())), shape=(len(self.p),)*2)
        self.group = sparse.csgraph.connected_components(graph, directed=False)[1]

    def weight(self, *joints):
        return (np.isin(self.a['JOINTS_0'], joints)*self.a['WEIGHTS_0']).sum(1)

    def smooth_basis(self):
        # Share shading between UV cuts and coincident poles. Rebuild the tangent
        # plane after stretching the limbs, reshelling the plates and turning the skull.
        _, weld = np.unique(self.p.round(5),axis=0,return_inverse=True)
        a,b,c = self.tri.T
        s, t = self.p[b]-self.p[a], self.p[c]-self.p[a]
        face = np.cross(s,t)
        area = np.linalg.norm(face,axis=1)
        def sum_at_vertices(values):
            dst = np.zeros_like(self.p)
            for column in self.tri.T:
                np.add.at(dst,weld[column],values)
            return dst[weld]
        n = unit(sum_at_vertices(unit(face)*np.sqrt(area[:,None])))
        bad = np.linalg.norm(n,axis=1)<.999
        n[bad] = self.a['NORMAL'][bad]
        self.a['NORMAL'] = n
        if self.uv is None:
            return
        u,v = (self.uv[b]-self.uv[a]).T
        x,y = (self.uv[c]-self.uv[a]).T
        sign = np.sign(u*y-x*v)[:,None]
        tangent = sum_at_vertices(sign*(s*y[:,None]-t*v[:,None]))
        bitangent = sum_at_vertices(sign*(t*u[:,None]-s*x[:,None]))
        tangent -= (tangent*n).sum(1)[:,None]*n
        fallback = np.linalg.norm(tangent,axis=1)<1e-8
        tangent[fallback] = np.cross(n[fallback],np.eye(3)[np.argmin(abs(n[fallback]),axis=1)])
        tangent = unit(tangent)
        flip = ((np.cross(n,tangent)*bitangent).sum(1)<0)
        self.a['TANGENT'] = np.c_[tangent, np.where(flip,-1.,1.)]

    def reduce(self, goal, preserve_floor=True):
        # The simplifier only selects triangles. No changes to the authored normals,
        # skin or UVs of the surviving vertices.
        if len(self.tri)>goal:
            attr = np.c_[self.a['NORMAL'], np.sqrt(self.c.clip(0,1))]
            payload = (struct.pack('<IIII',len(self.p),self.tri.size,goal,preserve_floor) +
                       self.p.astype('<f4').tobytes() + attr.astype('<f4').tobytes() +
                       self.tri.astype('<u4').tobytes())
            data = subprocess.run(['node',HERE/'reduce.mjs'],input=payload,stdout=subprocess.PIPE,check=True)
            self.tri = np.frombuffer(data.stdout,'<u4').reshape(-1,3)
        p,q,r = self.p[self.tri].transpose(1,0,2)
        faces = self.tri[np.linalg.norm(np.cross(q-p,r-p),axis=1)>1.e-10]
        keep, tri = np.unique(faces.ravel(), return_inverse=True)
        self.tri = tri.reshape(-1,3)
        self.a = {key:val[keep] for key,val in self.a.items()}
        self.p,self.c,self.uv = self.a['POSITION'],self.a['COLOR_0'],self.a.get('TEXCOORD_0')


class Asset:
    def __init__(self, name):
        self.bin = bytearray()
        self.g = dict(asset=dict(version='2.0', generator='Shipwreck RPG / Warm ledge'),
                      scenes=[dict(nodes=[0])], scene=0, nodes=[dict(name=name,mesh=0)],
                      accessors=[], bufferViews=[], images=[], textures=[], materials=[],
                      meshes=[dict(name=name,primitives=[])])

    def add(self, name, obj):
        group = self.g.setdefault(name,[])
        group.append(obj)
        return len(group)-1

    def append(self, data, target=None):
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        v = dict(buffer=0,byteOffset=len(self.bin),byteLength=len(data))
        if target: v['target'] = target
        self.bin.extend(data)
        return self.add('bufferViews',v)

    def attr(self, data, semantic=''):
        data = np.asarray(data)
        if data.ndim==1: data=data[:,None]
        dtype = '<f4'
        if semantic=='JOINTS_0':
            dtype='u1'
        elif semantic=='INDEX':
            dtype='<u2' if data.max()<65535 else '<u4'
        elif semantic=='WEIGHTS_0':
            q = np.rint(data*255).astype(int)
            row = np.arange(len(data))
            q[row,q.argmax(1)] += 255-q.sum(1)
            assert q.min()>=0 and q.max()<=255
            dtype,data='u1',q
        target = 34963 if semantic=='INDEX' else (34962 if semantic and semantic!='TIME' else None)
        v = self.append(data.astype(dtype).tobytes(),target)
        a = dict(bufferView=v, count=len(data), componentType={'<u2':5123,'<u4':5125,'<f4':5126,'u1':5121}[dtype],
                 type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[data.shape[1]])
        if semantic=='WEIGHTS_0': a['normalized']=True
        if semantic in ('POSITION','TIME'):
            a.update(min=data.min(0).tolist(),max=data.max(0).tolist())
        return self.add('accessors',a)

    def texture(self, name, pixels, quality=94):
        stream = io.BytesIO()
        Image.fromarray(np.rint(pixels.clip(0,1)*255).astype(np.uint8)).save(stream,'JPEG',quality=quality,subsampling=0)
        image = self.add('images',dict(name=name, mimeType='image/jpeg',bufferView=self.append(stream.getvalue())))
        return dict(index=self.add('textures',dict(source=image)))

    def primitive(self, part):
        attrs = part.a
        if 'WEIGHTS_0' in attrs:
            attrs['JOINTS_0'][np.rint(255*attrs['WEIGHTS_0'])==0]=0
        self.g['meshes'][0]['primitives'].append(dict(
            indices=self.attr(part.tri.ravel(),'INDEX'),material=part.mat,
            attributes={name:self.attr(a,name) for name,a in attrs.items()}))

    def export(self, filename):
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        self.g['buffers']=[dict(byteLength=len(self.bin))]
        s = json.dumps(self.g,separators=(',',':'),allow_nan=False).encode()
        s += b' '*(-len(s)%4)
        head = struct.pack('<4sIIII',b'glTF',2,28+len(s)+len(self.bin),len(s),0x4e4f534a)
        contents = head+s+struct.pack('<II',len(self.bin),0x004e4942)+self.bin
        (HERE/filename).write_bytes(contents)
        tris = sum(self.g['accessors'][p['indices']]['count']//3 for p in self.g['meshes'][0]['primitives'])
        print(filename, len(contents), 'bytes,',tris,'triangles')
