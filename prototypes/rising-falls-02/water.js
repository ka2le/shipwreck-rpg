import { Points, ShaderMaterial } from 'three';
import { FALLS } from '../valley-sword-01/environment/valley/gorge.js';
import { VALLEY_AIR } from '../valley-sword-01/environment/valley/ground.js';

const water=/* glsl */`
  uniform sampler2D uNoise, uWater;
  uniform float uTime, uDay;
  uniform vec3 uImpact;
  varying vec3 vP;
  ${VALLEY_AIR}
`;
const out=`#include <tonemapping_fragment>
  #include <colorspace_fragment>`;

// Keep the broad swells of the nine sheets, but let small ripples live
// in their normals so that adjacent strips don't fold through one another.
const lift=/* glsl */`
  attribute vec3 aFilm; uniform sampler2D uNoise; uniform float uTime;
  varying vec2 vRun; varying vec3 vFilm, vP, vN;
  void main(){
    vRun=vec2(uv.x+aFilm.x*22.,uv.y-uTime);
    vec3 n=texture2D(uNoise,vRun*vec2(.078,.22)).rgb-.5;
    float t=max(0.,uv.y);
    vP=position+n*vec3(.11+t*(.49+.18*abs(aFilm.y)),.34,.08+t*.25);
    vN=normal;
    vFilm=vec3(t,aFilm.yz);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`;

// vRun.y follows the parcel's flight time. The same small curl that is
// metres long at the foot of the falls bunches up as it clears the lip.
const falls=/* glsl */`
  ${water}
  varying vec2 vRun; varying vec3 vFilm, vN;
  void main(){
    float t=vFilm.x, side=abs(vFilm.y), mass=vFilm.z;
    float steep=smoothstep(.03,1.15,t), broken=smoothstep(.86,3.18,t);
    vec2 p=vRun;
    vec3 fold=texture2D(uNoise,p*vec2(.107,.21)).rgb-.5;
    p.x+=fold.r*(.28+.57*broken);
    vec3 curl=texture2D(uNoise,p*vec2(.46,.79)+fold.gb*.09).rgb-.5;
    p.x+=curl.g*(.105+.25*broken);
    vec3 flutes=texture2D(uNoise,p*vec2(1.48,1.04)+curl.gb*.084).rgb-.5;
    vec2 q=p*vec2(.7,1.73)+curl.rg*.07+flutes.gb*.013;
    vec4 wave=texture2D(uWater,q);
    vec4 lace=texture2D(uWater,q*vec2(3.21,4.36)+wave.gb*.072);
    float grain=texture2D(uNoise,q*vec2(4.21,8.4)).g;
    float billow=fold.g*.86+curl.r*.65+flutes.g*.45;
    float ridge=billow+flutes.r*.32+.5*(wave.r-.57);
    float fringe=side+.46*fold.r+.39*curl.b+.22*flutes.g;
    float thickness=mass+ridge*(.79+.44*broken)-.17*side-.33*broken;
    float alpha=(1.-smoothstep(.75,.99,side))*(1.-smoothstep(.56,1.07,fringe));
    alpha*=smoothstep(-.06,.68,thickness)*(.45+.53*mass);
    alpha*=smoothstep(.03,2.4,vP.y-uImpact.y)*smoothstep(.36,1.68,distance(cameraPosition,vP));

    // The sheltered folds transmit green light. A split in a fold catches
    // a narrow reflection of sky, then tears into white aerated streaks.
    vec3 V=normalize(cameraPosition-vP);
    vec3 N=normalize(vN+vec3(wave.g-.5,wave.b-.5,flutes.r)*.61
      +vec3(lace.gb-.5,lace.g-.5)*.24);
    vec3 R=reflect(-V,N);
    float rim=1.-clamp(abs(dot(N,V)),0.,1.);
    float sky=smoothstep(.33,.9,R.y-.52*abs(R.z));
    float glint=pow(max(0.,dot(R,uSunDir)),95.);
    float light=smoothstep(32.,53.,vP.y-uImpact.y-(vP.z-uImpact.z)*.74+fold.b*4.);
    float gathered=wave.a*.66+lace.a*.34;
    float stream=smoothstep(-.23,.31,ridge+.17*mass);
    vec3 glass=mix(vec3(.006,.037,.053),vec3(.023,.233,.248),stream);
    glass+=vec3(.19,.37,.45)*(gathered*.48+sky*.5+rim*rim*.22);
    float foam=smoothstep(.14,.46,ridge+.14*steep+.095*broken+.14*side+(lace.r-.56)*.49);
    float bubbles=smoothstep(.52,.89,lace.r+.23*flutes.r+(grain-.5)*.65);
    foam+=bubbles*(1.-foam)*(.18+.4*stream);
    vec3 white=mix(vec3(.21,.42,.52),vec3(1.58,1.67,1.71),
      clamp(.19+billow+N.z*.42+.68*(grain-.5)+.50*(lace.r-.56),0.,1.));
    vec3 c=mix(glass,white,foam)*mix(vec3(.60,.74,.85),vec3(1.42,1.21,.99),light);
    c+=vec3(1.,.91,.73)*(glint*3.1*light+.51*smoothstep(.41,.76,gathered)*rim);
    gl_FragColor=vec4(valleyAir(c*(.40+.60*uDay),vP),alpha);
    ${out}
  }`;

// Reuse the pool's surveyed current. The two samples overlap so the ripples
// bend around each rock without stretching endlessly or resetting together.
const pool=/* glsl */`
  ${water}
  varying vec4 vRun; varying vec2 vFlow;
  void main(){
    vec2 p=vP.xz-uImpact.xz;
    float edge=vRun.y, churn=vRun.z, depth=max(vRun.x,0.);
    vec3 warp=texture2D(uNoise,p*.069).rgb-.5;
    float phase=fract(uTime*.45+warp.g*.51);
    vec2 q=p*.205+warp.rb*.28, push=vFlow*.54;
    vec4 wave=mix(texture2D(uWater,q-phase*push),
                  texture2D(uWater,q+.47-fract(phase+.5)*push),abs(2.*phase-1.));
    vec2 drift=p-vec2(uTime*1.08,0.);
    vec4 ripples=texture2D(uWater,drift*vec2(.34,.51)+wave.gb*.093);
    vec4 froth=texture2D(uWater,drift*vec2(.87,1.42)+ripples.gb*.14);
    vec3 V=normalize(cameraPosition-vP);
    vec2 bend=(wave.gb-.5+.58*(ripples.gb-.5)+.32*(froth.gb-.5))*(.77+.84*churn+.34*edge);
    vec3 N=normalize(vec3(bend.x,1.,bend.y)), R=reflect(-V,N);
    float openSky=smoothstep(.25,.70,R.y-(2.56+warp.b)*abs(R.z)+.49*warp.g);
    float face=(1.-smoothstep(.06,.26,abs(R.z+p.y/max(p.x,1.))))*max(-R.x,0.);
    float fresnel=pow(1.-clamp(dot(N,V),0.,1.),4.);
    vec3 reflected=mix(vec3(.013,.029,.035),vec3(.74,1.03,1.26),max(openSky,face));
    reflected*=.69+.55*smoothstep(-.24,.19,warp.g+.12*warp.r);
    float slot=1.-smoothstep(1.,6.,abs(p.y+.83+2.6*warp.g+.96*warp.r));
    vec3 bed=mix(vec3(.016,.052,.054),vec3(.009,.139,.151),slot*.76+churn*.24);
    bed*=.68+wave.a+.42*ripples.a+.57*warp.b;
    vec3 c=mix(bed,reflected,.09+.73*fresnel);
    c+=vec3(.023,.096,.105)*churn*churn;
    float slick=sin(1.43*vRun.w-uTime*2.7+warp.g*4.)*.093*churn;
    float shoal=.43*edge+.23*churn+.29*churn*churn+.17*warp.r+.30*warp.b+slick;
    float foam=smoothstep(.88,1.12,wave.r*.65+ripples.r*.31+shoal+(froth.r-.42)*.52);
    c=mix(c,vec3(.55,.78,.85)*(.27+.91*froth.r+.72*warp.g),foam);
    c+=vec3(.47,.79,.92)*smoothstep(.60,.88,froth.a)*face;
    float alpha=mix(.43,.98,smoothstep(.0,.78,depth));
    gl_FragColor=vec4(valleyAir(c*(.37+.63*uDay),vP),max(foam,alpha));
    ${out}
  }`;

// Refraction darkens the sky-facing half of a bead and concentrates light
// along the opposite edge. Keep small drops legible as a single highlight.
const bead=/* glsl */`
  vec4 bead(vec2 p,float seed){
    float r=dot(p,p);
    float rim=smoothstep(.25,.79,r);
    float glint=1.-smoothstep(.01,.18,length(p+vec2(.26,.39)));
    float shine=smoothstep(.21,.89,p.y+.53*p.x);
    vec3 c=mix(vec3(.06,.26,.34),vec3(.79,1.21,1.46),.28+rim*.68);
    c+=vec3(1.72,1.53,1.13)*(glint+shine*.62)*(.52+seed);
    return vec4(c,(1.-smoothstep(.61,1.,r))*(.38+.52*rim+glint+shine));
  }`;
const spindrift=/* glsl */`
  varying vec2 vDrop;
  ${bead}
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    p.x*=1.44;
    p.y*=1.08;
    gl_FragColor=bead(p,vDrop.y);
    gl_FragColor.a*=vDrop.x;
    ${out}
  }`;

// The crest breaks above the lip in short, related jets. Every bead has
// its own launch time, but the beads in a jet share a stream and a pulse.
function crest(spray) {
  const {uTime,uPx,uImpact}=spray.material.uniforms;
  const material=new ShaderMaterial({
    name:'crest-spray', transparent:true, depthWrite:false, uniforms:{uTime,uPx,uImpact},
    vertexShader:/* glsl */`
      uniform float uTime,uPx; uniform vec3 uImpact;
      attribute vec4 aGo; attribute vec2 aLook;
      varying vec2 vDrop;
      void main(){
        float jet=floor(fract(aGo.x)*13.);
        float lane=(jet-6.)*.92+.28*sin(jet*2.);
        // A few of the streams pull free of the falls much earlier.
        // Trace their longer arcs from the pool to the same broken lip.
        bool longJet=aGo.y<0.;
        float span=longJet ? 4.12 : 1.72;
        float phase=fract(aGo.w-uTime/span);
        float t=(phase-1.)*span+.84;
        float pulse=sin(jet*31.+(uTime+t)*5.);
        float spread=fract(aGo.z);
        float h=${FALLS.top-FALLS.pool}.+1.33+.36*pulse+spread*spread*.68;
        float speed=longJet ? 5.57-.063*abs(lane) : 4.4+.74*sin(jet);
        vec3 p=uImpact+vec3(-2.12-t*speed+.24*pulse,
          h-4.905*t*t,lane*(1.-t*.11)+.19*pulse+spread*(aLook.y-.5));
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float size=(.018+.065*aLook.y)*uPx/max(.1,-mv.z);
        gl_PointSize=clamp(size,1.,16.);
        float fade=smoothstep(.01,.22,phase)*(1.-smoothstep(.73,.97,phase));
        vDrop=vec2(fade*smoothstep(.5,1.7,-mv.z)*min(1.,size)*.89,aLook.y);
      }`,
    fragmentShader:spindrift
  });
  const mist=new Points(spray.geometry,material);
  mist.name=material.name;
  mist.renderOrder=10;
  spray.parent.add(mist);
}

export function dressWater(scene) {
  scene.getObjectByName('gorge-falls').material.vertexShader=lift;
  crest(scene.getObjectByName('gorge-spray'));
  for(const [name,shader] of [['gorge-falls',falls],['gorge-pool',pool],['rising-spray',spindrift]]) {
    const {material}=scene.getObjectByName(name);
    material.fragmentShader=shader;
    material.needsUpdate=true;
  }
}
