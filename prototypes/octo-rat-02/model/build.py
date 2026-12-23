"""Regenerate the static whale-side study from its original sculpt."""
from pathlib import Path
from anatomy import sculpt
from coat import groom
from details import detail
from game import optimize
from geometry import export


if __name__ == '__main__':
    p, f, n, shade = sculpt()
    detail(p, n)
    groom(p, f, n, shade)
    export(Path(__file__).with_name('octo-rat.glb'))
    optimize()
    export(Path(__file__).with_name('octo-rat-game.glb'))
