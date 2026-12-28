# Tree portals

[Begin on the first ridge](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-ridge). Walk between the joined trees and take another four or five steps. Turn around. The light between them now comes from the far shore of the lake. Walk through that view to reach it. Turn again to come back, or follow the lake towards the river willows.

The same rule applies at both ends of all six crossings. From the plain side the gap is ordinary woodland. From the other side, up close, it shows the place where you will arrive. No key or button is needed. The named starts below face the plain side, while **Tree portals** in the travel study faces the view.

## A circuit of the valley

Coordinates are in metres as `(x, z)`. The first two columns give the paired trees. The last column follows the circuit to the first tree in the next row. After Beck meadows the route returns to the first ridge. Every crossing also works in reverse.

| Approach | Paired trees | Across the map | Walk to the next pair |
| --- | --- | ---: | --- |
| [First ridge](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-ridge) · cedar wood `(1, -184)` | [Far lake bank](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-shore) · greenwood `(-19, -704)` | 520 m | Follow the bank to River willows, about 184 m |
| [River willows](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-mouth) `(146, -736)` | [Rimefold](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-rimefold) · snow woods `(492, -974)` | 420 m | Climb through the trees to Snow pass, about 166 m |
| [Snow pass](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-pass) `(391, -1097)` | [Autumn wood](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-autumn) `(-338, -530)` | 924 m | Skirt the rocks towards Amber glen, about 154 m |
| [Amber glen](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-amber) `(-329, -673)` | [River heath](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-river) `(97, -993)` | 533 m | Head upstream towards Spring cedars, about 115 m |
| [Spring cedars](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-springs) `(177, -1074)` | [Whiteback](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-whiteback) · snowy firs `(-328, -1159)` | 512 m | Curve around the western slope to Lantern snowline, about 213 m |
| [Lantern snowline](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-lantern) `(-377, -1011)` | [Beck meadows](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=gate-meadow) · fern wood `(142, -278)` | 898 m | Swing around the rock folds and climb to First ridge, about 230 m |

Map distances are straight lines between trunks. Walk estimates follow routes between the approaches sampled on the planted terrain at the default seed. They allow for slopes and obstacles. No markers appear in the woods.

## How the view works

[places.js](places.js) supplies the forest planting, clear ground, paired views, saved discovery names, bookmarks and travel menu. The trees use the valley's own trunk models. The joining bough follows their curves and carries the snow of its own clearing. Only crossings with snow on at least one bank have flakes and a drift blowing through the gap.

Close to one arch the terrain and tree streams prepare its partner. A second camera looks into that part of the same scene. Its near plane follows the far arch and its image is drawn only over the visible gap. Both cameras share the weather and the game's single simulation. Stepping through rotates the walker and velocity by the same angle as the camera. It preserves the offset between the trunks and the height above the ground. The walker emerges moving away from the paired trees, free to turn and return immediately.
