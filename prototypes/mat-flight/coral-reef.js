import * as T from 'three';
import { Rand, TAU, clamp, curve, lerp, place, smooth } from '../valley-01/util.js';
import { length } from './flight.js';
import { levels } from './levels.js';
import { routes } from './routes.js';
import { clayWorld, garden, groundStrips, tone, tube, workshop } from './reef/clay.js';
import { anemone, antlers, boulder, brain, cockle, conch, fan, kelp, pipes, shelves, starfish, stone, weed } from './reef/corals.js';
import { bluefish, clownfish, octopus, rosefish, sunfish, turtle, whale } from './reef/animals.js';
import { anchor, boat, chest, clam, flags, mast } from './reef/wreck.js';

const route=routes.reef, {at,heading,height,courseX,deep}=route;
const V=T.Vector3, {sin,cos,abs,floor,max,min,PI}=Math;
const turns=levels.find(l=>l.id==='reef').turns;
const rose='#ff3f88', orange='#ff7d22', sun='#ffc420', violet='#8f4ff2', lilac='#c884ff', red='#ff4b40', mint='#1fd0a6', aqua='#2f9fff', lime='#8fdc3a';

// Red is the net of light on the sea floor, green and blue the slope of the
// ripples in the sand, alpha its grain. The tile repeats every six metres.
function seaTile() {
  const n=256, cells=6, R=Rand(8), data=new Uint8Array(n*n*4);
  const seeds=Array.from({length:cells*cells},()=>[R.range(.12,.88),R.range(.12,.88)]);
  const wave=(u,v)=>sin(TAU*(12*v+.55*sin(TAU*u)+.28*sin(TAU*(2*u+v))+.18*sin(TAU*(3*u-2*v))));
  for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
    const u=j/n, v=i/n, x=u*cells+.3*sin(TAU*(v*2+.2)), y=v*cells+.3*sin(TAU*u*2);
    const cx=floor(x), cy=floor(y);
    let one=9, two=9;
    for(let a=-1;a<2;a++) for(let b=-1;b<2;b++) {
      const [sx,sy]=seeds[(cy+a+cells)%cells*cells+(cx+b+cells)%cells];
      const d=Math.hypot(cx+b+sx-x,cy+a+sy-y);
      if(d<one) { two=one; one=d; } else if(d<two) two=d;
    }
    data.set([255*(1-smooth(0,.34,two-one))**1.5,128+90*(wave(u+.004,v)-wave(u-.004,v)),
      128+90*(wave(u,v+.004)-wave(u,v-.004)),R.range(80,190)],(i*n+j)*4);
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
        gl_FragColor=vec4(uBeam*a*vK*.14,1.);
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

export async function coralReef({renderer,noise,touch,breathe}) {
  const scene=new T.Scene(), R=Rand(2024), {spot,frame,shape,yaw}=workshop(scene,route,length);
  scene.background=new T.Color('#4fd2e2');
  // The riders and the ring have three's own lights. All else is clay.
  const key=new T.DirectionalLight('#fff3d6',2.7);
  key.position.set(-.42,.86,.4);
  scene.add(key,new T.HemisphereLight('#c9f7ff','#ffe2b4',2.25));
  const world=clayWorld({
    sun:[-.42,.86,.4],light:['#fff0cc',.94],sky:['#8feaff',.62],bounce:['#ffd9a0',.5],glow:['#ffffff',.3],
    high:['#b2f7f0'],horizon:['#4fd6e4'],low:['#22a4d2'],fog:[.0165,9],
    uniforms:{uNet:{value:seaTile()},uBeam:{value:new T.Color('#d9fff2')},uSize:{value:1}},
    glsl:`
      uniform sampler2D uNet;
      uniform vec3 uBeam;
      vec3 air(vec3 r){ return mix(mix(uHorizon,uHigh,smoothstep(0.,.42,r.y)),uLow,smoothstep(.02,-.5,r.y)); }
      float glimmer(vec3 p,vec3 n){
        vec2 q=p.xz+p.y*vec2(.31,-.22);
        float a=texture2D(uNet,q*.092+vec2(.012,.017)*uTime).r, b=texture2D(uNet,q*.121-vec2(.016,.009)*uTime+.37).r;
        return 1.7*min(a,b)*clamp(n.y+.3,0.,1.);
      }`
  });
  const {shared,clay,dome,bake}=world;
  await breathe();

  const coral=clay({gloss:.34}), rock=clay({gloss:.14,surface:`
    // Little round polyps in bright colours dot the stone.
    vec3 q=vP*1.35, i=floor(q), k=fract(sin(vec3(dot(i,vec3(12.7,31.1,74.7)),dot(i,vec3(26.9,18.3,24.6)),dot(i,vec3(11.3,27.1,12.4))))*4375.85);
    float d=length(fract(q)-.5-(k-.5)*.42), size=.12+.2*k.z, dot1=smoothstep(size,size-.05,d)*step(.6,k.x)*(1.-smoothstep(24.,48.,far));
    vec3 paint=k.y<.3?vec3(1.,.28,.5):k.y<.55?vec3(1.,.55,.16):k.y<.8?vec3(.98,.86,.6):vec3(.2,.78,.72);
    base=mix(base,paint*(.82+.3*smoothstep(size,0.,d)),dot1*.8);`}), wood=clay({gloss:.2,paint:.95,shine:70});
  const waving=clay({side:T.DoubleSide,gloss:.25,bend:`
    float k=p.y*p.y;
    p.x+=sin(uTime*1.25+m[3].x*.6+m[3].z*.4+p.y*1.4)*.07*k;
    p.z+=cos(uTime*1.05+m[3].z*.5+p.y*1.1)*.05*k;`});
  const tall=clay({side:T.DoubleSide,gloss:.25,bend:`
    p.x+=sin(uTime*.8+m[3].x+p.y*.45)*.07*p.y;
    p.z+=cos(uTime*.67+m[3].z+p.y*.4)*.05*p.y;`});
  const fingers=clay({gloss:.4,bend:`
    float k=max(p.y-.35,0.);
    p.x+=sin(uTime*1.6+p.x*3.+m[3].x)*.2*k;
    p.z+=cos(uTime*1.3+p.z*3.+m[3].z)*.2*k;`});
  const sand=clay({gloss:.05,surface:`
    vec4 t=texture2D(uNet,vP.xz*.166);
    float near=1.-smoothstep(9.,42.,far);
    N=normalize(N+vec3(t.g-.5,0.,t.b-.5)*1.1*near);
    base*=.9+.2*t.a;`});

  const {bed,plant,view}=garden(scene);
  const kinds={}, few={sides:5,steps:1,ends:1};
  for(const [name,make,material,look={},lite] of [
    ['antlersA',()=>antlers(3),coral,{},()=>antlers(3,few)],['antlersB',()=>antlers(8,{forks:[5,2]}),coral,{},()=>antlers(8,{forks:[5,2],...few})],['antlersC',()=>antlers(21,{forks:[3,3]}),coral,{},()=>antlers(21,{forks:[3,3],...few})],
    ['pipesA',()=>pipes(4),coral,{},()=>pipes(4,7)],['pipesB',()=>pipes(9),coral,{},()=>pipes(9,7)],['shelvesA',()=>shelves(6),coral,{},()=>shelves(6,15)],['shelvesB',()=>shelves(13),coral,{},()=>shelves(13,15)],
    ['fan',()=>fan(),coral,{},()=>fan(28)],['brain',()=>brain(noise),coral,{},()=>brain(noise,11,20)],['anemone',()=>anemone(),fingers,{},()=>anemone(18,{steps:2,sides:4,ends:1})],
    ['weedA',()=>weed(2),waving,{reach:70}],['weedB',()=>weed(5,6),waving,{reach:70}],['kelpA',()=>kelp(2),tall],['kelpB',()=>kelp(7),tall],
    ['star',()=>starfish(false),coral,{reach:45}],['smiler',()=>starfish(true),coral,{reach:45}],['cockle',cockle,coral,{reach:42}],['conch',conch,coral,{reach:42}],
    ['rockA',()=>boulder(noise,1,.32,26,40),rock,{},()=>boulder(noise,1,.32,12,18)],['rockB',()=>boulder(noise,3,.42,26,40),rock,{},()=>boulder(noise,3,.42,12,18)],
  ]) {
    const shape=make();
    shape.name=name;
    kinds[name]=bed(shape,material,{...look,lite:lite?.()});
    await breathe();
  }
  const put=(name,x,z,size,color,{yaw:turn=R()*TAU,y=height(x,z)-.05*size,tall=size,normal=null}={})=>
    kinds[name](place(x,y,z,turn,size,normal,normal?1:0,tall),color);
  const any=name=>name==='antlers'?R.pick(['antlersA','antlersB','antlersC']):name==='pipes'?R.pick(['pipesA','pipesB']):name==='shelves'?R.pick(['shelvesA','shelvesB']):name;
  const palette=s=>s<104?[rose,orange,sun,violet,red,lilac]:s<186?[violet,lilac,aqua,rose,mint]:s<250?[orange,sun,red,mint,rose]:s<292?[sun,lime,orange,violet,rose]:[rose,sun,violet,orange,mint,lilac,red];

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
  const gateway=shape(stone(tube([[-7,-5,0,1.7],[-6.4,-1.2,0,1.5],[-5,2.6,0,1.25],[-1,5.1,0,1.1],[3.2,4.6,0,1.05],[5.9,1.9,0,1.25],[6.9,-1.6,0,1.55],[7.4,-5,0,1.8]],'#fff',{steps:80,sides:36}),noise,.36,.5),rock,frame(17));
  encrust(gateway,46,[.55,1.15],[rose,orange,sun,violet,mint,lilac,red],(p,m)=>m.z>-.35 && (p.y>1.5?m.y>-.1:abs(p.x)>5.9));
  await breathe();

  const pillar=(x,top,r,foot=-6)=>tube([[x*1.15,foot,0,r*1.75],[x*1.04,-2.4,0,r*1.45],[x-.1,0,0,r],[x+.12,top-1.1,0,r*.92],[x,top,0,r*.72]],'#fff',{steps:34,sides:34});
  // What the riders fly around, in each ring's own frame.
  const build={
    38(g) {
      const tower=shape(stone(pillar(-1.35,3.4,1.25),noise,.26,.7),rock,g), side=shape(stone(pillar(7.2,1.4,1.3),noise,.26,.7),rock,g);
      encrust(tower,24,[.5,.95],[violet,lilac,rose,sun],(p,m)=>p.y>-2 && p.x<-.35 && m.x<.35);
      encrust(tower,3,[.8,1],[orange,sun],(p,m)=>p.y>2.9 && p.x<-.9,['shelves']);
      encrust(side,15,[.6,1.05],[orange,rose,mint],(p,m)=>p.y>-2 && p.x>6.5);
    },
    76(g) { low(g,[rose,orange,sun,violet,red]); },
    114(g) {
      const ridge=shape(stone(tube([[-8,-1.7,0,1.9],[-5,-.7,.2,1.6],[-2.4,-1,0,1.35],[0,-1.05,0,1.3],[2.4,-1,0,1.35],[5,-.6,.2,1.6],[8,-1.6,0,1.9]],'#fff',{steps:44,sides:22}),noise,.22,.7),rock,g);
      encrust(ridge,20,[.42,.62],[sun,orange,rose,lilac],(p,m)=>abs(p.x)<3 && m.z>-.3,['brain','brain','antlers','anemone']);
      encrust(ridge,18,[.8,1.5],[violet,orange,rose,mint],(p,m)=>abs(p.x)>4 && m.y>.2);
    },
    152(g) {
      const spire=shape(stone(tube([[2.6,-16,0,3.4],[2,-8,0,2.6],[1.5,-2.4,0,1.7],[1.25,.6,0,1.15],[1.5,3.2,0,.95],[1.35,4.6,0,.6]],'#fff',{steps:60,sides:32}),noise,.3,.5),rock,g);
      encrust(spire,34,[.5,1.05],[violet,lilac,rose,aqua],(p,m)=>p.y>-7 && p.x>.75 && m.x>-.35);
    },
    192(g) {
      const wreck=shape(boat(),wood,g,-8.4,-1.7,1.4,-.5);
      wreck.rotation.z=.2;
      shape(mast([-7.2,.35],[6.7,1.95]),wood,g,0,.12);
      // Two swags of pennants. Between them the ring stays open.
      shape(flags([-5.6,.62],[-1.3,1.12],4,[red,sun,aqua,mint]),cloth,g,0,-.12,.02);
      shape(flags([1.3,1.42],[5.6,1.92],4,[mint,rose,sun,aqua]),cloth,g,0,-.12,.02);
      const side=shape(stone(pillar(7,1.5,1.4),noise,.26,.7),rock,g);
      encrust(side,15,[.6,1.1],[orange,rose,mint,sun],(p,m)=>p.y>-2 && p.y<1.2 && p.x>6);
    },
    230(g) {
      const mound=shape(stone(tube([[-4.6,-3.4,0,1.2],[-2.4,-2.5,0,1.5],[0,-2.7,0,1.2],[1.1,-3.6,0,1]],'#fff',{steps:16,sides:22}),noise,.2,.7),rock,g);
      encrust(mound,9,[.4,.7],[rose,violet,mint],(p,m)=>m.z<-.1 || p.x<-3.2);
      shape(chest(),wood,g,-1.35,-1.12,.15,.1,1.02);
      shape(anchor(),coral,g,7.2,-2.7,-.3,-.35,1.25).rotation.z=-.16;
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
      shape(clam(),shiny,g,0,-2.75,-.3,0,1.05);
      for(const s of [-1,1]) {
        const side=shape(stone(tube([[s*3.6,-2.6,-.2,.9],[s*5.4,-1.7,0,1.35],[s*7.6,-1.6,0,1.6]],'#fff',{steps:14,sides:22}),noise,.22,.7),rock,g);
        encrust(side,12,[.6,1.15],[rose,sun,mint,orange],(p,m)=>abs(p.x)>4 && m.y>.1);
      }
    },
    346(g) { low(g,[sun,mint,rose,violet,orange,lilac]); }
  };
  function low(g,colors) {
    const arch=shape(stone(tube([[-7.2,-6,0,1.7],[-6.1,-1.6,0,1.45],[-3.9,1.25,0,1.15],[0,2.25,0,1.05],[3.9,1.35,0,1.15],[6.2,-1.5,0,1.45],[7.2,-6,0,1.7]],'#fff',{steps:76,sides:34}),noise,.26,.55),rock,g);
    encrust(arch,34,[.5,1],colors,(p,m)=>m.z>-.4 && (abs(p.x)<4?m.y>.25:p.x*m.x>0 && p.y>-2.4));
    encrust(arch,10,[.8,1.2],colors,(p,m)=>abs(p.x)<4.4 && m.y>.75,['fan','shelves','antlers','pipes']);
  }
  const cloth=clay({side:T.DoubleSide,gloss:.2,bend:'p.z+=sin(uTime*2.6+p.x*2.+p.y*3.)*.16*smoothstep(0.,.8,fract(id)+abs(p.y-1.3)*.5);'});
  const shiny=clay({gloss:.6,shine:60});
  const stands=new Map();
  for(const gate of turns) {
    const g=frame(gate.s);
    build[gate.s](g);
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

  plant();
  const strips=groundStrips(route,[-85,-60,-44,-34,-27,-22,-18,-15,-12.5,-10.5,-9,-7.5,-6.2,-5,-3.8,-2.6,-1.3,0,1.3,2.6,3.8,5,6.2,7.5,9,10.5,12.5,15,18,22,27,34,44,60,85],[34,-486],1.25,sand,
    (x,y,z,d)=>tone(tone('#f6c493','#ffdcb2',.5+.9*noise.n2(x*.13,z*.13)),'#dda9a6',smooth(6,22,abs(d))*(.55+.4*noise.n2(x*.05+3,z*.05))));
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
    [0,7,length+9,6.6,1.5,2.4,2,.8],[3,8,length+15,-3,5.4,5,2.4,.75,-.3],[2,10,length+22,11,4,3.4,3,.8]],spot);
  await breathe();

  const flap=clay({gloss:.5,shine:55,bend:'float k=max(abs(p.x)-.5,0.); p.y+=sin(uTime*2.3+.9*p.z)*k*.62; p.z+=cos(uTime*2.3)*k*.16;'});
  const friend=new T.Mesh(turtle(),flap);
  const glide=clay({gloss:.5,shine:50,bend:`
    float k=smoothstep(.2,6.8,p.z), q=max(abs(p.x)-2.1,0.)*(1.-k);
    p.y+=sin(uTime*1.15)*k*k*1.3+sin(uTime*1.15+1.2)*q*.24;
    p.x+=sin(uTime*.5)*k*.4;`});
  const giant=new T.Mesh(whale(),glide);
  const shy=new T.Mesh(octopus(),shiny);
  friend.name='turtle'; giant.name='whale'; shy.name='octopus';
  friend.rotation.order=giant.rotation.order='YXZ';
  friend.frustumCulled=giant.frustumCulled=false;
  scene.add(friend,giant,shy);
  const deck=stands.get(192);
  shy.position.set(-6.7,-.28,-.1).applyMatrix4(deck.matrixWorld);

  bake(renderer,scene,[-46,46],[-17,15],[30,-440],touch?[1024,4096]:[1536,4096]);

  // Where the turtle swims: right of the trail, above it and ahead of the mat.
  const turtleX=curve([[0,3.5],[13,3.1],[26,-1.2],[38,-2.6],[52,-3.7],[64,-3.9],[78,-8],[94,-17],[330,15],[350,4.8],[length,3.9]]);
  const turtleY=curve([[0,1.75],[13,1.6],[26,3.5],[38,4.7],[52,1.5],[64,1.5],[78,4],[94,7],[330,6],[350,2.6],[length,2.3]]);
  const turtleZ=curve([[0,7],[30,6.8],[64,6.4],[94,13],[330,15],[350,9.5],[length,8.2]]);
  function swim(o,s,ahead,x,y) {
    const p=spot(s+ahead,x);
    o.position.set(p.x,p.y+y,p.z);
    return yaw(s+ahead);
  }
  globalThis.probe?.({scene,renderer});
  return {
    scene,
    obstacle(group,gate) {
      const g=stands.get(gate.s);
      if(g.children.length) group.add(...g.children);
      scene.remove(g);
    },
    update(s,time,dt,camera) {
      if(globalThis.course) globalThis.course.camera=camera;
      const mat=scene.getObjectByName('Ellie')?.parent;
      shared.uTime.value=time;
      shared.uSize.value=renderer.domElement.height/Math.tan(camera.fov*PI/360);
      if(mat) shared.uRide.value.set(mat.position.x,mat.position.y,mat.position.z,mat.rotation.y);
      back.position.copy(camera.position);
      // The water turns a deeper blue along the wall and clears toward the end.
      const blue=smooth(112,140,s)*(1-smooth(176,214,s)), green=smooth(236,258,s)*(1-smooth(280,304,s));
      shared.uHorizon.value.copy(tone(tone('#4fd6e4','#2fa8e6',blue),'#58dcc0',green*.7));
      shared.uHigh.value.copy(tone(tone('#b2f7f0','#86e0fa',blue),'#d2f9c4',green*.6));
      shared.uLow.value.copy(tone('#22a4d2','#125fb4',blue));
      view(camera.position);
      fish(s,time);

      friend.visible=s<96 || s>328;
      if(friend.visible) {
        const x=turtleX(s), slow=.35*sin(time*.42), a=swim(friend,s,turtleZ(s)+slow,x+.3*sin(time*.61),turtleY(s)+.18*sin(time*.9));
        const veer=clamp((turtleX(s+3)-x)*-.24,-.9,.9), greet=s<8?1-s/8:smooth(length-22,length-4,s);
        friend.rotation.set(.07*sin(time*.9+1.4)+clamp((turtleY(s+3)-turtleY(s))*.14,-.4,.4),a+veer+greet*(x>0?2.35:-2.35),-.12*sin(time*.61)+veer*.5);
      }
      const pass=smooth(108,206,s), home=smooth(322,length-6,s);
      giant.visible=s<64 || (s>108 && s<206) || s>322;
      if(giant.visible) {
        const drift=1.1*sin(time*.21), nod=.35*sin(time*.5);
        let turn;
        if(s<64) turn=swim(giant,s,50+s*.5+drift,lerp(4.5,-9,s/64),5.2+s*.05+nod)+.95;
        else if(s<206) turn=swim(giant,s,lerp(58,-17,(s-108)/98)+drift,13.5-2.4*sin(pass*PI),lerp(3.4,-1.8,smooth(0,.6,pass))+nod)+.12;
        else turn=swim(giant,s,lerp(46,23,home)+drift*.4,lerp(-30,-6.2,home),lerp(8,2.6,home)+nod)+PI-lerp(1.6,.55,home);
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
