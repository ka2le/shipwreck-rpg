import { test } from 'node:test';
import assert from 'node:assert/strict';
import { length, levels } from './flight.js';
import { routes } from './routes.js';

test('movement uses metres along both routes and keeps its heading across the start and finish',()=>{
  for(const route of [routes.weave,routes.rush]){
    assert.equal(route.heading(-4),route.heading(0));
    assert.equal(route.heading(length+6),route.heading(length));
    for(let s=0;s<length-1;s++){
      assert.ok(Math.abs(route.at(s).distanceTo(route.at(s+1))-1)<.01);
      assert.ok(Math.abs(route.heading(s+1)-route.heading(s))<.06);
    }
  }
});

test('Monster Grove skims the ground and leaves room below every root opening',()=>{
  const {at,height,heading}=routes.weave;
  for(let s=0;s<length;s++){
    const p=at(s), clearance=p.y-height(p.x,p.z);
    assert.ok(clearance>1.8 && clearance<3.2);
  }
  for(const {s,x,y,kind} of levels.find(l=>l.id==='weave').turns) {
    assert.equal(kind,'root');
    const p=at(s), a=heading(s);
    const ground=height(p.x+x*Math.cos(a),p.z-x*Math.sin(a));
    assert.ok(p.y+y+.57-1.8>ground);
  }
});

test('Snow Peaks climbs above the clouds, dives through two arches and finishes higher',()=>{
  const {at}=routes.rush;
  const gates=levels.find(l=>l.id==='rush').turns;
  assert.ok(gates.every(g=>g.kind==='ice' && at(g.s).y>110));
  const [first,second]=gates.filter(g=>g.dir==='Down');
  assert.ok(at(first.s).y-at(second.s).y>10);
  assert.ok(at(length).y-at(0).y>30);
});
