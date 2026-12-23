# Wildlife on the descent

Follow the trail over the old lip and look down at the first turn. Can you see what the mole is after before it dives? Give each animal space, then approach and back away.

## Integration

The walk calls `createWildlife({ scene, renderer, quality, seed, noise, tex, habitats, shared })` from `index.js` once. The result has `update(time, dt, camera)`, `constrain(x, z)`, `state()` and `dispose()`. All times are seconds. The terrain author provides level clearings at `habitats[key] = { x, y, z }`. Each patch uses that soil height as its local zero. Wildlife owns the surfaces above the soil, contact shadows, collision around the patches, distance limits, model loading and cleanup. The original viewer assets remain in the species studies.

| Clearing | X, Z | Model scale | Contact |
| --- | --- | --- | --- |
| mole | 1, −24 | 2.45 | Opaque burrow 39 cm high, with Coin and Root from the GLB |
| bloom | 6, −32 | 1.18 | Leaf bases on a thin layer of soil |
| snails | 11, −41 | 3.38 and 3.28 | Two grazers on a damp ledge 87 cm high |
| rat | 1, −51 | 1 | Level stone 61 cm high with 2.45 m of clear radius |
| ventback | −12, −60 | 1 | Warm shelf 32 cm high, parent and clutch sharing one origin |

These are study scales for unaided observation from a standing eye. The model files retain their original dimensions.

## Checking the walk

The original opening loads no GLBs. Models load in approach order within 22 m of their draw distance. They remain available on the return walk. High retains the authors' maps. Balanced and Light limit the longest texture side on upload to 1024 and 512 respectively when the browser supports bitmap resizing. All modes fetch the same original files, about 50 MB for the whole walk. The grove's fixed shadow map covers the landscape. Contact shadows on the pads are an approximation.

With the debug query, `groveReport().wildlife` gives the origin, scale, horizontal distance, load status, visible group, elapsed animation seconds and motion label for each variant. Check `motion` for the hidden mole, whose root group stays visible for the coin and exposed tree root.

## Motion modules

Each sibling `motion-{mole,bloom,snail,rat,vent}/index.js` exports a synchronous `createMotion({ root, gltf, variant, quality, scale })`. It returns an object with `update(dt, distance, localEye)`, optional `dispose()` and optional `state()` for a short diagnostic label. The motion module owns clip playback, transitions and response to the visitor. Rat motion also owns the moving contact shadows. Vent motion owns steam attached to the parent.

- `root` is a placed Three.js group at the contact plane, Y up. It already contains the loaded `gltf.scene` with its authored transforms. Animate beneath this group. Keep the parent and its contact plane fixed.
- `variant` is `amber` or `turquoise` for snails. Other values are `rat`, `mole`, `bloom`, `vent`. Quality is `high`, `low` or `phone`.
- `scale` converts model metres to world metres. `distance` is horizontal distance to the placed origin in world metres. `localEye` is a borrowed Three.js vector in model coordinates, with scale and orientation already removed.
- `dt` is at most 0.1 s. Wildlife suspends distant motions. Nearby animals can still react when outside the view.
- The rat can move 1.35 m from centre on its rock. Each snail has an extra 0.04 model metres on either end of its X axis.
