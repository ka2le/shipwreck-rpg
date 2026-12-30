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
import { createStormglass } from './stormglass.js';
import { encounters } from './encounters.js';

export function assault(options,valley) {
  const {scene,renderer,player,camera,quality,forest,touch,cover,reduced,save}=options;
  const {world,terrain,shared}=valley;
  const finish=arsenal(renderer), plans=new Map(), spares=[];
  const posts=new T.Group();
  posts.name='stormline-posts';
  scene.add(posts);
  const impacts=createImpacts({scene,world,camera,quality,shared,terrain,cover});
  const sound=gunfire(forest,player);
  const stormglass=createStormglass({scene,camera,sound,impacts,reduced,damage,alert});
  const view=createRifle(options);
  const guns=armory(view,sound);
  const hud=createHud({camera,player,guns,checkpoints:CHECKPOINTS,touch});
  const field=encounters({saved:options.saved,save,open,changed});
  const {state}=field;
  const aim=new T.Vector3(), muzzle=new T.Vector3(), dir=new T.Vector3(), centre=new T.Vector3();
  const eye=Object.create(player);
  let time=0, sinceHit=0, safe=0, sprint=0, duck=0;
  let previousYaw=0,previousPitch=0,fireTime=0;
  const flashMaterial=new T.MeshBasicMaterial({color:0xffdd94,toneMapped:false});
  const flashShape=new T.OctahedronGeometry(.075,0);
  const shadeMaterial=new T.MeshBasicMaterial({color:0x101715,transparent:true,opacity:.31,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const shadeGeometry=new T.CircleGeometry(.37,14).rotateX(-Math.PI/2);
  function spawnEnemy(slot,index,post,start,health) {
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
    return {
      index,post,id:CHECKPOINTS[post].id+'-'+index,soldier:true,role,x,y,z,hp:health??hp,maxHp:hp,
      yaw:Math.atan2(start.x-x,start.z-z),pitch:0,vx:0,vz:0,crouch:0,reload:0,
      alert:false,hit:0,recoil:0,dead:0,rig,shadow,flash,bodyRadius:.29,
      get engaged(){return this.alert && this.hp>0;}
    };
  }
  function visible(from,to,boxes) {
    dir.subVectors(to,from);
    const d=dir.length();
    return d<.08 || !impacts.trace(from,dir.multiplyScalar(1/d),d-.045,boxes);
  }
  const move=(x,z,ox,oz)=>separate(world.constrain(x,z,ox,oz),cover,.34);

  function animate(dt) {
    for(const e of state.enemies) {
      if(e.dead>4) continue;
      const range=distance(player,e);
      if(range>48 && !e.alert && !e.dead && e.poseAt>time) continue;
      e.poseAt=time+.12;
      const {rig}=e;
      rig.root.position.set(e.x,e.y,e.z);
      rig.root.rotation.y=e.yaw;
      e.shadow.position.set(e.x,e.y+.025,e.z);
      const normal=terrain.normal(e.x,e.z);
      e.shadow.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,normal);
      animateSoldier(rig,e,dt,time,normal,range);
      e.flash.visible=e.hp>0 && e.recoil>.52;
      if(e.flash.visible) {
        e.flash.scale.set(1,1,1+e.recoil*3);
        e.flash.position.z=.12;
        e.flash.rotation.z=time*50;
      }
      rig.root.updateMatrixWorld(true);
      if(e.hp>0 && (e.scan??0)<=time) {
        e.scan=time+(range<42?.12:.28)+e.index*.004;
        e.exposed=range<65 && visible(eye,rig.helmet.getWorldPosition(centre));
      }
    }
  }

  function hurt(damage,enemy) {
    if(safe>0 || player.hp<=0 || state.finished) return;
    player.hp=Math.max(0,player.hp-damage);
    sinceHit=0;
    sound.hurt(enemy);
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
    if(wall && (!connect || blocked)) {
      impacts.hit(wall.point,wall.normal,wall.material);
      sound.impact(wall.material,wall.point);
    }
    const end=wall ? wall.point:muzzle.clone().addScaledVector(dir,connect?d:d+18);
    impacts.tracer(muzzle,end,true);
    sound.shot(e.role,e);
    if(!connect && !blocked) sound.pass(aim);
    if(connect && !blocked && visible(muzzle,eye)) hurt(ROLES[e.role].damage,e);
  }
  function alert() {
    for(const post of state.posts.values()) if(post.remaining) post.tactics.alert(player.x,player.z);
  }
  function playerShot(power,spread) {
    fireTime=time;
    const from=camera.position;
    const radius=spread*Math.sqrt(Math.random()), angle=Math.random()*Math.PI*2;
    dir.set(Math.cos(angle)*radius,Math.sin(angle)*radius,-1).normalize().applyQuaternion(camera.quaternion);
    const wall=impacts.trace(from,dir,145);
    const hit=strike(state.enemies,from,dir,wall?.distance ?? 145);
    const end=hit?.point ?? wall?.point ?? from.clone().addScaledVector(dir,145);
    const fromGun=new T.Vector3(.18*(1-guns.aim),-.13,-.54).applyQuaternion(camera.quaternion).add(from);
    impacts.tracer(fromGun,end,false);
    alert();
    if(!hit) {
      if(wall) {
        impacts.hit(wall.point,wall.normal,wall.material);
        sound.impact(wall.material,wall.point);
      }
      return;
    }
    impacts.hit(end,dir.clone().negate(),'armor');
    damage(hit.enemy,power*(hit.head?3:1),hit.head);
  }
  function damage(enemy,amount,head=false) {
    if(enemy.hp<=0) return;
    enemy.hp=Math.max(0,enemy.hp-amount);
    enemy.hit=1;
    hud.mark(head,!enemy.hp);
    sound.hit(true,!enemy.hp,head,enemy);
    if(enemy.hp) return;
    enemy.dead=.001;
    if(!field.defeat(enemy.post,player)) return;
    hud.secured(CHECKPOINTS[enemy.post].name);
    sound.clear();
  }

  function plan(index) {
    if(!plans.has(index)) {
      const boxes=[];
      const site=arrange(CHECKPOINTS[index],world,boxes,(from,to)=>visible(from,to,boxes));
      plans.set(index,{...site,boxes});
    }
    return plans.get(index);
  }
  function makeKit() {
    const root=new T.Group();
    return {root,post:buildPost(root,finish)};
  }
  function open(index,clear,hp) {
    const {start,slots,boxes}=plan(index);
    const site=CHECKPOINTS[index];
    // Refill instanced crates and relay lights instead of allocating a new
    // batch and texture every time the player crosses a streaming edge.
    const kit=spares.pop() ?? makeKit();
    kit.post.place(boxes);
    kit.post.signal(clear);
    posts.add(kit.root);
    const squad=new T.Group();
    scene.add(squad);
    const enemies=[];
    if(!clear) for(const [i,slot] of slots.entries()) {
      if(hp?.[i]===0) continue;
      const e=spawnEnemy(slot,i,index,start,hp?.[i]);
      squad.add(e.rig.root,e.shadow);
      enemies.push(e);
    }
    const tactics=createTactics({world,cover:boxes,enemies,player:eye,checkpoint:site,visible,fire:enemyShot,move});
    return {boxes,enemies,tactics,signal:kit.post.signal,close(){
      posts.remove(kit.root);
      scene.remove(squad);
      spares.push(kit);
    }};
  }
  function changed({posts,enemies}) {
    cover.length=0;
    for(const post of posts.values()) cover.push(...post.boxes);
    valley.setSquad(enemies);
    hud.targets(enemies);
    world.rebakeShadows();
    animate(0);
  }
  function arrive(destination) {
    valley.spawn(destination);
    time=sinceHit=sprint=duck=fireTime=0;
    safe=1.02;
    previousYaw=player.yaw;
    previousPitch=player.pitch;
    eye.y=player.y;
    guns.reset();
    stormglass.reset();
    impacts.reset();
    hud.reset();
    for(const e of state.enemies) e.scan=e.poseAt=0;
    field.sync(player,true);
  }
  function deploy(index,fresh=false) {
    field.reset(index,fresh);
    arrive(plan(state.checkpoint).start);
  }
  function travel(destination) {
    arrive(destination ?? plan(state.checkpoint).start);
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
    valley.move(side,forward,run,dt,input.crouch);
    sprint=damp(sprint,run && !valley.slide.active ? 1:0,12,dt);
    if(!player.hp) return;
    duck=damp(duck,valley.footing.airborne ? 0 : valley.slide.active ? 1.32 : input.crouch ? 1 : 0,16,dt);
    eye.y=player.y-.65*duck*player.scale;
    pointCamera();
    field.sync(player);
    for(const e of state.enemies) {
      e.hit=Math.max(0,e.hit-dt*3.85);
      e.recoil=Math.max(0,e.recoil-dt*8);
      if(e.dead) e.dead+=dt;
    }
    stormglass.step(dt,input,state.enemies);
    guns.step(player,dt,input,playerShot);
    input.releaseShot();
    if(!valley.wonders.inside) for(const [index,post] of state.posts) {
      if(post.remaining && distance(player,CHECKPOINTS[index])<68) post.tactics.update(dt);
    }
    if(player.hp>0 && sinceHit>4) player.hp=Math.min(100,player.hp+dt*26);
  }
  function render(elapsed,dt) {
    animate(dt);
    impacts.update(dt);
    camera.position.set(player.x,eye.y+player.bob,player.z);
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
    const fov=T.MathUtils.lerp(70+(sprint*4+valley.slide.amount*5)*(reduced?0:1),guns.gun.zoom,guns.aim);
    if(Math.abs(camera.fov-fov)>.002) { camera.fov=fov; camera.updateProjectionMatrix(); }
    valley.look(elapsed,dt);
    renderer.render(scene,camera);
    view.update({time:elapsed,walked:player.walked,speed:Math.hypot(player.vx,player.vz),sprint,slide:valley.slide.amount,ads:guns.aim,
      reload:guns.reload,recoil:guns.recoil,yawRate:(player.yaw-previousYaw)/(dt||1),
      pitchRate:(player.pitch-previousPitch)/(dt||1),ammo:guns.ammo,magSize:guns.gun.mag},dt);
    previousYaw=player.yaw;
    previousPitch=player.pitch;
    view.draw();
    hud.update(dt,state);
  }
  function report() {
    return {player:{...player},ammo:guns.ammo,slot:guns.slot,aim:guns.aim,reload:guns.reload,duck,sprint,slide:valley.slide.amount,
      checkpoint:CHECKPOINTS[state.checkpoint].id,objective:CHECKPOINTS[state.index].id,
      remaining:state.remaining,secured:[...state.secured],finished:state.finished,
      squads:[...state.posts].map(([i,p])=>({id:CHECKPOINTS[i].id,remaining:p.remaining,alert:p.enemies.some(e=>e.engaged)})),
      stormglass:stormglass.report(),fireTime,time,cover,enemies:state.enemies.map(({rig,post,role,x,y,z,hp,exposed,alert,crouch,recoil})=>({
        post:CHECKPOINTS[post].id,role,x,y,z,hp,exposed,alert,crouch,recoil,
        helmet:rig.helmet.getWorldPosition(centre).toArray(),muzzle:rig.muzzle.getWorldPosition(centre).toArray(),
        flash:rig.muzzle.children.some(mesh=>mesh.material===flashMaterial && mesh.visible),
        screen:rig.torso.getWorldPosition(centre).project(camera).toArray()
      })),portals:valley.portals.state(),wonders:valley.wonders.state(),footing:valley.footing.state()};
  }
  return {state,deploy,travel,step,render,report,hurt,guns,
    cancel:stormglass.cancel,
    dispose(){ stormglass.dispose(); impacts.dispose?.(); finish.dispose(); }
  };
}
