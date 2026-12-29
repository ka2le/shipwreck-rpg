import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CylinderGeometry,Group,InstancedBufferAttribute,InstancedMesh,Matrix4,Scene,Vector3} from 'three';
import {worldSites} from '../../routes.js';
import {OLD_BENDS} from '../../environment/valley/geography.js';
import {tileFloor} from './ground.js';
import {prints,moults} from './runs.js';
import {sites} from './place.js';
import {create} from './index.js';

function visit() {
  const height=()=>0,constrain=(x,z)=>({x,z}),blocked=()=>false;
  const terrain={height,blocked,constrain,pathDist:()=>0,pond:()=>2,normal:()=>({y:1})};
  const land={LAKE:-30,height,probe:()=>({y:0,level:-1,snow:1})};
  return {scene:new Scene(),terrain,world:{land},height,constrain,blocked,fullWorld:true};
}

test('the six returning trails follow real forage bearings and respect the waterline and clearance',()=>{
  const routes=worldSites.filter(site=>site.forage);
  assert.equal(routes.length,6);
  for(const site of routes) {
    const ctx=visit(), bull=site.kind==='cuphorn';
    const home=bull ? site : site.ground(ctx.height).point(-.52,-.23);
    const from=site.forage;
    const dx=home.x-from.x,dz=home.z-from.z,length=Math.hypot(dx,dz);
    const along=(x,z)=>((x-from.x)*dx+(z-from.z)*dz)/length;
    ctx.world.land.probe=(x,z)=>({y:0,level:bull && along(x,z)<2 ? .1 : -1,snow:+!bull});
    const marks=prints(ctx,site);
    assert.deepEqual(prints(ctx,site),marks);
    assert.ok(marks.length>=8,site.id);
    let last=bull?2:0,side=0;
    for(const {x,z,yaw,snow} of marks) {
      const across=((x-from.x)*dz-(z-from.z)*dx)/length;
      assert.ok(Math.abs(Math.abs(across)-(bull?.39:.18))<.036 && side*across<=0);
      assert.ok(along(x,z)>last && along(x,z)<length);
      assert.ok((Math.sin(yaw)*dx+Math.cos(yaw)*dz)/length>.99);
      assert.equal(snow,!bull);
      last=along(x,z); side=across;
    }
    ctx.blocked=(x,z)=>along(x,z)>5;
    assert.deepEqual(prints(ctx,site),[]);
  }
});

test('scales stay on firm, dry nest approaches and disappear with an unsuitable ledge',()=>{
  const ctx=visit(), nests=[...moults(ctx)];
  assert.equal(nests.length,6);
  assert.deepEqual([...moults(ctx)],nests);
  for(const {nest,plates} of nests) {
    assert.equal(nest.kind,'vent');
    assert.ok(plates.some(p=>p.rust) && plates.some(p=>!p.rust));
    for(const p of plates) assert.ok(Math.hypot(p.x-nest.x,p.z-nest.z)<12.1);
  }
  ctx.world.land.probe=()=>({y:0,level:1});
  assert.ok([...moults(ctx)].every(s=>!s.plates.length));
  ctx.terrain.blocked=()=>true;
  assert.deepEqual([...moults(ctx)],[]);
});

test('even a sloping tile grounds the marks on the same diagonal used for drawing',()=>{
  for(const [quality,s] of [['phone',.75],['low',.5],['high',.375]]) {
    const floor=tileFloor({quality,world:{land:{height:(x,z)=>x*z}}});
    assert.equal(floor(s*.25,s*.25),0);
    assert.equal(floor(s*.75,s*.75),s*s*.5);
  }
});

test('a stripped trunk needs actual wood, survives slot reuse and never reserves land',()=>{
  const ctx=visit(),trees=new Group(),view=sites.find(s=>s.id==='gnawed-bark').start;
  const camera={position:new Vector3(view.x,1.65,view.z)};
  trees.name='treegen-woods';
  ctx.scene.add(trees);
  const study=create(ctx);
  study.view(0,0,camera);
  assert.deepEqual(study.state(),[]);
  const trunk=new CylinderGeometry(.56,.57,2,16,8).translate(0,1,0);
  trunk.setAttribute('aFoot',new InstancedBufferAttribute(new Float32Array(3),3));
  const batch=new InstancedMesh(trunk,undefined,1);
  batch.name='ash-bark';
  batch.setMatrixAt(0,new Matrix4().makeTranslation(112.38,0,-329.4));
  trees.add(batch);
  study.view(1,0,camera);
  const scar=ctx.scene.getObjectByName('gnawed-barkjaw-spring');
  assert.ok(scar.visible && scar.geometry.index.count>0);
  const root=scar.position.clone();
  batch.setMatrixAt(0,new Matrix4().makeTranslation(0,0,0));
  study.reset();
  study.view(2,0,camera);
  assert.deepEqual(scar.position,root);
  batch.removeFromParent();
  study.view(3,0,camera);
  assert.deepEqual(study.state(),[]);
  study.dispose();
  assert.deepEqual(ctx.scene.children,[trees]);
  for(const site of sites) {
    assert.equal(site.r,0);
    for(const {pts} of OLD_BENDS) for(const [x,z,r] of pts) {
      assert.ok(Math.hypot(site.start.x-x,site.start.z-z)>r+20);
    }
  }
});
