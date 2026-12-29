import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Noise } from '../../../valley-01/util.js';
import { plantForest } from './forest.js';
import { createWoodland } from './habitat.js';
import { finish } from './land.js';
import { circles } from './roam.js';
import { GIRTH } from './timber.js';

test('a sunlit glade, a windthrow and its approach stay clear through both planting passes',()=>{
  // A level strip of deep wood. Every candidate has enough dry soil to grow,
  // including the isolated trees that can normally grow outside woodland.
  const seed=17653, soil={y:-56,trail:99,half:0,snow:0,wet:99};
  const land={
    noise:Noise(seed), trails:[], plain:()=>-56, height:()=>-56,
    probe:(x,z)=>Math.abs(x+100)<55 && Math.abs(z+755)<80 ? soil : {y:-110},
    paint:()=>({cover:1,forest:1,brush:'greenwood'}),
    season:()=>({autumn:0,hot:0,mineral:0})
  };
  const gap={x:-77,z:-790,r:10}, woodland=createWoodland(land,true,[gap]);
  const tracks=(x,z,r)=>Math.abs(x+77)<1+r && Math.abs(z+806)<14+r;
  const solids=circles();
  const {trees,rocks}=finish(plantForest({land,solids,seed,dense:true,woodland,tracks,patch:()=>0}));
  assert.equal(woodland(-96,-749,soil.y),0);
  assert.equal(woodland(gap.x,gap.z,soil.y),0);
  assert.equal(woodland.canopy(-108,-802),1);
  assert.equal(woodland.canopy(16,-695),1);
  assert.ok(trees.young>100 && trees.x.length-trees.young>100);
  for (const [i,x] of trees.x.entries()) {
    if (trees.own.has(i)) continue;
    const z=trees.z[i];
    assert.ok(woodland.canopy(x,z)>0);
    assert.ok(!tracks(x,z,GIRTH[trees.kind[i]]*trees.s[i]));
    assert.ok(solids.hits(x,z));
  }
  for (const [i,x] of rocks.x.entries()) assert.ok(!tracks(x,rocks.z[i],rocks.r[i]));
});
