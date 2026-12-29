import * as T from 'three';
import { Rand, TAU, clamp, curve, lerp, place, smooth } from '../valley-01/util.js';
import { length as midpoint } from './flight.js';
import { levels } from './levels.js';
import { fullLength as length, routes } from './routes.js';
import { clayWorld, garden, groundStrips, tone, tube, wild, workshop } from './reef/clay.js';
import { anemone, antlers, boulder, brain, cockle, conch, fan, kelp, pipes, shelves, starfish, stone, weed } from './reef/corals.js';
import { bluefish, clownfish, octopus, rosefish, sunfish, turtle, whale } from './reef/animals.js';
import { anchor, boat, chest, clam, flags, mast } from './reef/wreck.js';

const route=routes.reef, {at,heading,height,courseX,deep}=route;
const V=T.Vector3, {sin,cos,abs,floor,max,min,PI}=Math;
const turns=levels.find(l=>l.id==='reef').longTurns;
const rose='#dd3f6c', orange='#e2661f', sun='#e3a222', violet='#7447c4', lilac='#ae7cd8', red='#cf3a2a', mint='#1f9d80', aqua='#2a7fcc', lime='#93b535';

// Ripples in the sand: green and blue hold their slope, alpha the grain. The
// tile repeats every six metres.
async function seaTile(breathe) {
  const n=256, R=Rand(8), data=new Uint8Array(n*n*4);
  const wave=(u,v)=>sin(TAU*(12*v+.55*sin(TAU*u)+.28*sin(TAU*(2*u+v))+.18*sin(TAU*(3*u-2*v))));
  for(let i=0;i<n;i++) {
    if(i%64===0) await breathe();
    for(let j=0;j<n;j++) {
      const u=j/n, v=i/n;
      data.set([0,128+90*(wave(u+.004,v)-wave(u-.004,v)),128+90*(wave(u,v+.004)-wave(u,v-.004)),R.range(80,190)],(i*n+j)*4);
    }
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}

// Shafts of sunlight. Each one turns to face the eye and fades before it
// could fill the picture.
function shafts(scene,shared,spot) {
  const R=Rand(41), g=new T.PlaneGeometry(1,1).translate(0,.5,0), list=[];
  for(let s=-4;s<length+60;s+=R.range(11,19)) {
    const side=R.sign(), p=spot(s,side*R.range(4,17));
    list.push(new T.Matrix4().makeScale(R.range(2.2,5.5),R.range(19,27),1).setPosition(p.x,p.y-3.4,p.z));
  }
  const beams=new T.InstancedMesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{uTime:shared.uTime,uBeam:shared.uBeam},
    vertexShader:`
      uniform float uTime;
      varying vec2 vU;
      varying float vK;
      void main(){
        vec3 foot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz, eye=cameraPosition-foot;
        vec3 up=normalize(vec3(-.36,1.,-.16)), side=normalize(cross(up,eye));
        vec3 p=foot+up*position.y*instanceMatrix[1].y+side*position.x*instanceMatrix[0].x*(1.+.5*position.y);
        float id=float(gl_InstanceID), far=length(eye.xz);
        vU=vec2(position.x*2.,position.y);
        vK=(.55+.45*sin(uTime*.5+id*2.1))*smoothstep(4.,13.,far)*smoothstep(75.,30.,far);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 uBeam;
      varying vec2 vU;
      varying float vK;
      void main(){
        float side=1.-vU.x*vU.x, a=side*side*(.8+.2*sin(vU.x*8.))*smoothstep(.03,.6,vU.y)*smoothstep(1.,.72,vU.y);
        gl_FragColor=vec4(uBeam*a*vK*.075,1.);
        #include <colorspace_fragment>
      }`
  }),list.length);
  list.forEach((m,i)=>beams.setMatrixAt(i,m));
  beams.frustumCulled=false;
  beams.renderOrder=5;
  scene.add(beams);
}

// Bubbles rise around the riders, wherever they are.
function bubbles(scene,shared,count) {
  const R=Rand(12), g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:count*3},()=>R()),3));
  const points=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{uTime:shared.uTime,uSize:shared.uSize},
    vertexShader:`
      uniform float uTime,uSize;
      varying float vK;
      void main(){
        vec3 box=vec3(30.,17.,38.), low=cameraPosition-vec3(15.,8.,36.);
        float r=.04+.1*fract(position.x*91.7)*fract(position.z*57.3);
        vec3 p=position*box+vec3(.35*sin(uTime*1.7+position.z*40.),uTime*(.7+2.6*r),.2*sin(uTime*1.3+position.x*50.));
        p=low+mod(p-low,box);
        vec4 q=viewMatrix*vec4(p,1.);
        vK=smoothstep(1.6,4.,-q.z)*smoothstep(36.,24.,-q.z);
        gl_Position=projectionMatrix*q;
        gl_PointSize=uSize*r/-q.z;
      }`,
    fragmentShader:`
      varying float vK;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float d=length(q), rim=smoothstep(.5,.92,d)*smoothstep(1.,.93,d);
        float glint=smoothstep(.34,.12,length(q-vec2(-.36,-.4)))+.4*smoothstep(.22,.05,length(q-vec2(.4,.42)));
        gl_FragColor=vec4(vec3(.93,1.,1.),(rim*.62+glint*.95+.07*step(d,.95))*vK);
        #include <colorspace_fragment>
      }`
  }));
  points.frustumCulled=false;
  points.renderOrder=6;
  scene.add(points);
}

// A few shapes, many swimmers. Only shoals near the riders are drawn.
function shoals(scene,material,kinds,groups,spot) {
  const dummy=new T.Object3D(), up=new V(0,1,0);
  dummy.rotation.order='YXZ';
  const meshes=kinds.map(g=>{
    const m=new T.InstancedMesh(g,material,48);
    m.name='fish';
    m.frustumCulled=false;
    m.count=0;
    scene.add(m);
    return m;
  });
  const list=groups.map(([kind,n,s,x,y,rx,rz,size,pace=.35],k)=>{
    const R=Rand(k*31+5);
    return {kind,s,c:spot(s,x),y,a:heading(clamp(s,0,length)),rx,rz,pace,
      fish:Array.from({length:n},(_,i)=>({f:i/n*TAU*(pace>.3?.6:1)+R.gauss()*.12,r:R.range(.72,1.2),h:R.gauss()*.45*Math.sqrt(rx),size:size*R.range(.8,1.2),w:R()*TAU}))};
  });
  return (s,time)=>{
    for(const m of meshes) m.count=0;
    for(const {kind,s:home,c,y,a,rx,rz,pace,fish} of list) {
      if(home-s>78 || home-s<-8) continue;
      const m=meshes[kind], ca=cos(a), sa=sin(a);
      for(const {f,r,h,size,w} of fish) {
        if(m.count>=48) break;
        const t=f+time*pace, dir=Math.sign(pace), x=rx*r*cos(t), z=rz*r*sin(t), dx=-rx*sin(t)*dir, dz=rz*cos(t)*dir;
        dummy.position.set(c.x+x*ca+z*sa,c.y+y+h+.16*sin(time*1.1+w),c.z-x*sa+z*ca);
        dummy.rotation.set(.12*cos(time*1.1+w),a+Math.atan2(-dx,-dz),0);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        m.setMatrixAt(m.count++,dummy.matrix);
      }
    }
    for(const m of meshes) { m.visible=m.count>0; m.instanceMatrix.needsUpdate=true; }
  };
}

export async function coralReef({scene:valley,renderer,noise,tex,touch,breathe}) {
  const scene=new T.Scene(), R=Rand(2024), {spot,frame,shape,yaw}=workshop(scene,route,length);
  scene.background=new T.Color('#4fd2e2');
  // The riders and the star have three's own lights. All else has clay.js.
  const key=new T.DirectionalLight('#fff3d6',2.7);
  key.position.set(-.42,.86,.4);
  scene.add(key,new T.HemisphereLight('#c9f7ff','#ffe2b4',2.25));
  const world=clayWorld({
    tex,sun:[-.5,.8,.36],light:['#ffefc6',1.75],sky:['#86def0',.68],bounce:['#ecc892',.52],glow:['#ffffff',.2],
    high:['#86e6e8'],horizon:['#25b4cd'],low:['#0f7bb0'],fog:[.0165,8],
    uniforms:{uNet:{value:await seaTile(breathe)},uWater:{value:tex.water},uBeam:{value:new T.Color('#d9fff2')},uSize:{value:1}},
    glsl:`
      uniform sampler2D uNet,uWater;
      uniform vec3 uBeam;
      vec3 air(vec3 r){ return mix(mix(uHorizon,uHigh,smoothstep(0.,.42,r.y)),uLow,smoothstep(.02,-.5,r.y)); }
      float glimmer(vec3 p,vec3 n){
        vec2 q=p.xz+p.y*vec2(.31,-.22);
        float a=texture2D(uWater,q*.112+vec2(.014,.02)*uTime).a, b=texture2D(uWater,q*.157-vec2(.019,.011)*uTime+.37).a;
        return 2.3*min(a,b)*clamp(n.y+.3,0.,1.);
      }`
  });
  const {shared,clay,leaf,dome,bake}=world;
  await breathe();

  // Polyps on the corals. Limestone under crusts of pink and ochre algae, with
  // turf where the light falls.
  const coral=clay({gloss:.16,skin:{map:'uMoss',size:1.9,bump:1.5,dark:.5,light:1.3,hollow:.55}});
  const rock=clay({gloss:.05,surface:`
    vec4 q=texture2D(uNoise,vP.xz*.083+vP.y*vec2(.061,-.047));
    float crust=smoothstep(.46,.6,q.g), turf=smoothstep(.25,.85,N.y)*smoothstep(.45,.58,q.r);
    base=mix(base,mix(vec3(.5,.11,.27),vec3(.62,.25,.06),smoothstep(.42,.58,q.b))*(.6+.9*base.r),crust*.75);
    base=mix(base,vec3(.16,.21,.05),turf*.7);
    vec2 k=skin(uRock,vP*.42,1.7,N), m=skin(uMoss,vP*1.15,1.2,N);
    base*=mix(.62,1.45,k.x)*mix(.75,1.3,m.x); shade*=.62+.38*k.y;`});
  const wood=clay({gloss:.12,paint:.8,shine:60,skin:{map:'uBark',size:.8,bump:1.1,dark:.62,light:1.35,hollow:.4}});
  const shell=clay({gloss:.5,shine:50});
  const waving=clay({side:T.DoubleSide,gloss:.14,thin:.5,skin:{map:'uRock',size:1.6,bump:.7,dark:.65,light:1.3,hollow:.2},bend:`
    float k=p.y*p.y;
    p.x+=sin(uTime*1.25+m[3].x*.6+m[3].z*.4+p.y*1.4)*.07*k;
    p.z+=cos(uTime*1.05+m[3].z*.5+p.y*1.1)*.05*k;`});
  const tall=clay({side:T.DoubleSide,gloss:.14,thin:.5,skin:{map:'uRock',size:1.6,bump:.7,dark:.65,light:1.3,hollow:.2},bend:`
    p.x+=sin(uTime*.8+m[3].x+p.y*.45)*.07*p.y;
    p.z+=cos(uTime*.67+m[3].z+p.y*.4)*.05*p.y;`});
  const fingers=clay({gloss:.24,skin:{map:'uMoss',size:2.4,bump:.7,dark:.7,light:1.2,hollow:.35},bend:`
    float k=max(p.y-.35,0.);
    p.x+=sin(uTime*1.6+p.x*3.+m[3].x)*.2*k;
    p.z+=cos(uTime*1.3+p.z*3.+m[3].z)*.2*k;`});
  const sand=clay({gloss:.04,surface:`
    vec4 t=texture2D(uNet,vP.xz*.166), e=texture2D(uEarth,vP.xz*.57), q=texture2D(uNoise,vP.xz*.041);
    float close=1.-smoothstep(9.,42.,far), level=smoothstep(.74,.95,N.y);
    // Broken shell and coral lies in the grain, and dark silt in the hollows.
    float bits=smoothstep(.6,.76,e.a+.22*(q.r-.5));
    N=normalize(N+(vec3(t.g-.5,0.,t.b-.5)*1.5*level+vec3(e.g-.5,0.,e.b-.5)*1.3)*close);
    base*=(.7+.28*t.a+.3*e.r)*(.82+.36*q.b);
    base=mix(base,mix(vec3(.86,.78,.66),vec3(.62,.3,.25),smoothstep(.45,.62,q.a)),bits*.55);
    base=mix(base,vec3(.2,.19,.12),smoothstep(.52,.68,q.g)*.42);`});

  const {bed,plant,view}=garden(scene);
  const kinds={}, few={sides:5,steps:1,ends:1};
  for(const [name,make,material,look={},lite] of [
    ['antlersA',()=>antlers(3),coral,{},()=>antlers(3,few)],['antlersB',()=>antlers(8,{forks:[5,2]}),coral,{},()=>antlers(8,{forks:[5,2],...few})],['antlersC',()=>antlers(21,{forks:[3,3]}),coral,{},()=>antlers(21,{forks:[3,3],...few})],
    ['pipesA',()=>pipes(4),coral,{},()=>pipes(4,7)],['pipesB',()=>pipes(9),coral,{},()=>pipes(9,7)],['shelvesA',()=>shelves(6),coral,{},()=>shelves(6,15)],['shelvesB',()=>shelves(13),coral,{},()=>shelves(13,15)],
    ['fan',()=>fan(),coral,{},()=>fan(28)],['brain',()=>brain(noise),coral,{},()=>brain(noise,11,20)],['anemone',()=>anemone(),fingers,{},()=>anemone(18,{steps:2,sides:4,ends:1})],
    ['weedA',()=>weed(2),waving,{reach:70}],['weedB',()=>weed(5,6),waving,{reach:70}],['kelpA',()=>kelp(2),tall],['kelpB',()=>kelp(7),tall],
    ['star',()=>starfish(false),coral,{reach:45}],['smiler',()=>starfish(true),coral,{reach:45}],['cockle',cockle,shell,{reach:42}],['conch',conch,shell,{reach:42}],
    ['rockA',()=>boulder(noise,1,.32,26,40),rock,{},()=>boulder(noise,1,.32,12,18)],['rockB',()=>boulder(noise,3,.42,26,40),rock,{},()=>boulder(noise,3,.42,12,18)],
  ]) {
    const shape=make();
    shape.name=name;
    if(lite) await breathe();
    kinds[name]=bed(shape,material,{...look,lite:lite?.()});
    await breathe();
  }
  // Undergrowth of the valley, grown under water: meadows of eelgrass, ribbon
  // weed, feathery sea ferns and whips.
  for(const [name,from,reach,sway] of [['eelgrass','sedge',46,.16],['turf','grass',34,.12],['ribbon','tongue',42,.13],['plume','shuttlecock',60,.07],['frill','bracken',52,.07],['whip','horsetail',40,.1]]) {
    const source=valley.getObjectByName(from), shape=wild(source);
    shape.name=name;
    kinds[name]=bed(shape,leaf({map:source.material.map,reach,sway}),{reach,cast:false});
  }
  const rubble=wild(valley.getObjectByName('gravel'));
  rubble.name='rubble';
  kinds.rubble=bed(rubble,rock,{reach:36,cast:false});
  // Open sand beside the channel for animals on a visit: metres along, to the
  // right, and how wide. Only grass, shells and rubble lie there. The one at
  // 172 m is on the steep slope to the deep, for guests that float.
  const glades=[[27,5.4,2.2],[98,-5.6,2.4],[172,-5.6,2.4],[246,5.6,2.4],[324,-5.8,2.4]].map(([s,x,r])=>[spot(s,x),r]), lowly=new Set(['turf','eelgrass','rubble','star','smiler','cockle','conch']);
  const put=(name,x,z,size,color,{yaw:turn=R()*TAU,y=height(x,z)-.05*size,tall=size,normal=null}={})=>{
    if(!normal && !lowly.has(name) && glades.some(([p,r])=>Math.hypot(x-p.x,z-p.z)<r+.5*size)) return;
    kinds[name](place(x,y,z,turn,size,normal,normal?1:0,tall),color);
  };
  const any=name=>name==='antlers'?R.pick(['antlersA','antlersB','antlersC']):name==='pipes'?R.pick(['pipesA','pipesB']):name==='shelves'?R.pick(['shelvesA','shelvesB']):name;
  const palette=s=>s<104?[rose,orange,sun,violet,red,lilac]:s<186?[violet,lilac,aqua,rose,mint]:s<250?[orange,sun,red,mint,rose]:s<292?[sun,lime,orange,violet,rose]:
    s>410 && s<500?[sun,orange,red,mint]:s>=500 && s<600?[violet,aqua,lilac,mint]:s>=600 && s<712?[rose,red,lilac,sun]:[rose,sun,violet,orange,mint,lilac,red];

  // One tall coral, a few of other kinds leaning on it and a skirt of small ones.
  function bouquet(s,x,back,size,main=R.pick(['pipes','fan','antlers','shelves','antlers']),color) {
    const colors=palette(s), a=yaw(s), first=color??R.pick(colors);
    const near=(dx,dz)=>spot(s,x+dx*size,back+dz*size);
    let p=near(0,0);
    put(R.pick(['rockA','rockB']),p.x,p.z,size*.95,null,{y:height(p.x,p.z)-.3*size,tall:size*.55});
    put(any(main),p.x,p.z,size*R.range(1,1.25),first,{y:height(p.x,p.z)+.02*size,yaw:main==='fan'?a+R.gauss()*.6:R()*TAU});
    const side=R.sign();
    for(const [dx,dz,k] of [[side*.95,.35,.72],[-side*.9,.5,.6],[side*.2,.98,.5]]) {
      p=near(dx+R.gauss()*.12,dz+R.gauss()*.12);
      const kind=R.pick(['antlers','brain','shelves','pipes','brain','antlers','anemone'].filter(n=>n!==main));
      put(any(kind),p.x,p.z,size*k*R.range(.85,1.15),R.pick(colors.filter(c=>c!==first)));
    }
    for(let i=0;i<2;i++) { p=near(R.gauss()*1.2,-.7+R.gauss()*.4); put(R.pick(['weedA','weedB']),p.x,p.z,size*R.range(.75,1.2),R.pick(['#3fc65a','#8bd43c','#22b893'])); }
  }
  const clear=(s,room)=>turns.every(g=>abs(g.s-s)>room);

  // The choose screen looks down the trail from here, the celebration from
  // the far end. Both frames are arranged by hand.
  const arrange=(s,rows)=>{ for(const [name,x,back,size,color,turn] of rows) { const p=spot(s,x,back); put(any(name),p.x,p.z,size,color,{yaw:turn===undefined?R()*TAU:yaw(s)+turn}); } };
  bouquet(2,-7.2,-3.6,1.7,'pipes',violet);
  bouquet(2,7,-4.6,1.7,'fan',orange);
  bouquet(4,-10.5,-9,2.2,'antlers',rose);
  bouquet(4,11.5,-10,2.3,'shelves',mint);
  arrange(0,[['antlers',-4.9,-1.6,1.15,rose],['brain',-4.1,-4,.95,sun],['anemone',4.3,-2.3,1.05,rose],['antlers',5.7,-1.4,1.2,red],['brain',4.7,-6.4,.8,lilac],
    ['smiler',-2.1,-4.3,.62,orange,.3],['star',2.5,-7.2,.5,red],['cockle',1.5,-3.4,.55,'#ffb3c6',.4],['conch',-2.8,-7.6,.62,'#ffa56a'],['weedA',-3.6,-6.2,.8,'#3fc65a'],['weedB',3.6,-8.4,.9,'#8bd43c']]);
  for(let s=8;s<length-18;s+=R.range(5.4,8)) for(const side of [-1,1]) {
    const t=s+R.gauss()*1.5, trench=deep(-at(clamp(t,0,length)).z);
    if(clear(t,5) && !(side>0 && trench>.25)) bouquet(t,side*R.range(6.6,8.6),0,R.range(.85,1.35));
    if(R()<.85 && !(side>0 && trench>.1)) bouquet(t+3,side*R.range(11,16),0,R.range(1.4,2.2));
  }
  await breathe();
  // Small finds in the sand, and weed along the edges of the channel.
  for(let s=9;s<length+22;s+=R.range(1.5,3)) {
    if(deep(-at(clamp(s,0,length)).z)>.2) continue;
    const p=spot(s,R.sign()*R.range(.8,4.8)), k=R();
    if(k<.3) put(R()<.3?'smiler':'star',p.x,p.z,R.range(.3,.6),R.pick([orange,red,rose,violet,sun]));
    else if(k<.5) put('cockle',p.x,p.z,R.range(.35,.6),R.pick(['#ffb3c6','#ffd9a0','#d9c0ff']));
    else if(k<.62) put('conch',p.x,p.z,R.range(.4,.7),R.pick(['#ffa56a','#ff9ab0']));
    else if(k<.8) put(R.pick(['rockA','rockB']),p.x,p.z,R.range(.14,.42));
    const q=spot(s,R.sign()*R.range(4.6,6.2));
    if(clear(s,3)) put(R.pick(['weedA','weedB']),q.x,q.z,R.range(.6,1.1),R.pick(['#3fc65a','#8bd43c','#22b893','#e85fa8']));
  }
  // Meadows and rubble by turns, thickest at the foot of the corals.
  const greens=['#4f9a3a','#2f8a4c','#7fa838','#3f8f5e'], feathers=[orange,violet,rose,sun,'#c86ad0'];
  for(let s=-6;s<length+26;s+=.62) for(const side of [-1,1]) {
    const x=side*R.range(2.7,10.5), p=spot(s+R.gauss()*.4,x), wet=deep(-p.z);
    if(side>0 && wet>.15) continue;
    const lush=noise.n2(p.x*.11+5,p.z*.11), k=R(), edge=abs(x)>4.6;
    if(lush>.04 && edge) for(let i=0;i<3;i++) { const a=R()*TAU, r=R.range(.1,.7); put('eelgrass',p.x+r*cos(a),p.z+r*sin(a),R.range(1.3,2.6),R.pick(greens)); }
    else if(lush>.04) { put('turf',p.x,p.z,R.range(1,1.8),R.pick(greens)); if(k<.4) put('eelgrass',p.x+.3,p.z,R.range(.8,1.4),R.pick(greens)); }
    else if(k<.5) for(let i=0;i<3;i++) put('rubble',p.x+R.gauss()*.6,p.z+R.gauss()*.6,R.range(.05,.2),tone('#cbb594','#a98a86',R()),{y:height(p.x,p.z)});
    if(edge && k>.62) put(k>.8?'plume':'frill',p.x+.5,p.z,R.range(.8,1.7),R.pick(feathers));
    if(edge && k<.16) put('ribbon',p.x-.4,p.z,R.range(1.8,3.6),R.pick(['#5a8f2e','#8a3f6a','#3d8a63']));
    if(edge && k>.3 && k<.4) put('whip',p.x,p.z+.4,R.range(1.6,2.8),R.pick([sun,rose,'#e8d6b0']));
  }
  await breathe();
  // Pinnacles stand in the blue on both sides and give the water its depth.
  for(let s=-10;s<length+95;s+=R.range(9,15)) for(const side of [-1,1]) {
    const p=spot(s,side*R.range(25,50)), w=R.range(4,8), h=R.range(8,19), c=palette(clamp(s,0,length));
    put(R.pick(['rockA','rockB']),p.x,p.z,w,null,{y:height(p.x,p.z)-3,tall:h});
    for(let i=0;i<4;i++) { const a=i*1.7+s, r=w*R.range(.2,.75); put(any(R.pick(['antlers','shelves','fan','pipes'])),p.x+r*cos(a),p.z+r*sin(a),R.range(2,3.6),R.pick(c),{y:height(p.x,p.z)-3+h*.84*Math.sqrt(1-(r/w)**2)}); }
  }
  await breathe();

  // Corals settle on whatever a shape offers to the light.
  const v=new V(), n=new V(), turnTo=new T.Matrix3();
  function encrust(mesh,count,sizes,colors,keep,names=['antlers','brain','shelves','pipes','fan','anemone','antlers']) {
    const {position,normal}=mesh.geometry.attributes;
    mesh.updateWorldMatrix(true,false);
    turnTo.getNormalMatrix(mesh.matrixWorld);
    for(let tries=0,done=0;done<count && tries<count*60;tries++) {
      const i=floor(R()*position.count);
      v.fromBufferAttribute(position,i);
      n.fromBufferAttribute(normal,i);
      if(n.y<-.25 || !keep(v,n)) continue;
      const size=R.range(...sizes);
      n.applyMatrix3(turnTo).normalize();
      v.applyMatrix4(mesh.matrixWorld);
      if(v.y<height(v.x,v.z)-.2) continue;
      put(any(R.pick(names)),v.x,v.z,size,R.pick(colors),{y:v.y-n.y*.08*size,normal:n.clone().lerp(new V(0,1,0),.25).normalize()});
      done++;
    }
  }

  // The gate to the reef frames the riders on the choose screen.
  const gateway=shape(stone(tube([[-10.4,-5,0,1.7],[-9.8,-1.2,0,1.5],[-8.1,2.9,0,1.25],[-2.2,6,0,1.1],[4,5.3,0,1.05],[7.6,2.1,0,1.25],[8.8,-1.6,0,1.55],[9.3,-5,0,1.8]],'#fff',{steps:88,sides:36}),noise,.36,.5),rock,frame(17));
  encrust(gateway,34,[.6,1.2],[rose,orange,sun,violet,mint,lilac,red],(p,m)=>m.z>-.35 && (p.y>1.9?m.y>-.1:p.x<-9.4 || p.x>7.7));
  await breathe();

  const pillar=(x,top,r,foot=-6)=>tube([[x*1.15,foot,0,r*1.75],[x*1.04,-2.4,0,r*1.45],[x-.1,0,0,r],[x+.12,top-1.1,0,r*.92],[x,top,0,r*.72]],'#fff',{steps:34,sides:34});
  // Pearl beds and lost treasure. Reuse the detailed shapes at each site.
  const shellBed=clam(), treasure=chest(), iron=anchor();
  // What the riders fly around, in each opening's own frame.
  const build={
    38(g) {
      const tower=shape(stone(pillar(-1.35,3.4,1.25),noise,.26,.7),rock,g), side=shape(stone(pillar(7.2,.5,1.3),noise,.26,.7),rock,g);
      encrust(tower,20,[.5,.95],[violet,lilac,rose,sun],(p,m)=>p.y>-2 && p.x<-.35 && m.x<.35);
      encrust(tower,3,[.8,1],[orange,sun],(p,m)=>p.y>2.9 && p.x<-.9,['shelves']);
      encrust(side,11,[.5,.85],[orange,rose,mint],(p,m)=>p.y>-2 && p.y<.1 && p.x>6.5);
    },
    76:g=>low(g,[rose,orange,sun,violet,red]),
    114(g) {
      const ridge=shape(stone(tube([[-8,-1.7,0,1.9],[-5,-.7,.2,1.6],[-2.4,-1,0,1.35],[0,-1.05,0,1.3],[2.4,-1,0,1.35],[5,-.6,.2,1.6],[8,-1.6,0,1.9]],'#fff',{steps:44,sides:22}),noise,.22,.7),rock,g);
      encrust(ridge,20,[.42,.62],[sun,orange,rose,lilac],(p,m)=>abs(p.x)<3 && m.z>-.3,['brain','brain','antlers','anemone']);
      encrust(ridge,18,[.8,1.5],[violet,orange,rose,mint],(p,m)=>abs(p.x)>4 && m.y>.2);
    },
    152(g) {
      const spire=shape(stone(tube([[2.6,-16,0,3.4],[2,-8,0,2.6],[1.5,-2.4,0,1.7],[1.25,.6,0,1.15],[1.5,3.2,0,.95],[1.35,4.6,0,.6]],'#fff',{steps:60,sides:32}),noise,.3,.5),rock,g);
      encrust(spire,34,[.5,1.05],[violet,lilac,rose,aqua],(p,m)=>p.y>-7 && p.x>.75 && m.x>-.35);
    },
    async 192(g) {
      const wreck=shape(boat(),wood,g,-8.4,-1.7,1.4,-.5);
      wreck.rotation.z=.2;
      await breathe();
      shape(mast([-7.2,.35],[6.7,1.95]),wood,g,0,.12);
      // Two swags of pennants. Between them the passage stays open.
      shape(flags([-5.6,.62],[-1.3,1.12],4,[red,sun,aqua,mint]),cloth,g,0,-.12,.02);
      shape(flags([1.3,1.42],[5.6,1.92],4,[mint,rose,sun,aqua]),cloth,g,0,-.12,.02);
      const side=shape(stone(pillar(7,1.5,1.4),noise,.26,.7),rock,g);
      encrust(side,15,[.6,1.1],[orange,rose,mint,sun],(p,m)=>p.y>-2 && p.y<1.2 && p.x>6);
    },
    async 230(g) {
      const mound=shape(stone(tube([[-4.6,-3.4,0,1.2],[-2.4,-2.5,0,1.5],[0,-2.7,0,1.2],[1.1,-3.6,0,1]],'#fff',{steps:16,sides:22}),noise,.2,.7),rock,g);
      encrust(mound,9,[.4,.7],[rose,violet,mint],(p,m)=>m.z<-.1 || p.x<-3.2);
      await breathe();
      shape(treasure,wood,g,-1.35,-1.12,.15,.1,1.02);
      shape(iron,coral,g,7.2,-2.7,-.3,-.35,1.25).rotation.z=-.16;
    },
    268(g) {
      for(const [x,z,k] of [[.75,0,.9],[1.7,-.7,1],[1.3,.7,.8],[2.7,.3,.95],[3.6,-.5,1.05],[4.8,.4,.9],[5.9,-.3,1],[-6.3,.2,.95],[-7.2,-.6,1.05],[-7.6,.7,.85]]) {
        const p=v.set(x,0,z).applyMatrix4(g.matrixWorld);
        put(R.pick(['kelpA','kelpB']),p.x,p.z,k,R.pick(['#9fc22e','#c7c832','#6fb63a']));
      }
      const foot=shape(stone(tube([[.6,-3.2,0,.8],[2.6,-2.5,0,1.35],[5,-2.6,0,1.2],[6.6,-3.4,0,1]],'#fff',{steps:18,sides:22}),noise,.2,.7),rock,g);
      encrust(foot,14,[.5,.95],[sun,orange,violet,rose],(p,m)=>p.x>1.2);
    },
    306(g) {
      shape(shellBed,shiny,g,0,-2.75,-.3,0,1.05);
      for(const s of [-1,1]) {
        const side=shape(stone(tube([[s*3.6,-2.6,-.2,.9],[s*5.4,-1.7,0,1.35],[s*7.6,-1.6,0,1.6]],'#fff',{steps:14,sides:22}),noise,.22,.7),rock,g);
        encrust(side,12,[.6,1.15],[rose,sun,mint,orange],(p,m)=>abs(p.x)>4 && m.y>.1);
      }
    },
    346:g=>low(g,[sun,mint,rose,violet,orange,lilac]),
    400(g) {
      for(const x of [-4,0,4]) shape(shellBed,shiny,g,x,-2.65,-abs(x)*.24,-x*.09,x?.99:.74);
    },
    445(g) {
      for(const x of [-6.6,1]) {
        const rockFace=shape(stone(pillar(x,5.6,1.12),noise,.2,.6),rock,g);
        encrust(rockFace,28,[.8,1.4],[sun,orange,red],(p,m)=>Math.sign(x)*m.x>.2 || p.y>4,['fan','shelves']);
      }
    },
    488:g=>low(g,[aqua,mint,lilac,violet]),
    528(g) {
      // The ledge drops away to the right, exposing the whale below.
      const ledge=shape(stone(tube([[-9,-6,0,3],[-7,-1,0,2.3],[-3,1,0,1.7],[-1.65,4.4,0,1.36],[-2,7,0,.7]],'#fff',{steps:40,sides:24}),noise,.23,.5),rock,g);
      encrust(ledge,32,[.7,1.5],[aqua,violet,lilac],(p,m)=>p.x<-3 || m.x<0,['pipes','antlers']);
    },
    565(g) {
      const ridge=shape(stone(tube([[-9,-4,0,2],[-5,0,0,1.55],[0,-1.3,0,1.3],[6,-4,0,2.3],[7,-14,0,2]],'#fff',{steps:40,sides:24}),noise,.21,.65),rock,g);
      encrust(ridge,32,[.55,1.35],[aqua,violet,rose],(p,m)=>abs(p.x)>3 && m.y>.15);
      shape(iron,coral,g,-.2,-.12,.5,0,.42).rotation.z=1.28;
    },
    610(g) {
      shape(iron,coral,g,-1,-2.8,0,.05,1.85).rotation.z=.15;
      shape(treasure,wood,g,7,-2.6,.6,-.5,1.1);
    },
    655(g) {
      // A low flag deck at the edge of the kelp forest.
      shape(mast([-7,1.72],[7,1.39]),wood,g);
      for(const side of [-1,1]) {
        shape(flags([side*1.9,1.46],[side*6.7,1.46],6,[aqua,sun,mint,rose]),cloth,g);
        const post=shape(stone(pillar(side*6.8,2.3,1.24),noise,.21,.58),rock,g);
        encrust(post,15,[.55,1],[orange,rose,sun],(p,m)=>m.y>.5 || abs(p.x)>6.6);
      }
    },
    697(g) {
      shape(shellBed,shiny,g,1.9,-2.6,0,-.42,1.28);
      for(const x of [-8,-6.8,5,6.6,7.8]) {
        const p=spot(697,x);
        put('kelpA',p.x,p.z,1.3,lime);
      }
    },
    739(g) {
      for(const x of [-4.7,0,4.7]) shape(treasure,wood,g,x,-2.55,-abs(x)*.2,-x*.11,x?1.5:.94);
    }
  };
  async function low(g,colors) {
    const arch=shape(stone(tube([[-7.2,-6,0,1.7],[-6.1,-1.6,0,1.45],[-3.9,1.25,0,1.15],[0,2.25,0,1.05],[3.9,1.35,0,1.15],[6.2,-1.5,0,1.45],[7.2,-6,0,1.7]],'#fff',{steps:76,sides:34}),noise,.26,.55),rock,g);
    await breathe();
    encrust(arch,34,[.5,1],colors,(p,m)=>m.z>-.4 && (abs(p.x)<4?m.y>.25:p.x*m.x>0 && p.y>-2.4));
    encrust(arch,10,[.8,1.2],colors,(p,m)=>abs(p.x)<4.4 && m.y>.75,['fan','shelves','antlers','pipes']);
  }
  const cloth=clay({side:T.DoubleSide,gloss:.2,bend:'p.z+=sin(uTime*2.6+p.x*2.+p.y*3.)*.16*smoothstep(0.,.8,fract(id)+abs(p.y-1.3)*.5);'});
  const shiny=clay({gloss:.6,shine:60});
  const stands=new Map();
  for(const gate of turns) {
    const g=frame(gate.s);
    await build[gate.s](g);
    stands.set(gate.s,g);
    await breathe();
  }

  // The far end opens into a round, bright garden.
  bouquet(length,-8.6,-7,2,'pipes',violet);
  bouquet(length,8.8,-6.5,2,'fan',rose);
  bouquet(length,-13,-15,2.8,'shelves',orange);
  bouquet(length,13.5,-14,2.8,'antlers',sun);
  bouquet(length,-19,-24,3.4,'fan',lilac);
  bouquet(length,20,-25,3.6,'pipes',mint);
  arrange(length,[['antlers',-5.1,-3,1.2,sun],['brain',-4.4,-6.4,1,rose],['anemone',4.6,-3.2,1.1,lilac],['antlers',5.9,-2.2,1.2,orange],['smiler',2.2,-4.6,.62,sun,-.2],['star',-2.4,-6.4,.55,violet],['cockle',-1.4,-3.4,.55,'#ffd9a0',.3],['weedA',-3.8,-9,1,'#3fc65a'],['weedB',4.2,-8.6,1,'#8bd43c']]);
  for(let i=0;i<9;i++) { const a=-1.15+i*.29, r=R.range(27,34), p=spot(length,r*sin(a),-r*cos(a)-4); if(abs(a)>.3) put(R.pick(['rockA','rockB']),p.x,p.z,R.range(4,6),null,{y:height(p.x,p.z)-2,tall:R.range(7,12)}); }

  await breathe();
  await plant(breathe);
  await breathe();
  const strips=await groundStrips(route,[-85,-60,-44,-34,-27,-22,-18,-15,-12.5,-10.5,-9,-7.5,-6.2,-5,-3.8,-2.6,-1.3,0,1.3,2.6,3.8,5,6.2,7.5,9,10.5,12.5,15,18,22,27,34,44,60,85],[34,-870],1.25,sand,
    (x,y,z,d)=>tone(tone('#cfa673','#ecd2a2',.5+.9*noise.n2(x*.13,z*.13)),'#a98f86',smooth(6,22,abs(d))*(.55+.4*noise.n2(x*.05+3,z*.05))),breathe);
  scene.add(...strips);
  await breathe();
  shafts(scene,shared,spot);
  bubbles(scene,shared,touch?90:150);
  const back=dome(`
    // The sun through the surface, and its rays turning slowly.
    vec3 s=normalize(vec3(-.42,.62,-1.)), x=normalize(cross(s,vec3(0.,1.,0.))), y=cross(x,s);
    float d=max(dot(r,s),0.), a=atan(dot(r,x),dot(r,y));
    float rays=(.5+.5*sin(a*23.+uTime*.21+2.*sin(a*7.-uTime*.13)))*(.5+.5*sin(a*11.-uTime*.17));
    c+=uBeam*(pow(d,4.)*.34*rays+pow(d,16.)*.42);`);
  scene.add(back);

  const swimming=clay({gloss:.6,shine:60,bend:'p.x+=sin(uTime*9.+id*1.7-p.z*4.)*.15*smoothstep(-.25,.6,p.z);'});
  const fish=shoals(scene,swimming,[clownfish(),bluefish(),sunfish(),rosefish()],[
    // kind, how many, metres along, right, up, half width, half depth, size, pace
    [0,3,2,4.6,-.7,.9,.8,.62,.5],[2,9,12,-9,2.2,3,3.4,.62],[1,8,24,9.5,1.5,2.4,3,.66,-.4],[0,5,31,-6.4,.4,1.4,1.6,.7],
    [3,8,50,8,1.4,2.4,3.4,.7],[0,7,61,-7.4,1.2,2,3,.75,-.4],[2,9,84,8.4,1.8,2.6,3,.66],[1,9,97,-8.5,2,2.6,3.6,.7],
    [2,10,128,9,.6,3.4,4.4,.75,-.3],[3,8,146,-9.6,2.2,2,4,.7],[0,8,168,7.4,.4,2.6,4,.8],[1,10,180,9,2.4,3,4,.7],
    [2,8,204,8.4,1.6,2.4,3.4,.7],[0,6,222,-7.6,1,1.8,2.6,.75,-.4],[1,8,246,8.4,1.4,2.4,3.4,.7],[3,9,258,-8.2,1.8,2.2,3,.7],[2,9,282,8.2,2,2.6,3.4,.7],
    [0,8,297,-8.8,1.6,2.2,3,.75],[1,9,322,8.8,1.7,2.6,3.6,.7],[3,9,334,-8.6,2,2.2,3.2,.7],[2,10,362,9,2.4,3,3.4,.7,-.3],
    [0,7,394,6.6,1.5,2.4,2,.8],[3,8,399,-3,5.4,5,2.4,.75,-.3],[1,12,419,-6,2,2.5,4,.65],[2,12,439,7.2,2.8,2,3,.76],
    [3,9,466,-7.4,1.3,3,4,.7],[0,9,483,7.5,1,2.6,4,.76],[1,15,513,10,-1,3.5,5,.84,-.35],[2,16,544,8,1.5,4,5,.72],
    [0,12,563,-8,3,2.6,3,.8],[1,14,589,8,2.4,3,4,.74],[3,9,613,-7,1.6,3,4,.76],[2,9,643,8,2.8,3,4,.8,-.4],
    [1,9,666,-7,2.4,2.6,3,.7],[3,10,690,8,2,3,5,.72],[0,8,716,-6,1.1,2.2,3,.7],[2,10,735,8.4,2.6,3.2,3.4,.7],
    [0,7,length+9,6.6,1.5,2.4,2,.8],[3,8,length+15,-3,5.4,5,2.4,.75,-.3],[2,10,length+22,11,4,3.4,3,.8]],spot);
  await breathe();

  const flap=clay({gloss:.5,shine:55,bend:'float k=max(abs(p.x)-.5,0.); p.y+=sin(uTime*2.3+.9*p.z)*k*.62; p.z+=cos(uTime*2.3)*k*.16;'});
  const friend=new T.Mesh(turtle(),flap);
  // So big that it shows through more water than anything else.
  const glide=clay({gloss:.5,shine:50,surface:'far*=.55;',bend:`
    float k=smoothstep(.2,6.8,p.z), q=max(abs(p.x)-2.1,0.)*(1.-k);
    p.y+=sin(uTime*1.15)*k*k*1.3+sin(uTime*1.15+1.2)*q*.24;
    p.x+=sin(uTime*.5)*k*.4;`});
  await breathe();
  const giant=new T.Mesh(whale(),glide);
  await breathe();
  const shy=new T.Mesh(octopus(),shiny);
  friend.name='turtle'; giant.name='whale'; shy.name='octopus';
  friend.rotation.order=giant.rotation.order='YXZ';
  friend.frustumCulled=giant.frustumCulled=false;
  scene.add(friend,giant,shy);
  const deck=stands.get(192);
  shy.position.set(-6.7,-.28,-.1).applyMatrix4(deck.matrixWorld);

  await bake(renderer,scene,[-46,46],[-17,15],[30,-810],touch?[1024,4096]:[1536,4096],breathe);

  // Where the turtle swims: beside the trail, above it and ahead of the mat.
  // It rounds the first tower on the far side and rises over the first arch.
  const turtleX=curve([[0,-2.7],[10,-2.2],[20,-3.3],[31,-5.2],[42,-5],[54,-3.8],[64,-4.1],[78,-8],[94,-17],[330,15],[350,4.8],[midpoint,3.9],[407,6],[437,12],[472,17],[687,-14],[724,-4],[length,-3.8]]);
  const turtleY=curve([[0,1.15],[10,1.6],[20,1.9],[31,2.5],[42,1.7],[54,1.7],[62,3],[70,4.4],[78,5],[94,7],[330,6],[350,2.6],[midpoint,2.3],[430,5],[455,8],[680,6],[730,3],[length,2.4]]);
  const turtleZ=curve([[0,7],[30,6.8],[64,6.4],[94,13],[330,15],[350,9.5],[midpoint,8.2],[428,13],[690,12],[length,8.2]]);
  function swim(o,s,ahead,x,y) {
    const p=spot(s+ahead,x);
    o.position.set(p.x,p.y+y,p.z);
    return yaw(s+ahead);
  }
  return {
    scene, eye:1.15,
    obstacle(group,gate) {
      const g=stands.get(gate.s);
      if(g.children.length) group.add(...g.children);
      scene.remove(g);
    },
    update(s,time,dt,camera,finish=length) {
      const mat=scene.getObjectByName('Ellie')?.parent;
      shared.uTime.value=time;
      shared.uSize.value=renderer.domElement.height/Math.tan(camera.fov*PI/360);
      if(mat) shared.uRide.value.set(mat.position.x,mat.position.y,mat.position.z,mat.rotation.y);
      back.position.copy(camera.position);
      // The water turns a deeper blue along the wall and clears toward the end.
      const blue=smooth(112,140,s)*(1-smooth(176,214,s))+smooth(462,515,s)*(1-smooth(566,623,s));
      const green=smooth(236,258,s)*(1-smooth(280,304,s))+smooth(624,658,s)*(1-smooth(704,736,s));
      shared.uHorizon.value.copy(tone(tone('#25b4cd','#1c8fd6',blue),'#2fbf9f',green*.7));
      shared.uHigh.value.copy(tone(tone('#86e6e8','#5cc8f0',blue),'#a9ecb4',green*.6));
      shared.uLow.value.copy(tone('#0f7bb0','#0c4f9c',blue));
      view(camera.position);
      fish(s,time);

      friend.visible=s<96 || (s>328 && s<455) || s>680;
      if(friend.visible) {
        const x=turtleX(s), slow=.35*sin(time*.42), a=swim(friend,s,turtleZ(s)+slow,x+.3*sin(time*.61),turtleY(s)+.18*sin(time*.9));
        const veer=clamp((turtleX(s+3)-x)*-.24,-.9,.9), greet=s<8?1-s/8:smooth(finish-22,finish-4,s);
        friend.rotation.set(.07*sin(time*.9+1.4)+clamp((turtleY(s+3)-turtleY(s))*.14,-.4,.4),a+veer+greet*(x>0?2.35:-2.35),-.12*sin(time*.61)+veer*.5);
      }
      const pass=smooth(108,206,s), home=smooth(finish-62,finish-6,s);
      giant.visible=s<64 || (s>108 && s<206) || (s>452 && s<602) || s>finish-62;
      if(giant.visible) {
        const drift=1.1*sin(time*.21), nod=.35*sin(time*.5);
        let turn;
        if(s<64) turn=swim(giant,s,47+s*.55+drift,lerp(10.4,-9,s/64),lerp(3.9,8.6,s/64)+nod)+.95;
        else if(s<206) turn=swim(giant,s,lerp(58,-17,(s-108)/98)+drift,13.5-2.4*sin(pass*PI),lerp(3.4,-1.8,smooth(0,.6,pass))+nod)+.12;
        else if(s>452 && s<602) {
          const dive=smooth(452,602,s);
          turn=swim(giant,s,lerp(72,-30,dive)+drift,12.5,5-8*sin(PI*dive)+nod)+PI-.2;
        } else turn=swim(giant,s,lerp(46,23,home)+drift*.4,lerp(-30,-6.2,home),lerp(8,2.6,home)+nod)+PI-lerp(1.6,.55,home);
        giant.rotation.set(.05*sin(time*.5+1),turn,.05*sin(time*.37));
      }
      shy.visible=abs(s-190)<70;
      if(shy.visible) {
        shy.rotation.set(0,heading(192)+PI-.5+.3*sin(time*.5),.08*sin(time*1.3));
        shy.position.y=deck.position.y-.32+.14*sin(time*1.1);
      }
    }
  };
}
