"""Regenerate the entire original study. No input geometry or images."""
import argparse
import coat
import face
import motion
import objects
import sculpt
from mesh import export, HERE, OUT


def build():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true', help='Compare a clean build with the shipped model')
    parser.add_argument('--reuse-sculpt', action='store_true', help='Reuse the cached skin for pigment edits')
    options = parser.parse_args()
    sculpt.rig()
    skin = sculpt.body(options.reuse_sculpt and not options.verify)
    coat.textures()
    coat.hide(*skin)
    coat.nails()
    face.face()
    objects.mint()
    objects.root()
    motion.animate()
    shipped = HERE / 'wreck-mole.glb'
    if options.verify:
        check = OUT / 'rebuilt.glb'
        export(check)
        if check.read_bytes() != shipped.read_bytes():
            raise SystemExit('Rebuilt geometry or textures differ from the shipped model')
        print('Rebuilt GLB matches byte for byte.')
    else:
        export(shipped)


if __name__ == '__main__':
    build()
