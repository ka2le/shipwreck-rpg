"""Build the snow-shelf animal and independent clutch from the original Solo."""
from geometry import Solo, Asset
from clutch import clutch
from sculpt import shape
from motion import rig
from surface import crevices, surfaces


def animal():
    source=Solo()
    asset=Asset('Ventback')
    parts=list(source.parts())
    shape(parts)
    crevices(parts)
    surfaces(asset,source)
    for part,budget in zip(parts,[17000,7100,87200,5950,2100,1520,1720,230]):
        part.reduce(budget)
        part.c[:]=part.c.clip(0,1)
        asset.primitive(part)
    rig(asset,source)
    asset.export('ventback.glb')


if __name__=='__main__':
    animal()
    clutch()
