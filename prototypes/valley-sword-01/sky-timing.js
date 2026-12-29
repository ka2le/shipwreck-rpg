// Stretch the gaps between storms. The wind, falling wreckage and mole
// still move at their original speed once the cloud arrives.
const spacing=5;
export const openingDelay=3.8*spacing;
export const stormCooldown=52*spacing;
export const firstRaceDelay=random=>random.range(58,84)*spacing;
export const nextRaceDelay=random=>random.range(62,112)*spacing;
