import * as T from 'three';
import { Rand, smooth, TAU } from '../valley-01/util.js';
import { CAVE, caveShelter } from './environment/valley/gorge.js';

// Keep this view of the storm independent of the current terrain tile.
// The far bank dulls the horizon, with the much closer whirlpool in front.
function cloudBank(shared, uniforms) {
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,
    uniforms:{...uniforms,uNoise:shared.uNoise},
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
      uniform float age, darkness;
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
        c+=vec3(.054,.075,.09)*billow;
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
      uniform vec4 shelter;
      varying float wet;
      void main(){
        float k=fract(position.x*.69+position.z*2.85);
        float gust=1.85+1.05*sin(age*2.1+position.z*.3);
        vec3 speed=vec3(gust*.84,-13.-7.*k,gust*.56);
        vec3 p=position+vec3(2.5*age,-age*(13.+7.*k),1.6*age);
        vec3 box=vec3(26.,15.,26.);
        p=mod(p-cameraPosition+.5*box,box)-.5*box;
        float end=float(gl_VertexID%2);
        float d=length(p);
        p+=end*speed*(.012+.012*k);
        wet=rain*smoothstep(.55,1.8,d)*(1.-smoothstep(8.,13.,d))*
          (.19+.35*k)*(.53+.47*end);
        vec3 world=p+cameraPosition;
        if(all(greaterThan(world.xz,shelter.xy)) && all(lessThan(world.xz,shelter.zw))) wet=0.;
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
  const random=Rand(149),count=phone?95:210;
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
      const y=ctx.height(u,v)+(caveShelter(u,v) ? -1 : .025);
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
  return strength=>{
    if(!forest?.ctx || !forest.buffer) return;
    if(strength && !layers.length && !forest.muted) {
      layers=[voice(190,0,.94),voice(1700,-.52,.11),voice(4900,.56,.082)];
    }
    for(const layer of layers) {
      layer.gain.setTargetAtTime(layer.level*strength,forest.ctx.currentTime,.065);
      if(!strength) layer.source.stop(forest.ctx.currentTime+.28);
    }
    if(!strength) layers=[];
  };
}

export function downpour(ctx,root) {
  const age={value:0},darkness={value:0},rain={value:0};
  // Clip each drop in world space. A player under the roof should still
  // see sheets of rain through the entrance.
  const shelter={value:new T.Vector4(CAVE.x-CAVE.half,CAVE.z-CAVE.back,CAVE.x+CAVE.half,CAVE.z+CAVE.front)};
  const uniforms={age,darkness,rain,shelter};
  const phone=ctx.quality==='phone';
  const bank=cloudBank(ctx.shared,uniforms),rainfall=sheets(uniforms,phone);
  const impacts=patter(ctx,uniforms,phone),audio=rainSound(ctx.forest);
  root.add(bank,rainfall,impacts.lines);
  let exposure;
  function update(t) {
    age.value=t;
    darkness.value=smooth(0,1.95,t)*(1-smooth(7.85,10.3,t));
    rain.value=smooth(.87,2.38,t)*(1-smooth(7.05,9.42,t));
    bank.visible=darkness.value>0;
    bank.position.copy(ctx.player);
    rainfall.visible=impacts.lines.visible=rain.value>0;
    if(rainfall.visible) impacts.move();
    if(ctx.renderer && (bank.visible || exposure!==undefined)) {
      exposure??=ctx.renderer.toneMappingExposure;
      ctx.renderer.toneMappingExposure=exposure*(1-.57*darkness.value);
      if(!bank.visible) exposure=undefined;
    }
    audio(rain.value*(caveShelter(ctx.player.x,ctx.player.z) ? .34 : 1));
  }
  return {update,rain,darkness};
}
