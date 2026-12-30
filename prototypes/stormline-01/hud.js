import { Vector3 } from 'three';
import { distance } from './battlefield.js';

const byId=id=>document.getElementById(id);
const show=(el,text)=>{if(el.textContent!==text) el.textContent=text;};
const projected=new Vector3();

export function createHud({camera,player,guns,checkpoints,touch}) {
  const objective=byId('objective'),area=byId('area'),post=byId('post'),guards=byId('guards');
  const hp=byId('hp'),health=byId('health'),arm=byId('arm'),ammo=byId('ammo');
  const vitals=health.querySelector('i'),mag=arm.querySelector('i'),capacity=byId('capacity');
  const hit=byId('hit'),feedback=byId('feedback'),prompt=byId('prompt');
  const damage=byId('damage'),bearing=byId('bearing'),cross=byId('cross');
  const markers=byId('targets'),arrow=byId('arrow'),advance=byId('advance');
  const hand=arrow.querySelector('i'),metres=arrow.querySelector('span');
  let enemySigns=[],hitTime=0,killTime=0,hurtTime=0,from=0,directional=false;
  function reset(enemies) {
    hitTime=killTime=hurtTime=0;
    enemySigns=enemies.map(()=>document.createElement('i'));
    markers.replaceChildren(...enemySigns);
    feedback.textContent='';
  }
  function mark(head,kill) {
    hitTime=kill?.29:.17;
    hit.style.color=kill?'#ff6439':head?'#ffd66c':'white';
    if(kill) {
      feedback.textContent=head?'Headshot':'Eliminated';
      killTime=.88;
    }
  }
  function hurt(enemy) {
    hurtTime=.66;
    directional=!!enemy;
    if(enemy) from=Math.atan2(enemy.x-player.x,player.z-enemy.z);
  }
  function indicators(enemies,remaining,checkpoint,cleared) {
    let count=0,target,closest=Infinity;
    for(const [i,e] of enemies.entries()) {
      const sign=enemySigns[i];
      sign.hidden=true;
      if(e.hp<=0) continue;
      const d=distance(player,e);
      if(d<closest) { target=e; closest=d; }
      if(d>63 || (!e.exposed && remaining>1)) continue;
      e.rig.helmet.getWorldPosition(projected);
      projected.y+=.36;
      projected.project(camera);
      if(Math.abs(projected.x)>.95 || Math.abs(projected.y)>.93 || projected.z>1) continue;
      sign.hidden=false;
      sign.style.transform='translate('+((1+projected.x)*innerWidth*.5-6)+'px,'+((1-projected.y)*innerHeight*.5-9)+'px)';
      sign.style.opacity=e.exposed?'1':'.62';
      count++;
    }
    if(cleared && checkpoint) target=checkpoint;
    arrow.hidden=count>0 || !target;
    if(arrow.hidden) return;
    if(closest>55) target=checkpoint;
    const dx=target.x-player.x,dz=target.z-player.z;
    const yaw=Math.atan2(dx,-dz)+player.yaw;
    const a=Math.sin(yaw), b=-Math.cos(yaw);
    const scale=1/Math.max(Math.abs(a)/.41,Math.abs(b)/.29);
    arrow.style.left=(50+100*a*scale)+'%';
    arrow.style.top=(50+100*b*scale)+'%';
    hand.style.transform='rotate('+yaw+'rad)';
    arrow.style.color=cleared?'var(--clear)':'var(--gold)';
    show(metres,Math.round(distance(player,target))+' m');
  }
  function update(dt,state) {
    const {index,cleared,enemies,remaining,roaming,finished}=state;
    const checkpoint=checkpoints[index];
    hitTime=Math.max(0,hitTime-dt);
    killTime=Math.max(0,killTime-dt);
    hurtTime=Math.max(0,hurtTime-dt);
    hit.style.opacity=Math.min(1,hitTime*12);
    feedback.style.opacity=Math.min(1,killTime*5);
    damage.style.opacity=Math.max(hurtTime*1.35,(30-player.hp)/64);
    bearing.style.opacity=directional?Math.min(1,hurtTime*3):0;
    bearing.style.transform='translate(-50%,-50%) rotate('+(from+player.yaw)+'rad)';
    cross.style.opacity=Math.max(0,1-guns.aim*1.63);
    cross.style.setProperty('--gap',(6+guns.spread*7+Math.min(6,Math.hypot(player.vx,player.vz)))+'px');
    show(hp,String(Math.ceil(player.hp)));
    vitals.style.transform='scaleX('+player.hp/100+')';
    health.classList.toggle('critical',player.hp<=30);
    arm.classList.toggle('critical',guns.ammo<=5);
    show(ammo,String(guns.ammo).padStart(2,'0'));
    show(capacity,'/ '+guns.gun.mag);
    mag.parentElement.style.setProperty('--tick',100/guns.gun.mag+'%');
    mag.style.transform='scaleX('+(guns.reload || guns.ammo/guns.gun.mag)+')';
    show(byId('gun'),guns.gun.name);
    show(prompt,guns.reload ? 'Reloading' : guns.ammo<=5 ? (touch?'Reload':'R  ·  Reload'):'');
    objective.classList.toggle('secured',cleared || finished);
    show(area,finished?'Mission complete':'Checkpoint '+String(index+1).padStart(2,'0')+' / '+checkpoints.length);
    show(post,finished?'Valley secured':checkpoint.name);
    show(guards,finished?'':cleared?'Squad eliminated':remaining+(remaining===1?' guard left':' guards left'));
    advance.hidden=finished || !(cleared || roaming);
    if(!advance.hidden) show(advance.querySelector('span'),cleared?'Advance to '+checkpoints[index+1].name:'Return to checkpoint');
    indicators(enemies,remaining,cleared ? checkpoints[index+1] : checkpoint,cleared);
  }
  return {reset,mark,hurt,update};
}
