import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAKE, TARNS } from './geography.js';
import { createRipples } from './ripples.js';

function shore() {
  // The left bank is dry. Beyond the shore a sloping stream meets the lake.
  const ice=TARNS.find(t=>t.id==='ice');
  const land={
    tarns:TARNS,
    probe(x,z) {
      if(x===ice.x) return {level:ice.y,pool:.5,y:ice.y-.1};
      return {level:z>0 ? LAKE+.2*z : -1e3,dryBed:x>30,y:x<0 ? LAKE+1 : LAKE-.4};
    }
  };
  const contacts={epoch:0,walker:null,animals:[],impacts:[]};
  const {update,uniforms:{uWaveCount,uRipples}}=createRipples(land,contacts);
  return {contacts,update,count:()=>uWaveCount.value,fronts:uRipples.value};
}

test('only grounded wading strides disturb water, once even with a second view',()=>{
  const {contacts,update,count,fronts}=shore();
  const p=contacts.walker={id:'walker',grounded:true,x:1,y:LAKE-.35,z:-1,yaw:0,walked:0,radius:.3};
  update(1,.1);
  assert.equal(count(),0);
  p.walked=.7; p.z-=.7;
  update(1.1,0); assert.equal(count(),0);
  update(1.1,.1);
  assert.equal(count(),1);
  const first=fronts[0].clone();
  assert.ok(first.x<p.x && first.y===p.z);
  update(1.1,.1);
  assert.deepEqual(fronts[0],first);
  update(1.2,.1);
  assert.ok(fronts[0].z>first.z && fronts[0].w<first.w);
  p.walked+=.88; p.z-=.88;
  update(1.3,.1);
  assert.ok(fronts[1].x>p.x);
  p.y=LAKE+.1; p.z-=.88; p.walked+=.88;
  update(1.4,.1);
  p.grounded=false; p.y=LAKE-.15; p.z-=.88; p.walked+=.88;
  update(1.5,.1);
  assert.equal(count(),2);
  p.grounded=true;
  update(1.6,.1);
  assert.equal(count(),3);
  update(3.5,.1);
  assert.equal(count(),0);
});

test('a moving animal leaves spaced prints and a transfer clears both tracks and rings',()=>{
  const {contacts,update,count,fronts}=shore();
  const hoof={id:'digger',grounded:true,x:2,y:LAKE-.1,z:0,radius:.55};
  contacts.animals.push(hoof);
  update(.1,.1);
  hoof.x+=.45; update(.2,.1);
  assert.equal(count(),0);
  hoof.x+=.45; update(.3,.1);
  assert.equal(count(),1);
  assert.equal(fronts[0].x,hoof.x);
  assert.ok(Math.abs(fronts[0].y)<hoof.radius);
  update(.4,.1);
  assert.equal(count(),1);
  contacts.epoch++;
  update(.5,0);
  assert.equal(count(),0);
  hoof.x+=1;
  update(.5,.1);
  assert.equal(count(),0);
  contacts.animals.length=0; update(.6,.1);
  contacts.animals.push(hoof); hoof.x+=1;
  update(.7,.1);
  assert.equal(count(),0);
});

test('a descending segment crosses the local level once, including a fast oblique fall',()=>{
  const {contacts,update,count,fronts}=shore();
  const piece={id:1,radius:.4,fromX:2,fromY:LAKE+1,fromZ:0,x:5,y:LAKE-1,z:5};
  contacts.impacts.push(piece);
  update(1,.1);
  assert.equal(count(),1);
  assert.equal(fronts[0].x,3);
  assert.ok(Math.abs(fronts[0].y-5/3)<1e-6);
  update(1.1,.1);
  assert.equal(count(),1);
  contacts.impacts[0]={...piece,id:2,y:LAKE+1.1};
  update(1.2,.1);
  contacts.impacts[0]={...piece,id:3,y:LAKE+2,fromY:LAKE+3};
  update(1.3,.1);
  assert.equal(count(),1);
});

test('dry land, an old riverbed and the ice cannot splash, and simultaneous hits stay bounded',()=>{
  const {contacts,update,count,fronts}=shore();
  const ice=TARNS.find(t=>t.id==='ice');
  const hit=(id,x,y=LAKE)=>({id,radius:.5,fromX:x,fromY:y+1,fromZ:0,x,y:y-1,z:0});
  contacts.impacts.push(hit(1,-2),hit(2,31),hit(3,ice.x,ice.y));
  update(1,.1);
  assert.equal(count(),0);
  contacts.impacts.length=0;
  for(let i=0;i<48;i++) contacts.impacts.push(hit(i+4,2));
  update(1.1,.1);
  assert.equal(count(),fronts.length);
  assert.ok(count()<=10);
});
