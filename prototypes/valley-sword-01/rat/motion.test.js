import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { walkBeds } from '../environment/valley/walk-beds.js';
import { animateRat } from './motion.js';

function scuttle(height) {
  const scene=new Group(), root=new Group(), geometry=new BoxGeometry(), material=new MeshStandardMaterial();
  scene.add(new Mesh(geometry,material));
  root.add(scene);
  const target={state:'flank',engaged:true};
  const motion={target,age:0,time:0,turn:0,lift:0,phase:0,flinch:0,side:1,speed:4.2};
  const rig=animateRat({height},{root,gltf:{scene}},motion);
  const bones=scene.children.filter(o=>o.isBone);
  return {
    at(x,z,yaw,dt) {
      Object.assign(target,{x,z});
      motion.time=dt ? motion.time+dt : 0;
      motion.yaw=yaw;
      motion.ground=height(x,z);
      rig.pose(dt,2);
      return bones.map(b=>b.getWorldPosition(new Vector3()));
    },
    dispose() { rig.dispose(); geometry.dispose(); material.dispose(); }
  };
}

test('a rock under one end or one side cannot pull the spine or a pair of suckers apart',()=>{
  const level=scuttle(()=>0);
  // Cross a low shelf from either direction. A high face stops the
  // centre of the animal while a pad can still reach over the edge.
  for (const step of [.36,-.36,3,-3]) {
    const bank=walkBeds({height:()=>0,constrain:(x,z)=>({x,z})},
      {nearby:()=>true,height:(x,z)=>z*step>=0 ? Math.abs(step) : -Infinity});
    const rat=scuttle(bank.height);
    for (const yaw of [0,Math.PI,Math.PI/2,-Math.PI/2,Math.PI*.75]) {
      let p={x:0,z:-1.1};
      for (let frame=0;frame<36;frame++) {
        const dt=frame ? 1/60 : 0;
        p=bank.constrain(p.x,p.z+4.2*dt,p.x,p.z);
        const flat=level.at(p.x,p.z,yaw,dt), here=rat.at(p.x,p.z,yaw,dt);
        const span=(a,b)=>here[a].distanceTo(here[b])-flat[a].distanceTo(flat[b]);
        assert.ok(Math.abs(span(0,1))<1e-6 && Math.abs(span(1,2))<1e-6,'spine distorted');
        for(let i=3;i<11;i+=2) {
          assert.ok(span(i,i<7 ? 1 : 0)<.13,'arm overextended');
          assert.ok(span(i,i+1)<.09,'tip split from grip');
        }
      }
    }
    rat.dispose();
  }
  level.dispose();
});

test('the body follows a downhill slope and the eight resting pads touch the ground',()=>{
  const height=(x,z)=>.16*x-.45*z, rat=scuttle(height);
  const [hips,chest,head,...pads]=rat.at(0,0,0,0);
  assert.ok(hips.y>chest.y+.11 && chest.y>head.y);
  for (const pad of pads) assert.ok(Math.abs(pad.y-height(pad.x,pad.z))<1e-6);
  rat.dispose();
});
