# Shipwreck RPG

[Walk through Awakening Grove](https://ka2le.github.io/shipwreck-rpg/) · [Valley creatures](https://ka2le.github.io/shipwreck-rpg/prototypes/meadow-01/) · [Ventback](https://ka2le.github.io/shipwreck-rpg/prototypes/creatures-01/) · [Octo-rat concepts](https://ka2le.github.io/shipwreck-rpg/prototypes/meadow-01/#octo-rat)

An ordinary fisherman disappears into a whirlpool. When he wakes, a whale lies in the grass beneath a spiral in the clouds. Something inside it is still moving.

These are the first playable studies for a PC-first melee RPG in The Hollow. Each can change independently. The [opening chapter](docs/vision/opening.md) is in development. The studies are separate from that story.

## Try it

**[Sword in the Valley](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/).** Look up at the first gust, then watch the trail as the storm drops fish and broken timbers. Skirt the nest, walk through a hollow tree and follow the lake shore to a broken ship. [Controls and routes](prototypes/valley-sword-01/README.md) · [First valley walk](https://ka2le.github.io/shipwreck-rpg/reviews/valley-v1/)

**[Sword in the Grove](https://ka2le.github.io/shipwreck-rpg/prototypes/grove-sword-01/).** Dodge a leaping octo-rat on the way to the spring. Take the wooded ridge for a fight against four. [Controls and route](prototypes/grove-sword-01/README.md)

**[Living Grove](https://ka2le.github.io/shipwreck-rpg/prototypes/living-grove-01/).** Explore the same trail without combat and watch how each animal moves when approached.

**Awakening Grove.** Walk straight through the low leaves, turn to see them recover, then look for the mountains. Use WASD to walk. Look with the mouse, drag or press the arrow keys. Esc pauses, R returns to the start, and M toggles sound. On a phone drag on the left to walk and on the right to look. Use Display and controls for detail, look speed and frame rate.

Compare the [first walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v1/) and [second walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v2/) with the current grove. Look closely at the hanging shoots, the fern leaflets and the ivy growing over the roots.

**Valley creatures.** Watch the [wreck mole](https://ka2le.github.io/shipwreck-rpg/prototypes/wreck-mole-01/) retreat, follow the [pelican bloom](https://ka2le.github.io/shipwreck-rpg/prototypes/pelican-bloom-01/) from feeding to bracing and find the [Ventback’s eggs](https://ka2le.github.io/shipwreck-rpg/prototypes/ventback-02/) on the snow shelf. [Concepts and prompts](prototypes/meadow-01/README.md)

**Ventback.** Switch between the two animals. Rotate, zoom and scrub through a warning. Watch the feet and the vents as it guards the clutch. [Study notes and asset credits](prototypes/creatures-01/README.md)

**Octo-rat.** Rotate the [whale-side sculpt](https://ka2le.github.io/shipwreck-rpg/prototypes/octo-rat-02/) underneath to see the four grips. Compare its lighter game mesh from the same angle. The [earlier model](https://ka2le.github.io/shipwreck-rpg/prototypes/octo-rat-01/) remains available for motion review and download.

**Reef snail.** Compare the [amber spiral and turquoise fan](https://ka2le.github.io/shipwreck-rpg/prototypes/reef-snail-01/) as they graze. Each has a separate download.

**Sword contact.** The [first sparring test](prototypes/combat-01/README.md) is archived for comparison. The existing Sword Island is the combat baseline.

## Local development

Use Node 24, a WebGL 2 browser and the repository's own lockfile. No other FallRPG checkout is required.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5181/. The root is the grove. Use Studies to switch scenes. Force a preset with `?quality=low`, `?quality=high` or `?quality=phone`. With `?debug` the grove exposes `window.groveReport()` for local measurements.

```sh
npx playwright install chromium --only-shell
npm test
npm run build
npm run test:browser
```

On Windows, run `npx playwright install chromium` and `npm run measure -- low` to record the first eight metres on the local GPU. Replace `low` with `high` for a 1080p run. The browser check exercises the built site under the GitHub project path, including a simulated phone rotation. It writes captures and measurements to ignored `artifacts/`. For a live check use `npm run test:browser -- https://ka2le.github.io/shipwreck-rpg/`.

## Reviews and publishing

Main publishes a tested build to GitHub Pages. Before a significant revision, check out the last reviewed commit and run `npm run preserve -- grove-v1 "First grove walk"` with a unique name. This builds a self-contained snapshot under `public/reviews/`, records the commit and adds a Studies link. Commit the snapshot alongside the next revision. Keep meaningful comparisons within the Pages size budget. Older versions can also be rebuilt from their Git commits.

[Working agreement](AGENTS.md) · [Roadmap](docs/vision/README.md) · [Ecology](docs/lore/README.md) · [Decisions](docs/decisions/README.md) · [Review process](docs/standards/README.md)

The project draws on the author's Sword Island, 3D Fighting and OneShot experiments. Rendering uses Three.js and the project wordmark uses Cormorant Garamond. See [third-party notices](assets/NOTICE.md).
