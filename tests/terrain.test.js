import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance,startPose} from '../shared/walk.js';
import {makeTerrain} from '../prototypes/valley-01/terrain.js';
import {Boughs,FlexField} from '../prototypes/valley-01/interaction.js';
import {Noise} from '../prototypes/valley-01/util.js';
import {SPAWN, HEROES} from '../prototypes/valley-01/layout.js';

const world={...makeTerrain(Noise(17653)), spawn:SPAWN};
test('the first ten metres can be walked directly without clipping into a solid',()=>{
  const pose=startPose(world);
  for(let i=0;i<200;i++){
    advance(pose,world,0,1,1/60);
    assert.ok(!world.blocked(pose.x,pose.z));
    assert.ok(Math.abs(pose.y-world.height(pose.x,pose.z)-1.62)<.2);
  }
  assert.ok(pose.z<SPAWN.z-10);
});
test('the large trees push the player clear of their trunks',()=>{
  for(const tree of HEROES){
    const p=world.constrain(tree.x,tree.z,SPAWN.x,SPAWN.z);
    assert.ok(Math.hypot(p.x-tree.x,p.z-tree.z)>tree.R);
  }
});
test('wandering around the grove cannot fall off the valley edge',()=>{
  for(const x of [-100,0,100])for(const z of [-100,0,100]){
    const p=world.constrain(x,z,SPAWN.x,SPAWN.z);
    assert.ok(Math.abs(p.x)<16&&Math.abs(p.z)<20);
    assert.ok(Number.isFinite(world.height(p.x,p.z)));
  }
});

test('only the two branches across the opening walk yield to the body, then relax',()=>{
  for(const rate of [15,30,60]){
    const boughs=new Boughs(world),peak=[0,0,0];
    for(let i=0;i<8*rate;i++){
      const time=i/rate, d=Math.min(time*3.25,10);
      boughs.update(time,1/rate,SPAWN.x-Math.sin(SPAWN.yaw)*d,SPAWN.z-Math.cos(SPAWN.yaw)*d);
      boughs.state.forEach((s,j)=>peak[j]=Math.max(peak[j],Math.abs(s.yaw)));
    }
    assert.ok(peak[0]>.6 && peak[1]>.3 && peak[2]<.08);
    assert.ok(boughs.state.every(s=>Math.abs(s.yaw)<.07));
  }
});
test('ground foliage displacement at the starting point recovers after leaving',()=>{
  const f=new FlexField(), x=SPAWN.x,z=SPAWN.z;
  const k=Math.floor((z-f.z0)/f.c)*f.w+Math.floor((x-f.x0)/f.c);
  const displaced=()=>Math.hypot(f.dx[k],f.dz[k]);
  for(let n=0;n<45;n++) f.update(1/60,x,z);
  assert.ok(displaced()>.1);
  for(let n=0;n<300;n++) f.update(1/60,x,z-3);
  assert.ok(displaced()<.015);
  f.texture.dispose();
});
