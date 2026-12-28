import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {habitat} from '../sites.js';
import {sculpt} from './rig.js';

function poseStudy() {
  const height=(x,z)=>.16*x-.08*z;
  const site=habitat('veilspinner',0,0,.4,1818).ground(height);
  const root=new Group();
  const spider=sculpt(root,{height,quality:'phone',player:{x:1,z:4}},site);
  const rest={x:0,y:0,z:0,yaw:.4,age:0,state:'collect',time:0,dt:0,
    pace:0,sag:0,rise:0,down:0,impact:0,side:1,alert:0,charge:0,drive:0,look:0,breath:0};
  function pose(changes={}) {
    const a=Object.freeze({...rest,...changes});
    spider.pose(a,true);
    root.updateMatrixWorld(true);
    const at=name=>root.getObjectByName(name).getWorldPosition(new Vector3());
    return {chest:at('Sternum'),arch:at('Outer arch'),reel:root.getObjectByName('Spooling silk').visible};
  }
  return {root,pose};
}

test('The eight legs crouch, lift with the body and settle into the exhausted opening',()=>{
  const {root,pose}=poseStudy();
  const standing=pose();
  const ankles=root.getObjectsByProperty('name','Tarsus');
  assert.equal(ankles.length,8);
  const crouch=pose({state:'spring',age:.14,rise:-.13,drive:1});
  const low=ankles.map(b=>b.position.y);
  const leap=pose({state:'spring',age:.35});
  assert.ok(leap.chest.y>crouch.chest.y+.45);
  assert.ok(ankles.every((b,i)=>b.position.y>low[i]+.16));
  const winded=pose({state:'recover',sag:1,rise:-.16});
  assert.ok(winded.arch.y<standing.arch.y-.6);
  assert.deepEqual(pose(),standing);
});

test('The veil winds in towards the mouth and releases its threads with the throw',()=>{
  const {pose}=poseStudy();
  const rest=pose();
  const gather=pose({state:'windup',charge:.94,alert:1,rise:.22});
  assert.ok(gather.reel);
  assert.ok(gather.arch.z>rest.arch.z+1);
  assert.equal(pose({state:'lunge',charge:.88,drive:1}).reel,false);
  assert.equal(pose({state:'flinch',charge:.52,impact:1}).reel,false);
});
