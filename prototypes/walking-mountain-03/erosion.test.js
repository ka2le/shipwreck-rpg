import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Noise} from '../valley-01/util.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {lowerTerrain} from '../valley-sword-01/environment/terrain.js';
import {finish, surveyLand} from '../valley-sword-01/environment/valley/land.js';
import {CEILING} from '../valley-sword-01/environment/valley/roam.js';
import {erodeMountains} from './erosion.js';

test('the shore, hills and walking heights stay put beneath the cut mountain ring',()=>{
  const noise=Noise(17653), home=lowerTerrain(makeTerrain(noise));
  const {base}=finish(surveyLand(noise,home,{beds:{clearings:[]}}));
  let low=0;
  const cuts=[0,0,0,0], ridges=[0,0,0,0];
  for (let z=-2688; z<=1152; z+=16) for (let x=-2304; x<=2304; x+=16) {
    const y=base(x,z), d=erodeMountains(x,z,y,base)-y;
    if (y<=CEILING+20) { assert.equal(d,0); low++; }
    if (Math.hypot(x-40,z+640)>2100) assert.equal(d,0);
    assert.ok(Math.abs(d)<28);
    const side=Math.abs(x)>Math.abs(z+640) ? (x>0 ? 0 : 1) : (z>-640 ? 2 : 3);
    if (d>8) ridges[side]++;
    if (d<-8) cuts[side]++;
  }
  assert.ok(low>6000);
  assert.ok([...cuts,...ridges].every(count=>count>100));
});

test('channels turn with the slope and leave a level shelf alone',()=>{
  const flat=()=>375;
  for (const steepX of [true,false]) {
    const plane=(x,z)=>.8*(steepX ? x : z);
    const offset=(x,z)=>erodeMountains(x,z,375,plane)-375;
    let across=0, along=0;
    for (let z=-1200; z<0; z+=12) for (let x=860; x<1440; x+=12) {
      assert.equal(erodeMountains(x,z,375,flat),375);
      const dx=offset(x+3,z)-offset(x-3,z), dz=offset(x,z+3)-offset(x,z-3);
      across+=(steepX ? dz : dx)**2;
      along+=(steepX ? dx : dz)**2;
    }
    assert.ok(across>2*along && along>0);
    assert.equal(erodeMountains(40,-640,375,plane),375);
  }
});
