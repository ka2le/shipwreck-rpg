import { Group, InstancedMesh, Vector3 } from 'three';
import { place, smooth } from '../valley-01/util.js';
import { length } from './flight.js';
import { routes } from './routes.js';
import { cast } from './animals/cast.js';
import { glance, plan, rooms, shelves, spots } from './animals/plan.js';
import { shelf, slopes } from './animals/ledges.js';

const { sin, cos, max }=Math;
// Metres along the trail, offset to the pilot's right, room for the animal.
export const wildlifeClearings=rooms('forest');
export const nests=spots('weave');

// Use the valley's animation rigs directly. The riders pass through without
// entering any encounter or adding targets to the scene.
export async function createMatWildlife(env,camera) {
  const {scene,terrain,shared,renderer,noise,tex}=env;
  const {inGrove,limitMaps,release}=await import('../living-grove-01/wildlife/index.js');
  const ctx={quality:'phone',shared,height:terrain.height,player:new Vector3(),pace:0};
  // The animals of the course on the screen, and those who get ready for the next one.
  const here=new Group(), group=new Group(), company=cast({ctx,shared,inGrove,limitMaps}), actors={}, stages={};
  here.name='Valley wildlife';
  group.name='Wildlife in the wings';

  // A home in the frame of the trail, which goes on straight beyond the finish.
  function settle(level,{s,side,...home}) {
    const {at,heading}=routes[level], yaw=heading(s), over=max(0,s-length);
    const {x,y,z}=at(s);
    return {...home,s,yaw,off:side,side:Math.sign(side),y,
      x:x-sin(yaw)*over+cos(yaw)*side, z:z-cos(yaw)*over-sin(yaw)*side};
  }
  // The grove's middle mushrooms are 1.43 times its model, whose cap is 1.34 high where the stem would come out.
  function capped({cap:[s,side],...home}) {
    const {at,heading,height}=routes.weave, yaw=heading(s), p=at(s), out=Math.sign(side);
    const x=p.x+side*cos(yaw)-2*out, z=p.z-side*sin(yaw)+2;
    return {...home,yaw,side:out,x,z,y:height(x,z)+1.9};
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
          .map(h=>'shelf' in h ? perched(h,ledges[h.shelf]) : h.cap ? capped(h) : settle(level,h)).sort((a,b)=>a.s-b.s)});
      }
      const sitting=stage.acts.flatMap(a=>a.homes).filter(h=>h.perch);
      if(sitting.length) stage.ground.push(stones(level,sitting));
      stage.roots=[...stage.ground,...stage.acts.map(a=>a.actor.root)];
      stage.waiting=stage.roots.map(root=>root.parent===here ? double(root) : root);
      for(const root of stage.waiting) { root.visible=false; group.add(root); }
      return stages[level]=stage;
    })();
  }

  // Shaders depend on the landscape. Who is busy on the screen sends an understudy with the same materials.
  function double(root) {
    const stand=new Group();
    root.traverse(o=>{ if(o.isMesh) stand.add(o.clone(false)); });
    return stand;
  }

  let on, was=0;
  function enter(stage) {
    on=stage;
    for(const root of stage.waiting) root.removeFromParent();
    for(const root of [...here.children]) root.removeFromParent();
    here.add(...stage.roots);
  }
  return {
    group,prepare,glance,
    update(level,s,time,dt,camera) {
      const stage=stages[level];
      if(!stage?.acts) return;
      if(on!==stage) enter(stage);
      if(here.parent!==group.parent) group.parent.add(here);
      ctx.player.copy(camera.position);
      // How fast the riders are going: animals look up for whoever is on the way.
      if(dt) ctx.pace+=((s>was && s-was<3 ? 1 : 0)-ctx.pace)*Math.min(1,dt*5);
      const leap=Math.abs(s-was)>3;
      was=s;
      for(const root of stage.ground) root.visible=true;
      for(const act of stage.acts) {
        const {actor,homes}=act, {root,coverage,shades,show}=actor;
        const home=homes.find(h=>h.s-s<(h.far ?? actor.far ?? 32) && h.s-s>-5), far=home?.far ?? actor.far ?? 32;
        root.visible=!!home;
        // Who moves on to a home nearby comes into sight softly.
        act.seen=leap ? 1 : home===act.home ? Math.min(1,act.seen+dt/.8) : 0;
        act.home=home;
        if(!home) continue;
        coverage.value=(1-smooth(far-9,far,home.s-s))*act.seen;
        ctx.height=home.swims ? ()=>home.swims-.58 : home.shelf?.height ?? routes[level].height ?? terrain.height;
        show(home,time,dt,s-home.s);
        for(const shade of shades) shade.visible=coverage.value>.6;
      }
    },
    dispose() {
      company.dispose();
      for(const stage of Object.values(stages)) stage.roots?.forEach(release);
    }
  };
}
