import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {Scene,Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creatures} from './creatures.js';
import {habitat} from './sites.js';

// The shared renderer imports other species' models through Vite. Resolve those imports without it.
const hook=registerHooks({load(url,options,next) {
  if(url.endsWith('.glb?url')) return {format:'module',shortCircuit:true,source:'export default import.meta.url'};
  return next(url,options);
}});
const {hollowWildlife}=await import('./index.js').finally(()=>hook.deregister());

function wilds(sites,load,anticipate=false) {
  const player={x:0,z:16,y:1.62,vx:0,vz:0,hp:100};
  const ctx={player,fullWorld:true,quality:'phone',scene:new Scene(),targets:[],obstacles:[],
    height:()=>0,constrain:(x,z)=>({x,z}),active:()=>true,clearPath:()=>true,hurt:()=>'miss'};
  const stream=hollowWildlife(ctx,sites,load,{view:70,steps:[[16,.1],[34,.2]],anticipate});
  // Arrivals wait for their models, so let time pass between the frames.
  async function wait(frames) {
    for(let i=0;i<frames;i++) { stream.update(1/30); await new Promise(done=>setImmediate(done)); }
  }
  return {ctx,player,stream,wait};
}

test('one predicted den warms ahead of the walk, with no early collision or enemy',async()=>{
  const sites=[90,91].map(z=>({...habitat('tappinghunter',0,-z,0,z),id:'den-'+z}));
  const {ctx,player,stream,wait}=wilds(sites,null,true);
  Object.assign(player,{z:0,vz:-3});
  await stream.prepare();
  assert.equal(stream.forecast.started,0);
  await wait(15);
  assert.deepEqual(stream.forecast,{started:1,ready:1,reused:0,cancelled:0});
  assert.deepEqual([stream.count,ctx.targets.length,ctx.obstacles.length,ctx.scene.children.length],[0,0,0,0]);
  player.z=-4.5;
  await wait(2);
  assert.equal(stream.forecast.reused,1);
  assert.equal(stream.count,1);
  assert.equal(stream.state()[0].id,'den-90');
  player.vz=3;
  await wait(1);
  assert.equal(stream.forecast.cancelled,1);
  stream.dispose();
});

test('turning, repeating and jumping away discard speculative work, including a late arrival',async()=>{
  const pack=habitat('tappinghunter',0,-90,0,15);
  const {ctx,player,stream,wait}=wilds([pack],null,true);
  Object.assign(player,{z:0,vz:-3});
  stream.update(.033);
  player.vz=3;
  await wait(10);
  assert.equal(stream.forecast.cancelled,1);
  player.vz=-3;
  player.z=-.2;
  await wait(10);
  stream.reset(false);
  assert.equal(stream.forecast.cancelled,2);
  player.z=-.4;
  await wait(12);
  player.x=220;
  await wait(1);
  assert.equal(stream.forecast.cancelled,3);
  assert.equal(ctx.targets.length,0);
  player.x=0; player.z=-85;
  await wait(3);
  assert.equal(stream.count,1);
  stream.dispose();
});

test('the fairy ring breaks every live hunt, including airborne bolts and committed pack attacks',async()=>{
  async function load(url) {
    const data=await readFile(new URL(url));
    const loader=new GLTFLoader().register(()=>({name:'headless',loadTexture:async()=>new Texture()}));
    return loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  }
  // Stand inside each animal's hunting range. Duskcoil waits for a footstep.
  const near={claspwood:2,alarmcaller:2,silkslug:2,spindler:2,veilspinner:6,singlewing:5,
    duskcoil:2,glassbrood:4,lanternwyrm:5,seedling:1.25};
  for(const kind of Object.keys(creatures)) {
    const {ctx,player,stream}=wilds([{...habitat(kind,0,0,0,77),id:kind}],load);
    const ring=ctx.ring={safe:false};
    player.z=near[kind] ?? 4.2;
    player.yaw=0;
    let hits=0;
    ctx.hurt=()=>{ hits++; return 'hit'; };
    await stream.prepare();
    if(kind==='duskcoil') player.z-=.2;
    const attacking=()=>ctx.targets.find(t=>t.state==='lunge');
    for(let i=0;i<130 && !attacking();i++) stream.update(1/30);
    const lunging=attacking();
    assert.ok(lunging,kind+' never committed');
    assert.equal(hits,0,kind);
    if(kind==='glassbrood' || kind==='stormbell') lunging.frost={id:lunging.id,pace:0};
    ring.safe=true;
    for(let i=0;i<60;i++) {
      stream.update(.003);
      assert.ok(ctx.targets.every(t=>!t.engaged && t.state!=='lunge' && t.state!=='windup'),kind);
    }
    const [state]=stream.state();
    assert.ok(!state.flight && !state.spit,kind+' left a projectile behind');
    delete lunging.frost;
    for(let i=0;i<30;i++) stream.update(1/30);
    ring.safe=false;
    for(let i=0;i<9;i++) stream.update(1/30);
    assert.equal(hits,0,kind+' saved an attack for the exit');
    // The identical approach still hurts without the ring.
    stream.reset(false);
    if(kind==='duskcoil') player.z-=.2;
    for(let i=0;i<200 && !hits;i++) stream.update(1/30);
    assert.ok(hits,kind+' could no longer hurt the player');
    stream.dispose();
  }
});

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
