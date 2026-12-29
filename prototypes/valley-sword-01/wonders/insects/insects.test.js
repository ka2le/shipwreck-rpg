import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, MeshLambertMaterial, Scene } from 'three';
import { districtFlora } from '../../environment/valley/thickets.js';
import { GARDEN } from '../../environment/valley/keeps.js';
import { population } from './population.js';
import { species } from './species/butterflies.js';

test('butterflies drink at open flowers, scatter, return and repeat from the same seed',()=>{
  const seed=17653, leaf=new MeshLambertMaterial();
  const flora=districtFlora({Q:{name:'low'},seed,tex:{},mats:{leaf,pinna:leaf,solid:leaf}});
  const roots=[['fireweed',47.095818,-357.76416],['foxglove',46.371162,-355.7882]];
  const player={x:45.1,y:1.6,z:-357.22,scale:1}, scene=new Scene();
  const world={
    contacts:{epoch:0},
    land:{probe:()=>({y:0,level:-1,snow:0})},
    eachPlant(x,z,r,names,visit) {
      for(const [name,px,pz] of roots) {
        const m=new Matrix4().makeTranslation(px,0,pz);
        visit({name,geometry:flora[name].variants[0].geometry},new Float32Array(m.elements),0);
      }
    }
  };
  const insects=population({seed,player,world,scene,height:()=>0,wonders:{}},[species]);
  const step=()=>insects.view(0,1/60);
  step();
  const start=insects.state();
  assert.equal(start.length,2);
  assert.ok(start.every(b=>b.mode==='feeding' && b.home.y>.8 && b.home.y<1.17));
  assert.equal(scene.children.length,1);
  const mesh=scene.children[0], joints=mesh.geometry.attributes.aJoint.array;
  assert.equal(mesh.count,2);
  for(const n of [1,2]) {
    assert.ok(joints.includes(n));
    assert.equal(joints.filter(j=>j===n).length,joints.filter(j=>j===-n).length);
  }
  const {x,z}=player, {home}=start[0];
  player.x=home.x; player.z=home.z;
  step();
  assert.equal(insects.state()[0].mode,'scattering');
  player.x=x; player.z=z;
  const observed=new Set();
  for(let i=0;i<340;i++) {
    step();
    const b=insects.state()[0];
    assert.ok([b.x,b.y,b.z,b.wing].every(Number.isFinite));
    observed.add(b.mode);
  }
  assert.deepEqual([...observed],['scattering','fluttering','returning','landing','feeding']);
  roots.reverse();
  world.contacts.epoch++;
  step();
  assert.deepEqual(insects.state(),start);
  insects.dispose();
  assert.equal(scene.children.length,0);
});

test('a species keeps its nearest residents within budget and out of the Spring garden',()=>{
  const player={x:0,y:1,z:-200,scale:1}, world={eachPlant(){}};
  const group=population({player,world,scene:new Scene(),wonders:{}},[()=>({
    id:'test',limit:2,
    model({tri}) {tri(0xffffff,[0,0,0],[.1,0,0],[0,0,.1],1);},
    find(offer) {
      for(const x of [3,20,1,-2]) offer({x,y:0,z:player.z,key:String(x)});
      offer({...GARDEN,y:0,key:'garden'});
    },
    pose(){}
  })]);
  group.view(0,.01);
  assert.deepEqual(group.state().map(b=>b.x),[1,-2]);
  Object.assign(player,{x:GARDEN.x,z:GARDEN.z});
  group.reset();
  group.view(0,.01);
  assert.deepEqual(group.state(),[]);
  group.dispose();
});
