import * as T from 'three';
import { Geo, Rand, Noise, clamp, lerp, place, smooth, TAU } from '../valley-01/util.js';
import { fir } from '../valley-sword-01/environment/valley/timber.js';
import { FIR_DETAIL } from '../valley-sword-01/environment/fir.js';
import { paintNeedles } from '../valley-sword-01/environment/atlas.js';
import { boulder } from '../valley-sword-01/environment/valley/mineral.js';
import { seam,x0 } from './crossing.js';

function longNight(scene,noise) {
  const sky=new T.Mesh(new T.SphereGeometry(440,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{noise:{value:noise}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noise;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float h=max(d.y,0.);
        vec3 sky=mix(vec3(.49,.29,.45),vec3(.066,.084,.24),smoothstep(.0,.27,h));
        sky=mix(sky,vec3(.006,.011,.054),smoothstep(.21,.56,h));
        vec2 skyUv=d.xz/(h+.14);
        float cloud=texture2D(noise,skyUv*vec2(.07,.17)).g;
        float mist=texture2D(noise,skyUv*vec2(.28,.65)).b;
        sky+=smoothstep(.49,.7,.7*cloud+.3*mist)*vec3(.17,.13,.25)*(.8-h);
        float curtain=h-.25-.052*sin(d.x*7.+d.z*3.)-.044*cos(d.x*13.);
        float strands=texture2D(noise,vec2(d.x*1.7+.17*h,d.z*.99)).r;
        sky+=vec3(.025,.43,.38)*smoothstep(-.032,.03,curtain)*exp(-6.*abs(curtain))*strands;
        vec2 stars=floor(skyUv*86.);
        float light=fract(sin(dot(stars,vec2(21.112,6.17)))*27517.);
        sky+=step(.993,light)*smoothstep(.14,.34,h)*(1.-smoothstep(.0,.135,length(fract(skyUv*86.)-.5)));
        vec3 moon=d-normalize(vec3(-.004,.213,1.));
        float r=length(moon);
        sky+=vec3(.26,.46,.88)*exp(-26.*max(0.,r-.076));
        float craters=texture2D(noise,moon.xy*4.6).r+texture2D(noise,moon.xy*11.).g*.36;
        sky=mix(sky,vec3(1.18,1.59,2.)*(.14+craters*1.27),1.-smoothstep(.075,.076,r));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  scene.add(sky);
}

function snowfield(scene,height,noise,Q,snow) {
  const steps=Q==='phone'?156:266;
  const g=new T.PlaneGeometry(2,2,steps,steps);
  const p=g.attributes.position;
  const stretch=u=>19*u+135*Math.pow(u,5);
  for(let i=0;i<p.count;i++) {
    const x=x0+stretch(p.getX(i)),z=seam-stretch(p.getY(i));
    p.setXYZ(i,x,height(x,z),z);
  }
  g.computeVertexNormals();
  const colors=[];
  const granite=new T.Color(0x536488), white=new T.Color(0xc9e1f4);
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),n=noise.n2(.48*x,.48*z);
    const cover=smooth(.56,.91,g.attributes.normal.getY(i)+.19*n);
    const blue=granite.clone().lerp(white,cover);
    blue.multiplyScalar(.86+.16*n+.12*noise.n2(1.5*x,1.5*z));
    colors.push(blue.r,blue.g,blue.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const field=new T.Mesh(g,snow);
  field.receiveShadow=true;
  scene.add(field);
}

function snowfall(scene,R,clock) {
  const p=new Float32Array(720*3);
  for(let i=0;i<p.length;i++) p[i]=R();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(p,3));
  const flakes=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{clock,cut:{value:seam}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,cut;
      varying float veil;
      void main(){
        vec3 size=vec3(24.,12.,24.);
        vec3 p=position*size+vec3(.23,-.24-.4*position.x,.12)*clock;
        p+=.22*sin(vec3(.8,.4,.6)*clock+position.zxy*20.);
        vec3 lo=cameraPosition-size*.5;
        p=lo+mod(p-lo,size);
        float d=distance(cameraPosition,p);
        veil=smoothstep(.8,2.,d)*(1.-smoothstep(8.,12.,d))*smoothstep(cut,cut+.15,p.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(11./d,1.2,6.);
      }`,
    fragmentShader:`
      varying float veil;
      void main(){
        float a=veil*(1.-smoothstep(.16,.5,length(gl_PointCoord-.5)));
        gl_FragColor=vec4(.8,.9,1.,a*.75);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  flakes.frustumCulled=false;
  scene.add(flakes);
}

export function winterWood(forest,ground,quality,seed) {
  const scene=new T.Scene();
  scene.background=new T.Color(0xa6a6d9);
  scene.fog=new T.FogExp2(0x9696cb,.013);
  const R=Rand(seed+55),noise=Noise(seed+9), obstacles=[];
  const {uNoise,uTime}=forest.getObjectByName('sky').material.uniforms;
  longNight(scene,uNoise.value);
  snowfall(scene,Rand(seed),uTime);
  const moonlight=new T.DirectionalLight(0xbdefff,2.2);
  moonlight.position.set(-14,17,30);
  moonlight.target.position.set(x0,0,seam);
  moonlight.castShadow=true;
  moonlight.shadow.autoUpdate=false;
  moonlight.shadow.needsUpdate=true;
  moonlight.shadow.mapSize.setScalar(quality==='phone'?1024:2048);
  Object.assign(moonlight.shadow.camera,{left:-25,right:25,bottom:-23,top:21,near:1,far:90});
  moonlight.shadow.normalBias=.035;
  moonlight.shadow.bias=-.0002;
  scene.add(moonlight,moonlight.target,new T.HemisphereLight(0xbfc6ff,0x927ac9,1.25));

  // Lock the ground to the grove at the roots. Beyond them lie wind-scoured
  // hollows with a ring of sharp peaks, lowest beneath the moon.
  function height(x,z) {
    const u=x-x0,v=z-seam,d=Math.hypot(u,v);
    const drifts=noise.fbm(.091*u,.091*v)*1.13+noise.n2(u*.58,v*.58)*.07;
    const valley=smooth(2,13,Math.abs(u))*(1.9+1.6*noise.fbm(u*.14,v*.14));
    const peak=smooth(25,55,d)*(5+21*noise.ridge(x*.036,z*.038))*(1-.68*smooth(.34,0,Math.abs(u)/Math.max(1,v)));
    const y=drifts+valley+peak-.04;
    const fit=smooth(2.4,.15,Math.abs(v))*smooth(5,2.7,Math.abs(u));
    return fit>0?lerp(y,ground(x,z),fit):y;
  }
  const snow=new T.MeshLambertMaterial({vertexColors:true});
  snow.onBeforeCompile=shader=>{
    shader.uniforms.grain=uNoise;
    shader.vertexShader='varying vec3 world;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nworld=position;');
    shader.fragmentShader='varying vec3 world; uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=world.xz+world.y*vec2(.41,.72);
      float mark=texture2D(grain,q*.24).r+texture2D(grain,q*1.43).a*.55;
      float stone=1.-smoothstep(.11,.41,diffuseColor.r);
      diffuseColor.rgb*=1.+(mark-.78)*(.33+stone*1.15);
      diffuseColor.rgb+=vec3(.12,.15,.17)*smoothstep(.97,1.1,mark);
    `);
  };
  snowfield(scene,height,noise,quality,snow);

  const paint=paintNeedles(quality==='phone'?256:512,seed,2,true);
  let progress=paint.next();
  while(!progress.done) progress=paint.next();
  const needles=new T.MeshLambertMaterial({map:progress.value,side:T.DoubleSide,alphaTest:.37});
  needles.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float frost=smoothstep(.008,.1,diffuseColor.g);
      diffuseColor.rgb+=vec3(.27,.44,.53)*frost;
    `);
  };
  const bark=forest.getObjectByName('grove-wood-near').material;
  const trees=[];
  function tree(x,z,h) {
    x+=x0; z+=seam;
    trees.push(place(x,height(x,z)-.26,z,TAU*R(),h/12));
    obstacles.push({x,z,r:.29+.02*h});
  }
  for(const t of [[-3.1,7,5.6],[5.3,6.7,9],[-6,12,10],[3.1,13.2,5.1],[-3.4,17.1,6.3],[6.6,18,8.1],[-8,-5,9],[7,-9,12]]) tree(...t);
  const count=quality==='phone'?46:91;
  for(let i=0;i<count;i++) {
    const a=TAU*R(),d=R.range(10,46);
    const x=d*Math.sin(a),z=d*Math.cos(a);
    if(Math.abs(x)<Math.max(3,.19*z))continue;
    tree(x,z,R.range(4.5,15));
  }
  const firs=fir(R,12,{tiers:17,arms:6.4,seg:8,detail:quality==='phone'?FIR_DETAIL.phone:FIR_DETAIL.low});
  for(const [geometry,material] of [[firs.wood,bark],[firs.leaves,needles]]) {
    const batch=new T.InstancedMesh(geometry,material,trees.length);
    trees.forEach((m,i)=>batch.setMatrixAt(i,m));
    batch.castShadow=batch.receiveShadow=true;
    scene.add(batch);
  }

  const rocks=new Geo({aFault:4});
  for(let i=0;i<140;i++) {
    const x=x0+R.range(1.7,22)*R.sign(),z=seam+R.range(-13,33);
    if(Math.abs(x-x0)<5 && Math.abs(z-seam)<3) continue;
    const size=R.range(.15,Math.min(2.5,Math.abs(x-x0)*.29));
    const rise=size*R.range(.42,1.22);
    boulder(rocks,noise,i+23,9,13,{x,z,y:height(x,z)-rise*.37,rx:size,ry:rise,rz:size*.91,yaw:TAU*R()});
    if(rise>.4) obstacles.push({x,z,r:size+.15});
  }
  const mineral=rocks.build(), tint=[];
  for(let i=0;i<mineral.attributes.position.count;i++) {
    const frost=smooth(.27,.75,mineral.attributes.normal.getY(i));
    tint.push(.058+.54*frost,.077+.64*frost,.126+.77*frost);
  }
  mineral.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const stones=new T.Mesh(mineral,snow);
  stones.castShadow=stones.receiveShadow=true;
  scene.add(stones);

  function constrain(x,z) {
    x=clamp(x,x0-16,x0+16); z=clamp(z,seam-14,seam+26);
    for(const o of obstacles) {
      const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz);
      if(d<o.r) { x=o.x+dx*o.r/d; z=o.z+dz*o.r/d; }
    }
    return {x,z};
  }
  return {scene,height,constrain};
}
