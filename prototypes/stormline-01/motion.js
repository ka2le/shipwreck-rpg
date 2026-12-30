import { Quaternion, Vector3 } from 'three';
import { arm, clamp, cos, ease, hypot, leg, max, min, mix, PI, rotate, sin } from './motion/joints.js';
import { collapse } from './motion/fall.js';

const states=new WeakMap();
const boot=()=>({ankle:new Vector3(),sole:new Quaternion(),knee:new Vector3()});
const up=new Vector3(0,1,0), ground=new Vector3(), offset=new Vector3();
const slope=new Quaternion(), turn=new Quaternion(), chestQ=new Quaternion();
const gunQ=new Quaternion(), inv=new Quaternion(), handQ=new Quaternion();
const target=new Vector3(), pouch=new Vector3();

function stateFor(e) {
  return {
    phase:(.27+e.index*.323)%1, low:e.crouch, alert:Number(e.alert),
    facing:0, speed:0, vx:0, vz:0, feet:[boot(),boot()]
  };
}

// A planted boot moves back through the root at travel speed. The shorter
// running contact leaves an airborne interval between the two supports.
function stride(foot,s,state,cycle,contact,run,walk,yaw,low) {
  const {ankle,sole,knee}=foot;
  const phase=(state.phase+(s>0?0:.5))%1;
  const swing=clamp((phase-contact)/(1-contact));
  const lift=sin(PI*swing);
  const reach=contact*cycle;
  const travel=phase<contact ? (.5*contact-phase)*cycle
    : -.5*reach*cos(PI*swing)-(1-contact)*cycle*.095*sin(2*PI*swing);
  const c=cos(yaw), b=sin(yaw);
  const width=mix(.178+state.brace,.128,walk), lead=mix(.138,.015,walk);
  const forward=(state.vz*c+state.vx*b)/(state.speed||1);
  const toe=clamp((phase/contact-.65)/.35)*(phase<contact?1:1-ease(0,.43,swing));
  const kick=sin(PI*clamp(swing/.78));
  let pitch=(.32*toe+(.14+.64*run)*kick-.14*ease(.62,.85,swing)*(1-ease(.85,1,swing)))*walk*forward;
  let height=(.06+.135*run)*lift*walk;
  let angle=yaw+s*(.23-.13*walk);
  ankle.set(s*(width*c+lead*b)+state.vx*travel,0,s*(lead*c-width*b)+state.vz*travel);
  if(low>0) {
    const rear=s<0;
    ankle.x=mix(ankle.x,rear?-.182:.205,low);
    ankle.z=mix(ankle.z,rear?-.704:.258,low);
    angle=mix(angle,rear?-.14:.08,low);
    height=height*(1-low)+(rear?.07:.035)*sin(PI*low);
    pitch=mix(pitch,rear?1.31:0,low);
  }
  rotate(sole,pitch,angle).premultiply(slope);
  knee.set(sin(angle+s*.09),0,cos(angle+s*.09));
  if(s<0) knee.y=-.085*low;
  // Roll around the toe or heel without letting either end cut the floor.
  const clearance=.08*cos(pitch)+(pitch>0?.214:-.082)*sin(pitch);
  ankle.y=(clearance-ground.x*ankle.x-ground.z*ankle.z)/ground.y+height;
}

function stance(rig,e,state,dt,t) {
  const {pelvis}=rig;
  const speed=hypot(e.vx,e.vz);
  const blend=dt===0?1:1-Math.exp(-dt*21);
  const c=cos(e.yaw), b=sin(e.yaw);
  state.vx=mix(state.vx,c*e.vx-b*e.vz,blend);
  state.vz=mix(state.vz,c*e.vz+b*e.vx,blend);
  state.speed=hypot(state.vx,state.vz);
  const walk=ease(.03,.94,state.speed);
  const run=ease(1.3,3.8,state.speed);
  const cycle=1/(.92+.19*min(5,speed)+.13*run);
  const contact=mix(.57,.235,run);
  state.phase=(state.phase+dt*walk/cycle)%1;
  state.alert=mix(state.alert,Number(e.alert),dt===0?1:1-Math.exp(-dt*12));
  state.low+=clamp(e.crouch-state.low,-dt*7,dt*4.8);
  const low=state.low, wave=2*PI*(state.phase-.5*contact);
  // Turn the hips into a cross-field run independently of the sights.
  const heading=Math.atan2(state.vx,Math.abs(state.vz)+.3)*(1-2*ease(.45,1.8,-state.vz));
  state.facing=mix(state.facing,heading*walk*.85,blend*.61);
  const yaw=mix(-.19,state.facing,walk)*(1-low);
  const bob=.5-.5*cos(wave*2);
  const sway=cos(wave)*walk;
  const breath=sin(t*2.35);
  // The gunner plants wider, while a scout gets lower over the forward foot.
  state.brace=(e.role==='heavy'?.048:.019)*state.alert;
  const settle=(e.role==='scout'?.038:.017)*state.alert*(1-walk);
  pelvis.position.set(.033*sway+.009*sin(t*1.27)+.026*low+.42*settle,
    mix(.913-settle+breath*.004+walk*(bob*(.038+.043*run)-.049-.073*run),.402,low),
    -.024-.094*low);
  rotate(pelvis.quaternion,.052+.08*run+low*.34,yaw-.105*sin(wave)*walk,.034*sway);
  stride(state.feet[0],1,state,cycle,contact,run,walk,yaw,low);
  stride(state.feet[1],-1,state,cycle,contact,run,walk,yaw,low);
  for(const [i,foot] of state.feet.entries()) {
    const thigh=(i===0?rig.left:rig.right).thigh;
    offset.copy(thigh.position).applyQuaternion(pelvis.quaternion);
    const dx=foot.ankle.x-pelvis.position.x-offset.x, dz=foot.ankle.z-pelvis.position.z-offset.z;
    const limit=foot.ankle.y+Math.sqrt(max(.22,.871**2-dx*dx-dz*dz))-offset.y;
    pelvis.position.y=min(pelvis.position.y,limit);
  }
  leg(pelvis,rig.left,state.feet[0].ankle,state.feet[0].sole,state.feet[0].knee);
  leg(pelvis,rig.right,state.feet[1].ankle,state.feet[1].sole,state.feet[1].knee);
  state.run=run;
  state.walk=walk;
  state.sway=sway;
  state.swing=sin(wave)*walk;
}

// Turn the support palm through a quarter turn around the magazine. After
// extraction the wrist and magazine share the route to the carrier pouch.
function magazineDrill(rig,r) {
  const {weapon,magazine,left}=rig;
  const grasp=ease(.085,.225,r)-ease(.77,.925,r);
  const pull=ease(.24,.369,r)-ease(.63,.764,r);
  const exchange=ease(.36,.49,r)-ease(.515,.65,r);
  pouch.set(.145,.076,.307).sub(weapon.position).applyQuaternion(inv.copy(weapon.quaternion).invert());
  magazine.position.set(0,-.127-.125*pull,.362+.027*pull).lerp(pouch,exchange);
  magazine.rotation.set(-.21+.34*exchange,0,-.48*exchange);
  handQ.copy(magazine.quaternion).multiply(rotate(turn,PI/2));
  left.grip.quaternion.identity().slerp(handQ,grasp);
  target.set(.045,-.054,-.041).applyQuaternion(handQ).add(magazine.position);
  left.grip.position.set(.045,-.054,.422).lerp(target,grasp);
  left.grip.position.x+=.048*sin(PI*grasp);
}

function carry(rig,e,state,t) {
  const {pelvis,chest,head,weapon,left,right}=rig;
  const {alert,low,walk,run,sway,swing}=state;
  const heavy=e.role==='heavy', scout=e.role==='scout';
  const load=ease(0,.18,e.reload)-ease(.81,1,e.reload);
  const ready=alert*(1-low)*(1-.83*run)*(1-load);
  const hit=sin(PI*Math.sqrt(1-e.hit))*e.hit*(heavy?.73:1);
  const recoil=e.recoil*e.recoil*(heavy?.72:1);
  const side=e.index%2?-1:1;
  const pitch=e.pitch*(1-low*.85)*(1-.56*load);
  const breath=sin(t*2.35);
  const bank=state.vx*.028*run*(scout?1:.7);
  const tilt=.095+(scout?.13:.079)*alert+.13*run+.535*low-pitch*.7-.23*hit-.043*recoil;
  rotate(chestQ,tilt,.077+.065*swing+hit*side*.17,-bank-.045*sway+.108*hit*side+.019*breath);
  chest.quaternion.copy(inv.copy(pelvis.quaternion).invert()).multiply(chestQ);

  head.position.set(-.043*ready,.45-.049*ready-.022*low,.026);
  rotate(head.quaternion,.05-.9*pitch+.42*low+.36*load-.3*hit+.027*swing-.04*recoil,
    (1-alert)*(.38*sin(.98*t)+.18*sin(1.83*t))+.08*load+.12*hit*side+.63*bank,
    .1*ready+.08*hit*side-.4*bank).premultiply(inv.copy(chestQ).invert());

  const lowered=1-ready;
  const dip=.52*lowered+.19*walk+.045*low;
  rotate(gunQ,mix(dip-pitch,.18,load)-.093*recoil-.18*hit+.041*swing+.006*breath,
    .008+.32*lowered+.11*run+.06*sway+.16*hit*side,
    .02+.22*lowered+.44*load+.035*sway-.036*recoil);
  weapon.position.set(-.096-.036*lowered,.428-.085*lowered+.015*breath*lowered,.132+.026*lowered-.033*recoil);
  weapon.quaternion.copy(inv).multiply(gunQ);
  magazineDrill(rig,e.reload);
  target.copy(left.grip.position).applyQuaternion(weapon.quaternion).add(weapon.position);
  arm(left,1,target,.41+.23*run+.19*load);
  target.copy(right.grip.position).applyQuaternion(weapon.quaternion).add(weapon.position);
  arm(right,-1,target,.68+.28*ready+.29*run);
}

export function animateSoldier(rig,e,dt,time,normal=up,range=0) {
  // Only swap the rendering. Joint matrices keep driving hit tests and sight
  // checks at all ranges, including the frame that wakes a distant squad.
  const distant=range>(rig.sentry.visible?44:49) && !e.alert && !e.dead &&
    !e.crouch && !e.hit && !e.reload && hypot(e.vx,e.vz)<.05;
  rig.sentry.visible=distant;
  rig.pelvis.visible=!distant;
  let state=states.get(rig);
  if(!state) {
    state=stateFor(e);
    states.set(rig,state);
  }
  ground.copy(normal).applyQuaternion(rotate(turn,0,-e.yaw));
  slope.setFromUnitVectors(up,ground);
  if(e.dead && state.posed) {
    collapse(rig,state,e,slope);
    return;
  }
  const clock=time+e.index*1.919;
  stance(rig,e,state,dt,clock);
  carry(rig,e,state,clock);
  state.posed=true;
  if(e.dead) collapse(rig,state,e,slope);
}
