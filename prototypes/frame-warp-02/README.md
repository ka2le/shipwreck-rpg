# Frame warp while walking – Test 2

Can the path move as smoothly underfoot as the trees do when you turn?

[Open the grove](https://ka2le.github.io/shipwreck-rpg/prototypes/frame-warp-02/). Hold **W** and tap **F** as you pass under the low branches. Watch the stones at the bottom of the view. Press **R** to repeat the walk with the current setting. Try **A** or **D** to see how quickly the nearby ferns move against the distant trees.

Drag the mouse or use the arrow keys to look around. On a touchscreen, drag on the left to walk, swipe on the right to look and tap **Walk warp** to compare.

## What changes

Both settings keep [Test 1’s turning correction](../frame-warp-01/README.md), starting view, movement and 20 fps world cap. With **Walk warp off**, your viewpoint moves forward in steps of about 16 cm at full walking speed. With it **on**, each browser frame uses the latest eye position, including changes in ground height and head bob. The shader uses the depth of the last forest image to shift nearby stones more than distant trees.

The browser needs spare frames between forest draws. When a branch moves out of view, the shader borrows nearby background pixels to fill the gap. It limits the correction within a metre of the eye and near the edge of the image. Fine leaves can shimmer or briefly stretch. The branches themselves still animate at the forest frame rate.

This study is independent of Full world and its saves. [Test 1](https://ka2le.github.io/shipwreck-rpg/prototypes/frame-warp-01/) remains available for comparing turning correction with an unwarped view.
