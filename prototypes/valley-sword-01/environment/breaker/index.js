// A wave that broke over the meadow and set to earth. Its ground can be walked up the face, along the ceiling of the
// curl and around the lip to the crest. Trees stand on both sides of it and grow away from each other.
import * as THREE from 'three';
import { BREAKER } from './earth.js';
import { buildBody, earthMaterial } from './body.js';
import { castLight } from './light.js';
import { still } from '../valley/relics.js';
import { aisle, plantBreaker } from './grove.js';
import { sowBreaker } from './meadow.js';
import { shedLeaves, throwSpray } from './spray.js';

export function* raiseBreaker(env) {
  const { land, Q, noise }=env, { breaker }=land, group=new THREE.Group(); group.name='breaker';
  group.position.set(BREAKER.x,0,BREAKER.z); group.updateMatrixWorld();
  const light=castLight(breaker); yield;
  const earth=earthMaterial(env), body=still(group,buildBody(breaker,{ every:Q.name==='phone' ? 2 : 1,noise,light }),earth,'breaker-earth',{ order:2 });
  body.receiveShadow=true; yield;
  const { source, list }=plantBreaker(breaker,env.seed); breaker.trees=source; yield;
  breaker.open=(x,v)=>Math.abs(x-aisle(v))<1.3;
  breaker.meadow=yield* sowBreaker(breaker,noise,env.seed); yield;
  const { near,bob }=throwSpray(env,breaker,group,earth); near.push([[shedLeaves(env,breaker,list,group)],95]); yield;
  env.parent.add(group);
  return { group,x:BREAKER.x,z:BREAKER.z,near,reach:1500,bob };
}
