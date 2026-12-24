# Claspwood

**Try it in the hostility clearing.** Start facing the Claspwood and turn hostility on with H. Walk straight towards the split in the cinnamon bark for about half a second. Stop on the middle root. It sinks into the soil, loose leaves jump and the two roots beside it lift. Back away before they close, or swing through one of the rising tips. Try walking straight past either side of the tree.

## Encounter

The yew grows at a sheltered bend where a root reaches the trail. The old wood bears weight safely. Sustained pressure on one narrow exposed feeder triggers a contraction. This makes the encounter repeatable while keeping ordinary passes safe. Only player steps are sensed in this study.

- The player must press for 0.2 seconds. The position along the root at that moment sets the reach.
- The warning lasts 0.93 seconds. The roots close over the next 0.255 seconds. A sword hit on either raised root cancels the grab. Cutting a root makes it recoil and leaves the tree alive.
- Each contraction can deal 24 damage once. Contact slows the player for 0.65 seconds. A miss or interruption also costs the tree its strength.
- The tree rests for 11 seconds after lowering its roots. To provoke another strike, step clear and approach again when the tree has recovered. R starts a fresh encounter.

## Model

The old yew has an approximately nine-metre crown, fluted stems and buttresses that follow the ground. It uses metres, Y up. Place the trunk at the site centre with local +Z towards the approach. Allow four metres around the trunk for the feeder roots and litter. The roots share a ring mesh whose moving centre lines also define contact. The two sword targets follow its raised sections. The trunk is a separate obstacle.

The four WebP maps are original procedural assets. Run `python game/wildlife/claspwood/bake.py` with NumPy and Pillow to rebuild them. The browser uses the checked-in maps directly. Construction returns immediately with tinted bark and masked leaves. Await `actor.ready` for the detailed surfaces. If a download fails, its fallback stays visible.

Run `node --test game/wildlife/claspwood/index.test.js` for pressure, retreat, sword and recovery checks with the game's walker and sword.
