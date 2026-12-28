# From bare hands to five emeralds

The valley can be seen long before it can be crossed. Each region has a fixed strength, and the hero is the one who grows. This page gives away the order of the encounters and the locations of the finds in [Full world](../../prototypes/valley-sword-01/README.md#finding-the-sword).

![The valley coloured by danger, with the places of the sword and the five emeralds](regions.jpg)

## Chosen

- The walk begins with bare hands. Face one octo-rat, then another, then a pair.
- Follow the fireflies to the sword. Try it on a trio farther down the ridge.
- Five emeralds of different colours fit into the sword. One gives reach, one burning blows, one faster cuts and one an aura that halves every blow the hero takes.
- Each of them lies in a place made for it, so that finding it feels like a true discovery.
- Regions that are too hard for now stay too hard until the hero has grown.

The power of the fifth emerald is open. It gives more health until that is decided. The order, the numbers and the places below wait for a verdict from play.

## How strong each region is

| Level | Region | Who lives there | Health | Blows |
| --- | --- | --- | --- | --- |
| 1 | The grove and the ridge down to the Elder tree | Two lone octo-rats in turn, one pair, then trios beyond the sword trail | × 1 | × 1 |
| 2 | Fern gorge, beck meadows | Three Thorn Prowlers in the cave, Boundary Scavengers, patches of three to six Briar Seedlings, Singlewings, the first Cuphorn | × 1.25 | × 1.2 |
| 3 | Winter hollow, lake shore | Five Tapping Hunters in the hollow, Stormbells, Rime Antlers, Snowkeels, Duskcoils, Glassbroods, octo-rats in fives and sixes | × 1.6 | × 1.45 |
| 4 | Autumn wood, river road, Rimstone, deep wood | Cinder Rootknives (only in the autumn wood), Spindlers, two to four Thorn Prowlers, Lantern Wyrms | × 2.05 | × 1.75 |
| 5 | Whiteback, Rimefold | Tapping Hunters in twos to fours, six at the cedar cut, Rime Antlers, Stormbells, most of the Ventback nests | × 2.6 | × 2.1 |

[might.js](../../game/wildlife/might.js) holds these steps and what every kind has at level 1. [realms.js](../../prototypes/valley-sword-01/realms.js) draws the borders. A region never changes with the hero.

## What the hero gains

| Step | Numbers | What it opens |
| --- | --- | --- |
| Bare hands | A punch deals 5, every third 10. It lands within 1.5 m, takes 0.4 seconds and stops in the first body. | The way to the sword, fighting or slipping past the rats |
| The sword | 20, 20 and 34, within 2.75 to 3 m, a cut every half second | Level 1 with ease, level 2 with care |
| 1 · Ember, red | Every cut deals a fifth more, and three tenths of it burn on for 2.4 seconds | Level 2 with ease, level 3 with great care |
| 2 · Winter, blue | One metre more. A cut keeps 80 % of its force for the second and later bodies instead of 32 %. | Swarms |
| 3 · Storm, violet | Every blow is halved. Falls and falling wreckage hurt as before. | Level 3 with ease, level 4 with care |
| 4 · Autumn, gold | Cuts are 1.3 times as fast | Level 4 with ease |
| 5 · Spring, green | 150 health instead of 100 | Level 5 with care, then the nests |

They work in any order. [gear.js](../../prototypes/valley-sword-01/sword/gear.js) holds these numbers.

More health is a suggestion for the open fifth one. In the farthest regions a hero with the other four cuts fast enough but falls to two or three blows, so that is what is missing. The other candidates are a little healing with every clean hit, which `mend` in gear.js already does when it is given a number, and the root snare from [the opening](opening.md).

A longer blade alone hardly wins a fight, because the animals come close anyway. The cut that goes through a whole pack is what makes the blue one worth finding.

## What the numbers rest on

Simulated heroes of four habits fought each kind of den at the strength of its region, with full health and no potions. The table preserves their original win rates before the [changes to packs, warnings and recovery](../../prototypes/valley-sword-01/README.md#choosing-a-fight). The level 1 rows measure the original trios, which now live beyond the turn for the sword.

| Level | Hero | Steps aside in time | Steps aside too early | Keeps circling | Only swings |
| --- | --- | --- | --- | --- | --- |
| 1 | Bare hands | 100 % | 100 % | 40 % | 0 % |
| 1 | Sword | 100 % | 100 % | 100 % | 100 % |
| 2 | Sword | 74 % | 44 % | 88 % | 42 % |
| 2 | + Ember | 96 % | 56 % | 96 % | 60 % |
| 3 | Ember | 92 % | 35 % | 63 % | 42 % |
| 3 | + Winter | 88 % | 60 % | 78 % | 45 % |
| 3 | + Storm | 97 % | 82 % | 100 % | 65 % |
| 4 | Ember, Winter | 75 % | 42 % | 75 % | 28 % |
| 4 | + Storm | 100 % | 67 % | 92 % | 40 % |
| 4 | + Autumn | 100 % | 75 % | 95 % | 58 % |
| 5 | Ember, Winter, Storm | 67 % | 38 % | 84 % | 27 % |
| 5 | + Autumn | 78 % | 40 % | 71 % | 40 % |
| 5 | + Spring | 87 % | 62 % | 91 % | 49 % |

These heroes never panic, look the wrong way or get stuck on a root. One who only steps aside from seven leaps out of ten wins about every third fight against three octo-rats with bare hands, and all of them with the sword.

## Where they lie

Each find is within reach of a hero who has the ones before it. Nothing on the screen points to it. From afar a light, fireflies, a small storm or a green star shows that something is there, and close by it can be heard.

1. **The sword** stands in a knot of roots in the [hollow tree](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=hollow). One octo-rat guards the first fish. A second guards a meal on whichever fork you take. Both routes meet before a pair on Moonbell ridge. From just beyond that pair, golden fireflies drift all the way to the hilt. Walk up to draw the sword and the lights fade. You can slip past every fight.
2. **Ember** glows in a split stone at the back of the [boulder cave](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=cave), the only warm light in the dark. The log bridge right after the hollow tree leads there. Three Thorn Prowlers live in the cave.
3. **Winter** is frozen into a thorn of ice on the pond of the winter hollow. Fists and a cold blade only chip it. Three cuts of the burning sword open it, so the first emerald leads to the second. Three Stormbells drift above.
4. **Storm** hangs in the tip of the bow that broke off the [great ship](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=hull). Violet light runs along the ribs and out between the planks. The way in is over the side that lies lowest, and then up the planks. Singlewings sleep nearby.
5. **Autumn** has been caught by a small whirlwind that dances where the trail comes into the [autumn wood](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=amber). It darts away three times between the trunks. At the foot of the slope the wind lets go. This is Cinder Rootknife country.
6. **Spring** waits inside the [root door](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=root-door) on the highest summit. A green star marks the garden behind the standing stones. Get past the Ventback, walk into the grass and watch for beetles. A hero who already collected Spring before the door opened still has it.

The proposals were a stone under the ice, one high in the whole ship and one behind the great fall. The ship had no way up along its ribs, and behind the fall was no room to stand. The uppermost Rimstone pool and the whale's jaw are good spare places.

## The short ways

The [six crossings](../../prototypes/valley-sword-01/portals/README.md) join distant regions in pairs. Pass between the trunks and turn around to see the other side. Step back through the same gap to return. Gates offer a way into dangerous ground early, and the strength of the animals there stays the same.

## How the finds behave

- Pulling out the sword and setting a stone are the only two things the hands do by themselves. Nothing covers the view meanwhile, and a swing ends either at once.
- Each emerald has its own setting in the guard, wakes a part of the vine along the blade and takes some of the rust away. Flames, ice, golden echoes and a violet aura show what the hero can do now, and each has a sound of its own.
- A stone that is found before the sword waits in the satchel.
- The sword and the emeralds are kept between visits like treasure. **Start over** asks whether to take them along or to begin with bare hands.
- The animals notice a swing. Fists are quieter than a blade.
- [encounters.test.js](../../game/wildlife/encounters.test.js) fights every kind with the plain sword at level 1. It stays the measure of the first step.

## When something feels wrong

Change one number in one place. If a kind is too strong everywhere, change its line in `MIGHT`. If a region is, move its level in `REALMS`. If everything is, change the steps in `LEVELS`. If a find is, change what it gives in gear.js. Keep three octo-rats at level 1 as they are and weigh the rest against them. `?arms=sword,flame` in the address tries a stage of the journey at once.
