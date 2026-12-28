import * as T from 'three';
import {Geo,Rand,Noise,lerp,smooth,TAU} from '../valley-01/util.js';

const {sin,cos,abs,hypot,max}=Math;
const light=new T.Vector3(-.89,.71,.21).normalize();
const out=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// Glacial spurs share a watershed but break in different directions.
// [x, z, height, radii, rake of the ridge seen from above]
const peaks=[
  [-136,-51,705,436,320,.82],[-85,4,571,490,208,-.42],
  [-257,27,536,312,166,-.38],[-398,-18,362,288,191,.56],
  [89,53,448,307,244,.79],[251,-74,549,345,248,-.7],
  [348,-50,392,320,228,.74],[433,83,268,261,175,-.3],
  [-336,148,253,196,183,1],[57,210,198,312,156,-.61]
];

function massif(noise) {
  const {n2,fbm,ridge}=noise;
  return (a,r)=>{
    const u=cos(a),v=sin(a);
    const rim=1 + .083*sin(5*a+.5)+.048*sin(9*a-2)+.094*fbm(3*u,3*v,4);
    const edge=smooth(.52,1,r);
    const radius=r*(1+edge*(rim-1));
    const x=776*radius*u, z=342*radius*v;
    const dx=fbm(x*.004,z*.006,4),dz=fbm(z*.004,x*.006,4);
    const X=x+56*dx, Z=z+64*dz;
    let h=0;
    for(const [px,pz,top,w,d,k] of peaks) {
      h=max(h,top*(1-hypot((X-px+k*(Z-pz))/w,(Z-pz)/d)));
    }
    const ribs=ridge(X*.008,Z*.006,5);
    const crack=ridge((x+.4*z)*.027,z*.021+1,3);
    const rock=94*ribs+41*crack+29*dx+18*dz;
    const ice=h*(.88+.20*ribs);
    const y=ice*(1-edge*.77)+rock+18+max(0,n2(x*.013,z*.012))*40;
    return new T.Vector3(x,y,z);
  };
}

// A small light-space height map bakes the shade of spires across snow
// and the tree line. Only the moving rock needs this map.
function shade(positions) {
  const W=270, depth=new Float32Array(W*W).fill(-1e4);
  const x=new T.Vector3(0,1,0).cross(light).normalize(),y=light.clone().cross(x);
  function key(p) {
    return Math.round(130+p.dot(x)/6)+W*Math.round(110+p.dot(y)/6);
  }
  for(const p of positions) {
    const k=key(p),d=light.dot(p);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const o=k+i+j*W;
      depth[o]=max(depth[o],d);
    }
  }
  return p=>{
    const d=p.dot(light), k=key(p);
    let dark=0;
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
      dark+=smooth(15,48,depth[k+i+j*W]-d);
    return 1-dark/9;
  };
}

function stone({tex,shared},limb) {
  return new T.ShaderMaterial({
    uniforms:{uNoise:shared.uNoise,uRock:{value:tex.rock},uSun:{value:light}},
    defines:limb ? {LIMB:1} : {},
    vertexShader:`
      varying vec3 vLocal,vP,vN;
      varying vec2 vLight;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vP=world.xyz; vLocal=position; vLight=uv;
        vN=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform sampler2D uRock,uNoise;
      uniform vec3 uSun;
      varying vec3 vLocal,vP,vN;
      varying vec2 vLight;
      void main() {
        vec3 N=normalize(vN);
        vec3 p=vLocal;
        float bed=p.y+.17*p.x-.21*p.z;
        vec2 face=vec2(p.x+.44*p.z,bed);
        vec2 uv=mix(face,p.xz,step(.74,abs(N.y)));
        vec4 stone=texture2D(uRock,uv*.004);
        vec4 grain=texture2D(uRock,.37+uv*.013);
        vec4 veil=texture2D(uNoise,p.xz*.0013+p.y*.00067);
        vec2 cut=(stone.gb-.5)*.51+(grain.gb-.5)*.27;
        float g=stone.r*.7+grain.r*.3;
        float slope=N.y;
        N=normalize(N+vec3(cut.x,cut.y,0.));
        vec3 slate=mix(vec3(.019,.028,.041),vec3(.244,.182,.128),g*(.45+veil.b));
        vec3 moss=mix(vec3(.019,.052,.04),vec3(.164,.187,.044),veil.g);
        float sky=.9+.25*slope;
        float sun=max(dot(N,uSun),0.);
        float bedding=bed*.077+veil.r*4.+grain.a;
        float seam=1.-smoothstep(.01,.16,abs(fract(bedding)-.5));
        slate*=mix(.53,1.36,veil.r)*(1.-seam*.51);
        float snow=0.;
        #ifdef LIMB
          slate*=1.24;
          float direct=.79*vLight.x;
          sky*=.42+.47*vLight.x;
          vec3 mineral=mix(slate,moss,smoothstep(.34,.95,slope)*.63);
        #else
          float direct=.09+.91*vLight.x;
          float frost=(p.y-181.)*.0029+(slope-.37)*1.13+(g-.49)*.87+(veil.r-.5)*.81;
          snow=smoothstep(-.03,.15,frost);
          float turf=smoothstep(.30,.70,slope)*(1.-smoothstep(80.,290.,p.y+veil.g*54.));
          vec3 mineral=mix(slate,moss,turf);
          sky*=mix(.54,1.,smoothstep(-170.,103.,p.y));
        #endif
        vec3 c=mix(mineral,vec3(.77,.85,.98),snow);
        c*=vec3(.47,.67,.95)*sky + vec3(2.93,1.84,.75)*sun*direct;
        float air=mix(.58,.215,smoothstep(362.,1120.,vP.y));
        #ifdef LIMB
          air+=.192*(1.-vLight.x);
        #endif
        air*=smoothstep(50.,1800.,distance(vP,cameraPosition))*.58+.42;
        vec3 haze=mix(vec3(.45,.58,.72),vec3(.22,.343,.54),smoothstep(560.,1280.,vP.y));
        gl_FragColor=vec4(mix(c,haze,air),1.);
        ${out}
      }`
  });
}

function trees(samples,shadow) {
  const R=Rand(125), g=new Geo();
  for(const p of samples) {
    const {x,y,z}=p;
    const h=R.range(11,30),s=shadow(p);
    const base=g.v(x,y+h,z,0,1,0,s,1);
    for(let k=0;k<4;k++) {
      const a=k*TAU/4, r=h*R.range(.16,.29);
      g.v(x+r*cos(a),y-6,z+r*sin(a),0,1,0,s,0);
    }
    for(let k=0;k<4;k++) g.tri(base,base+1+(k+1)%4,base+1+k);
  }
  return new T.Mesh(g.build(),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 vC;
      void main() {
        vec4 w=modelMatrix*vec4(position,1.);
        vC=vec3(.066,.109,.131)+uv.y*mix(vec3(.02,.031,.023),vec3(.12,.111,.032),uv.x);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`varying vec3 vC;
      void main(){ gl_FragColor=vec4(vC,1.);
      ${out}
      }`
  }));
}

export function summit(env) {
  const {quality}=env;
  const n=quality==='high'?312:quality==='low'?228:168;
  const rows=Math.floor(n*.38),lip=rows, drop=17;
  const mountain=new T.Group(), g=new Geo(), points=[], firs=[];
  const R=Rand(810), noise=Noise(4193), surface=massif(noise);
  for(let i=0;i<=lip;i++) for(let j=0;j<n;j++) {
    const p=surface(TAU*j/n,i/rows);
    if(i>rows*.58 && p.y<220 && R()<.23+.6*noise.n2(p.x*.008,p.z*.011)) firs.push(p);
    points.push(p);
  }
  // Fold the rim underneath in fractured shelves. Larger buttresses
  // hang below the shoulders while the middle opens into an arch.
  for(let i=1;i<=drop;i++) for(let j=0;j<n;j++) {
    const p=points[lip*n+j], t=i/drop;
    const dx=abs(p.x), base=-33-197*smooth(0,433,dx)*smooth(785,485,dx);
    const f=noise.fbm(.016*p.x+3,.018*p.z,3);
    const q=noise.n3(p.x*.019,t*7,p.z*.018);
    const scale=1-.25*t-.75*t**5+t*(.42*f+.119*q)*(1-t);
    const y=lerp(p.y,base,t)+sin(t*Math.PI)*(148*f+58*q);
    const roots=102*noise.ridge(p.x*.028,p.z*.019,3);
    const heart=lerp(y-roots*smooth(.37,.79,t),-100,smooth(.74,1,t));
    points.push(new T.Vector3(p.x*scale,heart,p.z*scale));
  }
  const shadow=shade(points);
  g.surface(rows+drop+1,n,new Float32Array(points.flatMap(p=>p.toArray())),true,
    (i,j)=>[shadow(points[i*n+j%n]),0],()=>[]);
  mountain.add(new T.Mesh(g.build(),stone(env,false)),trees(firs,shadow));
  const edge=a=>points[lip*n+Math.round(a*n/TAU)];
  return {mountain,edge,limb:stone(env,true)};
}
