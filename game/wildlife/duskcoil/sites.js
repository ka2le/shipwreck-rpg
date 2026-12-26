// Start on dry ground near a trail. Face along it to give the first bend
// of the hunt room to develop before the snake crosses into the undergrowth.
const crossings = [
  ['beck',       68,  -223,  -.31],
  ['fern',      -88,  -248,   .17],
  ['meadow',     14,  -301,  1.41],
  ['shore',     215,  -499,  -.56],
  ['oak',      -352,  -499,  1.17],
  ['hollow',   -345,  -733,  1.08],
  ['reeds',     131,  -764,  -.16],
  ['heath',     446,  -765,  -.23],
  ['rimstone',  296,  -640, -1.57],
  ['river',     130,  -884,  -.31],
  ['whiteback',-430,  -919,  -.25],
  ['snow',     -158, -1219, -1.07],
  ['winter',    218,  -413,  -.02],
  ['springs',    80, -1117, -1.47]
];

export function duskcoilSites(habitat) {
  return crossings.map(([name,x,z,yaw]) => ({
    ...habitat('duskcoil',x,z,yaw,Math.abs(733*x+131*z)),
    id:'duskcoil-'+name
  }));
}
