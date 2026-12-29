import * as T from 'three';
import { Rand, lerp, smooth, TAU } from '../../valley-01/util.js';
import { POTION, thing } from '../satchel/treasures.js';
import { voices } from '../sky-sounds.js';
import { glowMap } from './glow.js';
import { remains } from './haul.js';
import { MATERIALS } from '../sword/progression.js';

const {hypot,sin,cos,abs,max,min,PI}=Math;
const HOVER=.3, STAY=150;

// Each species has its own roll. A barren hunt makes the next one fruitful.
// The rare guardians cannot all turn up empty in a single walk.
const chance={rat:.58,thornprowler:.78,singlewing:.6,tappinghunter:.6,barkjaw:.75,rimeantler:.77,vent:.88};
export function creatureParts(gear,random) {
  const protectedKills=new Map();
  return kind=>{
    if(!gear?.needed(kind)) return 0;
    const owed=protectedKills.get(kind) ?? 0;
    if(owed>0) protectedKills.set(kind,owed-1);
    else if(random()>=chance[kind]) {
      protectedKills.set(kind,kind==='vent' ? 3 : 1);
      return 0;
    }
    // Both spines can come free. Enough for the first socket in the cave and fern wood.
    const pair=kind==='thornprowler' && (owed || random()<.45);
    return Math.min(pair ? 2 : 1,MATERIALS[kind].need-gear.stock[kind]);
  };
}

// Treasure and potions that lie about: thrown down by the whirlpool or left by the slain. They hang a
// little above the ferns and turn, and the walker takes them up in passing.
export function createDrops(ctx,seed=Math.floor(Math.random()*2**32)) {
  const {scene,stock,player,targets,height}=ctx, map=glowMap();
  const random=Rand(seed), root=new T.Group(), slots=[], spent=new Set(), parts=creatureParts(ctx.gear,random);
  root.name='Treasure on the ground';
  scene.add(root);
  const shadow=new T.MeshBasicMaterial({map,color:0x100a04,transparent:true,opacity:.62,depthWrite:false});
  const flat=new T.PlaneGeometry(1,1).rotateX(-PI/2);
  for(let i=0;i<14;i++) {
    const piece=stock.piece('coin');
    const light=kind=>new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,blending:T.AdditiveBlending,opacity:kind}));
    const beam=light(.4), star=light(.8), shade=new T.Mesh(flat,shadow);
    root.add(piece,beam,star,shade);
    slots.push({piece,beam,star,shade,id:null});
  }
  const say=voices(ctx);
  let clock=0;
  function hide(slot) {
    slot.id=null;
    for(const part of [slot.piece,slot.beam,slot.star,slot.shade]) part.visible=false;
  }
  slots.forEach(hide);

  // from is where it starts. It falls in a long turn from the sky, or is tossed up from the ground.
  function drop(id,{x,z},{from,delay=0,time,toss=false}) {
    const material=MATERIALS[id];
    let slot=slots.find(s=>!s.id);
    if(!slot) {
      // Storm debris and spare flasks can't displace a rare plate.
      const spare=slots.filter(s=>!MATERIALS[s.id]);
      if(!spare.length && !material) return;
      slot=(spare.length ? spare : slots).reduce((a,b)=>a.age>b.age ? a : b);
    }
    const kind=material ? {size:id==='vent' ? .48 : .36} : thing(id);
    Object.assign(slot,{id,x,z,y:height(x,z),from:{...from},toss,time:time ?? (toss ? .74 : random.range(1.7,2.3)),
      age:0,turn:random()*TAU,spin:random.range(5,9)*random.sign(),landed:false});
    slot.t=-delay-slot.time;
    slot.piece.become(id);
    slot.piece.scale.setScalar(kind.size);
    const colour=material?.colour ?? (id===POTION.id ? 0xff4a3c : kind.artefact ? 0x7fffe6 : 0xffc65a);
    slot.beam.material.color.setHex(colour);
    slot.star.material.color.setHex(id===POTION.id ? 0xff9a86 : 0xfff0c4);
    slot.size=kind.size;
    return slot;
  }
  // Something died. See whether it had been keeping anything.
  function search() {
    for(const t of targets) {
      // Streaming reuses rigs for different dens. Track the resident by id.
      if(t.hp>0) { spent.delete(t.id); continue; }
      if(t.hp!==0 || t.empty || spent.has(t.id)) continue;
      spent.add(t.id);
      const count=parts(t.kind);
      const id=count ? t.kind : remains(random,ctx.satchel.bag,{kind:t.kind,big:(t.radius ?? 0)>.75});
      if(!id) continue;
      const dx=player.x-t.x, dz=player.z-t.z, d=max(.01,hypot(dx,dz)), out=min(.95,d*.5);
      for(let i=0;i<(count || 1);i++) {
        const sideways=count===2 ? i-.5 : random.range(-.3,.3);
        const spot=ctx.constrain(t.x+(dx*out+dz*sideways)/d,t.z+(dz*out-dx*sideways)/d);
        drop(id,spot,{from:{x:t.x,y:height(t.x,t.z)+.4,z:t.z},delay:.28+i*.1,toss:true});
      }
    }
  }
  function update(dt) {
    if(dt<=0) return;
    clock+=dt;
    search();
    for(const s of slots) {
      if(!s.id) continue;
      s.t+=dt;
      const {t,piece,beam,star,shade,x,y,z,size,time}=s;
      if(t<-time) continue;
      s.age+=dt;
      const rest=y+HOVER+size*.5, away=hypot(player.x-x,player.z-z), feet=player.y-1.62;
      let lift=0, lit=1;
      if(t<0) {
        const u=-t/time, v=1-u;
        if(s.toss) {
          piece.position.set(lerp(x,s.from.x,u),lerp(y+size*.45,s.from.y,u)+3.1*u*v,lerp(z,s.from.z,u));
        } else {
          // Still wound up in the turn of the wind when it leaves the cloud.
          const a=s.turn+u*4.5, r=2.6*u*v;
          piece.position.set(lerp(x,s.from.x,u*u)+r*cos(a),lerp(y+size*.45,s.from.y,1-v*v*(1.35-.35*v)),lerp(z,s.from.z,u*u)+r*sin(a));
        }
        piece.rotation.set(t*s.spin,s.turn+t*s.spin*.6,0);
        lift=piece.position.y-y;
      } else {
        if(!s.landed) { s.landed=true; say('clink',s); }
        // Two bounces, then it rises and hangs there.
        const bounce=.3*abs(sin(t*8.4))*(1-smooth(.05,.62,t)), hover=smooth(.55,1.5,t);
        const end=1-smooth(STAY-2,STAY,t);
        piece.position.set(x,lerp(y+size*.45+bounce,rest+.045*sin(clock*1.9+s.turn),hover),z);
        piece.rotation.set(sin(t*13)*.7*(1-smooth(.05,.7,t)),s.turn+t*1.15,0);
        piece.scale.setScalar(size*end);
        lift=piece.position.y-y;
        lit=end;
        if(t>STAY) { hide(s); continue; }
        const material=MATERIALS[s.id];
        if(t>.2 && away<(material ? 1.65 : 1.25) && abs(feet-y)<1.7 && player.hp>0 && !player.debugFlight) {
          if(material) {
            if(ctx.gear.gather(s.id)) say('clink',s,.46);
          } else ctx.satchel.gather(s.id,piece.position);
          hide(s);
          continue;
        }
      }
      piece.visible=true;
      const flash=max(0,sin(clock*2.3+s.turn))**10, far=smooth(3,15,away);
      beam.visible=star.visible=lit>0;
      beam.position.set(x,t<0 ? piece.position.y : y+.75+far*.35,z);
      beam.scale.set(.34+.16*far,t<0 ? 2.4 : 1.7+far*1.3,1);
      beam.material.opacity=lit*(t<0 ? .8 : lerp(.17,.5,far)+.1*flash);
      star.position.copy(piece.position);
      const wide=size*(1.5+1.5*flash);
      star.scale.set(wide,wide,1);
      star.material.opacity=lit*(.12+.42*flash+(t<0 ? .4 : 0));
      shade.visible=lift<2.2;
      shade.position.set(x,y+.03,z);
      shade.scale.setScalar(size*lerp(1.9,.7,min(1,lift*.45)));
    }
  }
  function reset() { slots.forEach(hide); spent.clear(); }
  return {
    drop, update, reset,
    state:()=>slots.filter(s=>s.id).map(({id,x,y,z,landed,toss})=>({id,x,y,z,landed,toss})),
    dispose() {
      root.removeFromParent();
      flat.dispose(); shadow.dispose();
      for(const {beam,star} of slots) { beam.material.dispose(); star.material.dispose(); }
    }
  };
}
