import { exportTree } from './generate.mjs';

// The bole and three rising limbs form a vault, with a much older
// shelf of leaves hanging from the lower, west-facing branch.
const height = 17.8;
const stroke = points => points.map(point => point.map(v => v/height));
const trunk = {
  points:stroke([[0,1.42,0],[.06,2.95,-.04],[.18,4.27,-.11],[.11,5.75,-.29],
    [.24,6.84,-.19],[.32,7.88,.12],[.08,9.42,.25],[-.27,10.43,.57],[-.21,11.25,.84],
    [.26,12.58,1.26],[.2,14.18,1.34],[.51,15.9,.65]]),
  taper:.058,
};
const branches = [];
function bough(parent,t,width,shoots,reach,...points) {
  const id = branches.length+1;
  branches.push({id,parent,t,width,shoots,reach,points:stroke(points),taper:.058,foliage:shoots ? 1 : 0});
  return id;
}
const west = bough(0,.307,1.43,0,1, [-.45,1.22,.21],[-.99,2.33,.68],
  [-2.17,3.54,.81],[-3.63,4.35,1.14],[-4.37,4.7,1.41],[-5.48,4.93,2.34]);
const east = bough(0,.371,1.65,0,1, [.66,1.19,.41],[1.32,2.35,.96],
  [1.71,3.77,1.24],[2.25,5.05,1.31],[2.72,6.34,1.65],[3.3,7.36,2.39],[3.54,8.34,2.52]);
const rear = bough(0,.421,1.57,0,1, [-.47,1.29,-.42],[-.61,2.39,-1.43],
  [-.82,3.41,-2.14],[-1.28,5.03,-2.38],[-1.22,6.55,-2.74],[-1.44,7.79,-2.31]);

// Each fork is drawn in metres from its parent axis. Leave an opening
// under the older limbs before the crown fills in with younger shoots.
bough(west,.34,1.34,9,1.18, [-.76,.91,-.76],[-1.73,1.38,-1.54],[-2.64,1.59,-1.89],[-3.51,1.87,-2.76]);
bough(west,.44,1.32,8,1.23, [-.38,.66,.82],[-.95,1.13,1.64],[-1.24,1.23,2.74],[-1.8,1.45,3.4]);
bough(west,.51,1.43,9,1.33, [-.64,.77,.17],[-1.51,1.08,-.13],[-2.72,1.2,-.18],[-3.51,1.65,-.52]);
bough(west,.61,1.62,8,1.12, [-.21,1,.41],[-.67,1.92,.56],[-.95,2.59,1.24],[-1.54,3.25,1.63]);
bough(east,.22,1.18,9,1.02, [.63,.98,-.53],[1.59,1.56,-1.01],[3.01,2.08,-1.62],[4.43,2.28,-2.42]);
bough(east,.31,1.47,10,1.01, [.31,.81,.82],[.55,1.42,1.87],[.32,1.57,2.97],[-.53,1.99,3.84]);
bough(east,.39,1.48,9,1.18, [.69,.9,.51],[1.63,1.11,1.08],[2.69,1.26,1.75],[3.79,1.68,1.82]);
bough(east,.55,1.42,9,1.28, [.3,1.08,.88],[.19,1.87,1.67],[.42,2.77,2.73],[.33,3.46,3.12]);
bough(east,.64,1.66,8,1.31, [.93,.63,-.52],[1.68,1.51,-.66],[2.19,2.53,-.42],[2.6,3.18,-.34]);
bough(rear,.21,1.41,9,1.06, [.11,.8,-1.03],[1.02,1.44,-2.11],[1.83,1.53,-3.39],[1.93,1.84,-4.42]);
bough(rear,.32,1.54,10,1.21, [-.85,.78,-.76],[-1.87,1.35,-1.27],[-2.38,1.99,-2.32],[-3.48,2.26,-3.1]);
bough(rear,.56,1.55,10,1.18, [-.1,.78,-1.03],[-.6,1.48,-1.65],[-.58,2.8,-2.46],[-.23,3.63,-3.29]);
bough(rear,.71,1.56,10,1.31, [.82,.88,-.35],[1.3,1.75,-1.17],[2.28,2.41,-1.44],[2.92,2.97,-1.54]);
bough(0,.498,1.26,11,.96, [-.41,1.26,.79],[-.71,2.22,1.85],[-1.51,2.81,3.14],[-2.69,3.4,4.6]);
bough(0,.537,1.25,9,1.03, [1.36,1.31,-.52],[1.95,2.51,-1.87],[2.89,3.23,-2.6],[3.79,4.32,-3.54]);
bough(0,.573,1.32,11,.99, [-1.13,1.27,-.51],[-2.29,1.97,-.65],[-3.63,2.57,-1.04],[-5.11,3.54,-1.39]);
bough(0,.648,1.41,9,1.02, [-.82,1.2,.73],[-1.97,2.06,1.39],[-2.83,3.54,1.92],[-3.47,4.48,2.78]);
bough(0,.693,1.53,11,1.2, [.89,1.37,-.61],[2.17,2.38,-.99],[2.98,3.33,-2.01],[3.49,4.35,-2.17]);
bough(0,.735,1.73,10,1.32, [-.77,1.24,-.56],[-1.6,2.6,-1.6],[-2.73,3.28,-2.48],[-3.54,4.15,-3.18]);
bough(0,.77,1.68,10,1.42, [-.51,1.08,.83],[-.91,2.17,2.23],[-.23,2.92,2.95],[-.41,3.62,3.87]);
bough(0,.807,1.72,11,1.4, [-.79,.93,-.33],[-1.1,2.08,-.22],[-2.15,3.12,-.58],[-2.31,3.71,-.82]);
bough(0,.854,1.79,11,1.58, [.79,1.17,-.25],[1.03,1.87,-.57],[1.34,2.59,-1.04],[1.92,3.07,-1.63]);

await exportTree(new URL('./beech.glb', import.meta.url), {
  maxTriangles:18000, lod:.0182, barkSize:768, normalSize:512, skirt:.78,
  recipe: {
    species:'European Beech', seed:179, height, radius:.59, branchSketch:{trunk,branches},
    resolution:512, barkResolution:1024, baseRoots:'off', surfaceRoots:0, flare:.2, trunkNoise:.085,
    bark:'#7a7a78', lichen:.32, weathering:.54, ridges:.34,
    branchCards:'crossed', leafSize:.137, density:1.28,
    leaf:'#27552d', tips:'#bd853d', cardFan:.92, cardLeaves:17, cardSplits:3, cardDroop:.12,
  },
  transform(model) {
    const [wood, leaves] = model.children.map(mesh=>mesh.geometry);
    const {position:p,normal,color} = wood.attributes;
    const clamp = t=>Math.max(0,Math.min(1,t));
    const smooth = t=>clamp(t)**2*(3-2*clamp(t));
    // The fluted roots are part of the bole, with the angular profile
    // of each rib widening into a distinct, softly rounded toe.
    let sides = 0;
    while (p.getY(sides+1)===0) sides++;
    let end = 0;
    while(p.getY(end)<4.4) {
      const i=end++, x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const a=Math.atan2(z,x);
      const side=a+.185*Math.sin(1.47*y-.6)+.081*Math.sin(2*a+.55*y);
      const flute=(.5+.5*Math.cos(5*side))**1.55;
      const push=.53+.36*Math.sin(2*a-.5)+.22*Math.cos(3*a+.6);
      const root=flute*(.36+.38*push)*Math.exp(-2.26*y);
      const r=.577-.017*y+.151*Math.exp(-1.74*y)
        +root+.031*Math.sin(5*side+.74)*Math.exp(-.4*y)+.014*Math.cos(3*a+.66*y);
      const blend=smooth((4.4-y)/2.5);
      const angle=a-.114*Math.sin(5*side)*Math.exp(-1.04*y)*blend;
      const tone=.95-.29*Math.exp(-1.55*y)*(1-.76*flute);
      p.setXYZ(i,x*(1-blend)+blend*r*Math.cos(angle),y,z*(1-blend)+blend*r*Math.sin(angle));
      color.setXYZ(i,color.getX(i)*tone,color.getY(i)*tone,color.getZ(i)*tone);
    }
    // Keep the normal shared across the UV seam. The upper branches
    // retain TreeGen's shading on the reduced grids.
    const original=normal.array.slice();
    wood.computeVertexNormals();
    for(let i=0;i<end;i+=sides+1) {
      const j=i+sides;
      const x=normal.getX(i)+normal.getX(j), y=normal.getY(i)+normal.getY(j), z=normal.getZ(i)+normal.getZ(j);
      const length=Math.hypot(x,y,z);
      for(const k of [i,j]) normal.setXYZ(k,x/length,y/length,z/length);
    }
    normal.array.set(original.subarray(end*3),end*3);

    // Keep the leaf blades in proportion regardless of the shoot length.
    const {position:cards, uv} = leaves.attributes;
    const gap=(a,b)=>Math.hypot(cards.getX(a)-cards.getX(b),
      cards.getY(a)-cards.getY(b), cards.getZ(a)-cards.getZ(b));
    for(let i=0;i<cards.count;i+=4) {
      const ratio=gap(i,i+2)*.678/gap(i,i+1);
      const u=uv.getX(i), v=uv.getX(i+1);
      const shift=(.25+.5*Math.floor(2*u)-u)/(v-u);
      for (const edge of [i,i+2]) for(let k=3*edge;k<3*edge+3;k++) {
        const d=(cards.array[k+3]-cards.array[k])*(1-Math.min(.94,ratio));
        cards.array[k]+=d*shift;
        cards.array[k+3]-=d*(1-shift);
      }
    }

    // Copper-coloured new growth on the youngest blades of the sprays.
    const {data,width,height:size}=model.maps.leaf.albedo.image;
    const copper=[0,.78,.02,.28];
    for(let y=0;y<size;y++) for(let x=0;x<width;x++) {
      const i=4*(x+y*width), tile=(x>=width/2?1:0)+(y>=size/2?2:0);
      if(!tile || !data[i+3]) continue;
      const tint=smooth(((y*2/size)%1-.55)*2.8)*copper[tile];
      data[i]=Math.min(255,Math.round(data[i]*(1+.87*tint)));
      data[i+1]=Math.round(data[i+1]*(1-.27*tint));
      data[i+2]=Math.round(data[i+2]*(1-.18*tint));
    }

    // Gather the upper boughs into a dome and preserve open sky beneath.
    let high=0;
    for(const points of [p,cards]) {
      for(let i=0;i<points.count;i++) {
        const x=points.getX(i), y=points.getY(i), z=points.getZ(i);
        const r=Math.hypot(x,z), shoulder=smooth((y-10)/6);
        const lift=1.14*Math.sin(.58*x-.4*z)*Math.cos(.53*z)*smooth((y-5)/4);
        const taper=(1-.114*shoulder)*Math.pow(1+(r/7.23)**10,-.1);
        const h=y+lift-1.16*shoulder*(r/6)**2;
        points.setXYZ(i,x*taper,h,z*taper);
        high=Math.max(high,h);
      }
    }
    for(const points of [p,cards]) for(let i=0;i<points.count;i++) {
      const y=points.getY(i);
      points.setY(i,y+(height-high)*Math.max(0,(y-6)/(high-6)));
    }
  }
});
