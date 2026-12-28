// What the air carries. Each place keeps its own weather: leaves come down only in the autumn wood, snow only
// over winter ground, from the frozen tarn to the top of the mountain. Both fill one box that
// repeats around the walker, so nothing is simulated and nothing is left behind.
import * as THREE from 'three';
import { TAU, Rand, lerp, smooth } from '../../../valley-01/util.js';
import { cellUV } from '../../../valley-01/textures.js';
import { LAKE, PLACES } from './geography.js';
import { FALLS } from './gorge.js';
import { TOUCH } from './rise.js';
import { sweptLeaves } from './rising.js';
import { VALLEY_AIR } from './ground.js';
import { LAND } from './habitat.js';
import { VENTS } from './stones.js';

const { cos, sin, hypot, sqrt }=Math;
const OUT='#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const attributes=(g,list)=>{ for (const [name,array,size] of list) g.setAttribute(name,new THREE.Float32BufferAttribute(array,size)); return g; };

export function createAir({ parent, land, Q, seed, tex, shared, seasons, px }) {
  const R=Rand(seed*97+7), high=Q.name==='high', phone=Q.name==='phone', group=new THREE.Group(); group.name='valley-air'; parent.add(group);
  const pick=(...k)=>Object.fromEntries(k.map(n=>[n,shared[n]])), uDay={ value:1 }, uOn={ value:0 }, mats=[];
  const show=(o,name,order)=>{ o.name=name; o.renderOrder=order; o.frustumCulled=false; o.matrixAutoUpdate=false; group.add(o); mats.push(o.material); return o; };

  // ---- snow, and in the other seasons a little drifting seed ----
  const grains=high ? 1500 : phone ? 260 : 720, at=[], who=[];
  for (let i=0; i<grains; i++) { at.push(R(),R(),R()); who.push(R()); }
  const drift=show(new THREE.Points(attributes(new THREE.BufferGeometry(),[['position',at,3],['aW',who,1]]),new THREE.ShaderMaterial({
    name:'valley-drift', transparent:true, depthWrite:false, uniforms:{ ...pick('uTime','uSunDir'), ...seasons, uPx:px, uOn, uDay },
    vertexShader:/* glsl */`
      attribute float aW; uniform float uTime, uPx, uOn, uDay; uniform vec3 uSunDir; varying vec4 vC; ${LAND}
      void main(){
        bool flake = aW > .3; vec3 box = vec3(30., 15., 30.), vel = flake ? vec3(.46, -.55 - .55*aW, .30) : vec3(.16, -.03, .10);
        vec3 lo = cameraPosition - box*vec3(.5, .36, .5), p = lo + mod(position*box + vel*uTime - lo, box);
        float t = uTime*(.7 + aW) + aW*90.;
        p += vec3(sin(t), .5*sin(t*.7 + 2.), cos(t*.83))*(flake ? .16 : .42);
        vec4 land = texture2D(uLand, (p.xz - uLandR.xy)*uLandR.zw);
        float keep = flake ? smoothstep(.42, .78, land.r) : (1. - smoothstep(.04, .3, land.r))*(.3 + .7*land.b);
        vec4 mv = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv;
        float d = max(-mv.z, .05), size = uPx*(flake ? .011 + .010*fract(aW*7.) : .008)/d;
        gl_PointSize = clamp(size, 1.2, 10.);
        float s = pow(max(dot(normalize(p - cameraPosition), uSunDir), 0.), 3.);
        float a = keep*uOn*smoothstep(.5, 1.6, d)*(1. - smoothstep(10., 14.5, d))*min(1., size*.7);
        vC = flake ? vec4(vec3(.80,.87,.95)*(.75 + .5*s)*uDay, a*.92) : vec4(vec3(1.,.88,.62)*(.35 + 1.1*s)*uDay, a*(.38 + .34*sin(t*1.7)));
        if (a < .004) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader:`varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5)*2.; float a = max(0., 1. - r*r); if (a <= 0.) discard; gl_FragColor = vec4(vC.rgb, vC.a*a);\n${OUT}\n}`,
  })),'drifting',21);

  // ---- leaves ----
  const count=high ? 300 : phone ? 60 : 150, pos=[], quad=[], uv=[], index=[];
  for (let i=0; i<count; i++) {
    const x=R(), y=R(), z=R(), w=R();
    for (const [u,v] of [[0,0],[1,0],[0,1],[1,1]]) { pos.push(x,y,z); quad.push((u-.5)*.86,v-.5,w); uv.push(...cellUV('fall'+i%4,u,v)); }
    const b=i*4; index.push(b,b+1,b+2,b+1,b+3,b+2);
  }
  const leafShape=attributes(new THREE.BufferGeometry(),[['position',pos,3],['aQ',quad,3],['uv',uv,2]]); leafShape.setIndex(index);
  const leaves=show(new THREE.Mesh(leafShape,new THREE.ShaderMaterial({
    name:'valley-leaves', side:THREE.DoubleSide, uniforms:{ ...pick('uTime','uSunDir','uFogCool','uFogWarm','uFogP'), ...seasons, uMap:{ value:tex.plants }, uDay },
    vertexShader:/* glsl */`
      attribute vec3 aQ; uniform float uTime; varying vec2 vU; varying vec3 vP; varying float vW; ${LAND}
      void main(){
        float w = aQ.z, t = uTime*(1.5 + w) + w*70.; vec3 box = vec3(36., 13., 36.), vel = vec3(.52, -.58 - .34*w, .34);
        vec3 lo = cameraPosition - box*vec3(.5, .30, .5), p = lo + mod(position*box + vel*uTime - lo, box);
        // A leaf rocks from side to side and stalls at the end of each swing.
        p += vec3(sin(t)*.40, abs(cos(t))*.16, cos(t*.83)*.34);
        float keep = smoothstep(.45, .8, texture2D(uLand, (p.xz - uLandR.xy)*uLandR.zw).g)*smoothstep(.7, 2., distance(p, cameraPosition))*(1. - smoothstep(14., 18., distance(p.xz, cameraPosition.xz)));
        float a = t*.45 + w*9., b = sin(t)*1.15 + .3; vec3 u = vec3(cos(a), 0., sin(a)), v = vec3(-sin(a)*sin(b), cos(b), cos(a)*sin(b));
        p += (u*aQ.x + v*aQ.y)*(.055 + .05*w)*keep;
        vU = uv; vP = p; vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
        if (keep < .02) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader:/* glsl */`
      uniform sampler2D uMap; uniform float uDay; varying vec2 vU; varying vec3 vP; varying float vW; ${VALLEY_AIR}
      void main(){
        vec4 t = texture2D(uMap, vU); if (t.a < .4) discard;
        float s = pow(max(dot(normalize(vP - cameraPosition), uSunDir), 0.), 2.), l = dot(t.rgb, vec3(.4,.45,.15));
        vec3 c = mix(vec3(1.30,.26,.045), vec3(1.25,.68,.09), smoothstep(.2, .7, vW))*(l*1.5 + .03)*(.75 + 1.9*s)*uDay;
        gl_FragColor = vec4(valleyAir(c, vP), 1.);
        ${OUT}
      }`,
  })),'falling-leaves',1);

  const swept=land.rising && sweptLeaves(leaves);
  if (swept) { group.add(swept); mats.push(swept.material); }

  // ---- steam, spray and mist: soft upright sheets that turn to the eye ----
  const spot=[], plane=[], look=[], order=[];
  const sheet=(x,y,z,w,h,k,rise,near)=>{ const s=R(), b=spot.length/3; for (const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]) { spot.push(x,y,z); plane.push(u,v,w,h); look.push(s,k,rise,near); } order.push(b,b+1,b+2,b+1,b+3,b+2); };
  const some=(h,l,p)=>high ? h : phone ? p : l;
  for (const [x,z,s] of VENTS) for (let i=0; i<some(6,4,2); i++) { const X=x+R.gauss()*.4*s, Z=z+R.gauss()*.4*s; sheet(X,land.height(X,Z)-.2,Z,R.range(2.2,4.4)*s,R.range(5,13)*s,R.range(.42,.62)*some(1,1.15,1.5),1,1.2); }
  { const f=PLACES.fall; for (let i=0; i<some(12,7,3); i++) sheet(f.x+1+R.gauss()*4.5,3.1,-1385+R.range(-1.5,7),R.range(7,15),R.range(5,14),R.range(.34,.55),.55,3); }
  if (land.rising) for (let i=0;i<some(16,11,5);i++) { // where the rising river comes down again, and a little along the wall behind it
    if (i%4===3) sheet(FALLS.x+3+R.range(-1,1),FALLS.pool+R.range(2,16),FALLS.z+R.gauss()*4,R.range(8,13),R.range(16,30),R.range(.16,.30),1.3,2);
    else sheet(TOUCH.x+R.range(-3,2),TOUCH.y-.6,TOUCH.z+R.gauss()*4,R.range(7,12),R.range(4,9),R.range(.24,.46),.42,2);
  }
  else if (land.paint) for (let i=0;i<some(23,16,8);i++) {
    sheet(FALLS.x+12+R.range(-1,7),FALLS.pool-1,FALLS.z+R.gauss()*6,R.range(9,17),R.range(9,18),R.range(.24,.57),.48,1.5);
  }
  for (let i=0; i<some(10,6,3); i++) { // on the lake, thickest under the far shore
    const a=i*2.4, q=sqrt(R())*.95, x=64+cos(a)*128*q, z=-560+sin(a)*92*q; sheet(x,LAKE-.4,z,R.range(55,115),R.range(4,9.5),R.range(.34,.55),0,26);
  }
  { const c=PLACES.hollow; for (let i=0; i<some(6,4,2); i++) { const a=R()*TAU, r=lerp(8,24,R()), x=c.x+cos(a)*r, z=c.z+sin(a)*r; sheet(x,land.height(x,z)-.2,z,R.range(9,17),R.range(1.2,2.6),.5,.06,3.5); } }
  const breath=attributes(new THREE.BufferGeometry(),[['position',spot,3],['aP',plane,4],['aL',look,4]]); breath.setIndex(order);
  show(new THREE.Mesh(breath,new THREE.ShaderMaterial({
    name:'valley-breath', transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true, uniforms:{ ...pick('uTime','uSunDir','uNoise','uFogCool','uFogWarm','uFogP'), uDay },
    vertexShader:/* glsl */`
      attribute vec4 aP, aL; uniform float uTime; varying vec4 vS, vL; varying vec3 vP;
      void main(){
        vec3 f = cameraPosition - position; f.y = 0.; f = normalize(f + vec3(1e-4, 0., 1e-4)); float up = aP.y, sway = sin(uTime*.21 + aL.x*9.);
        // Steam opens as it climbs and leans the way the wind goes.
        vec3 p = position + vec3(f.z, 0., -f.x)*aP.x*aP.z*.5*mix(1., .55 + .75*up, aL.z) + vec3(0., up*aP.w, 0.);
        p.xz += vec2(.83,.55)*up*up*aP.w*(.28 + .16*sway)*aL.z + vec2(.83,.55)*sway*aP.z*.03;
        vS = aP; vL = aL; vP = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
      }`,
    fragmentShader:/* glsl */`
      uniform float uTime, uDay; uniform sampler2D uNoise; varying vec4 vS, vL; varying vec3 vP; ${VALLEY_AIR}
      void main(){
        float x = vS.x, y = vS.y, side = 1. - x*x, r = distance(vP, cameraPosition), climb = uTime*vL.z;
        vec2 q = vec2(x*vS.z, y*vS.w)*mix(.0085, .055, step(.03, vL.z));
        float n = texture2D(uNoise, q*vec2(1.,.62) + vec2(vL.x + uTime*.0035, vL.x*3. - climb*.052)).r, m = texture2D(uNoise, q*2.3 + vec2(-vL.x - uTime*.004, -climb*.10)).g;
        float a = side*side*smoothstep(0., .16, y)*pow(max(1. - y, 0.), 1.25)*smoothstep(.30, .74, n*.62 + m*.42)*vL.y*smoothstep(vL.w, vL.w*4., r);
        float s = clamp(dot(normalize(vP - cameraPosition), uSunDir), 0., 1.); s *= s;
        vec3 c = mix(vec3(.58,.66,.71), vec3(1.12,.98,.78), s*s*.75 + s*.12)*(.45 + .55*uDay);
        gl_FragColor = vec4(valleyAir(c, vP), clamp(a, 0., .85));
        ${OUT}
      }`,
  })),'valley-breath',19);

  const wood=PLACES.amber;
  return {
    update(time,dt,eye) {
      uOn.value=smooth(-58,-76,eye.z); drift.visible=uOn.value>0;
      if (swept) swept.visible=hypot(eye.x-FALLS.x,eye.z-FALLS.z)<190;
      leaves.visible=land.paint ? land.season(eye.x,eye.z,0).autumn>.04 : hypot(eye.x-wood.x,eye.z-wood.z)<wood.r+30;
    },
    day(v) { uDay.value=v; },
    dispose() { for (const m of mats) m.dispose(); },
  };
}
