# TreeGen on the lake trail – Test 3

The hanging leaves and textured bark in [Test 2](../treegen-02/README.md) were worth keeping. Losing 35–47% of the original frame rate in those views was too expensive. Can we keep those detailed trees and walk just as smoothly as in the original valley?

[Walk beside the willow](https://ka2le.github.io/shipwreck-rpg/prototypes/treegen-03/). Press **T** to alternate between **Optimized** and **Original** from the same spot. Walk forward under the hanging leaves and try again. Turn left across the path to see the oaks. **R** returns to the start. In the display settings, **Frame rate** shows a live reading. You can also tap the two tree choices directly.

## What changes

The same 25 trees cover this stretch of shoreline. All 14 English oaks, seven white ash trees and four weeping willows use the full [Test 2 models](../treegen-02/models/trees.mjs), leaf atlases and bark maps. The 34,512-triangle willow still has 4,705 individual blades. The page loads 10.65 MB of models before transfer compression. Skipping the middle set from Test 1 saves another 5.08 MB and removes a second layer of geometry.

The leaf shader samples the sun's shadow and computes light, wind and haze at the corners of a shoot. Each pixel only needs a texture lookup, a transparency test and a tint. This gives softer, more approximate lighting within each leaf. Nearby bark and foliage draw early so that hidden scenery can be skipped. All three species cast their own shadows. At distance the original valley's tree portraits take over.

Only the trees change when you switch. Both options use the same camera, world, shadow resolution, collisions and display settings. Each study keeps separate preferences. The lake trail leaves out enemies and storms.

## Initial performance check

The local comparison ran in Chromium 159 on Intel UHD 630 with Direct3D 11, Balanced at 1280 × 720. After warm-up, each fixed view ran for 1.8 seconds per option. The four-second walk covered about 13 metres along the shore. In each pair, the original is first.

| View | Frames per second | 95th percentile frame time (ms) | Median GPU time (ms) | Draw calls |
| --- | ---: | ---: | ---: | ---: |
| At the start | 52.2 → 48.4 | 33.4 → 33.8 | 18.3 → 20.8 | 191 → 195 |
| Under the willow | 60.0 → 59.4 | 17.5 → 17.4 | 13.9 → 15.3 | 174 → 178 |
| Walking | 50.0 → 50.3 | 33.5 → 33.6 | 19.3 → 19.3 | 182 → 183 |

These are short samples on one machine. Both options keep the comparison assets loaded. The first frame took 7.4–8.9 seconds from startup. After warm-up, the browser reported a 214–232 MiB JavaScript heap, excluding graphics memory. Draw calls describe the scene at the end of each run, excluding the final edge pass.
