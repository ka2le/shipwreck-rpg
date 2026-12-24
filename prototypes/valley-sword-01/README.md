# Sword in the Valley

How much room does a walk need between fights for the next animal to feel like a choice?

[Enter the valley](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/). Walk through the hanging shoots and stop just short of the fish. Three octo-rats share it. When one coils, step sideways and swing as it lands. Back away to see them return to the meal. Stay clear for a few seconds to recover.

Follow the path downhill to the fork. The right trail passes the waterfall and the reef snails before reaching a second fish shared by four rats. The left trail climbs to three Cinder Rootknives. Both paths lead to a warm shelf. Watch the Ventback patrol the eggs from a distance. If it raises its shoulders and opens its jaw, sidestep or leave the shelf. One tusk hit costs 90 of your 100 health.

Stand still at the start. At the first gust, look up between the branches, then back down the trail. A fish twists free of the spiral, dies on impact and lies among the splintered planks. The clearer view of later showers is from the open lip before the fork. A new catch can draw the nearest octo-rats away from old remains.

Listen for the whistle and ring of a falling coin or brooch during a shower. Walk within a metre of the prize to collect it. Wait too long and a wreck-mole can take it. If you both arrive together, retreat from the claws. On the right trail, approach the large pelican bloom and back away to watch the jaws reopen.

## Beyond the grove

From the second fish, keep the Ventback and its eggs on your left. Take the narrow path on the right, then follow the moonbells downhill to the giant tree. Walk through its trunk. The winding descent leads to a crossroads above the lake.

- Aim for the broken ship by the water and walk between its timbers. Keep the lake on your left to reach the mineral pools and the eastern ridge. Follow the high path around to the waterfall at the head of the river.
- Turn left at the crossroads for the whale bones. Walk under the jaw and follow the path into the autumn wood. Beyond the stone arch, the trail climbs to a ring of standing stones in the snow.
- Take the far right trail at the crossroads to find ice in the middle of a green meadow. It rejoins the shore path beyond the wreck.

The valley has about 5.9 km of connected trails. Walk off the paths to explore the woods, shallows and hillsides. Deep water, steep cliffs and the outer mountains limit travel. Enemy packs live in the grove. The sky can still drop wreckage and treasure on distant trails.

## Controls and repeat route

Move with WASD. Look with the mouse or arrow keys. Click or press Space to cut. Hold to chain two crossing cuts and a heavy third. Sidestep with A or D. Esc pauses. R starts a fresh walk. M toggles sound. On touch screens drag on the left to move and the right to look. Hold Swing and drag to aim.

Try again returns you to the approach, keeping cleared encounters and collected trinkets. The display settings are separate from [Sword in the Grove](../grove-sword-01/README.md) at `995bd8c`. Changing detail reloads the scene at your current position and resets the encounters. The walk has no permanent progression.

## Balance study · In review

The two feeding sites are 49 metres apart. One animal at a time commits to a spring. The others circle, giving a short opening to counter. The pack breaks pursuit beyond 11.5 metres from the meal. The first chance of treasure comes after 18–34 seconds. After a race or a glimpse of a mole there are at least 45 seconds of quiet. Heavy fighting or a lack of clear ground can delay the next fall.

The Ventback has 3,900 health. The repeatable test in [vent/vent.test.js](vent/vent.test.js) holds its rig in reach and runs the normal sword, including impact pauses and the 20, 20, 34 damage sequence. At 60 Hz the first minute lands 122 cuts including 40 heavy blows for 3,000 damage. The 159th cut ends the test at 78.18 seconds. A moving fight will take longer.

The main uncertainty is whether a player can read the group’s next leap and still choose to retreat, especially on a small screen. The falling wreckage is temporary and harmless. A dense canopy can hide the cloud, so the passing shadow, rustling trees, falling spray and impact sounds also mark the shower.
