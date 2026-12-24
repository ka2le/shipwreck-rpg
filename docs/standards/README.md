# What makes a useful experiment

Start each assignment in fresh context. Pass only the question, player action, relevant lore, accepted examples and technical boundaries. Keep one named owner per working directory. Reuse an approved forest in a later fight if that costs little. A plain floor is equally valid when we are testing the arc of a cut.

## Study names and links

Use plain names that tell the player what changed and what to try. Keep **Full world** as the stable link to the current game. Use **All creatures – Hostility test** for switching attacks on and off in one clearing. For one action, name the subject and the action, then number comparable versions, as in **Pelican plant eats player – Test 1**.

Start a focused test close to the action and make it easy to repeat. Give it its own URL and settings. Add the page to `vite.config.js` and the shared list in `site/studies.js`. Match its browser title, brief and link label. Keep earlier links, builds and saved preferences usable when renaming a study.

## Review

Get the change into the player's hands quickly. A short play session can answer questions about feel, pacing and art direction that automated checks cannot. Keep the route to that decision short.

1. Give the experiment a stable link, a reproducible start and a way to repeat it. State the single thing to try.
2. Artists inspect their changes. The release worker integrates them, builds promptly and tries the changed action with ordinary controls. Capture the result during that brief check. Fix issues that block play or invalidate the experiment. Commit only the intended changes, publish and open the direct public link to confirm the revised scene loads and responds.
3. Send the manager the verified link, shortest route, selected captures and limitations that affect play. The manager shares one review immediately, without repeating checks or waiting on unrelated changes or an optional model pass. Lead with the play link, give one action to try and show actual gameplay inline. Ask one short question with clickable choices and room for comments. Route feedback to the relevant artist. Keep private conversation out of the public tree.
4. Save the decision, version and remaining uncertainty in the local brief. Preserve the prior build when proposing a significant change. Present the same viewpoint or fight again.
5. Promote a pattern only after explicit creative acceptance. A polished study may still be discarded. Mark declined alternatives so they do not return accidentally.

## Choosing checks

Use the smallest check that can catch the likely failure. For a changed dodge window, approach one enemy and sidestep once. For a new asset, look at it in the scene. When a result depends on a precise duration or threshold, use a focused repeatable test. A changed touch control merits a short touch check.

Expand coverage only on request or for a specific need, risk or observed failure. Reserve long scripted walks, full project and browser suites, device comparisons and performance runs for those cases. Recheck the affected path after a fix. Keep detailed evidence with workers and distinguish emulation from physical devices.

## Asset review

For a new creature, begin with a still that shows how it lives. Use the image model to explore uncertain anatomy. Review how weight passes through the body, which surfaces touch the ground or food, and how the coat, skin and limbs meet. Pick the most convincing design with the owner before spending more time on a detailed sculpt.

For a 3D creature, check the silhouette from several angles, weight shifting over planted feet, visible function of unusual anatomy, readable intent, animation seams and close-up materials. Use the same light and camera to compare alternatives. Once an exemplar is accepted, distribute species individually to fresh workers with the exemplar and a short checklist. Check the resulting animals as a group for variety and ecological fit.

For the forest, check bark and contact at arm's length, overlapping forms along the route, readable distances to landmarks, lighting through the canopy, wind and recovery after brushing past leaves. Preserve important silhouettes as detail decreases.

Use original art by default. Existing assets earn reuse through comparison. Prefer proven rendering tools. Preserve the source, scale, texture workflow, skeleton and clip meanings for accepted models. Use metres and glTF 2.0 for exchange.

## Gaming PC and local validation

Target 60 fps at 1920 × 1080 on a gaming GPU and 30 fps at 1280 × 720 on the local Intel UHD 630 in Balanced mode. Light mode is for phone inspection. For a performance investigation, report measured frame times, memory, draw calls, resolution, device and time to first frame. Record after startup and separate real GPU timings from software browser tests.

When the forest has an accepted direction, compare it to a Godot 4 build. Match camera, walk, light, models and contact. Check native quality, low-tier performance, shader reuse, changes per revision and ability to run scripted tests. Record results here before selecting the production engine. The browser studies stay accessible independently.
