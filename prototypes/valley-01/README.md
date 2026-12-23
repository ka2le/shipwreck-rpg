# Awakening Grove

Can a few metres of trees make someone believe they woke up in a vast, physically present valley?

[Open the grove](https://ka2le.github.io/shipwreck-rpg/). The root page is this experiment. A reproducible seed keeps the walk comparable across revisions. Walk straight at the start, pause at the first low branch, back away and watch it return. Look for an opening in the canopy and follow the path to the valley.

The experiment needs a strong sense of scale, convincing near detail, physical response and a route worth following. Leave the whale, sword and enemies out of this build. The fisherman's eventual starting point is a separate story decision.

## Integration

The grove exports `createGrove({scene,renderer,quality,seed})`. The site supplies WebGL 2, the camera, the audio and the controls. The world provides a spawn pose, ground height, collision constraints and a per-frame update in seconds. Use metres, Y up, with negative Z ahead at zero yaw.

Use the root test commands. Compare the same camera and path in High, Balanced and Light. Browser captures, render statistics and walk timings go to the ignored artifacts directory. Compare shape, lighting, texture and motion before judging small differences in frame time.

## First pass on Intel UHD 630

A Chromium D3D11 test on the development PC walked the first eight metres after shader warmup. Balanced at 1280 × 720 averaged 59 fps, with a median frame of 16.6 ms and a 95th percentile of 19.3 ms. High at 1920 × 1080 averaged 25 fps, with a median of 40.4 ms and 95th percentile of 46.4 ms. This short run measures just the opening path. Other hardware and physical phones have not been benchmarked.

The shadow map is baked at startup. Flexing branches have no dynamic shadows. Shallow roots on the path remain visual. The camera collides with trunks, rocks, buttresses and the log. The first and second boughs bend roughly four and eight metres in. The separate animation field lets fronds spring back.

Claude Code built the landscape using Opus 5.6 at extra high. Codex handled integration, motion, audio, browser verification and the hardware tests.

## Review

First pass awaiting play feedback. Does the forest feel massive? Does brushing through the lower canopy feel like contact? Which view or detail breaks the illusion first? Keep the previous accepted build before substantial changes.
