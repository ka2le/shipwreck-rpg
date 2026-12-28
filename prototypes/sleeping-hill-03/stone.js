import * as T from 'three';
import { Geo, Rand, TAU, place, smooth } from '../valley-01/util.js';
import { boulder, stoneShape } from '../valley-sword-01/environment/valley/mineral.js';
import { swap } from '../valley-sword-01/environment/valley/ground.js';
import { anchoredMineral } from '../sleeping-hill-02/wood.js';
import { path, poolLevel, poolRise } from '../sleeping-hill-02/land.js';

const vent={x:.18,y:9.52,z:-3.3};

// Two lips of one folded bed. Cut the top along a fault and expose the
// darker, damp inner walls. Both shoulders taper back into the old ridge.
function crown(g,noise) {
  for(const side of [-1,1]) {
    const points=[], data=[], rows=48, cols=26;
    for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
      const u=(side>0?j:cols-j-1)/(cols-1), v=(i/(rows-1)-.5)*2;
      const z=vent.z-1.89*v+.15*u*side+.09*u*noise.n2(v*7,u*3);
      const dz=z-vent.z;
      const split=vent.x-.51*dz+.097*Math.sin(dz*4)+.083*noise.n2(54,dz*4.3);
      const width=(side>0?1.14:1.34)*(1-.34*Math.abs(v))+.12*noise.n2(v*4,4);
      const x=split+side*(.003+.041*smooth(.46,.02,Math.abs(dz))+u*width);
      const grain=.09*noise.n2(x*3.1,z*2.7)+.034*noise.n2(x*10.4,z*13);
      const lip=(1-smooth(0,.067,u))*(.23+.77*smooth(.92,.03,Math.abs(dz)));
      const bevel=Math.max(0,(Math.abs(v)-.52)*2.12+u*.31,(u-.58)*2.34+.17*Math.abs(v));
      // Take the inside of the crack down into solid rock, including at
      // the narrow end seen in silhouette from the opposite bank.
      const y=vent.y+.31+grain-.078*side+.13*dz-.29*u-.43*lip-2.38*bevel-(u===0?1.67:0);
      points.push(x,y,z);
      data.push([(y-.26*x+.14*z)*1.6,lip,lip*.92,.28+.72*(1-lip)*(1-smooth(.12,.65,bevel))]);
    }
    g.surface(rows,cols,points,false,()=>[0,0],(i,j)=>[data[i*cols+j]]);
  }
}

// Keep grain and the ochre veins in the same local coordinates as each
// stone's moss. The whole valley uses the same displaced daylight normal.
function weather(rock) {
  const compile=rock.onBeforeCompile;
  rock.customProgramCacheKey=()=>'weathered-hillside';
  rock.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(cR, cM, mw);',`
      vec2 grainUV=vec2(dot(vWP,vec3(.69,.24,.47)),dot(vWP,vec3(.41,.72,-.51)));
      vec4 flakes=texture2D(uRock,grainUV*3.8);
      float layer=dot(vWP,vec3(-.25,1.,.18))+.113*bz.g+.047*rk.a+.022*flakes.r;
      float line=abs(fract(layer*3.38)-.5);
      float vein=(1.-smoothstep(.012,.065,line))*smoothstep(.38,.68,bz.r);
      float lichen=smoothstep(.57,.74,.54*bz.b+.22*bm.r+.24*flakes.r);
      cR*=.68+flakes.r*.74;
      cR+=vec3(.114,.1,.091)*vein;
      cR=mix(cR,vec3(.29,.194,.049)*(.59+bm.r),lichen*.72);
      mw*=.78+.22*smoothstep(.15,.55,bm.r);
      diffuseColor.rgb=mix(cR,cM*(.7+bm.r*.72),mw);`);
  };
}

function talus({root,terrain,noise,seed,Q},material) {
  const r=Rand(seed+508), pieces=[];
  function chip(x,z,k) {
    const y=terrain.height(x,z), n=terrain.normal(x,z);
    const m=place(x,y-k*.22,z,r()*TAU,k,n,.91,k*r.range(.49,.96),k*r.range(.64,1.51));
    pieces.push({m,y:m.elements[13],rise:terrain.swell(x,z)});
    if(k>.12) terrain.shade(x,z,k*1.84);
  }
  // Fallen wedges collect low on the downhill side, with a skirt of
  // small chips. Preserve the middle of the footpath between the birches.
  for(const [x,z,radius] of [[-3.1,29.3,1.28],[3.3,23,1.53],[-4.7,16,1.13],
    [4.3,8.5,1.28],[-4.25,4.7,1.12],[-.65,-2,1.12],[.45,-3.6,1.44]]) {
    const n=terrain.normal(x,z), az=Math.atan2(n.z,n.x);
    for(let i=0;i<36;i++) {
      const a=az+r.gauss()*2, d=radius*r.range(.5,1.74), u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;
      if(path(u,v)>.98) chip(u,v,(.058+.47*r()**3)*smooth(2,.76,d/radius));
    }
  }
  for(let i=0;i<1850;i++) {
    const x=r.range(-12,12),z=r.range(-11,-2),d=terrain.shore(x,z);
    if(d>.59 && d<1.17 && noise.n2(x*.86,z*.61)>-.23) chip(x,z,.025+.146*r()**3);
  }
  for(let i=0;i<340;i++) {
    const x=r.range(-2.2,2.2),z=r.range(5,35);
    if(path(x,z)<1.02) chip(x,z,.014+.064*r()**2);
  }
  const pebbles=new T.InstancedMesh(stoneShape(noise,831,5,8),material,pieces.length);
  pebbles.layers.set(1);
  pebbles.receiveShadow=true;
  pebbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pieces.forEach(({m},i)=>pebbles.setMatrixAt(i,m));
  pebbles.computeBoundingSphere();
  pebbles.boundingSphere.radius+=4;
  root.add(pebbles);
  return (t,eye)=>{
    pebbles.visible=Math.abs(eye.x)<32 && eye.z>-29 && !(Q.name==='phone' && eye.z>39);
    if(!pebbles.visible) return;
    for(let i=0;i<pieces.length;i++) {
      const p=pieces[i];
      pebbles.instanceMatrix.array[i*16+13]=p.y+p.rise*t;
    }
    pebbles.instanceMatrix.needsUpdate=true;
  };
}

// Thin curls of condensate released along the split only as the hill
// exhales. Each expands, rises and drifts apart before the next inhale.
function steam({root,shared}) {
  const g=new Geo({aAge:1});
  for(let i=0;i<22;i++) {
    const k=g.count;
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]) g.v(x,y,0,0,0,1,x,y,[i/22]);
    g.tri(k,k+1,k+2); g.tri(k+2,k+1,k+3);
  }
  const phase={value:0};
  const mist=new T.Mesh(g.build(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{uPhase:phase,uNoise:shared.uNoise},
    vertexShader:`
      attribute float aAge;
      varying vec2 vUV;
      varying float vFade,vAge;
      uniform float uPhase;
      void main(){
        float life=fract(aAge+uPhase*.61);
        float strength=smoothstep(0.,1.15,uPhase-life*.96)*(1.-smoothstep(3.,5.25,uPhase));
        float curl=life*7.+uPhase*2.4;
        vec3 p=vec3(life*(.41*life+.15*sin(curl)),life*1.8,.12*sin(aAge*32.)+.21*life*cos(curl));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=position.xy*(.12+life*.59);
        gl_Position=projectionMatrix*mv;
        vAge=aAge;
        vFade=strength*(1.-life)*(1.-life)*smoothstep(0.,.12,life);
        vUV=uv;
      }`,
    fragmentShader:`
      uniform sampler2D uNoise;
      uniform float uPhase;
      varying vec2 vUV;
      varying float vFade,vAge;
      void main(){
        vec2 st=vUV*vec2(.24,.18)+vec2(vAge*2.,vAge-uPhase*.085);
        vec3 n=texture2D(uNoise,st).rgb;
        float density=smoothstep(.23,.74,n.r+.26*(n.g-.5));
        float edge=1.-smoothstep(.05,.96,length(vUV)+.23*(n.b-.5));
        gl_FragColor=vec4(vec3(.94,1.03,1.06),density*edge*vFade*.37);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mist.name='Exhalation';
  mist.layers.set(1);
  mist.renderOrder=3;
  mist.geometry.boundingSphere.radius+=2;
  root.add(mist);
  return (t,eye)=>{
    phase.value=shared.uTime.value%9.7-4.05;
    mist.position.set(vent.x,vent.y+poolRise*t,vent.z);
    mist.visible=phase.value>0 && phase.value<5.25 && Math.hypot(eye.x,eye.z+3)<34;
  };
}

export function outcrop(env) {
  const {root,noise,mats,terrain}=env;
  weather(mats.rock);
  const material=anchoredMineral(mats.rock), g=new Geo({aFault:4});
  crown(g,noise);
  // Shorter ledges run in the same direction as the old exposed seam.
  for(const [x,z,rx,ry,rz,yaw] of [
    [-.94,-2.62,.49,.97,1.19,-.4],[.88,-3.82,.64,.78,1.42,-.33],
    [.31,-4.75,.59,.79,1.14,-.38],[-1.21,-4.46,.63,.54,.91,-.41],
    [-6.25,-4.75,.94,.52,1.32,-.51],[-5.44,-5.42,.51,.36,1.03,-.39],
    [-9.2,-8.84,1.02,.79,1.19,-.52],[-8.23,-8.96,.68,.67,.95,-.35],
    [6.57,-3.76,.51,.39,1.02,-.48],[6.79,-4.67,.42,.33,.92,-.42],
    [9.47,-8.13,1.26,.84,1.34,-.69],[8.95,-7.56,1.01,.67,1.2,-.44]
  ]) {
    const y=terrain.height(x,z)-ry*.31;
    boulder(g,noise,481+g.count,14,24,{x,y,z,rx,ry,rz,yaw,damp:smooth(poolLevel+.56,poolLevel,y)*.63});
    terrain.shade(x,z,(rx+rz)*.89);
  }
  const shelf=new T.InstancedMesh(g.build(),material,1);
  shelf.castShadow=shelf.receiveShadow=true;
  shelf.computeBoundingSphere();
  shelf.boundingSphere.radius+=poolRise;
  root.add(shelf);
  const chips=talus(env,material), plume=steam(env);
  return (t,eye)=>{
    shelf.instanceMatrix.array[13]=poolRise*t;
    shelf.instanceMatrix.needsUpdate=true;
    chips(t,eye);
    plume(t,eye);
  };
}
