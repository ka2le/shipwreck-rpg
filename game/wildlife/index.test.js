import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Scene} from 'three';
import {habitat} from './sites.js';

// The shared renderer imports other species' models through Vite. Resolve those imports without it.
const hook=registerHooks({load(url,options,next) {
  if(url.endsWith('.glb?url')) return {format:'module',shortCircuit:true,source:'export default import.meta.url'};
  return next(url,options);
}});
const {hollowWildlife}=await import('./index.js').finally(()=>hook.deregister());

function wilds(sites) {
  const player={x:0,z:16,y:1.62,vx:0,vz:0,hp:100};
  const ctx={player,fullWorld:true,quality:'phone',scene:new Scene(),targets:[],obstacles:[],
    height:()=>0,constrain:(x,z)=>({x,z}),active:()=>true,clearPath:()=>true,hurt:()=>'miss'};
  const stream=hollowWildlife(ctx,sites,undefined,{view:70,steps:[[16,.1],[34,.2]]});
  // Arrivals wait for their models, so let time pass between the frames.
  async function wait(frames) {
    for(let i=0;i<frames;i++) { stream.update(1/30); await new Promise(done=>setImmediate(done)); }
  }
  return {ctx,player,stream,wait};
}

test('animals left far behind are let go, and are found again as they were left',async()=>{
  const pack={...habitat('tappinghunter',0,0,0,77),id:'pack',many:4}, snake={...habitat('duskcoil',0,-60,0,31),id:'snake'};
  const {ctx,player,stream,wait}=wilds([pack,snake]);
  await stream.prepare();
  await wait(20);
  assert.equal(ctx.targets.length,5);
  assert.ok(ctx.scene.children.length>=1);
  const [first,second]=ctx.targets.filter(t=>t.kind==='tappinghunter');
  first.hit({damage:999});
  second.hit({damage:20});
  const left=second.hp;
  player.z=400;
  await wait(8);
  assert.deepEqual([ctx.targets.length,ctx.obstacles.length,stream.state().length,ctx.scene.children.length],[0,0,0,0]);
  player.z=30;
  await wait(20);
  const back=ctx.targets.filter(t=>t.kind==='tappinghunter');
  assert.equal(back.length,4);
  assert.deepEqual(back.map(t=>t.hp).sort((a,b)=>a-b),[0,left,58,58]);
  assert.equal(stream.state().find(s=>s.id==='pack').members.filter(m=>m.state==='dead').length,1);
  // Starting over brings everybody back, also those who are out of sight just then.
  player.z=400;
  await wait(8);
  stream.reset(false);
  player.z=30;
  await wait(20);
  assert.ok(ctx.targets.filter(t=>t.kind==='tappinghunter').every(t=>t.hp===58));
  stream.dispose();
});

test('a short walk away lets nobody go, and a cell without ground stays empty',async()=>{
  let asked=0;
  const pack={...habitat('tappinghunter',0,0,0,77),id:'pack',many:2};
  const cliff={id:'cliff',kind:'tappinghunter',x:0,z:20,settle() { asked++; return null; }};
  const {ctx,player,stream,wait}=wilds([pack,cliff]);
  await stream.prepare();
  await wait(5);
  const met=[...ctx.targets];
  assert.equal(met.length,2);
  player.z=110;
  await wait(5);
  assert.equal(ctx.scene.children.length,0);
  assert.deepEqual(ctx.targets,met);
  player.z=400;
  await wait(5);
  assert.equal(ctx.targets.length,0);
  player.z=20;
  await wait(20);
  assert.equal(ctx.targets.length,2);
  assert.equal(asked,1);
  stream.dispose();
});
