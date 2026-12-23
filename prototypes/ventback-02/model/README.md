# Ventback on the snow shelf

[Concept](../../meadow-01/directions/ventback.png) · [Watch](ledge.jpg) · [Warning](guard.jpg) · [Overhead](above.jpg)

The parent rests its sternum on warm stone and keeps its tail curved over three eggs. Viewed from the trail, its head turns first. Switch to **Guard** to see it brace, open its jaw and spread both ranks of vents while its feet remain planted.

![The rendered parent and its clutch at rest](ledge.jpg)

## Assets

| File | Triangles | Size | Contents |
| --- | ---: | ---: | --- |
| [ventback.glb](ventback.glb) | 122,625 | 8.13 MB | Skinned parent, 39 joints, eight material primitives, two looping clips |
| [clutch.glb](clutch.glb) | 13,907 | 2.25 MB | Three speckled eggs, an overhanging snow drift and a drop of meltwater |

Both are glTF 2.0 with embedded PBR textures and vertex colours. Match their origins at unit scale. Y is up, the ground is Y = 0, the parent faces −X and the clutch lies on the +Z side. The parent spans 6.45 × 2.84 × 3.85 metres in X, Y, Z order at rest. This is a close inspection asset with a stationary display rig. Walking, combat, collisions and distant levels of detail are separate work.

## Motion

- **Ledge watch** lasts six seconds. The ribcage expands twice. The neck turns toward movement on the trail, then the upper lids close and reopen.
- **Guard** lasts 4.5 seconds. The shoulders lift above the planted wrists, the tail tightens and the flues splay in sequence. The jaw opens before the strongest exhalation at 1.65–2.15 seconds.

The ground, lighting and steam belong to the presentation. To attach a plume, transform each mouth offset by the corresponding joint matrix. The +Z row uses `flue0_-1` through `flue3_-1`. The opposite row uses `flue0_1` through `flue3_1` and negated Z.

| Row index | X | Y | Z |
| --- | ---: | ---: | ---: |
| 0 | −0.504 | 2.597 | 0.672 |
| 1 | 0.169 | 2.320 | 0.662 |
| 2 | 0.807 | 1.937 | 0.556 |
| 3 | 1.376 | 1.802 | 0.440 |

## Rebuild

The original [Solo Ventback](../../creatures-01/README.md) provides the bind geometry, skin, rig hierarchy, hide grain and iris pattern. Keep [solo.glb](../../creatures-01/solo.glb) available at its repository path. The sculpt uses that specific export's islands and vertex order.

- `sculpt.py` lowers and broadens the belly, folds the limbs, reshapes the toes, hooks the claws, turns the neck and fits the tail to a curved path. It reconstructs the eyelid surfaces, scute contours and continuous flue linings.
- `surface.py` generates worn glacial slate, scored horn and striated coral tissue. Projected surface samples darken the crevices under the plates. `motion.py` keys both performances.
- `clutch.py` fits snow around the egg crowns and tail. `geometry.py` and `reduce.mjs` calculate the tangent frames, simplify the surfaces using Three.js's bundled meshoptimizer and pack both GLBs.

The build uses Python 3.14 and Node 24. From the repository root with an active Python virtual environment, run

```sh
npm ci
python -m pip install -r prototypes/ventback-02/model/requirements.txt
python -B prototypes/ventback-02/model/build.py
python -B prototypes/ventback-02/model/validate.py
```

The check rereads both exports. It verifies all eight mouth orientations, the contact of all four feet, sixteen individual claws and three eggs, and exact loop closure. It samples all 254 authored frames and checks 839 stationary ground vertices. Both exports also passed the Khronos glTF validator with zero errors, warnings or informational messages.

With Playwright Chromium installed, this command renders the exported assets in a separate Three.js scene under `artifacts/ventback-artist/`. The two three-quarter views include condensation generated in the scene.

```sh
node prototypes/ventback-02/model/render.mjs ledge guard above back eye blink nest
```
