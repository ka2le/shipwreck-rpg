import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CylinderGeometry, Group, InstancedMesh, Matrix4, Scene, SphereGeometry, Vector3
} from 'three';
import { FISTS } from '../../sword/gear.js';
import { SWINGS } from '../../sword/combat.js';
import { sites } from './place.js';
import { create } from './index.js';
import { colony, crawl, occupied } from './runs.js';

const [ash]=sites, stone={x:31.17,z:-690.90};

test('feet follow the transformed bark and rock across the entire crawling cycle',()=>{
  for(const bark of [true,false]) {
    const {x,z}=bark ? ash : stone;
    assert.ok(occupied(x,z,bark));
    const matrix=new Matrix4().makeRotationY(.8).scale(new Vector3(1,.95,.8)).setPosition(x,-91,z);
    const geometry=bark ? new CylinderGeometry(.4,.4,4,36).translate(0,2,0) : new SphereGeometry(1,32,24);
    const bugs=colony({bark,x,z,geometry,matrix});
    assert.equal(bugs.length,3);
    const inverse=matrix.clone().invert();
    for(const bug of bugs) for(let i=0;i<180;i++) {
      crawl(bug,i*.1);
      const p=bug.point.clone().applyMatrix4(inverse);
      if(bark) p.y=0;
      assert.ok(Math.abs(p.length()-(bark ? .4 : 1))<.009);
      assert.ok(bug.normal.dot(p.transformDirection(matrix))>.9);
      assert.ok(Math.abs(bug.forward.dot(bug.normal))<.23);
    }
  }
});

test('a punch is local, a blade reaches farther, and a fresh walk brings the insects back',()=>{
  const scene=new Scene(), wood=new Group();
  wood.name='treegen-woods';
  scene.add(wood);
  const tree=new InstancedMesh(new CylinderGeometry(.4,.4,4,24).translate(0,2,0),undefined,1);
  tree.name='ash-bark';
  tree.setMatrixAt(0,new Matrix4().makeTranslation(ash.x,0,ash.z));
  wood.add(tree);
  const player={...ash.start,y:1.62,scale:1}, sword={striking:null};
  const bugs=create({scene,player,sword,terrain:{height:()=>0},wonders:{}});
  bugs.update(.03);
  const first=bugs.state();
  assert.equal(first.length,3);
  assert.ok(first.every(b=>!b.flight));
  sword.striking=FISTS[0];
  player.yaw+=Math.PI;
  bugs.update(.03);
  assert.ok(bugs.state().every(b=>!b.flight));
  player.yaw=ash.start.yaw;
  bugs.update(.03);
  bugs.view();
  assert.ok(bugs.state().every(b=>b.flight));
  assert.notDeepEqual(bugs.state()[0].point,first[0].point);
  bugs.reset();
  player.z+=1;
  bugs.update(.03);
  assert.ok(bugs.state().every(b=>!b.flight));
  sword.striking=SWINGS[0];
  bugs.update(.03);
  assert.ok(bugs.state().every(b=>b.flight));
  sword.striking=null;
  for(let i=0;i<340;i++) bugs.update(.03);
  assert.ok(bugs.state().every(b=>!b.flight));
  player.z+=12;
  bugs.update(.3);
  assert.deepEqual(bugs.state(),[]);
  bugs.dispose();
  assert.equal(scene.children.length,1);
});
