# Glassbrood · Guarding the spring

Can you spot the mineral-coated egg among the ochre pebbles before the adult turns to defend it?

Watch the animal tip the egg with its snout. With hostility enabled, step inside 3.63 m. The head lifts and the throat stretches. As soon as turquoise spit shows at the lips, sidestep and cut across the shoulder. An early cut can interrupt the warning. A launched glob flies independently and deals 21 damage on contact. Back beyond 4.21 m during the warning and the parent lets you leave.

## Model and movement

The procedural skin in `body.js` faces +Z, with +Y up, in metres. The trunk continues from the tip of the tail through the skull. The feet alternate in diagonal pairs and land ahead of the chest as the animal turns. A distant skin replaces the close model beyond 11 m on phones and 16 m on the other tiers.

`clutch.js` places the three animated hatchlings inside amber membranes. A translucent front surface over a warm backing gives the chambers depth without rendering the valley twice. The spring in `spring.js` follows the terrain under the feet. Its steam, water and loose stone illustrate the nesting habitat. Transport to winter remains outside this encounter.

The four WebP maps are ready for use. To regenerate them, install NumPy and Pillow and run `python -B game/wildlife/glassbrood/bake.py` from the project root. Run `node --test game/wildlife/glassbrood/index.test.js` to check the timing with the walking and sword systems.
