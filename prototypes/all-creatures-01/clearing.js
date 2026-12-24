import { Group, MathUtils, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGrove } from '../valley-sword-01/environment/grove.js';
import { walker, clearPath } from '../valley-sword-01/trail.js';
import { createRat } from '../valley-sword-01/rat/index.js';
import { createRivals } from '../valley-sword-01/rivals/index.js';
import { createVent } from '../valley-sword-01/vent/index.js';
import { createSword } from '../valley-sword-01/sword/index.js';
import { createBites } from '../valley-sword-01/wildlife/bites.js';
import { residents } from '../valley-sword-01/wildlife/residents.js';
import { createCarrion } from '../valley-sword-01/carrion/index.js';
import { flotsam } from '../valley-sword-01/sky-flotsam.js';
import { inGrove, limitMaps } from '../living-grove-01/wildlife/index.js';
import { makeHabitats } from '../living-grove-01/wildlife/habitats.js';
import { createMotion as graze } from '../living-grove-01/motion-snail/index.js';
import { startPose } from '../../shared/walk.js';
import { residentMole } from './burrow.js';
import { hollowWildlife } from '../../game/wildlife/index.js';
import { approach, meadowTrail } from '../../game/wildlife/sites.js';
import ratUrl from '../octo-rat-02/model/octo-rat-game.glb?url';
import moleUrl from '../wreck-mole-01/model/wreck-mole.glb?url';
import guardUrl from '../ventback-02/model/ventback.glb?url';
import clutchUrl from '../ventback-02/model/clutch.glb?url';
import amberUrl from '../reef-snail-01/model/reef-snail.glb?url';
import fanUrl from '../reef-snail-01/model/reef-snail-turquoise.glb?url';

// A level meadow beside the whale bones, with room between each approach.
const center={x:-169,z:-446};
const trail=meadowTrail(center);
const spot=(x,z)=>({x:center.x+x,z:center.z+z});
const spawn={...spot(0,10.8),yaw:0,pitch:-.135};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const up=new Vector3(0,1,0);

function grazingPair(ctx,home,models) {
  const bed=makeHabitats({...ctx,habitats:{snails:home},residentPads:['snails']});
  const pad=bed.pads.snails;
  const pair=models.map((gltf,i)=>{
    const shell=gltf.scene;
    shell.position.set(i?.54:-.51,0,i?-.079:.14);
    shell.rotation.y=i?-1.08:-1.27;
    shell.scale.setScalar(i?3.28:3.38);
    pad.add(shell);
    return graze({gltf,variant:i?'turquoise':'amber'});
  });
  return {update(dt){
    for(const [i,snail] of pair.entries()) {
      const d=distance(ctx.player,home);
      models[i].scene.traverse(o=>{if(o.material?.name==='Tide-worn scales') o.visible=d<7;});
      snail.update(dt,d);
    }
  },state:()=>pair.map(s=>s.state())};
}

// One silverfish falls beside the feeding group. Its spine stops moving
// at ground contact, just as in the valley shower.
function silverfish(ctx,home) {
  const fish=flotsam(ctx.scene,ctx.shared,1)[0], {body,shade}=fish;
  const rotation=new Quaternion().setFromUnitVectors(up,ctx.terrain.normal(home.x,home.z));
  const place=new Vector3().copy(home);
  rotation.multiply(new Quaternion().setFromAxisAngle(up,.61));
  shade.position.copy(place);
  shade.quaternion.copy(rotation);
  let time;
  function update(dt) {
    time=(time+dt)%12;
    const t=time-2.2;
    shade.visible=body.visible=t>-1.45 && t<5.4;
    if(!body.visible) return;
    const height=t<0?5*t*t:.11*Math.abs(Math.sin(t*12))*Math.exp(-5*t);
    body.position.copy(place);
    body.position.y+=height+.107-.36*MathUtils.smoothstep(t,4.7,5.4);
    body.quaternion.copy(rotation);
    if(t<0) {
      body.rotateX(t*6);
      body.rotateZ(t*1.6);
      fish.beat(t);
    } else fish.beat(null);
    shade.material.opacity=MathUtils.clamp(1-height,0,1)*(1-MathUtils.smoothstep(t,4.7,5.4));
  }
  return {update,reset(){time=0;update(0);},state:()=>!body.visible?'away':time<2.2?'falling':'landed'};
}

export async function clearing(options) {
  const {scene,player,camera,hostile,active,quality,forest}=options;
  const loader=new GLTFLoader();
  async function load(url) {
    const data=await loader.loadAsync(url);
    await limitMaps(data.scene,quality);
    return data;
  }
  const sources=Promise.all([ratUrl,moleUrl,guardUrl,clutchUrl,amberUrl,fanUrl].map(load));
  let land;
  const environment=createGrove({...options,seed:17653,clearings:trail,populate(info){
    land=info;
    return {state:()=>({}),update(){},dispose(){},constrain:(x,z)=>({x,z})};
  }});
  const [world,[ratModel,moleModel,guardian,eggs,amber,fan]]=await Promise.all([environment,sources]);
  const {height}=world, {terrain,shared}=land;
  const ground=(x,z)=>{ const p=spot(x,z); return {...p,y:height(p.x,p.z)}; };
  const meal=ground(0,0), nest=ground(4,-9), bush=ground(8.35,-1.7);
  const ledge=ground(-2.15,5.5), den=ground(2.35,6.6);
  const troop={...spot(-10.8,-3.7),seed:237,id:'cinders',homes:[spot(-11,-1.7),spot(-9.2,-4.7),spot(-12.2,-5.7)]};
  const targets=[], obstacles=[{...ledge,bodyRadius:1.26},{...den,bodyRadius:.42}];
  const move=walker(world,targets,obstacles), bites=createBites(forest,options.clearInput);
  const canFight=()=>active() && hostile() && !bites.captured;
  const ctx={...land,...options,world,targets,obstacles,bites,height,carrion:[meal],
    active:canFight,constrain:world.constrain,clearPath:(...p)=>clearPath(world,...p),
    hurt(hit) {
      if(!canFight() || !clearPath(world,player.x,player.z,hit.x,hit.z)) return 'miss';
      return sword.hurt(hit);
    }};
  const entry=approach(trail,options.start)??spawn;
  const locate=()=>Object.assign(player,startPose(world,entry),{hp:100,maxHp:100});
  locate();
  const sword=createSword(ctx);
  const hollow=hollowWildlife(ctx,trail,load,28);
  function finish(data) {
    data.scene.traverse(o=>{
      if(!o.isMesh) return;
      o.receiveShadow=true;
      inGrove(o.material,shared,{value:1});
    });
    return data;
  }
  function mount(data,point,yaw=0) {
    const root=new Group();
    root.position.copy(point);
    root.rotation.y=yaw;
    root.add(finish(data).scene);
    scene.add(root);
    root.updateMatrixWorld(true);
    return root;
  }

  // The same rigs forage, patrol and walk in both modes. Prevent the first
  // warning while peaceful, and keep the two packs from starting together.
  const rivalsCtx={...ctx,clearPath:(...p)=>hostile() &&
    (distance(player,troop)<6.8 || targets.some(t=>t.kind==='rival'&&t.engaged)) &&
    !targets.some(t=>t.kind==='rat'&&t.engaged) && ctx.clearPath(...p)};
  const rivals=createRivals(rivalsCtx,troop);
  targets.push(...rivals.targets);
  const camp={...meal,meal};
  const ratCtx={...ctx,clearPath:(...p)=>hostile() && distance(player,meal)<6.2 && ctx.clearPath(...p)};
  const rats=[ground(-1.45,.88),ground(1.36,.41),ground(-.24,-1.33)].map((home,i)=>{
    const body=ratModel.scene.clone();
    body.traverse(o=>{if(o.isMesh) o.material=o.material.clone();});
    const gltf={...ratModel,scene:body};
    const rat=createRat(ratCtx,{...home,id:'rat-'+i,camp,gltf,root:mount(gltf,home)});
    targets.push(rat.target);
    return rat;
  });
  // Keep the patrol and physical separation while the guardian is peaceful.
  const observer={
    get hp(){return hostile()?player.hp:0;},
    get x(){return player.x;},set x(x){player.x=x;},
    get z(){return player.z;},set z(z){player.z=z;},
    get y(){return player.y;}
  };
  const vent=createVent({...ctx,player:observer},{...nest,id:'vent',regional:true,
    gltf:guardian,root:mount(guardian,nest,1),clutch:mount(eggs,nest,1)});
  targets.push(vent.target);
  const mole=residentMole(ctx,finish(moleModel),den);
  const snails=grazingPair(ctx,ledge,[finish(amber),finish(fan)]);
  const fish=silverfish(ctx,ground(-3.4,1.52));
  const food=createCarrion(ctx,[meal]);
  const [plant]=await Promise.all([residents(ctx,'bloom',load),rivalsCtx.cinderModel,hollow.prepare()]);
  plant.place({...bush,id:'pelican',seed:2.75});
  obstacles.push(plant.obstacle);
  scene.add(plant.root);
  const fighters=[...rats,rivals,vent];
  const residentsAt=[
    [ledge,'Reef snails'],[den,'Wreck-mole'],[bush,'Pelican plant'],[nest,'Ventback']
  ];
  const labels={rival:'Cinder Rootknife',rat:'Octo-rat',vent:'Ventback'};
  for(const site of trail) labels[site.kind]=site.name;
  function clear(){sword.clear();options.clearInput();}
  function restore() {
    clear();
    bites.reset();
    sword.reset();
    hollow.reset();
    for(const actor of fighters) actor.reset();
    mole.reset();
  }
  function reset(){
    locate();
    restore();
    fish.reset();
    forest.nextStep=.5;
  }
  function animals(dt) {
    for(const actor of fighters) actor.update(dt);
    hollow.update(dt);
    fish.update(dt);
    food.update(dt);
    mole.update(dt);
    snails.update(dt);
    plant.update(dt,distance(bush,player));
  }
  reset();
  animals(0);
  return {
    clear,reset,
    toggle(){
      if(!hostile()) restore();
      else clear();
    },
    step(real,input) {
      const dt=hostile()?sword.timeStep(real):real;
      if(bites.captured) player.vx=player.vz=0;
      else {
        const [side,forward]=input.move(real);
        move(player,side*hollow.pace,forward*hollow.pace,dt,hostile() && sword.attacking,!ctx.reduced);
      }
      if(hostile()) sword.update(dt);
      animals(dt);
      if(hostile()) bites.step(dt,ctx,sword);
      return dt;
    },
    draw(time,dt) {
      camera.position.set(player.x,player.y+player.bob,player.z);
      camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
      if(hostile()) {sword.camera(dt);bites.view(camera);}
      camera.updateMatrixWorld();
      world.update(time,dt,camera);
      options.renderer.render(scene,camera);
      if(hostile()) sword.render(dt);
    },
    contact:world.contact,
    focus() {
      if(hostile()) return '';
      let name='',score=Infinity;
      function consider(point,label) {
        const dx=point.x-player.x,dz=point.z-player.z,d=Math.hypot(dx,dz);
        const angle=Math.acos(MathUtils.clamp((-dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw))/d,-1,1));
        const rank=angle+d*.038;
        if(d<8.5&&angle<.37&&rank<score){name=label;score=rank;}
      }
      for(const [point,label] of residentsAt) consider(point,label);
      for(const target of targets) consider(target,labels[target.kind]);
      return name;
    },
    state:()=>({hollow:hollow.state(),mole:mole.state(),snails:snails.state(),bloom:bites.state(),vent:vent.state(),
      rats:rats.map(a=>a.state()),rivals:rivals.state(),fish:fish.state(),sword:sword.state()})
  };
}
