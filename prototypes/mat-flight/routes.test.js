import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { length, levels } from './flight.js';
import { fullLength, routes } from './routes.js';
import { createOpenings } from './openings.js';

test('every long flight keeps the Turtle course, then has as many new stars, in a different order',()=>{
  assert.equal(fullLength,length*2);
  for(const {id,turns,longTurns} of levels) {
    const extra=longTurns.slice(turns.length);
    assert.deepEqual(longTurns.slice(0,turns.length),turns);
    assert.equal(extra.length,turns.length);
    assert.notDeepEqual(extra.map(t=>t.dir),turns.map(t=>t.dir));
    assert.equal(new Set(extra.map(t=>t.dir)).size,4);
    assert.ok(extra[0].s>length && extra.at(-1).s<fullLength-20);
    for(let i=1;i<longTurns.length;i++) assert.ok(longTurns[i].s-longTurns[i-1].s>=30,id);
  }
});

test('one prepared landscape can show the extension and switch back to Turtle without an extra star',async()=>{
  const {turns,longTurns}=levels.find(l=>l.id==='reef');
  const scene=new Scene(), obstacles=[];
  const show=await createOpenings(scene,{breathe(){}},routes.reef,longTurns,group=>obstacles.push(group));
  const approach={distance:length,index:turns.length};
  const star=show({...approach,turns:longTurns},1);
  assert.ok(star?.visible);
  assert.ok(obstacles[turns.length].visible);
  const meshes=[];
  scene.traverseVisible(o=>{ if(o.isMesh) meshes.push(o); });
  // The smiling face and its own outline are the only solid shapes.
  assert.ok(meshes.length>0 && meshes.every(o=>o.parent===star));
  assert.equal(show({...approach,turns},2),null);
  assert.ok(obstacles.every(o=>!o.visible));
});

test('movement uses metres along every winding route and keeps its heading across the start and finish',()=>{
  for(const route of Object.values(routes)){
    assert.equal(route.heading(-4),route.heading(0));
    assert.equal(route.heading(fullLength+6),route.heading(fullLength));
    // The opening half of the forest follows the existing winter trail.
    for(let s=route===routes.forest ? Math.floor(length) : 0;s<fullLength-1;s++){
      assert.ok(route.at(s+1).z<route.at(s).z);
      assert.ok(Math.abs(route.at(s).distanceTo(route.at(s+1))-1)<.01,`at ${s} m`);
      assert.ok(Math.abs(route.heading(s+1)-route.heading(s))<.06,`at ${s} m`);
    }
  }
});

test('Monster Grove skims the ground and leaves room below every root opening',()=>{
  const {at,height,heading}=routes.weave;
  for(let s=0;s<fullLength;s++){
    const p=at(s), clearance=p.y-height(p.x,p.z);
    assert.ok(clearance>1.8 && clearance<3.2);
  }
  for(const {s,x,y,kind} of levels.find(l=>l.id==='weave').longTurns) {
    assert.equal(kind,'root');
    const p=at(s), a=heading(s);
    const ground=height(p.x+x*Math.cos(a),p.z-x*Math.sin(a));
    assert.ok(p.y+y+.57-1.8>ground);
  }
});

test('Snow Peaks climbs above the clouds, dives through two arches and finishes higher',()=>{
  const {at}=routes.rush;
  const gates=levels.find(l=>l.id==='rush').longTurns;
  assert.ok(gates.every(g=>g.kind==='ice' && at(g.s).y>110));
  const [first,second]=gates.filter(g=>g.dir==='Down');
  assert.ok(at(first.s).y-at(second.s).y>10);
  assert.ok(at(length).y-at(0).y>30);
  assert.ok(at(fullLength).y-at(length).y>8);
});

test('Coral Reef and Candy Land leave room below the mat, its edges and every opening',()=>{
  for(const id of ['reef','candy']) {
    const {at,height,heading}=routes[id];
    // How far a point beside and above the trail is from the ground below it.
    const room=(s,x,y)=>{ const p=at(s), a=heading(s); return p.y+y-height(p.x+x*Math.cos(a),p.z-x*Math.sin(a)); };
    for(let s=0;s<fullLength;s++) for(const x of [-1.2,0,1.2]) assert.ok(room(s,x,0)>2,`${id} at ${s} m`);
    for(const {s,x,y,kind} of levels.find(l=>l.id===id).longTurns) {
      assert.equal(kind,id==='reef'?'coral':'candy');
      for(let i=0;i<=16;i++) {
        const t=Math.PI*i/16;
        assert.ok(room(s,x+1.69*Math.cos(t),y+.57-1.69*Math.sin(t))>.4,`${id} opening at ${s} m`);
      }
    }
  }
});

test('Coral Reef and Candy Land are gentle rides',()=>{
  for(const {at,heading} of [routes.reef,routes.candy]) for(let s=0;s<fullLength-1;s++) {
    assert.ok(Math.abs(heading(s+1)-heading(s))<.045);
    assert.ok(Math.abs(at(s+1).y-at(s).y)<.2);
  }
});

test('the chocolate river winds from side to side and runs well below the mat where they meet',()=>{
  const {at,river,stream}=routes.candy;
  let under=0, left=0, right=0;
  for(let s=0;s<fullLength;s++) {
    const {x,y,z}=at(s), side=stream(-z)-x;
    if(Math.abs(side)<4.5) assert.ok(y-river(-z)>2.5,`the river at ${s} m`);
    if(Math.abs(side)<1) under++;
    if(side<-5) left++;
    if(side>5) right++;
  }
  assert.ok(under>8 && left>8 && right>8);
});
