import test from 'node:test';
import assert from 'node:assert/strict';
import { startPose } from '../../../../shared/walk.js';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { lowerTerrain } from '../../environment/terrain.js';
import { finish } from '../../environment/valley/land.js';
import { openValley } from '../../environment/valley/roam.js';
import { clearings } from '../../routes.js';
import { createFooting, EYE } from '../../footing.js';
import { sites } from './place.js';
import { walkWind } from './current.js';

const noise=Noise(17653);
const beds={clearings:clearings.concat(sites.flatMap(s=>s.clearings))};
const world=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{beds,rising:true,breaker:true}));
world.height=world.terrain.height;

function walk(site,reduced=false) {
  const p={...startPose(world,site.start),hp:100};
  const wind=walkWind({world,reduced}), c=wind.paths.find(path=>path.id===site.id);
  const footing=createFooting({world,targets:[],obstacles:[],bruise:()=>assert.fail('fall damage')});
  const state=()=>wind.report(p);
  function step(side=0,forward=0) {
    const dt=1/30;
    if(wind.move(p,side,forward,dt,false,!reduced)) footing.release();
    else footing.move(p,side,forward,dt,false,!reduced);
    wind.update(dt);
  }
  // Keep the camera fixed and steer with the ordinary movement axes.
  function follow(distance) {
    const dir=Math.sign(distance-c.along(p));
    for(let i=0;dir*(distance-c.along(p))>0;i++) {
      assert.ok(i<1800,'stuck on '+site.id);
      const ahead=c.along(p)+dir*1.1;
      const side=c.section(ahead,wind.time).center-c.across(p);
      step(Math.min(1,Math.max(-1,side)),dir);
      assert.ok(!state()?.fall,'unexpected fall at '+c.along(p));
    }
    for(let i=0;i<18;i++) step();
  }
  return {p,c,step,follow,state,wind,footing};
}

for(const site of sites) {
  test(site.id+' joins two dry, walkable banks in both directions',()=>{
    for(const reduced of [false,true]) {
      const {p,c,step,follow,state,wind,footing}=walk(site,reduced);
      if(reduced) wind.update(4);
      follow(c.span/2);
      assert.equal(state().id,site.id);
      assert.equal(p.steady,false);
      const d=c.along(p), heights=[];
      for(let i=0;i<320;i++) { step(); heights.push(p.y); }
      assert.ok(Math.abs(c.along(p)-d)<.005);
      assert.equal(p.yaw,site.start.yaw);
      const lift=Math.max(...heights)-Math.min(...heights);
      assert.ok(reduced ? lift<1 : lift>3);
      assert.ok(Math.min(...heights)-EYE>world.loose.level(p.x,p.z)+1);
      follow(c.span+2);
      assert.equal(state(),null);
      assert.equal(footing.state().mode,'walk');
      assert.ok(p.steady);
      follow(-2);
      assert.equal(state(),null);
      assert.equal(footing.state().mode,'walk');
      assert.ok(p.steady);
    }
  });

  test(site.id+' allows a jump, a step off and a safe return without repeated falls',()=>{
    const {p,c,step,follow,state,wind}=walk(site);
    follow(c.span/2);
    assert.ok(wind.jump());
    for(let i=0;i<9;i++) step();
    assert.ok(state().hop>.7);
    for(let i=0;i<24;i++) step();
    assert.equal(state().hop,0);
    const d=c.along(p);
    p.yaw=Math.atan2(-c.fx,-c.fz); // step directly across this section
    let fell=false;
    for(let i=0;i<100;i++) {
      step(1);
      if(state().fall>.32) fell=true;
    }
    assert.ok(fell && state().waiting && state().room>1);
    assert.ok(Math.abs(c.along(p)-d)<.01);
    step(-1);
    assert.ok(!state().waiting);
    assert.ok(wind.outside(p));
    wind.reset();
    assert.equal(state(),null);
    assert.equal(wind.outside(p),undefined);
    assert.equal(wind.jump(),false);
    p.y=world.height(p.x,p.z)+EYE;
    assert.equal(wind.move(p,0,1,.03,false,false),false,'passing beneath the arch');
  });
}
