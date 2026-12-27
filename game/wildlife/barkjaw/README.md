# Barkjaw · Taking turns at the willows

Can you tell which animal is committed to feeding and which one will defend it?

Watch the pair from outside the two saplings. When the lookout steps up to a trunk, look between its cheek plates. Four folded arms reach out, the inner hooks take turns hauling wood and two rows of grinding teeth rock against one another. Pale scars and curled shavings mark old feeding sites.

With hostility on, crowd a feeding animal. Its partner will brace and sweep across the approach. Back away or step to the side when its head turns. The animal stops tracking partway through the warning. Only the moving scutes can inflict the 29 damage. Repeated heavy pressure drives both animals back into cover.

In [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=barkjaw) both of them leave the trees and run up to you, one from each side. Backing away no longer clears the arms. Step past one of them so that it stands in the way of the other.

This encounter uses two fixed young willows. The shavings and strips are animated, and the scars stay at feeding height. The trees remain available on subsequent visits. Finding new trees and reacting to other species are outside this encounter.

## Source and rig

- [barkjaw.glb](barkjaw.glb) contains the original skin and 36 joints in metres, with Y up, Z forward, hooves at ground level and a shoulder height around 1.8 m. The two animals share geometry and textures. Nine primitives total 69,378 triangles per animal. Beyond 16 m (8 m on Light) the long coat gives way to the textured undercoat, saving 23,520 triangles.
- [sculpt_ox.py](sculpt_ox.py) carves the body and facial sockets from a continuous field. [coat_ox.py](coat_ox.py) adds painted nap, skin-bound curved tufts, forelock, ears and divided hooves. [mouth.py](mouth.py) builds the eyes, nostril seals, pleated lips, paired rakers, tooth files, flexible cheek gussets and overlapping shell plates.
- [motion.js](motion.js) poses the skeleton at runtime, solves leg joints for each ground contact and tests the arms during a strike. [index.js](index.js) handles the pair and alternates their roles on an 18-second cycle. [willow.js](willow.js) builds the stems, leaves and strips pulled into the moving mouth.

## Rebuild

The game loads the finished GLB directly. To regenerate it, use Node 24, the project dependencies and Python 3.14 with [the pinned sculpting packages](../../../prototypes/wreck-mole-01/model/requirements.txt). The builder reuses the wreck-mole study's field operations, mesh reducer and GLB writer. From the repository root, run

```sh
python -B game/wildlife/barkjaw/build.py
```

The optional `--reuse` flag keeps the last body surface in `artifacts/barkjaw-artist-01/` while working on colour or details.
