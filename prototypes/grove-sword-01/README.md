# Forest sword fights

Can you read a leap, step aside and land a return cut on the forest floor?

[Enter the grove](https://ka2le.github.io/shipwreck-rpg/prototypes/grove-sword-01/). Watch the first octo-rat race to the remains beyond the low branches. Keep it in view. Step sideways when it springs and swing while it lands. At the fork, take the right trail to the waterfall, reef snails and warm ledge. The left trail climbs to a group of four. Both trails meet again by the nest.

Move with WASD. Look with the mouse or arrow keys. Click or press Space to cut. Hold to chain two crossing cuts and a heavy third. Sidestep with A or D. Esc pauses. R returns to the opening. After defeat, Try again returns you to the approach to the fight. M toggles sound.

On touch screens drag on the left to move and the right to look. Hold Swing and drag to aim. The pause button opens display controls and Start over.

## Along the trail

- Listen for the whistle and ring of a falling coin or brooch. Walk within a metre of it to pick it up. Leave one on the ground and watch a wreck-mole lift it. If you both arrive at once, back away from its claws.
- The two reef snails and the pelican bloom stay passive. Near the clutch, the Ventback raises its shoulders before driving its tusks forward. Dodge as its jaw opens and step in during recovery.
- The four Cinder Rootknives on the ridge use the hardest hunt in Sword Island as their benchmark. Two can commit at once. A heavy cut interrupts a raised hook. Once they spring, move sideways.

## First study · In review

This independent walk builds on the forest and passive wildlife of [Living Grove](../living-grove-01/README.md) at `dd1356b`. Both versions retain their own settings. The starting sword and encounters belong to the combat study. They are separate from the opening chapter.

The sword trail retains the same heights, tree collisions and route. Moving gusts travel from one group of plants to the next. Damp hollows, dry banks and worn paths now carry different ground cover. At the spring, sheets of water split over the rock, break into spray and send ripples across the shallows.

The weapon sculpt, first-person arm, timed cuts, hit pause, recovery and Cinder opponents are adapted from Sword Island. Four independently animated Rootknives share a single baked mesh and the seven roaming octo-rats share the approved game mesh. The attacks test reach, bearing, height, obstacles and timing. Sidesteps move your body clear of the actual attack path.

Try again keeps cleared fights and collected trinkets. R starts a fresh walk. The session has no permanent progression. Changing detail rebuilds the scene at your current position and resets encounters. The opening loads the rat first. Other models stream during the walk, so a slow connection can delay their appearance.

## Production performance

Chromium on Windows, Intel UHD 630, D3D11, Balanced at 1280 × 720. The first frame took 5.01 seconds locally. The walk included continuous attacks and turns on the route to the overlook.

| Section | Mean fps | Median / 95th percentile | Mean triangles / draws |
| --- | ---: | ---: | ---: |
| Hanging shoots | 42.8 | 19.8 / 30.4 ms | 749,577 / 213 |
| First fight to the lip | 38.6 | 19.9 / 30.2 ms | 995,199 / 296 |
| Descent to the pool | 38.8 | 23.0 / 32.3 ms | 1,010,236 / 260 |
| Shore | 50.0 | 19.0 / 24.5 ms | 926,550 / 211 |
| Ledge and overlook | 60.1 | 16.6 / 19.3 ms | 544,252 / 140 |

First encounters included individual stalls up to 1.01 seconds. At the overlook the renderer reported 208 geometries, 103 textures and about 138 MB of JavaScript heap. Use Balanced on this GPU. Touch controls and rotation were checked with phone emulation. A physical phone and gaming GPU remain untested.
