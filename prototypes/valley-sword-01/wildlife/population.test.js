import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {BoxGeometry, Group, Mesh, MeshStandardMaterial, NumberKeyframeTrack, Scene} from 'three';

const hook=registerHooks({load(url,options,next) {
  if(url.endsWith('.glb?url')) return {format:'module',shortCircuit:true,source:'export default import.meta.url'};
  return next(url,options);
}});
const {population}=await import('./population.js').finally(()=>hook.deregister());

test('unused camps and spare rats stop updating their bones, then return in the same order with their wounds',async()=>{
  // Only these two camps can settle on this ground. They share a single pool slot.
  const lake={x:165,z:-450}, ridge={x:-17,z:-166}, player={...lake,hp:100};
  const terrain={height:()=>0,constrain:(x,z)=>({x,z}),pond:()=>2,pathDist:()=>4,normal:()=>({y:1}),
    blocked:(x,z)=>![lake,ridge].some(p=>p.x===x && p.z===z)};
  const scene=new Scene(), targets=[], rats=[], geometry=new BoxGeometry();
  const ctx={...terrain,terrain,scene,player,targets,obstacles:[],carrion:[],fullWorld:true,quality:'low'};
  const pool=population(ctx,{
    // The stone grazers still get their resting pose but have no stones here.
    load:async()=>({scene:new Group(),animations:[{name:'Graze',tracks:[new NumberKeyframeTrack('Graze',[0],[0,0])]}]}),
    ratAt(id) {
      const root=new Group(), body=new Group();
      body.add(new Mesh(geometry,new MeshStandardMaterial()));
      root.add(body);
      scene.add(root);
      rats.push(root);
      return {id,root,gltf:{scene:body}};
    }
  });
  function visit(place) {
    Object.assign(player,place);
    pool.update(0);
    scene.updateMatrixWorld();
    for(const [i,rat] of rats.entries()) assert.equal(!!scene.getObjectById(rat.id),i<targets.length);
    for(const [i,t] of targets.entries()) {
      assert.equal(rats[i].matrixWorld.elements[12],t.x);
      assert.equal(rats[i].matrixWorld.elements[14],t.z);
    }
  }
  pool.update(0);
  await new Promise(resolve=>setImmediate(resolve));
  visit(lake);
  assert.equal(targets.length,5);
  const pack=[...targets];
  pack[0].hp=0;
  pack[4].hp-=13;
  const health=pack.map(t=>t.hp);
  visit(ridge);
  assert.equal(targets.length,3);
  assert.ok(targets.every(t=>t.hp===t.maxHp));
  visit({x:0,z:0});
  assert.equal(targets.length,0);
  visit(lake);
  assert.equal(rats.length,5);
  assert.deepEqual(targets.map(t=>t.hp),health);
  assert.ok(targets.every((t,i)=>t===pack[i]));
  pool.reset(false);
  assert.ok(targets.every(t=>t.hp===t.maxHp));
  pool.dispose();
  geometry.dispose();
});
