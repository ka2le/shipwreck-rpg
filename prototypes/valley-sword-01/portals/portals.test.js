import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GATES, PAIRS, crossed, exitFrame, gate, gateApproach, local, nearest, place } from './places.js';
import { waymarks } from './choice.js';
import { across } from './view.js';
import { createPortals } from './index.js';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { lowerTerrain } from '../environment/terrain.js';
import { finish } from '../environment/valley/land.js';
import { openValley } from '../environment/valley/roam.js';
import { clearings } from '../routes.js';

const { hypot, abs, sin, cos }=Math;
const store=(text=null)=>({ text,read() { return this.text; },save(t) { this.text=t; } });
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const close=(a,b)=>assert.ok(abs(a-b)<1e-8,`${a} vs ${b}`);

test('twelve distinct gaps form six reciprocal routes separated by short walks',()=>{
  assert.equal(PAIRS.length,6);
  assert.equal(GATES.length,12);
  assert.equal(new Set(GATES.map(g=>g.id)).size,12);
  for (const g of GATES) {
    const partner=gate(g.partner);
    assert.equal(partner.partner,g.id);
    assert.ok(distance(g,partner)>400,g.id);
    assert.equal(nearest(g.x+1,g.z).g,g);
    for (const other of GATES) if (g!==other) assert.ok(distance(g,other)>100);
  }
  for (const [i,[,to]] of PAIRS.entries()) {
    const [next]=PAIRS[(i+1)%PAIRS.length];
    assert.ok(distance(to,next)<180,to.id);
  }
});

const noise=Noise(17653), lower=lowerTerrain(makeTerrain(noise));
const { land }=finish(openValley(noise,lower,{beds:{clearings},rising:true,breaker:true}));

test('each crossing changes terrain and has dry, walkable ground on both approaches',()=>{
  for (const g of GATES) {
    const to=gate(g.partner);
    assert.notEqual(land.paint(g.x,g.z).brush,land.paint(to.x,to.z).brush,g.id);
    for (const u of [-1,0,1]) {
      let last;
      for (let v=-(g.from??6.5);v<=7;v+=.25) {
        const {x,z}=place(g,u,v), {y,wet}=land.probe(x,z);
        assert.ok(wet>0,g.id);
        if (last!==undefined) assert.ok(abs(y-last)<.25,g.id);
        last=y;
      }
    }
  }
});

test('a drift and flakes appear on both sides only where a crossing reaches snow',()=>{
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(68,16/9,.045,1800);
  const world={land,height:land.height,update() {}};
  const renderer={getDrawingBufferSize:size=>size.set(1280,720),render() {}};
  const network=createPortals({scene,world,renderer,shared:{},seed:17653,save:false});
  for (const g of GATES) {
    const to=gate(g.partner), {x,z,yaw,pitch}=gateApproach(g.id);
    camera.position.set(x,land.height(x,z)+1.6,z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    network.update(0,0,camera);
    const winter=[g,to].some(site=>land.probe(site.x,site.z).snow>.5);
    for (const site of [g,to]) {
      const arch=scene.getObjectByName('gate-'+site.id);
      assert.equal(!!arch.getObjectByName('gate-snow'),winter,site.id);
      assert.equal(!!arch.getObjectByName('gate-flakes'),winter,site.id);
      const foot=arch.getObjectByName('gate-bough').geometry.getAttribute('aFoot');
      close(foot.getZ(0),land.probe(site.x,site.z).snow);
    }
  }
  network.dispose();
});

test('bookmarks show the plain side and the travel menu faces the live view',()=>{
  assert.equal(gateApproach('unknown'),null);
  for (const g of GATES) for (const trail of [true,false]) {
    const p=gateApproach(g.id,trail), {u,v}=local(g,p.x,p.z);
    close(u,0);
    assert.equal(v<0,trail);
    close((p.x-g.x)*sin(p.yaw)+(p.z-g.z)*cos(p.yaw),abs(v));
  }
});

test('only a step between the two trees counts as going through',()=>{
  for (const g of GATES) {
    const go=(u0,v0,u1,v1)=>{ const a=place(g,u0,v0), b=place(g,u1,v1); return crossed(g,g,a.x,a.z,b.x,b.z); };
    assert.equal(go(0,.2,0,-.1),1,'from the open side');
    assert.equal(go(.5,-.1,.4,.2),-1,'towards it');
    assert.equal(go(0,.4,1,.2),0,'in front of it');
    assert.equal(go(4,.2,4,-.2),0,'past the trees');
    assert.equal(go(-6,3,6,-3),1); assert.equal(go(3,3,9,-3),0);
  }
});

test('the body follows the same transform as the live view, keeps its stride and can turn back',()=>{
  const height=(x,z)=>nearest(x,z).g.slot*9;
  for (const g of GATES) {
    const to=gate(g.partner), pose={yaw:g.turn+.12,pitch:.16,vx:-3*sin(g.turn),vz:-3*cos(g.turn),vy:-.02};
    const network=createPortals({scene:new T.Scene(),world:{height},pose,save:false});
    let carried=0, turned=0;
    network.tell({ carry:()=>carried++,turned:a=>turned+=a });
    const move=(at,u,v)=>{
      const {x,z}=pose;
      Object.assign(pose,place(at,u,v));
      pose.y=height(pose.x,pose.z)+.4;
      if (x!==undefined) network.step(x,z);
    };
    move(g,.73,-.08);
    move(g,.73,.11);
    assert.equal(network.state().last,null);
    const ahead=place(g,.73,-.08), start={...g,y:height(g.x,g.z)};
    const eye=new T.PerspectiveCamera(), preview=new T.PerspectiveCamera();
    eye.position.set(ahead.x,start.y+.4,ahead.z);
    eye.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
    across(eye,start,exitFrame(g,height),preview);
    move(g,.73,-.08);
    close(distance(pose,preview.position),0);
    close(pose.y,preview.position.y);
    eye.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
    close(abs(preview.quaternion.dot(eye.quaternion)),1);
    close(cos(pose.yaw-to.turn-.12),-1);
    close(pose.pitch,.16); close(pose.vy,-.02);
    close(pose.vx,3*sin(to.turn)); close(pose.vz,3*cos(to.turn));
    assert.deepEqual(network.state().last,{from:g.id,to:to.id});
    move(to,-.73,.32);
    assert.equal(carried,1);
    move(to,-.73,-.1);
    assert.deepEqual(network.state().last,{from:to.id,to:g.id});
    close(local(g,pose.x,pose.z).u,.73);
    close(local(g,pose.x,pose.z).v,.1);
    close(cos(turned),1);
    network.reset();
    assert.equal(network.state().last,null);
    network.dispose();
  }
});

test('stopping exactly on the plane does not bounce or strand the player',()=>{
  for (const g of GATES) {
    const to=gate(g.partner), start=place(g,0,.2), pose={x:g.x,z:g.z,y:0,yaw:g.turn,vx:0,vz:0};
    const network=createPortals({scene:new T.Scene(),world:{height:()=>0},pose,save:false});
    network.step(start.x,start.z);
    assert.ok(local(to,pose.x,pose.z).v>0);
    network.step(pose.x,pose.z);
    assert.equal(network.state().last.to,to.id);
    const {x,z}=pose;
    Object.assign(pose,place(to,0,-.01));
    network.step(x,z);
    assert.equal(network.state().last.to,g.id);
    network.dispose();
  }
});

test('keep discoveries across visits and isolate travel marks',()=>{
  const kept=store(), marks=waymarks([],kept);
  assert.deepEqual(marks.list().sort(),['meadow','ridge']);
  assert.equal(marks.wake('river'),true);
  assert.equal(marks.wake('river'),false);
  assert.ok(waymarks([],kept).has('river'));
  const study=waymarks([],null);
  assert.ok(!study.has('river'));
  study.wake('pass');
  assert.ok(!waymarks([],kept).has('pass'));
  marks.forget();
  assert.deepEqual(waymarks([],kept).list().sort(),['meadow','ridge']);
  assert.ok(waymarks([],{ read() { throw Error('no storage'); },save() { throw Error('no storage'); } }).has('ridge'));
  assert.ok(waymarks([],store('null')).has('ridge'));
  assert.ok(waymarks([],store('nonsense')).has('ridge'));
});
