import { createRace } from './race.js';
import { burrow } from './earth.js';
import { animateMole } from './motion.js';
import { trinket } from './trinket.js';
import './loot.css';

function feedback({forest,player}) {
  const notice = document.createElement('output');
  notice.id = 'find';
  document.body.append(notice);
  let time = 0;
  function cue(event,site,count) {
    const dx = site.x-player.x, dz = site.z-player.z, d = Math.hypot(dx,dz);
    if(d>12) return;
    if(event==='player' || event==='mole') {
      notice.textContent = event==='player' ? site.name+' · '+count+' collected' :
        'Wreck-mole took the '+(site.name==='Ship coin' ? 'coin' : 'brooch');
      time = 1.65;
    }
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
      case 'player':
        tone(0,.48,1270,1320,.12);
        tone(.09,.63,1910,1960,.084);
        break;
      case 'mole':
        tone(.04,.27,1120,940,.072);
        tone(.21,.56,1450,190,.23,true);
    }
  }
  function update(dt) {
    if(!time) return;
    time = Math.max(0,time-dt);
    notice.style.opacity = Math.min(1,time*3);
    if(!time) notice.textContent = '';
  }
  return {cue,update,dispose:()=>notice.remove()};
}

export function createLoot(ctx,{root,gltf}) {
  const {scene} = gltf;
  const hud = feedback(ctx);
  const race = createRace(ctx,hud.cue);
  const motion = animateMole(gltf,ctx.player);
  const soil = burrow(root);
  const prize = trinket(root,scene,motion.wrist,ctx.player);
  const coat = [];
  root.position.set(0,0,0);
  scene.traverse(o=>{
    if(['Guard hairs','Pelage'].includes(o.material?.name)) coat.push(o);
  });
  function reset() {
    race.reset();
    hud.update(2);
    scene.visible = false;
    soil(null);
    prize(null);
  }
  function update(dt) {
    race.update(dt);
    hud.update(dt);
    const {mole,item} = race;
    const distance = mole && Math.hypot(mole.x-ctx.player.x,mole.z-ctx.player.z);
    scene.visible = !!mole && distance<13;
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
  return {update,reset,state:race.state,dispose(){ motion.dispose(); hud.dispose(); }};
}
