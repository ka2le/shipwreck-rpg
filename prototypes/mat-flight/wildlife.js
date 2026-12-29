import { Color, Group, InstancedMesh, Vector3 } from 'three';
import { place, smooth } from '../valley-01/util.js';
import { fullLength as length, routes } from './routes.js';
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

  // An animal that cannot be fetched stays away, and may come another time.
  async function hire(who) {
    try { return await (actors[who]??=company[who](renderer)); }
    catch(e) { console.warn('[wildlife]',who,e); delete actors[who]; }
  }
  // Shaders depend on the landscape. While they are being made, an understudy with the same shapes and materials
  // waits in the wings, so whoever is on the screen can stay there.
  function understudy(root) {
    const stand=new Group();
    root.traverse(o=>{ if(o.isMesh) stand.add(o.clone(false)); });
    stand.visible=false;
    group.add(stand);
    return stand;
  }
  function retire(stand) {
    stand.removeFromParent();
    // The stand-in owns only its copied instance buffers. Skins and geometry
    // are still used by the real animal.
    for(const piece of stand.children) if(piece.isInstancedMesh) piece.dispose();
  }
  const first=20; // metres that the friends look ahead before they leave
  const begins=h=>'shelf' in h ? shelves[h.shelf].s : h.s;
  function homesOf({level,ledges},who) {
    return plan[level].filter(h=>h.who===who && (!('shelf' in h) || ledges[h.shelf]))
      .map(h=>'shelf' in h ? perched(h,ledges[h.shelf]) : h.cap ? capped(h) : settle(level,h)).sort((a,b)=>a.s-b.s);
  }
  // The ledges of a course between two points of the trail.
  async function build(stage,near,far,pause) {
    const roots=[];
    if(!plan[stage.level].some(h=>'shelf' in h)) return roots;
    const skins=stage.skins??=slopes(tex.noise), trail={...routes[stage.level],length};
    for(const [i,spec] of shelves.entries()) if(spec.s>near && spec.s<=far) {
      const {root}=stage.ledges[i]=shelf(trail,noise,skins,spec);
      root.visible=true;
      roots.push(root);
      await pause();
    }
    return roots;
  }
  async function join(stage,who) {
    const actor=await hire(who);
    if(!actor) return;
    const homes=homesOf(stage,who), sitting=homes.filter(h=>h.perch), roots=[actor.root];
    if(sitting.length) roots.push(stones(stage.level,sitting));
    homes.forEach(home=>actor.ready?.(home));
    return {act:{who,actor,homes},roots};
  }

  // What the friends see before they leave. The picture on the screen may be of another course.
  function prepare(level,pause=env.breathe) {
    return stages[level]??=(async()=>{
      const stage={level,ledges:[],acts:[],roots:[],waiting:[]}, homes=plan[level]??=[];
      stage.roots.push(...await build(stage,-1,first,pause));
      for(const who of new Set(homes.filter(h=>begins(h)<=first).map(h=>h.who))) {
        const joined=await join(stage,who);
        await pause();
        if(!joined) continue;
        stage.acts.push(joined.act);
        stage.roots.push(...joined.roots);
      }
      stage.waiting=stage.roots.map(understudy);
      return stages[level]=stage;
    })().catch(error=>{ delete stages[level]; throw error; });
  }
  // Everybody else, in the order in which the riders will meet them, while the course may already be on the screen.
  // warm makes the shaders of those in the wings, and only then do they come on.
  function complete(level,{pause=env.breathe,warm=async()=>{}}={}) {
    return rest[level]??=(async()=>{
      const stage=await prepare(level);
      const enlist=async roots=>{
        const stands=roots.map(understudy);
        try { await warm(); }
        finally { stands.forEach(retire); }
        stage.roots.push(...roots);
        if(on===stage) here.add(...roots);
      };
      await pause();
      const ledges=await build(stage,first,Infinity,pause);
      if(ledges.length) {
        await enlist(ledges);
        // Those who are here already keep their place, and now know the ledges farther on.
        for(const act of stage.acts) act.homes.push(...homesOf(stage,act.who).slice(act.homes.length));
      }
      const known=new Set(stage.acts.map(a=>a.who)), later=plan[level].filter(h=>!known.has(h.who)).sort((a,b)=>begins(a)-begins(b));
      for(const who of new Set(later.map(h=>h.who))) {
        await pause();
        const joined=await join(stage,who);
        if(!joined) continue;
        await enlist(joined.roots);
        stage.acts.push(joined.act);
      }
    })();
  }

  // These two courses do not use the valley's haze, so its animals get one in the colours of their water and sky.
  const {uFogP,uFogCool,uFogWarm}=shared, sunny=uFogWarm.value.clone();
  const haze={reef:{thick:.01,cool:new Color('#25b4cd'),warm:new Color('#7fdde2')},candy:{thick:.005,cool:new Color('#ffd2b0'),warm:new Color('#ffe0c0')}};
  const rest={};
  let on, was=0;
  function enter(stage) {
    on=stage;
    was=-99; // whoever is there already needs no soft entrance
    stage.waiting.splice(0).forEach(retire);
    for(const root of [...here.children]) root.removeFromParent();
    if(stage.roots.length) here.add(...stage.roots);
    uFogWarm.value.copy(haze[stage.level]?.warm ?? sunny);
  }
  return {
    group,prepare,complete,glance,
    update(level,s,time,dt,camera) {
      const stage=stages[level];
      if(!stage?.acts) return;
      if(on!==stage) enter(stage);
      if(here.parent!==group.parent) group.parent.add(here);
      if(haze[level]) {
        uFogP.value.set(haze[level].thick,0,0,1);
        uFogCool.value.copy(haze[level].cool);
      }
      ctx.player.copy(camera.position);
      // How fast the riders are going: animals look up for whoever is on the way.
      if(dt) ctx.pace+=((s>was && s-was<3 ? 1 : 0)-ctx.pace)*Math.min(1,dt*5);
      const leap=Math.abs(s-was)>3;
      was=s;
      for(const act of stage.acts) {
        const {actor,homes}=act, {root,coverage,shades,show}=actor;
        const home=homes.find(h=>h.s-s<(h.far ?? actor.far ?? 32) && h.s-s>-5), far=home?.far ?? actor.far ?? 32;
        root.visible=!!home && !act.failed;
        if(act.failed) continue;
        // Who moves on to a home nearby comes into sight softly.
        act.seen=leap ? 1 : home===act.home ? Math.min(1,act.seen+dt/.8) : 0;
        act.home=home;
        if(!home) continue;
        coverage.value=(1-smooth(far-9,far,home.s-s))*act.seen;
        ctx.height=home.swims ? ()=>home.swims-.58 : home.shelf?.height ?? routes[level].height ?? terrain.height;
        // A broken animation should only remove that animal from this
        // course. Keep the riders, input and remaining scenery running.
        try { show(home,time,dt,s-home.s); }
        catch(error) {
          root.visible=false;
          act.failed=true;
          console.warn('Flying Mat wildlife',level,act.who,s,error);
          continue;
        }
        for(const shade of shades) shade.visible=coverage.value>.6;
      }
    },
    dispose() {
      company.dispose();
      for(const stage of Object.values(stages)) stage.roots?.forEach(release);
    }
  };
}
