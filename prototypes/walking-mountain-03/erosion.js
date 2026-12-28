import {DataTexture, LinearFilter} from 'three';
import {lerp, smooth, TAU} from '../valley-01/util.js';
import {FLOOR} from '../valley-sword-01/environment/valley/geography.js';
import {swap} from '../valley-sword-01/environment/valley/ground.js';
import {lattice} from '../valley-sword-01/environment/valley/relief.js';
import {CEILING} from '../valley-sword-01/environment/valley/roam.js';

const {abs, cos, floor, hypot, imul, max, sin, sqrt}=Math;
const foot=CEILING+20;

// Follow the mountain as a whole. A joint in the underlying rock shouldn't
// turn an entire drainage channel. Average the survey before taking slopes.
const surveys=new WeakMap();
function watershed(base) {
  if (!surveys.has(base)) {
    const grid=lattice({x:-2720,z:-3120,nx:69,nz:59,step:80});
    for (let j=0; j<grid.nz; j++) for (let i=0; i<grid.nx; i++) {
      const x=grid.x0+i*grid.step, z=grid.z0+j*grid.step;
      grid.data[j*grid.nx+i]=(base(x-20,z-20)+base(x+20,z-20)+base(x-20,z+20)+base(x+20,z+20))*.25;
    }
    surveys.set(base,grid.at);
  }
  return surveys.get(base);
}

// Rune Skovbo Johansen's gradient-directed erosion idea (see erosion.md).
// Blend waves around local pivots, so a change of slope turns the gullies
// in place. Return both the relief and the cross-slope direction it adds.
function flutes(x,z,nx,nz) {
  const i=floor(x), j=floor(z);
  let height=0, side=0, total=0;
  for (let b=j-1; b<=j+1; b++) for (let a=i-1; a<=i+1; a++) {
    let s=imul(a,0x9e3779b1)^imul(b,0x85ebca77);
    s=imul(s^(s>>>15),0x27d4eb2d);
    const u=x-a-.12-.76*(s&65535)/65536, v=z-b-.12-.76*(s>>>16)/65536;
    const k=1-u*u-v*v;
    if (k<=0) continue;
    const w=k*k, phase=TAU*.86*(u*nx+v*nz);
    total+=w;
    height+=w*cos(phase);
    side-=w*sin(phase);
  }
  // Where phases almost cancel, let a channel die away instead of
  // amplifying the residual to a spike.
  const scale=1/max(.001,.47*total,sqrt(height*height+side*side));
  return [height*scale,side*scale];
}

function rim(x,z,y) {
  const dx=x-FLOOR.x, dz=z-FLOOR.z;
  const radius=hypot(dx/FLOOR.a,dz/FLOOR.b);
  return smooth(1.95,2.55,radius)*smooth(2100,1700,hypot(dx,dz))*smooth(foot,227,y);
}

export function erodeMountains(x,z,y,base) {
  if (y<=foot) return y;
  const band=rim(x,z,y);
  if (!band) return y;
  const face=watershed(base);
  const dx=face(x+40,z)-face(x-40,z), dz=face(x,z+40)-face(x,z-40);
  const rise=hypot(dx,dz);
  const mask=band*smooth(.08,.51,rise/80);
  if (!mask) return y;

  // Each tributary follows the bank formed by its parent. Retain the ridge
  // or trough itself when the direction reverses across the centre line.
  let nx=-dz/rise, nz=dx/rise, spacing=102, depth=15;
  let weight=1, profile=0, relief=0;
  for (let i=0; i<4; i++) {
    const [wave,side]=flutes(x/spacing+31*i,z/spacing-13*i,nx,nz);
    profile=lerp(profile,wave,weight);
    relief+=depth*profile;
    weight*=smooth(0,.47,abs(side));
    const turn=.72*Math.sign(side);
    const scale=1/sqrt(1+turn*turn);
    [nx,nz]=[(nx-turn*nz)*scale,(nz+turn*nx)*scale];
    spacing*=.51;
    depth*=.48;
  }
  return y+mask*relief;
}

// The distant grid is sampled every 12–24 m depending on detail. Retain
// the tributaries between vertices in a world-space normal map. Its blue
// channel records hollows where snow collects, alpha the eroded area.
async function cliffs(base,height) {
  const width=1152, rows=960, step=4;
  const h=new Float32Array(width*rows), rgba=new Uint8ClampedArray(h.length*4);
  const face=watershed(base);
  let time=performance.now();
  for (let j=0,k=0; j<rows; j++) {
    const z=(j+.5)*step-2688;
    for (let i=0; i<width; i++,k++) {
      const x=(i+.5)*step-2304, y=base(x,z);
      h[k]=height(x,z,y,base);
      if (y<=foot || h[k]<=foot || i<3 || i>=width-3 || j<3 || j>=rows-3) continue;
      const band=rim(x,z,y);
      if (!band) continue;
      const rise=hypot(face(x+40,z)-face(x-40,z),face(x,z+40)-face(x,z-40));
      rgba[4*k+3]=255*band*smooth(.08,.36,rise/80);
    }
    if (performance.now()-time>22) {
      await new Promise(resolve=>setTimeout(resolve,0));
      time=performance.now();
    }
  }
  for (let j=3; j<rows-3; j++) for (let i=3; i<width-3; i++) {
    const k=j*width+i, x=h[k-1]-h[k+1], z=h[k-width]-h[k+width];
    const length=hypot(x,2*step,z);
    rgba[4*k]=127.5*(1+x/length);
    rgba[4*k+1]=127.5*(1+z/length);
    // Measure the banks on both sides at 4 and 12 metres. An inclined
    // plane cancels out, while each runnel forms a local minimum.
    const near=(h[k-1]+h[k+1]+h[k-width]+h[k+width])*.25-h[k];
    const wide=(h[k-3]+h[k+3]+h[k-width*3]+h[k+width*3])*.25-h[k];
    rgba[4*k+2]=127.5+near*27+wide*11;
  }
  const map=new DataTexture(new Uint8Array(rgba.buffer),width,rows);
  map.magFilter=map.minFilter=LinearFilter;
  map.needsUpdate=true;
  return map;
}

// Keep the same slate, snow and low sun as the moving ridge. Exposed
// banks shed their snow and deep cuts stay in the blue shadow of the rock.
const rock=`
  if (vWP.y>${foot}.) {
    vec4 cut=texture2D(uCliffs,(vWP.xz+vec2(2304.,2688.))/vec2(4608.,3840.));
    vec2 tilt=cut.rg*2.-1.;
    vec3 n=normalize(vec3(tilt.x,sqrt(max(0.,1.-dot(tilt,tilt))),tilt.y));
    float bed=vWP.y+.25*vWP.x-.21*vWP.z;
    vec2 face=vec2(vWP.x+.44*vWP.z,bed);
    vec4 stone=texture2D(uRock,face*.009);
    vec4 frost=texture2D(uNoise,vWP.xz*.007+vWP.y*.002);
    vec4 grain=texture2D(uNoise,face*.026+.053*frost.gb);
    float seam=1.-smoothstep(.02,.19,abs(fract(bed*.132+frost.r*4.+stone.a)-.5));
    vec3 slate=mix(vec3(.029,.039,.061),vec3(.31,.24,.188),stone.r*(.45+frost.b));
    slate*=mix(.43,1.26,frost.r)*(1.-seam*.23);
    float grade=n.y+(stone.r-.49)*.67+(frost.r-.5)*.68+(grain.g-.5)*.53;
    float snow=smoothstep(-.06,.12,(vWP.y-312.)*.0016+grade-.46+(cut.b-.5)*.83);
    vec3 mineral=mix(slate,vec3(.86,.91,1.),snow);
    vec3 lit=normalize(n+vec3((stone.gb-.5)*.46+(grain.gb-.5)*.66,0.));
    float sun=max(dot(lit,normalize(vec3(-.98,.77,.24))),0.)*(1.-cut.b*.77);
    vec3 sky=vec3(.52,.72,.95)*(.65+.26*n.y+.34*(1.-cut.b));
    vec3 c=mineral*(sky+vec3(3.47,2.24,1.15)*sun);
    float air=mix(.46,.22,smoothstep(${foot}.,420.,vWP.y))*smoothstep(80.,1600.,gd);
    vec3 haze=mix(vec3(.42,.54,.67),vec3(.28,.399,.56),smoothstep(175.,535.,vWP.y));
    float weight=cut.a*smoothstep(${foot}.,185.,vWP.y)*smoothstep(180.,290.,gd);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(c,haze,air),weight);
  }
  #include <tonemapping_fragment>`;

export async function shadeMountains(scene,land,height=erodeMountains) {
  const map=await cliffs(land.base,height);
  const materials=scene.getObjectByName('valley-ground').userData.materials;
  for (const m of materials) if (m.name==='valley-far') {
    const compile=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-gullies';
    m.onBeforeCompile=(shader,renderer)=>{
      compile(shader,renderer);
      shader.uniforms.uCliffs={value:map};
      shader.fragmentShader='uniform sampler2D uCliffs;\n'+shader.fragmentShader;
      swap(shader,'fragmentShader','#include <tonemapping_fragment>',rock);
    };
    m.needsUpdate=true;
  }
  materials[0].addEventListener('dispose',()=>map.dispose());
}
