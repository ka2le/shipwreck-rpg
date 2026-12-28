// The light around the change: sparks, silk that trails from the crown, a pool of light and a shadow on the ground, and
// hoofprints that go on glowing for a while, so that the stag can be followed. No lamps, see finds/light.js.
import * as T from 'three';
import { glowMap } from '../loot/glow.js';
import { clamp } from '../../valley-01/util.js';

const { sin, cos, min, max, PI, random }=Math;

// Sparks that are thrown out, slow down in the air, and sink or rise. The graphics card moves them. Every one only
// knows when and where it began.
function sparks(count) {
  const born=new Float32Array(count*4).fill(-99), way=new Float32Array(count*4), kind=new Float32Array(count*3), g=new T.BufferGeometry();
  const at=new T.BufferAttribute(born,4), go=new T.BufferAttribute(way,4), hue=new T.BufferAttribute(kind,3);
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
  for(const [name,a] of [['aBorn',at],['aWay',go],['aKind',hue]]) g.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
  const uniforms={ uTime:{ value:0 },uPx:{ value:600 },uWarm:{ value:new T.Color(1,.6,.22) },uCool:{ value:new T.Color(.42,.78,1) } };
  const points=new T.Points(g,new T.ShaderMaterial({ uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 aBorn, aWay; attribute vec3 aKind; uniform float uTime, uPx; varying float vA, vCool;
      void main() {
        float t=uTime-aBorn.w, life=aWay.w, u=t/life;
        if (t<0. || u>=1.) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vA=0.; vCool=0.; return; }
        // Thrown hard, held by the air. aKind.y is how fast it falls in the end, or rises.
        float carried=(1.-exp(-2.6*t))/2.6;
        vec3 p=aBorn.xyz+aWay.xyz*carried; p.y-=aKind.y*(t-carried);
        p+=vec3(sin(t*2.3+aKind.z*40.),0.,cos(t*1.9+aKind.z*31.))*.16*t;
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        float d=max(.3,-mv.z), px=.06*(.45+1.1*aKind.z*aKind.z)*uPx/d;
        gl_PointSize=clamp(px,1.6,13.);
        vA=smoothstep(0.,.06,u)*pow(1.-u,1.4)*(.45+.55*sin(t*(9.+20.*aKind.z)+aKind.z*50.))*min(1.,px/1.6)*smoothstep(.3,1.2,d); vCool=aKind.x;
      }`,
    fragmentShader:`
      uniform vec3 uWarm, uCool; varying float vA, vCool;
      void main() { float a=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4((mix(uWarm,uCool,vCool)*a*a*1.5+mix(uWarm,vec3(1.),.6)*smoothstep(.72,.95,a))*vA*1.6,1.);
        #include <colorspace_fragment>
      }` }));
  points.frustumCulled=false; points.renderOrder=21; points.name='sparks'; points.visible=false;
  let n=0, until=-1, first=count, last=-1;
  return {
    points,uniforms,
    // x,y,z and the way it goes, how long it lives, how cool its colour is, how fast it falls and how much larger than the others it is.
    add(now,x,y,z,vx,vy,vz,life,cool=0,fall=.5,big=0) {
      born.set([x,y,z,now],n*4); way.set([vx,vy,vz,life],n*4); kind.set([cool,fall,random()+big],n*3);
      first=min(first,n); last=max(last,n); until=max(until,now+life); n=(n+1)%count;
    },
    update(now,px) {
      uniforms.uTime.value=now; uniforms.uPx.value=px;
      points.visible=now<until;
      if(last<0) return;
      for(const [a,k] of [[at,4],[go,4],[hue,3]]) { a.clearUpdateRanges(); a.addUpdateRange(first*k,(last-first+1)*k); a.needsUpdate=true; }
      first=count; last=-1;
    },
    clear() { born.fill(-99); at.clearUpdateRanges(); at.needsUpdate=true; until=-1; points.visible=false; }
  };
}

// Bands of light that remember the way a point has gone.
function silk(count,length) {
  const pos=new Float32Array(count*length*6), way=new Float32Array(count*length*6), side=new Float32Array(count*length*8), index=[], trail=Array.from({ length:count },()=>[]);
  for(let i=0;i<count;i++) for(let j=1;j<length;j++) { const o=(i*length+j)*2; index.push(o-2,o-1,o,o-1,o+1,o); }
  const g=new T.BufferGeometry(), at=new T.BufferAttribute(pos,3), along=new T.BufferAttribute(way,3), edge=new T.BufferAttribute(side,4);
  for(const [name,a] of [['position',at],['aWay',along],['aSide',edge]]) g.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
  g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({ transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 aWay; attribute vec4 aSide; varying vec4 v;
      void main() { vec3 out_=normalize(cross(aWay,cameraPosition-position)+vec3(1e-5)); v=aSide;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+out_*aSide.x*aSide.z,1.); }`,
    fragmentShader:`
      varying vec4 v;
      void main() {
        // A few fine threads that lie side by side, and hardly anything between them.
        float x=1.-v.x*v.x, threads=pow(.5+.5*sin(v.x*11.+v.w*6.),5.)*.6+.14; vec3 hue=mix(vec3(1.,.55,.18),vec3(.4,.76,1.),v.w);
        gl_FragColor=vec4((hue*x*x*threads+vec3(1.,.9,.74)*pow(x,24.)*.32)*v.y,1.);
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled=false; mesh.renderOrder=20; mesh.name='silk'; mesh.visible=false;
  return {
    mesh,
    // Adds where each band's head is now, how wide it gets and how bright it is there. 0 lets it die away.
    update(now,heads,wide,bright,cool,last=.95) {
      let any=false;
      for(let i=0;i<count;i++) {
        const t=trail[i], h=heads[i];
        if(bright>0 && (!t.length || (h.x-t[0].x)**2+(h.y-t[0].y)**2+(h.z-t[0].z)**2>.035)) t.unshift({ x:h.x,y:h.y,z:h.z,t:now,k:bright,cool });
        while(t.length && (t.length>length || now-t.at(-1).t>last)) t.pop();
        any||=t.length>2;
        for(let j=0;j<length;j++) {
          const p=t[min(j,t.length-1)], q=t[min(j+1,t.length-1)], o=(i*length+j)*2;
          if(!p || j>=t.length) { for(const s of [0,1]) { side[(o+s)*4+1]=0; if(p) pos.set([p.x,p.y,p.z],(o+s)*3); } continue; }
          const age=(now-p.t)/last, k=p.k*(1-age)**1.8*min(1,j/2), w=wide*(.25+.75*age)*(1-.35*age), stray=.42*age*age;
          const wx=sin(p.t*7+i*2.4)*stray, wy=sin(p.t*9.4+i*1.7)*stray, wz=cos(p.t*6.1+i*3.1)*stray;
          for(const s of [0,1]) {
            pos[(o+s)*3]=p.x+wx; pos[(o+s)*3+1]=p.y+.3*age*age+wy; pos[(o+s)*3+2]=p.z+wz;
            way[(o+s)*3]=p.x-q.x; way[(o+s)*3+1]=p.y-q.y+1e-4; way[(o+s)*3+2]=p.z-q.z;
            side.set([s ? 1 : -1,k,w,p.cool],(o+s)*4);
          }
        }
      }
      mesh.visible=any;
      if(any) at.needsUpdate=along.needsUpdate=edge.needsUpdate=true;
    },
    clear() { for(const t of trail) t.length=0; mesh.visible=false; }
  };
}

// A round patch that lies on the ground under the animal, dark for its shadow or bright for its light.
function patch(height,bright) {
  const N=9, pos=new Float32Array(N*N*3), fit=new Float32Array(N*N), uv=[], index=[], g=new T.BufferGeometry(), at=new T.BufferAttribute(pos,3), lies=new T.BufferAttribute(fit,1);
  for(let j=0;j<N;j++) for(let i=0;i<N;i++) {
    uv.push(i/(N-1)*2-1,j/(N-1)*2-1);
    if(i && j) { const o=j*N+i; index.push(o-N-1,o-1,o-N,o-N,o-1,o); }
  }
  g.setAttribute('position',at.setUsage(T.DynamicDrawUsage)); g.setAttribute('aFit',lies.setUsage(T.DynamicDrawUsage)); g.setAttribute('aAt',new T.Float32BufferAttribute(uv,2)); g.setIndex(index);
  const uniforms={ uColour:{ value:new T.Color(1,.62,.26) },uK:{ value:0 } };
  const mesh=new T.Mesh(g,new T.ShaderMaterial({ uniforms,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
    ...bright ? { blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.OneFactor } : {},
    vertexShader:'attribute vec2 aAt; attribute float aFit; varying vec2 v; varying float vFit; void main() { v=aAt; vFit=aFit; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform vec3 uColour; uniform float uK; varying vec2 v; varying float vFit; void main() { float a=max(0.,1.-dot(v,v)); a*=a*vFit; gl_FragColor=${bright ? 'vec4(uColour*a*uK,1.)' : 'vec4(.012,.014,.02,a*uK)'}; }` }));
  mesh.frustumCulled=false; mesh.renderOrder=bright ? 18 : 4; mesh.visible=false; mesh.name=bright ? 'pool' : 'shade';
  return { mesh,uniforms,lay(x,z,yaw,wide,long,k) {
    mesh.visible=k>.004; uniforms.uK.value=k;
    if(!mesh.visible) return;
    const s=sin(yaw), c=cos(yaw), y=height(x,z); // it does not run down over the edge of a rock
    for(let o=0;o<N*N;o++) { const u=uv[2*o]*wide, v=uv[2*o+1]*long, X=x+u*c+v*s, Z=z-u*s+v*c; pos[3*o]=X; pos[3*o+1]=height(X,Z)+.04; pos[3*o+2]=Z; fit[o]=clamp(2.2-Math.abs(pos[3*o+1]-y)/(.4+.12*Math.hypot(u,v)),0,1); }
    at.needsUpdate=lies.needsUpdate=true;
  } };
}

// Two half moons for every hoof that came down, bright at first and long in going out.
function prints(height,count,lasting) {
  const g=new T.InstancedBufferGeometry(), plane=new T.PlaneGeometry(1,1).rotateX(-PI/2), born=new Float32Array(count).fill(-999), m=new T.Matrix4();
  g.index=plane.index; g.setAttribute('position',plane.attributes.position); g.setAttribute('uv',plane.attributes.uv);
  const when=new T.InstancedBufferAttribute(born,1); g.setAttribute('aBorn',when);
  const uniforms={ uTime:{ value:0 },uLast:{ value:lasting } };
  const mesh=new T.InstancedMesh(g,new T.ShaderMaterial({ uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,
    vertexShader:'attribute float aBorn; uniform float uTime; varying vec2 v; varying float vAge; void main() { v=uv*2.-1.; vAge=uTime-aBorn; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader:`uniform float uLast; varying vec2 v; varying float vAge;
      void main() {
        if (vAge<0. || vAge>uLast) discard;
        vec2 p=vec2(abs(v.x)-.17,-v.y*.72); float toe=length(p*vec2(2.7,1.45)), cleft=smoothstep(.03,.09,abs(v.x));
        float hoof=(1.-smoothstep(.62,.8,toe))*cleft*(.35+.65*smoothstep(.2,.72,toe)), halo=pow(max(0.,1.-length(v)),2.2);
        float left=1.-vAge/uLast, fresh=exp(-2.2*vAge), breath=.82+.18*sin(vAge*1.7);
        vec3 hue=mix(vec3(.3,.66,1.),vec3(1.,.72,.38),fresh);
        gl_FragColor=vec4(hue*(hoof*(.95+2.2*fresh)+halo*(.16+.9*fresh))*left*breath,1.);
        #include <colorspace_fragment>
      }` }),count);
  mesh.frustumCulled=false; mesh.renderOrder=19; mesh.visible=false; mesh.name='hoofprints';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const up=new T.Vector3(), ahead=new T.Vector3(), side=new T.Vector3(), Y=new T.Vector3(0,1,0), q=new T.Quaternion(), p=new T.Vector3(), size=new T.Vector3();
  let n=0, until=-1;
  return { mesh,
    add(now,x,z,yaw,big=.46) {
      const e=.3;
      up.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize();
      ahead.set(sin(yaw),0,cos(yaw)).addScaledVector(up,-up.dot(ahead.set(sin(yaw),0,cos(yaw)))).normalize(); side.crossVectors(up,ahead);
      m.makeBasis(side,up,ahead); q.setFromRotationMatrix(m);
      m.compose(p.set(x,height(x,z)+.035,z),q,size.setScalar(big));
      mesh.setMatrixAt(n,m); born[n]=now; until=now+lasting; n=(n+1)%count;
      mesh.instanceMatrix.needsUpdate=when.needsUpdate=true;
    },
    update(now) { uniforms.uTime.value=now; mesh.visible=now<until; },
    clear() { born.fill(-999); when.needsUpdate=true; until=-1; mesh.visible=false; } };
}

export function lights({ height,quality,reduced }) {
  const group=new T.Group(), n={ high:1700,low:1050,phone:380 }[quality] ?? 1050;
  group.name='apparition-light';
  const spark=sparks(reduced ? 160 : n), band=silk(4,quality==='phone' ? 18 : 30), shade=patch(height,false), pool=patch(height,true), steps=prints(height,72,46);
  const halo=new T.Sprite(new T.SpriteMaterial({ map:glowMap(),color:0xffb265,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:0 }));
  halo.renderOrder=22; halo.visible=false; halo.name='halo';
  group.add(spark.points,band.mesh,shade.mesh,pool.mesh,steps.mesh,halo);
  return { group,spark,band,shade,pool,steps,halo,density:reduced ? .16 : n/1700,
    clear() { spark.clear(); band.clear(); steps.clear(); halo.visible=false; shade.mesh.visible=pool.mesh.visible=false; } };
}
