# Wreck mole · The coin at the tunnel mouth

[Download the model](wreck-mole.glb) · [Approved portrait](../../meadow-01/directions/mole.png) · [Ecology](../../../docs/lore/meadow.md)

Does the mole look dexterous enough to pick a coin out of the grass? Watch the opposed thumb and hooked first finger separate and close again. The bracing hand should keep its grip on the root.

![The rendered Wreck mole with a root under its bracing hand and an engraved brass coin between the other fingers](portrait.jpg)

## Import

The glTF 2.0 scene uses metres, +Y up, +Z forward and a ground plane at Y = 0. The animal spans 0.385 m across its arms and 0.372 m from rump to fingertips. Its highest guard hairs are about 0.161 m above the ground. The hind legs are folded for bracing inside a tunnel. These are study dimensions.

Keep the skinned mesh **Wreck mole** and skeleton **Burrow** together. **Coin** and **Root** are separate static nodes. The coin is 44 mm across. Both props can be removed for a different encounter. The mound, floor and lights belong to the scene that hosts the animal.

The 19 joints include two fan pivots, head, ribs, shoulders, elbows, wrists and one pivot for each thumb and finger. The hips and hind legs travel with the root. The bind pose already matches the grip in the portrait.

| Clip | Time | Action |
| --- | --- | --- |
| Reach | 2.8 s, loop | Releases the coin, recoils and reaches out again. The other hand stays planted. |
| Retreat | 0.78 s, one shot | Folds the fans, lets go, tucks the head and dives below the floor. The coin stays behind. Restore the bind pose before replaying. |

The coin stays upright for repeatable contact tests. A loose coin would need a separate physics response in an encounter. Retreat includes root translation. Place the hole under the animal and use opaque earth to hide it as it dives backwards. There is no walking cycle.

## Geometry and materials

The body, arms, palms and fingers share a continuous sculpted surface. `sculpt.py` samples a field of anatomical volumes on a variable grid, extracts the surface and uses Three.js's bundled meshoptimizer simplifier via `reduce.mjs`. Skin weights diffuse along surface edges. `coat.py` transports a local frame along each curved finger for the pad ridges. Short masked tufts and tapered guard hairs run over a textured undercoat. `face.py` builds four irises, eyelids, a split nose, fluted membranes, sensitive filaments and whiskers. `objects.py` turns the coin rim, raises its ship design and models the root. `motion.py` solves each arm as two links and bakes the motion into joint tracks.

This close-up mesh has 111,852 animal triangles and 16,948 prop triangles in 13 primitives. Eight generated PNG textures are embedded. For a cheaper pass, omit the two hair layers **Pelage** and **Guard hairs** to remove 45,400 triangles. No separate distance mesh is included.

## Reproduction

From the repository root, use Node 24, the project dependencies from `npm ci`, Python 3.14 and the pinned packages below. The source authors the geometry in millimetres and converts it to metres at export. The reference images are only for visual comparison.

```sh
python -m pip install -r prototypes/wreck-mole-01/model/requirements.txt
python -B prototypes/wreck-mole-01/model/build.py --verify
node prototypes/wreck-mole-01/model/render.mjs portrait eyes grasp brace top side back portrait-Reach-1.42 portrait-Retreat-.22
```

Omit `--verify` to replace the GLB with a new build. Use `--reuse-sculpt` only for material iterations after a full build. Renders use Playwright Chromium with Three.js and write to `artifacts/mole-artist/`. The portrait frames the actual GLB from (0.068, 0.217, 1.08) toward (0.06, 0.068, 0.075), with a 16.6° vertical field of view at 3:2.

## Review

The portrait, eyes, overhead, profile, rear, both grasps and sampled poses were inspected. The first coat obscured the satellite eyes. Shorter hairs around the sockets and finer tufts on the arms restored their silhouettes. The Khronos glTF validator reported zero issues. The sculpt and motion await creative review.
