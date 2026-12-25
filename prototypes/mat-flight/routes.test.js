import { test } from 'node:test';
import assert from 'node:assert/strict';
import { length, levels } from './flight.js';
import { routes } from './routes.js';

test('movement uses metres along every winding route and keeps its heading across the start and finish',()=>{
  for(const route of [routes.weave,routes.rush,routes.reef,routes.candy]){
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

test('Coral Reef and Candy Land leave room below the mat, its edges and every ring',()=>{
  for(const id of ['reef','candy']) {
    const {at,height,heading}=routes[id];
    // How far a point beside and above the trail is from the ground below it.
    const room=(s,x,y)=>{ const p=at(s), a=heading(s); return p.y+y-height(p.x+x*Math.cos(a),p.z-x*Math.sin(a)); };
    for(let s=0;s<length;s++) for(const x of [-1.2,0,1.2]) assert.ok(room(s,x,0)>2,`${id} at ${s} m`);
    for(const {s,x,y,kind} of levels.find(l=>l.id===id).turns) {
      assert.equal(kind,id==='reef'?'coral':'candy');
      for(let i=0;i<=16;i++) {
        const t=Math.PI*i/16;
        assert.ok(room(s,x+1.69*Math.cos(t),y+.57-1.69*Math.sin(t))>.4,`${id} ring at ${s} m`);
      }
    }
  }
});

test('Coral Reef and Candy Land are gentle rides',()=>{
  for(const {at,heading} of [routes.reef,routes.candy]) for(let s=0;s<length-1;s++) {
    assert.ok(Math.abs(heading(s+1)-heading(s))<.045);
    assert.ok(Math.abs(at(s+1).y-at(s).y)<.2);
  }
});

test('the chocolate river winds from side to side and runs well below the mat where they meet',()=>{
  const {at,river,stream}=routes.candy;
  let under=0, left=0, right=0;
  for(let s=0;s<length;s++) {
    const {x,y,z}=at(s), side=stream(-z)-x;
    if(Math.abs(side)<4.5) assert.ok(y-river(-z)>2.5,`the river at ${s} m`);
    if(Math.abs(side)<1) under++;
    if(side<-5) left++;
    if(side>5) right++;
  }
  assert.ok(under>8 && left>8 && right>8);
});
