// What the wave threw off and kept: clods of earth that hang in the air before the lip, roots that drip from it, and
// leaves that come down on every side of it, each towards the ground its own tree stands on.
import * as THREE from 'three';
import { Geo, Rand, TAU, clamp, lerp, place, smooth } from '../../../valley-01/util.js';
import { cellUV } from '../../../valley-01/textures.js';
import { VALLEY_AIR } from '../valley/ground.js';
import { limb, tier } from '../valley/deadwood.js';
import { copies, still } from '../valley/relics.js';
import { boulder, mineral, stoneShape } from '../valley/mineral.js';
import { BREAKER } from './earth.js';
import { aisle } from './grove.js';
import { curl } from './shape.js';

const V=THREE.Vector3, { abs, cos, hypot, max, min, sin, sqrt }=Math;

export function throwSpray(env,breaker,group,earth) {
  const { Q, noise, seed, mats, root }=env, { wave }=breaker, R=Rand(seed*83+613), w={}, p={};
  const at=(x,y,z)=>{ breaker.world(x,z,w); return new V(w.x-BREAKER.x,y,w.z-BREAKER.z); };
  const bark=new Geo({ aBark:4 }), strands=[], seg=tier(Q,6,5,4), steps=tier(Q,8,6,4);
  // A root lets itself down. The finest hairs of it only show from close by.
  function drip(from,len,r,out) {
    const a=R()*TAU, sway=len*R.range(.05,.16), path=[];
    for (let i=0;i<=steps;i++) { const t=i/steps; path.push(new V(from.x+out.x*t*(1-.6*t)+sway*sin(a+t*3.4)*t,from.y-len*t,from.z+out.z*t*(1-.6*t)+sway*cos(a*1.7+t*2.9)*t)); }
    limb(bark,path,r,r*.12,seg,{ moss:.3,flare:.7 });
    return path;
  }

  // ---- roots along the lip, longest where a tongue reaches out ----
  for (let k=0,n=tier(Q,86,64,34);k<n;k++) {
    const x=R.range(-21,22), v=R.range(.485,.565); if (R()>curl(x)*1.1 || abs(x-aisle(v))<1.9) continue;
    wave.at(x,v,p); const long=R()<.24 ? R.range(1.7,3.1) : R.range(.35,1.4), out=at(p.x,0,p.z+R.range(.05,.5)).sub(at(p.x,0,p.z));
    const from=at(p.x,p.y+.14,p.z-.08), path=drip(from,long,.018+.021*long,out);
    if (long>1.2) for (const t of [.3,.55]) { const q=path[Math.round(t*steps)]; drip(q,long*R.range(.25,.5),.011,at(p.x+R.range(-.5,.5),0,p.z+R.range(-.3,.3)).sub(at(p.x,0,p.z))); }
    if (R()<.5) strands.push(place(from.x,from.y-.1,from.z,R()*TAU,R.range(.9,1.5),null,0,R.range(.6,1.9)));
  }

  // ---- drops ---- thrown ahead of the lip, small ones furthest and highest
  const lumps=new Geo({ aFault:4 }), spots=[];
  for (let tries=0;spots.length<tier(Q,30,24,15) && tries<500;tries++) {
    const x=R.range(-19,21), far=R()**1.3, size=lerp(.92,.13,far**.6)*R.range(.7,1.25); if (R()>curl(x)) continue;
    if(abs(x-aisle(.565))<3.2+size) continue;
    wave.at(x,.565,p);
    const y=p.y+R.range(-1.8,1.6)+3.4*far*R.range(-.2,1), z=p.z+size+.7+far*7.5;
    if (spots.some(s=>hypot(s.x-x,s.y-y,s.z-z)<(s.size+size)*1.5+.25)) continue;
    spots.push({ x,y,z,size });
  }
  const g=[], floating=[], split=tier(Q,[13,18],[10,14],[7,10]);
  for (const { x,y,z,size } of spots) {
    const c=at(x,y,z), before=lumps.count, rootStart=bark.count, small=size<.3 ? .6 : 1;
    boulder(lumps,noise,Math.floor(R()*1e6),max(5,Math.round(split[0]*small)),max(7,Math.round(split[1]*small)),{ x:c.x,y:c.y,z:c.z,rx:size*R.range(.85,1.2),ry:size*R.range(.7,1),rz:size*R.range(.85,1.2),yaw:R()*TAU });
    for (let i=before;i<lumps.count;i++) g.push([c,size]);
    // Whatever grew there still holds on to it.
    if (size>.3) for (let i=0;i<tier(Q,5,4,2);i++) { const a=R()*TAU; drip(new V(c.x+cos(a)*size*.35,c.y-size*.55,c.z+sin(a)*size*.35),size*R.range(.7,1.9),.012+.012*size,new V(cos(a)*size*.3,0,sin(a)*size*.3)); }
    if (size>.42) strands.push(place(c.x,c.y-size*.45,c.z,R()*TAU,1,null,0,size*1.3));
    floating.push({ before,end:lumps.count,rootStart,rootEnd:bark.count,strand:size>.42 ? strands.length-1 : -1,
      phase:x*2.7+z,rate:1.55-.48*size,lift:.30-.11*size });
  }
  const geometry=round(lumps.build()), P=geometry.attributes.position, N=geometry.attributes.normal, n=P.count, bytes=()=>new Uint8Array(n*4), ground=bytes(), land=bytes(), crest=bytes(), pull=new Int8Array(n*4), flow=new Float32Array(n*4), byte=v=>Math.round(255*clamp(v,0,1));
  for (let i=0;i<n;i++) {
    const [c,size]=g[i], up=N.getY(i), high=(P.getY(i)-c.y)/size, x=P.getX(i)+BREAKER.x, z=P.getZ(i)+BREAKER.z;
    ground.set([0,byte(.3),byte(.35+.6*up),byte(.62+.38*up)],i*4); land.set([0,0,128,0],i*4);
    crest.set([byte(smooth(.45,-.1,up)),byte((.08+.6*smooth(.55,.05,size))*smooth(-.1,.5,up)),byte(.75*smooth(0,.6,up)),byte(.5*smooth(.2,-.8,up))],i*4);
    pull.set([0,-127,0,0],i*4); flow.set([x+high*.7*size,z+high*.9*size,1,clamp(.5+.6*up,.3,1)],i*4);
  }
  geometry.deleteAttribute('aFault'); geometry.deleteAttribute('uv');
  const set=(name,array,size,normal)=>geometry.setAttribute(name,new THREE.BufferAttribute(array,size,normal));
  set('aGround',ground,4,true); set('aLand',land,4,true); set('aCrest',crest,4,true); set('aPull',pull,4,true); set('aFlow',flow,4,false); set('aMorph',new Float32Array(n),1,false);
  const drops=still(group,geometry,earth,'breaker-spray',{ order:2 }), roots=still(group,bark.build(),mats.bark,'breaker-roots');
  const stones=outcrops(env,group,wave,at), hanging=copies(root,group,'hanging',strands);
  // Keep the stones in one draw. Each takes its own roots and trailing leaves with it.
  const wood=roots.geometry.attributes.position, base=P.array.slice(), barkBase=wood.array.slice();
  for(const attr of [P,wood,hanging?.instanceMatrix]) attr?.setUsage(THREE.DynamicDrawUsage);
  for(const mesh of [drops,roots]) mesh.geometry.boundingSphere.radius+=.3;
  if(hanging) hanging.boundingSphere.radius+=.3;
  function bob(time) {
    for (const { before,end,rootStart,rootEnd,strand,phase,rate,lift } of floating) {
      const dy=lift*sin(time*rate+phase);
      for(let i=before;i<end;i++) P.setY(i,base[3*i+1]+dy);
      for(let i=rootStart;i<rootEnd;i++) wood.setY(i,barkBase[3*i+1]+dy);
      if(hanging && strand>=0) hanging.instanceMatrix.array[strand*16+13]=strands[strand].elements[13]+dy;
    }
    P.needsUpdate=wood.needsUpdate=true;
    if(hanging) hanging.instanceMatrix.needsUpdate=true;
  }
  return { drops, bob, near:[[[roots,stones],Q.name==='high' ? 130 : Q.name==='phone' ? 65 : 95],[[hanging].filter(Boolean),46]] };
}

// Each line of stone bends with the rock below the soil. Larger shelves
// show through the shoulders and their broken flakes run down the track.
function outcrops({Q,mats,noise,seed},group,wave,at) {
  const R=Rand(seed+721), placements=[], p={}, scale=new V();
  const normal=new V(), up=new V(0,1,0), turn=new THREE.Quaternion(), spin=new THREE.Quaternion();
  function put(x,v,width,depth,length,yaw,cut) {
    wave.at(x,v,p);
    const column=Math.round((x-wave.X(0))/wave.wide);
    const o=3*(column*wave.rows+Math.round(v*(wave.rows-1)));
    const [nx,ny,nz]=wave.N.subarray(o,o+3);
    normal.set(nx*BREAKER.ax-nz*BREAKER.az,ny,nx*BREAKER.az+nz*BREAKER.ax);
    const foot=at(x,p.y,p.z).addScaledVector(normal,-cut);
    turn.setFromUnitVectors(up,normal).multiply(spin.setFromAxisAngle(up,yaw-Math.PI/4));
    placements.push(new THREE.Matrix4().compose(foot,turn,scale.set(width,depth,length)));
  }
  for(const [x0,side] of [[-21,-1],[16,1]]) {
    for(let i=0;i<4;i++) {
      const base=x0+i*side*1.24;
      for(let v=.115;v<.65;v+=R.range(.013,.029)) {
        const x=base+.58*sin(11*v+i*.51)+R.gauss()*.21;
        if(abs(x-aisle(v))<2.8 || R()<.18) continue;
        const k=R.range(.55,1.23);
        put(x,v,k*.87,k*.45,k*1.28,R.range(-.28,.28),.24*k);
      }
    }
  }
  for(let i=0,n=tier(Q,200,138,80);i<n;i++) {
    const v=R.range(.012,.746), side=R.sign(), d=R.range(.79,2.4);
    for(let j=0;j<5;j++) {
      const s=v+R.gauss()*.005, x=aisle(s)+side*d+R.gauss()*.24, k=R.range(.034,.12)*(d>1.65 ? 1.65 : 1);
      put(x,s,k,k*.51,k*.84,R()*TAU,.18*k);
    }
  }
  const mesh=new THREE.InstancedMesh(stoneShape(noise,567,4,5),mineral(mats.rock),placements.length);
  placements.forEach((m,i)=>mesh.setMatrixAt(i,m));
  mesh.name='breaker-stone'; mesh.receiveShadow=true; group.add(mesh);
  return mesh;
}

// A clod is round to its very tips, where a whole row of its points meets in one.
function round(geometry) {
  const P=geometry.attributes.position, N=geometry.attributes.normal, index=geometry.index, sums=new Map(), key=i=>[P.getX(i),P.getY(i),P.getZ(i)].map(v=>Math.round(v*500)).join(), a=new V(), b=new V(), c=new V();
  for (let i=0;i<index.count;i+=3) {
    const k=[0,1,2].map(j=>index.getX(i+j)); a.fromBufferAttribute(P,k[0]); b.fromBufferAttribute(P,k[1]).sub(a); c.fromBufferAttribute(P,k[2]).sub(a); b.cross(c);
    for (const j of k) { const q=key(j); if (!sums.has(q)) sums.set(q,new V()); sums.get(q).add(b); }
  }
  for (let i=0;i<P.count;i++) { const n=sums.get(key(i)); if (n?.lengthSq()>1e-12) { a.copy(n).normalize(); N.setXYZ(i,a.x,a.y,a.z); } }
  return geometry;
}

// Leaves on their way down. From the ceiling that is up, for whoever stands below.
export function shedLeaves(env,breaker,list,group) {
  const { Q, tex, shared, seed }=env, { wave }=breaker, R=Rand(seed*29+4001), count=tier(Q,210,130,60), w={}, p={}, from=[], up=[], how=[], quad=[], uv=[], index=[];
  const turned=list.filter(t=>t.uy<.6), crown=list.filter(t=>t.uy>=.6);
  for (let i=0;i<count;i++) {
    // From under a crown, most of them where down is not down.
    const t=R.pick(R()<.72 ? turned : crown), x=t.x+R.gauss()*t.wide*.6, v=clamp(t.v+R.gauss()*t.wide*.6/100,.004,.996); wave.at(clamp(x,-32,32),v,p); breaker.world(p.x,p.z,w);
    const s=sin(p.g), h=t.h*R.range(.4,.72), k=[h,R(),R.range(.055,.105),R()];
    for (const [a,b] of [[0,0],[1,0],[0,1],[1,1]]) { from.push(w.x-BREAKER.x,p.y,w.z-BREAKER.z); up.push(-BREAKER.az*s,cos(p.g),BREAKER.ax*s); how.push(...k); quad.push((a-.5)*.86,b-.5); uv.push(...cellUV('fall'+i%4,a,b)); }
    const o=i*4; index.push(o,o+1,o+2,o+1,o+3,o+2);
  }
  const g=new THREE.BufferGeometry(), set=(name,array,size)=>g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
  set('position',from,3); set('aUp',up,3); set('aHow',how,4); set('aQ',quad,2); set('uv',uv,2); g.setIndex(index);
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({
    name:'breaker-leaves', side:THREE.DoubleSide, uniforms:{ ...Object.fromEntries(['uTime','uSunDir','uFogCool','uFogWarm','uFogP'].map(k=>[k,shared[k]])), uMap:{ value:tex.plants } },
    vertexShader:/* glsl */`
      attribute vec3 aUp; attribute vec4 aHow; attribute vec2 aQ; uniform float uTime; varying vec2 vU; varying vec3 vP; varying float vW;
      void main(){
        float w = aHow.w, life = aHow.x/(.50 + .30*w) + 3., t = mod(uTime + aHow.y*life, life), s = uTime*(1.5 + w) + w*70.;
        // It lies still for a moment before the next one lets go.
        float fall = min(t*(.50 + .30*w), aHow.x), high = aHow.x - fall, air = smoothstep(0., .5, high);
        vec3 a = normalize(cross(aUp, vec3(.31,.12,.94))), b = cross(a, aUp);
        vec3 p = (modelMatrix*vec4(position,1.)).xyz + aUp*(high + .03 + abs(cos(s))*.16*air) + (a*sin(s)*.42 + b*cos(s*.83)*.36)*air + (a*.31 + b*.17)*fall*.5;
        float keep = smoothstep(0., .35, fall)*smoothstep(life, life - .6, t)*smoothstep(.35, 1.1, distance(p, cameraPosition))*(1. - smoothstep(44., 56., distance(p, cameraPosition)));
        float q = s*.45 + w*9., d = (sin(s)*1.15 + .3)*air; vec3 u = a*cos(q) + b*sin(q), v = cross(aUp, u)*cos(d) + aUp*sin(d);
        p += (u*aQ.x + v*aQ.y)*aHow.z*keep;
        vU = uv; vP = p; vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
        if (keep < .02) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader:/* glsl */`
      uniform sampler2D uMap; varying vec2 vU; varying vec3 vP; varying float vW; ${VALLEY_AIR}
      void main(){
        vec4 t = texture2D(uMap, vU); if (t.a < .4) discard;
        float s = pow(max(dot(normalize(vP - cameraPosition), uSunDir), 0.), 2.), l = dot(t.rgb, vec3(.4,.45,.15));
        vec3 c = mix(vec3(.42,.72,.10), vec3(1.25,.86,.12), smoothstep(.35, .8, vW))*(l*1.4 + .03)*(.85 + 1.4*s);
        gl_FragColor = vec4(valleyAir(c, vP), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.name='breaker-leaves'; m.renderOrder=3; m.matrixAutoUpdate=false; m.castShadow=m.receiveShadow=false; g.computeBoundingSphere(); g.boundingSphere.radius+=9; group.add(m);
  return m;
}
