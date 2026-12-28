# Animals of the valley

They all live in [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/). The [hostility clearing](https://ka2le.github.io/shipwreck-rpg/prototypes/all-creatures-01/) keeps each one's first, slower attack so that a single warning can be studied in peace. The numbers in the notes beside each animal describe the clearing unless they name Full world.

## How dangerous they are

The first octo-rats guard their meals alone. The pair on Moonbell ridge leads to the sword. The trios beyond the sword trail are the baseline for comparing the other fights.

- [might.js](might.js) holds the health and the blow of every kind at level 1, and what each further level multiplies them by.
- [realms.js](../../prototypes/valley-sword-01/realms.js) divides the valley into regions with a level of their own. [The plan for upgrades](../../docs/vision/progression.md) says what a hero needs for each.
- [routes.js](../../prototypes/valley-sword-01/routes.js) says who lives in the dens along the trails and how many. [ranges.js](../../prototypes/valley-sword-01/wildlife/ranges.js) does so for the camps of octo-rats and red Cinder Rootknives, the nests of the Ventbacks and the small life off the trails.

## How they hunt

Listen for a warning to break off and watch where the animal plants its feet. A running charge follows a retreat, but you can sidestep the charge when the animal commits. A planted Rime Antler sweeps in place. Back away from that one.

- **Together** ([band.js](band.js)). Thorn Prowlers and Tapping Hunters can call the others. They fan out, circle just outside the sword and take turns. At the edge of a patch of Briar Seedlings, a single one can follow you out while the others keep digging. Barkjaws and Boundary Scavengers can also be drawn away one at a time.
- **From above.** Singlewings wake one after another and dive in turns. Stormbells sink into sword range after a discharge. Each Glassbrood guards its own eggs and a Lantern Wyrm changes where it fires from.
- **Alone** ([pursuit.js](pursuit.js)). The big ones aim at where somebody is heading, follow until the last moment and shrug off light cuts. A heavy third cut can still stop a warning.
- **Leaving.** Every den has a leash. Go beyond it, or break sight and stay quiet, and they turn back. Wounds stay for as long as the walk lasts.

## How they move and arrive

- [gait.js](gait.js) plants the feet of everything on four legs. The hooves stay where they land, and a faster animal takes longer strides and changes from a walk to a trot and a gallop.
- [distant.js](distant.js) thins the meshes of animals seen from far away.
- [arrive.js](arrive.js) prepares pictures, shapes and shaders over many frames before a den comes into view. [pictures.js](pictures.js) shares the pictures between animals of a kind. [index.js](index.js) lets go of dens that were left behind and remembers their wounds.

Run `node --test "game/wildlife/**/*.test.js"` after a change to any of them. [encounters.test.js](encounters.test.js) fights every kind with a straight rush and with a sidestep and an aimed reply.
