# Rime Antler · A garden in the mist

Watch the stag lower its mineral forks into the steam and draw a wet strand between its lips. In [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=rimeantler-lip) it trots up to whoever comes close, gallops after whoever runs and sweeps where they are heading. Step aside once the crown drops.

In the clearing, with hostility enabled, approach until it lifts its head and turns the crown sideways. Step out to either side as the forks drop. Cut across the shoulder before it steps back.

The stag locks its bearing and travel 0.53 seconds into a 1.12-second warning. The sweep lasts 0.48 seconds and can deal 31 damage once. The hit test follows points along the animated beams and tines through each frame. A sword cut interrupts the attack. The body takes 74 damage to bring down.

## Art and animation

- The synchronous encounter builds the collision rig and registers its materials. The game's existing encounter loading step awaits `ready` for the GLB and two 512 px surface maps.
- The authored 34,266-triangle skin faces +Z, Y up. Lengths in the GLB are metres. The jaws, eyes and ears move separately. The head also drives the antler contacts, garden roots and feeding ribbon. The hooves pin to the terrain while each pair of joints solves toward the planted foot.
- `garden.js` animates the weight of the films on the mineral beams. Individual drips detach in world coordinates. `spring.js` fits the snow and shallow pool to the local ground. The pool uses a procedural sky reflection. The garden follows the tines and gravity without simulating collisions between individual strands.
- Phone quality reduces the number of strips, snow samples, stones and steam wisps. Distance also limits the small details.
- To regenerate the skin and maps, run `python -B game/wildlife/rimeantler/sculpt.py` at the repository root with NumPy, SciPy, scikit-image, Pillow and fast-simplification installed. The authoring script uses the existing wreck mole field and GLB writer. No Python dependencies are needed to play.
