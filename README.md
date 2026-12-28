# Shipwreck RPG

[Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/) · [Full world – Teleport](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel) · [All creatures – Hostility test](https://ka2le.github.io/shipwreck-rpg/prototypes/all-creatures-01/) · [Pelican plant eats player – Test 1](https://ka2le.github.io/shipwreck-rpg/prototypes/pelican-plant-eats-player-01/) · [All studies](https://ka2le.github.io/shipwreck-rpg/#studies)

An ordinary fisherman disappears into a whirlpool. When he wakes, a whale lies in the grass beneath a spiral in the clouds. Something inside it is still moving.

These are the first playable studies for a PC-first melee RPG in The Hollow. Each can change independently. The [opening chapter](docs/vision/opening.md) is in development. The studies are separate from that story.

## Try it

**[Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/)** brings the trails, sword fights, wildlife and storms together. Look up at the first gust and dodge the wreckage that follows. Open the satchel to see what you have found. Skirt the nest, walk through a hollow tree and follow the lake shore to a broken ship. [Controls and routes](prototypes/valley-sword-01/README.md) · [First valley walk](https://ka2le.github.io/shipwreck-rpg/reviews/valley-v1/)

**[Full world – Teleport](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel)** opens the same game with a destination menu. Press **T** or tap **Teleport** to find the sword, the five emeralds and the hidden paths between trees. Your discoveries stay in this tab, separate from your regular save. [Try the shrinking garden](prototypes/valley-sword-01/travel/README.md)

**[All creatures – Hostility test](https://ka2le.github.io/shipwreck-rpg/prototypes/all-creatures-01/)** starts peacefully. Approach the feeding rats, press H or tap Hostility and switch it off again during a leap. [Where to find each creature](prototypes/all-creatures-01/README.md)

**[Pelican plant eats player – Test 1](https://ka2le.github.io/shipwreck-rpg/prototypes/pelican-plant-eats-player-01/)** starts facing the plant. Walk straight at it and let it swallow you. Press R or pause and choose Start over. This time step back when the bill turns. [What to watch for](prototypes/pelican-plant-eats-player-01/README.md)

## Earlier studies

**[Forest sword fights](https://ka2le.github.io/shipwreck-rpg/prototypes/grove-sword-01/).** Dodge a leaping octo-rat on the way to the spring. Take the wooded ridge for a fight against four. [Controls and route](prototypes/grove-sword-01/README.md)

**[Wildlife walk without combat](https://ka2le.github.io/shipwreck-rpg/prototypes/living-grove-01/).** Explore the same trail and watch how each animal moves when approached.

**[Forest walk – Branch contact](https://ka2le.github.io/shipwreck-rpg/).** Walk straight through the low leaves, turn to see them recover, then look for the mountains. Use WASD to walk. Look with the mouse, drag or press the arrow keys. Esc pauses, R returns to the start, and M toggles sound. On a phone drag on the left to walk and on the right to look. Use Display and controls for detail, look speed and frame rate.

Compare the [first walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v1/) and [second walk](https://ka2le.github.io/shipwreck-rpg/reviews/grove-v2/) with the current grove. Look closely at the hanging shoots, the fern leaflets and the ivy growing over the roots.

**[Compare creature concepts](https://ka2le.github.io/shipwreck-rpg/prototypes/meadow-01/).** Watch the [wreck mole](https://ka2le.github.io/shipwreck-rpg/prototypes/wreck-mole-01/) retreat, follow the [pelican plant](https://ka2le.github.io/shipwreck-rpg/prototypes/pelican-bloom-01/) from feeding to bracing and find the [Ventback’s eggs](https://ka2le.github.io/shipwreck-rpg/prototypes/ventback-02/) on the snow shelf. [Concepts and prompts](prototypes/meadow-01/README.md)

**[Compare two Ventback models](https://ka2le.github.io/shipwreck-rpg/prototypes/creatures-01/).** Switch between the two animals. Rotate, zoom and scrub through a warning. Watch the feet and the vents as it guards the clutch. [Study notes and asset credits](prototypes/creatures-01/README.md)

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

For a playable review, run `npm run build` and briefly try the changed action with ordinary controls. Use `npm run preview` on port 5182 to inspect the built site. Capture what the player should look for during that check.

### Optional checks

Choose a broader check only when requested or when a particular risk, failure or measurement needs it. Run the relevant test file with `node --test path/to/file.test.js` or use `npm test` for the whole unit suite. For a full browser check of the built site, install Chromium once and run the following after building.

```sh
npx playwright install chromium --only-shell
npm run test:browser
```

The browser suite exercises the built site under the GitHub project path, including a simulated phone rotation. It writes captures and measurements to ignored `artifacts/`. To investigate a deployment-specific failure against the public site, use `npm run test:browser -- https://ka2le.github.io/shipwreck-rpg/`. For a GPU investigation on Windows, run `npx playwright install chromium` and `npm run measure -- low` to record the first eight metres. Replace `low` with `high` for a 1080p run.

## Reviews and publishing

Main publishes to GitHub Pages after `npm run build` and `npm run test:smoke`. The smoke check covers the valley storm and wildlife. Keep it focused on the current playtest. Run **Full Shipwreck RPG checks** manually from GitHub Actions when needed. That workflow runs the unit and browser suites independently of publishing.

Open the direct public link and confirm the revised scene loads and responds. Share that link immediately with the shortest thing to try and one easy feedback question. Leave optional refinements for the next round.

Before a significant revision, check out the last reviewed commit and run `npm run preserve -- grove-v1 "First grove walk"` with a unique name. This builds a self-contained snapshot under `public/reviews/`, records the commit and adds a Studies link. Commit the snapshot alongside the next revision. Keep meaningful comparisons within the Pages size budget. Older versions can also be rebuilt from their Git commits.

[Working agreement](AGENTS.md) · [Roadmap](docs/vision/README.md) · [Ecology](docs/lore/README.md) · [Decisions](docs/decisions/README.md) · [Review process](docs/standards/README.md)

The project draws on the author's Sword Island, 3D Fighting and OneShot experiments. Rendering uses Three.js and the project wordmark uses Cormorant Garamond. See [third-party notices](assets/NOTICE.md).
