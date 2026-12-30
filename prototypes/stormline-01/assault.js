import * as T from 'three';
import { separate, distance, arrange } from './battlefield.js';
import { arsenal, buildPost } from './outpost.js';
import { createSoldier } from './model.js';
import { animateSoldier } from './motion.js';
import { createTactics } from './tactics.js';
import { createImpacts } from './impacts.js';
import { CHECKPOINTS, ROLES } from './campaign.js';
import { createRifle } from './rifle.js';
import { armory, damp, strike } from './guns.js';
import { createHud } from './hud.js';
import { gunfire } from './sound.js';

export function assault(options,valley) {
  const {scene,renderer,player,camera,quality,forest,touch,cover,reduced,save}=options;
  const {world,terrain,shared}=valley;
  const finish=arsenal(renderer), post=buildPost(scene,finish);
  const impacts=createImpacts({scene,world,camera,quality,shared,terrain,cover});
  const sound=gunfire(forest,player);
  const view=createRifle(options);
  const guns=armory(view,sound);
  const hud=createHud({camera,player,guns,checkpoints:CHECKPOINTS,touch});
  const soldiers=new T.Group();
  scene.add(soldiers);
  const state={index:0,remaining:0,cleared:false,finished:false,enemies:[],roaming:false};
  const aim=new T.Vector3(), muzzle=new T.Vector3(), dir=new T.Vector3(), centre=new T.Vector3();
  const eye=Object.create(player);
  let tactics, start, time=0, sinceHit=0, safe=0, cease=0, sprint=0, duck=0;
  let previousYaw=0,previousPitch=0,fireTime=0;
  const checkpoint=()=>CHECKPOINTS[state.index];
  const flashMaterial=new T.MeshBasicMaterial({color:0xffdd94,toneMapped:false});
  const flashShape=new T.OctahedronGeometry(.075,0);
  const shadeMaterial=new T.MeshBasicMaterial({color:0x101715,transparent:true,opacity:.31,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const shadeGeometry=new T.CircleGeometry(.37,14).rotateX(-Math.PI/2);
  function spawnEnemy(slot,index) {
    const {role,x,y,z}=slot, hp=ROLES[role].hp;
    const rig=createSoldier(role,index);
    finish.polish(rig.root);
    // The valley caches its sun map for the trees. A live foot shadow
    // follows the soldier without leaving a frozen silhouette on a wall.
    rig.root.traverse(o=>{o.castShadow=false;});
    const shadow=new T.Mesh(shadeGeometry,shadeMaterial);
    const flash=new T.Mesh(flashShape,flashMaterial);
    flash.visible=false;
    rig.muzzle.add(flash);
    soldiers.add(rig.root,shadow);
    return {
      index,id:'guard-'+index,soldier:true,role,x,y,z,hp,maxHp:hp,
      yaw:Math.atan2(start.x-x,start.z-z),pitch:0,vx:0,vz:0,crouch:0,reload:0,
      alert:false,hit:0,recoil:0,dead:0,rig,shadow,flash,bodyRadius:.29,
      get engaged(){return this.alert && this.hp>0;}
    };
  }
  function visible(from,to) {
    dir.subVectors(to,from);
    const d=dir.length();
    return d<.08 || !impacts.trace(from,dir.multiplyScalar(1/d),d-.045);
  }
  const move=(x,z,ox,oz)=>separate(world.constrain(x,z,ox,oz),cover,.34);

  function animate(dt) {
    for(const e of state.enemies) {
      if(e.dead>4) continue;
      const {rig}=e;
      rig.root.position.set(e.x,e.y,e.z);
      rig.root.rotation.y=e.yaw;
      e.shadow.position.set(e.x,e.y+.025,e.z);
      const normal=terrain.normal(e.x,e.z);
      e.shadow.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,normal);
      animateSoldier(rig,e,dt,time,normal);
      e.flash.visible=e.hp>0 && e.recoil>.52;
      if(e.flash.visible) {
        e.flash.scale.set(1,1,1+e.recoil*3);
        e.flash.position.z=.12;
        e.flash.rotation.z=time*50;
      }
      rig.root.updateMatrixWorld(true);
      if(e.hp>0 && (e.scan??0)<=time) {
        e.scan=time+.12;
        e.exposed=distance(player,e)<65 && visible(eye,rig.helmet.getWorldPosition(centre));
      }
    }
  }

  function hurt(damage,enemy) {
    if(safe>0 || player.hp<=0 || state.finished) return;
    player.hp=Math.max(0,player.hp-damage);
    sinceHit=0;
    sound.hurt();
    hud.hurt(enemy);
  }
  function enemyShot(e,connect) {
    if(player.hp<=0 || e.hp<=0) return;
    e.recoil=1;
    e.rig.muzzle.getWorldPosition(muzzle);
    aim.copy(eye);
    const d=aim.distanceTo(muzzle);
    if(!connect) {
      const sign=Math.random()<.5?-1:1, side=sign*(.53+.033*d*Math.random());
      aim.x+=side*Math.cos(player.yaw);
      aim.z-=side*Math.sin(player.yaw);
      aim.y+=Math.random()*.96-.52;
    } else aim.y-=.13;
    dir.subVectors(aim,muzzle).normalize();
    const wall=impacts.trace(muzzle,dir,connect?d:d+19);
    const blocked=wall && wall.distance+.2<d;
    if(wall && (!connect || blocked)) impacts.hit(wall.point,wall.normal,wall.material);
    const end=wall ? wall.point:muzzle.clone().addScaledVector(dir,connect?d:d+18);
    impacts.tracer(muzzle,end,true);
    sound.shot(e.role,e);
    if(connect && !blocked && visible(muzzle,eye)) hurt(ROLES[e.role].damage,e);
  }
  function playerShot(damage,spread) {
    fireTime=time;
    const from=camera.position;
    const radius=spread*Math.sqrt(Math.random()), angle=Math.random()*Math.PI*2;
    dir.set(Math.cos(angle)*radius,Math.sin(angle)*radius,-1).normalize().applyQuaternion(camera.quaternion);
    const wall=impacts.trace(from,dir,145);
    const hit=strike(state.enemies,from,dir,wall?.distance ?? 145);
    const end=hit?.point ?? wall?.point ?? from.clone().addScaledVector(dir,145);
    const fromGun=new T.Vector3(.18*(1-guns.aim),-.13,-.54).applyQuaternion(camera.quaternion).add(from);
    impacts.tracer(fromGun,end,false);
    if(distance(player,checkpoint())<86) tactics.alert(player.x,player.z);
    if(!hit) {
      if(wall) {
        impacts.hit(wall.point,wall.normal,wall.material);
        sound.hit(wall.material==='metal',false,false);
      }
      return;
    }
    const {enemy,head}=hit;
    enemy.hp=Math.max(0,enemy.hp-damage*(head?3:1));
    enemy.hit=1;
    impacts.hit(end,dir.clone().negate(),'armor');
    hud.mark(head,!enemy.hp);
    sound.hit(true,!enemy.hp,head);
    if(enemy.hp) return;
    enemy.dead=.001;
    if(--state.remaining) return;
    state.cleared=true;
    state.finished=state.index===CHECKPOINTS.length-1;
    cease=0;
    post.signal(true);
    save('checkpoint',state.finished?'complete':CHECKPOINTS[state.index+1].id);
    sound.clear();
  }

  function arrive(destination) {
    valley.spawn(destination);
    time=sinceHit=sprint=duck=fireTime=0;
    safe=1.02;
    previousYaw=player.yaw;
    previousPitch=player.pitch;
    eye.y=player.y;
    guns.reset();
    impacts.reset();
    hud.reset(state.enemies);
    for(const e of state.enemies) e.scan=0;
    animate(0);
  }
  function deploy(index,onFoot=false,finished=false) {
    soldiers.clear();
    state.index=index;
    state.roaming=false;
    const site=checkpoint();
    const plan=arrange(site,world,cover,visible);
    start=plan.start;
    const enemies=finished?[]:plan.slots.map(spawnEnemy);
    Object.assign(state,{enemies,remaining:enemies.length,cleared:finished,finished});
    post.place(cover);
    post.signal(finished);
    valley.setSquad(enemies);
    if(!onFoot) arrive(start);
    else {
      hud.reset(enemies);
      world.rebakeShadows();
      animate(0);
      safe=.75;
    }
    tactics=createTactics({world,cover,enemies,player:eye,checkpoint:site,visible,fire:enemyShot,move});
  }
  function travel(destination) {
    state.roaming=!!destination;
    arrive(destination ?? start);
  }
  function advance() {
    if(state.finished) return false;
    if(state.cleared) deploy(state.index+1);
    else if(state.roaming) travel();
    else return false;
    return true;
  }
  function pointCamera() {
    camera.position.set(player.x,eye.y+player.bob,player.z);
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
    const lean=valley.footing.lean(player);
    if(lean) {
      const {ax,az}=world.land.breaker.way;
      camera.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(ax,0,az),lean));
    }
  }

  function step(input,dt) {
    time+=dt;
    safe=Math.max(0,safe-dt);
    sinceHit+=dt;
    const {side,forward,sprint:run}=input.move(dt);
    sprint=damp(sprint,run?1:0,12,dt);
    valley.move(side,forward,run,dt);
    if(!player.hp) return;
    duck=damp(duck,input.crouch && !valley.footing.airborne ? 1:0,16,dt);
    eye.y=player.y-.65*duck*player.scale;
    pointCamera();
    for(const e of state.enemies) {
      e.hit=Math.max(0,e.hit-dt*3.85);
      e.recoil=Math.max(0,e.recoil-dt*8);
      if(e.dead) e.dead+=dt;
    }
    guns.step(player,dt,input,playerShot);
    input.releaseShot();
    if(!state.cleared) {
      const d=distance(player,checkpoint());
      if(d<95 && !valley.wonders.inside) tactics.update(dt);
      if(d>85) state.roaming=true;
      if(d<30) state.roaming=false;
    } else if(!state.finished) {
      cease+=dt;
      if(cease>2 && distance(player,CHECKPOINTS[state.index+1])<32) deploy(state.index+1,true);
    }
    if(player.hp>0 && sinceHit>4) player.hp=Math.min(100,player.hp+dt*26);
  }
  function render(elapsed,dt) {
    animate(dt);
    impacts.update(dt);
    camera.position.set(player.x,eye.y+player.bob,player.z);
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
    const fov=T.MathUtils.lerp(70+sprint*(reduced?0:4),guns.gun.zoom,guns.aim);
    if(Math.abs(camera.fov-fov)>.002) { camera.fov=fov; camera.updateProjectionMatrix(); }
    valley.look(elapsed,dt);
    renderer.render(scene,camera);
    view.update({time:elapsed,walked:player.walked,speed:Math.hypot(player.vx,player.vz),sprint,ads:guns.aim,
      reload:guns.reload,recoil:guns.recoil,yawRate:(player.yaw-previousYaw)/(dt||1),
      pitchRate:(player.pitch-previousPitch)/(dt||1),ammo:guns.ammo,magSize:guns.gun.mag},dt);
    previousYaw=player.yaw;
    previousPitch=player.pitch;
    view.draw();
    hud.update(dt,state);
  }
  function report() {
    return {player:{...player},ammo:guns.ammo,slot:guns.slot,aim:guns.aim,reload:guns.reload,duck,sprint,
      checkpoint:checkpoint().id,remaining:state.remaining,cleared:state.cleared,finished:state.finished,
      fireTime,time,cover,enemies:state.enemies.map(({rig,role,x,y,z,hp,exposed,alert,crouch,recoil})=>({
        role,x,y,z,hp,exposed,alert,crouch,recoil,
        helmet:rig.helmet.getWorldPosition(centre).toArray(),muzzle:rig.muzzle.getWorldPosition(centre).toArray(),
        flash:rig.muzzle.children.some(mesh=>mesh.material===flashMaterial && mesh.visible),
        screen:rig.torso.getWorldPosition(centre).project(camera).toArray()
      })),portals:valley.portals.state(),wonders:valley.wonders.state(),footing:valley.footing.state()};
  }
  return {state,deploy,travel,advance,step,render,report,hurt,guns,
    dispose(){ impacts.dispose?.(); finish.dispose(); }
  };
}
