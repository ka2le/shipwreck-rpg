import { exportTree } from './generate.mjs';

// Greenwood hornbeam. Offsets in metres, relative to each crotch. The main
// stem curves away from a lower, heavy fork and ends in a high open fan.
const height = 13;
const relative = stroke => stroke.map(xyz => xyz.map(v => v / height));
const trunk = {
  points: relative([[0,1.35,0],[-.11,2.4,.09],[.11,3.21,.06],[.72,4.1,-.28],
    [.97,5.25,-.61],[.83,6.12,-.53],[1.42,7.53,-.82],[1.49,8.48,-.77],
    [1.18,9.33,-.28],[1.62,10.72,-.18],[1.15,11.44,.17]]),
  taper:.043, shoots:0, foliage:0,
};
const branches = [];
function limb(parent, t, width, shoots, reach, ...points) {
  const id = branches.length+1;
  branches.push({id, parent, t, width, shoots, reach, foliage:shoots ? 1 : 0, points:relative(points), taper:.05});
  return id;
}
const fork = limb(0,.224,1.46,0,1, [-.66,.84,.13],[-1.45,1.63,.37],[-1.95,2.91,.73],
  [-2.7,3.78,1.15],[-3.29,5.22,1.07],[-3.14,6.27,1.18],[-3.77,7.33,1.31]);
const back = limb(0,.287,1.28,8,.78, [-.22,.71,-.68],[-.53,1.43,-1.34],[-.56,2.59,-2.62],
  [-1.12,3.44,-3.18],[-1.47,4.64,-3.13],[-1.96,5.18,-3.76]);
const front = limb(0,.321,1.29,9,.77, [.41,.62,.75],[.69,1.67,1.13],[1.33,2.78,2.24],
  [1.76,3.26,3.04],[1.61,3.57,3.36]);
const east = limb(0,.39,1.39,10,.88, [.79,.71,.14],[1.87,1.45,.46],[2.43,2.52,.38],
  [3.53,3.29,.62],[4.12,3.92,.93]);
limb(fork,.26,1.49,9,1, [-.37,.74,-.64],[-1.54,1.52,-1.19],[-2.08,1.64,-1.38],
  [-3.03,1.97,-1.37],[-3.75,2.79,-1.91]);
limb(fork,.32,1.37,8,1.08, [-.2,.65,.95],[-.83,.94,1.56],[-1.1,1.37,2.39],[-2.23,1.65,3.22],[-2.56,2.24,3.32]);
limb(fork,.41,1.54,10,.95, [.02,1.24,-.46],[-.16,2.45,-1.59],[.17,3.03,-1.99],
  [-.44,4.11,-2.23],[-.2,5.12,-2.73]);
limb(fork,.55,1.42,9,1.2, [-.52,.93,-.33],[-1.46,1.49,-.92],[-2.44,1.52,-1.14],[-3.03,2.31,-1.18]);
limb(fork,.61,1.51,9,1.28, [.26,.92,.6],[.14,1.62,1.14],[.74,2.62,1.64],[.63,3.24,2.01]);
limb(back,.29,1.35,7,1.27, [-.85,.74,-.36],[-1.94,.76,-1.09],[-2.46,1.29,-1.25],[-3.28,1.42,-2.06]);
limb(front,.36,1.28,8,1.25, [-.72,.44,.72],[-1.1,.69,1.81],[-1.79,1.36,2.61],[-2.46,1.49,2.9]);
limb(east,.22,1.63,9,1.17, [.84,.54,-.54],[2.07,.59,-1.05],[2.87,.96,-1.23],[3.57,1.26,-1.86]);
limb(east,.34,1.44,8,1.29, [.43,.71,1],[1.21,.82,1.79],[1.44,1.42,2.33],[2.2,1.77,3.33]);
limb(0,.464,1.37,10,.86, [.14,1.07,-1.08],[.75,1.77,-1.99],[1.62,2.13,-2.55],[2.13,3.16,-3.43],[2.26,4.52,-3.8]);
limb(0,.529,1.48,10,1, [-.79,.99,.43],[-1.37,2.24,.34],[-1.22,3.22,.49],[-1.96,4.35,.96],[-2.16,5.31,1.61]);
limb(0,.578,1.32,9,1.18, [.38,1.11,1.12],[.28,2.19,2.18],[.77,2.9,3.06],[.76,3.3,3.94]);
limb(0,.628,1.37,10,1.13, [.78,.86,-.52],[1.21,1.93,-.81],[1.86,2.51,-1.09],[2.29,3.71,-1.11]);
limb(0,.681,1.54,9,1.32, [-.64,.81,-.57],[-.92,1.93,-.86],[-1.42,2.52,-1.68],[-1.52,3.03,-2.26]);
limb(0,.726,1.6,10,1.42, [.18,.87,.57],[.84,1.89,.81],[1.02,2.61,1.49],[1.53,3.19,1.53]);

await exportTree(new URL('./broadleaf.glb', import.meta.url), {
  maxTriangles:18000, lod:.021, barkSize:768, normalSize:512,
  recipe:{
    species:'European Hornbeam', seed:182, height, radius:.45, branchSketch:{trunk,branches},
    resolution:512, barkResolution:1024, flare:.59, trunkNoise:.18, surfaceRoots:.26,
    bark:'#878782', lichen:.41, weathering:.48, ridges:1.04,
    leaf:'#447932', tips:'#bdd964', density:1.28, leafSize:.143, droop:.17,
    branchCards:'crossed', cardSplits:3, cardLeaves:17, cardFan:1.05, cardDroop:.12,
  },
  transform(model) {
    const [wood, leaves] = model.children.map(m => m.geometry);
    // Keep a consistent blade shape on cards from the longest shoots.
    // Narrow the pair about the printed midrib after transparent gutters
    // have been removed from the atlas.
    const {position:cards, uv} = leaves.attributes;
    for (let i=0; i<cards.count; i+=2) {
      const u = uv.getX(i), v = uv.getX(i+1);
      const axis = (Math.floor(u*2)*.5+.25-u)/(v-u);
      const xyz = cards.array, a = i*3;
      const span = Math.hypot(xyz[a+3]-xyz[a],xyz[a+4]-xyz[a+1],xyz[a+5]-xyz[a+2]);
      const trim = 1-Math.min(.91,.67/span);
      for (let j=a; j<a+3; j++) {
        const d = (xyz[j+3]-xyz[j])*trim;
        xyz[j] += axis*d;
        xyz[j+3] -= (1-axis)*d;
      }
    }

    let high = 0;
    for (const {attributes:{position:p}} of [wood, leaves])
      for (let i=0; i<p.count; i++) high = Math.max(high,p.getY(i));

    // Keep head height and the base unchanged, shaping the open upper crown.
    for (const {attributes:{position:p}} of [wood, leaves]) {
      for (let i=0; i<p.count; i++) {
        const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        const canopy = Math.max(0, (y-3)/(high-3));
        if (canopy) {
          const out = Math.min(1, Math.hypot(x,z)/4);
          const wave = .64*Math.sin(1.27*x+.6*z)*Math.cos(.71*z) - .18*Math.max(x,0);
          const rise = (height-high)*canopy + wave*out*Math.sin(Math.PI*canopy);
          p.setY(i,y+rise);
        }
      }
    }
    // Shallow, twisting ribs in the exposed lower stem.
    const {position:p} = wood.attributes;
    for (let i=0; i<p.count; i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      if (y>3.32) break;
      const a = Math.atan2(z,x);
      const rib = .078*Math.cos(6*a-.74*y)+.037*Math.sin(4*a+.57*y);
      const k = 1+rib*Math.min(1,(3.32-y)/1.4);
      p.setXYZ(i,x*k,y,z*k);
    }
    // Keep TreeGen's smooth lighting across the UV seams of slender limbs.
    // Blend in new normals only at the fluted trunk, joining its wrap edges.
    const {normal} = wood.attributes;
    const original = normal.array.slice();
    wood.computeVertexNormals();
    let sides = 0;
    while (p.getY(sides+1)===0) sides++;
    let start = 0;
    for (; p.getY(start)<3.32; start += sides+1) {
      const i = start+sides;
      const x = normal.getX(start)+normal.getX(i);
      const y = normal.getY(start)+normal.getY(i);
      const z = normal.getZ(start)+normal.getZ(i);
      const length = Math.hypot(x,y,z);
      for (const k of [start,i]) normal.setXYZ(k,x/length,y/length,z/length);
    }
    normal.array.set(original.subarray(start*3),start*3);
  }
});
