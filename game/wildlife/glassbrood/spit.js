import {surface,v,dye,TAU,smooth} from '../scavenger/surfaces.js';
import {Rand,clamp} from '../../../prototypes/valley-01/util.js';

const {cos,sin,hypot,max}=Math;
const radius=.113,gravity=15,speed=6.2;
// In the Full world.
export const pace=16;

export function spit(ctx,rig,target,damage=21) {
  const bead=surface(),fan=surface(),r=Rand(181);
  const position=v(),previous=v(),velocity=v(),start=v();
  const {player}=ctx;
  let flight=false,elapsed=0,spray=0;
  bead.grid(16,12,(u,t)=>{
    const a=TAU*u,h=Math.PI*t,w=radius*sin(h)*(1-.16*cos(3*a+t*7));
    return [v(w*cos(a),w*sin(a),-radius*(cos(h)+1.4*(1-t)**5)),
      dye(0xd3ffff).lerp(dye(0x1fc3bc),smooth(.19,.62,t))];
  });
  for(let i=0;i<15;i++) {
    const k=r.range(.009,.036);
    bead.oval(v(.14*r.gauss(),.139*r.gauss(),-.16-.411*r()),k,k,k*1.93,dye(0xa6fff6),0,6,4);
    fan.oval(v(r.gauss(),r()*1.08,r.gauss()),k*1.47,k*1.96,k*1.47,dye(0x80e0d0),0,6,4);
  }
  const finish={roughness:.138,emissive:0x126864};
  const jet=bead.build('Alkaline spit',finish),splash=fan.build('Burst',finish);
  rig.root.add(jet,splash);

  function cancel(){
    jet.visible=splash.visible=flight=false;
    elapsed=spray=0;
  }
  function launch(origin,aim){
    start.copy(origin);
    position.copy(origin);
    flight=jet.visible=true;
    elapsed=0;
    const dx=aim.x-start.x,dz=aim.z-start.z;
    const t=max(.065,hypot(dx,dz)/(ctx.fullWorld?pace:speed));
    velocity.set(dx/t,(aim.y-start.y)/t+gravity*t*.5,dz/t);
    jet.position.copy(origin);
    jet.scale.setScalar(1);
    jet.lookAt(previous.copy(origin).add(velocity));
  }

  function update(a,dt) {
    if(spray>0) {
      spray=max(0,spray-dt);
      splash.visible=spray>0;
      splash.scale.setScalar(.074+.492*smooth(.37,0,spray));
      splash.position.y=position.y-.22*smooth(.19,0,spray);
    }
    if(!flight) {
      const ready=a.state==='windup' && a.charge>.51;
      jet.visible=ready;
      if(ready) {
        jet.position.copy(a.muzzle);
        jet.lookAt(a.aim);
        jet.scale.setScalar(.71*smooth(.51,1,a.charge));
      }
      return;
    }
    previous.copy(position);
    elapsed+=dt;
    position.copy(start).addScaledVector(velocity,elapsed);
    position.y-=gravity*elapsed*elapsed*.5;
    jet.position.copy(position);
    jet.lookAt(position.x+velocity.x,position.y+velocity.y-gravity*elapsed,position.z+velocity.z);

    // Sweep each visible segment against the walker's upright cylinder.
    // The spit never corrects its course after the throat locks.
    const dx=position.x-previous.x,dz=position.z-previous.z;
    const t=clamp(((player.x-previous.x)*dx+(player.z-previous.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const x=previous.x+dx*t,z=previous.z+dz*t,y=previous.y+(position.y-previous.y)*t;
    const contact=hypot(player.x-x,player.z-z)<(ctx.fullWorld?.4:.27)+radius &&
      player.y+.088>y && player.y-1.67<y;
    // The terrain check samples at 26 cm intervals. Check the full ray,
    // since a single frame of travel is often shorter than one interval.
    const blocked=!ctx.clearPath(start.x,start.z,position.x,position.z);
    const landed=position.y<=ctx.height(position.x,position.z)+radius || elapsed>.775;
    if(contact || blocked || landed) {
      if(contact && !blocked && ctx.clearPath(start.x,start.z,player.x,player.z)){
        ctx.hurt({source:target,kind:'spit',x:start.x,z:start.z,damage,knockback:4.15});
      }
      jet.visible=flight=false;
      splash.visible=true;
      splash.position.copy(position);
      splash.scale.setScalar(.074);
      spray=.37;
    }
  }
  return {update,launch,cancel,get position(){return flight?position:null;}};
}
