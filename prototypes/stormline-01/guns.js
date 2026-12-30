import { Ray, Vector3 } from 'three';
import { clamp } from '../../shared/walk.js';

export const weapons={
  rifle:{name:'Kestrel Mk IV',mag:30,damage:35,interval:.091,reload:2.04,kick:.009,spread:.009,zoom:39},
  pistol:{name:'Swift P15',mag:15,damage:49,interval:.194,reload:1.65,kick:.019,spread:.012,zoom:48}
};

export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
export function armory(view,sound) {
  let slot, mags, wait, reload, swap, recoil, jitter, aim, rise, rounds;
  function reset() {
    slot='rifle';
    mags={rifle:weapons.rifle.mag,pistol:weapons.pistol.mag};
    wait=reload=swap=recoil=jitter=aim=rise=rounds=0;
    view.equip(slot);
    view.reset();
  }
  reset();
  function load() {
    if(reload || swap || mags[slot]===weapons[slot].mag) return;
    reload=.0001;
  }
  function equip(next=slot==='rifle'?'pistol':'rifle') {
    if(slot===next || swap) return;
    slot=next;
    rounds=reload=wait=0;
    swap=.27;
    view.equip(slot);
    sound.switch();
  }
  function step(player,dt,input,shoot) {
    const gun=weapons[slot], firing=input.fire;
    wait=Math.max(-dt,wait-dt);
    swap=Math.max(0,swap-dt);
    recoil=damp(recoil,0,17,dt);
    jitter=damp(jitter,0,6.6,dt);
    const recovery=damp(rise,0,10,dt);
    player.pitch=clamp(player.pitch-(rise-recovery),-1.42,1.44);
    rise=recovery;
    if(reload) {
      const was=reload;
      reload+=dt/gun.reload;
      for(const t of [.18,.26,.62,.73,.82]) if(was<t && reload>=t) sound.reload(t);
      if(reload>=1) {
        reload=0;
        mags[slot]=gun.mag;
      }
    }
    aim=damp(aim,input.aim && !reload && !swap ? 1:0,18,dt);
    if(wait<=0 && !swap && !mags[slot] && !reload) load();
    if(!firing || wait>0 || reload || swap) {
      if(!firing && wait<=0) rounds=0;
      return;
    }
    const speed=Math.hypot(player.vx,player.vz);
    const spread=gun.spread*(1-.88*aim)*Math.min(1,jitter+speed*.11);
    shoot(gun.damage,spread);
    mags[slot]--;
    rounds++;
    view.shoot();
    sound.shot(slot);
    wait=gun.interval+(rounds>1?wait:0);
    recoil=1;
    jitter=Math.min(1,jitter+.57);
    const kick=gun.kick*(1-aim*.45);
    player.yaw+=kick*(Math.sin(rounds*1.73)*.29+.42*(Math.random()-.5));
    player.pitch=clamp(player.pitch+kick,-1.42,1.44);
    rise+=kick*.87;
  }
  return {
    reset, load, equip, step,
    get slot(){return slot;}, get gun(){return weapons[slot];},
    get ammo(){return mags[slot];}, get reload(){return reload;},
    get recoil(){return recoil;}, get aim(){return aim;},
    get spread(){return jitter;}
  };
}

// A helmet, the vest, pelvis and both legs follow the animated joints.
// Test against the nearest obstruction first, including rifle-height cover.
const centre=new Vector3(),ray=new Ray();
export function strike(enemies,origin,direction,limit) {
  let best;
  ray.set(origin,direction);
  function sphere(enemy,node,r,head=false,drop=0) {
    centre.set(0,drop,0).applyMatrix4(node.matrixWorld);
    const offset=ray.distanceSqToPoint(centre);
    if(offset>r*r) return;
    const d=centre.sub(origin).dot(direction)-Math.sqrt(r*r-offset);
    if(d<=0 || d>=limit) return;
    limit=d;
    best={enemy,head,distance:d,point:ray.at(d,new Vector3())};
  }
  for(const enemy of enemies) {
    if(enemy.hp<=0) continue;
    const {root,helmet,torso,pelvis,left,right}=enemy.rig;
    if(root.position.distanceToSquared(origin)>(limit+2)**2) continue;
    sphere(enemy,helmet,.198,true);
    sphere(enemy,torso,.299);
    sphere(enemy,torso,.275,false,-.18);
    sphere(enemy,pelvis,.24);
    for(const limb of [left,right]) {
      sphere(enemy,limb.upperArm,.15,false,-.125);
      sphere(enemy,limb.thigh,.162,false,-.18);
      sphere(enemy,limb.shin,.145);
      sphere(enemy,limb.shin,.133,false,-.21);
      sphere(enemy,limb.foot,.133);
    }
  }
  return best;
}
