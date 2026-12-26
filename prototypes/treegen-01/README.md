# TreeGen on the lake trail – Test 1

Do the branching oaks and hanging willows make this stretch of the lake trail worth exploring?

[Walk the trail](https://ka2le.github.io/shipwreck-rpg/prototypes/treegen-01/). Press **T** or tap **Original** and **TreeGen** to compare without moving. Walk a few steps, look left at the oak and right under the willow. Press **R** while walking to repeat. The study remembers the selected trees and display settings separately from the other walks.

The trail uses Full world's terrain, seed, planting, sun, wind, shadows and collision circles from [the eighth walk](https://github.com/ka2le/shipwreck-rpg/tree/15175ac). The study leaves out encounters and the storm. In a 21 m radius on the north shore, 25 broadleaf trees can switch models. Trunk positions, lean, rotation and size variation stay fixed. Different trunk shapes can leave a small gap at the collision boundary. The original distant tree portraits still take over as you leave the patch.

## Models

These are three exports built with [ProcThreeTree v2.28.0](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.28.0). The game loads their meshes and textures as glTF 2.0 and applies its usual canopy shader, using the generator's wind weights and phase. The [recipe](models/trees.mjs) and [MIT notice](models/TreeGen-LICENSE.txt) travel with the source. The tool is only needed to regenerate the assets.

| Model | Instances | Triangles per model |
| --- | ---: | ---: |
| English oak | 14 | 11,248 |
| White ash | 7 | 10,068 |
| Weeping willow | 4 | 10,118 |

The three files total 5.08 MB. Bark and leaves each draw once per species. Review the flat clusters of leaves up close and how much of the mountains the taller crowns hide. A larger planting would need matching distant portraits, cheaper shadows and more shape variation.
