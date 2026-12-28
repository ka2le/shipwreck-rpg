"""The white rabbit. It has the joints of the Rime Antler, by name and order, so that one body can grow into the other.
Run with numpy, scipy, Pillow, scikit-image, fast-simplification. Modelling units cm, Y up, nose along +Z."""
from pathlib import Path
import importlib.util
import json
import struct
import sys
import numpy as np

HOME = Path(__file__).parent.resolve()
spec = importlib.util.spec_from_file_location('antler', HOME.parents[2]/'game/wildlife/rimeantler/sculpt.py')
antler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(antler)
from mesh import (batches, joint, joints, ball, patch, material, mesh,
                  tube, export, mix, smooth, tau, unit, norm, col, Y)

Hide, weights = antler.Hide, antler.weights
sides = [(-1, 'R'), (1, 'L')]
poll = np.array([0, 109, 45])
legs = {
    # Hip and shoulder, knee and elbow, heel and wrist, ball of the foot
    'Rear': [[17, 50, -30], [27, 34, 4], [24, 9, -36], [25, 6, 2]],
    'Fore': [[14, 64, 24], [15, 43, 17], [12, 19, 30], [11.5, 6.5, 33]]
}


def rig():
    joint('Chest', None, [0, 58, 0])
    joint('Ruff', 'Chest', [0, 80, 22])
    joint('Throat', 'Ruff', [0, 96, 35])
    joint('Poll', 'Throat', poll)
    joint('Chin', 'Poll', poll+[0, -5, 12])
    joint('Tail', 'Chest', [0, 40, -58])
    for s, side in sides:
        joint('Ear'+side, 'Poll', poll+[s*6, 16, -3])
        joint('Lid'+side, 'Poll', poll+[s*10.4, 5.5, 14.5])
        for leg, pivots in legs.items():
            parent = 'Chest'
            for part, pivot in zip(['', 'Upper', 'Lower', 'Foot'], pivots):
                name = leg+part+side
                joint(name, parent, np.array(pivot)*[s, 1, 1])
                parent = name


def body():
    b = Hide([-50, -3, -82], [50, 146, 92], .72)
    for centre, radii, k in [
        ([0, 45, -31], [29, 36, 34], 14), ([0, 60, -14], [25, 35, 34], 15),
        ([0, 67, 9], [22, 33, 26], 14), ([0, 48, 6], [22, 24, 32], 12)
    ]:
        b.oval('Chest', centre, radii, k)
    b.oval('Ruff', [0, 80, 24], [18, 24, 19], 12)
    b.oval('Ruff', [0, 72, 34], [15, 15, 12], 9)
    b.oval('Throat', [0, 97, 36], [13, 17, 14], 10)
    b.oval('Tail', [0, 38, -64], [10.5, 12, 11], 4)
    for s, side in sides:
        hip, knee, heel, ball_ = [np.array(p)*[s, 1, 1] for p in legs['Rear']]
        # The thigh is one broad curve from the rump to the knee. The long foot lies flat under it.
        b.oval('Rear'+side, [s*23, 41, -17], [13.5, 27, 27], 9)
        b.sweep('Rear'+side, [[*hip, 15], [s*24, 42, -14, 15.5], [*knee, 10]], 8)
        b.sweep('RearUpper'+side, [[*knee, 9.6], [s*26.5, 21, -12, 8.6], [s*25, 13, -27, 7], [*heel, 5.8]], 5)
        b.sweep('RearLower'+side, [[*heel, 5.8], [s*24.5, 7, -22, 6], [*(ball_-[0, 0, 8]), 6.5]], 4)
        b.sweep('RearFoot'+side, [[*(ball_-[0, 0, 7]), 6.4], [*ball_, 6.9], [s*25.4, 5.5, 13, 6]], 3)
        for i in (-1, 0, 1):
            b.oval('RearFoot'+side, [s*25.4+i*4.1, 4.8, 17-abs(i)*2.6], [2.7, 3.9, 6.2], 2)
        top, elbow, wrist, paw = [np.array(p)*[s, 1, 1] for p in legs['Fore']]
        b.oval('Fore'+side, [s*13.5, 60, 20], [10.5, 19, 15], 9)
        b.sweep('Fore'+side, [[*top, 11], [s*15, 52, 19, 10.5], [*elbow, 8.8]], 6)
        b.sweep('ForeUpper'+side, [[*elbow, 8.6], [s*13.8, 31, 23, 7], [*wrist, 5.3]], 4)
        b.sweep('ForeLower'+side, [[*wrist, 5.2], [s*11.8, 12, 32, 5], [*paw, 5.4]], 3)
        b.oval('ForeFoot'+side, [s*11.5, 5.4, 37], [6, 5.3, 9], 3)
        for i in (-1, 0, 1):
            b.oval('ForeFoot'+side, [s*11.5+i*3.4, 4, 44-abs(i)*1.8], [2.3, 3.4, 4.6], 1.6)
    skull(b)
    p, f, n, ao, ids = b.surface(13200)
    p[:, 1] = np.maximum(p[:, 1], .1)
    x, y, z = p.T
    ji, wt = weights(p, f, ids)
    q = p-poll
    face = smooth(34, 27, norm(q-[0, 0, 12]))*smooth(88, 98, y)
    # Snow above, a breath of blue below and in the folds, and a little warmth where the light goes through.
    c = mix([252, 250, 244], [206, 214, 226], .7*smooth(.05, -.95, n[:, 1])+.25*smooth(34, 4, y))
    c = mix(c, [236, 226, 210], .55*smooth(8, 0, y)+.3*smooth(24, 40, q[:, 2])*face)
    c = mix(c, [226, 205, 190], .7*smooth(7.6, 4.4, np.hypot((q[:, 2]-14.5), (q[:, 1]-5.5)))*face)
    c = mix(c, [214, 188, 176], .75*smooth(6.5, 2.5, norm((q-[0, -4, 38])*[.8, 1, 1])))
    c = c*col(.35+.65*ao)
    # How long the coat is, in tenths of a metre, and how far a hair hangs instead of standing.
    length = .34+.1*smooth(20, 60, y)
    length += .36*smooth(16, 34, z)*smooth(104, 92, y)*smooth(52, 70, y)*smooth(.1, .7, n[:, 2])
    length += .42*smooth(-50, -58, z)*smooth(56, 46, y)*smooth(18, 26, y)
    length = length*(1-face)+(.11+.2*smooth(17, 5, q[:, 2])*smooth(6, -6, q[:, 1]))*face
    length *= .3+.7*smooth(3, 17, y)
    length *= 1-.86*smooth(9, 5.2, norm(q-[0, -4.5, 36.5]))
    length *= 1-.8*smooth(7.4, 5, norm((q*[0, 1, 1])-[0, 5.5, 14.5]))*face
    mesh('Rime', (ji, wt), p, f, c, n, np.column_stack((length, .5+.5*smooth(30, 80, y))))


def skull(h):
    for c, r, k in [
        ([0, 5.5, 4], [12.6, 13.4, 15], 6), ([0, 3, 14], [11.2, 11, 13.5], 6),
        ([0, -.5, 24], [8, 8.2, 11], 5), ([0, -4, 31], [6.7, 6, 7.2], 4), ([0, -9.5, 24], [5.2, 4.4, 9], 4)
    ]:
        h.oval('Poll', poll+c, r, k)
    for s, _ in sides:
        h.oval('Poll', poll+[s*7.2, -4.6, 11], [6.6, 8.6, 10], 5)
        h.oval('Poll', poll+[s*3.4, -5.6, 33], [4.2, 3.7, 4.8], 2)
        h.oval('Poll', poll+[s*8.3, 10.4, 13], [4.4, 3, 7], 4)
        h.oval(None, poll+[s*13.6, 5.5, 15.4], [4.3, 4.2, 5], 1.6)


def face():
    nose = Hide([-8, -14, 28], [8, 6, 46], .3)
    nose.oval('Poll', [0, -2.7, 37.4], [3.1, 1.9, 2.1], 1)
    nose.oval('Poll', [0, -4.4, 37.6], [1.3, 2, 1.6], .8)
    for s, _ in sides:
        nose.oval(None, [s*2.1, -3, 39.3], [.8, .75, 1], .3)
    p, f, n, ao, _ = nose.surface(420)
    mesh('Gloss', 'Poll', p+poll, f, mix([196, 142, 132], [120, 78, 74], smooth(.3, -.8, n[:, 1]))*col(ao), n)
    for s, side in sides:
        tube('Soft', 'Poll', [[*(poll+[s*x, y, z]), r] for x, y, z, r in
             [(0, -5.8, 38.2, .3), (.5, -8, 37.2, .34), (3, -9.3, 34.8, .3), (5.3, -8.7, 31.5, .12)]], [122, 88, 82], 5, 9)
        eye(s, side)
        ear(s, side)
        for i in range(6):
            a, b = -.35+.17*i, 15+3.2*((i*2) % 5)
            root = poll+[s*(4.6+.4*(i % 3)), -4.1-1.1*(i//2), 34.6-.9*(i % 3)]
            way = unit(np.array([s, a*.55, .28-.07*i]))
            tube('Soft', 'Poll', [[*root, .13], [*(root+way*b*.5+[0, .8, 0]), .1], [*(root+way*b-[0, 1.2+.4*i, 1.5]), .03]], [238, 236, 230], 3, 7)


def eye(s, side):
    # Large, dark and set to the side. A warm iris that only shows in the light, and a wet rim.
    out = unit(np.array([s, .1, .34]))
    tangent = unit(np.array([-.34*s, 0, 1]))
    up = np.cross(tangent, out)*s*-1
    up *= np.sign(up[1])
    centre, bone, basis = poll+[s*9.6, 5.5, 14.7], 'Lid'+side, [tangent, up, out]
    ball('Gloss', bone, centre, [4.3, 3.9, 3.3], [58, 34, 26], basis, 18, 11)
    ball('Gloss', bone, centre+2.05*out, [3.05, 2.9, 1.5], [104, 58, 34], basis, 18, 8)
    ball('Gloss', bone, centre+2.55*out, [2.25, 2.3, 1.2], [15, 9, 9], basis, 16, 8)
    ball('Gloss', bone, centre+3.45*out+1.15*up+.75*tangent, [.62, .66, .3], [250, 250, 246], basis, 8, 5)
    for top in (-1, 1):
        knots = []
        for a in np.linspace(-np.pi/2, np.pi/2, 9):
            p = centre+tangent*4.55*np.sin(a)+up*top*3.75*np.cos(a)+out*(.35+1.15*np.cos(a))
            knots.append([*p, .3+.42*np.cos(a)])
        tube('Soft', bone, knots, [92, 66, 60], 6, 15)


def ear(s, side):
    # A long spoon, closed at the foot and open towards the front, with a thin rolled rim.
    base = poll+[s*6, 14, -3]
    t = np.linspace(0, 1, 22)[:, None]
    a = np.arange(28)*tau/28
    wide = (.36+.64*np.sin(np.pi*np.clip(t, 0, 1)**.86*.86+.12)**1.1)*np.sqrt(np.clip(1-t**7, .0004, 1))
    u = wide*10.4*np.sin(a)
    inside = smooth(-.05, .5, np.cos(a))
    # Both skins follow one curl. The inner one lies a finger's breadth before the outer one.
    curl = 5.6*(1-t*.45)*(np.abs(np.sin(a))**2.2)*wide
    v = curl-1.7*wide*(1-inside)*np.abs(np.cos(a))**.5-.35*inside
    lean = 12*t+4*t*t
    back = -13*t-9*t*t
    p = base+np.stack((s*(lean+.93*u-.3*v), 66*t-.1*u*0-1.5*(1-t), back+.9*v+.3*u*0+.34*u), 2)
    warm = inside*smooth(0, .12, t)*(1-smooth(.8, 1, t))*smooth(.98, .74, np.abs(np.sin(a)))
    hue = mix([250, 248, 242], [226, 168, 154], warm*.86)
    hue = mix(hue, [170, 190, 212], .55*smooth(.86, 1, t)*(1-warm)*np.ones_like(a))
    fur = np.where(warm > .2, .035, .13)*np.ones_like(a)*(1-.6*smooth(.85, 1, t))
    middle = base+np.stack(np.broadcast_arrays(s*lean, 66*t, back+1.2), 2)
    patch('Rime', 'Ear'+side, p, hue, p-middle, uv=np.stack((fur, 1+0*fur), 2))


def bake():
    rig()
    for name, rough in [('Rime', .84), ('Gloss', .16), ('Soft', .6)]:
        material(name, rough)
    body()
    face()
    for _, pivot in joints.values():
        pivot *= 10
    for parts in batches.values():
        for attrs, _ in parts:
            attrs['POSITION'] *= 10
    path = HOME/'rabbit.glb'
    export(path)
    buf = path.read_bytes()
    size = struct.unpack_from('<I', buf, 12)[0]
    gltf = json.loads(buf[20:20+size])
    gltf['asset']['generator'] = 'Shipwreck RPG / White rabbit'
    gltf['skins'][0]['name'] = 'Rabbit'
    gltf['meshes'][0]['name'] = gltf['nodes'][-1]['name'] = 'White rabbit'
    js = json.dumps(gltf, separators=(',', ':')).encode()
    js += b' '*(-len(js) % 4)
    binary = buf[20+size:]
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 20+len(js)+len(binary), len(js), b'JSON')+js+binary)


if __name__ == '__main__':
    bake()
