# TreeGen on the lake trail – Test 2

The first walk made a strong case for willows at the water's edge. Does the extra detail hold up when you step under the hanging leaves?

[Stand beside the willow](https://ka2le.github.io/shipwreck-rpg/prototypes/treegen-02/). Press **T** to alternate between **Detailed** and **Test 1** without moving. Take a step forward and try again. Turn left across the trail for the oaks. **O** shows the original valley trees. **R** returns to the willow while walking. Touch players can select a view directly, drag on the left to walk and on the right to look.

The [first walk](../treegen-01/README.md) keeps its own entrance and settings. This walk uses the same 25 trunk locations, collision circles and lighting. Both leave out encounters and storms.

## What changes up close

The [recipe](models/trees.mjs) uses the same seeds with [ProcThreeTree v2.28.0](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.28.0), its close-up setting, higher-resolution bark and foliage, and separate mesh budgets for each species. The export script divides long willow and oak sprays into overlapping sections around a curved stem. It adds individual leaves on the willow and trims empty texture margins. The ash uses the generator's compound leaves. See the [MIT notice](models/TreeGen-LICENSE.txt).

| Tree | Test 1 triangles | Detailed triangles |
| --- | ---: | ---: |
| English oak | 11,248 | 18,230 |
| White ash | 10,068 | 25,784 |
| Weeping willow | 10,118 | 34,512 |

All six models load for immediate comparison. The detailed set adds 10.65 MB to the first set's 5.08 MB. On Balanced, a full-sized tree changes gradually to Test 1 between 10 and 14 metres from its trunk. Light uses 7–11 m and High uses 13–17 m. Smaller trees change closer to you. Both versions use Test 1 for shadows and the valley's original distant trees. Individual leaves can differ from their shadows and the canopy can change shape as you step away.

## What it costs

Average frames per second in two fixed views on Intel UHD 630, Windows 10, Chromium 159 with Direct3D 11 and Balanced at 1280 × 720. Each figure covers three 3.5-second samples after warm-up, rotating the order of the three options.

| View | Original | Test 1 | Detailed |
| --- | ---: | ---: | ---: |
| Starting position | 52.1 | 30.6 | 33.7 |
| Under the willow | 60.0 | 29.0 | 32.0 |

Detailed draws nearby foliage first, uses lighter texture filtering on its leaves at Balanced and Light, and skips covered trunk surfaces. These changes were measured together. This version draws more triangles than Test 1 but ran about 10% faster in both views. The original valley trees were still fastest. Under the willow the slowest 5% of Detailed frames took at least 49 ms. Walking, encounters, weather and mobile hardware remain unmeasured.
