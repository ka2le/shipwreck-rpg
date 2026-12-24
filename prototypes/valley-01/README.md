# Forest walk – Branch contact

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

## Second walk

[Compare the first walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v1/) with the [second walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v2/). The first composition worked. The revision adds detail around the buttresses, rocks, ferns and leaf veins, plus a denser understory. Low limbs carry tapered shoots with paired leaves. The first two hang across opposite shoulders at about 3.4 and 6.1 metres, above the old springy saplings.

Each shoot swings about its own attachment and responds to the player's position and height. The leaves also flutter separately. The woody forks remain fixed. This is a pivot approximation and each stem can still graze the camera at its edges. Moving shoots do not cast real-time shadows.

| Same Intel UHD 630 walk | First frame | Mean fps | Median / 95th percentile | Shoots | Final triangles / draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balanced · 1280 × 720 | 1.94 s | 50.6 | 19.4 / 29.6 ms | 107 | 523,218 / 151 |
| High · 1920 × 1080 | 2.68 s | 17.5 | 66.4 / 86.6 ms | 123 | 1,219,645 / 156 |

Both measurements use the same eight-metre route as the first pass. The final frames reported 35 geometries and 13 textures, with approximate JS heaps of 73 MB and 89 MB respectively. High needs a stronger GPU. A physical phone and gaming PC remain untested.

**Review.** Walk forward through the two hanging shoots. Do they feel substantial enough? Turn around and check that they fall back into place. How much more of the peaks should show through the leaves at the start?

## Third walk

Compare the [second walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v2/) with [the current grove](https://ka2le.github.io/shipwreck-rpg/). Stop under the first low branch. Can you pick out the toothed edges of the leaves, the hanging fruit and the individual fern leaflets? Turn towards the nearest trunk to see how ivy, lianas and moss sit against the bark and rock.

The new plants are visual details. They add no collisions. The shadow map stays fixed while the shoots move.

| Same Intel UHD 630 walk | First frame | Mean fps | Median / 95th percentile | Shoots | Final triangles / draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balanced · 1280 × 720 | 2.60 s | 48.0 | 20.3 / 32.6 ms | 107 | 656,238 / 176 |
| High · 1920 × 1080 | 3.52 s | 16.3 | 62.5 / 97.0 ms | 123 | 1,657,743 / 192 |

These are eight-metre Chromium D3D11 walks after the moss refinement. The final frames reported 47 and 50 geometries, 14 textures each and approximate JS heaps of 80 MB and 87 MB respectively. Balanced clears the 30 fps target on this route. High still needs a stronger GPU.
