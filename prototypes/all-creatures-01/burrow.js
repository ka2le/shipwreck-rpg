import { Group, Quaternion, Vector3 } from 'three';
import { animateMole } from '../valley-sword-01/loot/motion.js';
import { burrow } from '../valley-sword-01/loot/earth.js';
import { trinket } from '../valley-sword-01/loot/trinket.js';
import { coin } from '../valley-sword-01/loot/race.js';

// Keep one burrow in sight so the player can repeat the race without
// waiting for a storm. Each reach has one coin and at most one slash.
export function residentMole(ctx,gltf,home) {
  const {scene:body}=gltf, {player}=ctx;
  const root=new Group(), scale=3.35, up=new Vector3(0,1,0);
  const rotation=new Quaternion().setFromUnitVectors(up,ctx.terrain.normal(home.x,home.z));
  rotation.multiply(new Quaternion().setFromAxisAngle(up,-1.05));
  body.position.copy(home);
  body.quaternion.copy(rotation);
  body.scale.setScalar(scale);
  root.add(body);
  ctx.scene.add(root);
  const soil=burrow(root);
  const motion=animateMole(gltf,player);
  const prize=trinket(root,body,motion.wrist,player);
  const pinch=new Vector3(coin.x,0,coin.z).multiplyScalar(scale).applyQuaternion(rotation).add(body.position);
  const mole={...home,rotation,scale};
  const dist=p=>Math.hypot(p.x-player.x,p.z-player.z);
  let item,swiped;
  const enter=phase=>{mole.phase=phase;mole.age=0;};
  function offer() {
    swiped=false;
    item={...pinch,y:ctx.height(pinch.x,pinch.z)+.008,site:mole,name:'Ship coin',age:2};
  }
  function reset() {
    // Settle all the clods before showing the already open burrow.
    mole.life=.81;
    enter('peek');
    offer();
    update(0);
  }
  function contact() {
    if(swiped) return;
    swiped=true;
    ctx.hurt({...home,source:'mole',kind:'slash',damage:12,knockback:3.7});
  }
  function update(dt) {
    mole.life+=dt;
    mole.age+=dt;
    item.age+=dt;
    if(item.owner) item.sinceClaim+=dt;
    const {phase,age}=mole;
    if(phase==='hidden') {
      if(age>1.3) {
        offer();
        mole.life=0;
        enter('emerge');
      }
      return;
    }
    if(dt && !item.owner && phase!=='emerge' && ctx.active() && dist(pinch)<1) {
      item.owner='player';
      item.sinceClaim=0;
      mole.start=.57+(phase==='reach'?age:0);
      enter('slash');
    } else if(phase==='emerge' && age>=.57) enter('peek');
    else if(phase==='peek' && age>2.7) enter('reach');
    else if(phase==='reach' && age>.52) {
      item.owner='mole';
      item.sinceClaim=0;
      enter('carry');
    } else if((phase==='carry' && age>.49) || (phase==='slash' && age>.53)) enter('burrow');
    else if(phase==='burrow' && age>.79) enter('hidden');
    const hidden=mole.phase==='hidden';
    body.visible=!hidden;
    soil(hidden?null:mole);
    if(!hidden) motion.pose(mole,item.owner==='mole',contact);
    prize(hidden?null:item);
  }
  reset();
  return {update,reset,state:()=>({phase:mole.phase,owner:item.owner})};
}
