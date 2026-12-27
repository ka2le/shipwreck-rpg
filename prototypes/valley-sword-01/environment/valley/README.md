# The painted valley

**Can you tell where the next trail leads by the trees and the shape of the land?** Look for changes in shade, the height of the plants at the trail edge and the snow visible beyond the last stand of trees.

## Walk it

* Take the west fork from Elder's spur at `(-9, -150)`. Pass through the [hollow trunk](../../?start=hollow), then follow the path to the [fallen tree](../../?start=bridge). Walk straight along the split trunk. Halfway over, look left at the [52 m waterfall](../../?start=falls). Descend to the [boulder cave](../../?start=cave) on the far bank. Its short spur ends inside. The path around it joins Fern Cut.
* From the crossroads at `(8, -352)`, head east on Winter Way. Cross the [first Snowkeel hunting ground](../../?start=snowkeel) and keep left at the fork to reach the [snow pass](../../?start=snow-pass). The trail bends back toward the mineral pools. Beyond them the cedar path climbs into [Rimefold](../../?start=snowkeel-rime).
* For a longer climb on the opposite shore, head through the [amber oaks](../../?start=amber) toward the lantern and up the switchbacks to [Whiteback](../../?start=snowkeel-whiteback).

These trails are part of the continuous walk from the glade. The flying course keeps its original slopes and treetops.

## Paint a region

Open the [local painter](../../?paint), choose a brush and drag a stroke. **Walk here** rebuilds the terrain with your draft. Export the strokes to keep a copy. Ordinary play uses the checked-in valley.

To put a change into the world, append its stroke objects to `STROKES` in [brushes.js](brushes.js). For example, a band of oak with a small open glade takes two marks.

```js
{ brush: 'amber', radius: 64, points: [[-95, -780], [-136, -825], [-167, -897]] },
{ brush: 'meadow', radius: 22, points: [[-136, -825]], strength: 0.9 },
```

* Coordinates are `[x, z]` in metres. Positive X is east and negative Z leads away from the original grove. One point makes a dab. Several make a continuous ribbon. Radius is half the width. Strength runs from 0 to 1 and defaults to 1.
* Paint wide areas first. Add smaller stands of `greenwood`, `fern`, `willow`, `meadow`, `amber`, `heath`, `cedar`, `snow`, `glacier` or `basalt` on top. Later strokes blend over earlier habitats. Width and strength affect how far the transition extends. The seed varies the fringe, the species mix and the spacing between plants.
* Use `bluff` and `ravine` to shape the ground. Separate strokes add their height changes. Folding one stroke back on itself keeps its strongest imprint. The glade is protected and the trail survey grades paths after these changes. Check for steep shoulders and submerged approaches after moving a ridge or cutting a ravine.

## Step off the edge

Animals keep to the walker's ground from [roam.js](roam.js). The player also gets the loose ground in [scramble.js](scramble.js), where an edge only stops the way up. Both agree on open ground. Because rock and timber lie above other ground, each question to the loose one comes with the height of the feet.

* [ledge.js](ledge.js) shapes the rock steps on closed slopes. The drawn tiles and the falling feet read the same function, so nobody lands above or below what is visible.
* [crag.js](crag.js) turns the drawn rock of the gorge into something to stand on and bump into.
* [holds.js](holds.js) does the same for loose stones, columns, low roots and logs. Whoever adds a stone with a solid circle registers its drawn shape there as well, otherwise the walker bumps into it and cannot get up.
* `SLIDE` in [gorge.js](gorge.js) is the scree cleft that leads from the river back up to the wood. Keep it open when you move rock or paint near the log bridge.

## Verify the walk

The survey samples the marks once on a 4 m grid. The forest, ground cover, stone and snow share that survey across detail settings. For a tool, pass a complete stroke list to `createGrove` and read `world.land.paint(x, z)` for the brush values or `world.land.probe(x, z)` for the finished ground. Both reuse their result objects, so copy a sample before taking another. At the fallen tree, `world.height(x, z)` gives the deck and `probe` gives the riverbed.

Run `node --test prototypes/valley-sword-01/environment/valley/valley.test.js` from the repository root. This walks each path both ways, measures the log against its mesh, checks cave and stump walls and samples a 22 m radius around each Snowkeel. Also walk new approaches in the browser to check sightlines and cover.
