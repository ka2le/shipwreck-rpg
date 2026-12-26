import * as T from 'three';
import { AIR } from '../valley-01/materials.js';
import { Geo, Rand, TAU, lerp } from '../valley-01/util.js';
import { REACH, THROAT } from './sky-cloud.js';

const {sin,cos,abs,PI}=Math;
const NEAR=36, FAR=235;

// Rough shapes in metres, each around its own middle. Nobody comes close enough to see more than an outline.
const TIMBER=[.17,.10,.055], PALE=[.36,.25,.15], PAINT=[.035,.13,.14], CLOTH=[.60,.55,.42], SILVER=[.36,.45,.50], BACK=[.03,.09,.13];
const flat=()=>[0,0];
function beam(g,id,from,to,r0,r1,tint,sides=5) {
  const a=new T.Vector3(...from), b=new T.Vector3(...to), d=b.clone().sub(a).normalize(), u=new T.Vector3(.3,.2,1).cross(d).normalize(), v=d.clone().cross(u), p=[];
  for(const [c,r] of [[a,0],[a,r0],[b,r1],[b,0]]) for(let j=0;j<sides;j++) { const w=TAU*j/sides; for(const k of ['x','y','z']) p.push(c[k]+r*(u[k]*cos(w)+v[k]*sin(w))); }
  g.surface(4,sides,p,true,flat,(i,j)=>[tint.map(c=>c*(.8+.4*(j%2))),[id]]);
}
function sheet(g,id,rows,cols,at,tint) {
  const p=[]; for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) p.push(...at(i/(rows-1),j/(cols-1)));
  g.surface(rows,cols,p,false,flat,(i,j)=>[tint(i,j),[id]]);
}
const shapes={
  mast(g,id,r) {
    const L=r.range(8,14), y=L*.22;
    beam(g,id,[0,-L/2,0],[0,L/2,0],.17,.09,TIMBER);
    beam(g,id,[-L*.26,y,.15],[L*.24,y+.5,.15],.09,.07,TIMBER,4);
    if(r()<.7) sheet(g,id,4,6,(v,u)=>[lerp(-L*.25,L*.23,u),y+.5*u-v*L*.42*(.55+.45*abs(sin(u*9+id))),.25+.8*sin(PI*v)*sin(PI*u)],(i,j)=>CLOTH.map(c=>c*(.8+.25*(j%2))));
  },
  planks(g,id,r) {
    const n=1+(r()*3|0);
    for(let k=0;k<n;k++) { const L=r.range(2.4,6), z=.5*k-.25*n; sheet(g,id,2,2,(v,u)=>[lerp(-L/2,L/2,u)+.3*k,.05*k,z+.46*v],()=>k%2 ? PAINT : r()<.4 ? PALE : TIMBER); }
  },
  hull(g,id,r) {
    const L=r.range(4,7.5), H=L*.6;
    sheet(g,id,5,7,(v,u)=>[lerp(-L/2,L/2,u)*(1-.12*v*abs(sin(id+u*9))),lerp(-H/2,H/2,v),1.1*(v*v-.3)+.35*cos(PI*(u-.5))],(i,j)=>(i>2 ? PAINT : TIMBER).map(c=>c*(.75+.5*((i+j)%2))));
    for(let k=0;k<4;k++) { const x=lerp(-L*.4,L*.4,k/3); beam(g,id,[x,-H*.52,-.5],[x,H*r.range(.5,.72),.9],.12,.09,TIMBER,4); }
  },
  cask(g,id,r) {
    const s=r.range(.9,1.4), p=[];
    for(const [y,w] of [[-.55,0],[-.55,.36],[0,.47],[.55,.36],[.55,0]]) for(let j=0;j<7;j++) p.push(s*w*cos(TAU*j/7),s*y,s*w*sin(TAU*j/7));
    g.surface(5,7,p,true,flat,(i,j)=>[(j%2 ? TIMBER : PALE).map(c=>c*.8),[id]]);
  },
  boat(g,id,r) {
    const L=r.range(3.6,5.6);
    sheet(g,id,7,8,(v,u)=>{ const x=2*u-1, w=(1-abs(x)**2.4)*L*.2, a=PI*v; return [x*L/2,-L*.15*sin(a)*(1-.4*x*x)+.1,-w*cos(a)]; },(i,j)=>i===0||i===6 ? PALE : i%2 ? PAINT : TIMBER);
  },
  fish(g,id,r) {
    const L=r.range(1.5,3.2), p=[];
    for(const [x,w] of [[-.5,0],[-.36,.10],[-.12,.15],[.16,.10],[.36,.035],[.4,.03]]) for(let j=0;j<6;j++) { const a=TAU*j/6; p.push(L*x,L*w*sin(a),L*w*.62*cos(a)); }
    g.surface(6,6,p,true,flat,(i,j)=>[j===1||j===2 ? BACK : SILVER,[id]]);
    sheet(g,id,2,3,(v,u)=>[L*(.37+.16*v*abs(2*u-1)+.05*v),L*.19*(2*u-1)*(.25+.75*v),0],()=>BACK);
  }
};

// The rest of the storm, too far away to touch: a great ring of wreckage that turns below the cloud, lets go
// piece by piece and strikes the forest all over the valley. One mesh, moved by the graphics card alone.
export function farFalls(ctx,root) {
  const {shared,height,player}=ctx, phone=ctx.quality==='phone', count=phone ? 70 : 150;
  const g=new Geo({color:3,aId:1}), r=Rand(4177), kinds=Object.keys(shapes), kindOf=[];
  for(let id=0;id<count;id++) {
    const k=r(), kind=k<.17 ? 'mast' : k<.42 ? 'planks' : k<.60 ? 'hull' : k<.70 ? 'cask' : k<.78 ? 'boat' : 'fish';
    kindOf.push(kinds.indexOf(kind));
    shapes[kind](g,id,r);
  }
  // Where and when each piece comes down. Written anew for every storm.
  const fate=new Float32Array(count*4), map=new T.DataTexture(fate,count,1,T.RGBAFormat,T.FloatType);
  map.minFilter=map.magFilter=T.NearestFilter;
  const own=k=>({value:k}), uniforms={uFate:own(map),age:own(0),seed:own(0),eye:own(new T.Vector3()),drift:own(new T.Vector2()),gloom:own(0),flash:own(0),uPx:own(400),
    uSunDir:shared.uSunDir,uFogCool:shared.uFogCool,uFogWarm:shared.uFogWarm,uFogP:shared.uFogP,uNoise:shared.uNoise};
  const course=/* glsl */`
    uniform sampler2D uFate;
    uniform float age, seed;
    uniform vec3 eye;
    uniform vec2 drift;
    float own(float id,float k){ return fract(sin(id*12.9898+k*78.233+seed)*43758.5453); }
    vec3 orbit(float id,float t){
      float r=mix(${THROAT+4}.,70.,own(id,1.)), a=6.2832*own(id,2.)+t*mix(1.5,.42,smoothstep(12.,56.,r));
      vec2 c=eye.xz+drift*t;
      float y=eye.y-12.+31.*(1.-exp(-(r-${THROAT}.)/38.))-mix(4.,19.,own(id,3.))+1.7*sin(t*1.3+6.*own(id,4.));
      return vec3(c.x+r*cos(a),y,c.y+r*sin(a));
    }`;
  const mesh=new T.Mesh(g.build(),new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:/* glsl */`
      attribute vec3 color; attribute float aId;
      uniform float gloom, flash;
      uniform vec3 uSunDir;
      varying vec3 c, wp;
      ${course}
      vec3 turn(vec3 v,vec3 k,float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
      void main(){
        vec4 to=texelFetch(uFate,ivec2(int(aId+.5),0),0);
        float falls=3.4+1.3*own(aId,5.), go=to.w-falls, t=min(age,go);
        vec3 p=orbit(aId,t);
        if(age>go) {
          // Flung out of the turn along the way it was going, then down.
          float u=min(1.,(age-go)/falls);
          vec3 on=p+(orbit(aId,go+.05)-orbit(aId,go))*20.*falls*.4;
          p=mix(mix(p,on,u),mix(on,to.xyz,u),u);
        }
        float gone=age-to.w, size=smoothstep(.2,2.4,age-1.6*own(aId,6.))*step(gone,.34);
        p.y-=smoothstep(0.,.34,gone)*5.;
        vec3 axis=normalize(vec3(own(aId,7.),own(aId,8.),own(aId,9.))-.5+.001);
        float a=6.2832*own(aId,10.)+age*mix(.5,2.3,own(aId,11.));
        vec3 n=turn(normal,axis,a);
        wp=p+turn(position,axis,a)*size;
        c=color*(vec3(.62,.78,.9)*(.62+.38*n.y)*(1.+4.*flash)+vec3(3.4,2.8,2.)*max(0.,dot(n,uSunDir))*(1.-.8*gloom));
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 c, wp;
      ${AIR}
      void main(){
        gl_FragColor=vec4(groveAir(c,wp),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='Distant wreckage';

  // Mist and soil stand over the trees for a while where something struck.
  const ids=new T.BufferGeometry();
  ids.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3*3).map((_,i)=>i%3===0 ? i/3 : 0),3));
  const smoke=new T.Points(ids,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
    vertexShader:/* glsl */`
      uniform float uPx;
      varying vec3 look, wp;
      ${course}
      void main(){
        float id=floor((position.x+.5)/3.), part=position.x-3.*id;
        vec4 to=texelFetch(uFate,ivec2(int(id+.5),0),0);
        float t=age-to.w-.06*part, k=t/(1.7+.7*part);
        if(k<0. || k>1.) { gl_Position=vec4(0.,0.,2.,1.); gl_PointSize=0.; return; }
        float side=own(id,20.+part)-.5, size=(3.4+2.6*own(id,12.))*(1.+1.7*(1.-(1.-k)*(1.-k)));
        wp=to.xyz+vec3(side*5.*k,1.2+(1.6+2.4*part)*sqrt(k)*1.5,(own(id,30.+part)-.5)*5.*k);
        look=vec3(k,own(id,13.+part),step(1.5,part));
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
        gl_PointSize=uPx*size/gl_Position.w;
      }`,
    fragmentShader:/* glsl */`
      uniform sampler2D uNoise;
      uniform float gloom;
      varying vec3 look, wp;
      ${AIR}
      void main(){
        vec2 q=gl_PointCoord-.5;
        float n=texture2D(uNoise,q*.36+look.y*9.).r;
        float a=(1.-smoothstep(.12,.5,length(q)+.36*(n-.5)))*(1.-look.x)*(1.-look.x)*.62;
        vec3 c=mix(vec3(.13,.115,.095),vec3(.42,.53,.58),look.z)*(.6+.8*n)*(1.-.4*gloom);
        gl_FragColor=vec4(groveAir(c,wp),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  smoke.name='Distant impacts';
  for(const o of [mesh,smoke]) { o.frustumCulled=o.visible=false; root.add(o); }

  return {
    // from is the eye when the storm forms, speed how it moves on, end when the last pieces land.
    begin(from,speed,end,random) {
      uniforms.seed.value=random()*50;
      uniforms.eye.value.copy(from); uniforms.drift.value.set(speed.x,speed.z);
      for(let i=0;i<count;i++) {
        // As many close by as far away, and more of them where the walker looks.
        const d=NEAR*(FAR/NEAR)**(random()**.9), a=player.yaw+(random()<.6 ? random.range(-1,1)*.95 : random.range(.95,TAU-.95));
        const x=player.x-d*sin(a), z=player.z-d*cos(a);
        fate.set([x,height(x,z),z,lerp(3.7,end+1,((i*.618034)%1))],i*4);
      }
      map.needsUpdate=true;
    },
    update(age,dark,flash=0) {
      mesh.visible=smoke.visible=age>0 && dark>0;
      uniforms.age.value=age; uniforms.gloom.value=dark; uniforms.flash.value=flash;
      if(ctx.renderer?.domElement && ctx.camera) uniforms.uPx.value=ctx.renderer.domElement.height*.5*ctx.camera.projectionMatrix.elements[5];
    },
    // The next ones to strike, for the sound of it.
    strikes:(from,to)=>{ const out=[]; for(let i=0;i<count;i++) { const t=fate[i*4+3]; if(t>from && t<=to) out.push({x:fate[i*4],y:fate[i*4+1],z:fate[i*4+2]}); } return out; },
    dispose() { map.dispose(); }
  };
}
