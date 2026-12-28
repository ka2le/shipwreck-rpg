import test from 'node:test';
import assert from 'node:assert/strict';
import { AWAY, GATES, crossed, gate, inHollow, local, nearest, place } from './places.js';
import { choose, waymarks } from './choice.js';
import { RIM, bounds, fence, lay } from './hollow.js';
import { Noise } from '../../valley-01/util.js';

const { hypot, abs, sin, cos, PI }=Math;
const store=(text=null)=>({ text,read() { return this.text; },save(t) { this.text=t; } });

test('the way into a gap and back again leads to the same spot',()=>{
  for (const at of [...GATES,...GATES.map(g=>g.home)]) for (const [u,v] of [[0,0],[1.2,-3],[-2,5.5]]) {
    const p=place(at,u,v), l=local(at,p.x,p.z);
    assert.ok(hypot(l.u-u,l.v-v)<1e-9);
  }
});

test('the valley and the hollow never share a place',()=>{
  for (const g of GATES) {
    assert.equal(inHollow(g.x),false);
    assert.equal(inHollow(AWAY+g.home.x),true);
    assert.equal(nearest(g.x+1,g.z).g,g);
  }
});

test('only a step between the two trees counts as going through',()=>{
  for (const g of GATES) {
    const go=(u0,v0,u1,v1)=>{ const a=place(g,u0,v0), b=place(g,u1,v1); return crossed(g,g,a.x,a.z,b.x,b.z); };
    assert.equal(go(0,.2,0,-.1),1,'from the open side');
    assert.equal(go(.5,-.1,.4,.2),-1,'towards it');
    assert.equal(go(0,.4,1,.2),0,'in front of it');
    assert.equal(go(4,.2,4,-.2),0,'past the trees');
    // However long a frame takes, the point where the line is crossed decides.
    assert.equal(go(-6,3,6,-3),1); assert.equal(go(3,3,9,-3),0);
  }
});

test('two gates are known from the start and the others once somebody has come through them',()=>{
  const kept=store(), marks=waymarks([],kept);
  assert.deepEqual(marks.list().sort(),['meadow','ridge']);
  assert.equal(marks.wake('river'),true);
  assert.equal(marks.wake('river'),false);
  assert.ok(waymarks([],kept).has('river'),'on the next visit too');
  marks.forget();
  assert.deepEqual(waymarks([],kept).list().sort(),['meadow','ridge']);
  assert.ok(waymarks([],{ read() { throw Error('no storage'); },save() { throw Error('no storage'); } }).has('ridge'));
  assert.ok(waymarks([],store('null')).has('ridge'));
  assert.ok(waymarks([],store('nonsense')).has('ridge'));
});

test('the valley gathers around the gate somebody walks up to and stays there while they are in it',()=>{
  const ahead=(from,to)=>{ const d=hypot(to.x-from.x,to.z-from.z); return { x:(to.x-from.x)/d,z:(to.z-from.z)/d }; };
  for (const g of GATES) for (const h of GATES) {
    const eye=place(g.home,0,-3.5), look=ahead(eye,g.home);
    assert.equal(choose(GATES,h,eye,look),g);
  }
  const ridge=gate('ridge'), eye=place(ridge.home,.6,-1.5);
  for (const g of GATES) assert.equal(choose(GATES,ridge,eye,ahead(eye,g===ridge ? { x:0,z:0 } : g.home)),ridge);
  // Somebody in the middle who looks around a little does not send it back and forth.
  const middle={ x:0,z:4 }, first=choose(GATES,null,middle,ahead(middle,ridge.home));
  let changes=0, now=first;
  for (let i=0; i<200; i++) { const a=.05*sin(i*.7)+PI, next=choose(GATES,now,middle,{ x:sin(a),z:cos(a) }); if (next!==now) changes++; now=next; }
  assert.ok(changes<=1);
});

test('nobody gets out of the hollow except through an open gap',()=>{
  const { solids }=bounds();
  for (const wide of [false,true]) {
    const keep=fence(solids,()=>wide);
    for (let n=0; n<360; n++) {
      const a=n/360*2*PI; let x=0, z=2;
      for (let i=0; i<900; i++) {
        const p=keep(x+sin(a)*.06,z+cos(a)*.06); x=p.x; z=p.z;
        const out=GATES.find(g=>{ const l=local(g.home,x,z); return l.v>=0 && abs(l.u)<g.apart; });
        if (out) { assert.ok(wide,out.id+' is shut'); break; }
      }
      const through=GATES.some(g=>{ const l=local(g.home,x,z); return abs(l.v)<2 && abs(l.u)<g.apart; });
      assert.ok(through || hypot(x,z)<=RIM+.8,`${n} degrees: ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('every gap can be walked up to from the middle of the hollow',()=>{
  const { solids }=bounds(), keep=fence(solids,()=>true);
  for (const g of GATES) {
    let x=0, z=0, i=0;
    for (; i<900 && local(g.home,x,z).v<0; i++) {
      const to=local(g.home,x,z).v<-3 ? place(g.home,0,-2) : place(g.home,0,1), d=hypot(to.x-x,to.z-z);
      ({ x,z }=keep(x+(to.x-x)/d*.07,z+(to.z-z)/d*.07));
    }
    assert.ok(i<900,g.id);
  }
});

test('the ground goes on without a step where the two lands meet',()=>{
  const outside=(g,u,v)=>.13*g.slot-.05*u+.08*v, height=lay(Noise(17653),outside);
  for (const g of GATES) for (const u of [-1.5,0,1.5]) {
    const p=place(g.home,u,0);
    assert.ok(abs(height(p.x,p.z)-outside(g,u,0))<1e-6,g.id);
    // and the way up to it is no wall
    for (let v=-6; v<0; v+=.2) { const a=place(g.home,u,v), b=place(g.home,u,v+.2); assert.ok(abs(height(a.x,a.z)-height(b.x,b.z))<.2,g.id+' '+v.toFixed(1)); }
  }
});
