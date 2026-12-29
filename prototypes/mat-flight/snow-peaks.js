import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Geo, Rand, TAU, smooth, sweep } from '../valley-01/util.js';
import { routes } from './routes.js';

const {at,heading,courseX}=routes.rush;
const V=T.Vector3;
const {sin,cos,abs}=Math;

function sky(scene,noise){
  // Cirrus above the peaks catches the light from the morning sun.
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{mist:{value:noise}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D mist;
      void main(){
        vec3 dir=normalize(ray);
        float sun=max(0.,dot(dir,normalize(vec3(.48,.31,-1.))));
        vec3 air=mix(vec3(.63,.86,1.),vec3(.011,.14,.45),smoothstep(.0,.46,dir.y));
        air+=vec3(1.,.72,.34)*(pow(sun,28.)*.46+pow(sun,780.)*3.);
        vec2 p=dir.xz/max(.01,dir.y);
        float whisps=texture2D(mist,p*vec2(.045,.15)).g;
        air+=smoothstep(.49,.76,whisps)*smoothstep(.02,.2,dir.y)*.19;
        gl_FragColor=vec4(air,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dome=new T.Mesh(new T.SphereGeometry(1600,32,16),material);
  dome.renderOrder=-5;
  scene.add(dome);
  return dome;
}

// Snow settles on the sheltered ledges. Break its edge with bands of
// exposed slate and use the same surface on the nearby needles of ice. Up close
// a finer grain from three sides keeps the snow line crisp and the walls sharp.
// dust: more snow and a paler stone for the walls that the mat flies right up to.
export function frost(texture,{ice=false,dust=0}={}){
  const m=new T.MeshStandardMaterial({roughness:ice?.38:.93,side:T.DoubleSide});
  m.customProgramCacheKey=()=>ice?'blue-ice':'snow-line';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{rime:{value:texture},dust:{value:dust}});
    shader.vertexShader='varying vec3 peak, slope;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      peak=(modelMatrix*vec4(position,1.)).xyz;
      slope=mat3(modelMatrix)*normal;`);
    shader.fragmentShader='uniform sampler2D rime; uniform float dust; varying vec3 peak,slope;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=peak.xz + peak.y*vec2(.58,-.41);
      float rock=texture2D(rime,p*.024).r;
      float grain=texture2D(rime,p*.084).b;
      float seam=texture2D(rime,vec2(p.x*.041,(peak.y+p.y*.23)*.056)).g;
      vec3 side=slope*slope/dot(slope,slope);
      float close=1.-smoothstep(16.,75.,distance(peak,cameraPosition));
      vec4 fine=texture2D(rime,peak.zy*.09)*side.x+texture2D(rime,peak.xz*.09)*side.y+texture2D(rime,peak.xy*.09)*side.z;
      float chip=close*((fine.r-.5)*.8+(fine.a-.5)*.7);
      float h=normalize(slope).y+.76*(rock-.5)+.31*(grain-.5)+.44*(seam-.5)+.5*chip+dust;
      float cover=smoothstep(.34+.11*close,.64-.11*close,h+.29*smoothstep(105.,148.,peak.y));
      float pale=.3+3.5*dust;
      vec3 stone=mix(mix(vec3(.039,.071,.15),vec3(.085,.15,.29),pale),mix(vec3(.24,.38,.53),vec3(.36,.52,.70),pale),rock*seam*1.9);
      vec3 ice=mix(vec3(.016,.14,.26),vec3(.23,.74,.9),rock*.6+seam*.4);
      vec3 snow=vec3(.62,.81,1.)*(.75+.23*grain+.17*rock);
      stone*=1.+.9*chip;
      snow*=1.+.2*chip;
      diffuseColor.rgb=mix(${ice?'ice':'stone'},snow,cover);`)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float relief=mix(chip,.35*close*fine.g,cover)*${ice?'.08':'.3'};
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);
      float det=dot(sx,r1);
      // Less of it along a face, where a pixel spans too much, and right beside the mat, where the grain is coarse.
      float away=length(vViewPosition), depth=smoothstep(.1,.4,abs(dot(normal,vViewPosition))/away)*smoothstep(2.,14.,away);
      normal=normalize(max(abs(det),1e-9)*normal-sign(det)*depth*(dFdx(relief)*r1+dFdy(relief)*r2));`);
  };
  return m;
}

async function mountains(scene,noise,mat,breathe){
  // Broad distant peaks, reaching in from alternating sides. A lower
  // winding gorge opens out below the mat as it crosses the divide.
  const geometry=new T.PlaneGeometry(1250,1060,248,255).rotateX(-Math.PI/2).translate(0,0,-410);
  const position=geometry.attributes.position;
  await breathe();
  for(let i=0;i<position.count;i++){
    if(i%14000===13999) await breathe();
    const x=position.getX(i),z=position.getZ(i);
    const d=abs(x-courseX(-z));
    const belt=smooth(24,163,d), far=smooth(714,913,-z);
    const n=noise.ridge(x*.007,z*.008,6), crags=noise.fbm(x*.022,z*.024,4);
    const range=69+158*n+38*crags+18*cos(z*.043)+far*48;
    const valley=22+24*n+16*crags;
    position.setY(i,valley+(range-valley)*Math.max(belt,far));
  }
  geometry.computeVertexNormals();
  scene.add(new T.Mesh(geometry,mat));
}

function cloudSea(scene,noise){
  const geometry=new T.PlaneGeometry(810,1120,126,150).rotateX(-Math.PI/2).translate(0,0,-405);
  const position=geometry.attributes.position;
  const colors=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    const puff=noise.fbm(x*.026,z*.026,4);
    position.setY(i,75+28*puff+8*cos(z*.042));
    colors.push(.38+.27*puff,.57+.17*puff,.82);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mist=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true}));
  scene.add(mist);
  return mist;
}

// Broad rock bases disappear into cloud. Near the apex the wind leaves
// short terraces on the lee side and overhanging lips of wind-packed snow.
function crag(geo,R,x,y,z,width,depth,lean=0) {
  const count=21, rings=[], teeth=Array.from({length:count},()=>R.range(.85,1.15));
  const ledges=[[0,0],[.54,.08],[.84,.43],[1,.74],[.97,1.7],[1.13,3.8],[1.56,10],[1.85,18],[2.55,31],[3.1,46],[4,110]];
  for(const [size,drop] of ledges){
    for(let i=0;i<count;i++){
      const a=i/count*TAU,r=teeth[i]*size*R.range(.89,1.11);
      rings.push(x+width*r*cos(a)+lean*drop,y-drop+R.gauss()*.19*size,z+depth*r*sin(a));
    }
  }
  geo.surface(ledges.length,count,rings,true,()=>[0,0],()=>[]);
}

function crystal(geo,R,x,y,z,h,r,lean) {
  const tip=R.range(-.41,.41);
  const row=[0,.57,.79,1].map(t=>new V(x+t*lean,y+t*h,z+tip*t));
  sweep(geo,row,t=>r*(t<.77?1-t*.37:.002),6,(t,u)=>[u,t],()=>[]);
}

function glaciers(scene,rock,ice){
  const geo=new Geo(), glass=new Geo(), R=Rand(4423);
  // A low saddle at takeoff, a pair of tall towers either side of the
  // descent, then a long open stretch across the cloud sea to the summit.
  for(const [s,d,top,w] of [[6,-15,-3,7],[14,26,-6,9],[50,32,1,7],[65,-26,-9,8],
    [94,-21,7,9],[123,36,-21,11],[162,-20,13,8],[170,22,10,8],[201,19,3,6],
    [239,-36,-13,9],[275,31,-5,9],[317,-28,6,9],[354,-34,-8,9],[383,20,-7,9],
    [408,34,-8,9],[424,-25,7,8],[448,19,4,7],[473,22,10,7],[492,-28,14,9],[516,-21,6,8],
    [542,28,-7,10],[579,-33,-8,9],[596,25,5,8],[617,-22,14,7],[630,24,16,8],[648,-26,7,9],
    [681,36,-14,8],[709,-21,-8,7],[723,25,-5,9],[755,-30,3,9],[768,20,-4,9]]){
    const p=at(s),a=heading(s);
    const x=p.x+d*cos(a),z=p.z-d*sin(a),y=p.y+top;
    crag(geo,R,x,y,z,w,w*.89,Math.sign(d)*.31);
    for(let i=0;i<12;i++){
      const u=R.gauss()*.43;
      crystal(glass,R,x+u*w,y-.61,z+R.gauss()*w*.39,R.range(1,6),R.range(.44,1.4),u*2);
    }
  }
  // The route dives twice between tall cliffs. Long prisms grow inwards
  // from either wall and stop well above the flight path.
  for(const s of [452,466,480,621,632,643]) {
    const p=at(s), a=heading(s);
    for(const side of [-1,1]) for(let i=0;i<6;i++) {
      const x=side*R.range(12,18), z=R.range(-5,5);
      crystal(glass,R,p.x+x*cos(a)+z*sin(a),p.y-16,p.z-x*sin(a)+z*cos(a),
        R.range(23,39),R.range(1.7,3.1),-side*R.range(1,6));
    }
  }
  scene.add(new T.Mesh(geo.build(),rock),new T.Mesh(glass.build(),ice));
}

// The snowman from the course picture. He stands on a small rock of his own beside the start and looks at the friends.
function snowman(scene,rock) {
  const parts=[], {PI}=Math;
  const add=(geometry,color,x,y,z)=>{
    const {r,g,b}=new T.Color(color), n=geometry.attributes.position.count;
    geometry.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n*3},(_,i)=>[r,g,b][i%3]),3));
    parts.push(geometry.translate(x,y,z));
  };
  add(new T.SphereGeometry(.62,28,20).scale(1,.93,1),'#eaf3ff',0,.5,0);
  add(new T.SphereGeometry(.45,28,20),'#f2f8ff',0,1.3,0);
  add(new T.TorusGeometry(.37,.12,10,28).rotateX(PI/2),'#e2203c',0,.96,0);
  add(new T.CapsuleGeometry(.11,.4,6,12).rotateZ(.12),'#e2203c',.27,.7,.5);
  add(new T.ConeGeometry(.09,.46,12).rotateX(PI/2+.12),'#ff7a10',0,1.27,.62);
  add(new T.TorusGeometry(.2,.028,8,16,PI*.7).rotateZ(PI*1.15).rotateX(-.12),'#2a1a20',0,1.25,.4);
  for(const u of [-1,1]) {
    add(new T.SphereGeometry(.075,14,10),'#2c1712',.17*u,1.42,.385);
    add(new T.SphereGeometry(.026,8,6),'#ffffff',.17*u+.025,1.45,.45);
    add(new T.CylinderGeometry(.026,.038,.75,7).rotateZ(-u*.95),'#6a4128',.82*u,.98,.05);
  }
  add(new T.CylinderGeometry(.52,.52,.07,28),'#4b1d74',0,1.68,-.02);
  add(new T.CylinderGeometry(.33,.33,.5,28),'#5a2488',0,1.95,-.02);
  add(new T.TorusGeometry(.335,.045,8,28).rotateX(PI/2),'#ffc21c',0,1.77,-.02);
  const man=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
  const geo=new Geo();
  for(const [s,side,size] of [[11,-4.1,1],[506,5.1,1.4],[653,-5.7,1.3],[718,4.7,1],[720,6.6,.72],[756,-4.5,1.24]]) {
    const a=heading(s), p=at(s), figure=man.clone();
    figure.position.set(p.x+side*cos(a),p.y-1.1*size,p.z-side*sin(a));
    figure.rotation.y=a-Math.sign(side)*.42;
    figure.scale.setScalar(size);
    crag(geo,Rand(s+8),figure.position.x,figure.position.y+.05,figure.position.z,1.75,1.6,Math.sign(side)*.12);
    scene.add(figure);
  }
  scene.add(new T.Mesh(geo.build(),rock));
}

function iceGate(group,{x,dir,s},rock,ice){
  const R=Rand(s), pillar=new Geo(), glass=new Geo();
  const side=Math.sign(x)||R.sign();
  if(x){
    crag(pillar,R,-.8*side,2.1,0,1.36,1.66,-side*.19);
    crag(pillar,R,7.92*side,.81,0,2.16,2.08,side*.19);
    for(let i=0;i<8;i++){
      const w=R.range(.36,.88);
      crystal(glass,R,-side*R.range(.24,1.63),1.8,R.range(-.9,.9),R.range(2,7),w,-side*R());
      crystal(glass,R,side*R.range(6.6,8.2),.4,R.range(-.9,.9),R.range(1,5),w,side*R());
    }
  }else if(dir==='Up'){
    crag(pillar,R,0,.49,0,5.63,1.73);
    for(const sign of [-1,1]) for(let i=0;i<8;i++)
      crystal(glass,R,sign*R.range(3.2,5.5),-.11,R.range(-1,1),R.range(1,4.7),R.range(.32,.93),sign*R());
  }else{
    for(const sign of [-1,1]) crag(pillar,R,sign*7.6,2.2,0,2.91,2.6,sign*.37);
    const arch=new T.CatmullRomCurve3([[-7,.2],[-4,1.26],[0,2],[4,1.26],[7,.2]].map(([x,y])=>new V(x,y,0)));
    sweep(glass,arch.getPoints(26),(t,a)=>.95+.13*sin(5*a+11*t),15,(t,u)=>[u,t],()=>[]);
    for(let i=0;i<42;i++){
      const x=R.range(-6,6);
      crystal(glass,R,x,1.4-x*x*.03,R.range(-.42,.42),-R.range(.3,abs(x)>3?2.45:.61),R.range(.09,.35),.12);
    }
  }
  group.add(new T.Mesh(pillar.build(),rock),new T.Mesh(glass.build(),ice));
}

function snowfall(scene,touch) {
  const count=touch?470:980, R=Rand(77);
  const points=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const particles=new T.BufferGeometry();
  particles.setAttribute('position',points);
  const material=new T.PointsMaterial({color:'#fffef5',size:.062,transparent:true,opacity:.88,toneMapped:false,depthWrite:false});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=1.-smoothstep(.16,.5,length(gl_PointCoord-.5));
      #include <opaque_fragment>`);
  };
  const snow=new T.Points(particles,material);
  snow.frustumCulled=false;
  scene.add(snow);
  const wrap=(v,n)=>v-n*Math.floor(v/n);
  return (time,eye)=>{
    // Wrap around the rider without attaching flakes to the moving camera.
    for(let i=0;i<count;i++) points.setXYZ(i,
      eye.x-16+wrap(i*15.61+.84*time-eye.x+.46*sin(i+time*.87),32),
      eye.y-12+wrap(i*19.317-1.42*time-eye.y,24),
      eye.z-34+wrap(i*11.37-eye.z+.32*time,39));
    points.needsUpdate=true;
  };
}

export async function snowPeaks({noise,tex,shared,touch,breathe}){
  const scene=new T.Scene();
  scene.fog=new T.FogExp2('#abcdf0',.0036);
  const sun=new T.DirectionalLight('#fff0cb',3.08);
  sun.position.set(.62,.68,-.43);
  const glow=new T.DirectionalLight('#ffedda',1.21);
  glow.position.set(-.37,.11,1);
  scene.add(sun,glow,new T.HemisphereLight('#cfebff','#6689db',1.91));
  const peaks=frost(tex.noise), rock=frost(tex.noise,{dust:.2}), ice=frost(tex.noise,{ice:true});
  await mountains(scene,noise,peaks,breathe);
  await breathe();
  glaciers(scene,rock,ice);
  snowman(scene,rock);
  await breathe();
  const dome=sky(scene,tex.noise), mist=cloudSea(scene,noise);
  const snow=snowfall(scene,touch);
  return {
    scene,eye:.79,
    obstacle:(group,gate)=>iceGate(group,gate,rock,ice),
    update(s,time,dt,camera){
      shared.uFogP.value.set(.004,.006,110,.48);
      shared.uFogCool.value.setRGB(.42,.68,1);
      dome.position.copy(camera.position);
      mist.position.x=12*sin(.045*time);
      snow(time,camera.position);
    }
  };
}
