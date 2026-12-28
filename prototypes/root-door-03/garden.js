import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, sweep } from '../valley-01/util.js';
import { leafBlade, twig } from '../valley-01/foliage.js';
import { group, material, mesh, V } from '../root-door-02/craft.js';
import { flowers } from '../root-door-02/flowers.js';
import { track } from '../root-door-02/scale.js';

const {sin,cos}=Math;

// Revolve one floret or grain along its own stem. The scales of a flower
// head pass very close to the camera, so the colour also models the shade
// inside each little cup.
function bud(g,p,dir,width,color) {
  const ring=[.16,1,.62,.03],sides=4,points=[],tone=new T.Color(color);
  for(const [i,w] of ring.entries()) {
    const at=p.clone().addScaledVector(dir,i/3);
    for(let j=0;j<sides;j++) {
      const a=TAU*j/sides;
      points.push(at.x+width*w*cos(a),at.y,at.z+width*w*sin(a));
    }
  }
  g.surface(ring.length,sides,points,true,(i,j)=>[j/sides,i/3],i=>[tone.clone().multiplyScalar(.38+i*.29).toArray()]);
}

function daisy() {
  const g=new Geo({color:3});
  for(let i=0;i<29;i++) {
    const t=Math.sqrt(i/29),a=i*2.4;
    const at=new V(.054*t*cos(a),.037*Math.sqrt(1-t*t),.054*t*sin(a));
    bud(g,at,new V(.007*t*cos(a),.014,.007*t*sin(a)),.01,i%4?0xf9aa1a:0xffdc40);
  }
  for(let i=0;i<9;i++) {
    const a=TAU*i/9;
    bud(g,new V(0,-.026,0),new V(.077*cos(a),.029,.077*sin(a)),.014,0x6a9921);
  }
  return g.build().rotateZ(-.28).rotateX(.42).translate(.163,1,.035);
}

// Shade the original petals and the spotted mushrooms in
// local coordinates so the ribs follow the rim even under the largest cap.
function surfaces(mat,fungus) {
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 vLocal; varying vec2 vCell;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vLocal=position; vCell=uv;');
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n'+(fungus?`
        float a=atan(vLocal.z,vLocal.x), r=length(vLocal.xz);
        float h=vLocal.y, gillZone=smoothstep(.103,.163,r)*(1.-smoothstep(.66,.702,h));
        float ridges=sin(a*67.+3.*sin(18.*r)+.44*sin(a*22.));
        float ribs=smoothstep(.23,.98,ridges)*(1.-smoothstep(.16,1.2,fwidth(a)*67.));
        float fibre=sin(43.*a+sin(h*26.)*2.);
        vec3 gills=mix(vec3(.64,.4,.29),vec3(.97,.84,.72),.52+.47*ridges);
        diffuseColor.rgb*=mix(vec3(.96+.076*fibre),gills*1.21+vec3(.21*ribs),gillZone);
        float shine=smoothstep(.66,.85,h);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.66,.47)*(.9+.13*sin(a*18.+h*7.)),shine);
        diffuseColor.rgb*=.39+.61*smoothstep(0.,.39,h);
        float dew=sin(177.*vLocal.x+sin(93.*h))*sin(178.*vLocal.z+sin(233.*h));
        diffuseColor.rgb+=vec3(.31,.24,.14)*smoothstep(.917,.988,dew)*shine;
      `:`
        float fold=sin(vCell.x*26.+vCell.y*2.);
        float silk=sin(vCell.x*74.+.4*fold);
        float petal=smoothstep(.25,.49,diffuseColor.b);
        diffuseColor.rgb*=mix(vec3(.6,.81,.41),vec3(.96,.93,.97),petal);
        diffuseColor.rgb*=.88+.12*fold+.055*silk+.09*smoothstep(.36,.8,vCell.y);
        totalEmissiveRadiance+=petal*diffuseColor.rgb*vec3(.21,.16,.12);
      `));
  };
}

function blooms(scene,height,solids,mats) {
  const plants=group(scene);
  flowers(plants,height,solids);
  const heads=[],leaves=new Geo({aFx:4}),capitulum=daisy();
  for(const mat of new Set(plants.children.map(m=>m.material))) surfaces(mat,mat.isMeshStandardMaterial);
  for(const plant of plants.children) {
    if(plant.material.isMeshStandardMaterial) {
      plant.material.roughness=.46;
      plant.name='mushrooms';
      continue;
    }
    plant.geometry.computeBoundingBox();
    if(plant.geometry.boundingBox.max.y<.85) continue;
    for(let i=0;i<plant.count;i++) {
      const m=new T.Matrix4();
      plant.getMatrixAt(i,m);
      const {x,z}=new V().setFromMatrixPosition(m);
      heads.push({x,z,m});
    }
  }
  for(const [x,y,z,s] of [[.07,.4,.04,-1],[.078,.72,.05,1]]) {
    leafBlade(leaves,'leaf2',new V(x,y,z),new V(s,.71,.47),.289,.105,3,
      {droop:.46,roll:s*.25,fold:.156},t=>[[.007*t,.31,.64+t*.34,0]]);
  }
  chunked(scene,capitulum,material(0xffffff,{vertexColors:true,side:T.DoubleSide}),heads,2.21);
  chunked(scene,leaves.build(),mats.ivy,heads,2.21);
}

function oats(scene,height,Q) {
  const r=Rand(844),g=new Geo({color:3}),ears=[];
  const point=t=>new V(t*t*.21,t-.048*t*t,.038*sin(4*t));
  sweep(g,Array.from({length:10},(_,i)=>point(i/9)),t=>.0066-.0048*t,4,(t,u)=>[u,t],
    t=>[[.22+t*.41,.24+t*.21,.031+t*.026]]);
  for(let i=0;i<14;i++) {
    const a=i*2.4,t=.748+i*.017,w=.056-(t-.748)*.179;
    bud(g,point(t),new V(.036+w*cos(a),.074,w*sin(a)),.014,r.pick([0xedaf38,0xe9a33e,0xffcf56]));
  }
  for(let i=0;i<(Q.name==='phone'?196:355);i++) {
    const a=TAU*r(),d=r.range(.21,5.5),x=d*cos(a),z=.53+d*sin(a);
    if(Math.abs(x)<.245 && z<1.6 || track(x,z)<.97 || z<-.33) continue;
    const s=r.range(.16,.51)*(d>2.34?1.32:1);
    ears.push({x,z,m:place(x,height(x,z)-.014,z,r()*TAU,s)});
  }
  chunked(scene,g.build(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),ears,3.8);
}

// Attach ivy to exposed vertices of the real buttresses, running each stem
// out from the bark before its weight pulls the tips down.
function creepers(scene,mats) {
  const r=Rand(749),g=new Geo({aFx:4});
  for(const wood of scene.children.filter(m=>m.material===mats.bark && !m.isInstancedMesh)) {
    const {position,normal}=wood.geometry.attributes;
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      if(z<-.86 || y<.14 || y>4.33 || normal.getZ(i)<.37 || Math.abs(x)<.12 && y<.413) continue;
      if(r()>.054+.045*sin(7*x+4*y)) continue;
      const L=r.range(.07,.34)*Math.min(1,y*1.58);
      let p=new V(x,y,z-.012);
      const line=[p];
      for(let j=1;j<=6;j++) {
        const d=j/6,s=j%2?1:-1;
        p=new V(x+L*.17*sin(5*d+i),y-L*d*d,z+L*.39*d);
        line.push(p);
        leafBlade(g,r.pick(['ivyA','ivyB']),p,new V(.87*s,-.62,.39),L*.361,L*.33,3,
          {droop:.16,roll:-s*.65,fold:.13},t=>[[t*.24,r(),.45+t*.55,0]]);
      }
      twig(g,line,L*.025,L*.009,4,t=>[[.08*t,i%5/5,.46+t*.49,0]]);
    }
  }
  mesh(scene,mats.ivy,g.build());
}

function chips(scene,height,Q) {
  const r=Rand(247),bits=[],shape=new T.IcosahedronGeometry(1,0);
  for(let i=0;i<(Q.name==='phone'?380:950);i++) {
    const z=r.range(.038,2.39),x=r.sign()*r.range(.018,.83);
    if(track(x,z)>1.42 || Math.abs(x)<.075 && z<.18) continue;
    const w=r.range(.001,.004);
    bits.push({x,z,m:place(x,height(x,z)+w*.07,z,r()*TAU,w,null,0,.37*w,w*r.range(.48,2.36))});
  }
  const clay=new T.MeshLambertMaterial({color:0xa18b72});
  const parent=group(scene);
  chunked(parent,shape,clay,bits,1.83);
  for(const m of parent.children) for(let i=0;i<m.count;i++) {
    m.setColorAt(i,new T.Color(r.pick([0xefcbac,0xaba698,0x83684f,0x5d5653,0xe1b999])));
  }
}

export function garden(scene,height,solids,mats,Q) {
  blooms(scene,height,solids,mats);
  oats(scene,height,Q);
  creepers(scene,mats);
  chips(scene,height,Q);
}
