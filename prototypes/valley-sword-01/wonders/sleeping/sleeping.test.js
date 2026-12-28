import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { startPose } from '../../../../shared/walk.js';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { breathing, lift, poolRise, pools } from '../../../sleeping-hill-02/land.js';
import { createFooting, EYE } from '../../footing.js';
import { lowerTerrain } from '../../environment/terrain.js';
import { finish } from '../../environment/valley/land.js';
import { BROAD, createCards } from '../../environment/valley/cards.js';
import { openValley } from '../../environment/valley/roam.js';
import { hill, sites } from './place.js';
import { create } from './index.js';

const [site]=sites, seed=17653, noise=Noise(seed);
const close=(a,b,tolerance=.0001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
const shapeGround=(x,z,p,n)=>{
  if((x-hill.x)**2+(z-hill.z)**2<site.shapeRadius**2) site.shape(x,z,p,n);
};

test('the meadow feathers into the survey without a lip',()=>{
  for(let i=0;i<36;i++) {
    const r=site.shapeRadius-.01, p={y:-84};
    site.shape(hill.x+r*Math.sin(i),hill.z+r*Math.cos(i),p,noise);
    close(p.y,-84);
  }
});

test('distant trunks follow their own roots when a turn reorders them',()=>{
  const stand=site.plantTrees({height:()=>-75},seed), zero=stand.x.map(()=>0);
  const kinds=Array.from({length:11},()=>({traits:BROAD,broad:true}));
  const cards=finish(createCards({parent:new T.Group(),Q:{name:'low'},shared:{},show:[20,26],kinds,
    plates:{frames:kinds.map(()=>({half:7,low:-.35,high:15})),colour:new T.Texture(),relief:new T.Texture()}}));
  const [grove]=cards.sow({...stand,kind:stand.form,snow:zero,autumn:zero,wood:zero},k=>k,(t,i)=>[t.s[i],t.s[i]]);
  assert.equal(grove.count,stand.x.length);
  cards.update(hill.x-16,hill.z);
  for(const side of [-1,1,1]) {
    for(let i=0;i<stand.y.length;i++) stand.y[i]+=.02*i;
    cards.update(hill.x+side*16,hill.z,true);
    const m=grove.instanceMatrix.array;
    for(let k=12;k<m.length;k+=16) {
      const i=stand.x.findIndex((x,j)=>Math.hypot(x-m[k],stand.z[j]-m[k+2])<.001);
      close(m[k+1],stand.y[i]-.35*stand.s[i]);
    }
  }
  cards.dispose();
});

test('one moving floor carries the walker, pond beds, trees and vent through a breath',()=>{
  const world=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{beds:{clearings:sites,shapeGround}}));
  world.height=world.terrain.height;
  const player=startPose(world,site.start), scene=new T.Scene(), camera=new T.PerspectiveCamera();
  const cover=new T.Group(), grass=new T.Mesh();
  cover.name='valley-cover'; grass.name='valley-grass';
  cover.add(grass); scene.add(cover);
  const ctx={scene,world,noise,seed,player,terrain:world.terrain,targets:[],obstacles:[],quality:'phone',
    shared:{},tex:{},mats:{rock:new T.MeshLambertMaterial(),ground:new T.MeshLambertMaterial()},
    sky:{defer(){}},renderer:{shadowMap:{}},bruise:()=>assert.fail('unexpected fall')};
  const feet=ctx.footing=createFooting(ctx), meadow=create(ctx);
  function walk(steps,forward=0) {
    for(let i=0;i<steps;i++) {
      feet.move(player,0,forward,1/30,false,false);
      meadow.update(1/30);
    }
    camera.position.copy(player);
    meadow.view(0,1/30,camera);
  }
  meadow.reset();
  walk(0);
  // The crown is broad at rest, before adding any of the original lift.
  const ground=(x,z)=>world.height(hill.x+x,hill.z+z);
  const crest=[4,6,8,10,12,14,16].map(z=>ground(0,z));
  assert.ok(Math.max(...crest)-Math.min(...crest)<.65);
  for(const side of [-1,1]) {
    assert.ok(ground(0,10)-ground(16*side,10)<.75);
    for(let x=16;x<=36;x+=4) {
      assert.ok(ground(x*side,10)-ground((x+4)*side,10)<3.3);
    }
  }
  const stand=site.plantTrees(world.land,seed);
  const roots=stand.x.map((x,i)=>{
    const z=stand.z[i];
    assert.ok(world.terrain.blocked(x,z));
    assert.ok(Math.abs(x-hill.x)>4 && world.loose.level(x,z)<world.height(x,z));
    return world.height(x,z);
  });
  assert.ok(stand.s.filter(s=>s>=.9).length>=10);
  const water=scene.getObjectByName('Tarns'), pads=scene.getObjectByName('Rushes and floating pads');
  const tuft=scene.getObjectByName('Hillside valley-grass');
  const field=tuft.instanceMatrix.array;
  const i=field.findIndex((a,k)=>k%16===12 && Math.hypot(a-hill.x,field[k+2]-hill.z)<9);
  assert.ok(i>=0);
  const plantY=field[i+1], under=()=>world.height(field[i],field[i+2]), soilY=under();
  const spots=pools.map(p=>({x:p.x+hill.x,z:p.z+hill.z}));
  const beds=spots.map(p=>world.height(p.x,p.z));
  const {x,z,y}=player, tile=world.land.probe(x,z).y;
  assert.equal(meadow.state().vapour,false);
  const amplitude=lift(x-hill.x,z-hill.z);
  const checkBreath=frame=>{
    const expected=breathing(frame/30);
    close(meadow.state().breath,expected);
    close(player.y-y,amplitude*expected,.002);
  };
  for(let frame=1;frame<=117;frame++) {
    walk(1);
    checkBreath(frame);
  }
  assert.ok(player.y>y+2.9);
  for(const [i,base] of roots.entries()) {
    const dy=world.height(stand.x[i],stand.z[i])-base;
    close(stand.root(i)-stand.y[i],dy);
    assert.ok(dy>0);
  }
  close(player.y-EYE,world.height(x,z));
  close(feet.state().feet,world.height(x,z));
  close(world.land.probe(x,z).y,tile);
  close(field[i+1]-plantY,under()-soilY);
  close(pads.position.y,poolRise);
  for(const [k,p] of spots.entries()) {
    close(world.height(p.x,p.z)-beds[k],poolRise);
    close(world.loose.level(p.x,p.z),water.position.y+hill.y);
    assert.ok(world.loose.level(p.x,p.z)-world.height(p.x,p.z)>.5);
  }
  for(let frame=118;frame<=291;frame++) {
    walk(1);
    checkBreath(frame);
    if(frame===165) assert.equal(meadow.state().vapour,true);
  }
  feet.jump();
  walk(6);
  assert.equal(feet.state().mode,'air');
  walk(52);
  assert.equal(feet.state().mode,'walk');
  close(feet.state().feet,world.height(player.x,player.z));

  // Wading through the eastern bay leaves a ring. Waiting while the
  // ground still moves does not count towards the next footfall.
  Object.assign(player,startPose(world,spots[1]));
  walk(8,1);
  const steps=water.material.uniforms.uStep.value;
  assert.ok(steps.some(p=>p.z<.3));
  walk(60);
  assert.ok(steps.every(p=>p.z>1.3));

  // Arrive from the woods, crest the hill, then slide around solid stone.
  Object.assign(player,startPose(world,{x:hill.x,z:hill.z+38}));
  walk(210,1);
  for(let i=0;i<60;i++) {
    walk(1,1);
    assert.ok(Math.hypot(player.x-hill.x-.19,player.z-hill.z+3.39)>1.33);
  }
  assert.ok(player.z<hill.z && Math.abs(player.x-hill.x)<3);
  Object.assign(player,startPose(world,{x:hill.x+205,z:hill.z}));
  meadow.reset();
  walk(1);
  assert.equal(meadow.state().visible,false);
  meadow.dispose();
  assert.equal(scene.children.length,1);
  assert.equal(world.land.moving,undefined);
  close(world.height(x,z),tile);
});
