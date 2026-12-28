import * as T from 'three';
import { Geo, Noise, Rand, TAU, place, smooth } from '../valley-01/util.js';
import { youngFir } from '../valley-sword-01/environment/fir.js';
import { x0, seam } from '../tree-portal-01/crossing.js';

// A crater keeps its bright inner wall as seen from across the grove.
// Paint the relief once so tiny pits merge in the distance.
function craters(R) {
  const tile=document.createElement('canvas');
  const w=384;
  tile.width=tile.height=w;
  const c=tile.getContext('2d');
  c.fillStyle='#888';c.fillRect(0,0,w,w);
  for(let i=0;i<580;i++) {
    const x=R()*w,y=R()*w,r=R.range(.84,1.48)+R()**6*16;
    const g=c.createRadialGradient(x-.21*r,y-.12*r,0,x,y,r);
    for(const [t,color] of [[0,'#737373'],[.62,'#767676'],[.69,'#505050'],[.78,'#bdbdbd'],[1,'#88888800']]) g.addColorStop(t,color);
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  return new T.CanvasTexture(tile);
}

const polarSky=`
  uniform sampler2D noise,craters;
  uniform float seconds;
  varying vec3 ray;

  float stars(vec2 p) {
    vec3 id=fract(floor(p).xyx*vec3(.1031,.103,.0973));
    id+=dot(id,id.yzx+33.33);
    vec3 dice=fract((id.xxy+id.yzz)*id.zyx);
    float r=length(fract(p)-mix(vec2(.19),vec2(.81),dice.yz));
    return smoothstep(.91,1.,dice.x)*(.75*exp(-r*36.)+1.5*exp(-r*r*1240.));
  }

  vec3 curtain(vec3 d,float lift,float shift) {
    float x=d.x+.35*d.z+shift+.007*seconds;
    float m=lift+.052*sin(11.*x)+.027*cos(19.*x)+.019*sin(39.*x+seconds*.07);
    float y=d.y-m;
    vec2 p=vec2(x+.09*y,d.z*.26);
    vec4 veil=texture2D(noise,p*1.12);
    float folds=texture2D(noise,p*4.28).a*veil.b;
    vec3 tint=mix(vec3(.026,.85,.58),vec3(.15,.16,.78),smoothstep(.0,.21,y));
    return tint*(.18+1.24*folds)*smoothstep(-.018,.016,y)*exp(-9.*abs(y))*veil.r;
  }

  void main() {
    vec3 d=normalize(ray);
    float h=max(0.,d.y);
    vec3 sky=mix(vec3(.51,.21,.23),vec3(.064,.052,.18),smoothstep(.04,.205,h));
    sky=mix(sky,vec3(.003,.006,.034),smoothstep(.16,.42,h));
    vec2 p=vec2(atan(d.x,d.z),asin(d.y));
    sky+=(stars(p*46.)+stars(p*92.)*.43)*smoothstep(.1,.36,h)*vec3(.81,.95,1.);
    sky+=curtain(d,.329,.32)+.53*curtain(d,.451,-.47);
    vec3 moon=normalize(vec3(-.004,.213,1.));
    float radius=length(d-moon);
    sky+=vec3(.19,.42,.85)*exp(-15.*max(0.,radius-.072))
        +vec3(.24,.47,.68)*exp(-81.*abs(radius-.075));
    if(radius<.079){
      vec3 east=normalize(cross(moon,vec3(0,1,0)));
      vec2 uv=vec2(dot(east,d),dot(cross(east,moon),d))/.076;
      vec3 n=vec3(uv,sqrt(max(0.,1.-dot(uv,uv))));
      vec2 t=uv/(1.+n.z*.52);
      float pit=texture2D(craters,.5+t*.48).r;
      vec4 seas=texture2D(noise,t*.366-.15);
      vec4 grain=texture2D(noise,t*1.63);
      float rock=.41+smoothstep(.36,.58,.61*seas.r+.27*seas.g+.12*grain.b);
      float sun=smoothstep(-.51,.94,dot(n,normalize(vec3(.53,.36,.91))));
      vec3 disc=vec3(.71,.96,1.15)*rock*(.25+.64*sun+.67*pit+.41*grain.a);
      sky=mix(sky,disc,1.-smoothstep(.074,.076,radius));
    }
    vec2 q=d.xz/(h+.09);
    vec2 st=q*vec2(.15,.36)+vec2(seconds*.0027,0.);
    float plume=texture2D(noise,st).g*.72+texture2D(noise,st*3.).a*.28;
    float haze=smoothstep(.55,.74,plume)*(1.-smoothstep(.085,.42,h));
    sky+=haze*vec3(.27,.096,.23);
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// A small animal has crossed the trail ahead. Pairs of long rear prints
// lie in front of two round forefeet with a broken rim of pressed powder.
const prints=`
  float paw(vec2 p,vec2 size) {return length(p/size);}
  vec2 tracks(vec2 p) {
    float hop=floor(p.y/.79);
    float side=.47*sin(.35*hop-.8)-.25+.0018*hop*hop+.037*sin(hop*3.1);
    vec2 q=vec2(p.x-side,p.y-.79*(hop+.5));
    q.x+=q.y*(-.21*cos(.35*hop-.8)-.0045*hop);
    float front=paw(q-vec2(-.024,-.174),vec2(.032,.039));
    front=min(front,paw(q-vec2(.027,-.062),vec2(.033,.043)));
    float rear=paw(vec2(abs(q.x)-.078,q.y-.101),vec2(.041,.077));
    float r=min(front,rear)*(.97+.08*cos(4.3*hop));
    float width=clamp(fwidth(r),.12,.64);
    float inSnow=smoothstep(.6,1.8,p.y)*(1.-smoothstep(17.,21.,p.y));
    return inSnow*vec2(1.-smoothstep(.66-width,.9+width,r),1.-smoothstep(.11,.33+width,abs(r-1.11)));
  }`;

function powder(material,uNoise) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.grain=uNoise;
    shader.uniforms.origin={value:new T.Vector2(x0,seam)};
    shader.vertexShader='varying vec3 world;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nworld=position;');
    shader.fragmentShader=prints+`
      varying vec3 world;
      uniform sampler2D grain;
      uniform vec2 origin;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=world.xz-origin;
      vec2 st=p+world.y*vec2(.71,.43);
      vec4 wind=texture2D(grain,st*vec2(.21,1.21));
      vec4 grit=texture2D(grain,st*3.4);
      vec4 stone=texture2D(grain,st*.26);
      float shale=1.-smoothstep(.078,.39,diffuseColor.r+.32*(stone.a-.5));
      float ripple=wind.a*.14+wind.b*.28+grit.a*.25;
      float ridge=smoothstep(.3,.72,stone.r*.7+stone.b*.3);
      float mask=smoothstep(14.,42.,length(p));
      vec2 paw=tracks(p+(wind.g-.5)*.028+(grit.rg-.5)*.014);
      diffuseColor.rgb*=mix(vec3(.58,.68,.89),vec3(.86,.95,1.03),ridge);
      diffuseColor.rgb*=.69+ripple;
      diffuseColor.rgb*=mix(1.,.37+ridge*.52+.77*stone.a,shale+mask);
      diffuseColor.rgb*=1.-paw.x*.48+paw.y*.16;
      diffuseColor.rgb+=vec3(.15,.18,.21)*smoothstep(.82,.95,grit.a);
    `).replace('#include <normal_fragment_maps>',`
      normal=normalize(normal+mat3(viewMatrix)*vec3(grit.g-.5,0.,wind.a-.5)*(.14+.68*shale));
    `).replace('#include <opaque_fragment>',`
      vec3 eye=normalize(cameraPosition-world);
      float ice=texture2D(grain,st*4.23+eye.xz*.08).a;
      outgoingLight+=vec3(.56,.74,1.)*smoothstep(.805,.958,ice)*(1.-shale);
      outgoingLight+=vec3(.18,.21,.32)*exp(-abs(p.x)*.71)*(1.-paw.x*.66)*smoothstep(0.,5.,p.y);
      #include <opaque_fragment>`);
  };
}

function rimedNeedles(needles,uNoise) {
  needles.onBeforeCompile=shader=>{
    shader.uniforms.frostMap=uNoise;
    shader.vertexShader='attribute vec4 aFx; varying vec4 twig;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ntwig=vec4(position,aFx.z);');
    shader.fragmentShader='varying vec4 twig; uniform sampler2D frostMap;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
        #include <map_fragment>
        vec2 st=twig.xz+twig.y*.72;
        vec4 n=texture2D(frostMap,st*.64);
        float snow=smoothstep(.18,.71,diffuseColor.g*6.+n.g*.57+twig.w*.33-.31);
        diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.62,.96,1.35),vec3(.45,.66,.82)*(.59+n.a*.6),snow);
        diffuseColor.rgb*=.32+.68*twig.w;
        totalEmissiveRadiance+=vec3(.083,.13,.18)*snow*smoothstep(.35,1.,twig.w)*(.52+.84*n.r);
      `);
  };
}

// Young firs and tufts of last year's grass break the edges of the snow.
function understory({scene,height},needles,{quality,seed}) {
  const R=Rand(seed+61),light=quality==='phone';
  const sapling=youngFir(R,1,{tiers:9,arms:5,rows:light?1:2});
  const m=[],grass=new Geo({color:3});
  for(const side of [-1,1]) {
    for(let i=0;i<(light?26:56);i++) {
      const z=seam+R.range(-7,28),x=x0+side*R.range(2.6,Math.min(16,6+Math.abs(z-seam)*.35));
      if(Math.abs(z-seam)<2 && Math.abs(x-x0)<4) continue;
      m.push(place(x,height(x,z)-.06,z,R()*TAU,R.range(.44,2.4)));
    }
    for(let i=0;i<(light?57:121);i++) {
      const z=seam+R.range(.1,19),x=x0+side*R.range(1.17,6.52),h=height(x,z);
      const size=R.range(.12,.34);
      for(let k=0;k<28;k++){
        const a=R()*TAU,dx=Math.cos(a),dz=Math.sin(a),s=size*R.range(.45,1.25);
        const w=R.range(.003,.011), lean=R.range(.11,.84);
        const P=[];
        for(const t of [0,.48,1]) {
          const d=s*(.23+lean*t*t);
          for(const j of [-1,1]) P.push(x+d*dx+j*w*dz*(1.-t*.87),h-.05+s*t,
            z+d*dz-j*w*dx*(1.-t*.87));
        }
        grass.surface(3,2,P,false,()=>[0,0],i=>[[[.26,.21,.17],[.53,.39,.27],[.83,.9,1]][i]]);
      }
    }
  }
  const firs=new T.InstancedMesh(sapling,needles,m.length);
  m.forEach((v,i)=>firs.setMatrixAt(i,v));
  const blades=new T.Mesh(grass.build(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x292133}));
  for(const obj of [firs,blades]) {
    obj.castShadow=obj.receiveShadow=true;
    scene.add(obj);
  }
}

export function winterLight(winter,options) {
  const {scene}=winter,{seed,uNoise,uTime}=options;
  const sky=scene.children.find(m=>m.material?.isShaderMaterial && m.isMesh);
  sky.material.fragmentShader=polarSky;
  sky.material.uniforms.craters={value:craters(Rand(seed-21))};
  sky.material.uniforms.seconds=uTime;
  const firs=scene.children.find(m=>m.isInstancedMesh && m.material.map);
  const field=scene.children.find(m=>m.geometry?.type==='PlaneGeometry');
  const moon=scene.getObjectByProperty('isDirectionalLight',true);
  moon.position.set(-6,13,35);
  moon.intensity=2.53;
  moon.shadow.camera.updateProjectionMatrix();
  const fill=scene.getObjectByProperty('isHemisphereLight',true);
  fill.intensity=.93;
  fill.color.set(0x9caaff);
  scene.fog.color.set(0x8679c2);
  scene.fog.density=.011;
  // Bake contact under the largest trunks, including the two shared ones.
  const roots=[new T.Vector3(x0-2.76,0,seam),new T.Vector3(x0+2.76,0,seam)];
  const matrix=new T.Matrix4();
  for(let i=0;i<firs.count;i++) {
    firs.getMatrixAt(i,matrix);
    const p=new T.Vector3().setFromMatrixPosition(matrix);
    if(Math.abs(p.x)<11 && Math.abs(p.z-seam)<21) roots.push(p);
  }
  const {position,color}=field.geometry.attributes, snow=Noise(seed+256);
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),z=position.getZ(i);
    if(Math.abs(x)>14 || Math.abs(z-seam)>23) continue;
    let ao=1;
    roots.forEach((v,j)=>{
      const r2=(x-v.x)**2+(z-v.z)**2;
      ao*=.52+.48*smooth(0,j<2?5:1.55,r2);
      // Pack the existing snow surface against the roots, preserving the
      // original elevation along the crossing and the walking line.
      if(j<2 && r2<4) {
        const bank=smooth(4,1.45,r2)*smooth(.06,.68,Math.abs(z-seam));
        const drift=.18+.13*snow.n2(x*1.52,z*1.36)+.047*snow.n2(x*3.1,z*4.3);
        position.setY(i,position.getY(i)+drift*bank);
      }
    });
    color.setXYZ(i,color.getX(i)*ao,color.getY(i)*ao,color.getZ(i)*ao);
  }
  field.geometry.computeVertexNormals();
  powder(field.material,uNoise);
  firs.geometry.scale(1.26,1,1.26);
  rimedNeedles(firs.material,uNoise);
  understory(winter,firs.material,options);
}
