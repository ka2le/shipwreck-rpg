import * as T from 'three';
import { startPose } from '../../shared/walk.js';
import { createGrove } from '../valley-sword-01/environment/grove.js';
import * as trees from '../valley-sword-01/environment/trees/world.js';
import { mountains } from '../valley-sword-01/environment/valley/mountains.js';
import { GARDEN } from '../valley-sword-01/environment/valley/keeps.js';
import { clearings as trails, trailStart } from '../valley-sword-01/routes.js';
import { grounds } from '../valley-sword-01/wildlife/ranges.js';
import { findClearings } from '../valley-sword-01/finds/places.js';
import { sites, shapeGround } from '../valley-sword-01/wonders/places.js';
import { createWonders } from '../valley-sword-01/wonders/index.js';
import { createFooting } from '../valley-sword-01/footing.js';
import { tumble } from '../valley-sword-01/tumble.js';
import { createPortals } from '../valley-sword-01/portals/index.js';
import { GATES, gate, gateApproach } from '../valley-sword-01/portals/places.js';
import { createSkyEvent } from '../valley-sword-01/sky-event.js';
import { createUpriver } from '../valley-sword-01/upriver.js';
import { clearingsFor, separate } from './battlefield.js';
import { createSlide } from './slide.js';

// Use the same authored soil, approaches and trees. Only the landscape and
// sky spectacles load here. No dens, guardians, inventory or melee systems.
const features=import.meta.glob('../valley-sword-01/wonders/{sleeping,tiny,night,wind,oak,shift,jelly}/index.js',{eager:true,import:'create'});

export const destinations=[
  {id:'checkpoint',label:'Return to checkpoint',group:'Assault'},
  ...['earth-wave','falls','rim'].map((id,i)=>({
    id,label:['Looped hill · walk upside down','Rising waterfall · log bridge','Rising waterfall · upper pool'][i],
    group:'Wonders',start:trailStart(id),tags:'reverse gravity water upside down wave'
  })),
  ...sites.filter(s=>['root-door','night-rock','seasonal-oak','sleeping-hill','moving-mountain','sky-jellies'].includes(s.id)
    || s.id.startsWith('wind-')).map(s=>({...s,group:'Wonders',tags:s.id==='sleeping-hill'?'breathing landscape':s.tags})),
  ...GATES.map(g=>({
    id:'gate-'+g.id,label:g.label+' → '+gate(g.partner).label,group:'Tree portals',start:gateApproach(g.id)
  }))
];

export async function landscape(options) {
  const {scene,renderer,quality,extraHigh,player,cover,forest,camera,checkpoints}=options;
  const seed=17653;
  const clearings=trails.concat(findClearings,sites.flatMap(s=>s.clearings ?? (s.r>0?[s]:[])),clearingsFor(checkpoints));
  let land;
  const world=await createGrove({
    scene,renderer,quality,extraHigh,seed,clearings,camps:grounds(),dense:true,fullWorld:true,
    beds:{clearings,shapeGround,garden:GARDEN},rising:true,mountains,
    // Out-of-view trunks must still stop the guard on the player's flank.
    trees:{...trees,plant(env) {
      env.land.stormlineSurvey=env.plan;
      return trees.plant(env);
    }},
    populate(resources) {
      land=resources;
      return {constrain:(x,z)=>({x,z}),update(){},dispose(){},state:()=>[]};
    }
  });
  const {shared,terrain}=land;
  const portals=createPortals({scene,world,renderer,quality,shared,sound:forest,pose:player,seed,save:false,
    open:GATES.map(g=>g.id)});
  const ctx={...options,...land,portals,world,targets:[],obstacles:[],carrion:[],
    height:world.height,constrain:world.constrain,fullWorld:true,blocked:terrain.blocked};
  Object.assign(player,startPose(world),{hp:100,scale:1,debugFlight:false});
  // Collision is shared by the feet and the running jump, while the
  // otherwise unmodified loose ground still supports inverted walking.
  for(const name of ['walk','fall']) {
    const move=world.loose[name];
    world.loose[name]=(...args)=>separate(move(...args),cover);
  }
  const felt=tumble(ctx);
  const footing=ctx.footing=createFooting(ctx,felt);
  const sky=ctx.sky=createSkyEvent(ctx);
  sky.reset();
  const river=createUpriver(ctx,footing);
  const wonders=ctx.wonders=await createWonders(ctx,features);
  const slide=createSlide(ctx,felt);
  portals.tell({
    carry:(p,dy)=>footing.carry(p,dy),
    parted:sky.leave,
    moved(){ slide.reset(); world.contacts?.reset(); }
  });
  const roll=new T.Quaternion(),axis=new T.Vector3(),eye=new T.Vector3();
  return {
    world,terrain,shared,portals,footing,wonders,slide,
    spawn(start) {
      Object.assign(player,startPose(world,start),{hp:100,scale:1,steady:true});
      world.contacts?.reset();
      portals.reset();
      slide.reset();
      footing.release();
      sky.reset();
      river.reset();
      wonders.reset();
      forest.nextStep=.55;
      world.rebakeShadows();
    },
    setSquad(enemies) {
      // The ground, sky and river all hold onto the original array.
      for(let i=ctx.targets.length-1;i>=0;i--) if(ctx.targets[i].soldier) ctx.targets.splice(i,1);
      ctx.targets.push(...enemies);
    },
    move(side,forward,sprint,dt,crouch) {
      const {x,z}=player;
      slide.move(side,forward,sprint,dt,crouch);
      portals.step(x,z);
      wonders.update(dt);
      if(!wonders.inside) { sky.update(dt); river.update(dt); }
    },
    look(time,dt) {
      world.contacts?.sample(ctx,dt);
      const lean=footing.lean(player);
      if(lean) {
        const {ax,az}=world.land.breaker.way;
        roll.setFromAxisAngle(axis.set(ax,0,az),lean);
        camera.position.sub(eye.copy(player)).applyQuaternion(roll).add(eye);
        camera.quaternion.premultiply(roll);
      }
      wonders.view(time,dt,camera);
      camera.updateMatrixWorld();
      portals.update(time,dt,camera,false);
    },
    dispose() {
      wonders.dispose();
      river.dispose();
      sky.dispose();
      portals.dispose();
      world.dispose();
    }
  };
}
