# Reef snail • Two shells on one grazer

Watch the leading edge of the foot grip the rock as the animal feeds. Switch shells at the same angle and compare the warm stepped whorls with the lower spiral on the turquoise animal's flank.

| Amber spiral | Turquoise fan |
| --- | --- |
| [![Rendered amber snail](amber.jpg)](reef-snail.glb) | [![Rendered turquoise snail](turquoise.jpg)](reef-snail-turquoise.glb) |
| [Amber reference](../../meadow-01/reef-snail.png) | [Fan reference](../../meadow-01/directions/snail.png) |
| 70,280 triangles, 7,679,300 bytes | 70,760 triangles, 7,545,132 bytes |
| 187 × 82 × 136 mm | 187 × 74 × 138 mm |

## In the game

The GLBs use metres. Each root rests on Y = 0 and the snout points along +X. The table gives length, height and width at rest. The beauty camera looks from (0.353, 0.153, 0.279) towards (0.005, 0.036, 0), with 20° vertical field of view and 3:2 framing.

**Graze** is a 5.6-second in-place loop. Two morph targets animate the peristaltic wave, the downward feeding motion, the feelers and the siphon. The sole stays planted while the mantle moves above it. The shell stays rigid. There are five mesh primitives, five materials and no skeleton, scene lights or terrain. Each file is a self-contained close inspection model. Distant variants, locomotion and withdrawal into the shell remain future work.

The original parametric meshes and textures use no reference pixels. [shell.py](shell.py) sweeps a turned lip around the opening and places weathered scales along the growth lines. The fan starts on the side of the dome. Its ten ribs fan out from a displaced origin. The amber shell gains a shoulder each turn. The glTF materials simulate thin, luminous chambers with an embedded emissive map and `KHR_materials_emissive_strength`. They stay opaque for reliable depth and shadows. The animal casts no light onto nearby objects by itself.

[grazer.py](grazer.py) generates the slate foot, lowered snout, corneas, curved feelers, hollow siphon and an irregular cellular skin texture. [glb.py](glb.py) assembles the material groups, tangents, morphs, embedded JPEG maps and clip.

## Reproduction

From the repository root, with Python 3.14 and the project's Node dependencies and Playwright Chromium installed, run the following in a Python environment set aside for the art tools.

```sh
python -m pip install -r prototypes/reef-snail-01/model/requirements.txt
python -B prototypes/reef-snail-01/model/grazer.py
node prototypes/reef-snail-01/model/render.mjs
```

[render.mjs](render.mjs) loads both exported GLBs with Three.js in headless Chromium. It writes the hero, front, rear, side, top, sole and late-cycle renders to `artifacts/snail-artist/`. The stone and algae belong to that preview scene. The stills above are the two `*-hero.jpg` outputs.

Both files passed Khronos glTF Validator with zero errors, warnings or informational issues. All 113 animation samples keep the lowest vertex at ground level. The first and last morph weights match.
