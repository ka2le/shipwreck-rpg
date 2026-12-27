import { exportTree } from './generate.mjs';

// The Elder's living face looks back up the path to the grove (+Z).
// Draw the principal limbs in metres and let TreeGen grow their laterals.
// Heights are measured from the joint on top of the walk-through trunk.
const height = 43;
const relative = xyz => xyz.map(v => v / height);
const trunk = {
  width: 1.5, taper: .045, shoots: 0,
  points: [[0, 3, 0], [.65, 9.5, -.2], [.18, 15, .55], [1.62, 24, .93],
    [1.1, 30, 2.2], [.4, 34, 3.4], [-1.42, 40, 4], [-1.71, height, 5]].map(relative),
};
const branches = [];
// The shoots around a lost leader die back. Leave a few hooked fingers
// climbing above the bare side, between the shelves of live foliage.
function limb(y, x, rise, z, bend, width, shoots, reach=1, live=true) {
  const span = Math.hypot(x, z);
  const hand = (t, h, arc) => relative([x*t - z*arc/span, h, z*t + x*arc/span]);
  const points = [
    hand(.24, rise*.42, bend*.18),
    hand(.44, rise*.75, bend*.61),
    hand(.64, rise*.82 + .25*bend, bend),
    hand(.79, rise*.78, bend*.45),
    hand(.91, rise*.87 - .19*bend, bend*.34),
    hand(1, rise, 0),
  ];
  branches.push({ id: branches.length+1, t:y/height, width, taper:live ? .083 : .22,
    points, shoots, reach, foliage:live ? 1 : 0 });
}
limb(3.1,-21,5.1, 5.5,-2.8,1.93,10,1.08);
limb(4.5,18.3,4.2, 4.6,2.1,2.09,11,1.1);
limb(5.1,-5.7,3.8,18.1,2.6,1.92,9);
limb(6.6, 9.8,3.9,14.4,-1.7,1.77,9);
limb(6.2,-7.2,2.6,-11.6,1.75,2.1,4,.83,false);
limb(7.5,12,4.5,-12.5,-2.25,1.6,4,.70,false);
limb(10.2,-12,6.6,13,-1.8,1.88,10,1.17);
limb(11.9,17.4,6.1,-5.1,-2.3,1.94,12);
limb(12.4,-16.3,4.9,-6,-2.4,1.81,10);
limb(13.6, 7.6,3.3,14.4,2.5,1.8,10,1.17);
limb(15.7,-1.9,4.7,-9.6,1.58,2,4,.92,false);
limb(16.2,11.7,4.2,8.4,2.2,1.97,10,1.13);
limb(18.5,-14.5,6.4,3.1,2.35,1.73,11,1.15);
limb(20.3,8.2,7,-10.3,1.9,1.69,9,1.02);
limb(21.3,-4.2,6.1,12,-2.2,1.79,11,1.21);
limb(22.8,14.4,4.4,5,1.5,1.87,10,1.17);
limb(24,-9.5,5.3,-6.2,2.4,1.81,9,1.03);
limb(27.5,3.1,6.1,9.3,-1.2,1.72,10,1.3);
limb(29.3,-9.2,6.3,5.5,1.8,1.94,9,1.29);
limb(30.2,6.1,6.9,-5.4,1.8,1.96,9,1.19);
limb(32.4,-5.4,5.6,-6.2,-1.5,1.64,8,1.32);
limb(34.1,6.7,5.7,4.2,1.07,1.72,8,1.25);
limb(36.5,-6.1,4.3,3.3,1.17,1.55,9,1.52);
limb(38.1,1.65,4.1,-3.6,-1.26,1.34,9,1.57);

// Older wind-broken limbs fork on the exposed side of the tree.
function spur(parent,t,width,...points) {
  branches.push({ id: branches.length+1, parent, t, width, taper:.14,
    points: points.map(relative), shoots:0, foliage:0 });
}
spur(5,.58,2.1, [-2,.45,-2],[-4,.36,-3.3],[-5.7,1.4,-5.7]);
spur(5,.81,2.6, [.5,1.4,-1.7],[.3,1.9,-2.6],[1.8,3.8,-3.4],[2.5,4.1,-3.8]);
spur(6,.48,2.2, [-.5,.9,-2],[-2,1.4,-4.5],[-2.2,1.25,-6],[-1.9,1.6,-7.2]);
spur(6,.71,2.1, [1.4,.4,-1.5],[1.65,1.4,-2.9],[1.5,3.3,-4.2]);
spur(11,.57,1.9, [-1.4,1,-1.9],[-3.4,1.5,-2.4],[-5.5,1.4,-3.8]);
spur(11,.65,2.5, [1.8,.6,-1.3],[2.9,1.38,-2.5],[3.6,2.9,-3.2],[3.5,4.2,-4]);

await exportTree(new URL('./elder.glb', import.meta.url), {
  lod: .02936, skirt: false, maxTriangles: 32000, barkSize: 512, normalSize: 512,
  recipe: {
    species: 'English Oak', seed: 78247, height:13, radius:3.75/1.5*13/height,
    branchSketch:{ trunk, branches }, baseRoots:'off', surfaceRoots:0, flare:0, trunkNoise:.2,
    bark:'#775f48', barkScale:.69, barkResolution:512, ridges:1.45, lichen:.48, weathering:.84,
    leaf:'#426739', tips:'#bdca65', density: 1.35, leafSize:.131, droop:.2,
    branchCards:'crossed', cardSplits:3, cardLeaves:21, cardFan:.97, cardDroop:.12,
  },
  transform(model) {
    // Grow the branch atlas at oak scale. Then restore the full span,
    // compressing only the outermost sprays to keep the valley sightline.
    const [wood, leaves] = model.children.map(m => m.geometry);
    const trunk = wood.attributes.position;
    let sides = 0, high = 0;
    while (trunk.getY(sides+1) === 0) sides++;
    for (const g of [wood, leaves]) {
      const p = g.attributes.position;
      for (let i=0; i<p.count; i++) high = Math.max(high, p.getY(i));
    }

    // Gently gather the outlying fronds into four uneven shelves. The
    // opening above the hollow stays clear of the lowest branch sprays.
    for (const g of [wood, leaves]) {
      const p = g.attributes.position;
      for (let i=0; i<p.count; i++) {
        const x = p.getX(i)*height/13, z = p.getZ(i)*height/13;
        const r = Math.hypot(x,z), y = p.getY(i)*46/high;
        const tier = Math.min(1, Math.max(0, (r-5)/8));
        const bunch = .74*tier*Math.sin((y-8.5-.07*x)*.659)*Math.min(1, (46-y)/4, y/5);
        const scale = r>20 ? (20+7.5*Math.tanh((r-20)/7.5))/r : 1;
        const lift = Math.max(0, 2.1-y*.42)*Math.min(1, Math.max(0, (r-4.8)/3.7));
        p.setXYZ(i, x*scale, y-bunch+lift, z*scale);
      }
    }

    // Exact socket at the top of the original walk-through trunk (31 m).
    for (let i=0; i<=sides; i++) {
      const angle = -Math.PI*2*i/sides;
      trunk.setXYZ(i, 3.75*Math.cos(angle), 0, 3.75*Math.sin(angle));
    }
    wood.computeVertexNormals();
    const l = leaves.attributes.position;
    for (let i=0; i<l.count; i++) {
      const y = l.getY(i);
      if (y<3) l.setY(i, .75+.75*y);
    }
  }
});
