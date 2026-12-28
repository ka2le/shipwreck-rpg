import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// Equal-area disk of the upper hemisphere. Green stores each point's random
// rank, premultiplied by its light so small stars keep their rank in mipmaps.
function stars() {
  const tile=document.createElement('canvas'),r=Rand(244);
  tile.width=tile.height=2048;
  const ctx=tile.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,tile.width,tile.height);
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<1950;i++) {
    const a=TAU*r(),d=Math.sqrt(r())*1020;
    const x=1024+Math.cos(a)*d,y=1024+Math.sin(a)*d;
    const power=r()**5,radius=.49+1.17*power;
    ctx.fillStyle=`rgb(255,${Math.round(r()*255)},${Math.round(r()*255)})`;
    const strength=.34+.66*r();
    if(power>.52) {
      for(const size of [4.1,2.4,1.52]) {
        ctx.globalAlpha=strength*.19/(size*size);
        ctx.beginPath();ctx.arc(x,y,radius*size,0,TAU);ctx.fill();
      }
    }
    ctx.globalAlpha=strength;
    ctx.beginPath();ctx.arc(x,y,radius,0,TAU);ctx.fill();
  }
  return new T.CanvasTexture(tile);
}

const light=`
  uniform vec3 moon;
  uniform sampler2D noiseMap;
  uniform float seconds,visibility;
  uniform sampler2D glowMap;
  vec4 groundLight(vec2 p){return texture2D(glowMap,(p+vec2(0.,17.))/52.+.5);}
`;

const heavens=`
  uniform sampler2D galaxy;
  vec3 skyColour(vec3 d,float openSky) {
    float a=seconds*.0027;
    vec2 uv=mat2(cos(a),sin(a),-sin(a),cos(a))*d.xz*inversesqrt(1.+max(0.,d.y));
    vec3 point=texture2D(galaxy,uv*.498+.5).rgb;
    float rank=point.g/max(.001,point.r);
    float warmth=point.b/max(.001,point.r);
    // Fewer individual stars survive at low angles and near the uneven
    // shoulders of the cave. Nothing fills the gaps between them.
    float density=smoothstep(.037,.41,d.y)*openSky;
    float visible=smoothstep(rank,rank+.14,density*1.14);
    vec3 tint=mix(vec3(.57,.74,1.),vec3(1.,.86,.68),warmth);
    vec3 col=tint*point.r*(.64+2.6*point.r)*visible;
    float m=length(d-moon);
    vec2 q=d.xz/(max(.0,d.y)+.08);
    vec2 wind=q*vec2(.098,.154)-seconds*vec2(.016,.004);
    vec4 detail=texture2D(noiseMap,wind*2.62+seconds*.006);
    vec2 warp=(detail.gb-.5)*.069;
    float base=texture2D(noiseMap,wind+warp).r;
    float edge=texture2D(noiseMap,wind+warp+vec2(.001,-.008)).r;
    float cover=smoothstep(.51,.76,mix(base,detail.a,.19));
    col*=1.-.91*cover;

    // Vapour only catches the light close to the moving moon.
    if(m<.52) {
      float halo=exp(-19.*max(m-.076,0.))*(1.-smoothstep(.31,.52,m));
      vec3 silver=vec3(.79,.88,.94);
      vec3 disc=silver*.29*halo;
      if(m<.089) {
        vec3 right=normalize(cross(moon,vec3(0,1,0)));
        vec2 p=vec2(dot(d,right),dot(d,cross(right,moon)))/.083;
        vec3 n=vec3(p,sqrt(max(0.,1.-dot(p,p))));
        vec2 t=p/(1.+n.z*.42);
        vec4 seas=texture2D(noiseMap,t*.24+.42);
        vec4 pits=texture2D(noiseMap,t*.73+.19);
        float rock=.18+smoothstep(.36,.6,seas.b*.76+pits.r*.24)*1.43+seas.a*.28+pits.a*.24;
        float sun=smoothstep(-.44,1.,dot(n,normalize(vec3(-.44,.2,.9))));
        disc=mix(disc,silver*rock*(.47+.63*sun)+vec3(.064,.076,.085),1.-smoothstep(.082,.084,m));
      }
      vec3 vapour=silver*exp(-9.*m)*(.18+1.2*max(0.,base-edge));
      disc=mix(disc,vapour,cover*.72);
      col=col*smoothstep(.08,.14,m)+disc*openSky;
    }
    return col;
  }`;

const water=light+heavens+`
  varying vec3 world;
  void main(){
    vec2 uv=world.xz*vec2(.25,.62);
    vec2 n=texture2D(noiseMap,uv+seconds*vec2(-.017,.03)).gb-.5;
    n+=texture2D(noiseMap,uv*2.43-seconds*vec2(.025,.01)).ar-.5;
    n+=.4*(texture2D(noiseMap,uv*5.91+seconds*vec2(.051,.042)).gb-.5);
    vec3 V=world-cameraPosition;
    vec3 d=reflect(normalize(V),normalize(vec3(n.x*.16,1.,n.y*.23)));
    float m=length(d-moon);
    float sun=length(normalize(d.xz)-normalize(moon.xz));
    vec3 c=skyColour(d,1.)*(.19+.26*(1.-d.y))+vec3(.002,.006,.009);
    c+=vec3(.63,.87,1.)*(.24*exp(-m*16.)+pow(max(0.,n.x+n.y+.16),4.)*2.*exp(-sun*4.));
    vec2 shore=world.xz+n*.53;
    c+=groundLight(shore+d.xz*2.5).rgb*.17;
    c+=groundLight(shore+d.xz*1.5).rgb*.09;
    c+=groundLight(shore).rgb*.12;
    gl_FragColor=vec4(c*visibility,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// The floor receives reflected moonlight. Only the nearest mushrooms and
// the sunlight at the entrance can throw any light onto the black shell.
const night=`
  float shelter(vec3 wp){
    float tunnel=1.-smoothstep(1.34,2.4,abs(wp.x))*smoothstep(-2.87,.2,wp.z);
    return tunnel*(1.-smoothstep(2.42,5.16,wp.z));
  }
  vec3 nightColour(vec3 p,vec3 n,vec3 colour,float wall){
    vec4 glow=groundLight(p.xz);
    float rise=p.y-(glow.a*8.-6.);
    float direct=max(0.,dot(n,moon));
    vec3 reflected=vec3(.062,.092,.13)+vec3(.14,.19,.25)*direct;
    float distanceLoss=exp(-.027*distance(p,cameraPosition));
    vec3 result=colour*reflected*(1.-wall);
    result+=glow.rgb*(.024+colour*1.96)*exp(-1.17*abs(rise))*(.66+.34*n.y);
    float spill=smoothstep(-2.87,4.8,p.z)*(.38+.6*max(0.,n.z)+.32*max(0.,n.y));
    vec3 bounce=vec3(.39,.297,.21)*spill;
    bounce+=vec3(.035,.044,.052)*exp(-.57*abs(p.z-1.6))*(.48+.38*abs(n.y));
    return result*visibility*distanceLoss+colour*bounce*(1.-wall);
  }
`;

function shade(mat,uniforms,stone) {
  const patch=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-cave-3';
  mat.onBeforeCompile=(shader,renderer)=>{
    patch(shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    if(stone)shader.vertexShader='attribute vec2 aStone; varying vec2 rockZone;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n rockZone=aStone;');
    const header=stone?'varying vec2 rockZone;\n'+heavens:'';
    shader.fragmentShader=light+header+night+shader.fragmentShader
      .replace('#include <tonemapping_fragment>',`
        float hollow=${stone?'rockZone.x<0.?shelter(vWP):rockZone.x':'shelter(vWP)'};
        if(hollow>.001) {
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 result=nightColour(vWP,n,diffuseColor.rgb,${stone?'rockZone.y':'0.'});
          ${stone?`
            if(rockZone.y>0.) {
              float clearance=vWP.y+2.96*(bz.g-.5)+.57*(rk.r-.5);
              float opening=rockZone.y*smoothstep(-2.75,.22,clearance);
              result+=skyColour(normalize(vWP-cameraPosition),opening)*visibility;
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
  const lake=new T.Mesh(new T.PlaneGeometry(22,25),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 world;
      void main(){ world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }`,
    fragmentShader:water
  }));
  lake.rotation.x=-Math.PI/2;lake.position.set(0,world.water,-18.47);
  world.scene.add(lake);
  return orbit=>{
    const phase=orbit*.075-.32;
    moon.value.set(Math.sin(phase),.42+.061*Math.sin(phase*2),-Math.cos(phase)).normalize();
  };
}
