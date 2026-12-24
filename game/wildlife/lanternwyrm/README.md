# Lantern Wyrm

Approach the basking animal on the wet basalt. When the ears spread and the throat shines, wait for the jaws to open wide, then step sideways. The ember follows its original arc. A cut during inflation interrupts it, and the empty throat stays low as the wyrm backs away.

The wound-up animal commits to its aim at 0.625 s and releases at 1.19 s. The moving ember deals 27 damage once. The shoulder is the sword target. Two cuts and the heavy follow-up can kill the wyrm.

## Art and rig

The procedural skin faces local +Z, in metres. The snout and trunk measure about 1.3 m together, with another 2.2 m in the curling tail. The back has 32 joints. The raised shields share the skin weights of the scales beneath them. Planted feet drive the elbows and knees. The hinged jaw carries the gular membrane and its moving patch of light on the basalt. The light is calculated on the slab vertices so it adds no scene-wide light.

The game loads the three checked-in WebP maps. From the repository root, `node game/wildlife/lanternwyrm/bake.mjs` repaints the hide, plate striations, basalt, relief and branching capillaries. Run `node --test game/wildlife/lanternwyrm/index.test.js` for the focused sword and projectile checks.
