import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { mountains as snowfield } from '../../../walking-mountain-03/pass.js';
import { lowerTerrain } from '../terrain.js';
import { FLOOR, PLACES, VIEWS } from './geography.js';
import { finish, INNER, surveyLand } from './land.js';
import { ledge } from './ledge.js';
import { mountains } from './mountains.js';
import { CEILING, chart } from './roam.js';

const noise=Noise(17653), home=lowerTerrain(makeTerrain(noise));
const land=finish(surveyLand(noise,home,{beds:{clearings:[]},rising:true,breaker:true,fullWorld:true}));
const { base }=land, original=snowfield(false);

test('Whiteback gains narrow cuts and high lips only beyond the scramble boundary',()=>{
  const room=finish(chart(land)), plain=(x,z)=>base(x,z);
  let cuts=0, lips=0, walk=0;
  for (let z=-1240; z<=-1120; z+=3) for (let x=-550; x<=-400; x+=3) {
    const p=land.probe(x,z);
    const old=ledge(x,z,p,room,noise.n2,plain), now=ledge(x,z,p,room,noise.n2,base);
    assert.ok(now>=0);
    if (room.bounds(x,z)>=0) { assert.equal(now,old); walk++; }
    if (now<old-.5) cuts++;
    if (now>old+.5) lips++;
  }
  assert.ok(cuts>0 && lips>0 && walk>0);
});

test('the entire valley survey, high landmarks and trail treads retain their ground',()=>{
  const check=(x,z)=>{
    const y=land.probe(x,z).y;
    assert.equal(mountains(x,z,y,base),y);
    assert.equal(mountains(x,z,y,base,true),y);
  };
  for (let j=0; j<INNER.nz; j++) for (let i=0; i<INNER.nx; i++)
    check(INNER.x+i*INNER.step,INNER.z+j*INNER.step);
  for (const {x,z} of [...Object.values(PLACES),...VIEWS]) check(x,z);
  for (const trail of land.trails) for (const {x,z} of trail.pts) check(x,z);

  const shelf=()=>375;
  assert.equal(mountains(900,-850,shelf(),shelf),375);
  assert.equal(mountains(-140,-1740,shelf(),shelf),112);
  assert.equal(mountains(-140,-1740,shelf(),shelf,true),null);
});

test('the four sides of the range keep shallow cuts and sharper original summits at every detail',()=>{
  for (const step of [12,16,24]) {
    const sharper=[0,0,0,0], cuts=[0,0,0,0];
    for (let z=-2688; z<=1152; z+=step) for (let x=-2304; x<=2304; x+=step) {
      const y=base(x,z), before=original(x,z,y,base), after=mountains(x,z,y,base);
      const change=after-before, dx=x-FLOOR.x, dz=z-FLOOR.z;
      if (y<=CEILING+20 || Math.hypot(dx,dz)>=2050) assert.equal(change,0);
      assert.ok(change>-10 && change<70);
      const side=Math.abs(dx)>Math.abs(dz) ? (dx>0 ? 0 : 1) : (dz>0 ? 2 : 3);
      if (change<-4) cuts[side]++;
      if (change<=25) continue;

      // Measure how much higher an existing tip stands above its nearest shoulder.
      const neighbours=[[x-step,z],[x+step,z],[x,z-step],[x,z+step]];
      const shoulder=field=>Math.max(...neighbours.map(([u,v])=>field(u,v,base(u,v),base)));
      const rise=before-shoulder(original);
      if (rise>0 && after-shoulder(mountains)>rise+3) sharper[side]++;
    }
    assert.ok(sharper.every(n=>n>=4));
    assert.ok(cuts.every(n=>n>=80));
  }
});
