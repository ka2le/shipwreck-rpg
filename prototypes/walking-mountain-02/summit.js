import * as T from 'three';
import {Geo,Noise,Rand,TAU,lerp,smooth} from '../valley-01/util.js';

const {sin,cos,hypot,max,abs}=Math;
const light=new T.Vector3(-.98,.77,.24).normalize();

// Keep the two high points of the original skyline.
// Each spur has a centre (x, z), height, half widths and rake.
const peaks=[
  [-136,-51,875,487,330,.82],[-85,4,703,490,208,-.42],
  [-257,27,625,372,206,-.38],[-398,-18,441,318,191,.56],
  [-517,42,397,302,203,-.66],[-597,-48,292,287,194,.37],
  [89,53,482,307,244,.79],[251,-74,669,385,288,-.7],
  [348,-50,512,320,228,.74],[433,83,341,261,175,-.3],
  [-336,148,259,236,183,1],[57,210,210,312,156,-.61],
  [532,-24,248,225,182,-.22],[645,-21,287,163,138,.44]
];

function ridge(noise,a,r) {
  const u=cos(a),v=sin(a);
  const rim=.087*sin(5*a+.5)+.055*sin(9*a-2)+.09*noise.fbm(3*u,3*v);
  const radius=r*(1+smooth(.55,1,r)*rim);
  const x=893*radius*u,z=342*radius*v;
  const dx=noise.fbm(x*.004,z*.006),dz=noise.fbm(z*.004,x*.006);
  const X=x+56*dx, Z=z+64*dz;
  let h=0;
  for(const [px,pz,top,w,d,k] of peaks)
    h=max(h,top*(1-hypot((X-px+k*(Z-pz))/w,(Z-pz)/d)));
  const ribs=noise.ridge(X*.008,Z*.006,5);
  const crack=noise.ridge((x+.4*z)*.027,z*.021+1,3);
  const rock=124*ribs+43*crack+43*dx+21*dz;
  const shelf=604-396*smooth(355,936,abs(x))+118*smooth(.67,1,r)*sin(8*a+.7);
  const y=shelf+h*(.86+.23*ribs)*(1-.50*smooth(.66,1,r))+rock;
  return new T.Vector3(x,y,z);
}

// Below the waterfalls, vertical joints flare out into fans of broken rock.
// The final ring runs entirely below the fixed terrain of the north pass.
function apron(noise,p,t) {
  const across=p.x+.27*p.z;
  const split=noise.fbm(.023*across,.011*p.z+1.6*t);
  const bed=noise.n3(p.x*.008,t*8,p.z*.011);
  const ribs=noise.ridge(.014*across+.63*t,.002*p.z+1.8*t);
  // Steeper chutes keep the falling water clear of the buttresses.
  const bank=smooth(63,149,Math.min(abs(p.x+142),abs(p.x-501)));
  const fan=(.38+.10*bed)*smooth(.32,1,t)+.04*t;
  const flare=smooth(0,.27,t)*smooth(.94,.52,t);
  const scale=1+fan+flare*(split*.175+bed*.065+(ribs-.55)*(.13+.28*bank));
  const y=lerp(p.y,-250,t)+flare*(90*split+42*bed+(ribs-.4)*142*bank);
  return new T.Vector3(p.x*scale,y,p.z*scale);
}

// Translation preserves the sun angle. Bake the shadows of the spires on
// the snow and lower slopes once, in coordinates local to the moving rock.
function sunlight(points) {
  const size=512,depth=new Float32Array(size*size).fill(-1e4);
  const right=new T.Vector3(0,1,0).cross(light).normalize();
  const up=light.clone().cross(right);
  function key(p) {
    return Math.round(256+p.dot(right)/7)+size*Math.round(173+p.dot(up)/7);
  }
  for(const p of points) {
    const k=key(p),d=light.dot(p);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const o=k+i+j*size;
      depth[o]=max(depth[o],d);
    }
  }
  return p=>{
    const k=key(p),d=light.dot(p);
    let shadow=0;
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
      shadow+=smooth(17,58,depth[k+i+j*size]-d);
    return 1-shadow/9;
  };
}

function schist({tex,shared}) {
  return new T.ShaderMaterial({
    uniforms:{uNoise:shared.uNoise,uRock:{value:tex.rock},uSun:{value:light}},
    vertexShader:`
      varying vec3 vLocal,vNormal;
      varying float vSun,vDistance;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vDistance=distance(cameraPosition,world.xyz);
        vLocal=position; vNormal=normal; vSun=uv.x;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform sampler2D uRock,uNoise;
      uniform vec3 uSun;
      varying vec3 vLocal,vNormal;
      varying float vSun,vDistance;
      void main(){
        vec3 p=vLocal;
        vec3 facet=normalize(cross(dFdx(p),dFdy(p)));
        vec3 normal=normalize(mix(vNormal,facet,.36));
        float bed=p.y+.25*p.x-.21*p.z;
        vec2 face=vec2(p.x+.44*p.z,bed);
        vec2 uv=mix(face,p.xz,step(.74,abs(normal.y)));
        vec4 rock=texture2D(uRock,uv*.0038);
        vec4 grit=texture2D(uRock,.37+uv*.011);
        vec4 ridge=texture2D(uNoise,p.xz*.0013+p.y*.00067);
        vec2 cut=(rock.gb-.5)*.51+(grit.gb-.5)*.27;
        vec3 n=normalize(normal+vec3(cut,0.));
        float g=rock.r*.7+grit.r*.3;
        float seam=1.-smoothstep(.01,.17,abs(fract(bed*.048+ridge.r*4.+grit.a)-.5));
        vec3 slate=mix(vec3(.029,.039,.061),vec3(.31,.24,.188),g*(.45+ridge.b));
        slate*=mix(.53,1.43,ridge.r)*(1.-seam*.51);
        float grade=normal.y+(g-.49)*.65+(ridge.r-.5)*.79;
        float frost=(p.y-773.)*.00085+grade-.33;
        float snow=smoothstep(-.08,.14,frost);
        vec3 mineral=mix(slate,vec3(.86,.91,1.),snow);
        float sun=max(dot(n,uSun),0.)*(.15+.85*vSun);
        vec3 sky=vec3(.52,.72,.95)*(.69+.26*normal.y+.23*vSun);
        vec3 c=mineral*(sky+vec3(3.47,2.24,1.15)*sun);
        float air=mix(.46,.22,smoothstep(371.,995.,p.y))*smoothstep(80.,1810.,vDistance);
        vec3 haze=mix(vec3(.42,.54,.67),vec3(.28,.399,.56),smoothstep(420.,1350.,p.y));
        gl_FragColor=vec4(mix(c,haze,air),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

function timberline(samples,shadow) {
  const random=Rand(125),g=new Geo();
  for(const p of samples) {
    const h=random.range(11,29),s=shadow(p);
    const top=g.v(p.x,p.y+h,p.z,0,1,0,s,1);
    for(let k=0;k<5;k++) {
      const a=k*TAU/5,r=h*random.range(.15,.31);
      g.v(p.x+r*cos(a),p.y-6,p.z+r*sin(a),0,1,0,s,0);
    }
    for(let k=0;k<5;k++) g.tri(top,top+1+(k+1)%5,top+1+k);
  }
  return new T.Mesh(g.build(),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 vColor;
      void main() {
        vColor=vec3(.083,.128,.17)+uv.y*mix(vec3(.02,.031,.023),vec3(.19,.168,.088),uv.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vColor;
      void main(){
        gl_FragColor=vec4(vColor,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
}

export function summit(env) {
  const n=env.quality==='high'?376:env.quality==='low'?288:206;
  const rows=Math.floor(n*.33),drop=33;
  const mountain=new T.Group(),g=new Geo(),points=[],firs=[];
  const random=Rand(810),noise=Noise(4193);
  for(let i=0;i<=rows;i++) for(let j=0;j<n;j++) {
    const p=ridge(noise,TAU*j/n,i/rows);
    if(i>rows*.58 && p.y<772 && random()<.27+.62*noise.n2(p.x*.008,p.z*.011)) firs.push(p);
    points.push(p);
  }
  for(let i=1;i<=drop;i++) for(let j=0;j<n;j++)
    points.push(apron(noise,points[rows*n+j],i/drop));
  const shadow=sunlight(points);
  g.surface(rows+drop+1,n,new Float32Array(points.flatMap(p=>p.toArray())),true,
    (i,j)=>[shadow(points[i*n+j%n]),0],()=>[]);
  mountain.add(new T.Mesh(g.build(),schist(env)),timberline(firs,shadow));
  mountain.position.z=-2150;
  const edge=a=>points[rows*n+Math.round(a*n/TAU)];
  return {mountain,edge};
}
