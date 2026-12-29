// What the river that climbs the cliff does besides being water: it is heard from far off, it turns the eyes of whoever
// rides it out over the gorge, it brings fish and wreckage up with it, and it has left something on its upper shore.
import * as T from 'three';
import { dressBanks } from '../rising-falls-02/banks.js';
import { Rand, lerp, smooth, TAU, wrapPi } from '../valley-01/util.js';
import { BRIDGE, BROW, FALLS } from './environment/valley/gorge.js';
import { TOUCH, WHOLE, course, girth } from './environment/valley/rise.js';
import { shoal, strake } from './sky-flotsam.js';
import { seaworn, wreck } from './sky-wreckage.js';
import { voices } from './sky-sounds.js';
import { POTION, TREASURES, draw } from './satchel/treasures.js';

const { abs, atan2, cos, hypot, max, min, sin, sqrt, PI }=Math;
const REACH=140;
// Washed up around the pool: x and z from its middle, a turn, how much it leans, its size.
const ASHORE={
  chest:[-8.6,2.3,1.15,.12,1.05], barrel:[-6.9,7.1,.6,1.38,1], crate:[-7.2,-6.6,.4,.22,.95],
};
const PLANKS=[[-8.4,-.6,.5,1.1],[-7.7,.7,1.9,1.35],[-7.9,-4.5,2.6,1.2],[-5.1,8.1,.2,1.4],[-3.4,-9.2,3.0,1.15],[-9.6,4.6,1.2,1.5]];

export function createUpriver(ctx,footing) {
  const { player,scene,shared,height,targets,forest }=ctx, phone=ctx.quality==='phone';
  // The ledges, wet joints and shingle use the same water texture and
  // clock as the upward current. They leave with the valley's geometry.
  dressBanks(scene,ctx.world.land,ctx.quality,ctx.seed);
  const root=new T.Group(), say=voices(ctx), worn=seaworn(shared), random=Rand(907);
  root.name='What the river carries';
  scene.add(root);
  const instanced=(geometry,material,count,name)=>{
    const mesh=new T.InstancedMesh(geometry,material,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.name=name; mesh.receiveShadow=true; mesh.frustumCulled=false;
    root.add(mesh);
    return mesh;
  };
  const M=new T.Matrix4(), at=new T.Vector3(), dir=new T.Vector3(), spin=new T.Quaternion(), roll=new T.Quaternion(), size=new T.Vector3(), up=new T.Vector3(0,1,0), nose=new T.Vector3(-1,0,0), axis=new T.Vector3();
  const none=new T.Matrix4().makeScale(0,0,0);

  // ---- on the shore ----
  const place=(x,z,yaw,lean,scale,lift=0)=>{
    const X=BROW.x+x, Z=BROW.z+z, y=height(X,Z);
    const n=dir.set(height(X-.3,Z)-height(X+.3,Z),.6,height(X,Z-.3)-height(X,Z+.3)).normalize();
    spin.setFromUnitVectors(up,n).multiply(roll.setFromAxisAngle(up,yaw)).multiply(roll.setFromAxisAngle(axis.set(1,0,0),lean));
    return { x:X,y:y+lift,z:Z,matrix:new T.Matrix4().compose(at.set(X,y+lift,Z),spin,size.setScalar(scale)) };
  };
  const drifting=phone ? 2 : 4, planks=instanced(strake(97),worn,PLANKS.length+drifting,'Planks');
  PLANKS.forEach(([x,z,yaw,scale],i)=>planks.setMatrixAt(i,place(x,z,yaw,.05*(i%3-1),scale,.02).matrix));
  const barrels=instanced(wreck('barrel'),worn,2,'Barrels'), crates=instanced(wreck('crate'),worn,1,'Crate'), chests=instanced(wreck('chest'),worn,1,'Chest');
  const kinds={ chest:{ mesh:chests,body:.42,tall:.58 },barrel:{ mesh:barrels,body:.4,tall:.6 },crate:{ mesh:crates,body:.44,tall:.75 } };
  // Half sunk in the bank, and open to a blow like anything else that is made of planks.
  const boxes=Object.entries(ASHORE).map(([kind,[x,z,yaw,lean,scale]])=>{
    const { mesh,body,tall }=kinds[kind], spot=place(x,z,yaw,lean,scale,kind==='barrel' ? .33 : -.07);
    return { id:'ashore-'+kind,kind,prop:true,hp:1,maxHp:1,radius:.5*scale,bodyRadius:body*scale,engaged:false,state:'lies',x:spot.x,y:spot.y+.5*tall*scale,z:spot.z,
      lay() { this.hp=1; this.bodyRadius=body*scale; mesh.setMatrixAt(0,spot.matrix); mesh.instanceMatrix.needsUpdate=true; },
      hit({ dx=0,dz=0 }) {
        if(!this.hp) return 'miss';
        this.hp=0; this.bodyRadius=0;
        const dust=ctx.sky?.dust, from={ x:spot.x,y:spot.y+.15,z:spot.z };
        say('smash',spot);
        dust?.chips(from,phone ? 12 : 22,{ tone:kind==='chest' ? 3 : 0,size:.3*scale,up:.4,force:1.05,height,push:{ x:dx*1.6,z:dz*1.6 } });
        dust?.puff(from,.55,4,.35,.7);
        mesh.setMatrixAt(0,none); mesh.instanceMatrix.needsUpdate=true;
        if(kind==='chest') hoard().forEach((id,i,all)=>{
          const a=atan2(player.x-spot.x,player.z-spot.z)+(i-(all.length-1)/2)*.8, to=ctx.constrain(spot.x+1.05*sin(a),spot.z+1.05*cos(a));
          ctx.drops?.drop(id,to,{ from:{ x:spot.x,y:spot.y+.4,z:spot.z },delay:.08+.11*i,toss:true });
        });
        return 'hit';
      } };
  });
  targets.push(...boxes);
  // It took a long way up to get here: one of the rare things, if there is one the walker has not seen.
  function hoard() {
    const found=ctx.satchel?.bag.found ?? new Map(), rare=TREASURES.filter(t=>t.artefact), fresh=rare.filter(t=>!found.has(t.id));
    const pick=fresh.length ? fresh : rare;
    return [pick[Math.floor(Math.random()*pick.length)].id,draw(Math.random,{ found }).id,POTION.id];
  }

  // ---- in the stream ----
  const swimmers=phone ? 6 : 12, { mesh:fish,life }=shoal(shared,swimmers);
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage); fish.frustumCulled=false; fish.receiveShadow=true;
  root.add(fish);
  const riders=[];
  for(let i=0;i<swimmers;i++) riders.push({ fish:true,mesh:fish,index:i,scale:random.range(.8,1.35),out:random.range(.15,1.1) });
  for(let i=0;i<drifting;i++) riders.push({ mesh:planks,index:PLANKS.length+i,scale:random.range(.8,1.4),out:.5 });
  riders.push({ mesh:barrels,index:1,scale:1,out:.8 });
  // They come up the gorge, go up with the water and stay in the pool for a while. Then others follow.
  riders.forEach((r,i)=>Object.assign(r,{ side:random.range(-.85,.85),seed:random()*TAU,comes:r.fish ? 5 : 13,stays:r.fish ? .5 : 7,time:0 }));
  for(const r of riders) { r.whole=r.comes+WHOLE+r.stays+random.range(1,r.fish ? 9 : 5); r.time=random()*r.whole; }
  const c={};
  function carry(r,dt) {
    const before=r.time;
    r.time+=dt;
    if(r.time>r.whole) { r.time-=r.whole; r.side=random.range(-.85,.85); }
    const { comes,stays,seed,fish:alive }=r, t=r.time-comes;
    let show=1;
    if(t<0) {
      const k=r.time/comes, far=lerp(alive ? 17 : 40,4.6,k*k*(1.7-.7*k)), a=lerp(r.side*(alive ? .5 : .16),r.side*1.2,k*k);
      at.set(FALLS.x+11.2+far*cos(a),FALLS.pool-(alive ? .5-.45*k : .02)+.04*sin(r.time*1.7+seed),FALLS.z+far*sin(a)*1.1);
      dir.set(-cos(a),.15*k,-sin(a));
      show=smooth(0,.12,k);
    } else if(t<WHOLE) {
      course(t,c);
      const { deep,wide }=girth(c.u,c.u<1 ? c.y-FALLS.pool : 99), l=hypot(c.vx,c.vy), bob=.35*sin(t*1.9+seed), s=max(-.92,min(.92,r.side+.12*sin(t*1.1+seed))), out=deep*sqrt(1-.85*s*s)+r.out*smooth(.02,.2,c.u)+bob*.4-.1;
      at.set(c.x+c.vy/l*out,c.y-c.vx/l*out,FALLS.z+s*wide);
      dir.set(c.vx,c.vy,.9*sin(t*2.3+seed)).normalize();
      if(before<comes) r.heard=false;
    } else {
      const s=t-WHOLE;
      if(!r.heard) {
        r.heard=true;
        if(hypot(player.x-TOUCH.x,player.z-TOUCH.z)<30 && player.y>FALLS.top-6 && before>=comes) {
          const spot={ x:TOUCH.x+.4,y:BROW.level,z:FALLS.z+r.side*5.6 };
          ctx.sky?.dust?.splash(spot,alive ? .5 : .8); say(alive ? 'fish' : 'plank',spot,.3);
        }
      }
      const k=min(1,s/stays);
      at.set(TOUCH.x-(alive ? 1.2 : 5.2)*k-.2,BROW.level-(alive ? 1.2*k : .55*(1-smooth(0,1.1,s))+.9*smooth(.72,1,k)),FALLS.z+r.side*lerp(6.2,5.2,k));
      at.y+=alive ? 0 : .05*sin(s*2.1+seed);
      dir.set(-1,alive ? -.8 : 0,.3*r.side).normalize();
      show=k<1 ? 1 : 0;
    }
    // The final arc of a plank or fish can cross the pool between frames.
    if(ctx.world.contacts && t>WHOLE-.6 && before<comes+WHOLE) {
      if(r.last && before>comes+WHOLE-.6) ctx.world.contacts.fall(r,r.last,at.x,at.y,at.z,alive ? .3 : .65);
      (r.last ??=new T.Vector3()).copy(at);
    }
    // Not right in front of the eyes of somebody on the way up.
    if(footing.ride) show*=smooth(1,2.3,hypot(at.x-player.x,at.y-player.y,at.z-player.z)-.4*r.scale);
    if(show<=0) { r.mesh.setMatrixAt(r.index,none); return; }
    spin.setFromUnitVectors(nose,dir);
    const turning=t>0 && t<WHOLE;
    if(alive) spin.multiply(roll.setFromAxisAngle(axis.set(1,0,0),seed+.8*sin(r.time*1.3+seed)));
    else {
      r.turn=(r.turn ?? 0)+dt*(turning ? 1.1 : 0);
      if(t>=WHOLE) r.turn*=1-min(1,dt*1.4);
      spin.multiply(roll.setFromAxisAngle(axis.set(sin(seed),cos(seed),.4).normalize(),r.turn));
    }
    r.mesh.setMatrixAt(r.index,M.compose(at,spin,size.setScalar(r.scale*show)));
    if(alive) life.setXYZ(r.index,r.time*(turning ? 26 : 15)+seed,.9,0);
  }

  // ---- heard ----
  let rumble,hiss,force=0;
  function voice(dt) {
    if(!forest?.ctx) return;
    rumble ??=forest.layer(260,0,0,-.12); hiss ??=forest.layer(2200,0,0,.14);
    const y=player.y-1.62, d=hypot(player.x-FALLS.x-5,max(0,FALLS.pool-y,y-FALLS.top-6),player.z-FALLS.z), top=hypot(player.x-TOUCH.x,(y-BROW.level)*1.5,player.z-TOUCH.z);
    // Down in the gorge the walls hold the sound. From the wood above it is only a breath.
    const walls=smooth(-14,-38,y), near=smooth(105,30,d)*lerp(.45,1,walls), close=smooth(34,7,d)*lerp(.5,1,walls), land=smooth(30,4,top), rides=footing.ride ? .4 : 0;
    const now=forest.ctx.currentTime;
    force+=(1-force)*min(1,dt);
    rumble.setTargetAtTime(force*(.15*near+.5*close+.26*land+rides*.7),now,.2);
    hiss.setTargetAtTime(force*(.026*near+.10*close+.13*land+rides*.24),now,.16);
  }

  // ---- seen from the stream ----
  // First up along the water, then round and out over the gorge while the bridge sinks away below, and over the edge
  // with the whole valley in front. Whoever looks around for themselves is left to it.
  let guide=null;
  function lead() {
    const { ride }=footing;
    if(!ride) { guide=null; return; }
    if(guide?.ride!==ride) {
      // Leave an existing storm alone, but don't start a new one overhead
      // while the rider cannot sidestep falling debris.
      ctx.sky.defer(12);
      const off=wrapPi(PI/2-player.yaw);
      guide={ ride,yaw:player.yaw,pitch:player.pitch,off,
        free:ctx.reduced || ride.returning || abs(off)>.5 || abs(player.pitch-.1)>.5 || ride.age>.6 };
    }
    if(guide.free) return;
    if(guide.aim && (player.yaw!==guide.aim.yaw || player.pitch!==guide.aim.pitch)) { guide.free=true; return; }
    const { age,u }=ride, turn=smooth(.16,1.02,u);
    // Let the bridge sink away, then face an open bank. Walking straight
    // on after the splash takes you out of the water clear of the lip.
    const bank=smooth(1.36,2,u);
    player.yaw=guide.yaw+guide.off*smooth(0,1.5,age)-3.08*turn-1.10*bank;
    player.pitch=lerp(guide.pitch,.92,smooth(.1,1.9,age))-1.23*smooth(.14,.8,u)-.19*smooth(.9,1.4,u)+.44*bank;
    guide.aim={ yaw:player.yaw,pitch:player.pitch };
  }

  function reset() {
    for(const box of boxes) box.lay();
    planks.instanceMatrix.needsUpdate=true;
    guide=null;
    if((player.x===BRIDGE.x && player.z===BRIDGE.z) || hypot(player.x-BROW.x,player.z-BROW.z)<12)
      ctx.sky.defer(30);
  }
  reset();
  return {
    update(dt) {
      lead(); voice(dt);
      root.visible=hypot(player.x-FALLS.x,player.z-FALLS.z)<REACH;
      if(!root.visible || dt<=0) return;
      for(const r of riders) carry(r,dt);
      for(const mesh of [fish,planks,barrels]) mesh.instanceMatrix.needsUpdate=true;
      life.needsUpdate=true;
    },
    reset,
    state:()=>({ ride:footing.ride && { ...footing.ride },guided:!!guide && !guide.free,ashore:boxes.filter(b=>b.hp).map(b=>b.kind) }),
    dispose() {
      root.removeFromParent();
      for(const mesh of [fish,planks,barrels,crates,chests]) { mesh.geometry.dispose(); mesh.dispose(); }
      worn.dispose(); fish.material.dispose();
    }
  };
}
