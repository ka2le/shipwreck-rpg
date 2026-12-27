# Thorn Prowler

## Full world

At the [den in the gorge](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=cave), approach the bones on the floor. A sentry takes the centre while two adults run up the sides. They circle just out of reach and leap in turns, never more than two at once. Their ears flatten and their crests lift as they crouch. Sidestep once they commit, then turn and cut as the paw comes down. Backing away does not help, because they aim at where you are heading.

The warning lasts 0.68 seconds and the direction locks after 0.5. A heavy cut can interrupt a leap while the animal shrugs off light interruptions. Only a clear path to the player allows a strike. Get 26 m away from the den, or break sight behind the rock for a while, and the pack returns to it. Families of three live around the gorge and families of four farther out. [might.js](../might.js) sets their health and slash by region. Individual injuries and deaths persist when you double back.

## Hostility study

Walk toward the dark wolf between the two stands of briars. When the leafy mane lifts and the ears flatten, step to either side. Cut across the exposed shoulder as the forepaw lands. With hostility off, the wolf stays in cover and watches you.

The prowler fixes its bearing and range 0.29 seconds into a 0.89-second warning. A leap takes 0.56 seconds. A swept test follows the lead paw and two claw tips and can deal 28 damage once per leap. The wolf stays low for 1.28 seconds before retreating. A sword strike interrupts the attack. Two light cuts and a heavy cut can take all 74 HP.

## Model and movement

- `prowler.glb` contains a continuous skin, socketed eyes, articulated jaw and ears, hooked claws, keratin barbs, a raised collar of 99 curled leaves and a three-joint tail. The model has 55,840 triangles and 29 joints. It faces +Z, with +Y up, in metres.
- `rig.js` pins paws to terrain, solves the shoulder and hip chains, moves the collar and animates the face. The strike follows the same paw transform as the visible claws. Distance removes fine hairs, mouth detail and spurs. Phone quality reduces thicket density and detail ranges.
- `brambles.js` fits the shelter and leaf litter to the ground. The canes are cover for the prowler. They allow the player to sidestep through them.
- To regenerate the skin and two 512 px surface maps, run `python -B game/wildlife/thornprowler/sculpt.py` from the project root with NumPy, SciPy, scikit-image, Pillow and fast-simplification installed. The authoring script uses the wreck mole field and glTF writer. The game loads the baked assets through the encounter's `ready` promise.
