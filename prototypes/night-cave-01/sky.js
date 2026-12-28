import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// Paint point sources into one wraparound map. A bright star has a cool halo
// and a much smaller hot centre. The map only rotates with the celestial pole.
function stars() {
  const tile=document.createElement('canvas'),r=Rand(244);
  tile.width=3072;tile.height=1536;
  const ctx=tile.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,tile.width,tile.height);
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<19000;i++) {
    const x=r()*tile.width,y=(.5+Math.asin(r()*2-1)/Math.PI)*tile.height;
    const power=r()**7, radius=.22+.78*power;
    if(power>.52) {
      const size=radius*6;
      const g=ctx.createRadialGradient(x,y,0,x,y,size);
      g.addColorStop(0,'#83bdff9a');g.addColorStop(.31,'#70b5ff20');g.addColorStop(1,'#793eff00');
      ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2);
    }
    ctx.globalAlpha=.4+.6*r();
    ctx.fillStyle=r.pick(['#ffe4bf','#cae7ff','#f4faff','#adccff']);
    ctx.beginPath();ctx.arc(x,y,radius,0,TAU);ctx.fill();
    ctx.globalAlpha=1;
  }
  const map=new T.CanvasTexture(tile);
  map.wrapS=T.RepeatWrapping;
  return map;
}

const horizon=`
  uniform vec3 moon;
  uniform sampler2D noiseMap;
  uniform float seconds;
  vec3 air(vec3 d){
    float h=max(0.,d.y);
    float m=length(d-moon);
    vec3 col=mix(vec3(.084,.093,.233),vec3(.004,.012,.054),smoothstep(.0,.32,h));
    col=mix(col,vec3(.0017,.002,.013),smoothstep(.21,.88,h));
    col+=vec3(.11,.18,.38)*exp(-5.*m)+vec3(.14,.37,.79)*exp(-19.*max(m-.085,0.));
    return col;
  }
`;

const heavens=horizon+`
  uniform sampler2D galaxy;
  varying vec3 ray;
  void main(){
    vec3 d=normalize(ray);
    float m=length(d-moon);
    vec3 col=air(d);
    vec2 st=vec2(atan(d.x,-d.z)*.15915494+seconds*.00054,asin(d.y)*.31831+.5);
    vec3 stars=texture2D(galaxy,st).rgb;
    float ribbon=dot(normalize(vec3(.48,.67,.39)),d);
    vec4 dust=texture2D(noiseMap,d.xy*.5+d.z*vec2(.17,.21));
    float glow=exp(-abs(ribbon+.14*dust.b)*7.)*(dust.r+.1)*dust.g;
    col+=(vec3(.070,.033,.23)*glow+stars*(stars*2.7+.51)*(1.+glow*4.))
      *smoothstep(.014,.22,d.y)*smoothstep(.103,.31,m);
    if(m<.108) {
      vec3 right=normalize(cross(moon,vec3(0,1,0)));
      vec2 p=vec2(dot(d,right),dot(d,cross(right,moon)))/.103;
      vec3 n=vec3(p,sqrt(max(0.,1.-dot(p,p))));
      vec2 t=p/(1.+n.z*.42);
      vec4 seas=texture2D(noiseMap,t*.24+.42);
      vec4 pits=texture2D(noiseMap,t*.73+.19);
      float rock=.18+smoothstep(.36,.6,seas.b*.76+pits.r*.24)*1.43+seas.a*.28+pits.a*.24;
      float sun=smoothstep(-.44,1.,dot(n,normalize(vec3(-.44,.2,.9))));
      vec3 disc=vec3(.72,.93,1.13)*rock*(.47+.63*sun)+vec3(.044,.094,.164);
      col=mix(col,disc,1.-smoothstep(.102,.104,m));
    }

    // Two wind streams carry long banks of vapour across the moon. A second
    // displaced lookup picks out the illuminated edges on the leading bank.
    vec2 q=d.xz/(max(.0,d.y)+.08);
    vec2 uv=q*vec2(.098,.154)-seconds*vec2(.027,.005);
    vec4 detail=texture2D(noiseMap,uv*2.62+seconds*.008);
    vec2 warp=(detail.gb-.5)*.069;
    float base=texture2D(noiseMap,uv+warp).r;
    float edge=texture2D(noiseMap,uv+warp+vec2(.002,-.009)).r;
    float band=mix(base,detail.a,.19);
    float cover=smoothstep(.497,.718,band);
    float streak=texture2D(noiseMap,q*vec2(.055,.21)-seconds*vec2(.009,.002)).b;
    float veil=smoothstep(.42,.8,streak)*.22;
    vec3 vapour=mix(vec3(.083,.121,.238),vec3(.016,.023,.067),smoothstep(.48,.81,band));
    vapour+=vec3(.23,.36,.66)*max(0.,base-edge)*1.7;
    vapour+=vec3(.32,.54,.79)*exp(-4.3*m)*(1.26-cover*.74);
    float density=(veil+cover*(1.-veil))*smoothstep(.033,.241,d.y);
    col=mix(col,vapour,density*mix(.49,.9,smoothstep(.1,.24,m)));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const water=horizon+`
  varying vec3 world;
  uniform sampler2D glowMap;
  void main(){
    vec2 uv=world.xz*vec2(.069,.203);
    vec2 n=texture2D(noiseMap,uv+seconds*vec2(-.017,.03)).gb-.5;
    n+=texture2D(noiseMap,uv*2.43-seconds*vec2(.025,.01)).ar-.5;
    vec3 V=world-cameraPosition;
    vec3 d=reflect(normalize(V),normalize(vec3(n.x*.13,1.,n.y*.18)));
    float m=length(d-moon);
    float sun=length(normalize(d.xz)-normalize(moon.xz));
    vec3 c=air(d)*.53+vec3(.003,.016,.026);
    c+=vec3(.36,.79,1.)*(1.9*exp(-m*16.)+pow(max(0.,n.x+n.y+.16),4.)*2.*exp(-sun*4.));
    c+=texture2D(glowMap,(world.xz+vec2(0.,51.)+n*.76)/144.+.5).rgb*.25;
    c=mix(c,vec3(.07,.106,.23),smoothstep(20.,103.,length(V))*.63);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function nightSky(world,tex,glow) {
  const moon=world.shared.uSunDir,seconds={value:0};
  const uniforms={moon,seconds,noiseMap:{value:tex.noise},galaxy:{value:stars()},glowMap:{value:glow}};
  const sky=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:heavens
  }));
  sky.renderOrder=10;
  world.scene.add(sky);
  const lake=new T.Mesh(new T.PlaneGeometry(125,125),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 world;
      void main(){ world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }`,
    fragmentShader:water
  }));
  lake.rotation.x=-Math.PI/2;lake.position.set(0,world.water,-51);
  world.scene.add(lake);
  return (time,orbit,camera)=>{
    sky.position.copy(camera.position);
    sky.scale.setScalar(camera.far*.91);
    seconds.value=time;
    const phase=orbit*.075-.35;
    moon.value.set(Math.sin(phase),.37+.082*Math.sin(phase*2),-Math.cos(phase)).normalize();
    world.sun.position.copy(moon.value).multiplyScalar(110);
  };
}
