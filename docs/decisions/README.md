# Decision log

| Decision | State | Reason |
| --- | --- | --- |
| PC-first, first-person | Chosen | Put the hands, blade and surrounding forest at human scale. |
| Separate public repository and browser studies | Chosen | Keep experiments inexpensive to run, share and replace. |
| Heightened realism, predominantly original art | Chosen | Give the valley a distinctive ecology. Reuse good examples selectively. |
| Weight and contact before complicated moves | Chosen | Make the visible path of the blade and enemy response matter. |
| Whale, cloud spiral, sea scavengers, fistfight, forest sword | Chosen | Tell the player where the ship went through the place and its inhabitants. |
| Treasure gatherer | Chosen | A long-armed mole peeks out of mounds, grasps treasure and ducks underground as soon as it notices the player. Explore a stranger face and more dexterous hands. [Current study](../../prototypes/meadow-01/directions/mole.md) |
| Creature workflow | Chosen | Give each [creature](../../prototypes/meadow-01/README.md) a separate worker. Review still images together before committing to a new model or animation. |
| Valley models | In review | The five concept directions were selected for [3D study](../../prototypes/meadow-01/README.md). Record each decision separately as the studies are reviewed. |
| Reef snail variants | Accepted | Keep both the [amber spiral and turquoise fan](../../prototypes/reef-snail-01/README.md) reviewed in `cb0cf8e`. Both retain the same grazing motion. |
| Octo-rat second sculpt | Accepted | Keep the [whale-side sculpt](../../prototypes/octo-rat-02/README.md) from `cb0cf8e`. Use the [whale image](../../prototypes/meadow-01/directions/octo-rat.png) for the pose and the [overhead image](../../prototypes/meadow-01/directions/octo-overhead.png) for the far hind limb. The lighter game mesh, rig and animation remain separate decisions. |
| Grove third walk | In review | Preserve the [second walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v2/). Compare leaves, bark and plant shapes at arm’s length along the [same route](../../prototypes/valley-01/README.md). |
| Octo-rat first model | Declined | The limbs looked attached to another animal. Replace the joins with a continuous body following [the new references](../../prototypes/meadow-01/directions/octo-rat.md). |
| Grove first walk | Revise | Keep the view and forest character. Add detail to close models, a denser understory and hanging branches. [First walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v1/) |
| First sparring study | Declined | The fight felt stiff and easy. Keep the existing Sword Island movement and combat as the baseline. Sidestepping is the dodge. |
| Sleeve grab and first spell | Proposed | Test readable anatomy and physical reactions before deciding. |
| Octo-rat | Chosen | Rat face and fur with four suckered tentacle legs for clinging to washed-up sea creatures. |
| Peaceful meadow residents | Chosen | Glowing, translucent marine snails graze algae off rocks. A pelican-jawed rosette catches falling fish and armors itself against shipwrecks. |
| Three.js for studies | In use | Reuse browser and combat experience from Sword Island. |
| Native engine | Open | Compare the accepted grove in Godot 4 before locking in the game runtime. |
| Tree art and rendering | Chosen | Carry the detailed willow, oak and ash from [Test 2](../../prototypes/treegen-02/README.md) and the faster drawing method from [Test 3](../../prototypes/treegen-03/README.md) into Full world. |
| [Frame warp](../../prototypes/valley-sword-01/README.md#frame-warp) | Chosen for Full world | Walking felt smoother with the depth correction in [Test 2](https://github.com/ka2le/shipwreck-rpg/tree/0862404/prototypes/frame-warp-02). Enable it alongside turning correction by default. Keep the choice in Display and controls. |
| Full world forest | In review | Check the [ninth walk](../../prototypes/valley-sword-01/README.md) for readable silhouettes, movement, contact and traversal speed in the grove and on the exposed trails. |
| Regions with a strength of their own | Chosen | Octo-rats hunt along the opening trails. Every other region has its own animals, more health and harder blows. The red Cinder Rootknives keep to the autumn wood. Regions may be too hard until the hero has grown. |
| [Choosing a fight](../../prototypes/valley-sword-01/README.md#choosing-a-fight) | In review | Leave more room between fights on the paths. Try drawing one animal out of a group, following a warning by ear or slipping past a feeding bloom. Compare the [previous dens and approaches](https://github.com/ka2le/shipwreck-rpg/tree/702d5d3/prototypes/valley-sword-01). |
| [Finding the sword](../../prototypes/valley-sword-01/README.md#finding-the-sword) | Chosen | Give the player two single octo-rat encounters and one pair before the sword. Either fork leads there. The [previous opening](https://github.com/ka2le/shipwreck-rpg/tree/80420b7/prototypes/valley-sword-01) put trios on the way to the blade. Keep trios farther down the ridge. |
| Growing the sword | Chosen | Start with two open settings. Find stones in any order. Keep five presets and change them in real time. Hunt creatures for parts to open three more settings or hone the blade at a fairy ring in the next storm. |
| Cost, timing and strength of each change | In review | Try [the fourth stone](../../prototypes/valley-sword-01/README.md#choosing-the-fourth-stone) to weigh quiet landings against fire. See [places, recipes and powers](../vision/progression.md). |
| Sidestepping | Chosen | Backing away from a blow no longer helps. An animal follows until it commits, and a step to the side after that is the dodge. |
| Hit detection and creature standard | Open | Await direct play feedback on independent prototypes. |
| [Root door](../../prototypes/root-door-03/README.md), [sleeping hillside](../../prototypes/sleeping-hill-03/README.md) and [seasonal oak](../../prototypes/season-tree-03/README.md) | Chosen for Full world | Keep the [reviewed Test 2 walks](https://github.com/ka2le/shipwreck-rpg/tree/18cf247) and [later studies](https://github.com/ka2le/shipwreck-rpg/tree/b4a7072) separately playable. Keep a full-height route around the tiny garden, a gradual approach past hostile beetles to Spring, a barely perceptible face in the breathing terrain, and traces of earlier seasons beneath the oak. |
| Short journeys | Chosen for Full world | Six hidden crossings join contrasting regions in pairs. A glimpse between the trees shows where the walker will arrive. The [previous walk](https://github.com/ka2le/shipwreck-rpg/tree/b4a7072/prototypes/valley-sword-01) used a shared snowy hollow. |

Record further decisions with a link to the relevant study and review revision. A decision about the goal need not freeze a particular implementation.
