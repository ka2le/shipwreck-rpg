// One painted sky for the sunny courses: a clean gradient, a soft sun and puffs of cloud along the horizon.
import * as THREE from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// Two rows of clouds, near ones large and low. White on top, a cool shade beneath and a flat, faded foot.
let page;
function cloudPage() {
  if(page) return page;
  const W=2048, H=512, R=Rand(31), canvas=document.createElement('canvas'), c=canvas.getContext('2d');
  canvas.width=W; canvas.height=H;
  const one=document.createElement('canvas'), o=one.getContext('2d');
  one.width=640; one.height=320;
  function cloud(x,y,size) {
    o.globalCompositeOperation='source-over';
    o.clearRect(0,0,640,320);
    const puffs=[], n=9;
    for(let i=0;i<n;i++) {
      const u=(i+.5)/n*2-1, r=(34+62*(1-u*u))*R.range(.82,1.12);
      puffs.push([320+u*205,212-r*.42-R.range(0,26)*(1-u*u),r]);
    }
    for(let i=0;i<4;i++) puffs.push([320+R.range(-95,95),150-R.range(0,42),R.range(46,72)]);
    puffs.sort((a,b)=>a[1]-b[1]);
    for(const [px,py,r] of puffs) {
      const g=o.createRadialGradient(px-r*.24,py-r*.42,r*.12,px,py,r);
      g.addColorStop(0,'#ffffff'); g.addColorStop(.62,'#fbfdff'); g.addColorStop(.9,'#dfeafb'); g.addColorStop(.985,'#d3e2f8'); g.addColorStop(1,'#d3e2f800');
      o.fillStyle=g;
      o.beginPath(); o.arc(px,py,r,0,TAU); o.fill();
    }
    o.globalCompositeOperation='destination-out';
    const foot=o.createLinearGradient(0,186,0,252);
    foot.addColorStop(0,'#0000'); foot.addColorStop(1,'#000f');
    o.fillStyle=foot; o.fillRect(0,186,640,134);
    for(const dx of [-W,0,W]) c.drawImage(one,x+dx-320*size,H-y-200*size,640*size,320*size);
  }
  // Leave the sky open overhead. Low, small clouds suggest distance.
  for(let i=0;i<9;i++) cloud((i+R())/9*W,R.range(20,74),R.range(.26,.42));
  for(let i=0;i<6;i++) cloud((i+.2+R()*.6)/6*W,R.range(118,235),R.range(.5,.92));
  page=new THREE.CanvasTexture(canvas);
  page.colorSpace=THREE.SRGBColorSpace;
  page.wrapS=THREE.RepeatWrapping;
  page.generateMipmaps=false;
  page.minFilter=THREE.LinearFilter;
  return page;
}

// Colours are what reaches the screen. sun is a direction, turn moves the clouds around the horizon.
export function createSky({low='#dff5ff',mid='#8fd3ff',top='#3f9df5',cloud='#ffffff',sun=[.4,.5,-.8],glow='#fff0b8',shine=.5,turn=0,veil=1,below=low}={}) {
  const color=c=>({value:new THREE.Color(c)}), uTime={value:0};
  const material=new THREE.ShaderMaterial({
    name:'toy-sky',side:THREE.BackSide,depthWrite:false,toneMapped:false,fog:false,
    uniforms:{uTime,uLow:color(low),uMid:color(mid),uTop:color(top),uBelow:color(below),uCloud:color(cloud),uGlow:color(glow),
      uShine:{value:shine},uTurn:{value:turn},uVeil:{value:veil},uSun:{value:new THREE.Vector3(...sun).normalize()},uPage:{value:cloudPage()}},
    vertexShader:`varying vec3 vRay;
      void main(){ vRay=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`,
    fragmentShader:`uniform vec3 uLow,uMid,uTop,uBelow,uCloud,uGlow,uSun; uniform float uTime,uShine,uTurn,uVeil; uniform sampler2D uPage; varying vec3 vRay;
      void main(){
        vec3 d=normalize(vRay); float h=d.y;
        vec3 c=mix(uLow,uMid,smoothstep(.0,.26,h));
        c=mix(c,uTop,smoothstep(.16,.82,h));
        c=mix(uBelow,c,smoothstep(-.09,.01,h));
        float s=max(dot(d,uSun),0.);
        c+=uGlow*(pow(s,10.)*.34+pow(s,90.)*.5)*uShine;
        c=mix(c,vec3(1.,.98,.88),smoothstep(.9972,.9984,s)*step(.01,uShine));
        vec4 puff=texture2D(uPage,vec2(atan(d.x,-d.z)*.31830989+uTurn+uTime*.0011,h*1.72));
        c=mix(c,puff.rgb*uCloud,puff.a*uVeil*smoothstep(.0,.03,h)*smoothstep(.575,.5,h));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),material);
  dome.name='toy-sky';
  dome.frustumCulled=false;
  dome.renderOrder=12; // after the solid world, so hidden sky costs nothing
  dome.matrixAutoUpdate=true;
  return {dome,update(time,camera) { uTime.value=time; dome.position.copy(camera.position); dome.scale.setScalar(camera.far*.9); }};
}
