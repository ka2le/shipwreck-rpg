import { MathUtils } from 'three';
import { createModel } from '../../../game/wildlife/snowkeel/model.js';
import { pose } from '../../../game/wildlife/snowkeel/motion.js';
import { createWake } from '../../../game/wildlife/snowkeel/wake.js';
import { clamp, smooth, wrapPi } from '../../valley-01/util.js';

const { sin, cos, atan2, hypot, min, max, PI }=Math;
const { damp }=MathUtils;
const plunge=.79, rise=.77, pace=2.7;

// The powder that flies up on a shelf. Made together with the shelf, so that its shader is ready in time.
export const ready=({shelf})=>shelf.wake??=createWake({snow:{geometry:shelf.bed.geometry},quality:'phone'},{seed:shelf.s},shelf.root);

// The snowkeel swims a round in its shelf of snow, only the fin showing, and comes up to look at the
// friends and wave. When they are on their way it comes up just before they pass.
export function snowkeel() {
  const model=createModel('phone'), {joints:j}=model, b={};
  let shelf, wake, spot, high=0, look=0, tilt=0, wave=0, speed=0, last=null, left=0, turned=0;

  // One round: an ellipse whose near point is where the animal rests. It arrives there facing the riders.
  function track(angle) {
    const {x,z,round:[across,along]}=spot;
    return {x:x+shelf.out*across*(1-cos(angle)), z:z+along*sin(angle),
      dx:shelf.out*across*sin(angle), dz:along*cos(angle)};
  }
  function place(angle) {
    const p=track(angle), [x,z]=shelf.world(p.x,p.z);
    Object.assign(b,{x,z});
    return shelf.yaw+atan2(p.dx,p.dz);
  }
  const enter=state=>{ b.state=state; b.age=0; };
  function arrive(home,pass) {
    ({shelf,spot}=home);
    wake=ready(home);
    Object.assign(b,{time:home.s,phase:home.s,turn:0,speed:0,flinch:0,side:1,depth:-.034,stroke:0,bite:0,warning:0,duration:1,angle:0});
    look=tilt=wave=0;
    if(speed>1 && pass<-24) {
      // Under way since a while: as much of the round is left as fits before the riders are close.
      b.angle=max(0,2*PI-(-(spot.rise ?? 19)-pass)/speed*pace/hypot(...spot.round)*1.35);
      b.depth=-.98;
      enter('swim');
    } else enter('watch');
    b.yaw=place(b.angle);
    if(b.state==='watch') b.yaw=shelf.yaw+spot.face;
    b.ground=shelf.height(b.x,b.z);
    wake.reset(b);
  }
  function advance(metres) {
    const p=track(b.angle);
    b.angle+=metres/max(.4,hypot(p.dx,p.dz));
  }
  function swim(dt,near) {
    const x=b.x, z=b.z, yaw=b.yaw;
    b.age+=dt;
    b.time+=dt;
    if(b.state==='watch') {
      b.yaw+=clamp(wrapPi(shelf.yaw+spot.face-b.yaw),-1.7*dt,1.7*dt);
      if(b.age>(near ? 6.5 : 4)) enter('dive');
    } else {
      const v=b.state==='swim' ? pace : b.state==='dive' ? pace*smooth(.1,plunge,b.age) : left*2/rise*max(0,1-b.age/rise);
      advance(v*dt);
      const goal=place(min(b.angle,2*PI));
      b.yaw+=clamp(wrapPi(goal-b.yaw),-4*dt,4*dt);
      left=(2*PI-b.angle)*hypot(track(b.angle).dx,track(b.angle).dz);
      if(b.state==='dive' && b.age>=plunge) enter('swim');
      else if(b.state==='swim' && left<pace*rise*.5) enter('surface');
      else if(b.state==='surface' && b.age>=rise) { b.angle=0; enter('watch'); }
    }
    if(!dt) return;
    b.speed=hypot(b.x-x,b.z-z)/dt;
    b.phase+=dt*(4.8+min(5.3,b.speed*1.63));
    b.turn=damp(b.turn,clamp(wrapPi(b.yaw-yaw)/dt,-1.8,1.8),9,dt);
  }
  return {
    root:model.mesh,
    show(home,time,dt,pass,ctx) {
      if(last!==null && dt) speed+=(clamp((pass-last.pass)/dt,0,30)*(last.home===home)+speed*(last.home!==home)-speed)*min(1,dt*8);
      if(last?.home!==home) arrive(home,pass);
      last={home,pass};
      const near=pass>-26;
      swim(dt,near);
      b.ground=shelf.height(b.x,b.z);
      high=damp(high,b.state==='swim' ? .24 : 0,4,dt); // shows a little more of the fin than usual
      const slope=(yaw)=>(shelf.height(b.x+.92*sin(yaw),b.z+.92*cos(yaw))-b.ground)/.92;
      b.pitch=clamp(-slope(b.yaw),-.24,.24);
      b.roll=clamp(slope(b.yaw+PI/2),-.24,.24);
      b.ground+=high;
      pose(model,b,dt);
      b.ground-=high;
      // Eyes on the friends, and a big paw in the air for them.
      const up=b.state==='watch' ? 1 : b.state==='surface' ? smooth(.4,rise,b.age) : 0;
      const dx=ctx.player.x-b.x, dz=ctx.player.z-b.z;
      look=damp(look,up*clamp(wrapPi(atan2(dx,dz)-b.yaw),-1.05,1.05),5,dt);
      tilt=damp(tilt,up*clamp((ctx.player.y-b.ground-.6)/hypot(dx,dz),0,.5),4,dt);
      wave=damp(wave,b.state==='watch' && near && b.age>.35 && b.age<5.4 ? 1 : 0,6,dt);
      j.neck.rotation.y+=look*.42;
      j.head.rotation.y+=look*.5;
      j.neck.rotation.x-=tilt*.42;
      j.head.rotation.x-=tilt*.5;
      const arm=shelf.out; // the paw that nobody on the mat hides
      j['shoulder'+arm].rotation.z+=arm*wave*.62;
      j['elbow'+arm].rotation.z+=arm*wave*(.5+.24*sin(b.time*7.4));
      j['wrist'+arm].rotation.z+=arm*wave*(.42+.34*sin(b.time*7.4-.7));
      wake.update(b,dt);
      turned=b.yaw;
    },
    get yaw() { return turned; }
  };
}
