# Sword contact

This stand-alone first-person spar tests whether the visible edge feels connected to a hit. It starts ready to cut. The guard waits for your first swing.

From the Shipwreck RPG root, run `npm run dev` and open [the sparring yard](http://127.0.0.1:5181/prototypes/combat-01/). **Repeat** restores the same opening, seed, selected model and tracking setting.

## Try the same cut

1. Cut at the initial 1.68 m. Watch the point stop at the right shoulder and the guard lean away. The gold line shows when the sword is ready again.
2. Hold block as the guard draws back, or dodge sideways during the last third of the thrust cue.
3. Repeat, step back to about 2.2 m and cut again. **Blade contact** falls short. Select **Arc**, repeat and try that distance again. You can also aim above the helmet to test the difference in height.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD | Left stick |
| Cut once | Click or J | Cut |
| Hold block | Right mouse or K | Block |
| Dodge | Space and a direction, defaults right | Dodge and stick |
| Aim | Arrows or drag during a cut or block | Swipe the view |
| Centre | E | Double-tap the view |
| Toggle tracking | T | Track or Free |
| Blade contact or Arc | 1 or 2 | Select the model |
| Repeat, pause, sound | R, Esc, M | Top controls |

Changes to detection take effect on the next cut. Tracking turns the view toward the guard while retaining manual aim. Free leaves the direction to you.

## What to judge

- Is the stop at the shoulder convincing? Does the return cut move the guard the other way?
- Which miss felt fair at the edge of reach? Did the counter give enough time to choose a defence?
- Note mode, distance and device when reporting a result.

The 120 Hz simulation shares world-space poses with the meshes. It sweeps a blade capsule against moving head, body and limb capsules, then uses contact speed and body part for damage. Resistance and stagger are animated responses. This is a geometric approximation, without triangle-level collision or a rigid-body solver. The block tests blade contact and allows a forgiving frontal guard for slight aim differences. A dodge physically moves the player with no invulnerability window. Arc adapts Sword Island’s horizontal fan to this yard with 2.3 m reach and 0.32 m target allowance.

## Checks

From this directory, `node --test duel.test.js` covers the models, resistance, counter, repeatability and both outcomes. `node check.mjs` runs Playwright with its own Vite server on 5183 and saves desktop and emulated phone captures to the root `artifacts/` folder. Browser checks require Playwright Chromium.
