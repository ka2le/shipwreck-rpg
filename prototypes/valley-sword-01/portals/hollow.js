// The moonlit hollow that lies behind every gate: a frozen pond, six pairs of trees in a bow around it and firs up to the
// foot of the hills. It is a small land with a scene, a moon and air of its own, drawn around its own middle.
// Day falls in through the gaps that are open, thaws the snow before them and lies on the ice as a reflection.
import * as T from 'three';
import { Geo, Noise, Rand, TAU, lerp, place as put, smooth } from '../../valley-01/util.js';
import { fir } from '../environment/valley/timber.js';
import { FIR_DETAIL } from '../environment/fir.js';
import { paintNeedles } from '../environment/atlas.js';
import { boulder } from '../environment/valley/mineral.js';
import { GIRTH } from '../environment/valley/timber.js';
import { GATES, local, place } from './places.js';
import { bough, icicles, pane, planted, posts } from './arch.js';
import { MOON, NIGHT } from './night.js';

const { hypot, sin, cos, abs, max, min, atan2, PI }=Math;
export const ICE=-1.02, RIM=19.6;
const EVERGREEN=new Set([2,3,7]), litterSkin=new T.MeshLambertMaterial({ side:T.DoubleSide });
const POND={ x:.4,z:1.6,r:6.6 }, BODY=.28;

// The ground around the pond. outside(gate,u,v) is the valley's soil at a gate, from its middle: there both lands have
// to lie on the same line, or the foot would find a step in the gap.
export function lay(noise,outside) {
  const { n2, fbm, ridge }=noise, L={};
  return (x,z)=>{
    const d=hypot(x,z), pond=hypot(x-POND.x,(z-POND.z)*1.12)+1.1*n2(x*.17+5,z*.17);
    const moon=abs(atan2(x,z)), notch=smooth(.95,.12,moon);
    let y=lerp(-1.42,0,smooth(POND.r*.78,17,pond)**.8);
    y+=(.34*fbm(x*.085+3,z*.085)+.05*n2(x*.55,z*.55))*smooth(POND.r,POND.r+3.5,pond);
    // The wind has piled up a bank all around, too steep and too soft to walk up.
    y+=smooth(RIM-.1,RIM+2.7,d+.35*n2(x*.4,z*.4+7))*(1.5+.35*n2(x*.21,z*.21));
    y+=smooth(24,34,d)*(2.2+1.5*n2(x*.07,z*.07))*(1-.55*notch);
    y+=smooth(33,130,d)*(10+46*ridge(x*.013+2,z*.013,4))*(1-.86*notch);
    for (const g of GATES) {
      if (abs(x-g.home.x)>8 || abs(z-g.home.z)>8) continue;
      const { u,v }=local(g.home,x,z,L), fit=smooth(2.9,.6,abs(v))*smooth(5.4,3.4,abs(u));
      if (fit>0) y=lerp(y,outside(g,u,v),fit);
    }
    return y;
  };
}

// Where feet may go. Only the gaps lead out, and a gap that is shut holds like ice.
export function fence(solids,open) {
  const L={};
  return (x,z)=>{
    for (let i=0; i<3; i++) {
      let door=false;
      for (const g of GATES) {
        const { u,v }=local(g.home,x,z,L);
        if (abs(u)>g.apart-.25 || v<-1.6 || v>1.6) continue;
        door=true;
        const end=open(g) ? .8 : -.46;
        if (v>end) ({ x,z }=place(g.home,u,end));
      }
      const d=hypot(x,z);
      if (!door && d>RIM) { x*=RIM/d; z*=RIM/d; }
      for (const o of solids) {
        const dx=x-o.x, dz=z-o.z, r=o.r+BODY, q=dx*dx+dz*dz;
        if (q<r*r) { const l=Math.sqrt(q) || 1e-3; x=o.x+dx*r/l; z=o.z+dz*r/l; }
      }
    }
    return { x,z };
  };
}
// The trunks of the gates and the boulders that close the bow between them.
export function bounds() {
  const solids=[], between=[];
  for (const g of GATES) for (const side of [0,1]) solids.push({ ...place(g.home,side ? g.apart : -g.apart,0),r:GIRTH[g.kind]*g.trees[side][0],trunk:true });
  const row=[...GATES].sort((a,b)=>a.slot-b.slot);
  for (let i=1; i<row.length; i++) {
    const a=atan2(row[i-1].home.x,row[i-1].home.z), b=atan2(row[i].home.x,row[i].home.z), m=a+Math.atan2(sin(b-a),cos(b-a))/2;
    between.push({ x:sin(m)*21.3,z:cos(m)*21.3,r:1.35 });
  }
  return { solids:[...solids,...between],between };
}

const AIR=`
  vec3 nightAir(vec3 c, float r, vec3 d) {
    float f = 1. - exp(-r*r*.000085 - r*.0031);
    vec3 mist = mix(vec3(.27,.25,.46), vec3(.34,.44,.74), pow(max(0., dot(d, normalize(vec3(${MOON.map(v=>v.toFixed(3)).join()})))), 6.));
    return mix(c, mist, f*.93);
  }
`;
const DAY=`
  uniform vec4 uGate[6], uDay[6]; uniform vec3 uSoil[6]; uniform vec2 uGap[6];
`;

export function* createHollow({ shared, quality, seed, outside, open }) {
  const phone=quality==='phone', high=quality==='high', scene=new T.Scene(), noise=Noise(seed+9), R=Rand(seed+55);
  scene.name='hollow'; scene.matrixWorldAutoUpdate=true;
  const height=lay(noise,outside), { solids,between }=bounds();
  const lamp={ uGate:{ value:GATES.map(g=>new T.Vector4(g.home.x,g.home.z,sin(g.home.turn),cos(g.home.turn))) },uDay:{ value:GATES.map(()=>new T.Vector4()) },
    uSoil:{ value:GATES.map(g=>new T.Vector3(...g.soil)) },uGap:{ value:GATES.map(g=>new T.Vector2(g.apart,g.bough)) },uGrain:shared.uNoise,uTime:shared.uTime };
  yield;

  const moon=new T.DirectionalLight(0xbdefff,2.25), way=new T.Vector3(MOON[0]-.3,.44,MOON[2]).normalize();
  moon.position.copy(way).multiplyScalar(55); moon.castShadow=true;
  moon.shadow.autoUpdate=false; moon.shadow.needsUpdate=true;
  moon.shadow.mapSize.setScalar(phone ? 1024 : high ? 4096 : 2048);
  Object.assign(moon.shadow.camera,{ left:-34,right:34,bottom:-22,top:24,near:1,far:120 });
  moon.shadow.normalBias=.04; moon.shadow.bias=-.0003;
  scene.add(moon,moon.target,new T.HemisphereLight(0xa6bcff,0x5b6a9e,1.15));

  const dome=new T.Mesh(new T.SphereGeometry(440,32,20),new T.ShaderMaterial({ side:T.BackSide,depthWrite:false,uniforms:{ uGrain:shared.uNoise,uTime:shared.uTime },
    vertexShader:'varying vec3 vRay; void main(){ vRay=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader:`varying vec3 vRay; ${NIGHT}
      void main(){
        gl_FragColor=vec4(nightSky(normalize(vRay),1.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.frustumCulled=false; dome.renderOrder=5; dome.name='night';
  scene.add(dome);

  // Snow over everything: stone where it is steep, a crust that glitters towards the moon, and day before the gaps.
  const snow=new T.MeshLambertMaterial({ vertexColors:true });
  snow.customProgramCacheKey=()=>'hollow-snow';
  snow.onBeforeCompile=s=>{
    Object.assign(s.uniforms,lamp);
    s.vertexShader='varying vec3 vWP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec3 vWP; uniform sampler2D uGrain;\n'+DAY+AIR+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 q=vWP.xz+vWP.y*vec2(.41,.72);
        vec4 near=texture2D(uGrain,q*.24), fine=texture2D(uGrain,q*1.43);
        float away=smoothstep(26.,60.,length(vWP.xz));
        if (away>0.) {
          vec4 crag=texture2D(uGrain,vWP.xz*.013+vWP.y*vec2(.011,.017)), rib=texture2D(uGrain,vec2(vWP.x+vWP.z,vWP.y*2.3)*.021);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.09,.15),away*smoothstep(.50,.66,crag.r*.55+rib.g*.45+.25*(1.-diffuseColor.r)));
        }
        float mark=near.r+fine.a*.55, stone=1.-smoothstep(.11,.41,diffuseColor.r);
        diffuseColor.rgb*=1.+(mark-.78)*(.33+stone*1.15);
        vec3 day=vec3(0.);
        for (int i=0; i<6; i++) {
          vec2 o=vWP.xz-uGate[i].xy; vec2 at=vec2(o.x*uGate[i].w-o.y*uGate[i].z,-(o.x*uGate[i].z+o.y*uGate[i].w));
          if (at.y<-.6 || at.y>15. || uDay[i].w<=0.) continue;
          // The warm breath of the other side has laid the ground bare before the gap.
          float bare=uDay[i].w*(1.-smoothstep(.55,1.,length(vec2(at.x/uGap[i].x,at.y/2.3))+(near.g-.5)*.9+(fine.r-.5)*.35));
          vec3 soil=uSoil[i]*(.55+1.1*fine.r)*(.7+.6*near.b);
          diffuseColor.rgb=mix(diffuseColor.rgb,soil,smoothstep(.12,.5,bare));
          float w=uGap[i].x*.86+.34*at.y, pool=smoothstep(-.3,.7,at.y)*exp(-at.y*.27)*(1.-smoothstep(w*.55,w,abs(at.x)));
          day+=uDay[i].rgb*pool*(.75+.5*near.a);
        }
        float glint=fract(sin(dot(floor(vWP.xz*46.),vec2(12.9898,78.233)))*43758.5453);
        vec3 toEye=normalize(cameraPosition-vWP);
        diffuseColor.rgb+=(1.-stone)*vec3(.8,1.1,1.3)*step(.9965,glint)*pow(max(0.,sin(glint*9000.+dot(toEye,vec3(31.,17.,23.)))),8.)*(1.-smoothstep(4.,13.,distance(cameraPosition,vWP)));`)
      .replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*day;\n#include <opaque_fragment>')
      .replace('#include <tonemapping_fragment>',`vec3 off=vWP-cameraPosition; float far=length(off);
        gl_FragColor.rgb=nightAir(gl_FragColor.rgb,far,off/far);
        #include <tonemapping_fragment>`);
  };

  // Fine where somebody walks and coarser towards the hills.
  const fineSteps=phone ? 104 : 168, coarse=phone ? 13 : 18, axis=[];
  for (let i=-coarse; i<=fineSteps+coarse; i++) {
    const t=i/fineSteps*2-1, over=max(0,abs(t)-1)*fineSteps/2/coarse;
    axis.push((t<0 ? -1 : 1)*(min(1,abs(t))*29+over*10+over**3*115));
  }
  { const N=axis.length, pos=new Float32Array(N*N*3), col=new Float32Array(N*N*3), index=[];
    for (let j=0; j<N; j++) { for (let i=0; i<N; i++) pos.set([axis[i],height(axis[i],axis[j]),axis[j]],(j*N+i)*3); if (j%12===11) yield; }
    for (let j=0; j<N-1; j++) for (let i=0; i<N-1; i++) { const a=j*N+i, b=a+1, c=a+N; index.push(a,c,b,b,c,c+1); }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setIndex(index); g.computeVertexNormals(); yield;
    const rock=new T.Color(0x4d5d80), white=new T.Color(0xc9e1f4), c=new T.Color(), n=g.attributes.normal, { n2 }=noise;
    for (let i=0; i<N*N; i++) {
      const x=pos[i*3], z=pos[i*3+2];
      c.copy(rock).lerp(white,smooth(.56,.91,n.getY(i)+.19*n2(.48*x,.48*z))).multiplyScalar(.88+.12*n2(.48*x,.48*z)+.08*n2(1.5*x,1.5*z));
      col.set([c.r,c.g,c.b],i*3);
    }
    g.setAttribute('color',new T.BufferAttribute(col,3));
    const field=new T.Mesh(g,snow); field.receiveShadow=true; field.name='snowfield'; scene.add(field); }
  yield;

  // The ice: the sky and the open gaps lie in it, with old cracks and drifts of blown snow on top.
  const ice=new T.Mesh(new T.CircleGeometry(9.5,48).rotateX(-PI/2),new T.ShaderMaterial({ uniforms:{ ...lamp },
    vertexShader:'varying vec3 vWP; void main(){ vWP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); }',
    fragmentShader:`varying vec3 vWP; ${DAY} ${NIGHT} ${AIR}
      void main(){
        vec3 off=vWP-cameraPosition; float far=length(off); vec3 d=off/far;
        vec4 a=texture2D(uGrain,vWP.xz*.061), b=texture2D(uGrain,vWP.xz*.27+a.rg*.12), c=texture2D(uGrain,vWP.xz*1.3);
        vec3 n=normalize(vec3((b.r-.5)*.035+(c.g-.5)*.02,1.,(b.b-.5)*.035+(c.a-.5)*.02)), r=reflect(d,n);
        float grazing=pow(1.-max(0.,dot(-d,n)),4.);
        vec3 col=mix(vec3(.010,.030,.062),vec3(.05,.12,.19),b.g*b.g)*1.1+nightSky(r,0.)*(.16+.84*grazing);
        for (int i=0; i<6; i++) {
          vec2 o=vWP.xz-uGate[i].xy; float v=o.x*uGate[i].z+o.y*uGate[i].w, u=o.x*uGate[i].w-o.y*uGate[i].z;
          float go=r.x*uGate[i].z+r.z*uGate[i].w, t=-v/max(go,1e-3);
          if (go<=0.) continue;
          float x=u+t*(r.x*uGate[i].w-r.z*uGate[i].z), y=vWP.y+t*r.y+.2;
          // Round at the top like the gap itself, drawn out and broken up by the ice.
          vec2 q=vec2(x/uGap[i].x,(y-uGap[i].y*.42)/uGap[i].y*1.75); q*=q;
          float gap=1.-smoothstep(.35,1.5,length(q)+.9*(b.g-.5)+.7*(c.r-.5));
          col+=uDay[i].rgb*gap*(.12+.62*grazing)*.52;
        }
        float vein=min(abs(a.r-.5),abs(b.a-.47)*.55), crack=1.-smoothstep(.0,.012,vein);
        col+=vec3(.16,.27,.36)*crack*(.35+.65*c.r);
        float rime=smoothstep(.56,.80,a.g*.6+b.r*.4+.085*smoothstep(3.4,7.,length(vWP.xz-vec2(${POND.x},${POND.z}))));
        col=mix(col,vec3(.17,.24,.40)*(.8+.5*c.r),rime*.85);
        gl_FragColor=vec4(nightAir(col,far,d),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  ice.position.set(POND.x,ICE,POND.z); ice.name='ice';
  scene.add(ice);
  yield;

  // Firs stand thick behind the gates and thin out towards the moon.
  const paint=paintNeedles(phone ? 256 : 512,seed,2,true); let step=paint.next();
  while (!step.done) { yield; step=paint.next(); }
  const needles=new T.MeshLambertMaterial({ map:step.value,side:T.DoubleSide,alphaTest:.37 });
  const bark=new T.MeshLambertMaterial({ color:0x3a3340 });
  for (const m of [needles,bark]) {
    const frost=m===needles;
    m.customProgramCacheKey=()=>'hollow-fir-'+frost;
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{ uGrain:shared.uNoise });
      s.vertexShader='varying vec3 vWP; varying float vUp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{ vec4 w=vec4(position,1.); vec3 n=normal;\n#ifdef USE_INSTANCING\nw=instanceMatrix*w; n=mat3(instanceMatrix)*n;\n#endif\nvWP=(modelMatrix*w).xyz; vUp=normalize(n).y; }');
      s.fragmentShader='varying vec3 vWP; varying float vUp; uniform sampler2D uGrain;\n'+AIR+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float lie=texture2D(uGrain,vWP.xz*.31+vWP.y*.17).r;
          ${frost ? 'diffuseColor.rgb+=vec3(.27,.44,.53)*smoothstep(.008,.1,diffuseColor.g)*(.55+.9*lie);' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.77,.9),smoothstep(.35,.8,vUp+lie*.4));'}`)
        .replace('#include <tonemapping_fragment>',`vec3 off=vWP-cameraPosition; float far=length(off);
          gl_FragColor.rgb=nightAir(gl_FragColor.rgb,far,off/far);
          #include <tonemapping_fragment>`);
    };
  }
  const trees=[], stand=(x,z,h)=>{ trees.push(put(x,height(x,z)-.26,z,TAU*R(),h/12)); if (hypot(x,z)<24) solids.push({ x,z,r:.22+.022*h }); };
  for (const t of [[-12.4,10.6,5.4],[-15.8,8.1,8.2],[-9.6,15.4,3.6],[13.1,11.8,6.6],[16.4,7.2,4.2],[10.4,17.2,8.8],[6.6,18.6,3.2]]) stand(...t);
  for (let i=0, n=phone ? 60 : 118; i<n; i++) {
    const a=(R()*2-1)*PI, d=R.range(24.4,66)+(abs(a)<.34 ? 14 : 0);
    if (abs(a)<.13+.1*R()) continue;
    const x=d*sin(a), z=d*cos(a);
    // Not straight behind a gap that nobody has opened yet: there one should see into the wood.
    if (GATES.some(g=>{ const { u,v }=local(g.home,x,z); return v>0 && abs(u)<1.2+.12*v && v<16 || hypot(u,v)<4.6; })) continue;
    stand(x,z,R.range(5,15.5));
  }
  yield;
  const firs=fir(R,12,{ tiers:phone ? 13 : 17,arms:phone ? 5.4 : 6.4,seg:phone ? 6 : 8,detail:FIR_DETAIL[phone ? 'phone' : 'low'] });
  yield;
  for (const [g,m] of [[firs.wood,bark],[firs.leaves,needles]]) {
    // Two rows, so that those behind the eye can be left out.
    for (const side of [0,1]) {
      const mine=trees.filter(t=>t.elements[14]>0===!!side), batch=new T.InstancedMesh(g,m,mine.length);
      mine.forEach((t,i)=>batch.setMatrixAt(i,t)); batch.computeBoundingSphere();
      batch.castShadow=batch.receiveShadow=true; batch.name='firs'; scene.add(batch);
    }
  }
  firs.shade.dispose();

  const rocks=new Geo({ aFault:4 }), { n2 }=noise;
  const stone=(i,x,z,size,rise,hard)=>{ boulder(rocks,noise,i+23,phone ? 7 : 9,phone ? 10 : 13,{ x,z,y:height(x,z)-rise*.32,rx:size,ry:rise,rz:size*.91,yaw:TAU*R() }); if (hard) solids.push({ x,z,r:size*.93 }); };
  between.forEach((b,i)=>{ stone(200+i,b.x,b.z,1.5,1.25+.5*R()); stone(230+i,b.x*1.07+R.range(-.8,.8),b.z*1.07,1.1,.8); });
  for (let i=0; i<(phone ? 60 : 120); i++) {
    const a=TAU*R(), d=i<34 ? R.range(6.2,20) : R.range(20,46), x=POND.x+d*sin(a), z=POND.z+d*cos(a);
    if (GATES.some(g=>{ const { u,v }=local(g.home,x,z); return abs(u)<4.2 && v>-7 && v<5; })) continue;
    const size=d<20 ? R.range(.14,.75) : R.range(.4,2.3), rise=size*R.range(.45,1.1);
    stone(i,x,z,size,rise,rise>.36 && d<23);
  }
  const mineral=rocks.build(), tint=[];
  for (let i=0; i<mineral.attributes.position.count; i++) {
    const frost=smooth(.27,.75,mineral.attributes.normal.getY(i)+.1*n2(i,3));
    tint.push(.058+.54*frost,.077+.64*frost,.126+.77*frost);
  }
  mineral.setAttribute('color',new T.Float32BufferAttribute(tint,3)); mineral.deleteAttribute('aFault');
  const stones=new T.Mesh(mineral,snow); stones.castShadow=stones.receiveShadow=true; stones.name='stones'; scene.add(stones);
  yield;

  // The trees of the gates, the same as outside. Those that shed their leaves stand bare here.
  const timbers=[];
  // files: what loadTree() gives for the gate.
  function raise(g,{ wood,leaves }) {
    const soil=(u,v)=>outside(g,u,v), pair=posts(g,wood.geometry), limb=bough(g,pair,seed+g.slot*17), host=new T.Group();
    host.position.set(g.home.x,0,g.home.z); host.rotation.y=g.home.turn; host.name='gate-'+g.id;
    const { map,normalMap,normalScale }=wood.material;
    const skin=timbered(new T.MeshLambertMaterial({ map,normalMap:phone ? null : normalMap,normalScale,vertexColors:true }),g,false);
    for (const shape of [planted(wood.geometry,g,0,soil),planted(wood.geometry,g,1,soil),limb.geometry]) host.add(new T.Mesh(shape,skin));
    if (leaves && EVERGREEN.has(g.kind)) {
      const green=timbered(new T.MeshLambertMaterial({ map:leaves.material.map,alphaTest:.36,side:T.DoubleSide,vertexColors:true }),g,true);
      for (const side of [0,1]) host.add(new T.Mesh(planted(leaves.geometry,g,side,soil),green));
    }
    host.add(new T.Mesh(icicles(g,limb.line,seed+g.slot*5),cold));
    host.traverse(o=>{ if (o.isMesh) o.castShadow=o.receiveShadow=true; });
    scene.add(host); host.updateMatrixWorld(true); host.traverse(o=>{ o.matrixAutoUpdate=false; });
    timbers.push(host);
    moon.shadow.needsUpdate=true;
    return { limb:limb.geometry,gap:pane(g,pair,limb.line,u=>soil(u,0)) };
  }
  const cold=new T.MeshLambertMaterial({ color:0xb9dcf2,emissive:0x123054,transparent:true,opacity:.86 });
  // Frost on top of everything, and day on what faces the gap.
  function timbered(m,g,leafy) {
    m.customProgramCacheKey=()=>'hollow-gate-'+leafy;
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{ uGrain:shared.uNoise,uOwn:{ value:lamp.uDay.value[GATES.indexOf(g)] },uGapAt:{ value:new T.Vector3(g.home.x,1.9,g.home.z) } });
      s.vertexShader='varying vec3 vWP, vWN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
      s.fragmentShader='varying vec3 vWP, vWN; uniform sampler2D uGrain; uniform vec4 uOwn; uniform vec3 uGapAt;\n'+AIR+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          float lie=texture2D(uGrain,vWP.xz*.37+vWP.y*.21).r, fleck=texture2D(uGrain,${leafy ? 'vWP.xz*1.9+vWP.y*.8' : 'vMapUv*vec2(1.7,.9)'}).g;
          ${leafy ? 'diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.42,.72,.74),vec3(.50,.68,.80),smoothstep(.50,.86,lie*.55+fleck*.35+.30*vWN.y));'
            : 'diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.72,.82,1.),vec3(.66,.80,.92),max(smoothstep(.34,.72,vWN.y*.8+lie*.42+(fleck-.5)*.4),.42*smoothstep(.56,.74,fleck*.7+lie*.35)));'}`)
        .replace('#include <opaque_fragment>',`
          vec3 toGap=uGapAt-vWP; float gapFar=length(toGap);
          outgoingLight+=diffuseColor.rgb*uOwn.rgb*(.25+max(0.,dot(vWN,toGap/gapFar)))*1.5/(1.+.35*gapFar*gapFar);
          #include <opaque_fragment>`)
        .replace('#include <tonemapping_fragment>',`vec3 off=vWP-cameraPosition; float far=length(off);
          gl_FragColor.rgb=nightAir(gl_FragColor.rgb,far,off/far);
          #include <tonemapping_fragment>`);
    };
    return m;
  }

  // Leaves, needles and petals that have blown in, thickest right before the gap. Only those of open gates are there.
  const LITTER=phone ? 34 : 64, litter=GATES.map(g=>{
    const leaf=new T.CircleGeometry(.5,5).rotateX(-PI/2), p=leaf.attributes.position;
    for (let i=0; i<p.count; i++) p.setXYZ(i,p.getX(i)*.55,.18*abs(p.getX(i)),p.getZ(i));
    leaf.computeVertexNormals();
    const m=new T.InstancedMesh(leaf,litterSkin,LITTER), at=new T.Object3D(), c=new T.Color();
    for (let i=0; i<LITTER; i++) {
      const v=-.15-6.4*R()**2.1, u=(R()+R()-1)*(g.apart*.85+.24*-v), { x,z }=place(g.home,u,v);
      at.position.set(x,height(x,z)+.012,z); at.rotation.set(R.range(-.4,.4),TAU*R(),R.range(-.4,.4)); at.scale.setScalar(R.range(.05,.115)*(g.form===3 ? .7 : 1)); at.updateMatrix();
      m.setMatrixAt(i,at.matrix); m.setColorAt(i,c.setRGB(...g.litter[R()<.62 ? 0 : 1]).multiplyScalar(R.range(.7,1.3)));
    }
    m.computeBoundingSphere(); m.receiveShadow=true; m.visible=false; m.name='litter'; scene.add(m);
    return m;
  });

  const flakes=snowfall(phone ? 420 : high ? 1100 : 760,Rand(seed),shared.uTime);
  scene.add(flakes);
  scene.traverse(o=>{ if (o!==dome && o.isMesh) { o.updateMatrixWorld(); o.matrixAutoUpdate=false; } });
  return {
    scene,height,lamp,moon,solids,raise,
    // How far a gate has opened: the day before it, the bare ground and what the wind has brought.
    lit(i,k) {
      const [r,g,b]=GATES[i].day;
      lamp.uDay.value[i].set(r*k,g*k,b*k,k); litter[i].visible=k>.02; litter[i].count=Math.ceil(k*LITTER);
    },
    floor:(x,z)=>max(height(x,z),hypot(x-POND.x,z-POND.z)<9.4 ? ICE : -9),
    constrain:fence(solids,open),
    dispose() {
      const seen=new Set(); scene.traverse(o=>{ if (o.geometry) seen.add(o.geometry); if (o.material) seen.add(o.material); if (o.isInstancedMesh) seen.add(o); });
      needles.map.dispose(); moon.dispose(); for (const s of seen) s.dispose();
    }
  };
}

// Snow in the air around the eye, wherever that is.
export function snowfall(count,R,clock,{ size=[24,12,24],fall=.24,gone=12,k=1 }={}) {
  const p=new Float32Array(count*3).map(()=>R()), g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(p,3));
  const flakes=new T.Points(g,new T.ShaderMaterial({ uniforms:{ clock,uPx:{ value:1 } },transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,uPx; varying float veil;
      void main(){
        vec3 size=vec3(${size.map(v=>v.toFixed(1)).join()}), p=position*size+vec3(.23,-${fall}-.4*position.x,.12)*clock;
        p+=.22*sin(vec3(.8,.4,.6)*clock+position.zxy*20.);
        vec3 lo=cameraPosition-size*.5;
        p=lo+mod(p-lo,size);
        float d=distance(cameraPosition,p);
        veil=${k.toFixed(2)}*smoothstep(.8,2.,d)*(1.-smoothstep(${(gone*.66).toFixed(1)},${gone.toFixed(1)},d));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(uPx*(.013+.012*position.z)/d,1.2,8.);
      }`,
    fragmentShader:`
      varying float veil;
      void main(){
        float a=veil*(1.-smoothstep(.16,.5,length(gl_PointCoord-.5)));
        gl_FragColor=vec4(.8,.9,1.,a*.75);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  flakes.frustumCulled=false; flakes.renderOrder=30; flakes.name='snowfall';
  return flakes;
}
