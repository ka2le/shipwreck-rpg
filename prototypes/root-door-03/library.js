import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';
import { group, halo, join, material, mesh, oval, stem } from '../root-door-02/craft.js';
import { burrow } from '../root-door-02/burrow.js';
import { tiny } from '../root-door-02/scale.js';

const {cos,sin,PI}=Math;

// Give each binding its own tooling while the edges and page block use
// the same UVs as the original shelf of books.
function leather(seed) {
  const r=Rand(seed),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=128;canvas.height=320;
  const g=ctx.createLinearGradient(0,0,128,0);
  for(const [x,c] of [[0,'#52423a'],[.076,'#ac9882'],[.18,'#dfccab'],[.68,'#ccbaa4'],[1,'#362825']]) g.addColorStop(x,c);
  ctx.fillStyle=g;
  ctx.fillRect(0,0,128,320);
  for(let i=0;i<5600;i++) {
    ctx.fillStyle=r.pick(['#26170429','#ffffcc31','#e5c27e38']);
    ctx.fillRect(r()*128,r()*320,r.range(.51,2),1.2);
  }
  ctx.strokeStyle='#fff9ae';
  ctx.lineWidth=3;
  for(const y of [26,35,96,211,291,298]) {
    ctx.fillStyle='#42231766';
    ctx.fillRect(1,y,126,6);
    ctx.strokeRect(4,y,120,1);
  }
  ctx.strokeRect(16,109,96,88);
  const lobes=r.pick([4,5,6,8]);
  ctx.translate(64,154);
  for(let i=0;i<lobes;i++) {
    ctx.rotate(TAU/lobes);
    ctx.beginPath();
    ctx.ellipse(17,0,16,6,0,0,TAU);
    ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// One coordinate system across the joined panels, skirting and hinges.
// Darken the feet of the arches and leave warmer pools by the candles.
function patina(mat,noise) {
  const wood=!!mat.bumpMap;
  const metal=mat.metalness>.12;
  if(!wood && !metal) {
    mat.map=leather(mat.color.getHex());
    mat.color.multiplyScalar(1.47);
  }
  mat.customProgramCacheKey=()=>wood?'oak':metal?'brass':'leather';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uFibre={value:noise};
    shader.vertexShader='varying vec3 vTimber; varying vec2 vBoard;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vTimber=(modelMatrix*vec4(position,1.)).xyz/${tiny};
        vBoard=uv;`);
    shader.fragmentShader='varying vec3 vTimber; varying vec2 vBoard; uniform sampler2D uFibre;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 p=vTimber;
        float chamber=1.-smoothstep(-.82,-.06,p.z);
        vec2 face=vec2(p.x+.17*p.z,p.y+.26*p.z);
        float fibre=texture2D(uFibre,vBoard*vec2(4.,.89)).r;
        float knots=texture2D(uFibre,face*vec2(1.7,.58)).g;
        float floorMask=1.-smoothstep(.043,.08,p.y);
        float footShade=1.-.49*exp(-abs(length(p.xz-vec2(0.,-4.33))-1.)*7.);
        float candle=exp(-2.*length(vec2(abs(p.x)-2.15,p.y-2.24)))*
          (exp(-abs(p.z+4.18))+exp(-abs(p.z+1.106)));
        float shelving=smoothstep(1.53,2.52,abs(p.x));
        float corner=1.-.59*shelving-.18*smoothstep(5.83,6.51,-p.z);
        vec3 bounce=vec3(1.,.51,.19)*(candle*2.7+.047);
        vec3 light=mix(vec3(.91,.97,.99),vec3(.69,.75,.73)*corner+bounce,chamber);
        ${wood?`
          float grain=sin(95.*face.x+21.*knots+17.*fibre);
          light*=(.73+.31*fibre+.16*knots+.068*grain);
          light*=mix(.67,1.,smoothstep(.1,.46,p.y)+floorMask);
          light*=mix(1.,footShade*(.74+.28*knots),floorMask);
        `:metal?`
          float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
          light*=.66+.48*fibre+.33*knots;
          outgoingLight+=vec3(.33,.19,.111)*edge+vec3(.061,.098,.078)*smoothstep(.72,.93,knots);
        `:`
          light*=mix(.55,1.3,smoothstep(.04,.44,vBoard.y));
          outgoingLight+=vec3(.74,.46,.12)*smoothstep(.74,.906,texture2D(map,vMapUv).g);
        `}
        outgoingLight*=light;
        #include <opaque_fragment>`);
  };
}

// A layer of honey and a denser vein deeper in the nut. Their highlights
// move at different speeds across the amber as the visitor walks around it.
function amber(mat,noise) {
  mat.color.set(0xa43908);
  mat.emissiveIntensity=.1;
  mat.roughness=.142;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uResin={value:noise};
    shader.vertexShader='varying vec3 vSeed;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vSeed=position;');
    shader.fragmentShader='varying vec3 vSeed; uniform sampler2D uResin;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 N=normalize(normal), V=normalize(vViewPosition);
        vec3 dir=refract(-V,N,.69)*mat3(viewMatrix);
        float rim=1.-clamp(dot(N,V),0.,1.);
        vec3 inner=vSeed+.15*dir;
        vec2 uv=vec2(inner.x+.4*inner.z,inner.y+.11*inner.x);
        vec4 plume=texture2D(uResin,uv*vec2(.73,.41));
        vec4 fleck=texture2D(uResin,uv*4.+plume.rg*.07);
        float band=sin(inner.y*44.+plume.r*11.+plume.g*6.+3.*sin(12.*inner.x));
        float honey=pow(1.-rim,2.)*(.46+.72*plume.r+.25*band);
        vec3 gold=mix(vec3(.24,.032,.003),vec3(2.21,.55,.033),honey);
        gold+=vec3(2.1,1.12,.34)*smoothstep(.79,.929,fleck.g);
        gold+=vec3(.83,.29,.036)*smoothstep(.91,1.,band);
        gold*=1.-.72*smoothstep(-.084,.124,vSeed.y);
        gold+=vec3(.91,.42,.148)*pow(rim,3.);
        vec3 refl=reflect(-V,N)*mat3(viewMatrix);
        float catchlight=smoothstep(.87,.971,refl.y);
        outgoingLight=outgoingLight*.38+gold+vec3(1.24,.82,.39)*catchlight;
        #include <opaque_fragment>`);
  };
}

function hoop(parent,mat,r,w,y,z,horizontal=false) {
  const ring=mesh(parent,mat,new T.TorusGeometry(r,w,6,64),0,y,z);
  if(horizontal) ring.rotation.x=PI*.5;
}

function ornament(leaf,inside) {
  const brass=material(0xc08b43,{roughness:.37,metalness:.37});
  const copper=material(0x754622,{roughness:.49,metalness:.29});
  const verdigris=material(0x1d5752,{roughness:.42,metalness:.34});
  const day=material(0xffbf55,{emissive:0xff981a,emissiveIntensity:.59});
  const door=group(leaf);
  // A pair of engraved vines grows up to meet the round window. Keep
  // everything on the door leaf itself as it swings into the room.
  for(const s of [-1,1]) {
    const points=[[0,.18],[.056,.316],[.106,.565],[.161,.746],[.152,.933],[.061,1.172],[.033,1.295]];
    stem(door,brass,points.map(([x,y])=>[x*s,y,.049]),.011,.0056,17,5);
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i],a=s*(i===1 || i===5?.21:i%2?-.78:.87);
      const leafX=s*x+sin(a)*.045,leafY=y+cos(a)*.047;
      oval(door,brass,leafX,leafY,.051,.035,.086,.013,true).rotation.z=-a;
      oval(door,verdigris,leafX,leafY,.061,.021,.063,.008,true).rotation.z=-a;
    }
  }
  for(let i=0;i<8;i++) {
    const a=TAU*i/8;
    oval(door,day,.167*cos(a),1.756+.167*sin(a),.101,.113,.048,.009,true).rotation.z=a;
  }
  join(door);
  const trim=group(inside);
  const z=-4.33;
  // A hammered sun and a dark inset pick out the seed's silhouette.
  const back=mesh(trim,verdigris,new T.CylinderGeometry(1.273,1.273,.071,64),0,1.77,-6.212);
  back.rotation.x=PI/2;
  for(const r of [.49,.526,.945,1.079,1.226]) hoop(trim,brass,r,.009,1.77,-6.152);
  for(const r of [.43,.56,.58,.732,.785]) hoop(trim,copper,r,.009,.778,z,true);
  for(let i=0;i<28;i++) {
    const a=TAU*i/28,x=cos(a),y=sin(a);
    oval(trim,i%2?brass:copper,.804*x,1.77+.804*y,-6.164,.227,.028,.017).rotation.z=a;
    oval(trim,day,1.163*x,1.77+1.163*y,-6.149,.021,.021,.014);
    oval(trim,verdigris,.663*x,.778,z+.663*y,.046,.006,.02).rotation.y=-a;
    oval(trim,brass,.663*x,.783,z+.663*y,.017,.007,.012).rotation.y=-a;
  }
  for(const s of [-1,1]) for(const z of [-4.18,-1.11]) {
    halo(trim,s*2.09,2.314,z,1.74,0xff842d,.59);
  }
  join(trim);
}

export function library(parent,forest,mats,tex) {
  const open=burrow(parent,forest,mats);
  // The earlier burrow has separate moving groups for the entrance hinge
  // and floating acorn. Extra parts ride those existing transforms.
  const room=parent.children[0];
  const [inside,hinge]=room.children.filter(part=>part.isGroup);
  const seed=inside.children.find(part=>part.isGroup);
  const nut=seed.children.find(part=>part.geometry?.type==='LatheGeometry');
  const finishes=new Set();
  room.traverse(part=>{
    const mat=part.material;
    if(mat?.isMeshStandardMaterial && part!==nut) finishes.add(mat);
  });
  for(const mat of finishes) patina(mat,tex.noise);
  amber(nut.material,tex.noise);
  ornament(hinge.children[0],inside);
  return open;
}
