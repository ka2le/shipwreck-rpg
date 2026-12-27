# Briar Seedling

Can you tell when a seedling pulling a root out of the dirt is about to spring?

In the [hostility clearing](https://ka2le.github.io/shipwreck-rpg/prototypes/all-creatures-01/?start=seedling), watch the lead seedling balance on one foot. Turn on hostility with **H**, walk straight for just under half a second and stop. When both thorn branches lift, step sideways or cut the burl. In [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=seedling) six or eight of them come running out of the clover, circle you and spring up to three at a time.

In the clearing the nearest plant within 2.44 m raises its hands for 0.84 seconds. It fixes the direction and distance after 0.36 seconds. During the 0.42-second leap, the long hooked fingers can deal 17 damage once. The seedling pauses after landing, then backs towards its clover bed. The other plants wait their turn. One sword cut interrupts the spring. Two ordinary clean hits defeat a plant.

The adult's burl is about 49 cm off the ground at its centre, with its flowers about 1 m high. The other two plants are 78% and 87% of that size. All three use a single set of procedural meshes with independent skeletons. The same hand joints that curl the fingers locate the striking edges. The clover beds and walking roots follow the local terrain.

Run `node --test game/wildlife/seedling/index.test.js` for the sidesteps, group timing, sword interruption, defeat and neutral behaviour.
