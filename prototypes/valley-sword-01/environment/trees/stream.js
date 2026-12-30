import * as THREE from 'three';
import { BROAD,FIR,createCards,grade } from '../valley/cards.js';
import { index } from '../valley/forest.js';
import { GIRTH } from '../valley/timber.js';
import { createBoulders } from '../valley/boulders.js';
import { seasonAt } from '../valley/habitat.js';
import { plantView } from '../vegetation.js';
import { conifers,species,variety } from './species.js';
import { loadTree,releaseTree } from './assets.js';
import { shoots,timber } from './light.js';
import { treeOutline } from './sight.js';
import { trial } from '../../performance-trials.js';
import { terrainScreen } from '../valley/occlusion.js';

const {cos,sin,hypot,abs,max,min}=Math;
const cap=200;

function batch(group,geometry,material,name,order,shadow=false) {
  const b=new THREE.InstancedMesh(geometry,material,cap);
  b.name=name;
  b.castShadow=shadow;
  b.receiveShadow=!shadow;
  b.renderOrder=order;
  b.frustumCulled=b.matrixAutoUpdate=b.visible=false;
  b.count=0;
  b.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(b);
  return b;
}

function upload(attribute,n) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0,n*attribute.itemSize);
  attribute.needsUpdate=true;
}

function place(mesh,entries) {
  const n=mesh.count=min(cap,entries.length);
  mesh.visible=n>0;
  if(!n)return;
  for(let i=0;i<n;i++)mesh.setMatrixAt(i,entries[i].matrix);
  upload(mesh.instanceMatrix,n);
}

function detail(group,id,file,shared,reach,fullWorld) {
  const {wood,leaves}=file;
  const foot=new THREE.InstancedBufferAttribute(new Float32Array(3*cap),3);
  wood.geometry.setAttribute('aFoot',foot);
  const bole=batch(group,wood.geometry,timber(wood,shared,reach),id+'-bark',-2);
  const crown=leaves && batch(group,leaves.geometry,shoots(leaves,shared,reach),id+'-leaves',-1);
  if(crown)crown.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(3*cap),3);
  const draw=crown?[bole,crown]:[bole];
  const shade=draw.map(b=>batch(group,b.geometry,b.material,id+'-shadow',0,true));
  if(crown)shade[1].instanceColor=crown.instanceColor;
  const stems=[], sprays=[];
  const trunkIn=fullWorld && treeOutline(bole.geometry,false);
  const crownIn=fullWorld && crown && treeOutline(crown.geometry,true);
  return {
    wood,
    draw(entries,planes) {
      entries.sort((a,b)=>a.d-b.d);
      stems.length=sprays.length=0;
      for(let j=0;j<min(entries.length,cap);j++){
        const p=entries[j];
        if(!planes || trunkIn(p,planes,p.pad)){
          foot.setXYZ(stems.length,p.dx,p.dz,p.snow);
          stems.push(p);
        }
        if(crown && (!planes || crownIn(p,planes,p.pad))){
          crown.instanceColor.setXYZ(sprays.length,p.snow,p.autumn,p.tone);
          sprays.push(p);
        }
      }
      place(bole,stems);
      if(bole.visible)upload(foot,bole.count);
      if(crown){
        place(crown,sprays);
        if(crown.visible)upload(crown.instanceColor,crown.count);
      }
    },
    stage(entries){ for(const b of shade)place(b,entries); },
    strike(){ for(const b of shade)b.visible=false; },
    dispose(){
      for(const b of [...draw,...shade]){ b.removeFromParent(); b.dispose(); }
      crown?.material.dispose();
      releaseTree(file);
    }
  };
}

// A pair of crossing views agrees with each tree's own yaw. Reuse the
// portrait alpha channel in the shadow pass beyond the detailed shadows.
function shadow(group,plates,k) {
  const {half,low,high}=plates.frames[k], n=plates.frames.length;
  const g=new THREE.BufferGeometry(), p=[], uv=[], indices=[];
  for(const row of [0,2]){
    const b=p.length/3;
    for(const v of [0,1])for(const u of [0,1]){
      const x=(u*2-1)*half;
      p.push(row?0:x,v?high:low,row?-x:0);
      uv.push((k+.003+.994*u)/n,(row+.003+.994*v)/4);
    }
    indices.push(b,b+1,b+3,b,b+3,b+2);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  const m=new THREE.MeshBasicMaterial({map:plates.colour,side:THREE.DoubleSide,alphaTest:.42,colorWrite:false,depthWrite:false});
  return batch(group,g,m,'tree-shadow',0,true);
}

// The terrain survey remains the sole authority for solids, undergrowth,
// wildlife and rock shelves. The render list has its own species column.
export function* plant({parent,plan,art,land,shared,seasons,Q,seed,mats,tiles,clearings=[]}) {
  const screen=Q.fullWorld && tiles && trial(12) ? terrainScreen() : null;
  const step=.45, turn=.025, {trees,slopes,rocks}=plan, group=new THREE.Group(), view=plantView(step,turn);
  const frustum=new THREE.Frustum(), vp=new THREE.Matrix4();
  let tight=false;
  group.name='treegen-woods';
  const near=index(trees);
  const boulders=createBoulders({rocks,land,Q,seed,rock:mats.rock,seasons,parent,near:index(rocks)});
  const high=Q.name==='high', phone=Q.name==='phone', reach=Q.extraHigh?64:high?48:phone?21:36;
  const kinds=[...species,'elder'].map(id=>{
    const broad=!conifers.has(id);
    // The willow carries individual hanging leaves into the middle distance.
    // Slender birches, seen through the outer crowns, yield much sooner.
    const range=high?1:phone?(id==='willow'?1:.86):
      id==='willow'?.86:id==='birch'?.7:.8;
    return {broad,traits:broad?BROAD:FIR,range};
  });
  const loaded=new Float32Array(kinds.length), {plates}=art;
  const cards=yield* createCards({parent:group,kinds,Q,shared,seasons,painted:true,plates,loaded,show:[reach*.56,reach*.84]});
  const height=(source,i)=>source.own?.get(i)?.tall ?? source.tall?.[i] ?? source.s[i]*(.81+.38*source.h[i]);
  const size=(source,i)=>[source.s[i],height(source,i)];
  const rows=[], moving=[], circle=new THREE.Matrix4(), over=new THREE.Matrix4(), way=new THREE.Vector3();
  function add(source,mode,portraitOnly=false) {
    const host=new THREE.Group(), form=source.form ?? source.kind.map((_,i)=>source.own?.get(i)?.form ?? variety(source,i,land));
    cards.group.add(host);
    cards.sow({...source,kind:form},k=>k,size,mode==='stand'?[150,186]:null,host);
    const lookup=!portraitOnly && index(source), cache=[];
    function at(i) {
      if(cache[i])return cache[i];
      const x=source.x[i],y=source.y[i],z=source.z[i],s=source.s[i],k=form[i],t=height(source,i);
      const c=cos(source.a[i])*s, a=sin(source.a[i])*s, tilt=source.tilt?.[i] ?? 0;
      circle.set(c,source.leanX[i]*t,a,x,0,t,0,y,-a,source.leanZ[i]*t,c,z,0,0,0,1);
      // On ground that turns over a tree grows away from it (see breaker/grove.js).
      if(tilt)circle.setPosition(0,0,0).premultiply(over.makeRotationAxis(way.set(source.axis[0],0,source.axis[1]),tilt)).setPosition(x,y,z);
      const [snow,autumn]=seasonAt(seasons,x,z,[]);
      const {half,high:top}=plates.frames[k], centre=top*t*.5;
      const spread=half*s+.55+centre*2*hypot(source.leanX[i],source.leanZ[i]);
      const {elements:e}=circle, up=tilt?centre/t:0;
      return cache[i]={x,y,z,k,s,centre,spread,radius:hypot(spread,centre+.6),
        mx:x+e[4]*up,my:y+(tilt?e[5]*up:centre),mz:z+e[6]*up,...(tilt && {dx:0,dz:0,turned:true}),
        matrix:circle.clone(),tone:source.h[i],snow:snow*(kinds[k].broad?.85:1),
        autumn:(source.autumn?.[i] ?? autumn)*(kinds[k].broad?1:.19)};
    }
    rows.push({host,mode,lookup,at});
    if(source.root) moving.push(()=>{
      let moved=false;
      for(let i=0;i<source.y.length;i++){
        const y=source.root(i);
        if(source.y[i]===y)continue;
        source.y[i]=y;
        const p=cache[i];
        if(p){
          p.my=y+p.centre;
          p.matrix.elements[13]=p.y=y;
          p.dx=undefined; // resample the slope beneath the root flare
        }
        moved=true;
      }
      return moved;
    });
  }
  add(trees,'valley');yield;
  if(slopes){ add(slopes,'valley',true); yield; }
  if(land.breaker?.trees){ add(land.breaker.trees,'valley'); yield; }
  for(const site of clearings)if(site.plantTrees)add(site.plantTrees(land,seed),'valley');
  for(const [mode,source] of Object.entries(art.rows))add(source,mode,mode==='stand');
  const slots=species.map((id,k)=>({id,k,proxy:shadow(group,plates,k),visible:[],cast:[],flat:[],d:Infinity}));
  const query=(x,z,r,visit)=>{
    for(const row of rows)if(row.host.visible && row.lookup)row.lookup(x,z,r,i=>visit(row.at(i)));
  };
  const maxResident=Q.extraHigh?species.length:high?9:phone?4:7, ahead=Q.extraHigh?16:high?12:7;
  let changed=true, disposed=false, lx=0,lz=0, wasRevealed, pending=0, sway=0, wasMoving=false;
  function show(x,z,revealed) {
    const distance=hypot(x,z+30);
    for(const {mode,host} of rows)host.visible=mode==='valley'?revealed:
      mode==='stand'?distance>149:mode==='upper'? !revealed:mode==='lower'?revealed:true;
  }
  function queue(x,z,first=false,gate) {
    for(const s of slots)s.d=Infinity;
    query(x,z,reach*1.2+ahead+4,({x:tx,z:tz,k,s})=>{
      const d=hypot(x-tx,z-tz)-reach*kinds[k].range*grade(s);
      slots[k].d=min(slots[k].d,d);
    });
    // One resident set serves both eyes. Keep the two trunks of a gate on either side of the crossing.
    if(gate) {
      query(gate.x,gate.z,reach,({x:tx,z:tz,k,s})=>{
        const d=hypot(gate.x-tx,gate.z-tz)-reach*kinds[k].range*grade(s);
        slots[k].d=min(slots[k].d,d+5);
      });
      slots[gate.form].d=slots[gate.sourceForm].d=-100;
    }
    // Keep an extra four metres on the way out. Otherwise repeated short
    // steps along a boundary continually discard and re-decode the same GLB.
    const priority=s=>s.d-(s.model || s.loading?4:0);
    const wanted=slots.filter(s=>priority(s)<ahead).sort((a,b)=>priority(a)-priority(b)).slice(0,maxResident+(gate ? 2 : 0));
    for(const slot of slots)slot.wanted=wanted.includes(slot);
    for(const slot of slots)if(slot.model && !wanted.includes(slot)){
      slot.model.dispose();slot.model=null;loaded[slot.k]=0;
    }
    const jobs=[];
    for(const slot of wanted) {
      if(slot.model || slot.loading || slot.retry>performance.now())continue;
      if(first ? slot.d>0 : pending>=2)break;
      slot.loading=true;pending++;
      const job=loadTree(slot.id).then(async file=>{
        if(disposed || !slot.wanted){ releaseTree(file);return; }
        const model=detail(group,slot.id,file,shared,reach*kinds[slot.k].range,Q.fullWorld);
        if(!first)await send(file);
        if(disposed || !slot.wanted){ model.dispose();return; }
        slot.model=model;
        loaded[slot.k]=1;
      }).catch(error=>{
        slot.retry=performance.now()+15000;
        console.warn('Using the '+slot.id+' portraits until its mesh is available.',error);
      }).finally(()=>{ slot.loading=false;pending--;changed=true; });
      jobs.push(job);
    }
    if(first)return Promise.all(jobs);
  }
  // Its pictures go to the graphics card one frame at a time, before the first tree of its kind is seen up close.
  // The materials have had their say about them by then.
  async function send(file) {
    for(const {material} of [file.wood,file.leaves].filter(Boolean))for(const t of [material.map,material.normalMap]){
      if(!t || !art.send || disposed)continue;
      art.send(t);
      await new Promise(requestAnimationFrame);
    }
  }
  function gather(x,z,eye) {
    for(const s of slots)s.visible.length=0;
    query(x,z,reach*1.2+step,p=>{
      const slot=slots[p.k];
      if(!slot.model)return;
      p.d=(p.x-x)**2+(p.z-z)**2;
      if(p.d>(grade(p.s)*reach*kinds[p.k].range+step)**2 || !view.includes(p.mx,p.my,p.mz,(p.turned?p.radius:p.spread)+sway,p.centre+.7))return;
      // Pad for the same translation and turn that plantView permits between submissions.
      if(tight)p.pad=step+turn*(Math.sqrt(p.d+(p.y-eye.y)**2)+2*p.radius+3);
      if(p.dx===undefined){
        const d=p.s*1.12, dx=land.height(p.x+d,p.z)-land.height(p.x-d,p.z);
        const dz=land.height(p.x,p.z+d)-land.height(p.x,p.z-d), div=max(d*2,hypot(dx,dz));
        p.dx=dx/div;p.dz=dz/div;
      }
      slot.visible.push(p);
    });
    for(const slot of slots)slot.model?.draw(slot.visible,tight && frustum.planes);
    if(parent.visible)boulders.gather(x,z,view);
  }
  function stage({axes:[U,V],at,half}) {
    const inside=(x,y,z,r)=>abs(x*U.x+y*U.y+z*U.z-at[0])<half[0]+r && abs(x*V.x+y*V.y+z*V.z-at[1])<half[1]+r;
    if(parent.visible)boulders.stage(lx,lz,inside);
    for(const slot of slots)slot.cast.length=slot.flat.length=0;
    query(lx,lz,104,p=>{
      if(!inside(p.mx,p.my,p.mz,p.radius))return;
      const slot=slots[p.k];
      if(slot.model && (p.x-lx)**2+(p.z-lz)**2<(reach*.5*kinds[p.k].range*grade(p.s))**2)slot.cast.push(p);
      else slot.flat.push(p);
    });
    for(const slot of slots){
      slot.model?.stage(slot.cast);
      place(slot.proxy,slot.flat);
    }
  }

  return {
    group,stage,
    wood:k=>slots[k].model?.wood,
    async prepare({x,z}) {
      show(x,z,z<7);
      await queue(x,z,true);
    },
    eachTrunk(x,z,r,visit) {
      near(x,z,r,i=>visit(trees.x[i],trees.z[i],GIRTH[trees.kind[i]]*trees.s[i],trees.kind[i]));
    },
    strike(){
      for(const slot of slots){ slot.model?.strike();slot.proxy.visible=false; }
      boulders.strike();
    },
    update(x,z,camera,gate,through=false){
      // One last update returns the distant stand to the resting survey.
      let lifted=false;
      if(land.moving || wasMoving)for(const follow of moving) lifted=follow() || lifted;
      wasMoving=!!land.moving;
      // The first pass has no camera. Select all four distance and season
      // shaders before compile() so crossing the grove lip just reveals them.
      const trim=!!(Q.fullWorld && camera && !shared.uGale.value.z && !shared.uShock.value.w && !shared.uDodgeN.value);
      if(trim!==tight){ tight=trim; changed=true; }
      if(tight)frustum.setFromProjectionMatrix(vp.multiplyMatrices(
        (through && camera.userData.treeWindow) || camera.projectionMatrix,camera.matrixWorldInverse));
      // Start on the steep Rimefold trail. On the open flats the extra
      // terrain tests rarely reject a single stand.
      const testGround=screen && tight && !through && !gate && !lifted && parent.visible && camera.near<.1 &&
        abs(x-432)<40 && abs(z+1040)<40;
      const hidden=screen?.prepare(testGround ? tiles.beneath(camera.position) : null,camera?.position);
      cards.update(x,z,lifted,tight && frustum,through,hidden);
      if(!camera)return;
      show(x,z,parent.visible);
      // In a storm a crown can lean into the picture from just outside it.
      const lean=shared.uGale?.value.z>.05?1.5:0;
      if(lean!==sway){ sway=lean;changed=true; }
      if(!view.update(camera.position,camera,changed || wasRevealed!==parent.visible || (tight && lifted))){
        if(lifted)gather(x,z,camera.position);
        return;
      }
      changed=false;wasRevealed=parent.visible;lx=x;lz=z;
      if(!through)queue(x,z,false,gate);
      gather(x,z,camera.position);
    },
    standIn(){},day(){},
    counts:{trees:trees.x.length,young:trees.x.length-trees.young,slopes:slopes?.x.length??0,rocks:rocks.x.length},
    report:()=>({models:slots.filter(s=>s.model).map(s=>s.id),visible:slots.map(s=>s.visible.length),pending,
      ...(screen && {occlusion:{...screen.stats}})}),
    dispose(){
      disposed=true;
      for(const {model,proxy} of slots){
        model?.dispose();proxy.material.dispose();proxy.geometry.dispose();
      }
      cards.dispose();boulders.dispose();art.dispose();
    }
  };
}
