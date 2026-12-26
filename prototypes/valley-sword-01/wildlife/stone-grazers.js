import { Group, MathUtils, Matrix3, Matrix4, Mesh, Raycaster, Vector3 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Noise } from '../../valley-01/util.js';
import { makeHabitats } from '../../living-grove-01/wildlife/habitats.js';
import { inGrove, release } from '../../living-grove-01/wildlife/index.js';
import { createMotion as graze } from '../../living-grove-01/motion-snail/index.js';
import amber from '../../reef-snail-01/model/reef-snail.glb?url';
import { SIGHT, dissolve } from './sight.js';
import { farther } from '../../../game/wildlife/distant.js';
import { arrive } from '../../../game/wildlife/arrive.js';
import turquoise from '../../reef-snail-01/model/reef-snail-turquoise.glb?url';

const up=new Vector3(0,1,0);
const shells=['amber','turquoise'];

// Keep the algae and the two grazing fronts level. The old flat rim made
// the same plinth at every stream. Wear down its shoulders and the loose
// stones together, leaving a different split lip at each crossing.
function ledgeShape(pad) {
  const surfaces=pad.children.map(mesh=>{
    const cap=mesh.name==='snails ground';
    if(!cap) {
      const old=mesh.geometry;
      mesh.geometry=toCreasedNormals(old,1.48);
      if(mesh.geometry!==old) old.dispose();
    }
    const {geometry}=mesh;
    const position=geometry.attributes.position;
    return {geometry,position,cap,source:position.array.slice()};
  });
  return seed=>{
    const {n2}=Noise(seed);
    for(const {geometry,position,cap,source} of surfaces) {
      for(let i=0;i<position.count;i++) {
        const x=source[i*3],y=source[i*3+1],z=source[i*3+2];
        const rim=MathUtils.smoothstep(Math.hypot(x/1.13,z/.77),.6,1.19);
        const seam=n2(x*4.6-.7*y,z*5.1+1.6*y);
        const slope=n2(x*1.72,z*2.15);
        const wear=rim*(.25+.21*slope+.13*seam);
        const loose=cap ? 0 : MathUtils.smoothstep(-y,.1,.79);
        const width=1+rim*(.061+.11*slope+.067*seam)-.11*loose;
        position.setXYZ(i,x*width+.074*y,y-wear-.18*loose,z*width);
      }
      position.needsUpdate=true;
      if(cap) geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    }
  };
}

// Sample the actual stone once per sculpt. A grazing pair rests on opposite
// shoulders. A solitary snail feeds closer to the crest.
function seats({geometry,material}) {
  const mesh=new Mesh(geometry,material);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  return [.097,-.35,.35].map(x=>{
    ray.ray.origin.set(x,2,.071);
    return ray.intersectObject(mesh,false)[0];
  });
}

// Keep the algae ledges by the streams. The same two shell types also turn
// up on the game's own boulders, including the ones visible at the start.
export function stoneGrazers(ctx,load) {
  const {scene,quality,terrain,player}=ctx;
  const root=new Group(), piles=[], surfaces=new Map();
  scene.add(root);
  scene.traverse(m=>{
    if(!m.isInstancedMesh || !['stone','valley-stones','basalt-columns'].includes(m.name)) return;
    if(!surfaces.has(m.geometry)) surfaces.set(m.geometry,seats(m));
    piles.push(m);
  });
  const matrix=new Matrix4(), normal=new Matrix3();
  const cap=quality==='phone'?2:3, far=quality==='phone'?12:32, {small}=SIGHT[quality] ?? SIGHT.low;
  const pool=[[],[]];
  let models,out=false,disposed=false,ox=Infinity,oz=Infinity,revision=-1;
  const ready=Promise.all([amber,turquoise].map(load)).then(async data=>{
    if(disposed) { for(const m of data) release(m.scene); return; }
    models=data;
    // One of each kind waits unseen until it can be drawn without a pause.
    for(const [t,list] of pool.entries()) { list.push(mount(t,root)); list[0].shell.visible=false; }
    await arrive(root,ctx);
    out=true;
  }).catch(error=>ctx.fail(error,'reef snails'));

  function mount(type,parent) {
    const source=models[type], body=source.scene.clone(), shell=new Group();
    const coverage={value:1},details=[];
    body.traverse(m=>{
      if(!m.isMesh) return;
      // The motion adds a tuck morph to the mantle and eyestalks.
      if(m.morphTargetInfluences) m.geometry=m.geometry.clone();
      m.material=m.material.clone();
      m.receiveShadow=true;
      inGrove(m.material,ctx.shared,coverage);
      if(m.material.name==='Tide-worn scales') details.push(m.material);
    });
    const anim=graze({gltf:{...source,scene:body},variant:shells[type]});
    parent.add(shell); shell.add(body);
    let plain;
    return {shell,state:anim.state,update(dt,d,limit){
      coverage.value=1-MathUtils.smoothstep(d,limit*.78,limit);
      // Its size is only known once it sits on its stone.
      (plain ??= farther(shell,small)).at(d);
      for(const mat of details) mat.visible=d<9;
      anim.update(dt,d);
    },dispose(){ plain?.dispose(); }};
  }

  async function ledge(sight=24) {
    await ready;
    const base=new Group(), obstacle={bodyRadius:1.26};
    const bed=makeHabitats({...ctx,scene:base,habitats:{snails:{x:0,y:0,z:0}},
      noise:Noise(17653),residentPads:['snails']});
    const pad=bed.pads.snails, coverage={value:1}, coats=new Set();
    pad.traverse(o=>{ if(o.isMesh) coats.add(o.material); });
    for(const coat of coats) dissolve(coat,coverage);
    const shape=ledgeShape(pad);
    const pair=models?[mount(0,pad),mount(1,pad)]:[];
    for(const [i,{shell}] of pair.entries()) {
      shell.position.set(i?.54:-.51,0,i?-.079:.14);
      shell.rotation.y=i?-1.08:-1.27;
      shell.scale.setScalar(i?3.28:3.38);
    }
    return {
      root:base, obstacle,
      place({x,y,z,seed}) {
        shape(seed);
        base.position.set(x,y-.04,z);
        base.quaternion.setFromUnitVectors(up,terrain.normal(x,z));
        pad.rotation.y=seed%6.28;
        Object.assign(obstacle,{x,z});
      },
      update(dt,d) {
        pad.visible=d<sight;
        coverage.value=1-MathUtils.smoothstep(d,sight*.78,sight);
        if(pad.visible) for(const snail of pair) snail.update(dt,d,sight);
      },
      state:()=>({visible:pad.visible,motion:pair.map(s=>s.state())}),
      dispose(){ for(const snail of pair) snail.dispose(); bed.dispose(); release(base); }
    };
  }

  function gather() {
    ox=player.x; oz=player.z;
    const candidates=[];
    for(const m of piles) {
      if(!m.visible || m.name==='basalt-columns' && Math.abs(oz+1112)>60) continue;
      const data=m.instanceMatrix.array, places=surfaces.get(m.geometry);
      for(let i=0;i<m.count;i++) {
        const k=i*16,x=data[k+12],z=data[k+14],d=Math.hypot(x-ox,z-oz);
        if(d>far+2) continue;
        const radius=Math.hypot(data[k],data[k+1],data[k+2]);
        if(radius<.34 || data[k+5]>2.5) continue;
        const seed=Math.sin(Math.round(x*100)*.1298+Math.round(z*100)*.7823)*43758;
        const roll=seed-Math.floor(seed), column=m.name==='basalt-columns';
        if(roll>(column?.11:terrain.pathDist(x,z)<9?.63:.38)) continue;
        m.getMatrixAt(i,matrix);
        normal.getNormalMatrix(matrix);
        const pair=!column && radius>1.04 && roll<.29;
        for(const index of pair?[1,2]:[0]) {
          const seat=places[index];
          if(!seat) continue;
          const p=seat.point.clone().applyMatrix4(matrix);
          const n=seat.normal.clone().applyNormalMatrix(normal);
          if(n.y<.72 || p.y<terrain.height(p.x,p.z)+.12) continue;
          const type=(Math.floor(roll*27)+index)%2;
          const scale=Math.min(3.55+roll, radius*5.9);
          p.addScaledVector(n,-.008*scale);
          candidates.push({p,n,d,type,scale,yaw:seed+index*2,rock:m.name});
        }
      }
    }
    const used=[0,0];
    for(const list of pool) for(const s of list) s.seat=null;
    for(const c of candidates.sort((a,b)=>a.d-b.d)) {
      const t=c.type;
      if(used[t]>=cap) continue;
      const s=pool[t][used[t]++]??=mount(t,root);
      s.seat=c;
      s.shell.position.copy(c.p);
      s.shell.quaternion.setFromUnitVectors(up,c.n);
      s.shell.rotateY(c.yaw);
      s.shell.scale.setScalar(c.scale);
    }
  }

  return {
    ledge,
    update(dt) {
      if(!out) return;
      // Streamed stone matrices change after the world follows the camera.
      const current=piles.reduce((v,m)=>v+m.instanceMatrix.version,0);
      if(current!==revision || (player.x-ox)**2+(player.z-oz)**2>.64) {
        gather();
        revision=current;
      }
      for(const list of pool) for(const s of list) {
        const p=s.shell.position, d=Math.hypot(player.x-p.x,player.z-p.z);
        s.shell.visible=!!s.seat && d<far;
        if(s.shell.visible) s.update(dt,d,far);
      }
    },
    state:()=>pool.flatMap(list=>list.filter(s=>s.shell.visible).map(({seat,state})=>({
      ...seat.p,rock:seat.rock,variant:shells[seat.type],motion:state()
    }))),
    dispose(){ disposed=true; for(const list of pool) for(const s of list) s.dispose(); release(root); }
  };
}
