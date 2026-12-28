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
    vec3 col=mix(vec3(.009,.013,.043),vec3(.004,.012,.054),smoothstep(.0,.32,h));
    col=mix(col,vec3(.0017,.002,.013),smoothstep(.21,.88,h));
    col+=vec3(.11,.18,.38)*exp(-5.*m)+vec3(.14,.37,.79)*exp(-19.*max(m-.085,0.));
    return col;
  }
`;

const heavens=horizon+`
  uniform sampler2D galaxy;
  vec3 skyColour(vec3 d){
    float m=length(d-moon);
    vec3 col=air(d);
    vec2 st=vec2(atan(d.x,-d.z)*.15915494+seconds*.00054,asin(d.y)*.31831+.5);
    vec3 stars=texture2D(galaxy,st).rgb;
    float ribbon=dot(normalize(vec3(.48,.67,.39)),d);
    vec4 dust=texture2D(noiseMap,d.xy*.5+d.z*vec2(.17,.21));
    float glow=exp(-abs(ribbon+.14*dust.b)*7.)*(dust.r+.1)*dust.g;
    col+=(vec3(.070,.033,.23)*glow+stars*(stars*2.7+.51)*(1.+glow*4.))
      *smoothstep(.041,.25,d.y)*smoothstep(.103,.31,m);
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
    float density=(veil+cover*(1.-veil))*smoothstep(.12,.38,d.y);
    col=mix(col,vapour,density*mix(.49,.9,smoothstep(.1,.24,m)));
    return col;
  }`;

const water=heavens+`
  uniform float visibility;
  varying vec3 world;
  uniform sampler2D glowMap;
  void main(){
    vec2 uv=world.xz*vec2(.25,.62);
    vec2 n=texture2D(noiseMap,uv+seconds*vec2(-.017,.03)).gb-.5;
    n+=texture2D(noiseMap,uv*2.43-seconds*vec2(.025,.01)).ar-.5;
    n+=.4*(texture2D(noiseMap,uv*5.91+seconds*vec2(.051,.042)).gb-.5);
    vec3 V=world-cameraPosition;
    vec3 d=reflect(normalize(V),normalize(vec3(n.x*.15,1.,n.y*.25)));
    float m=length(d-moon);
    float sun=length(normalize(d.xz)-normalize(moon.xz));
    vec3 c=skyColour(d)*(.19+.26*(1.-d.y))+vec3(.003,.011,.019);
    c+=vec3(.36,.79,1.)*(.44*exp(-m*16.)+pow(max(0.,n.x+n.y+.16),4.)*2.*exp(-sun*4.));
    vec2 shore=world.xz+vec2(0.,6.)+n*.43;
    c+=texture2D(glowMap,(shore+d.xz*1.72)/22.+.5).rgb*.24;
    c+=texture2D(glowMap,shore/22.+.5).rgb*.17;
    c*=visibility;
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// The sky is painted into the upper stone using the view ray. The ramp,
// walls and sunlit lip remain one solid surface when looking back out.
const night=`
  uniform sampler2D glowMap;
  uniform float visibility;
  float shelter(vec3 wp){
    float tunnel=1.-smoothstep(1.34,2.4,abs(wp.x))*smoothstep(-2.87,.2,wp.z);
    float bank=1.-smoothstep(14.9,17.1,length(wp.xz));
    return bank*tunnel*(1.-smoothstep(2.42,5.16,wp.z));
  }
  vec3 nightColour(vec3 p,vec3 n,vec3 colour){
    vec4 glow=texture2D(glowMap,(p.xz+vec2(0.,6.))/22.+.5);
    float rise=p.y-(glow.a*8.-5.);
    float direct=max(0.,dot(n,moon));
    float cave=1.-smoothstep(-3.,.61,p.z);
    vec3 reflected=vec3(.058,.093,.173)+vec3(.087,.132,.231)*direct;
    vec3 result=colour*reflected*(.61+.39*cave);
    result+=glow.rgb*(.022+colour*1.72)*exp(-1.13*abs(rise))*(.66+.34*n.y);
    float mist=1.-exp(-.027*distance(p,cameraPosition));
    result=mix(result,vec3(.004,.008,.035),mist*cave);
    // Low sunlight reflected from the ramp gives the path a continuous
    // warm-to-cool gradient even while the chamber lies in deep shadow.
    float spill=smoothstep(-1.6,4.8,p.z)*(.38+.6*max(0.,n.z)+.32*max(0.,n.y));
    vec3 bounce=vec3(.39,.297,.21)*spill;
    bounce+=vec3(.035,.059,.11)*exp(-.51*abs(p.z-1.6))*(.48+.38*abs(n.y));
    return result*visibility+colour*bounce;
  }
`;

function shade(mat,uniforms,wall) {
  const patch=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-cave-2';
  mat.onBeforeCompile=(shader,renderer)=>{
    patch(shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    if(wall)shader.vertexShader='attribute vec2 aStone; varying vec2 stone;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n stone=aStone;');
    const header=wall?'varying vec2 stone;\n'+heavens:horizon;
    shader.fragmentShader=header+night+shader.fragmentShader
      .replace('#include <tonemapping_fragment>',`
        float hollow=${wall?'stone.x<0.?shelter(vWP):stone.x':'shelter(vWP)'};
        if(hollow>.001) {
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 result=nightColour(vWP,n,diffuseColor.rgb);
          ${wall?`
            float ceiling=stone.y*smoothstep(-2.1,1.32,vWP.y+1.49*(bz.g-.5)+.57*(rk.r-.5));
            if(ceiling>0.) {
              vec3 sky=skyColour(normalize(vWP-cameraPosition));
              result=mix(result,sky*visibility,ceiling);
            }
          `:''}
          gl_FragColor.rgb=mix(gl_FragColor.rgb,result,hollow);
        }
        #include <tonemapping_fragment>`);
  };
}

export function moonlight(world,tex,glow) {
  const moon={value:new T.Vector3()};
  const uniforms={moon,seconds:world.shared.uTime,noiseMap:{value:tex.noise},galaxy:{value:stars()},
    glowMap:{value:glow},visibility:world.visibility};
  shade(world.mats.rock,uniforms,true);
  shade(world.mats.ground,uniforms,false);
  const lake=new T.Mesh(new T.PlaneGeometry(13,10),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 world;
      void main(){ world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }`,
    fragmentShader:water
  }));
  lake.rotation.x=-Math.PI/2;lake.position.set(0,world.water,-8.58);
  world.scene.add(lake);
  return orbit=>{
    const phase=orbit*.075-.32;
    moon.value.set(Math.sin(phase),.51+.068*Math.sin(phase*2),-Math.cos(phase)).normalize();
  };
}
