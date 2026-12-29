// Lake, streams, lime basins, ice and the far fall. All of them are laid at the levels land.js cut for them.
// The surface mirrors a horizon measured once from the valley's own mountains, which costs one lookup
// instead of a second drawing of the world.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { SPAWN } from '../../../valley-01/layout.js';
import { LAKE } from './geography.js';
import { FALLS } from './gorge.js';
import { gorgeWater, meltWater } from './cataract.js';
import { risingWater } from './rising.js';
import { CONTACT_WAVES, createRipples } from './ripples.js';
import { VALLEY_AIR } from './ground.js';
import { MELT, rimScale } from './relief.js';
import { ledges, cutbanks } from './basins.js';

const { cos, sin, hypot, max, min }=Math;

// Slope of the skyline all the way round, and of the highest woods below it, as seen from the lake.
function horizon(land) {
  const n=512, data=new Uint8Array(n*4), cx=64, cz=-560;
  for (let i=0; i<n; i++) {
    const a=((i+.5)/n-.5)*TAU, dx=sin(a), dz=-cos(a); let top=0, wood=0;
    for (let r=150; r<2500; r*=1.028) { const y=land.base(cx+dx*r,cz+dz*r), t=(y-LAKE)/r; if (t>top) top=t; if (y<24 && t>wood) wood=t; }
    data[i*4]=255*min(1,top/1.2); data[i*4+1]=255*min(1,wood/1.2); data[i*4+3]=255;
  }
  const t=new THREE.DataTexture(data,n,1,THREE.RGBAFormat); t.wrapS=THREE.RepeatWrapping; t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true;
  return t;
}

const MIRROR = /* glsl */`uniform sampler2D uHorizon; uniform float uDay;
vec3 mirror(vec3 d){
  float h = d.y/max(length(d.xz), .001), s = max(dot(normalize(d), uSunDir), 0.);
  vec2 line = texture2D(uHorizon, vec2(atan(d.x, -d.z)/6.2831853 + .5, .5)).rg*1.2;
  vec3 c = mix(vec3(.80,.835,.81), vec3(.35,.53,.76), smoothstep(0., .34, d.y));
  c = mix(c, vec3(.12,.27,.53), smoothstep(.28, .95, d.y)) + vec3(1.,.75,.43)*(pow(s, 6.)*.34 + pow(s, 48.)*1.1);
  vec3 m = mix(vec3(.15,.22,.23), vec3(.60,.68,.78), smoothstep(line.y*.82, line.y*1.18 + .03, h));
  return mix(m, c, smoothstep(line.x - .014, line.x + .014, h));
}`;

function surfaceMaterial({ tex, shared, hz, uDay, ripples }) {
  const pick=(...k)=>Object.fromEntries(k.map(n=>[n,shared[n]]));
  return new THREE.ShaderMaterial({
    name:'valley-water', transparent:true, depthWrite:false, side:THREE.DoubleSide,
    defines:ripples ? {CONTACT_WATER:1} : {},
    uniforms:{ ...pick('uTime','uSunDir','uFogCool','uFogWarm','uFogP','uNoise'), uWater:{value:tex.water}, uRock:{value:tex.rock}, uHorizon:{value:hz}, uDay, ...ripples?.uniforms },
    vertexShader:/* glsl */`
      attribute vec4 aFlow; attribute vec4 aTint; varying vec4 vF; varying vec4 vT; varying vec3 vP;
      void main(){ vF = aFlow; vT = aTint; vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    // vF: across, along, rush, depth. vT: colour of the body, kind (0 still, 1 stream, 2 ice).
    fragmentShader:/* glsl */`
      uniform float uTime; uniform sampler2D uNoise, uWater, uRock; varying vec4 vF; varying vec4 vT; varying vec3 vP; ${VALLEY_AIR} ${MIRROR}
      ${CONTACT_WAVES}
      void main(){
        vec3 V = cameraPosition - vP; float r = length(V); V /= max(r, .001);
        float stream = step(.5, vT.a)*(1. - step(1.5, vT.a)), ice = step(1.5, vT.a), rush = vF.z;
        vec4 drift=texture2D(uNoise,vP.xz*.087+uTime*vec2(.007,-.009));
        vec2 still = vP.xz*.115+.044*drift.rb, flow = vec2(vF.x*.62, vF.y*.13)+.18*drift.gb;
        vec2 q1 = mix(still + uTime*vec2(.012,.008), flow - vec2(0., uTime*(.16 + rush*.55)), stream);
        vec2 q2 = mix(still*2.35 - uTime*vec2(.017,.022) + .37, flow*vec2(1.7,1.5) + .31 - vec2(0., uTime*(.24 + rush*.8)), stream);
        vec4 a = texture2D(uWater, q1), b = texture2D(uWater, q2), wide = texture2D(uNoise, vP.xz*.0071 + uTime*.0015);
        float calm = smoothstep(.35, .68, wide.r), amp = mix(.15 + .29*calm, .56 + rush*.62, stream)*(1. - .82*smoothstep(12., 260., r))*(1. - ice*.94);
        amp*=.54+.46*smoothstep(.02,.4,vF.w);
        float depth = max(vF.w, 0.);
        vec2 slope = (a.gb + b.gb - 1.)*amp;
        #ifdef CONTACT_WATER
          vec3 wave=vec3(0.);
          if(ice<.5) {
            wave=contactWaves(vP.xz,a.gb+b.gb-1.,a.r*.65+b.a*.78);
            slope=slope*mix(.49,1.,smoothstep(.06,.98,depth+rush*.66))+wave.xy;
          }
        #endif
        vec3 N = normalize(vec3(slope.x, 1., slope.y));
        float NV = max(dot(N, V), 0.), F = min(.02 + .98*pow(1. - NV, 5.), .9);
        vec3 R = reflect(-V, N); R.y = abs(R.y) + .004;
        vec3 sky = mirror(R)*mix(uDay, 1., .35);
        // Shallow water shows its bed. Deeper down the colour of the water itself takes over.
        float mineral=smoothstep(.085,.15,max(vT.r,vT.g))*(1.-ice);
        float boundary=1.-smoothstep(.0,.42,depth);
        #ifdef CONTACT_WATER
        // Depth was surveyed against the same bed that supports the walker.
        // Even a grazing ray bends downwards as it enters the water.
        float path=depth*inversesqrt(.44+.56*V.y*V.y);
        float absorb=1.-exp(-path*mix(1.43,2.4,mineral));
        vec3 shoal=mix(vec3(.032,.27,.25),vT.rgb+.048,mineral);
        vec3 body=mix(shoal,vT.rgb*vec3(.69,1.08,1.38),smoothstep(.065,1.22,path));
        body*=(.37+.69*uDay)*(.73+.33*drift.g+.22*a.r);
        // The alpha channels trace sunlight focused by the two moving surfaces.
        body+=vec3(.093,.131,.083)*(a.a+b.a)*(1.-absorb)*uDay;
        F*=mix(.53,1.,max(ice,smoothstep(.19,1.55,path)));
        float alpha=min(1.,.075+.915*absorb+F*.64);
        #else
        vec3 body = mix(vec3(.045,.080,.057), vT.rgb, smoothstep(.02, mix(1.45,.82,mineral), depth))*(.45 + .76*uDay)*(.73 + .33*drift.g + .22*a.r);
        float threads=1.-smoothstep(.0,.067,abs(a.r-b.r));
        body+=vec3(.11,.145,.105)*threads*boundary*drift.a;
        float alpha = clamp(mix(.22, .985, smoothstep(0., mix(1.64,.86,mineral), depth)) + F*.75, 0., 1.);
        #endif
        vec3 c = mix(body, sky, F);
        float glint = pow(max(dot(R, uSunDir), 0.), 190.)*(1. - .7*smoothstep(80., 700., r));
        c += vec3(1.,.85,.62)*glint*2.6*uDay;
        float foam = stream*smoothstep(.54, .81, a.r*.62 + b.r*.46 + rush*.42 - .21 + .25*boundary+.33*(drift.b-.5))*(.27 + .73*smoothstep(.06, .30, rush));
        #ifdef CONTACT_WATER
        foam*=mix(.24,1.,smoothstep(.14,.68,rush));
        c+=vec3(.18,.30,.34)*wave.z*(.44+.56*uDay);
        alpha=max(alpha,min(.89,.82*wave.z));
        #endif
        foam = max(foam, (1. - stream)*(1. - ice)*clamp(rush, 0., 1.)*smoothstep(.35, .75, a.r*.6 + b.r*.5));
        c = mix(c, vec3(.86,.93,.96)*(.38 + .62*uDay), foam*.88); alpha = max(alpha, foam*.94);
        alpha *= smoothstep(-.046,.078,vF.w+(drift.r-.5)*.064);
        if (ice > .5) {
          vec4 k = texture2D(uRock, vP.xz*.16), k2 = texture2D(uRock, vP.xz*.47 + .2);
          vec3 clear = mix(vec3(.17,.29,.36), vec3(.52,.66,.75), k.r);
          clear = mix(clear, vec3(.84,.90,.95), max(smoothstep(.56, .72, k2.r + (k.a - .5)*.5)*.55, 1. - smoothstep(.1, .85, vF.w + (k.r - .5)*.7)));
          vec4 fissure=texture2D(uNoise,vP.xz*vec2(.047,.094)+.019*k.rb);
          float line=abs(fissure.r-.49+.022*(k2.a-.5));
          float split=(1.-smoothstep(.004,.012+fwidth(line),line))*smoothstep(.36,.68,fissure.g);
          clear=mix(clear*vec3(.49,.74,.87),vec3(.73,.88,.95),split*.82+.17*k2.g);
          c = mix(clear*(.35 + .57*uDay), sky, F*.48); alpha = smoothstep(-.02, .16, vF.w + (k2.r - .5)*.2);
        }
        gl_FragColor = vec4(valleyAir(c, vP), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

class Sheet { // growable water surface
  constructor() { this.p=[]; this.f=[]; this.t=[]; this.i=[]; this.n=0; }
  v(x,y,z,f,t) { this.p.push(x,y,z); this.f.push(...f); this.t.push(...t); return this.n++; }
  quad(a,b,c,d) { this.i.push(a,b,c,b,d,c); }
  build() {
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3)); g.setAttribute('aFlow',new THREE.Float32BufferAttribute(this.f,4)); g.setAttribute('aTint',new THREE.Float32BufferAttribute(this.t,4));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

// A trail ford is only a few metres wide. Take the extra depth samples
// there at survey time so the deep banks cannot colour the crossing.
function streamRows(pts,land) {
  const rows=[pts[0]];
  for(let i=1;i<pts.length;i++) {
    const a=pts[i-1], b=pts[i];
    const t=land.trail((a.x+b.x)*.5,(a.z+b.z)*.5);
    if(t.d<max(a.w,b.w)+4) for(let u=.25;u<1;u+=.25) {
      const x=lerp(a.x,b.x,u), z=lerp(a.z,b.z,u);
      rows.push({x,z,y:land.stream(x,z).y,w:lerp(a.w,b.w,u),s:lerp(a.s,b.s,u)});
    }
    rows.push(b);
  }
  return rows;
}

export function* createWaters(env) {
  const { parent, land, tex, shared }=env;
  const group=new THREE.Group(); group.name='valley-waters'; parent.add(group);
  const ripples=env.Q.fullWorld ? createRipples(land,env.contacts) : null;
  const uDay={ value:1 }, hz=horizon(land), water=surfaceMaterial({ tex, shared, hz, uDay, ripples }), sheets=[]; yield;
  const add=(sheet,name)=>{ if (!sheet.n) return null; const m=new THREE.Mesh(sheet.build(),water); m.name=name; m.renderOrder=6; m.matrixAutoUpdate=false; group.add(m); sheets.push(m); return m; };

  // ---- everything that lies level with the lake ----
  { const step=land.paint ? 3.6 : 5, x0=-300, z0=-980, nx=Math.ceil(645/step)+1, nz=Math.ceil(665/step)+1, D=new Float32Array(nx*nz), s=new Sheet(), id=new Int32Array(nx*nz).fill(-1);
    for (let j=0,o=0; j<nz; j++) { for (let i=0; i<nx; i++,o++) D[o]=LAKE-land.height(x0+i*step,z0+j*step); if (j%30===29) yield; }
    const at=o=>{ if (id[o]<0) { const i=o%nx, j=(o-i)/nx; id[o]=s.v(x0+i*step,LAKE,z0+j*step,[0,0,0,clamp(D[o],-.5,12)],[.010,.047,.052,0]); } return id[o]; };
    for (let j=0; j<nz-1; j++) for (let i=0; i<nx-1; i++) { const o=j*nx+i; if (max(D[o],D[o+1],D[o+nx],D[o+nx+1])>-.35) s.quad(at(o),at(o+nx),at(o+1),at(o+nx+1)); }
    add(s,'lake'); }
  yield;

  // ---- streams ----
  for (const line of land.streams) {
    const detail=ripples && land.paint;
    const s=new Sheet(), P=detail ? streamRows(line.pts,land) : line.pts.slice();
    const across=detail ? [-1,-.91,-.82,-.67,-.53,-.39,-.26,-.13,0,.13,.26,.39,.53,.67,.82,.91,1]
      : land.paint ? [-1,-.82,-.67,-.39,0,.39,.67,.82,1] : [-1,-.55,0,.55,1];
    // Let the first row sink inside the tarn. At the opposite end the
    // lake takes over as the current dies away.
    if (land.paint && line.id==='river') {
      const [a,b]=P;
      P.unshift({...a,x:lerp(a.x,b.x,-.82),z:lerp(a.z,b.z,-.82),s:-.82*b.s});
    }
    P.forEach((p,k)=>{
      const a=P[max(0,k-1)], b=P[min(P.length-1,k+1)], l=hypot(b.x-a.x,b.z-a.z)||1, nx=-(b.z-a.z)/l, nz=(b.x-a.x)/l, fall=clamp((a.y-b.y)/l,0,1.2), w=p.w*1.17+.35, still=smooth(.35,.02,p.y-LAKE);
      for (const u of across) {
        const x=p.x+nx*w*u, z=p.z+nz*w*u;
        const y=(land.paint ? land.stream(x,z).y : p.y)-.012*u*u;
        const depth=land.paint ? min(y-land.height(x,z),2*(1-Math.abs(u)),p.s<0 || p.y<=LAKE+.012 ? -.08 : 4) : (.26+.05*p.w)*(1-u*u*.8);
        s.v(x,y,z,[u*w*.42,p.s,clamp(fall*2.1,.03,1)*(1-still),depth],[.020,.062,.060,1]);
      }
      // Past that level the lake has already met it.
      const n=across.length;
      if (k && a.y>LAKE+.012) for (let u=0; u<n-1; u++) { const c=s.n-n+u; s.quad(c-n,c-n+1,c,c+1); }
    });
    add(s,line.id);
  }

  // ---- basins, the plunge pool and the ice ----
  const pools=new Sheet(), ice=new Sheet(), deep=[[.02,.21,.23],[.03,.28,.25],[.06,.27,.17],[.23,.20,.05],[.02,.17,.25],[.10,.29,.19],[.27,.14,.04]];
  const disc=(sheet,p,tint,kind,rush=()=>0,lift=0)=>{
    const c=sheet.v(p.x,p.y+lift,p.z,[0,0,rush(p.x,p.z),kind===2 ? 1 : p.depth],[...tint,kind]);
    const rings=land.paint ? [.41,.69,.83,.94,1,1.11] : [.55,.86,1.09], n=land.paint ? 68 : 30;
    let last=c;
    rings.forEach((q,r)=>{
      const first=sheet.n;
      for (let k=0; k<n; k++) {
        const a=k/n*TAU, r=land.paint && p.id!=='plunge' ? rimScale(p,cos(a),sin(a),land.noise.n2)*q : q;
        const x=p.x+cos(a)*p.rx*r, z=p.z+sin(a)*p.rz*r;
        const depth=land.paint ? clamp(p.y-land.height(x,z),-.24,p.depth) : max(.02,p.depth*1.7*(1-q*q));
        sheet.v(x,p.y+lift,z,[0,0,rush(x,z),kind===2 ? (1.0-q)*2.2 : depth],[...tint,kind]);
      }
      for (let k=0; k<n; k++) { const b=(k+1)%n; if (r===0) sheet.i.push(c,first+b,first+k); else sheet.quad(last+k,last+b,first+k,first+b); }
      last=first;
    });
  };
  land.pools.forEach((p,i)=>disc(pools,p,deep[i%deep.length],0));
  for (const t of land.tarns) if (t.id==='ice') disc(ice,t,[.3,.45,.55],2,()=>0,.02); else disc(pools,t,[.018,.075,.080],0,(x,z)=>smooth(11,1.5,hypot(x-MELT.x,z-MELT.impact)));
  add(pools,'mineral-basins'); add(ice,'frozen-tarn');
  if (land.paint) {
    ledges(env,group);
    yield;
    cutbanks(env,group);
  }
  yield;

  // ---- the fall, and the thread that feeds it from the snows ----
  const {fall,foot,lip}=land.paint ? meltWater(env,uDay) : distantFall(land,shared,uDay);
  group.add(fall);
  const cataract=land.paint && (land.rising ? risingWater(env,uDay,ripples) : gorgeWater(env,uDay));
  if (cataract) group.add(cataract);

  return {
    group, foot, lip,
    update(time,dt,eye) {
      ripples?.update(shared.uTime.value,dt);
      if (cataract) cataract.visible=hypot(eye.x-FALLS.x,eye.z-FALLS.z)<435;
    },
    day(v) { uDay.value=v; },
    dispose() { hz.dispose(); water.dispose(); fall.material.dispose(); if (cataract) for (const m of cataract.children) m.material.dispose(); },
  };
}

// Keep the long glint on the original flight skyline.
function distantFall(land,shared,uDay) {
  const lip={ x:222, z:-1403 }, foot={ x:219, z:-1385.5 }, U=[], pos=[], idx=[];
  const strip=(rows,row)=>{ const base=pos.length/3; for (let i=0; i<=rows; i++) { const p=row(i/rows); for (let k=0; k<=4; k++) { const u=k/2-1; pos.push(p.x+u*p.w*p.nx,p.y+(p.bow||0)*(1-u*u),p.z+u*p.w*p.nz+(p.belly||0)*(1-u*u)); U.push(k/4,p.v,p.a,p.seed); } } for (let i=0; i<rows; i++) for (let k=0; k<4; k++) { const a=base+i*5+k; idx.push(a,a+1,a+5,a+1,a+6,a+5); } };
  const top=land.height(lip.x,lip.z)+.7, low=3.4;
  for (const [seed,dx,w0,w1,out] of [[.1,0,2.4,5.4,0],[.53,-1.9,1.1,2.8,1.1],[.81,2.2,.9,2.4,1.5]]) strip(26,t=>{
    // Falling water keeps its forward speed and gathers the rest.
    const y=lerp(top,low,t), s=Math.sqrt(t);
    return { x:lerp(lip.x,foot.x,s)+dx*(.5+.5*s), y, z:lerp(lip.z,foot.z,s)+out*s, w:lerp(w0,w1,s), nx:1, nz:0, belly:.8*s, v:t*(top-low), a:seed<.2 ? 1 : .72, seed };
  });
  strip(46,t=>{
    const q=t*.95, r=lerp(585,470,q)*3, phi=.158+.006*sin(q*7)+.004*q-.0112*smooth(.35,.95,q), x=lerp(SPAWN.x+sin(phi)*r,lip.x,smooth(.9,1,t)), z=lerp(SPAWN.z-cos(phi)*r,lip.z-1.5,smooth(.9,1,t));
    return { x, y:land.height(x,z)+lerp(5.4,.9,smooth(.84,1,t)), z, w:lerp(3.4,3.0,t)*(1+.3*sin(t*31)), nx:1, nz:.16, bow:.6, v:t*420, a:.94*smooth(0,.06,t), seed:.3 };
  });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aU',new THREE.Float32BufferAttribute(U,4)); g.setIndex(idx); g.computeBoundingSphere();
  const fallMat=new THREE.ShaderMaterial({
    name:'valley-fall', transparent:true, depthWrite:false, side:THREE.DoubleSide,
    uniforms:{ uTime:shared.uTime, uNoise:shared.uNoise, uSunDir:shared.uSunDir, uFogCool:shared.uFogCool, uFogWarm:shared.uFogWarm, uFogP:shared.uFogP, uDay },
    vertexShader:'attribute vec4 aU; varying vec4 vU; varying vec3 vP; void main(){ vU = aU; vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader:/* glsl */`
      uniform float uTime, uDay; uniform sampler2D uNoise; varying vec4 vU; varying vec3 vP; ${VALLEY_AIR}
      void main(){
        float t = uTime, r = distance(vP, cameraPosition);
        float n = texture2D(uNoise, vec2(vU.x*.21 + vU.w*3., vU.y*.0125 - t*.21)).r*.62 + texture2D(uNoise, vec2(vU.x*.77 + vU.w, vU.y*.034 - t*.52)).g*.50;
        float edge = smoothstep(0., .30, vU.x + (n - .5)*.24)*smoothstep(1., .70, vU.x + (n - .5)*.24);
        float a = edge*mix(smoothstep(.34, .66, n), .82, smoothstep(160., 700., r))*vU.z;
        vec3 c = mix(vec3(.50,.63,.72), vec3(1.02,1.05,1.06), smoothstep(.38, .72, n))*(.42 + .58*uDay);
        gl_FragColor = vec4(valleyAir(c, vP), clamp(a, 0., .96));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const fall=new THREE.Mesh(g,fallMat); fall.name='far-fall'; fall.renderOrder=7; fall.matrixAutoUpdate=false;
  return {fall,foot:{...foot,y:low},lip};
}
