# Sword in the Valley

Can you read the weather and the animals ahead well enough to choose a route across the valley?

[Enter the valley](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/) and stand still for the first gust, about four seconds in. Look up between the branches as the sky darkens, then back down the trail. Follow the moving spiral by ear as rain, fish and splintered planks come down around you. The fish stop moving on impact. Most wash away quickly. One can draw nearby octo-rats from their meal.

Walk through the hanging shoots and stop just short of the first feeding pack. Three octo-rats share a fish. When one coils, step sideways and swing as it lands. Back away to see them return to the meal. Stay clear for a few seconds to recover.

Follow the path downhill to the fork. The right trail passes the waterfall and the reef snails before reaching a second fish shared by four rats. The left trail climbs to three Cinder Rootknives. Both paths lead to a warm shelf. Watch the Ventback patrol the eggs from a distance. If it raises its shoulders and opens its jaw, sidestep or leave the shelf. One tusk hit costs 90 of your 100 health.

The open lip before the fork gives a clearer view of later showers. Listen for the whistle and ring of a falling coin or brooch. Walk within a metre of the prize to collect it. Wait too long and a wreck-mole can take it. If you both arrive together, retreat from the claws. On the right trail, approach the large pelican bloom and back away to watch the jaws reopen.

## Beyond the grove

From the second fish, keep the Ventback and its eggs on your left. Take the narrow path on the right, then follow the moonbells downhill to the giant tree. Walk through its trunk. The winding descent leads to a crossroads above the lake.

- Aim for the broken ship by the water and walk between its timbers. Keep the lake on your left to reach the mineral pools and the eastern ridge. Follow the high path around to the waterfall at the head of the river.
- Turn left at the crossroads for the whale bones. Walk under the jaw and follow the path into the autumn wood. Beyond the stone arch, the trail climbs to a ring of standing stones in the snow.
- Take the far right trail at the crossroads to find ice in the middle of a green meadow. It rejoins the shore path beyond the wreck.

The valley has about 5.9 km of connected trails. Cinder trios hunt along the descent. Packs of three to six octo-rats roam or feed, with six among the whale bones. Look for blooms and grazing snails along the shore and Ventbacks at the hot springs and summit. If you backtrack on the same walk, wounded enemies keep their injuries and defeated enemies stay down.

Walk off the paths to explore the woods, shallows and hillsides. Deep water, steep cliffs and the outer mountains limit travel.

## Controls and repeat route

Move with WASD. Look with the mouse or arrow keys. Click or press Space to cut. Hold to chain two crossing cuts and a heavy third. Sidestep with A or D. Esc pauses. R starts a fresh walk. M toggles sound. On touch screens drag on the left to move and the right to look. Hold Swing and drag to aim.

Try again returns you to the approach, keeping cleared encounters and collected trinkets. The display settings are separate from [Sword in the Grove](../grove-sword-01/README.md) at `995bd8c`. Changing detail reloads the scene at your current position and resets the encounters. The walk has no permanent progression.

## Second walk · In review

Compare the storm and the routes beyond the nest with the [first valley walk](https://ka2le.github.io/shipwreck-rpg/reviews/valley-v1/) at `0788f9a`. The two walks keep separate display settings.

The grove’s two feeding sites are 49 metres apart. One animal at a time commits to a spring. The others circle, giving a short opening to counter. The first chance of treasure comes after 18–34 seconds. After a race or a glimpse of a mole there are at least 45 seconds of quiet. Heavy fighting or a lack of clear ground can delay the next fall.

The Ventback has 3,900 health. The repeatable test in [vent/vent.test.js](vent/vent.test.js) holds its rig in reach and runs the normal sword, including impact pauses and the 20, 20, 34 damage sequence. At 60 Hz the first minute lands 122 cuts including 40 heavy blows for 3,000 damage. The 159th cut ends the test at 78.18 seconds. A moving fight will take longer.

The main uncertainty is how well the next attack reads in heavy rain, especially on a small screen. The shower can drop up to 36 fish and planks in total, or 25 on Light detail. The falling wreckage is temporary and harmless.
