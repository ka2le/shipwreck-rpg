import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, smooth } from '../valley-01/util.js';
import { leafBlade } from '../valley-01/foliage.js';
import { track, sizeAt } from './scale.js';
import { V } from './craft.js';

const {sin,cos,hypot,abs} = Math;

// Every blade curls and turns along the midrib. Leave room in the UVs for
// the fine pale fibres that only become visible when the camera drops.
function tuft(seed,rows,count) {
  const g=new Geo({aFx:4,aCol:3}), r=Rand(seed);
  for(let k=0;k<count;k++) {
    const yaw=k*2.4+r()*.4, base=g.count, h=r.range(.21,.56),w=r.range(.007,.018);
    const lean=r.range(.12,.79), curl=r.range(.08,.31),turn=r.range(-1.6,1.6);
    const tone=r.pick([[.128,.311,.048],[.19,.4,.053],[.068,.238,.048],[.34,.423,.064]]);
    for(let j=0;j<=rows;j++) {
      const t=j/rows,b=yaw+t*turn,out=.019+h*lean*(t*t+.14*t);
      const width=w*(.62+.42*sin(t*3.1))*(1-t**4);
      const c=cos(b),s=sin(b);
      for(const i of [-1,0,1]) {
        const fold=i===0?width*.32:0;
        const x=cos(yaw)*out-s*width*i+c*fold;
        const z=sin(yaw)*out+c*width*i+s*fold;
        const y=h*(t-curl*t**4);
        const n=new V(-c-i*s*.43,.24+lean*t*2,-s+i*c*.43).normalize();
        const light=(.24+.93*t)*(i===0?1.05:i<0?.85:.78);
        g.v(x,y,z,n.x,n.y,n.z,i,t,[t*.46,k/count,.49+.51*t,0],tone.map(v=>v*light));
      }
      if(!j) continue;
      for(let col=0;col<2;col++) {
        const n=base+(j-1)*3+col;
        g.tri(n,n+1,n+3);g.tri(n+1,n+4,n+3);
      }
    }
  }
  return g.build();
}

function bendGrass(mat) {
  const patch=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>'root-grass';
  mat.onBeforeCompile=(shader,renderer)=>{
    patch(shader,renderer);
    shader.vertexShader=shader.vertexShader
      .replace('varying vec3 vWP;', 'varying vec2 vBlade; varying vec3 vWP;')
      .replace('vWP = gw.xyz;',`
        vBlade=uv;
        vec2 away=gw.xz-cameraPosition.xz;
        float width=clamp(cameraPosition.y*.31,.095,.35);
        float bend=(1.-smoothstep(.0,width*1.6,length(away))) * smoothstep(.0,.08,gw.y-org.y);
        vec2 side=normalize(org.xz-cameraPosition.xz+vec2(.0001));
        gw.xz+=side*bend*width*1.32;
        gw.y-=bend*(gw.y-org.y)*.43;
        vWP=gw.xyz;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('varying vec3 vWP;', 'varying vec2 vBlade; varying vec3 vWP;')
      .replace('diffuseColor.rgb = vCol;',`
        float u=abs(vBlade.x), vig=smoothstep(.86,.99,u);
        float rib=1.-smoothstep(.0,.07,u);
        vec3 streaks=texture2D(uNoise,vBlade*vec2(.82,.31)).rgb;
        float grain=mix(.47,1.41,streaks.r)+.1*streaks.g;
        float vein=(.086*sin(u*66.+streaks.g)*sin(u*109.)+rib*.63+vig*.58);
        diffuseColor.rgb=vCol*mix(1.,grain+vein,1.-smoothstep(.4,1.94,length(vViewPosition)));
      `);
  };
}

function rosette(r) {
  const g=new Geo({aFx:4});
  for(let i=0;i<7;i++) {
    const yaw=i*2.4;
    const d=new V(cos(yaw),r.range(.32,1.53),sin(yaw));
    const w=r.range(.084,.19);
    leafBlade(g,r.pick(['leaf0','leaf2','leaf1']),new V(),d,w,w*r.range(.4,.6),3,
      {droop:.25,roll:r.range(-.36,.36),fold:.12,wave:.065},t=>[[.14*t,i/7,.53+t*.46,0]]);
  }
  return g.build();
}

function grasses(scene,mats,height,Q) {
  const r=Rand(877),tall=[],short=[],low=[],ferns=[],border=[];
  const set=(items,x,z,s)=>items.push({x,z,m:place(x,height(x,z)-.009*s,z,TAU*r(),s)});
  for(let i=0;i<Q.blades;i++) {
    const x=r.range(-2.87,2.87),z=r.range(-1.27,3.32),path=track(x,z);
    if(z<.1 && abs(x)<.41 || hypot(x,z)<.269) continue;
    if(path>1.17 && i%4===0) {
      const k=.74+.32*sin(4.4*x)*cos(8.9*z)+.27*sin(6.6*x+4*z);
      const byBeetle=hypot(x+.219,z-.669)<.245 || hypot(x-.254,z-1.124)<.216;
      set(byBeetle?short:tall,x,z,r.range(.39,1.32)*k*(byBeetle?.129:1));
    } else if(path>.55) {
      if(i%3===0) set(ferns,x,z,r.range(.22,.96)*smooth(.28,1,path));
      else set(short,x,z,r.range(.07,.38)*smooth(.32,1.12,path));
    }
  }
  for(let i=0;i<Q.border;i++) {
    const a=TAU*r(),d=r.range(2.27,12.1), x=cos(a)*d,z=sin(a)*d;
    if(track(x,z)<.8) continue;
    set(border,x,z,r.range(.49,1.27));
  }
  for(let i=0;i<Q.blades;i++) {
    const x=r.range(-2.28,2.28),z=r.range(-.59,2.68),k=track(x,z);
    if((z<.065 && abs(x)<.266) || k<r.range(.14,1.27)) continue;
    set(low,x,z,r.range(.034,.12));
  }
  bendGrass(mats.grass);
  const rows=Q.name==='high'?7:5;
  chunked(scene,tuft(93,rows,10),mats.grass,tall,1.66,{cast:true});
  chunked(scene,tuft(213,3,6),mats.grass,short,1.3,{cast:true,name:'underfoot'});
  chunked(scene,tuft(120,3,7),mats.grass,border,5.63,{cast:true});
  chunked(scene,tuft(18,2,4),mats.moss,low,1.3,{name:'underfoot'});
  chunked(scene,rosette(r),mats.leaf,ferns,1.3,{cast:true,name:'underfoot'});
  // The door has a little garden, visible between the two inner roots.
  const garden=[];
  for(const s of [-1,1]) for(let i=0;i<27;i++) {
    const z=r.range(.015,.353);
    set(garden,s*(.116+.24*z+r.range(-.023,.088)),z,r.range(.112,.38));
  }
  chunked(scene,rosette(r),mats.leaf,garden,1,{cast:true});
  return (x,z)=>{
    const range=.11*sizeAt(x,z)+.17;
    let nearest=range;
    for(const tuft of tall) nearest=Math.min(nearest,hypot(x-tuft.x,z-tuft.z));
    return smooth(range,range*.24,nearest);
  };
}

function grit(scene,mats,height,Q) {
  const r=Rand(181),gravel=[],chunks=[],slate=[];
  for(let i=0;i<Q.grit;i++) {
    const x=r.range(-2.56,2.56),z=r.range(-.65,2.76);
    if(z<.053 && abs(x)<.25) continue;
    const side=track(x,z),s=r.range(.002,side<.51?.009:.019);
    const y=height(x,z)-s*.074;
    const m=place(x,y,z,r()*TAU,s,null,0,s*r.range(.34,.79),s*r.range(.54,1.56));
    (i%7===0?chunks:gravel).push({x,z,m});
  }
  // Bits of shale sunk into the path, a tiny doorstep worn by many feet.
  for(let i=0;i<12;i++) {
    const z=.072+i*.102,x=.043*sin(i*1.3),s=r.range(.064,.102);
    const y=height(x,z)-.002;
    slate.push({x,z,m:place(x,y,z,r.range(-.35,.35),s,null,0,.009,s*.54)});
  }
  const patch=mats.rock.onBeforeCompile;
  mats.rock.onBeforeCompile=(shader,renderer)=>{
    patch(shader,renderer);
    // The thin slabs have unequal axes. Three's corrected normal preserves
    // the top-down stone projection right up to the rolled edge.
    shader.vertexShader=shader.vertexShader.replace('vWP = gw.xyz;',
      'vWN = normalize(transformedNormal * mat3(viewMatrix)); vWP = gw.xyz;');
    shader.fragmentShader=shader.fragmentShader
      .replace('rp = vWP*1.04','rp = vWP*11.7')
      .replace('rWN.y*.62','rWN.y*.32');
  };
  const rock=new T.IcosahedronGeometry(1,1);
  const p=rock.attributes.position;
  for(let i=0;i<p.count;i++) {
    const f=1+.096*sin(13*p.getX(i)+7*p.getZ(i));
    p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f);
  }
  rock.computeVertexNormals();
  chunked(scene,new T.IcosahedronGeometry(1,0),mats.rock,gravel,1.3,{name:'underfoot'});
  chunked(scene,rock,mats.rock,chunks,1.3,{cast:true,name:'underfoot'});
  const slab=new T.SphereGeometry(1,17,9);
  const pos=slab.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const f=1+.082*sin(6.6*x+2.7*z)+.034*sin(16*z);
    pos.setXYZ(i,x*f,Math.sign(y)*Math.sqrt(abs(y)),z*f);
  }
  slab.computeVertexNormals();
  chunked(scene,slab,mats.rock,slate,2,{cast:true});
}

function litter(scene,mats,height) {
  const r=Rand(482),g=new Geo({aFx:4});
  leafBlade(g,'leaf3',new V(),new V(1,.15,0),.108,.059,3,
    {droop:.15,roll:.134,fold:.11,wave:.061},t=>[[.025*t,.48,.56+.31*t,0]]);
  const leaf=g.build(),trail=[],verge=[];
  for(let i=0;i<870;i++) {
    const outer=i>182,a=r()*TAU,d=outer?r.range(4.44,7.77):r.range(.34,2.52);
    const x=cos(a)*d,z=.34+sin(a)*d;
    if((!outer && z<.1 && abs(x)<.31) || track(x,z)<.31) continue;
    const s=outer?r.range(.6,2):r.range(.18,.71);
    const m=place(x,height(x,z)+s*.001,z,r()*TAU,s);
    (outer?trail:verge).push({x,z,m});
  }
  chunked(scene,leaf,mats.ivy,trail,5);
  chunked(scene,leaf,mats.ivy,verge,2,{cast:true,name:'underfoot'});
}

function pollen(scene) {
  const r=Rand(922);
  const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:new T.Color().setRGB(2.2,1.35,.61)}),135);
  const offsets=Array.from({length:grains.count},()=>[r.range(-2.2,2.2),r.range(.05,.71),r.range(.04,2.58),TAU*r()]);
  scene.add(grains);
  return t=>{
    offsets.forEach(([x,y,z,a],i)=>{
      const scale=.00083*(.65+.35*sin(t*1.7+a));
      grains.setMatrixAt(i,place(x+.072*sin(t*.4+a),y+.053*cos(t*.57+a*3),z+.04*sin(t+a),a+t,scale));
    });
    grains.instanceMatrix.needsUpdate=true;
  };
}

export function meadow(scene,mats,height,Q) {
  const contact=grasses(scene,mats,height,Q);
  grit(scene,mats,height,Q);
  litter(scene,mats,height);
  const dust=pollen(scene);
  const details=scene.children.filter(m=>m.name==='underfoot');
  // A grass blade bends a few centimetres. The general forest culling
  // margin is much larger and keeps even pebbles behind us on the GPU.
  for(const item of details) item.computeBoundingSphere();
  return {contact,update(time,position,bake){
    for(const item of details) {
      const {center,radius}=item.boundingSphere;
      item.visible=bake || center.distanceToSquared(position)<(radius+1.93)**2;
    }
    dust(time);
  }};
}
