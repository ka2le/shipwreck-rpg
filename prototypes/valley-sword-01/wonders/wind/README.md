# Wind crossings

In [Full world](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/) look for leaves and petals circling just above the ground. Walk into the space between them. The air rises, banks and sways. You can stop, look down, jump or walk back. If you miss a bend over open air, the current catches you. Release the movement key or change direction to set out again.

| Approach | Banks in world metres | Which way to walk |
| --- | --- | --- |
| [Fern gorge](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=wind-gorge) | (−90, −136) to (−94, −174) | From the near end of the fallen log head uphill toward the rising waterfall. Follow the wind right, then left high above the pool. The opposite bank leads down to the fern path west of the cave. |
| [West lake](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=wind-lake) | (−62, −480) to (−50, −640) | From the beach east of the whale bones, follow the long curve out over the water. Land on the strand below the seasonal oak. Look for patrolling animals before heading inland. |
| [Hot springs](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?start=wind-springs) | (130, −1104) to (181, −1098) | Leave the hot springs toward the snowy riverbank. Bend left across the water to the cedars, then head downhill toward the hidden trees. |

The [travel study](https://ka2le.github.io/shipwreck-rpg/prototypes/valley-sword-01/?travel&start=wind-gorge) opens the same crossings. Press **T** and type **wind** to choose a bank. The [earlier gorge study](../../../wind-walk-02/README.md) remains a separate walk.

The visible leaves, the marks made by each foot and the player's footing all read the same moving section in [current.js](current.js). Only the nearest crossing within view needs a draw. Changing the graphics detail while in the air puts the walker on the closer bank.
