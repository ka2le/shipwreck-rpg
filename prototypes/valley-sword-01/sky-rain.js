import * as T from 'three';
import { Rand, smooth, TAU } from '../valley-01/util.js';
import { CAVE, caveShelter } from './environment/valley/gorge.js';

// Nothing falls through the wave of earth. Where a drop is now, the way it comes: has it met the curl? eaves holds
// how deep the hollow goes, how far out its lip hangs and how high that is, every four metres (breaker/earth.js).
const DRY=`
  uniform vec4 breaks;
  uniform vec3 eaves[13];
  bool dry(vec3 p,vec3 v){
    vec2 d=p.xz-breaks.xy, out2=vec2(-breaks.w,breaks.z);
    float u=(dot(d,breaks.zw)+24.)*.25, z=dot(d,out2);
    if(u<=0. || u>=12.) return false;
    int i=int(u);
    vec3 e=mix(eaves[i],eaves[i+1],fract(u));
    return z>e.x && p.y<e.z+2.5 && z-dot(v.xz,out2)*max(0.,e.z-p.y)/max(1.,-v.y)<e.y;
  }`;

// Keep this view of the storm independent of the current terrain tile.
// The far bank dulls the horizon, with the much closer whirlpool in front.
function cloudBank(shared, uniforms) {
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,
    uniforms:{...uniforms,uNoise:shared.uNoise},
    // Lightning inside it shows how it is piled up.
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        // Cover only the sky. A fixed world radius cuts through far ridges.
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      uniform sampler2D uNoise;
      uniform float age, darkness, flash;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        vec2 p=dir.xz/(max(.0,dir.y)+.24);
        vec2 drift=vec2(.018,.012)*age;
        float n=texture2D(uNoise,p*.15-drift).r;
        float b=texture2D(uNoise,p*.44-drift*2.+n*.12).b;
        float billow=smoothstep(.35,.8,.69*n+.31*b);
        float sky=smoothstep(-.05,.27,dir.y);
        vec3 c=mix(vec3(.067,.115,.162),vec3(.008,.015,.033),sky);
        c+=vec3(.054,.075,.09)*billow+vec3(.30,.38,.55)*flash*(.25+billow);
        gl_FragColor=vec4(c,darkness*mix(.18,.95,smoothstep(-.31,.13,dir.y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='Squall front';
  mesh.renderOrder=-5;
  return mesh;
}

// A repeating volume of real, depth-tested drops. Wrap in world coordinates
// so the rain does not pan with the player's head or travel with their feet.
function sheets(uniforms,phone) {
  const r=Rand(721),data=[];
  for(let i=0;i<(phone?4200:9400);i++) {
    const x=r()*26,y=r()*15,z=r()*26;
    data.push(x,y,z,x,y,z);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const lines=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float age,rain;
      uniform vec4 shelter,wind;
      varying float wet;
      ${DRY}
      void main(){
        // wind is how far the air has carried it and how fast it does now.
        float k=fract(position.x*.69+position.z*2.85);
        vec3 speed=vec3(wind.z,-13.-7.*k,wind.w);
        vec3 p=position+vec3(wind.x,-age*(13.+7.*k),wind.y);
        vec3 box=vec3(26.,15.,26.);
        p=mod(p-cameraPosition+.5*box,box)-.5*box;
        float end=float(gl_VertexID%2);
        float d=length(p);
        p+=end*speed*(.012+.012*k);
        wet=rain*smoothstep(.55,1.8,d)*(1.-smoothstep(8.,13.,d))*
          (.19+.35*k)*(.53+.47*end);
        vec3 world=p+cameraPosition;
        if(all(greaterThan(world.xz,shelter.xy)) && all(lessThan(world.xz,shelter.zw)) || dry(world,speed)) wet=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying float wet;
      void main(){
        gl_FragColor=vec4(.71,.85,.96,wet);
        #include <colorspace_fragment>
      }`
  }));
  lines.name='Windblown rain';
  lines.frustumCulled=false;
  return lines;
}

// Short crowns of water rebound from the soil. Relocate a handful per step
// while walking, rather than querying the full terrain for every drop.
function patter(ctx,uniforms,phone) {
  const breaker=ctx.world?.land?.breaker, random=Rand(149),count=phone?95:210;
  const points=new T.Float32BufferAttribute(new Float32Array(count*6*3),3);
  const geometry=new T.BufferGeometry().setAttribute('position',points);
  const lines=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float age,rain;
      varying float wet;
      void main(){
        float i=float(gl_VertexID/6),j=float((gl_VertexID/2)%3);
        float t=fract(age*1.72+i*.236068);
        float f=t+.034*float(gl_VertexID%2);
        float a=i*1.42+j*2.11;
        vec3 p=position+vec3(.29*f*cos(a),f*(.93-2.67*f),.29*f*sin(a));
        wet=.72*rain*(1.-smoothstep(.17,.36,t));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float wet;
      void main(){ gl_FragColor=vec4(.78,.93,1.,wet); }`
  }));
  lines.frustumCulled=false;
  lines.name='Rain on the path';
  let next=0,filled=0,fromX,fromZ;
  function move() {
    const {x,z}=ctx.player;
    if(filled===count && next===0 && Math.hypot(x-fromX,z-fromZ)<3) return;
    if(next===0) { fromX=x; fromZ=z; }
    for(let i=0;i<9;i++) {
      const base=next*6;
      const a=random()*TAU,r=random.range(1.2,9);
      const u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      let y=ctx.height(u,v)+(caveShelter(u,v) ? -1 : .025);
      if(breaker?.within(u,v)>.3) {
        // On the wave itself, as long as it lies open to the sky.
        const s=breaker.at(breaker.board(u,v,ctx.player.y-1.7));
        y=s.a>.6 || breaker.dry(u,s.y,v) ? s.y-2 : s.y+.03;
      }
      for(let j=0;j<6;j++) points.setXYZ(base+j,u,y,v);
      next=(next+1)%count;
      if(next===0) break;
    }
    points.needsUpdate=true;
    filled=Math.min(count,filled+9);
    geometry.setDrawRange(0,filled*6);
  }
  return {lines,move};
}

// Use the grove's noise buffer and mixer, including its pause and mute.
function rainSound(forest) {
  let layers=[];
  function voice(hz,pan,level) {
    const c=forest.ctx;
    const source=c.createBufferSource(), tone=c.createBiquadFilter();
    const gain=c.createGain(), stereo=c.createStereoPanner();
    source.loop=true;
    source.buffer=forest.buffer;
    tone.type=hz<300?'lowpass':'bandpass';
    tone.frequency.value=hz;
    gain.gain.value=0;
    stereo.pan.value=pan;
    source.connect(tone).connect(gain).connect(stereo).connect(forest.master);
    source.start(0,2+pan);
    return {source,gain:gain.gain,level};
  }
  return (strength,gale)=>{
    if(!forest?.ctx || !forest.buffer) return;
    const on=strength+gale>0;
    if(on && !layers.length && !forest.muted) {
      layers=[voice(190,0,.94),voice(1700,-.52,.11),voice(4900,.56,.082),{...voice(330,.3,.62),howl:.7},{...voice(610,-.4,.2),howl:1.13}];
    }
    for(const {gain,level,source,howl} of layers) {
      // The wind rises and falls. Rain does not.
      const now=forest.ctx.currentTime, loud=howl ? gale*(.45+.55*Math.sin(now*howl*2.3)*Math.sin(now*howl*.7)) : strength;
      gain.setTargetAtTime(level*Math.max(0,loud),now,howl ? .22 : .065);
      if(!on) source.stop(now+.9);
    }
    if(!on) layers=[];
  };
}

// Leaves that the storm has torn off. They tumble past in the wind around the walker and wrap like the rain.
function tatters(uniforms,phone) {
  const count=phone?110:260, r=Rand(388), quad=new T.PlaneGeometry(1,1,2,1), g=new T.InstancedBufferGeometry(), data=[];
  g.index=quad.index;
  g.setAttribute('position',quad.attributes.position);
  for(let i=0;i<count;i++) data.push(r()*34,r()*13,r()*34,r());
  g.setAttribute('iLeaf',new T.InstancedBufferAttribute(new Float32Array(data),4));
  g.instanceCount=count;
  const mesh=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec4 iLeaf;
      uniform float age,torn;
      uniform vec4 shelter,wind;
      varying vec2 q;
      varying vec3 tint;
      ${DRY}
      vec3 turn(vec3 v,vec3 k,float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
      void main(){
        float k=iLeaf.w, m=fract(k*37.3), s=fract(k*91.7), box=34.;
        // Light ones are carried faster. All bob in the eddies.
        vec3 p=iLeaf.xyz+vec3(wind.x,0.,wind.y)*(1.1+.9*m);
        p+=vec3(sin(age*2.1+k*40.),1.6*sin(age*1.7+m*30.)-age*(.5+1.1*s),cos(age*1.9+s*40.))*vec3(.8,1.,.8);
        vec3 b=vec3(box,13.,box);
        p=mod(p-cameraPosition+.5*b,b)-.5*b;
        float d=length(p), size=(.045+.075*s)*smoothstep(k-.08,k,torn)*smoothstep(.5,1.3,d)*(1.-smoothstep(13.,16.5,d));
        vec3 world=p+cameraPosition;
        if(all(greaterThan(world.xz,shelter.xy)) && all(lessThan(world.xz,shelter.zw)) || dry(world,vec3(wind.z,-16.,wind.w))) size=0.;
        vec3 v=position*vec3(1.9,.95,1.); v.z=.35*v.x*v.x;
        vec3 axis=normalize(vec3(m-.5,k-.5,s-.5)+.001);
        world+=turn(v,axis,k*50.+age*(5.+9.*m))*size;
        q=position.xy*2.;
        tint=mix(mix(vec3(.10,.19,.025),vec3(.27,.33,.05),m),vec3(.36,.20,.05),step(.86,s))*(.7+.6*k);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform float darkness,flash;
      varying vec2 q;
      varying vec3 tint;
      void main(){
        if(abs(q.y)>.94*(1.-q.x*q.x)) discard;
        vec3 c=tint*(1.25-.5*darkness+1.4*flash)*(.8+.4*smoothstep(.02,.16,abs(q.y)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='Torn leaves';
  mesh.frustumCulled=false;
  return mesh;
}

export function downpour(ctx,root) {
  const age={value:0},darkness={value:0},rain={value:0},flash={value:0},torn={value:0};
  const wind={value:new T.Vector4()};
  // Clip each drop in world space. A player under the roof should still
  // see sheets of rain through the entrance.
  const shelter={value:new T.Vector4(CAVE.x-CAVE.half,CAVE.z-CAVE.back,CAVE.x+CAVE.half,CAVE.z+CAVE.front)};
  const breaker=ctx.world?.land?.breaker;
  const breaks={value:breaker ? new T.Vector4(breaker.way.x,breaker.way.z,breaker.way.ax,breaker.way.az) : new T.Vector4(1e6,1e6,1,0)};
  const eaves={value:Array.from({length:13},(_,i)=>new T.Vector3(...(breaker?.eaves[i] ?? [0,0,0])))};
  const uniforms={age,darkness,rain,shelter,flash,torn,wind,breaks,eaves};
  const phone=ctx.quality==='phone';
  const bank=cloudBank(ctx.shared,uniforms),rainfall=sheets(uniforms,phone);
  const impacts=patter(ctx,uniforms,phone),audio=rainSound(ctx.forest),leaves=tatters(uniforms,phone);
  root.add(bank,rainfall,impacts.lines,leaves);
  let exposure;
  // dark, wet and gale run from 0 to 1. air is the way the wind blows past the walker, in metres a second.
  function update(t,dt=0,{dark=0,wet=0,gale=0,air,light=0}={}) {
    age.value=t;
    darkness.value=dark;
    rain.value=wet;
    flash.value=light;
    torn.value=gale;
    if(air) wind.value.set(wind.value.x+air.x*dt,wind.value.y+air.z*dt,air.x,air.z);
    else wind.value.set(0,0,0,0);
    leaves.visible=gale>.02;
    bank.visible=darkness.value>0;
    bank.position.copy(ctx.player);
    rainfall.visible=impacts.lines.visible=rain.value>0;
    if(rainfall.visible) impacts.move();
    if(ctx.renderer && (bank.visible || exposure!==undefined)) {
      exposure??=ctx.daylight?.() ?? ctx.renderer.toneMappingExposure;
      ctx.renderer.toneMappingExposure=exposure*(1-.36*darkness.value)*(1+.5*light);
      if(!bank.visible) exposure=undefined;
    }
    const {x,y,z}=ctx.player, inside=caveShelter(x,z) ? .34 : breaker?.dry(x,y,z) ? .55 : 1;
    audio(rain.value*inside,gale*inside);
  }
  return {update,rain,darkness};
}
