import { createRace } from './race.js';
import { burrow } from './earth.js';
import { animateMole } from './motion.js';
import { trinket } from './trinket.js';

// What the race sounds like. The mole's part in it is never spelled out.
function feedback({forest,player,satchel}) {
  return (event,site)=>{
    const dx = site.x-player.x, dz = site.z-player.z, d = Math.hypot(dx,dz);
    if(d>12) return;
    if(event==='player') satchel.gather(site.kind,{x:site.x,y:site.y+.25,z:site.z});
    if(!forest.ctx || forest.muted) return;
    const pan = (dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/Math.max(1,d);
    const tone = (delay,duration,hz,end,volume,noise=false)=>
      forest.sound(!noise,pan,delay,duration,hz,end,volume*(1-d/13));
    switch(event) {
      case 'fall':
        tone(.36,.78,3900,670,.12,true);
        tone(.52,.59,1490,720,.055);
        break;
      case 'land':
        tone(0,.29,1640,1540,.16);
        tone(.025,.25,2880,2750,.078);
        tone(.32,.23,1240,1210,.083);
        break;
      case 'dig':
        tone(0,.41,270,120,.58,true);
        tone(.125,.24,3100,670,.19,true);
        break;
      case 'mole':
        tone(.04,.27,1120,940,.072);
        tone(.21,.56,1450,190,.23,true);
    }
  };
}

export function createLoot(ctx,{root,gltf}) {
  const {scene} = gltf;
  const race = createRace(ctx,feedback(ctx));
  const motion = animateMole(gltf,ctx.player);
  const soil = burrow(root);
  const prize = trinket(root,scene,motion.wrist,ctx.player,ctx.stock);
  const coat = [];
  root.position.set(0,0,0);
  scene.traverse(o=>{
    if(['Guard hairs','Pelage'].includes(o.material?.name)) coat.push(o);
  });
  function reset() {
    race.reset();
    scene.visible = false;
    soil(null);
    prize(null);
  }
  function update(dt) {
    race.update(dt);
    const {mole,item} = race;
    const distance = mole && Math.hypot(mole.x-ctx.player.x,mole.z-ctx.player.z);
    scene.visible = !!mole && distance<34;
    soil(scene.visible ? mole : null);
    if(scene.visible) {
      scene.position.set(mole.x,mole.y,mole.z);
      scene.quaternion.copy(mole.rotation);
      scene.scale.setScalar(mole.scale);
      for(const mesh of coat) mesh.visible = distance<(ctx.touch ? 3.8 : 6);
      motion.pose(mole,item?.owner==='mole',race.contact);
    }
    prize(item);
  }
  return {update,reset,state:()=>({...race.state(),shown:root.visible}),dispose(){ motion.dispose(); }};
}
