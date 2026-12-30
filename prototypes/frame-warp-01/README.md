# Frame warp while turning – Test 1

Does a turn feel more immediate when the camera can follow your input between forest frames?

[Open the grove](https://ka2le.github.io/shipwreck-rpg/prototypes/frame-warp-01/). Hold **→** and tap **F** to switch frame warp off and on. Watch a tree trunk pass the centre dot. **R** returns to the same starting view and keeps your choice.

Drag the mouse or use the arrow keys to look around. Walk with **WASD**. On touchscreens, drag on the left to walk, swipe on the right to turn and tap **Frame warp** to compare.

## What changes

Both modes render the same [grove](../valley-01/README.md) with a little extra scenery around the edges, targeting 20 world frames per second. With warp off, each browser frame shows the same centre crop until the forest redraws. With warp on, a shader uses the latest camera rotation to look up each visible direction in that wider picture. The dot and controls stay fixed. A fast flick can use up the margin, so the view waits at its limit until the next forest frame.

The browser needs spare animation frames between world draws for this to help. Walking, moving branches and other changes in the world remain visible at the forest cadence. This study measures no input latency and makes no changes to Full world or its saves.

## From research to the game

[NVIDIA Reflex 2](https://www.nvidia.com/en-us/geforce/news/reflex-2-even-lower-latency-gameplay-with-frame-warp/) samples the camera again shortly before display and uses earlier colour, depth and camera data to fill gaps. This WebGL experiment runs at browser animation callbacks, without driver timing or history reconstruction. It uses the rotational approach and wider view described in [section 3.4 of NVIDIA’s 2020 paper](https://research.nvidia.com/sites/default/files/pubs/2020-07_Post-Render-Warp-with/HPG_2020_Latewarp_AuthorVersion_0.pdf#page=8).

In [Full world’s draw loop](../valley-sword-01/main.js), a test could warp the world after the portal view and before the independent arms and HUD pass. Keep hit tests in the simulation and check that the latest aim agrees with what the player sees. Discard the cached picture after a teleport or field-of-view change and check the extra rendering cost. Active play already draws the world on every available animation frame.
