# Octo-rat model

`octo-rat.glb` is a self-contained glTF 2.0 asset for close inspection. The origin lies on the floor between four gripping tentacles, with +Y up, +Z toward the muzzle and distances in metres. At rest it spans 1.15 m across the curls, 1.31 m from the tail bend to the furthest foreleg, and 0.57 m vertically.

The body, folded ears, eye fibres, whiskers, enamel, annulated rat tail and sucker rims are original procedural geometry. The combed coat combines textured underfur, cutout clusters and individual tapered guard hairs. The tentacles carry a mottled pigment layer, pore normals and low relief spots. All texture maps are generated locally.

## Motion

- **Idle** lasts 4.8 s and loops. The chest expands as the nose samples the air, the ears twitch separately, and bends travel into the tail and free ends of the arms. All four contact patches stay down.
- **Lunge** lasts 1.84 s and returns to rest. The animal bunches at 0.43 s. The forelegs peel up as the jaws open, then the incisors snap at about 0.76 s. Both rear grips remain planted. There is no root travel.

The 83 joints include a spine and jaw rig, two pinnae and independent controls for each arm and the tail. Each limb control uses the root coordinate system so the anchored part can remain stationary through a thrust. The file has 410,324 triangles and 14 material primitives. This close-up version has no reduced-detail variants.

## Rebuild

From this directory with Python 3.14 in a virtual environment, run

```sh
python -m pip install -r requirements.txt
python -B build.py
python -B validate.py
```

The seeded build replaces `octo-rat.glb`. `validate.py` reads that file back and checks the skin, weights, loop seams, four contact patches and grip heights at every animation key. The exported GLB also passes the Khronos glTF validator.

Edit `coat.py` for the body field, colours and grooming, `face.py` for facial anatomy, `arms.py` for limb paths and suction discs, and `motion.py` for timing and poses. `sculpt.py` provides geometry helpers, procedural maps and the binary glTF writer. Sculpt coordinates are millimetres until export.
