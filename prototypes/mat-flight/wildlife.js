import { Group, InstancedMesh, Vector3 } from 'three';
import { place, smooth } from '../valley-01/util.js';
import { LAKE } from '../valley-sword-01/environment/valley/geography.js';
import { length } from './flight.js';
import { routes } from './routes.js';
import { cast } from './animals/cast.js';
import { plan, rooms, shelves } from './animals/plan.js';
import { shelf, slopes } from './animals/ledges.js';

const { sin, cos, max }=Math;
// Metres along the trail, offset to the pilot's right, room for the animal.
export const wildlifeClearings=rooms('forest');
export const nests=rooms('weave');

// Use the valley's animation rigs directly. The riders pass through without
// entering any encounter or adding targets to the scene.
export async function createMatWildlife(env,camera) {
  const {scene,terrain,shared,renderer,noise,tex}=env;
  const {inGrove,limitMaps,release}=await import('../living-grove-01/wildlife/index.js');
  const ctx={quality:'phone',shared,height:terrain.height,player:new Vector3(),pace:0};
  const group=new Group(), company=cast({ctx,shared,inGrove,limitMaps}), actors={}, stages={};
  group.name='Valley wildlife';
  scene.add(group);

  // A home in the frame of the trail, which goes on straight beyond the finish.
  function settle(level,{s,side,...home}) {
    const {at,heading}=routes[level], yaw=heading(s), over=max(0,s-length);
    const {x,y,z}=at(s);
    return {...home,s,yaw,off:side,side:Math.sign(side),y,
      x:x-sin(yaw)*over+cos(yaw)*side, z:z-cos(yaw)*over-sin(yaw)*side};
  }
  function perched(home,ledge) {
    const [x,z]=home.at, [X,Z]=ledge.world(x,z);
    return {...home,s:ledge.s-z,yaw:ledge.yaw,side:ledge.out,x:X,z:Z,y:ledge.height(X,Z),
      shelf:ledge,spot:{x,z,round:home.round,face:home.face,rise:home.rise}};
  }

  // A stone of the valley for every bird to sit on. Its highest point carries the feet.
  function stones(level,homes) {
    const {geometry}=scene.getObjectByName('stone'), {position}=geometry.attributes, tip=new Vector3(), p=new Vector3();
    for(let i=0;i<position.count;i++) if(p.fromBufferAttribute(position,i).y>tip.y && Math.hypot(p.x,p.z)<.5) tip.copy(p);
    const rocks=new InstancedMesh(geometry,env.mats.rock,homes.length);
    homes.forEach((home,i)=>{
      const [r,h]=home.perch, {x,z}=home, floor=routes[level].height ?? terrain.height;
      const m=place(x,floor(x,z)-.12,z,home.s,r,null,0,h);
      rocks.setMatrixAt(i,m);
      p.copy(tip).applyMatrix4(m);
      Object.assign(home,{x:p.x,y:p.y-.02,z:p.z});
    });
    rocks.receiveShadow=true;
    rocks.computeBoundingSphere();
    return rocks;
  }

  // Build only what a course needs, one animal at a time, while another course may be on the screen.
  function prepare(level) {
    return stages[level]??=(async()=>{
      const stage={level,ground:[],acts:[]}, homes=plan[level] ?? [];
      const names=[...new Set(homes.map(h=>h.who))];
      let ledges=[];
      if(homes.some(h=>'shelf' in h)) {
        const skins=slopes(tex.noise), trail={...routes[level],length};
        for(const spec of shelves) { ledges.push(shelf(trail,noise,skins,spec)); await env.breathe(); }
        stage.ground=ledges.map(l=>l.root);
      }
      for(const who of names) {
        actors[who]??=company[who](renderer);
        const actor=await actors[who];
        await env.breathe();
        stage.acts.push({actor,homes:homes.filter(h=>h.who===who)
          .map(h=>'shelf' in h ? perched(h,ledges[h.shelf]) : settle(level,h)).sort((a,b)=>a.s-b.s)});
      }
      const sitting=stage.acts.flatMap(a=>a.homes).filter(h=>h.perch);
      if(sitting.length) stage.ground.push(stones(level,sitting));
      stage.roots=[...stage.ground,...stage.acts.map(a=>a.actor.root)];
      // Whoever belongs here joins the company, next to those who are on the screen just now.
      for(const root of stage.roots) { root.visible=false; group.add(root); }
      return stages[level]=stage;
    })();
  }

  const afloat=()=>LAKE-.42; // up to the belly in the lake
  let on, was=0;
  function enter(stage) {
    on=stage;
    for(const root of [...group.children]) if(!stage.roots.includes(root)) root.removeFromParent();
    group.add(...stage.roots);
  }
  return {
    group,prepare,
    update(level,s,time,dt,camera) {
      const stage=stages[level];
      if(!stage?.acts) return;
      if(on!==stage) enter(stage);
      ctx.player.copy(camera.position);
      // How fast the riders are going: animals look up for whoever is on the way.
      if(dt) ctx.pace+=((s>was && s-was<3 ? 1 : 0)-ctx.pace)*Math.min(1,dt*5);
      was=s;
      for(const root of stage.ground) root.visible=true;
      for(const {actor,homes} of stage.acts) {
        const {root,coverage,shades,show}=actor;
        const home=homes.find(h=>h.s-s<(h.far ?? actor.far ?? 32) && h.s-s>-5), far=home?.far ?? actor.far ?? 32;
        root.visible=!!home;
        if(!home) continue;
        coverage.value=1-smooth(far-9,far,home.s-s);
        ctx.height=home.swims ? afloat : home.shelf?.height ?? routes[level].height ?? terrain.height;
        show(home,time,dt,s-home.s);
        for(const shade of shades) shade.visible=coverage.value>.6;
      }
    },
    dispose() {
      company.dispose();
      release(group);
    }
  };
}
