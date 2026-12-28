# Full world – Teleport

Can you follow a discovery across the valley without losing your bearings? [Open the travel study](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel). Choose **Teleport** before entering or during the walk. Find **Sword · hollow tree**, walk straight ahead to draw the sword, then try **The shrinking garden**. Walk between the roots or choose the Spring emerald to start inside.

- **T** opens the dropdown even while the mouse is looking around. Type part of a name, use the arrows and press **Enter**. Touch players can scroll and tap. **Cancel** or **Esc** returns to the same spot.
- Travel starts a fresh walk facing the selected place. **R** repeats that approach. The address also keeps the destination, so you can share a [portal approach](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=gate-ridge). The first name is the side you stand on. Walk through to reach the second.
- The sword, emeralds, treasure and display preferences follow you in this tab. Choose **Start over** and **With bare hands** to repeat a pickup. [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/) uses its own saved progress.
- Enemies still bite. Encounter destinations face their dens from outside the usual warning distance. Storms, falling treasure and the wreck-mole move around, so the storm choice returns to the first shower in the grove.

This link uses the [same game](../README.md) with one extra control. It reads the shared approaches for the wonders, crossings, finds, trails and wildlife. Compare the walk from the same place with a journey there on foot.

## Choosing a fight

Try **bat roost**, **spider tripwire** or **spider net** to compare the hunters in [Full world](../README.md#choosing-a-fight). Search **lone seedling** to draw one out of the patch, **jump cache** to jump a low bite or **caster** to visit the ranged hunters. The old numbered links to a clutch lead to its remaining guard.

Choose **hearth** to enter the Prowlers' cave, **Rimefold rocks** to study the shelves or **feeding fish** to see a [pelican plant catch its meal](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=bloom). Stand still until the fish lands. Slip around the plant while its petals are folded.

## Before the sword

Try a single octo-rat at the [first fish](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=rats). The next one waits on the [hill trail](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=rats-hill) or the [pond trail](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=rats-pond). Both routes lead to the [pair on Moonbell ridge](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=spur-rats-0). Follow the fireflies from the pair to the [sword](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=sword).

## Climbing

Search **climb** for **Lake shore · rock shelves**. Hold **W** for about three seconds to pull yourself onto the mossy ledge. Try it [with bare hands](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=shore-shelves&arms=bare) or [with the sword](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=shore-shelves&arms=sword). **R** returns you to the meadow facing the same ledge.

## Keeping Teleport current

1. Give each new Full world feature a useful approach. Reuse an existing view when it already shows the change. For a new wonder, export a `sites` entry with a stable `id`, a short `label` and a `start` facing the action in `wonders/<name>/place.js`. [The insects](../wonders/crawlers/place.js) are one example. [The survey](../wonders/places.js) picks these up automatically.
2. Check [the destination list](places.js) when adding, moving or renaming anything. It also reads trails, dens and portal pairs. Keep old IDs working. Add player search terms to `aliases` when the name alone misses them, such as **insects** for **Crawling bugs** or **distant trees** for the ridge overlook.
3. Run `node --test prototypes/valley-sword-01/travel/places.test.js`. In **Full world – Teleport**, press **T**, search by feature and choose the result. Try the action, press **R** and reopen the resulting `?travel&start=<id>` link. All three should offer the same clear approach without touching the regular save.
