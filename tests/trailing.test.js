import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LOW_LIMBS,SPAWN} from '../prototypes/valley-01/layout.js';
import {buildTrails} from '../prototypes/valley-01/trailing.js';
import {makeTerrain} from '../prototypes/valley-01/terrain.js';
import {Noise} from '../prototypes/valley-01/util.js';

const world=makeTerrain(Noise(17653));
const anchors=LOW_LIMBS.map(([,points,len])=>({p:new THREE.Vector3(...points.at(-1)),len}));

for(const rate of [15,30,60]) test('trailing leaves brush both shoulders and settle at '+rate+' fps',()=>{
  const root=new THREE.Group(), material=new THREE.MeshBasicMaterial();
  const trails=buildTrails({root,seed:17653,Q:{name:'low',leafGap:.095,leafRows:2},mats:{trail:material}},anchors);
  const peak=anchors.map(()=>0);
  const eye=new THREE.Vector3();
  for(let i=0;i<7*rate;i++) {
    const d=Math.min(i/rate*3.25,9);
    eye.set(SPAWN.x-Math.sin(SPAWN.yaw)*d,0,SPAWN.z-Math.cos(SPAWN.yaw)*d);
    eye.y=world.height(eye.x,eye.z)+1.62;
    trails.update(i/rate,1/rate,eye);
    for(const s of trails.states) {
      const k=anchors.findIndex(a=>a.p===s.p);
      peak[k]=Math.max(peak[k],Math.hypot(s.x,s.z));
    }
  }
  assert.ok(peak[0]>.05 && peak[1]>.025,JSON.stringify(peak));
  assert.ok(peak.slice(2).every(p=>p===0));
  assert.ok(trails.states.every(s=>Math.hypot(s.x,s.z)<.002));
  assert.ok(trails.contact<.01);
  for (const mesh of root.children) {
    for (const attribute of Object.values(mesh.geometry.attributes)) {
      assert.ok(attribute.array.every(Number.isFinite));
    }
    const mat=new THREE.Matrix4();
    for(let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,mat);
      assert.ok(mat.elements.every(Number.isFinite));
      const hinge=new THREE.Vector3().setFromMatrixPosition(mat);
      assert.ok(anchors.some(a=>a.p.distanceTo(hinge)<.00001));
    }
    mesh.geometry.dispose();
    mesh.dispose();
  }
  material.dispose();
});
