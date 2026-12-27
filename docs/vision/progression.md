# From bare hands to five emeralds

The valley can be seen long before it can be crossed. Each region now has a fixed strength, and the hero is the one who grows. This plan says by how much, in which order and where. The regions and their animals are in the game. The bare hands, the finding of the sword and the emeralds are not built yet.

![The valley coloured by danger, with the proposed places of the sword and the five emeralds](regions.jpg)

## Chosen

- The walk begins with bare hands. Three octo-rats are really difficult then.
- The hero finds the sword. With it, three octo-rats are the easiest fight there is.
- Five emeralds of different colours fit into the sword. One gives reach, one burning blows, one faster cuts and one an aura that halves every blow the hero takes.
- Each of them lies in a place made for it, so that finding it feels like a true discovery.
- Regions that are too hard for now stay too hard until the hero has grown.

The power of the fifth emerald is open. The order, the numbers and the places below are proposals.

## How strong each region is

| Level | Region | Who lives there | Health | Blows |
| --- | --- | --- | --- | --- |
| 1 | The grove and the ridge down to the Elder tree | Octo-rats, always three | × 1 | × 1 |
| 2 | Fern gorge, beck meadows | Thorn Prowlers and Boundary Scavengers in threes, Briar Seedlings in sixes, Singlewings, the first Cuphorn | × 1.25 | × 1.2 |
| 3 | Winter hollow, lake shore | Tapping Hunters in fives, Stormbells, Rime Antlers, Snowkeels, Duskcoils, Glassbroods, octo-rats in fives and sixes | × 1.6 | × 1.45 |
| 4 | Autumn wood, river road, Rimstone, deep wood | Cinder Rootknives (only in the autumn wood), Spindlers, Thorn Prowlers in fours, Lantern Wyrms | × 2.05 | × 1.75 |
| 5 | Whiteback, Rimefold | Tapping Hunters in sixes, Rime Antlers, Stormbells, most of the Ventback nests | × 2.6 | × 2.1 |

[might.js](../../game/wildlife/might.js) holds these steps and what every kind has at level 1. [realms.js](../../prototypes/valley-sword-01/realms.js) draws the borders. A region never changes with the hero.

## What the hero gains

| Step | Proposed numbers | What it opens |
| --- | --- | --- |
| Bare hands | A punch deals 6, every third 10 or 11. It lands within 1.5 m and takes 0.4 seconds. | The way to the sword, past the rats more often than through them |
| The sword | As it is today: 20, 20 and 34, within 2.75 to 3 m, a cut every half second | Level 1 with ease, level 2 with care |
| 1 · Flame, red | Every cut deals half as much again, part of it as fire that keeps burning | Level 2 with ease, level 3 with great care |
| 2 · Reach, blue | One metre more. A cut keeps 80 % of its force for the second and later bodies instead of 32 %. | Swarms |
| 3 · Ward, violet | Every blow is halved | Level 3 with ease, level 4 with care |
| 4 · Haste, gold | Cuts are 1.3 times as fast | Level 4 with ease |
| 5 · Life, green | 150 health instead of 100 | Level 5 with care, then the nests |

Life is a suggestion for the open fifth one. In the farthest regions a hero with the other four cuts fast enough but falls to two or three blows, so more health is what is missing. The root snare from [the opening](opening.md) is the other candidate.

A longer blade alone hardly wins a fight, because the animals come close anyway. The cut that goes through a whole pack is what makes the blue one worth finding.

## What the numbers rest on

Simulated heroes of four habits fought each kind of den at the strength of its region, with full health and no potions. The table shows the share of fights they won. A player lies somewhere between the columns.

| Level | Hero | Steps aside in time | Steps aside too early | Keeps circling | Only swings |
| --- | --- | --- | --- | --- | --- |
| 1 | Bare hands | 20 % | 100 % | 100 % | 0 % |
| 1 | Sword | 100 % | 100 % | 100 % | 100 % |
| 2 | Sword | 71 % | 34 % | 89 % | 31 % |
| 2 | + Flame | 97 % | 57 % | 100 % | 57 % |
| 3 | Flame | 83 % | 30 % | 53 % | 23 % |
| 3 | + Reach | 88 % | 35 % | 55 % | 33 % |
| 3 | + Ward | 98 % | 73 % | 98 % | 50 % |
| 4 | Flame, Reach | 53 % | 57 % | 53 % | 23 % |
| 4 | + Ward | 90 % | 77 % | 77 % | 33 % |
| 4 | + Haste | 93 % | 87 % | 73 % | 60 % |
| 5 | Flame, Reach, Ward | 76 % | 24 % | 52 % | 12 % |
| 5 | + Haste | 84 % | 36 % | 52 % | 36 % |
| 5 | + Life | 96 % | 64 % | 84 % | 44 % |

The simulated heroes never panic, look the wrong way or get stuck on a root, so three rats against bare hands are harder for a person than the first line suggests.

## Where they could lie

Every place exists in the valley today. Each find is within reach of a hero who has the ones before it.

1. **The sword** stands in the heartwood of the [hollow tree](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=hollow), a short way off the ridge trail. Light falls through the open crown onto the hilt. Two or three groups of rats lie on the way, and somebody who watches them can slip past. The Singlewings on the ledge fourteen metres away need another home first.
2. **Flame** glows at the back of the [boulder cave](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=cave), the only warm light in the dark. The log bridge right after the hollow tree leads there. Three Thorn Prowlers live in the cave.
3. **Reach** is frozen into the pond of the winter hollow and shines through the ice. Only the burning sword melts it, so the first emerald leads to the second. Three Stormbells drift above.
4. **Ward** kept the [great ship](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=hull) whole on its way through the storm. It sits high in the bow, where only a climb along the ribs leads. The hero can already pull themselves up onto stones, and the ribs would need the same. A large group of octo-rats feeds nearby.
5. **Haste** hangs among the falling leaves in the heart of the [autumn wood](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=amber), where the red Cinder Rootknives live and nowhere else. Every leaf falls slowly except those around it.
6. **Life** lies behind the [great fall](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=fall) at the end of the river road. A green shimmer in the falling water gives it away. The space behind the water has to be built.

The uppermost Rimstone pool, the whale's jaw and the standing stones round the nest on Whiteback are good spare places.

## What the finds ask of the game

- The strengths of the sword are constants in [combat.js](../../prototypes/valley-sword-01/sword/combat.js). Reach, damage, pace and the force left for later bodies have to come from what the hero carries. The aura belongs in `hurt`, but falls and debris in `bruise` should hurt as before.
- Treasure stays in the satchel between visits. The sword and the emeralds should be kept the same way, so that nobody loses them with a closed tab. **Start over** needs to ask whether to begin with bare hands again.
- The animals notice a swing. Fists should be quieter than a blade.
- Each emerald should change the blade, its trail in the air and its sound, so that the hero looks as strong as they are.
- [encounters.test.js](../../game/wildlife/encounters.test.js) fights every kind with today's sword at level 1. Keep it as the measure of the first step.

## When something feels wrong

Change one number in one place. If a kind is too strong everywhere, change its line in `MIGHT`. If a region is, move its level in `REALMS`. If everything is, change the steps in `LEVELS`. Keep three octo-rats at level 1 as they are and weigh the rest against them.
