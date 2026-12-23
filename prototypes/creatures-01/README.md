# Ventback on the breeding ledge

An independent Shipwreck RPG creature study. The question is whether the muzzle, planted weight, shielding tail and burst from the hollow vents read as a parent defending its clutch. The basalt, snow overhang, clutch, distant ridges and weather are original procedural scenery. There is no combat or save state.

## Inspect

Run `npm run dev` from the project root and open [the study](http://127.0.0.1:5181/prototypes/creatures-01/). Drag or use arrows on the scene. Pinch, scroll or press + and − to zoom. Space toggles motion and Home resets the view. Scrubbing pauses playback. Solo offers **Watch and warn**, **Idle** and **Nest defense**. Team has one complete **Ledge watch** loop.

Switching preserves orbit, zoom and playback state. Each clip remembers its last time while this page stays open. Team uses 81% of its export scale for comparable framing. This is a silhouette comparison, so the view does not establish a canonical size. Only one animal is resident at a time. The detailed meshes require WebGL 2 and have no low-detail versions.

## Sources

The two original FallRPG assets come from the user's OneShot archive at `OneShot/source/public/ventback/`. Both are unmodified binary copies. The source archives next to those models document their creation and remain in OneShot.

| Local file | Original | GPT-6.3 Astra study | SHA-256 |
| --- | --- | --- | --- |
| `solo.glb` | `solo/Ventback.glb` | Solo, extra high, *The shelf warden* | `3e74ef96b871a30430ce914c5062dbefb6e7eb6850ca3ca50e20e32be6c5ccc6` |
| `team.glb` | `team/Ventback.glb` | Team, high, *Ledge watch* | `3235f01aa58c95f7d0d894ea785875d09043acf04beb6f1072a795efcb6349b9` |

The orbit and keyboard interactions adapt OneShot's `src/Ventback.jsx` and `src/modelViewer.js`. Ported vent positions and pressure timings follow Solo's sculpt and motion scripts and Team's base and motion scripts. The viewer adds its own real-time effects. The nesting conditions come from FallRPG's `wizard-combat/docs/lore/` world, terrain and monster design notes.

## Review

With the server running, run `node prototypes/creatures-01/check.mjs` from the project root. Supply another local server base URL as the first argument if needed. The Playwright check exercises both models, the scrubber, touch and keyboard inspection, recovery, resizing and reduced motion. Captures go to `artifacts/creatures-*.jpg`.

For feedback, give the animal, clip, time and angle where the parent’s intent is clearest or where a vent, limb or egg becomes hard to read.
