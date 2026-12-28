// The white rabbit in the wood by the shore, and what it is. story.js says what happens, this file shows it.
import { Group, Vector3 } from 'three';
import { inGrove, release } from '../../living-grove-01/wildlife/index.js';
import { arrive } from '../../../game/wildlife/arrive.js';
import { TAU, clamp, lerp, smooth } from '../../valley-01/util.js';
import { shaft, motes } from '../finds/light.js';
import { wave } from './fur.js';
import { rabbit } from './rabbit.js';
import { SIZE, stag } from './stag.js';
import { form } from './form.js';
import { lights } from './light.js';
import { HOME, openingAt } from './place.js';
import { hush, voices } from './sound.js';
import { LEAP, story } from './story.js';

const { sin, cos, hypot, min, max, exp, random }=Math;
const BEAM=.09, NEAR=235, VIEW=195;
// At any detail the antlers and ears still show on the distant rock. Only the guard hairs and fur thin out.
const LOOKS={ high:{ rabbit:14,stag:13,thin:[17,54] },low:{ rabbit:9,stag:7,thin:[9,30] },phone:{ rabbit:5,stag:4,thin:[7,22] } };

export function createApparition(ctx) {
  const { player,scene,world,quality,reduced,shared,forest }=ctx, look=LOOKS[quality] ?? LOOKS.low, voice=voices(ctx);
  // In the air the hooves and the back follow a plane of their own, which lies along the leap.
  const plane={ x:0,y:0,z:0,sx:0,sz:0 };
  const under=(x,z)=>{ const k=tale.animal.plane, g=ctx.height(x,z); return k>0 ? lerp(g,plane.y+(x-plane.x)*plane.sx+(z-plane.z)*plane.sz,k) : g; };
  function blocked(x,z,r) {
    if(ctx.blocked(x,z,r)) return true;
    // Include fallen wreckage. The animal is never itself put in the combat list.
    const overlaps=o=>o.hp!==0 && o.bodyRadius>0 && (x-o.x)**2+(z-o.z)**2<(o.bodyRadius+r)**2;
    return ctx.obstacles.some(overlaps) || ctx.targets.some(overlaps);
  }
  const tale=story({ height:ctx.height,player,blocked }), a=tale.animal;
  const coverage={ value:1 }, shine=wave(), grow={ uGrow:{ value:0 },uSap:{ value:0 },uFlow:{ value:0 } };
  const motion={ x:0,z:0,yaw:0,time:0,look:0,neck:0,pitch:0,roll:0,brace:0,drive:0,chew:0,impact:0,down:0,side:1 };
  const group=new Group(), v=new Vector3(), tips=[0,1,2,3].map(()=>new Vector3());
  group.name='apparition';
  let show, loading, disposed=false, fresh=true, bare=0, cold=0, eclipse=0, lean=false;

  async function load() {
    const surface=m=>inGrove(m,shared,coverage);
    const [hare,deer]=await Promise.all([
      rabbit({ surface,shine,layers:look.rabbit,height:ctx.height }),
      stag({ ctx:{ player,quality,sight:SIZE },height:under,surface,shine,grow,layers:look.stag })
    ]);
    if(disposed) { deer.dispose(); release(hare.body); release(deer.root); return; }
    const glow=lights({ height:ctx.height,quality,reduced }), both=form(hare,deer,SIZE);
    // A pale beam finds the glade through the crowns, with a little dust in it.
    const top=ctx.height(HOME.x,HOME.z), beam=shaft({ from:new Vector3(HOME.x,top,HOME.z),to:new Vector3(HOME.x-5.4,top+12.5,HOME.z-5),narrow:3.4,wide:2.2,colour:0xffe9c0,strength:BEAM });
    const dust=motes({ count:quality==='phone' ? 14 : 34,radius:3.4,height:4.6,rise:.09,size:.024,colour:0xfff1d6 });
    dust.points.position.set(HOME.x,top+.1,HOME.z);
    const stage=new Group(); // arrive.js wants to see all of it
    stage.add(hare.body,deer.root,glow.group,beam.mesh,dust.points);
    await arrive(stage,ctx);
    if(disposed) { deer.dispose(); release(stage); return; }
    group.add(...stage.children);
    scene.add(group);
    show={ hare,deer,glow,both,beam,dust };
    fresh=true; paint(0);
  }
  const prepare=()=>loading??=load().catch(error=>{ console.warn('White rabbit',error); });

  // Where the crown's outermost tines and the ears are, for the silk.
  function heads() {
    const { hare,deer }=show, k=a.grow, legs=a.form<1 ? hare : deer;
    if(a.form<=0) hare.body.updateMatrixWorld(true); else if(a.form>=1) deer.root.updateMatrixWorld(true);
    for(const [i,s] of [[0,1],[1,-1]]) {
      const ear=hare.bones[s>0 ? 'EarL' : 'EarR'];
      if(a.form<1) tips[i].set(0,.62,0).applyMatrix4(ear.matrixWorld);
      if(a.form>0) { v.set(s*.91,1.33,-.57).applyMatrix4(deer.bones.Poll.matrixWorld); tips[i].lerp(v,a.form<1 ? smooth(.35,.87,k) : 1); }
      tips[i+2].setFromMatrixPosition(legs.bones['RearFoot'+(s>0 ? 'L' : 'R')].matrixWorld);
    }
    return tips;
  }

  // Sparks from somewhere on its body.
  function shed(now,n,{ out=1.2,up=.8,life=1.4,cool=0,fall=.7,from=-1,to=1,large=0 }={}) {
    const { glow }=show, big=lerp(.62,1,a.form), s=sin(a.yaw), c=cos(a.yaw), vx=s*a.speed*.35, vz=c*a.speed*.35;
    for(let i=0;i<n;i++) {
      const u=lerp(from,to,random()), r=random()*TAU, w=(.34+.2*random())*big, l=u*2.1*big, h=lerp(1,2.55,a.form)+.75*big*sin(r);
      glow.spark.add(now,a.x+s*l+c*w*cos(r),a.y+h,a.z+c*l-s*w*cos(r),vx+out*(random()-.5)*2+c*cos(r)*out,up*(random()*1.6-.3),vz+out*(random()-.5)*2-s*cos(r)*out,life*(.5+random()),cool+(random()-.5)*.5,fall,large*random());
    }
  }
  // Sparks out of the ground, in a ring.
  function burst(now,n,{ r=.6,out=3.4,up=3,life=1.3,cool=0,fall=1.5 }={}) {
    for(let i=0;i<n;i++) {
      const t=random()*TAU, X=a.x+cos(t)*r, Z=a.z+sin(t)*r, k=.35+random();
      show.glow.spark.add(now,X,ctx.height(X,Z)+.1,Z,cos(t)*out*k,up*random()*k,sin(t)*out*k,life*(.5+random()),cool+(random()-.5)*.4,fall);
    }
  }

  const heard={
    listen(){ hush(forest,7); }, drum(e){ voice('drum',e); },
    turn(e){ voice(a.initial==='stag' ? 'hoof' : 'hop',e); }, crouch(e){ hush(forest,16); voice('crouch',e); },
    leap(e,now,many){ voice(a.initial==='stag' ? 'bound' : 'leap',e); if(!reduced) world.shock?.(e.x,e.z,.75); burst(now,90*many,{ out:3.6,up:3.4 }); },
    gallop(e,now,many){ voice('land',e); if(!reduced) world.shock?.(e.x,e.z,1); burst(now,80*many,{ r:1.4,out:5,up:3.2,cool:.55 }); },
    bound(e,now,many){ voice('bound',e); burst(now,34*many,{ r:1,out:3,up:3,cool:.8 }); },
    stand(e,now,many){ voice('rock',e); if(!reduced) world.shock?.(e.x,e.z,.7); burst(now,50*many,{ r:1.2,out:4,up:2.2,cool:.8 }); },
    call(e){ voice('call',e); }, leave(e){ hush(forest,9); voice('leave',e); }
  };

  // The leaves ahead of it lean out of its way: a few places on the ride, each with the time until it gets there.
  const beads=Array.from({ length:5 },()=>({ x:0,z:0,eta:0,radius:1.4 }));
  function part() {
    const running=!reduced && (a.phase==='gallop' || a.phase==='leap' && a.t>LANDS);
    if(!running) { if(lean) world.avoidDebris?.([],'stag'); lean=false; return; }
    lean=true;
    const first=Math.ceil(a.s/3);
    for(const [i,b] of beads.entries()) { tale.line.point((first+i)*3,b); b.eta=max(0,((first+i)*3-a.s)/max(4,a.speed)); }
    world.avoidDebris?.(beads,'stag');
  }
  const LANDS=.9;

  // Everything that can be seen of it, for one step of the story.
  function paint(dt) {
    const { hare,deer,glow,both,beam,dust }=show, now=a.time, gap=hypot(a.x-player.x,a.z-player.z), here=a.phase!=='away';
    const home=hypot(HOME.x-player.x,HOME.z-player.z), resting=a.phase==='rest' || a.phase==='listen';
    group.visible=home<VIEW+30 || gap<VIEW+30;
    if(!group.visible) { fresh=true; return; }
    coverage.value=smooth(VIEW,VIEW-22,gap);
    const seen=here && coverage.value>0, isHare=a.form<1, isStag=a.form>0;
    shine.uWave.value=a.wave; shine.uGone.value=a.gone; shine.uLight.value=a.light*(isHare ? .5 : .32)+a.gone*.4;
    // Gold while it changes, and the light of ice when it goes.
    cold+=((a.phase==='leave' || a.phase==='away' ? 1 : a.form*.3)-cold)*min(1,3*dt);
    shine.uTint.value.set(lerp(1,.42,cold),lerp(.58,.74,cold),lerp(.2,1,cold)); glow.pool.uniforms.uColour.value.setRGB(lerp(1,.6,cold),lerp(.62,.84,cold),lerp(.26,1,cold));
    grow.uGrow.value=a.grow; grow.uFlow.value=now;
    grow.uSap.value=reduced ? .24 : lerp(.35,1,smooth(60,18,gap))*.55+1.2*a.light+(a.phase==='gallop' ? .8*smooth(2.4,0,a.t) : 0)+(a.phase==='stand' ? .5 : 0);
    hare.body.visible=seen && isHare; deer.root.visible=seen && isStag;
    if(hare.body.visible) {
      hare.body.position.set(a.x,a.y,a.z);
      hare.body.rotation.set(-a.pitch*.8,a.yaw,0,'YXZ');
      hare.pose({ time:now,look:a.look,alarm:a.alarm,plant:smooth(.22,0,a.lift),...a.do });
      hare.hair.thin(smooth(look.thin[1],look.thin[0],gap));
      hare.skins.Soft.visible=gap<30;
    }
    if(deer.root.visible) {
      const s=sin(a.yaw), c=cos(a.yaw), slope=Math.tan(a.pitch)*.62;
      Object.assign(plane,{ x:a.x,y:a.y,z:a.z,sx:s*slope,sz:c*slope });
      Object.assign(motion,{ x:a.x/SIZE,z:a.z/SIZE,yaw:a.yaw,time:now*.86,look:a.look,neck:a.neck+.016*sin(now*1.7),pitch:a.head,roll:.02*sin(now*.7),brace:a.brace,drive:a.drive });
      deer.pose(motion,dt,fresh); fresh=false;
      if(a.lift>0) deer.body.position.y=a.y/SIZE;
      deer.fly(a.air,a.land); deer.body.rotation.z=-a.lean;
      deer.pads.visible=a.air===0 && a.gone<.5;
      deer.pelt.thin(smooth(look.thin[1]*1.9,look.thin[0]*1.9,gap));
      deer.pelt.uniforms.uDrift.value.set(0,0,0);
      deer.skins.Guard.visible=gap<34; deer.skins.Gloss.visible=gap<70;
      deer.skins.Tufts.visible=gap<look.thin[1]*2;
    } else fresh=true;
    if(isHare && isStag && seen) both.set(a.form); else both.release();

    const low=clamp(1-a.lift/5,0,1)*smooth(65,40,gap), size=lerp(1.1,1.9,a.form);
    glow.shade.lay(a.x,a.z,a.yaw,size*(1+.12*a.lift)*.72,size*(1+.12*a.lift),seen && (isHare || a.air>0) ? .72*low*(isHare ? 1 : a.air)*coverage.value : 0);
    const bright=a.light*(1-a.gone);
    glow.pool.lay(a.x,a.z,a.yaw,5.4,6.4,seen ? bright*(reduced ? .7 : 2.2) : 0);
    glow.halo.visible=seen && bright>.02;
    glow.halo.position.set(a.x,a.y+lerp(1.24,2.7,a.form),a.z); glow.halo.scale.setScalar(lerp(4,8.5,a.form)); glow.halo.material.opacity=bright*(reduced ? .16 : .3);

    if(dt>0 && seen) {
      const many=glow.density, often=n=>{ bare+=n*many*dt; const k=Math.floor(bare); bare-=k; return k; };
      if(a.phase==='crouch') shed(now,often(46),{ out:.5,up:1.4,life:1.1,fall:-.3 });
      else if(a.phase==='leap') {
        // The front of the wave sheds them. It runs from the nose to the tail.
        const at=a.wave<0 ? .9 : 1-2*clamp(a.wave,0,1);
        shed(now,often(a.wave>-.5 ? 210 : 60),{ out:1.6,up:1.1,life:1.5,cool:a.form*.8,from:at-.25,to:at+.25 });
      } else if(a.phase==='gallop') shed(now,often(34*smooth(3.4,0,a.t)+7),{ out:.8,up:.7,life:1.6,cool:.9,fall:.25 });
      else if(a.phase==='stand') shed(now,often(5+44*a.light),{ out:.5,up:.9,life:2.4,cool:1,fall:-.25,from:.6,to:1.1 });
      else if(a.phase==='leave' && a.gone<.97) shed(now,often(40+430*smooth(0,.12,a.gone)*smooth(1,.85,a.gone)),{ out:.5,up:1.1,life:4,cool:.8,fall:-.9,large:1.1,from:lerp(-1,.7,a.gone),to:lerp(-.6,1.15,a.gone) });
      const flying=a.phase==='leap' || a.phase==='bound', trailing=flying ? smooth(0,.2,a.t) : a.phase==='gallop' ? .32*smooth(1.6,0,a.t) : 0;
      glow.band.update(now,trailing && !reduced ? heads() : tips,lerp(.14,.4,a.form),reduced ? 0 : trailing*(a.phase==='bound' ? .5 : .85),a.form);
    } else if(dt>0) glow.band.update(now,tips,0,0,1);
    const px=ctx.renderer.domElement.height*.5*ctx.camera.projectionMatrix.elements[5];
    glow.spark.update(now,px); glow.steps.update(now);
    // The beam is only there while the glade is occupied.
    const lit=resting ? smooth(110,60,home) : a.phase==='away' ? 0 : smooth(1.2,0,a.t)*(a.phase==='turn' || a.phase==='crouch' ? 1 : 0);
    beam.mesh.visible=dust.points.visible=lit>0; beam.uniforms.uK.value=BEAM*lit; beam.uniforms.uTime.value=dust.uniforms.uTime.value=now; dust.uniforms.uK.value=lit; dust.uniforms.uPx.value=px;
  }

  // A print and a beat for every hoof that has just come down.
  let down=[];
  function tread(now) {
    const { feet }=show.deer;
    for(const [i,f] of feet.entries()) {
      const on=f.u===1;
      if(on && down[i]===false && a.air===0) {
        const X=f.pin.x*SIZE, Z=f.pin.z*SIZE;
        show.glow.steps.add(now,X,Z,a.yaw);
        if(a.speed>2) {
          voice('hoof',{ x:X,z:Z },f.front ? .8 : 1);
          for(let k=0;k<3*show.glow.density;k++) show.glow.spark.add(now,X,ctx.height(X,Z)+.08,Z,(random()-.5)*2.4,1.6+random()*1.8,(random()-.5)*2.4,.7+random()*.5,.8,2.2);
        }
      }
      down[i]=on;
    }
  }

  // The day dims a little while it happens, so that the light has something to shine against.
  function dim(dt) {
    const want=reduced || !show || a.initial==='stag' ? 0 : a.phase==='crouch' ? .4 : a.phase==='leap' ? .56*smooth(LEAP,1.05,a.t) : 0, near=smooth(75,40,a.gap ?? 99);
    eclipse+=(want*near-eclipse)*(1-exp(-(want*near>eclipse ? 5 : 2.2)*dt));
    // A storm sets the brightness of its own accord, every time. Then this goes by what the storm has just said.
    const { renderer }=ctx, now=renderer.toneMappingExposure;
    if(now!==set) clear=now;
    if(eclipse>.002) renderer.toneMappingExposure=set=clear*(1-eclipse); else undim();
  }
  let clear, set;
  // How bright the day is without this, for whoever wants to remember it.
  ctx.daylight=()=>ctx.renderer.toneMappingExposure===set ? clear : ctx.renderer.toneMappingExposure;
  function undim() { if(set!==undefined && ctx.renderer.toneMappingExposure===set) ctx.renderer.toneMappingExposure=clear; set=undefined; eclipse=0; }

  return {
    prepare() { if(hypot(HOME.x-player.x,HOME.z-player.z)<NEAR) return prepare(); },
    update(dt) {
      if(hypot(HOME.x-player.x,HOME.z-player.z)<NEAR) prepare();
      if(!show || dt<=0) return;
      const noise=ctx.tracks?.noise ?? 0;
      for(const e of tale.update(dt,player.debugFlight ? 0 : noise)) heard[e.name]?.(e,a.time,show.glow.density);
      part(); dim(dt); paint(dt);
      if(group.visible && show.deer.root.visible) tread(a.time); else down=[];
    },
    reset() {
      tale.reset(); down=[]; fresh=true; bare=cold=0;
      if(openingAt(player)) ctx.sky?.defer(35);
      if(lean) world.avoidDebris?.([],'stag'); lean=false;
      undim();
      if(show) { show.glow.clear(); show.both.release(); paint(0); }
    },
    state:()=>({ ready:!!show,visible:!!show && group.visible && (show.hare.body.visible || show.deer.root.visible),
      initial:a.initial,phase:a.phase,x:a.x,y:a.y,z:a.z,yaw:a.yaw,speed:a.speed,form:a.form,gone:a.gone,t:a.t }),
    tale,
    dispose() { disposed=true; undim(); if(lean) world.avoidDebris?.([],'stag'); show?.deer.dispose(); release(group); }
  };
}
