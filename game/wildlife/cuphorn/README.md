# Cuphorn · Digging mineral pools

The Cuphorn paws out a fresh hollow beside an older, vegetated one. Watch the rushes in the animal’s left horn as its head tips and water spills over the rim.

In [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=cuphorn-ridge) it lowers the horns from several metres away and gallops through whoever stands or backs off in its line. In the clearing, approach with hostility enabled. The animal raises its head, plants its front feet wide, then lowers both horns. It stops following your movement 0.39 seconds into the 0.96-second warning. Step sideways when the horns drop and cut across the shoulder during recovery. An early cut can stop the warning. A heavy cut can interrupt the committed scoop. The moving horns deal 31 damage once per rush.

## Asset and movement

- `cuphorn.glb` contains an original 57,994-triangle skin, 25 joints, and the painted coat, enamel and skin maps. The forward axis is +Z, up is +Y and lengths are in metres. The long outer coat drops away beyond 15 m, or 8 m on phones.
- `rig.js` plants the feet in world coordinates and solves the legs against the heightfield. The skull carries the attack volumes, water and rushes. The visible animal uses the loaded GLB scene supplied in `ctx.cuphorn`.
- `water.js` intersects a damped water plane with the sampled inner wall of each horn. The spill leaves the lip in world space. If the horn topology changes, keep the spoke indices in `pool` in sync with `detail.py`.
- `bank.js` dresses the ground. The pool rims and spray illustrate the excavation cycle without permanently altering terrain or simulating water volume.

## Rebuild

The game uses the finished GLB directly. To regenerate it, install the [sculpting packages](../../../prototypes/wreck-mole-01/model/requirements.txt) and project dependencies. Run `python -B game/wildlife/cuphorn/sculpt.py` from the repository root. The script reuses the field, mesh tools, and tuft helpers from the wreck mole and Barkjaw. Pass `--reuse` to skip remeshing after a local build when only changing the coat or details.
