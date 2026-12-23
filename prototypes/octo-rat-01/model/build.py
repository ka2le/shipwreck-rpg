"""Rebuild octo-rat.glb with Python 3 and the packages in requirements.txt."""
from pathlib import Path
from sculpt import surface_maps, joint, joints, parts, write_glb
from coat import pelt
from face import eye, ear, snout
from arms import limbs, tentacle, rat_tail, DROP
from motion import motion


def build():
    joint('Root',[0,0,0])
    joint('Hips',[0,303,-235],'Root')
    joint('Mantle',[0,303,0],'Root')
    joint('Skull',[0,319,208],'Mantle')
    joint('Jaw',[0,247,321],'Skull')
    surface_maps()
    pelt()
    pelt(True)
    snout()
    for sign in (-1,1):
        eye(sign)
        ear(sign)
    for name,(_,pos,_) in joints.items():
        if name != 'Root':
            pos[1] -= DROP
    for fragments in parts.values():
        for attrs,_ in fragments:
            attrs[0][:,1] -= DROP*.001
    for name,path in limbs.items():
        tentacle(name,path)
    rat_tail()
    write_glb(Path(__file__).with_name('octo-rat.glb'),[motion(False),motion(True)])


if __name__ == '__main__':
    build()
