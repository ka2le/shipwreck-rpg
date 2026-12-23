# Whale-side Octo-rat

[Reference](../../meadow-01/directions/octo-rat.png) · [Study render](whale.jpg) · [Overhead render](above.jpg)

The animal braces against a carcass. Its near hind limb doubles back under the haunch while the other reaches behind the rump. The near forelimb rolls one edge off the surface to expose its two rows of suction cups.

| Asset | Triangles | Size | Use |
| --- | ---: | ---: | --- |
| [octo-rat.glb](octo-rat.glb) | 537,224 | 29.21 MB | Close inspection of the full coat and pad rims |
| [octo-rat-game.glb](octo-rat-game.glb) | 63,968 | 3.78 MB | Scene placement with fewer fibres and simpler anatomy |

Both files contain one static glTF 2.0 mesh with nine material primitives, embedded textures, vertex colours and alpha-masked locks. Import with vertex colours enabled. The master spans 0.92 × 0.33 × 1.60 metres in X, Y, Z order. The nose points along +Z and Y is up. Place the origin on a locally flat patch of hide at Y = 0. The game version preserves that transform and all four contact regions. Its thinner coat and simpler cup rims are visible at close range. Rigging and animation remain separate work.

## Sculpt

- `anatomy.py` blends the trunk, cheeks, haunches and four asymmetric limb paths into a single closed surface. Each path specifies width, thickness and roll. The trailing tip belongs to the far hind limb.
- `details.py` projects two rows of suction cups onto each limb. Their lips flatten at the contact plane. It also shapes the ears, eyelids, eyes, whiskers and nasal leather.
- `coat.py` steers the damp locks and individual guard hairs over the surface. The same pigment field continues onto the exposed skin as the hair thins. All material maps are generated from the seed in `geometry.py`.
- `game.py` and `simplify.mjs` use the meshoptimizer supplied with Three.js to reduce the sculpt, protect the contact vertices and thin the coat by complete locks.

## Rebuild and check

From the repository root with Node 24, Python 3.14 and an active Python virtual environment, run

```sh
npm ci
python -m pip install -r prototypes/octo-rat-02/model/requirements.txt
python -B prototypes/octo-rat-02/model/build.py
python -B prototypes/octo-rat-02/model/validate.py
```

The build replaces both GLBs. The checker rereads them, tests the hide for a single connected closed shell, checks that the pad rims reach the floor in four distinct regions and rejects geometry below the contact plane. Both exports also passed the Khronos glTF validator.

With Playwright Chromium installed, the following command renders the exported GLB on a plain plane into `artifacts/octo-artist/`. Set the `RAT_PATH` environment variable to a different GLB path for comparisons.

```sh
node prototypes/octo-rat-02/model/render.mjs whale portrait profile above opposite pads grip
```
