# Growing the sword

Find the old sword in the hollow tree. Discover what belongs in its guard. The valley’s strength stays fixed while the hero grows. This page gives away the places and powers in [Full world](../../prototypes/valley-sword-01/README.md#choosing-the-fourth-stone).

![The valley coloured by danger with the sword and original five stones](regions.jpg)

## Chosen

- Begin with bare hands. Fight or slip past a lone octo-rat, then another, then a pair. Follow the fireflies to the hilt. Try a first cut on the trio farther down the ridge.
- Two settings are open when the sword is drawn. The first finds take empty seats. Extra stones wait in the satchel. Find a stone before the sword and it waits there too.
- Hold **Tab** to compare five presets and release to equip. Time keeps moving. Tap **Tab** to return to the last one or choose directly with **1–5**. Click the hilt in the centre to pause and inspect. Touch the sword on the belt for the same choices.
- Every seat is equal. An edit changes the active preset at once. Use **Undo** beside a changed seat or copy the build into an empty preset first. Ghost Hare combines Tailwind, Hare and Moss through their usual effects.
- A hunter can open three more seats and sharpen the edge twice. Every recipe has its own ingredients. Any may come first. Old swords keep all their fitted stones, including Autumn.
- The [fourth stone](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=fourth-stone) and [fairy ring](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=fairy-ring) are short practice walks with borrowed equipment. **R** repeats them.

## How strong each region is

| Level | Region | Who lives there | Health | Blows |
| --- | --- | --- | --- | --- |
| 1 | The grove and the ridge down to the Elder tree | Two lone octo-rats in turn, one pair, then trios beyond the sword trail | × 1 | × 1 |
| 2 | Fern gorge, beck meadows | Three Thorn Prowlers in the cave, Boundary Scavengers, patches of three to six Briar Seedlings, Singlewings, the first Cuphorn | × 1.25 | × 1.2 |
| 3 | Winter hollow, lake shore | Five Tapping Hunters in the hollow, Stormbells, Rime Antlers, Snowkeels, Duskcoils, Glassbroods, octo-rats in fives and sixes | × 1.6 | × 1.45 |
| 4 | Autumn wood, river road, Rimstone, deep wood | Cinder Rootknives (only in the autumn wood), Spindlers, two to four Thorn Prowlers, Lantern Wyrms | × 2.05 | × 1.75 |
| 5 | Whiteback, Rimefold | Tapping Hunters in twos to fours, six at the cedar cut, Rime Antlers, Stormbells, most of the Ventback nests | × 2.6 | × 2.1 |

[might.js](../../game/wildlife/might.js) holds these steps and what every kind has at level 1. [realms.js](../../prototypes/valley-sword-01/realms.js) draws the borders. A region never changes with the hero.

## What a storm brings

Each creature has a chance to leave a part. Approach to keep it. Inspect the guard to see which seals are loosening. Once a recipe is complete and the hero carries the sword, the next gust raises a glowing ring of mushrooms nearby. Step inside to finish every upgrade that was ready at that gust. Miss it and the ingredients keep until another storm. Search the wreckage for potions.

Entering the circle breaks off attacks. The hero takes one last step inside as the valley slows. Look around freely for five seconds as the mushrooms hold the hero in place. The ring shows which sockets and edges are changing and counts down to free movement. Protection lasts another second after walking resumes.

| Change | Hunt for |
| --- | --- |
| Briar socket | 5 Octo-rat slime and 5 Thorn Prowler spines |
| Talon socket | 5 Singlewing wings and 5 Tapping Hunter claws |
| Shell socket | 4 Ventback plates |
| Fang edge | 5 Barkjaw teeth |
| Rime edge | 4 Rime Antler tines |

Fists deal 5 / 5 / 10. The sword starts at 20 / 20 / 34. Each honing clears more rust and adds 4 to each blow. The first takes the chain to 24 / 24 / 38 and the second to 28 / 28 / 42. Every preset shares the edge.

## Where the stones lie

Follow the trails in any order. [Teleport](../../prototypes/valley-sword-01/travel/README.md#growing-the-sword) has a search for each approach. The [six crossings](../../prototypes/valley-sword-01/portals/README.md) lead both ways. A skilled walker can reach a dangerous region early and keep the prize.

| Stone | What to follow | What changes |
| --- | --- | --- |
| Tailwind | Petals across the log bridge | Run straight for two seconds to gain 20% speed. A turn or a hit breaks the gust. |
| Ember | Warmth in a split stone behind the Prowlers in the boulder cave | Cuts burn for a few seconds. A hot blade splits magical ice faster. |
| Hare | The white stag’s last tracks | Jump a third higher at a run and climb a 2.4 m ledge. |
| Moss | Moonbells on the trail to the meadow. Stand still in the ring at the end. | Footsteps carry half as far and landings are silent. The flowers stay open. Animals can still see you. |
| Autumn | A golden whirlwind at the edge of the autumn wood | Swing 30% faster. |
| Winter | The ice thorn in the winter hollow. Use six blows with fists or cold steel, three with Ember. | Reach another metre. Carry 80% of a cut into the rest of the pack. |
| Frostrose | Moths on the Lantern side of the meadow crossing | First hit slows each foe or briefly freezes a wet one. |
| Milkweed | Rising seeds by the reverse river | Fall more slowly and land without injury. |
| Storm | Violet light along the ribs of the broken bow | After six seconds unharmed, a shield can take 25 damage. |
| Hookthorn | A strand of dew on the whale’s ribs | Cut two foes together to bind them. A lunge by one trips the other. |
| Aftershock | Follow white anemones around the curling earth wave to the inverted roots. | Land during a cut or strike with the third blow to blast ground foes back and interrupt a charge. Fliers pass over the wave. |
| Spring | A green star in the shrinking garden behind the root door | Gain 30 maximum health. Switching never heals. |

See [stone effects](../../prototypes/valley-sword-01/sword/gear.js), [recipes and presets](../../prototypes/valley-sword-01/sword/progression.js) and the [earlier five-stone fights and simulations](https://github.com/ka2le/shipwreck-rpg/blob/a13e94a/docs/vision/progression.md).

## When something feels wrong

Change one number in one place. If a kind is too strong everywhere, change its line in `MIGHT`. If a region is, move its level in `REALMS`. If everything is, change the steps in `LEVELS`. If a find is, change what it gives in gear.js. Keep three octo-rats at level 1 as they are and weigh the rest against them. `?arms=sword,flame` in the address tries a stage of the journey at once.
