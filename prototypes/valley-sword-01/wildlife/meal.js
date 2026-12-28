import { MathUtils, Matrix4, Vector3 } from 'three';
import { bearing } from '../sword/combat.js';
import { shoal } from '../sky-flotsam.js';
import { GULPS } from './bloom-rig.js';
import { clearance } from './rosette.js';

const {hypot, cos, sin, min, max, PI}=Math;
const {smoothstep}=MathUtils;

// In seconds: the fall of the fish, tossing it back, from the snap of the jaws until the petals let go, and
// opening up again. From first to last the bloom leaves whoever passes alone.
export const FALL=2.4, SWALLOW=2, SHUT=8, OPEN=2;
const CLOSE=1.3, END=FALL+SHUT+OPEN;
const LOOK=.6;         // how long somebody has to look before the first fish comes
export const REST=110; // from the end of one meal to the next chance of another
const NEAR=clearance+1, SEEN=14, HEARD=26;
// The fish crosses the sky at DRIFT metres a second. It sinks faster and faster, at DIVE when it arrives.
const DRIFT=10.25, DIVE=7.1, PULL=2.2, SIZE=1.58;

// One silverfish like those of the storms.
export function silverfish(scene,shared) {
  const {mesh,life}=shoal(shared,1);
  mesh.receiveShadow=true;
  mesh.visible=false;
  scene.add(mesh);
  return {
    mesh,
    swim(phase,strength) {life.setXYZ(0,phase,strength,0); life.needsUpdate=true;},
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  };
}

// A bloom that is fed by the sky. from is the level direction its fish come from. The first one of a walk
// waits until somebody watches. After that the bloom keeps its own hours, so walking up to it again does not
// bring another, and it is as hungry as any.
export function createMeal(rig,fish,from) {
  const lip=new Vector3(), inward=new Vector3();
  const point=new Vector3(), way=new Vector3(), side=new Vector3(), belly=new Vector3();
  const basis=new Matrix4(), {mesh}=fish;
  let age=null, look=0, due=0, fed=false;

  function comes(dt,{player,targets,sky},hunting) {
    if (fed) {
      due-=dt;
      if (due>0) return false;
      due=REST;
    }
    const d=hypot(player.x-rig.origin.x,player.z-rig.origin.z);
    const quiet=d>NEAR && d<(fed ? HEARD : SEEN) && !hunting && !sky?.raging && !targets.some(t=>t.hp && t.engaged);
    if (fed) return quiet;
    const watched=quiet && player.pitch>-.5 && player.pitch<.75 && cos(bearing(player,rig.origin))>.8;
    look=watched ? look+dt : 0;
    return look>=LOOK;
  }

  // Head first along the way, back up. turn is how far it has yet to tumble.
  function lay(turn=0) {
    way.negate();
    belly.set(0,-1,0).addScaledVector(way,way.y).normalize();
    side.crossVectors(belly,way);
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(way,side,belly));
    mesh.rotateY(turn);
    mesh.rotateX(.7*turn);
    mesh.position.copy(point);
  }

  function show() {
    const left=FALL-age, inside=age-FALL;
    mesh.visible=false;
    if (left>0) {
      rig.gape(from,smoothstep(age,.3,1.5));
      point.copy(lip);
      point.x+=from.x*DRIFT*left;
      point.y+=DIVE*left-.5*PULL*left*left;
      point.z+=from.z*DRIFT*left;
      way.set(-from.x*DRIFT,PULL*left-DIVE,-from.z*DRIFT).normalize().lerp(inward,1-smoothstep(left,0,.3)).normalize();
      const early=max(0,left-.25);
      lay(3.4*early*early/(early+.25));
      mesh.scale.setScalar(SIZE*smoothstep(age,0,.25));
      mesh.visible=true;
      fish.swim(24*age,1);
    } else if (inside<SWALLOW) {
      // Its tail beats outside the bill until the second gulp takes it down.
      const t=inside/SWALLOW, shut=smoothstep(t,0,.06);
      const [half,whole]=GULPS.map(at=>smoothstep(t,at-.06,at+.06));
      rig.gulp(t);
      rig.gullet(.04*shut+.1*half+.2*whole,shut,point,way);
      lay();
      mesh.scale.setScalar(SIZE*(1-.4*whole));
      mesh.visible=whole<1;
      fish.swim(31*inside,1.7*(1-.6*half));
    } else if (inside<SHUT) {
      const s=inside-SWALLOW;
      // Three slow throbs that end before the petals move.
      rig.digest(min(1,s/CLOSE),max(0,sin(6*PI*s/(SHUT-SWALLOW)))**3);
    } else rig.unfold((inside-SHUT)/OPEN);
  }

  // Brine runs out between the lowest petals, on the side where somebody can see it.
  function drain({player,sky,height},size) {
    const dx=player.x-rig.origin.x, dz=player.z-rig.origin.z, k=(clearance-.35)/max(.1,hypot(dx,dz));
    const x=rig.origin.x+dx*k, z=rig.origin.z+dz*k;
    sky?.dust?.splash({x,y:height(x,z)+.1,z},size);
  }

  function cues(before,ctx,audio) {
    const {player,sky}=ctx, passed=t=>before<t && age>=t;
    const near=max(0,1-hypot(player.x-rig.origin.x,player.z-rig.origin.z)/34);
    const out=()=>audio.out(sin(bearing(player,rig.origin)),near);
    // The whistle of the storms grows until the fish is there.
    if (passed(.4) && audio.ctx) audio.hiss(out(),{time:FALL-.4,from:3000,till:640,q:3,gain:.34,attack:1.5});
    if (passed(FALL)) {
      fed=true;
      due=REST;
    }
    // Let the fish reach the pouch before the water flies out.
    if (passed(FALL+.09)) {
      sky?.dust?.splash(point,1.42);
      sky?.dust?.puff?.(point,.62,5,0);
      if (audio.ctx) {
        // A wet slap in a hollow bill.
        const o=out();
        audio.hiss(o,{time:.06,from:1800,till:620,gain:.85});
        audio.hiss(o,{time:.26,from:430,till:210,q:7,gain:.95});
        audio.hiss(o,{at:.02,time:.5,from:5000,till:1100,gain:.2});
        audio.tone(o,{time:.22,from:236,till:104,gain:.66});
      }
    }
    GULPS.forEach((at,i)=>{
      if (!passed(FALL+SWALLOW*at)) return;
      if (!i) sky?.dust?.splash(point,.85);
      else drain(ctx,.9-.14*i);
      if (!audio.ctx) return;
      const o=out(), k=1-.25*i;
      audio.tone(o,{time:.26,from:188-14*i,till:66,gain:.42*k,attack:.03});
      audio.hiss(o,{time:.36,from:540,till:140,q:2,gain:.5*k,attack:.05});
    });
    // Leaves drag over each other. Whoever is still at the rim had better go.
    if (passed(FALL+SHUT) && audio.ctx) {
      const o=out();
      audio.hiss(o,{time:OPEN-.3,from:260,till:980,q:3,gain:.36,attack:.7});
      for (let i=0; i<6; i++) audio.hiss(o,{at:.15+.24*i,time:.05,from:1500+170*i,q:7,gain:.2});
    }
  }

  function stop() {
    mesh.visible=false;
    look=0;
    if (age===null) return;
    age=null;
    rig.reset();
  }

  return {
    // What the bloom is doing with a fish, or null while it hunts like any other.
    get phase() {
      return age===null ? null : age<FALL ? 'Catching' : age<FALL+SWALLOW ? 'Swallowing' : age<FALL+SHUT ? 'Digesting' : 'Opening';
    },
    // hunting tells that it has its eye on the walker. That always comes first.
    step(dt,ctx,audio,hunting) {
      if (age===null) {
        if (!comes(dt,ctx,hunting)) return;
        age=0;
        // Aim for the final open bill. The turning jaw must not steer the fish in mid-air.
        rig.gape(from,1);
        rig.gullet(0,0,lip,inward);
        // The sky is clear when the first one falls, and stays so until it has gone down.
        if (!fed) ctx.sky?.defer(END+1);
      }
      const before=age;
      age+=dt;
      if (age>=END) {stop(); return;}
      show();
      cues(before,ctx,audio);
    },
    // A retry leaves it as well fed as it was. A fresh walk brings the first fish back.
    reset(retry) {
      stop();
      if (!retry) {fed=false; due=0;}
    },
    state() {return {phase:this.phase,age,fed,due,fish:mesh.visible ? mesh.position.toArray() : null};},
    dispose() {fish.dispose();}
  };
}
