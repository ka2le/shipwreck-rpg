import * as T from 'three';
import { Geo, Rand, TAU, clamp, curve, lerp, place, smooth } from '../valley-01/util.js';
import { blade } from '../valley-01/foliage.js';

const profile = curve([
  [-80,-4],[-28,13],[-20,19],[-16,18],[-13,11],[-9,6],[-4,6.6],
  [0,8.2],[2,10.4],[5,11],[10,12],[13,11.2],[21,6.45],[30,1.3],[35,0],[56,-2]
]);
const trail = z => .6*Math.sin(z*.39) + .25*Math.sin(z*.76);

// The crest travels furthest. The foot of the hill and the distant forest
// stay still, giving the eye fixed points of reference for the movement.
export function lift(x,z) {
  const hill = smooth(33,14,z) * smooth(-26,-13,z);
  return hill * smooth(24,7,Math.abs(x)) * (1.45 + 2.45*smooth(-2,12,z));
}

export function hillside(scene,noise,mats,Q,trees) {
  const r = Rand(3223), obstacles = [], movers = [];
  const height = (x,z) => {
    const side = Math.abs(x-trail(z)), rim = smooth(2,14,side);
    const valley = -4 + 19*noise.fbm(x*.019,z*.023) + 2*noise.fbm(x*.095,z*.09);
    const bank = smooth(3,-7,z) * smooth(-19,-11,z) * smooth(3,10,side);
    const spine = profile(z) + bank*5.2 + rim*(1.9+3.4*noise.fbm(x*.15,z*.1))
      + (.15+smooth(1,5,side)*.68)*noise.fbm(x*.44,z*.34);
    return lerp(spine,valley,Math.max(smooth(12,30,side),smooth(38,60,Math.abs(z))));
  };
  // Concentrate the grid around the path, then let it run out into the valley.
  const axis = (center,extent,steps) => Array.from({length:steps*2+1},(_,i)=>{
    const t = (i-steps)/steps;
    return center + extent*t + 190*t**13;
  });
  const steps=Q.name==='high'?70:47;
  const xs = axis(0,23,steps), zs = axis(11,40,Math.round(steps*1.72)).reverse();
  const ground = new Geo({aGround:4}), points = [], scales = [];
  for (const z of zs) for (const x of xs) {
    points.push(x,height(x,z),z);
    scales.push(lift(x,z));
  }
  ground.surface(zs.length,xs.length,points,false,()=>[0,0],(i,j)=>{
    const x=xs[j], z=zs[i];
    const grain = noise.fbm(x*.85,z*.64);
    const path = smooth(2.2,.35,Math.abs(x-trail(z))+grain)*smooth(1,6,z);
    return [[path,.05,.79-.64*path+grain*.39,1.25+.32*grain]];
  });
  const floor = new T.Mesh(ground.build(),mats.ground);
  floor.receiveShadow = true;
  scene.add(floor);
  const {position,normal} = floor.geometry.attributes;
  const baseNormals = normal.array.slice(), gradient = [];
  for(const z of zs) for(const x of xs) {
    gradient.push((lift(x+.1,z)-lift(x-.1,z))*5,(lift(x,z+.1)-lift(x,z-.1))*5);
  }
  movers.push(breath=>{
    for(let i=0;i<position.count;i++) {
      position.setY(i,points[3*i+1]+scales[i]*breath);
      const ny = baseNormals[i*3+1];
      normal.setXYZ(i,baseNormals[3*i]-ny*gradient[i*2]*breath,ny,
        baseNormals[3*i+2]-ny*gradient[i*2+1]*breath);
    }
    position.needsUpdate=normal.needsUpdate=true;
  });

  function plantBatch(geometry,material,spots) {
    const batch = new T.InstancedMesh(geometry,material,spots.length);
    batch.receiveShadow = true;
    spots.forEach(({m},i)=>batch.setMatrixAt(i,m));
    batch.computeBoundingSphere();
    batch.boundingSphere.radius+=4;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    movers.push(breath=>{
      spots.forEach(({m,swell},i)=>{
        batch.instanceMatrix.array[i*16+13]=m.elements[13]+swell*breath;
      });
      batch.instanceMatrix.needsUpdate=true;
    });
    scene.add(batch);
  }
  // Keep the plants behind the walker out of the draw list.
  function plant(geometry,material,spots) {
    const groups = new Map();
    for (const spot of spots) {
      const {elements} = spot.m;
      const key = Math.floor(elements[12]/12)+':'+Math.floor(elements[14]/10);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(spot);
    }
    for (const group of groups.values())plantBatch(geometry,material,group);
  }
  const spot = (x,z,yaw,s,offset,sy=s,sz=s) => ({
    m:place(x,height(x,z)+offset,z,yaw,s,null,0,sy,sz),swell:lift(x,z)
  });
  const grove = {
    birch:[[-3.9,27,.88],[5.3,25,.89],[3.4,18,.68],[-3.2,12,.84],
      [5.8,8,.95],[-9,4,.85],[10,-6,.62],[-8,-19,.72],[3,-20,.58]],
    alder:[[-8,33,.93],[-7.6,21,.97],[9,16,.91],[-13,-7,.83],[11,-17,.95]],
    fir:[[7.6,33,.91],[10,29,.92],[-13,28,1.39],[-13,13,1.08],[14,6,1.2],
      [-11,-16,1.06],[15,-14,1.4],[-4,-23,.87],[11,-23,.96]]
  };
  // Only the roots follow the soil. Every trunk leans at the same instant,
  // while the fern tips and grasses are still in the surrounding air.
  for (const [family,list] of Object.entries(grove)) {
    const trunk = new T.Group();
    for(const part of ['Bark','Leaves']) {
      const {geometry,material} = trees[family].getObjectByName(part);
      const leaf = part==='Leaves';
      const mat = new T.MeshLambertMaterial({
        map:material.map,vertexColors:true,alphaTest:leaf?.31:0,
        side:leaf?T.DoubleSide:T.FrontSide, normalMap:leaf?null:material.normalMap
      });
      if(leaf) mat.color.setRGB(family==='birch'?1.91:.84,1.18,.78);
      const mesh=new T.Mesh(geometry,mat);
      mesh.castShadow=mesh.receiveShadow=true;
      trunk.add(mesh);
    }
    for(const [x,z,k] of list) {
      obstacles.push({x,z,radius:.28+.25*k});
      const tree=trunk.clone();
      const base=height(x,z)-(z<0?.62:.18), rise=lift(x,z);
      tree.position.set(x,base,z);
      tree.scale.setScalar(k);
      tree.rotation.set(0,r()*TAU,0,'ZXY');
      scene.add(tree);
      movers.push(breath=>{
        tree.position.y=base+rise*breath;
        tree.rotation.z=.042-.112*breath;
      });
    }
  }

  const stones = [];
  for(let i=0;i<1000;i++) {
    const x=r.range(-13,13),z=r.range(1.3,38);
    const size = r.range(.06,.53)*smooth(.5,5,Math.abs(x-trail(z)))+.035;
    stones.push(spot(x,z,r()*TAU,size,-size*.19,size*.81,size*1.14));
  }
  for(const sign of [-1,1]) {
    for(let z=-10;z<42;z+=r.range(1,3)) {
      const x=sign*r.range(8.7,12.7),scale=r.range(1,2.4);
      stones.push(spot(x,z,r()*TAU,scale,-.3,scale*r.range(.8,2),scale*1.55));
      obstacles.push({x,z,radius:scale*1.24});
    }
  }
  const stone = new T.IcosahedronGeometry(1,1);
  const p = stone.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), s=1+noise.n3(3*x,3*y,3*z)*.27;
    p.setXYZ(i,x*s,y*s,z*s);
  }
  stone.computeVertexNormals();
  plant(stone,mats.rock,stones);

  const fern = new Geo({aFx:4});
  for(let i=0;i<8;i++) {
    blade(fern,i%2?'frondA':'frondB',{yaw:i*TAU/8,L:r.range(.55,.95),
      W:.32,p0:r.range(1.1,1.62),curl:r.range(1.1,2.4),rows:4,fold:-.07,rnd:r()});
  }
  const grass = new Geo({aFx:4,aCol:3});
  for(let i=0;i<12;i++) {
    const a=TAU*r(), h=r.range(.13,.41), x=Math.sin(a)*.18, z=Math.cos(a)*.18;
    const k=grass.count, tip = i%4?[.14,.28,.05]:[.42,.37,.09];
    for(const [t,w] of [[0,-.021],[0,.021],[.63,-.012],[.63,.012],[1,0]]) {
      grass.v(x*(1+t*t)+w*Math.cos(a),h*t,z*(1+t*t)-w*Math.sin(a),-x,1,-z,0,0,
        [0,r(),.4+.6*t,0],tip.map(c=>c*(.21+.79*t)));
    }
    grass.tri(k,k+1,k+2);grass.tri(k+2,k+1,k+3);grass.tri(k+2,k+3,k+4);
  }
  for(const [g,mat,n] of [[fern,mats.fern,Q.ferns],[grass,mats.grass,Q.grass]]) {
    const spots = [];
    for(let i=0;i<n;i++) {
      const x=r.range(-11,11),z=r.range(1,38);
      if(Math.abs(x-trail(z))<r.range(.73,1.77)) continue;
      spots.push(spot(x,z,r()*TAU,r.range(.52,1.47),-.064));
    }
    // Broken drifts of vegetation continue down into the hollow and up the
    // other side, interrupting the outline of the face at its edges.
    for(let i=0;i<n*.79;i++) {
      const x=r.range(-13,13),z=r.range(-18,.9);
      if(Math.abs(x)<6 && z<-9 && z>-14)continue;
      if(noise.n2(.28*x,.27*z)<-.22)continue;
      spots.push(spot(x,z,r()*TAU,r.range(.77,1.9),-.094));
    }
    plant(g.build(),mat,spots);
  }

  return {
    height,valleyX:()=>0,
    move(breath){for(const update of movers)update(breath);},
    constrain(x,z) {
      for(const tree of obstacles) {
        const dx=x-tree.x, dz=z-tree.z, d=Math.hypot(dx,dz);
        if(d>0 && d<tree.radius) {
          x=tree.x+dx/d*tree.radius;
          z=tree.z+dz/d*tree.radius;
        }
      }
      x=clamp(x,-8,8);
      return {x,z:clamp(z,2.45+.018*x*x,38)};
    }
  };
}
