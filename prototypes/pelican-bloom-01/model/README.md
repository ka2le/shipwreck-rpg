# Pelican bloom

[Animated glTF 2.0 model](pelican-bloom.glb) · [Feeding reference](../../meadow-01/pelican-open.png) · [Folding reference](../../meadow-01/directions/bloom.png) · [Braced reference](../../meadow-01/pelican-closed.png)

| Feeding | Folding | Braced |
| --- | --- | --- |
| [![Open bill and veined pouch](open.jpg)](open.jpg) | [![Pouch gathered between the rails](fold.jpg)](fold.jpg) | [![Interlocked leaves over the bill](closed.jpg)](closed.jpg) |
| 0 s | 1.5 s | 3 s |

Follow the hooked tip. The petals behind it rise as the orange membrane gathers into folds. The jaws draw back into the rosette before the front blade rises over them. The lowest nine leaves and the bulb stay planted.

## Placement

Use metres with Y up, soil at Y = 0 and the bill along +X. The feeding view looks from (0.44, 0.65, 2.46) toward (0.05, 0.273, 0) with a 19.8° vertical field of view and 3:2 framing. At rest the dimensions in X, Y, Z order are 1.063 × 0.672 × 1.029 m. The protected plant measures 0.982 × 0.398 × 0.973 m.

**Brace** runs for six seconds. It starts open, holds the dome around 3 s and reopens more slowly. Pause at 3 s to keep it closed under a load. The five morph targets animate positions and normals. There is no skeleton. The asset contains 73,540 triangles, seven mesh primitives, five materials and four embedded maps. It occupies 9,843,984 bytes. The preview floor, lighting and camera belong to the render script.

The pouch uses a two-sided opaque material with emissive veins to suggest backlighting. It casts no light on nearby objects. The leaves overlap and share space at the bulb. The movement is authored for a close view of one plant. It does not simulate collisions with wreckage or include the fish.

## Rebuild

Run from the Shipwreck RPG root with Node 24, Python 3.14 and a dedicated Python environment.

```sh
npm ci
python -m pip install -r prototypes/pelican-bloom-01/model/requirements.txt
python -B prototypes/pelican-bloom-01/model/bloom.py
python -B prototypes/pelican-bloom-01/model/check.py
```

[bloom.py](bloom.py) sweeps the ribbed leaves, paired rails, hook and pouch. [surfaces.py](surfaces.py) grows waxy fibres, weathered splits and branching veins from fixed seeds. [bloom_glb.py](bloom_glb.py) builds the moving patches and writes the clip and materials to one binary.

[check.py](check.py) reads the GLB and checks the loop, grounding at 181 samples and retracted jaw bounds. It also checks the forward section of the jaws and pouch against the moving leaves at 67 times during closure. The exported model passed the Khronos glTF Validator with no issues.

With Playwright Chromium installed, [render.mjs](render.mjs) loads that same GLB in Three.js. It writes the three views above and additional inspection angles to `artifacts/bloom-artist/`.

```sh
node prototypes/pelican-bloom-01/model/render.mjs open fold closed top roof rear front side early closing opening pleat
```
