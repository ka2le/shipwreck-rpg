# Full world trees and shrubs

The placement survey still supplies the trunk centres, scale, lean, collision radii, paths and gaps for animals. The renderer assigns a form without moving those centres or changing the sequence used to plant the next stand. At the lake it keeps the [reviewed patch](../../../treegen-03/README.md) of 14 English oaks, seven white ashes and four weeping willows. The [lake start](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=willow) uses a gap in that stand.

## Where the models grow

| Placement | Form |
| --- | --- |
| Valley families 0 and 1 | White ash and spreading European hornbeam. Wet ground also carries black alder, with silver birch among younger stands. |
| Families 2 through 4 | Douglas fir, tall subalpine fir and a broken Scots pine snag. |
| Families 5 through 7 | Weeping willow, English oak and cedar of Lebanon. Old beeches favour deep woodland. |
| High slopes and distant stands | The same survey and species choices, with separate crown views for distant trees in Balanced and High. Eight skyline positions use the matching firs, cedar, deciduous crowns and Elder. |
| Opening and lower wood | Silver birches at the 14 slender stems. Ash, beech and birch replace the three background forms. The eight named trees and nine lower ancients keep their sculpted roots, forks and contact points with new bark and lime and willow sprays. |
| Hollow Elder | The oak crown meets the walkable shell 31 m above its foot. The upper limbs and sprays add another 46 m. The bridge, cave timbers, sawn and fallen wood keep their carved shapes and use the new grain. |
| Wildlife | Barkjaw's willowling joins the gnawed stem at 1.7 m. The Alarm Caller perch and Claspwood trap carry English yew crowns above their moving parts. |
| Underwood | Young beech, hazel and blue spruce share the floor batches with red-stemmed dogwood and fruiting bilberry. The larger bilberry is named `whortleberry` internally to retain the little ground plant. |

## Drawing distance

The bark and leaves of each nearby form draw in separate shared batches, nearest first. The canopy shader works out light and mist at the vertices and looks up one texture per fragment. Ground plants and hanging sprays that fall outside the view still enter the sunlight pass. More distant trees cast shadows through crossed portraits. Close foliage moves with wind, storms and contact. A storm bends each tree from its root, bark, leaves and portrait alike, with the wind from [leaf.js](../leaf.js). The hanging sprays of the first wood follow the limb that carries them.

At normal scale, Balanced keeps detailed willows out to 31 m, birches to 25 m and the other valley trees to 29 m. High keeps detailed trees out to 48 m and [Extra High](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=overlook&quality=extra-high) to 64 m. On the way towards a tree its own leaves start to grow in at that distance and are complete at three quarters of it. The portrait behind them then lets go spray by spray until a little over half. Small plants use their own, shorter distances. Away from the gates, Light, Balanced, High and Extra High retain at most four, seven, nine and eleven valley species respectively.

A portrait holds the bare colour of leaves and bark, their direction and how far each stands in front of the trunk. From these it works out the same light, tint, autumn and snow as the close leaves, with the one formula `LEAFLIGHT` in [cards.js](../valley/cards.js), and it takes the sun from the same shadow map. Past the map, the crown's own shape decides. A lit tree is therefore as bright far away as it is close by. Change the light there and both follow. Desktop portraits are 320 × 448 pixels, those of Light 192 × 256. The grove sprays, Elder and five small forms load separately. Wildlife carries its own planting as encounters load.

The terrain and collision survey remains active at every distance. A fast flight or a slow connection can bring you to a portrait before the mesh arrives. The silhouette, bark and individual shadows may shift in the overlap.

## Across the lake

Can you see the depth between crowns as you move? Start at the [shipwreck](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=hull) and look past the bow to the opposite shore. Use **T** to visit **Moonbell ridge · overlook**, press **F** and hold **E** to rise over the trees. Compare the [previous forest](https://github.com/ka2le/shipwreck-rpg/tree/69f72e3/prototypes/valley-sword-01/environment/trees).

When a whole block is farther away than 260 m in Balanced or 420 m in High, [Full world](world.js) blends three pictures from a single sheet. It holds twelve directions around each tree at elevations of 0°, 36° and 72°. The [bake](horizon-bake.mjs) measures the cover above each branch. The sun, snow and autumn colour still change during play. These distant crowns keep one pair of triangles per tree. A few branches may change shape where the larger side portraits take over. Light, separate studies and walks where the sheet fails to load keep the old distant views.

Balanced and above now load the distant colour sheet as BC3 by default in both Full world and Teleport. All 11 mip levels use 1.06 MiB of GPU memory compared with 4.22 MiB for RGBA. The cold download grows from 290 to 532 kB. Without S3TC or gzip decoding, or if the compressed sheet fails to load, the game uses the existing WebP. Compare the [default overlook](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=overlook&quality=low) with the [WebP version](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=overlook&quality=low&trials=off). Fine edges may differ.

Each distant fragment takes three samples from the sheet in place of two from the large colour and relief sheets. In Chromium on Intel UHD 630 at 1280 × 720, Balanced submitted the same 35,847 distant trees in 66 draws at Moonbell ridge and 24,159 in 48 draws at the shipwreck before and after the change.

## Looking across the Beck

Can you see where the willow trunks fork between the hanging sprays? In [Extra High at Beck ledge](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=beck-ledge&quality=extra-high), look just below the aiming dot, left of the rock shelf. Step sideways and watch the gaps between branches. Compare the [original crowns](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=beck-ledge&quality=extra-high&crowns=classic) and the [stronger shadows](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=beck-ledge&quality=extra-high&crowns=shade) from the same spot. All three walks keep the same distant sheet.

Many of those weeping willows are 75–115 m away. At that distance hundreds of overlapping shoots blend into one smooth shape. The [willow bake](willow-bake.mjs) keeps the model's branching timber and selects whole sprays, leaving more tassels around the outer crown. Four side views show the same open spaces between the hanging stems. The middle trees keep the subtle movement of the sprays with the viewpoint and use gentler lighting. The roots stay fixed. The effect fades through the close mesh transition, on very small trees and between 230 and 400 m.

Where pale willows meet dark firs, the middle trees share a little reflected green light. The effect is strongest on fine tips and the deepest green needles. It leaves the bark and gaps intact and eases off as autumn colour or snow takes over.

The willow sheet adds 46 kB to a cold Extra High start and about 1.17 MiB of GPU memory with mipmaps. Each active willow view takes one more colour sample. Draw and triangle counts stay the same. A few sprays can change shape where two views overlap. If the file fails to load, the original crowns take over.

## Looking between the willows

Does a sidestep reveal depth in the hanging branches? Open [Willows across the stream](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=willow-bank&quality=low&trials=trees) on Balanced. Hold **D** for a second, then **A**. Look just above the fork of the central willow. Compare the [ordinary walk](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=willow-bank&quality=low) from the same spot. **R** repeats the approach.

| Trial | What changes on Balanced and above |
| --- | --- |
| [02 · Fitted outlines](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=willow-bank&trials=02) | Blocks within 68 m use eight joined strips per portrait. Each seam encloses both adjacent views, including the mirrored one. Ten source pixels of padding allow for filtering. Farther blocks retain two triangles per tree. |
| [03 · Depth](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=willow-bank&trials=03) | Each visible side view follows its own relief as the eye moves. Roots stay put. Outer leaves catch more light and recessed sprays cool in the shade. Movement fades with angular size and near the edge. A single view costs three texture reads where depth is active, rising to six in a transition. A flat depth sample can stretch a thin branch or miss a leaf hidden from both sides. |

In an isolated 1280 × 720 Chromium WebGL test on Intel UHD 630, 1,400 mixed portraits took a median 2.78 ms with rectangles, 2.24 ms with four bands, 2.12 ms with eight, 3.10 ms with depth alone and 2.71 ms with eight bands and depth. Seven large portraits cost 0.65 ms with rectangles and 0.74 ms with both changes. These short GPU samples measure the tree pass alone. Terrain, shadows and the rest of play change the result.

## What it costs

The figures compare the eighth walk at `23a4cd5` with the integrated forest. Both production builds ran locally in Chromium 159 on Intel UHD 630, Direct3D 11, Balanced at 1280 × 720. Other applications occupied 48–56% of the 3D engine. These were short samples on one machine.

| Scene | FPS before → after | 95th percentile frame ms | Median GPU ms |
| --- | ---: | ---: | ---: |
| Lake trail | 25.0 → 27.2 | 65.9 → 50.4 | 31.9 → 29.2 |
| Under willow | 30.4 → 35.2 | 50.3 → 50.1 | 25.3 → 23.3 |
| Shore walk | 24.6 → 27.2 | 67.2 → 66.6 | 32.2 → 29.0 |
| Amber forest | 19.6 → 26.1 | 67.4 → 67.0 | 46.0 → 32.8 |
| Overlook | 19.7 → 23.1 | 67.2 → 66.8 | 42.6 → 32.9 |
| Opening grove | 29.8 → 26.8 | 50.2 → 66.5 | 28.7 → 30.0 |
| First storm | 27.6 → 26.1 | 50.5 → 66.6 | 28.5 → 30.9 |
| First fight | 23.4 → 21.3 | 66.8 → 67.1 | 34.2 → 35.8 |
| Repeat fight | 23.4 → 22.3 | 67.0 → 66.9 | 34.3 → 37.5 |

The first five views ran once per build. The two fixed lake views used hover at eye height to keep the camera steady. The walk and fights used normal controls. After moving the first valley shader compilation into loading, the opening and combat checks ran twice per build in opposite orders. The longest frame in the first fight went from 132 to 151 ms.

The opening fetched 6.42 → 18.92 MB by readiness and 42.43 → 54.94 MB through the fights, before transfer compression. The two local opening loads took 10.1–11.2 → 8.7 seconds to first draw. Network speed and caching will affect the public build. Browser JavaScript heap ranged from 303–454 → 292–498 MiB. The GPU process committed 456–597 → 563–664 MiB including browser overhead.

## Reproducing the assets

The game uses the checked-in GLBs, WebP files and BC3 sheet. The [MIT notice](models/TreeGen-LICENSE.txt) and each base recipe are also embedded in the GLBs. The generator is [ProcThreeTree v2.28.0](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.28.0), commit `478bc102ddba6151a5f59dba212fcb350ad288f1`.

Use Node 24 in a disposable copy of the repository after `npm ci`. Enter this `environment/trees` directory and install the offline tools there. This keeps the generator's Three.js separate from the game's version.

```sh
npm init -y
npm pkg set type=module
npm install --ignore-scripts three@0.187.0 sharp@0.34.5 @gltf-transform/core@4.2.1 https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.28.0/threejs-tree-gen-2.28.0.tgz
node models/cedar.mjs
node bake.mjs
node fit.mjs
```

Run `node bake.mjs --willow` to rebuild only `willow-sprays.webp`. After changing the distant sheet, run `python compress.py` with Pillow 13 to encode its BC3 mip chain. The checked-in `edges.json` and `horizon.bc3` are the outputs of the two offline conversions.

Every recipe in [models](models) except the shared [generator](models/generate.mjs) writes its own adjacent GLB. Substitute the corresponding filename for cedar. The [three lake models](../../../treegen-02/models/trees.mjs) stay with their original recipe in Test 2. Run [the bake](bake.mjs) after changing any valley form or the Elder. It reads those GLBs, packs the beech grain and renders the side views, relief, skyline, distant crowns and dimensions. Use `node bake.mjs --horizon` to rebuild only the distant crowns. Copy back only the changed assets and recipes. The game has no generator dependency.
