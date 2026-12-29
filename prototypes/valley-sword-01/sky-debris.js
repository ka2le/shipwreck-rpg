import * as T from 'three';
import { AIR } from '../valley-01/materials.js';
import { Rand, lerp, smooth, TAU } from '../valley-01/util.js';
import { caveShelter } from './environment/valley/gorge.js';
import { contacts, shoal, strake } from './sky-flotsam.js';
import { seaworn, wreck } from './sky-wreckage.js';
import { scatter } from './sky-scatter.js';

const {sin,cos,abs,exp,hypot,max,min,asin,atan2,PI}=Math;
const up=new T.Vector3(0,1,0), east=new T.Vector3(1,0,0), south=new T.Vector3(0,0,1);
const gap=(a,x,z)=>hypot(x-a.x,z-a.z);

// pool is how many there can be, and how many on a phone. hit is how far from its middle it strikes and blow what
// that costs. lies is half its length and width.
const KINDS={
  fish:  {pool:[18,11],hit:.5, blow:3, push:1.6,lies:[.52,.2], scale:[.71,1.36]},
  plank: {pool:[24,15],hit:.62,blow:8, push:3,  lies:[.74,.2], scale:[.58,1.6]},
  barrel:{pool:[5,3],  hit:.6, blow:16,push:6,  lies:[.52,.48],scale:[.92,1.14],body:.36,tall:.8},
  crate: {pool:[4,2],  hit:.65,blow:16,push:6,  lies:[.5,.5],  scale:[.86,1.12],body:.44,tall:.75},
  chest: {pool:[1,1],  hit:.6, blow:16,push:6,  lies:[.55,.34],scale:[1,1],     body:.42,tall:.58},
  // What breaks the forest. room is the clearance it asks for, solid what is left standing in the way.
  wheel: {pool:[1,1],hit:1,  blow:20,push:6, room:.7, force:.8, spin:3,  solid:[[0,0,.5]]},
  dinghy:{pool:[1,1],hit:1.7,blow:30,push:7, room:1.7,force:1.3,spin:2.2,solid:[[-1.1,.1,.55],[0,.1,.62],[1.1,.1,.55]]},
  anchor:{pool:[1,1],hit:1.3,blow:34,push:8, room:1,  force:1.6,spin:.5, solid:[[.1,0,.55]]},
  mast:  {pool:[1,1],hit:1.2,blow:34,push:8, room:.8, force:1.5,spin:.22,solid:[[0,0,.3]]},
  bow:   {pool:[1,1],hit:2.8,blow:45,push:9, room:2.7,force:2.2,spin:.34,solid:[[-1.5,0,.9],[0,0,1.25],[1.6,0,1.25]]}
};
export const HEAVY=['mast','anchor','dinghy','wheel','bow'];

// How far it has fallen by the share of its time, reaching its full speed after a seventh of it.
const REACHES=.15, whole=1-REACHES*(1-exp(-1/REACHES));
const fallen=v=>(v-REACHES*(1-exp(-v/REACHES)))/whole;
// What share of its way is still to come, across and down, when u of its time is left. Whatever is hurled at the
// walker sinks first and then comes in low.
const ahead=(p,u)=>{ const k=1-fallen(1-u); return p.hurled ? [u,u**1.7] : [k,k]; };

// Soil that something heavy drives up around itself. Until it lands, the same patch is the shadow of what comes.
function crater(shared,height) {
  const rows=[[0,-.05,1],[.36,0,1],[.62,.11,1],[.8,.17,1],[.96,.07,.9],[1.14,.02,.45],[1.42,.02,0]], seg=26, n=rows.length*seg, index=[];
  for(let i=1;i<rows.length;i++) for(let j=0;j<seg;j++) {
    const a=(i-1)*seg+j, b=(i-1)*seg+(j+1)%seg, c=a+seg, d=b+seg;
    index.push(a,b,c,b,d,c);
  }
  const geometry=new T.BufferGeometry(), place=new T.Float32BufferAttribute(new Float32Array(n*3),3), tone=new T.Float32BufferAttribute(new Float32Array(n*4),4);
  geometry.setAttribute('position',place); geometry.setAttribute('color',tone); geometry.setIndex(index);
  const material=new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>','#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;\nuniform sampler2D uNoise;\n'+AIR)
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=.35+1.3*texture2D(uNoise,vAt.xz*.61).g; diffuseColor.a*=smoothstep(0.,.35,vColor.a+.5*(texture2D(uNoise,vAt.xz*.23).r-.5));`)
      .replace('#include <tonemapping_fragment>','gl_FragColor.rgb=groveAir(gl_FragColor.rgb,vAt);\n#include <tonemapping_fragment>');
  };
  material.customProgramCacheKey=()=>'driven-soil';
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Driven soil';
  mesh.receiveShadow=true; mesh.frustumCulled=mesh.visible=false;
  return {mesh,
    lay({x,z},R,random) {
      const seed=random()*9;
      rows.forEach(([r,,a],i)=>{ for(let j=0;j<seg;j++) {
        const w=TAU*j/seg, q=R*r*(1+.12*sin(3*w+seed)+.07*sin(7*w-seed)), u=x+q*cos(w), v=z+q*sin(w);
        place.setXYZ(i*seg+j,u,height(u,v)+.025,v); tone.setXYZW(i*seg+j,0,0,0,a*(1-r*.55));
      } });
      place.needsUpdate=tone.needsUpdate=true;
      geometry.computeVertexNormals();
      material.opacity=0; mesh.visible=true;
    },
    shade(k) { material.opacity=k; },
    raise(R,random) {
      rows.forEach(([,h,a],i)=>{ for(let j=0;j<seg;j++) {
        const k=i*seg+j, own=random.range(.65,1.3);
        place.setY(k,place.getY(k)+h*(.6+.5*R)*random.range(.45,1.45)); tone.setXYZW(k,.115*own,.077*own,.047*own,a);
      } });
      place.needsUpdate=tone.needsUpdate=true;
      geometry.computeVertexNormals();
      material.opacity=1;
    }
  };
}

// Everything that comes down within reach of the walker, and what is left of it afterwards.
export function createDebris(ctx,root,say) {
  const {player,terrain,height,constrain,targets,carrion,world,shared}=ctx;
  const obstacles=ctx.obstacles ?? [], phone=ctx.quality==='phone' ? 1 : 0;
  const dust=scatter(root,shared,phone), worn=seaworn(shared), pools={}, pieces=[];
  const never=new T.Matrix4().makeScale(0,0,0), matrix=new T.Matrix4(), turn=new T.Quaternion(), tilt=new T.Quaternion(), at=new T.Vector3(), off=new T.Vector3(), size=new T.Vector3();
  let random, clock=0, named=0;

  let shades=0;
  const blank=mesh=>{ for(let i=0;i<mesh.count;i++) mesh.setMatrixAt(i,never); };
  function pool(kind,meshes) {
    const slots=[];
    for(let i=0;i<KINDS[kind].pool[phone];i++) slots.push({mesh:meshes[i%meshes.length],index:i/meshes.length|0,shade:shades++,piece:null});
    for(const mesh of meshes) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.receiveShadow=true; mesh.frustumCulled=mesh.visible=false;
      mesh.name ||=kind;
      blank(mesh);
      root.add(mesh);
    }
    return pools[kind]={kind,meshes,slots,...KINDS[kind]};
  }
  const school=shoal(shared,KINDS.fish.pool[phone]);
  // Fish and planks are built around their middle and lie this much above the soil. All else stands on it.
  Object.assign(pool('fish',[school.mesh]),{centre:new T.Vector3(0,.107,0),level:0});
  const third=KINDS.plank.pool[phone]/3;
  Object.assign(pool('plank',[45,97,33].map(seed=>new T.InstancedMesh(strake(seed),worn,third))),{centre:new T.Vector3(0,.043,0),level:0});
  // The large ones are built when the first storm needs them, one at a time.
  function ready(kind) {
    if(pools[kind]) return pools[kind];
    const geometry=wreck(kind), made=pool(kind,[new T.InstancedMesh(geometry,worn,KINDS[kind].pool[phone])]);
    geometry.computeBoundingBox();
    const {min:a,max:b}=geometry.boundingBox;
    made.centre=new T.Vector3((a.x+b.x)/2,max(.2,(a.y+b.y)/2),(a.z+b.z)/2);
    if(made.room) { const soil=crater(shared,height); root.add(soil.mesh); for(const s of made.slots) s.soil=soil; }
    return made;
  }
  const under=contacts(Object.values(KINDS).reduce((n,k)=>n+k.pool[phone],0));
  root.add(under.mesh);
  blank(under.mesh);

  // Whatever the walker cannot see may be put away.
  function unseen({site:{x,z}},far) {
    const dx=x-player.x, dz=z-player.z, d=hypot(dx,dz);
    return d>far || d>3 && -(dx*sin(player.yaw)+dz*cos(player.yaw))/d<.42;
  }
  const wanted=site=>targets.some(t=>t.hp && t.meal===site);
  function slotFor(kind) {
    const {slots,room}=ready(kind);
    let best=null;
    for(const slot of slots) {
      const p=slot.piece;
      if(!p) return slot;
      if(p.t<6 || !unseen(p,room ? 90 : 44) || wanted(p.site)) continue;
      if(!best || p.t>best.piece.t) best=slot;
    }
    if(best) remove(best.piece);
    return best;
  }
  function remove(p) {
    const {slot,site,target,blocks}=p;
    slot.mesh.setMatrixAt(slot.index,never); slot.mesh.instanceMatrix.needsUpdate=true;
    under.dark.setX(slot.shade,0); under.dark.needsUpdate=true;
    if(slot.soil) slot.soil.mesh.visible=false;
    slot.piece=null;
    pieces.splice(pieces.indexOf(p),1);
    forget(carrion,site); forget(targets,target);
    for(const b of blocks) forget(obstacles,b);
    slot.mesh.visible=pools[p.kind].slots.some(s=>s.piece && s.mesh===slot.mesh);
  }
  function forget(list,entry) { const i=list.indexOf(entry); if(i>=0) list.splice(i,1); }

  function clear(x,z,room=.61) {
    return !caveShelter(x,z) && hypot(x-8.9,z+31.55)>4.4 && !ctx.ring?.covers(x,z,room) &&
      !pieces.some(p=>gap(p.site,x,z)<p.reach+room);
  }
  // Dry, reachable soil. Most of it where the walker looks and is going, the rest all around.
  // aim brings it down where the walker will be, a step ahead so that its shadow can be seen. A long piece is laid along the slope between its two ends.
  function touchdown(kind,{aim=false,from=2.7,to=26,ahead=false},eta,scale) {
    const spec=KINDS[kind], {room}=spec, going=aim ? eta*.9 : eta*.74;
    const cx=player.x+player.vx*going, cz=player.z+player.vz*going;
    // The mole and what it is after are left alone.
    const {item,mole}=ctx.race ?? {}, spared=[item,item?.site,mole].filter(Boolean), berth=.7+(room ?? spec.lies[0]*scale);
    for(let i=0;i<(room ? 34 : 20);i++) {
      const facing=ahead || aim || random()<.62, a=player.yaw+(facing ? random.range(-1,1)*(ahead ? .3+.016*i : .74) : random.range(.74,TAU-.74));
      const r=aim ? random.range(.2,.85+.12*i) : lerp(from,to,random()**1.18), x=cx-r*sin(a), z=cz-r*cos(a);
      if(terrain.pond(x,z)<1.12+(room ?? 0) || hypot(x+12,z+60)<4.4+(room ?? 0) || !clear(x,z,room ?? .4) ||
          room && terrain.pathDist(x,z)<1.35+room || targets.some(t=>t.hp && gap(t,x,z)<1.1+(room ?? 0)) ||
          carrion.some(c=>gap(c,x,z)<1.3+(room ?? 0)) || spared.some(s=>gap(s,x,z)<berth) || gap(constrain(x,z),x,z)>.035) continue;
      const normal=terrain.normal(x,z);
      if(normal.y<(room ? .84 : .87)) continue;
      const reach=(room ?? 0)*.85;
      if(room>1 && [0,1,2,3,4,5,6,7,8,9].some(k=>{ const r=k<6 ? reach : reach*.5, u=x+r*cos(k*PI/3+(k<6 ? 0 : .4)), v=z+r*sin(k*PI/3+(k<6 ? 0 : .4)); return gap(constrain(u,v),u,v)>.12; })) continue;
      if(room) {
        // Large things turn their broad side to the walker and follow the slope only halfway.
        const yaw=atan2(player.x-x,player.z-z)+random.range(-.6,.6), lean=kind==='dinghy' || kind==='bow' ? .85 : .25;
        const rotation=new T.Quaternion().setFromUnitVectors(up,at.copy(normal).lerp(up,1-lean).normalize()).multiply(turn.setFromAxisAngle(up,yaw));
        return {site:{x,y:height(x,z),z},rotation};
      }
      const long=spec.lies[0]*.87*scale, yaw=a+random.range(-.94,.94)+(kind==='fish' ? PI : 0), dx=long*cos(yaw), dz=-long*sin(yaw);
      if(gap(constrain(x+dx,z+dz),x+dx,z+dz)>.07 || gap(constrain(x-dx,z-dz),x-dx,z-dz)>.07) continue;
      const left=height(x-dx,z-dz), right=height(x+dx,z+dz), y=height(x,z), middle=(left+right)*.5;
      if(abs(y-middle)>.07 || abs(left-right)>.7*long) continue;
      if(spec.body) {
        // As wide as it is long, so the ground has to be even that way too.
        const wide=spec.lies[1]*scale, u=wide*sin(yaw), v=wide*cos(yaw);
        if(abs((height(x-u,z-v)+height(x+u,z+v))*.5-y)>.07) continue;
      }
      const rotation=new T.Quaternion().setFromUnitVectors(up,normal).multiply(turn.setFromAxisAngle(up,yaw));
      at.copy(east).applyQuaternion(rotation);
      rotation.multiply(turn.setFromAxisAngle(south,atan2(right-left,2*long)-asin(max(-1,min(1,at.y)))));
      return {site:{x,y:max(y,middle),z},rotation};
    }
    return null;
  }

  // Lets go of one piece that lands in eta seconds. above(x,z) is where it leaves the cloud. Returns null when
  // there is no room for it or nothing left to throw.
  function release(kind,above,{eta=3.6,contents,...how}={}) {
    const slot=slotFor(kind);
    if(!slot) return null;
    const spec=pools[kind], scale=random.range(...(spec.scale ?? [1,1])), place=touchdown(kind,how,eta,scale);
    if(!place) return null;
    const {site}=place, a=player.yaw+random.range(-.4,.4), out=how.aim ? 38 : 0;
    const p={kind,slot,scale,...place,from:above(site.x-out*sin(a),site.z-out*cos(a)),duration:eta,t:-eta,landed:false,aim:how.aim,hurled:how.aim,
      reach:(spec.room ?? spec.lies[0]*scale), axis:new T.Vector3(random()-.5,random()*.6-.3,random()-.5).normalize(), spin:random.sign()*(spec.spin ?? random.range(2.4,5.6)),
      swirl:spec.room ? .5 : random.range(.8,2.6), turn:random()*TAU, seed:random()*TAU, contents, heavy:!!spec.room, warned:false, blocks:[], eaten:0};
    slot.piece=p;
    slot.mesh.visible=true;
    mark(p);
    pieces.push(p);
    return p;
  }
  // The ground it is going to touch.
  function mark({kind,slot,site,rotation,scale}) {
    const {room,lies}=pools[kind];
    if(room) { slot.soil.lay(site,room*1.15+.35,random); return; }
    under.mesh.setMatrixAt(slot.shade,matrix.compose(at.copy(site),rotation,size.set(scale*lies[0]/.86,1,scale*lies[1]/.27)));
    under.mesh.instanceMatrix.needsUpdate=true;
  }
  // Some swerve in the last moments towards where the walker is heading by then.
  function swerve(p) {
    const {reach}=p, [across,down]=ahead(p,-p.t/p.duration);
    p.aim=false;
    p.reach=-9; // its own place is no hindrance
    const place=touchdown(p.kind,{aim:true},-p.t,p.scale);
    p.reach=reach;
    if(!place) return;
    const {site}=place;
    p.from.set(site.x+(p.at.x-site.x)/across,site.y+(p.at.y-site.y)/down,site.z+(p.at.z-site.z)/across);
    p.swirl=0;
    Object.assign(p,place);
    mark(p);
  }

  function shade(p,k) {
    if(p.slot.soil) p.slot.soil.shade(k*.62);
    else { under.dark.setX(p.slot.shade,k); under.dark.needsUpdate=true; }
  }
  function pose(p,dx=0,dy=0,dz=0) {
    const {slot,site,rotation,scale,kind}=p, {centre,level=1}=pools[kind];
    // Turn about its own middle, not about the soil beneath it.
    off.copy(centre).multiplyScalar(scale);
    at.copy(off).applyQuaternion(rotation).add(site);
    at.x+=dx; at.y+=dy; at.z+=dz;
    at.addScaledVector(off.applyQuaternion(tilt),-level);
    slot.mesh.setMatrixAt(slot.index,matrix.compose(at,tilt,size.setScalar(scale)));
    slot.mesh.instanceMatrix.needsUpdate=true;
    if(p.at && p.t<0) world?.contacts?.fall(p,p.at,site.x+dx,site.y+dy,site.z+dz,p.reach);
    p.at ??=new T.Vector3();
    p.at.set(site.x+dx,site.y+dy,site.z+dz);
  }

  // Wood that can be broken open. One cut is enough.
  function breakable(p) {
    const {kind,site,scale,slot}=p, {body,tall}=pools[kind];
    p.target={id:kind+'-'+ ++named,kind,prop:true,hp:1,maxHp:1,radius:.5*scale,bodyRadius:body*scale,engaged:false,state:'lies',x:site.x,y:site.y+.5*tall*scale,z:site.z,
      hit({dx=0,dz=0}) {
        if(!this.hp) return 'miss';
        this.hp=0; this.bodyRadius=0;
        const from={x:site.x,y:site.y+.1,z:site.z};
        say('smash',site);
        dust.chips(from,phone ? 12 : 22,{tone:kind==='chest' ? 3 : 0,size:.3*scale,up:.4,force:1.05,height,push:{x:dx*1.6,z:dz*1.6}});
        dust.puff(from,.55,4,.35,.7);
        slot.mesh.setMatrixAt(slot.index,never); slot.mesh.instanceMatrix.needsUpdate=true;
        shade(p,0);
        p.broken=0;
        // What a chest holds flies out towards whoever opened it.
        (p.contents ?? []).forEach((id,i,all)=>{
          const a=atan2(player.x-site.x,player.z-site.z)+(i-(all.length-1)/2)*.8, spot=constrain(site.x+1.05*sin(a),site.z+1.05*cos(a));
          ctx.drops?.drop(id,spot,{from:{x:site.x,y:site.y+.4,z:site.z},delay:.08+.11*i,toss:true});
        });
        return 'hit';
      }};
    targets.push(p.target);
  }

  function land(p) {
    const {kind,site,scale,heavy,from}=p, spec=pools[kind], away=gap(player,site.x,site.z), feet=player.y-1.62;
    const struck=away<spec.hit*max(1,scale*.9)+.3 && abs(feet-site.y)<2.3;
    p.landed=true;
    if(p.at) world?.contacts?.fall(p,p.at,site.x,site.y,site.z,p.reach);
    say(heavy ? 'heavy' : kind,site);
    if(kind==='bow' || kind==='mast') say('creak',site,1,.35);
    if(heavy) {
      const {room,force}=spec;
      p.slot.soil.raise(room,random);
      p.slot.mesh.castShadow=true;
      world?.rebakeShadows?.();
      world?.shock?.(site.x,site.z,force);
      dust.puff(site,1.1+room*.55,phone ? 7 : 12,1,1.15); dust.puff({...site,y:site.y+.4},1.5+room*.6,phone ? 3 : 6,.25,.7);
      dust.chips(site,phone ? 12 : 26,{tone:1,size:.2+.05*room,force:1.35+.2*room,height});
      if(kind!=='anchor') dust.chips(site,phone ? 5 : 12,{tone:kind==='dinghy' || kind==='bow' ? 2 : 0,size:.42,force:1.3,height});
      ctx.quake?.(min(1.25,force*1.1)*(1-smooth(6,46,away)));
      // It rests on the hill as it lies, so the parts keep their places when the walker goes round it.
      for(const [x,z,r] of spec.solid) {
        const q=at.set(x,0,z).applyQuaternion(p.rotation), b={x:site.x+q.x,z:site.z+q.z,bodyRadius:r};
        p.blocks.push(b); obstacles.push(b);
      }
      for(const t of targets) if(t.kind==='rat' && t.hp && gap(t,site.x,site.z)<spec.hit) t.hit({damage:t.hp,knockback:4,dx:(t.x-site.x)/2,dz:(t.z-site.z)/2,side:1,heavy:true});
    } else {
      dust.splash(site,kind==='fish' ? .8*scale : scale);
      dust.puff(site,(kind==='fish' ? .34 : .5)*scale,2,.25,.8);
      if(kind!=='fish') dust.chips(site,phone ? 2 : 4,{tone:kind==='plank' ? 2 : 1,size:.13,up:.1,force:.8,height});
      if(spec.body) { breakable(p); ctx.quake?.(.34*(1-smooth(2,9,away))); }
    }
    if(!struck) return;
    const n=gap(site,from.x,from.z) || 1, dx=(from.x-site.x)/n, dz=(from.z-site.z)/n, hit={source:'storm',kind,y:site.y+.5,damage:spec.blow,knockback:spec.push};
    if(heavy) { ctx.hurt?.({...hit,x:site.x,z:site.z}); return; }
    ctx.hurt?.({...hit,x:player.x+dx,z:player.z+dz});
    // It goes to pieces on whoever it hits, before their eyes.
    const face={x:player.x+.75*dx,y:player.y-.42,z:player.z+.75*dz};
    if(kind==='fish') { dust.splash(face,.6); return; }
    dust.chips(face,phone ? 8 : 15,{tone:kind==='plank' ? 2 : 0,size:.2,force:.75,up:.2,height,push:{x:-dx,z:-dz}});
    if(kind==='barrel' || kind==='crate') p.target.hit({dx:-dx*.6,dz:-dz*.6});
  }

  function move(p,dt) {
    const {kind,slot,site,rotation,duration,heavy,scale,seed}=p, before=p.t, t=p.t+=dt;
    if(p.broken!==undefined) { if((p.broken+=dt)>.4) remove(p); return; }
    if(t>=0 && !p.landed) land(p);
    if(t<0) {
      if(p.aim && t>-1.75 && p.at) swerve(p);
      const {site,rotation}=p, u=-t/duration, [across,down]=ahead(p,u), a=p.turn+5*(1-u), r=p.swirl*across*(1-across)*4;
      tilt.copy(rotation).multiply(turn.setFromAxisAngle(p.axis,t*p.spin));
      pose(p,(p.from.x-site.x)*across+r*cos(a),(p.from.y-site.y)*down,(p.from.z-site.z)*across+r*sin(a));
      shade(p,smooth(-1.5,-.05,t)*.85);
      if(!p.warned && t>(heavy ? -1.35 : p.hurled ? -1.15 : -.62)) {
        p.warned=true;
        if(heavy) say('drop',site); else if(p.hurled || clock-whistled>.3) { say('whistle',site,p.hurled ? 1.8 : 1); whistled=clock; }
      }
      if(kind==='fish') swim(p,clock*24+seed,1);
      return;
    }
    if(before<.75 && !heavy) {
      const bounce=abs(sin(12*t))*(kind==='fish' ? .082 : kind==='plank' ? .15 : .12)*(1-smooth(.02,.62,t));
      tilt.copy(rotation).multiply(turn.setFromAxisAngle(p.axis,bounce*2.4));
      pose(p,0,bounce);
      shade(p,1-bounce*2.4);
    } else if(before<.2 && heavy) {
      // It drives in a hand deeper, shudders and stands.
      const k=1-smooth(0,.2,t);
      tilt.copy(rotation).multiply(turn.setFromAxisAngle(p.axis,.05*k*sin(t*70)));
      pose(p,0,.28*k);
      if(t>=.2) { tilt.copy(rotation); pose(p); world?.rebakeShadows?.(); }
    }
    if(kind==='fish') lie(p,t,dt);
  }
  let whistled=-9;
  function swim({slot},phase,strength,eaten=0) { school.life.setXYZ(slot.index,phase,strength,eaten); school.life.needsUpdate=true; }
  // A fish beats its tail a few more times. Then it is anybody's meal, and whoever feeds leaves only the bones.
  function lie(p,t,dt) {
    const {site,scale,rotation,seed}=p;
    if(t<3.2) {
      const fit=smooth(.4,.6,t)*max(0,sin(t*4.3+seed))**2*(1-smooth(2.1,3.1,t));
      if(t>.75) { tilt.copy(rotation).multiply(turn.setFromAxisAngle(east,.5*fit*sin(t*21))); pose(p,0,.11*fit*abs(sin(t*10.5))); }
      swim(p,t*23+seed,fit*1.1);
      return;
    }
    if(!p.food) {
      p.food=true;
      Object.assign(site,{fallen:true,left:1});
      tilt.copy(rotation); pose(p); swim(p,0,0);
      carrion.push(site);
    }
    const eaten=1-site.left;
    if(eaten===p.eaten) return;
    p.eaten=eaten;
    tilt.copy(rotation);
    // Pulled about a little at every mouthful, and flatter the less there is of it.
    const tug=site.left>0 ? .012*sin(clock*31) : 0;
    pose(p,tug,-.085*scale*smooth(.1,.95,eaten),tug*.6);
    swim(p,0,0,eaten);
    shade(p,1-.7*eaten);
    if(site.left<=0) forget(carrion,site);
  }

  function update(dt,dark) {
    clock+=dt;
    dust.update(clock,dark);
    for(let i=pieces.length-1;i>=0;i--) move(pieces[i],dt);
    // Bones and leftovers are gone the next time nobody looks.
    for(let i=pieces.length-1;i>=0;i--) { const p=pieces[i]; if(p.t>(p.kind==='fish' ? p.eaten>=1 ? 55 : 170 : 420) && unseen(p,p.heavy ? 110 : 52) && !wanted(p.site)) { remove(p); break; } }
    for(const {kind,meshes,slots,room} of Object.values(pools)) if(room && slots[0].piece) meshes[0].visible=gap(player,slots[0].piece.site.x,slots[0].piece.site.z)<150;
  }
  function reset(seed) {
    while(pieces.length) remove(pieces[0]);
    dust.clear();
    random=Rand(seed);
    clock=0; whistled=-9;
  }
  function dispose() { dust.clear(); }
  return {
    release,update,reset,clear,ready,dust,dispose,
    // Somewhere to land for something that needs no more than a foot of soil.
    spot:({eta=3,...how})=>touchdown('fish',how,eta,.5)?.site,
    // Where the next ones come down, for whatever can still lean out of the way.
    forecast:dt=>pieces.filter(p=>p.t<dt && p.t>-2).sort((a,b)=>b.t-a.t).slice(0,8)
      .map(p=>({x:p.site.x,z:p.site.z,eta:max(0,-p.t),radius:p.heavy ? pools[p.kind].room : pools[p.kind].hit*p.scale,force:p.heavy ? 1.8 : 1})),
    state:()=>pieces.filter(p=>p.broken===undefined).map(p=>({kind:p.kind,landed:p.landed,eta:-p.t,position:p.at?.toArray(),site:p.site,heavy:p.heavy,
      left:p.food ? p.site.left : undefined,feeding:!!p.food && targets.some(t=>t.hp && t.meal===p.site && t.state==='feed')}))
  };
}
