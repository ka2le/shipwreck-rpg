// Trees and plants seen from afar. Each is one upright card that wears portraits of its own model (see plates.js),
// sorted into blocks so that whole hillsides can be skipped. Air, sunlight and tint are worked out at its four
// corners, because a wood that fills the picture has millions of pixels and only a few thousand trees.
import * as THREE from 'three';
import { GALE, surroundings } from '../leaf.js';
import { AIR_AT, VALLEY_AIR } from './ground.js';
import { SNOW, TURN, seasonAt } from './habitat.js';
import { VIEWS_OF_TREE, portraits } from './plates.js';

const { abs, atan2, floor, hypot, max, min, round, PI }=Math;

// Leaves shade each other. Past the shadow map this is how much sun a spray gets by its depth in the crown and
// by the wood around it. Models and portraits both use it, so they agree where one takes over from the other.
export const CROWN=/* glsl */`float crownSun(float open, float wood){ return mix(.32, .95, smoothstep(.15, 1., open))*mix(1., .80, wood); }`;
// The two kinds of tree foliage, in the numbers that model and portrait share.
export const BROAD={ tintA:[.78,.86,.80], tintB:[1.2,1.1,.88], trans:[1.5,1.32,.5,2.7], amb:1.48, under:.8 }, FIR={ tintA:[.60,.78,.78], tintB:[1.0,1.03,.78], trans:[.95,1,.5,1.3], amb:1.3, under:.8 };
// A small tree gives way to its card nearer than a tall one, so that all of them do it at one size in the picture.
export const grade=s=>min(1.2,max(.55,s));
export const GRADE='clamp(length(instanceMatrix[0].xyz), .55, 1.2)';

// An instance keeps its own numbers where a matrix has its axes:
//   width, turn, where it ends, snow | lean x, height, lean z, autumn | tone, grade, kind, woodland | place
// A kind of foliage has two tints, the light that passes through it, how much sky it sees (tint a, w) and how much
// sun reaches it in a deep wood (tint b, w).
const VERTEX=/* glsl */`
#define VIEWS ${VIEWS_OF_TREE}.
varying vec4 vUv, vBoth, vAir, vThrough; varying vec3 vL, vH, vT0, vT1, vOwn; varying vec2 vLight;
uniform vec2 uShow, uGone; uniform vec4 uTintA[KINDS], uTintB[KINDS], uTrans[KINDS];
#ifdef STREAMED
  uniform float uLoaded[KINDS];
#endif
${VALLEY_AIR} ${AIR_AT}
#ifndef LOWLY
  uniform float uTime; ${GALE}
#endif
void main(){
  vec3 o = instanceMatrix[3].xyz; float turn = instanceMatrix[0].y, sy = instanceMatrix[1].y, wood = instanceMatrix[2].w;
  int kind = int(instanceMatrix[2].z + .5); vec4 a = uTintA[kind], b = uTintB[kind], tr = uTrans[kind];
  float rnd = fract(sin(dot(o.xz, vec2(12.9898,78.233)))*43758.5453), far = distance(o.xz, cameraPosition.xz), size = 1.;
  #ifdef FEW_PIXELS
    // On a phone a single fir across the valley is one dark speck that comes and goes with every step. There the
    // far woods keep together and end at a line.
    size -= (1. - smoothstep(.22, .46, wood))*smoothstep(220., 380., far); sy *= size;
  #endif
  vec3 f = normalize(cameraPosition - o - vec3(0., .5*sy, 0.) + vec3(1e-4, 0., 1e-4)), side = normalize(cross(vec3(0.,1.,0.), f));
  // Seen from above a card leans back, enough to keep its crown.
  vec3 up = normalize(mix(vec3(0.,1.,0.), cross(f, side), .5));
  #ifdef STREAMED
    // Seen from below, keep the shadowed trunk upright on the same axis
    // as its model. Only lay the branches back for an aerial view.
    if(f.y<0.)up=vec3(0.,1.,0.);
  #endif
  vec3 p = o + side*position.x*instanceMatrix[0].x*size + up*position.y*sy;
  p.xz += instanceMatrix[1].xz*position.y;
  #ifndef LOWLY
    p.xz += galeAt(o.xz)*bendAt(position.y*sy);
  #endif

  // Which portraits were taken from nearest to here. Turned over, each serves the opposite side as well.
  vec2 to = normalize(f.xz); float c = cos(turn), s = sin(turn), u = atan(to.x*c - to.y*s, to.x*s + to.y*c)*(VIEWS/${PI.toFixed(7)});
  #ifdef ONE_VIEW
    float k = floor(u + .5 + (rnd - .5)*.4), next = k;
  #else
    float k = floor(u), next = k + 1.;
  #endif
  vec2 both = mod(vec2(k, next), 2.*VIEWS), row = mod(both, VIEWS), over = 1. - 2.*step(VIEWS, both);
  vec3 at = vec3(instanceMatrix[2].z + .5, position.x*.99, .004 + .992*position.y);
  vUv = vec4((at.x + at.y*over.x)/float(KINDS), (row.x + at.z)/VIEWS, (at.x + at.y*over.y)/float(KINDS), (row.y + at.z)/VIEWS);
  vBoth = vec4(over, smoothstep(.34, .66, u - k), smoothstep(uShow.x, uShow.y, far/instanceMatrix[2].y));
  #ifdef STREAMED
    // Keep the entire tree until both parts of the detailed model arrive.
    vBoth.w = max(vBoth.w,1.-uLoaded[kind]);
  #endif
  #ifdef LOWLY
    vBoth.w *= 1. - smoothstep(uGone.x, uGone.y, far/instanceMatrix[0].z);
  #endif

  // The light of three's Lambert model and of the leaves (valley-01/materials.js). The card's own axes are
  // enough to say how the sun and the sky stand to every spray on it.
  vec3 toward = vec3(to.x, 0., to.y), sky = vec3(.2104,.8417,.5050);
  vL = vec3(dot(side, uSunDir), uSunDir.y, dot(toward, uSunDir)); vH = vec3(dot(side, sky), sky.y, dot(toward, sky));
  float tone = instanceMatrix[2].x, VL = max(dot(normalize(p - cameraPosition), uSunDir), 0.);
  vT0 = (a.rgb + (b.rgb - a.rgb)*.6*rnd)*tone; vT1 = (b.rgb - a.rgb)*.4*tone;
  vThrough = vec4(tr.rgb*tr.a, .10 + .80*VL*VL*VL);
  #ifdef LOWLY
    vLight = vec2(mix(1., b.w, wood), 2.9*a.w)*.3183099;
  #else
    // Beyond the shadow map a wood is dark between its stems and light on top.
    float low = mix(1., .12 + .88*position.y, .72*wood*smoothstep(46., 120., far));
    vLight = vec2(mix(1., b.w, wood)*low, 2.9*a.w*(.42 + .58*low))*.3183099;
  #endif
  // Across a valley a snowy wood shows the dark beneath its boughs more than the white on top of them.
  vOwn = vec3(rnd, instanceMatrix[0].w*(.72 + .5*fract(rnd*7.3))*mix(1., .58, smoothstep(140., 480., far)), instanceMatrix[1].w);
  #ifdef STREAMED
    vOwn.x = instanceMatrix[0].z;
  #endif
  vAir = airAt(p);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
  if (vBoth.w <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`;

const FRAGMENT=/* glsl */`
varying vec4 vUv, vBoth, vAir, vThrough; varying vec3 vL, vH, vT0, vT1, vOwn; varying vec2 vLight;
uniform sampler2D uPlate, uRelief; uniform vec3 uSunC; ${TURN} ${SNOW} ${CROWN}
void main(){
  vec4 t = texture2D(uPlate, vUv.xy), q = texture2D(uRelief, vUv.xy);
  q.x = .5 + (q.x - .5)*vBoth.x;
  #ifndef ONE_VIEW
    // Walking around a tree, one portrait passes its sprays on to the next, a few at a time.
    vec4 t2 = texture2D(uPlate, vUv.zw), q2 = texture2D(uRelief, vUv.zw);
    q2.x = .5 + (q2.x - .5)*vBoth.y;
    vec2 give = clamp((min(vec2(1.), 1.6*vec2(1. - vBoth.z, vBoth.z))*1.14 - vec2(q.a, q2.a))/.14, 0., 1.);
    t.a *= give.x; t2.a *= give.y;
    float k = step(t.a, t2.a); t = mix(t, t2, k); q = mix(q, q2, k);
  #endif
  #if !defined(ONE_VIEW) || defined(LOWLY)
    if (vBoth.w < 1.) t.a = min(t.a, 1.)*mix(.3, 1., clamp((vBoth.w*1.14 - q.a)/.14, 0., 1.));
  #endif
  #ifdef SOFT_EDGE
    float edge = clamp((t.a - .4)/max(fwidth(t.a), 1e-4) + .5, 0., 1.);
    if (edge <= 0.) discard;
  #else
    if (t.a < .4) discard;
  #endif
  vec2 n = q.xy*2. - 1.; vec3 N = vec3(n, sqrt(max(.02, 1. - dot(n, n))));
  // The brown timber in a portrait never turns gold or transmits light like a leaf.
  float wood = smoothstep(.001, .012, t.r - t.g), NL = dot(N, vL), open = q.b;
  vec3 c = t.rgb*mix(vT0 + vT1*q.a, vec3(.82), wood)*mix(.62, 1., open);
  #ifdef SEASONS
    float tone = dot(c, vec3(.30,.55,.15)), own = .6*vOwn.x + .4*q.a;
    #ifdef STREAMED
      own = q.a;
    #endif
    c = turned(c, fract(own*.45 + vOwn.x*1.7), vOwn.z*(1. - wood));
    #ifdef STREAMED
      c *= mix(vec3(1.),vec3(.87,1.22,1.),vOwn.z*(1.-wood));
    #endif
    c = snowOn(c, tone, snowLies(vOwn.y, own, N.y, tone, open));
  #endif
  #ifdef LOWLY
    float sun = vLight.x;
  #else
    float sun = crownSun(open, 0.)*vLight.x;
  #endif
  vec3 lit = uSunC*sun*(max(NL, 0.) + vThrough.rgb*((1. - wood)*(vThrough.a + .22*max(-NL, 0.))));
  lit += mix(vec3(.23,.245,.13), vec3(.6,.75,.9), .5 + .5*dot(N, vH))*(vLight.y*mix(.32, 1., open));
  vec3 light = c*lit;
  #ifdef STREAMED
    // Soft bounce from the forest floor on the underside of layered sprays.
    light += vec3(.009,.014,.006)*(1. - wood)*(1. - vOwn.z);
  #endif
  gl_FragColor = vec4(light*vAir.a + vAir.rgb, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef SOFT_EDGE
    gl_FragColor.a = edge;
  #endif
}`;

// kinds are the models, each with the traits of its foliage: tintA, tintB, trans, amb, under. show is the range
// [from, to] in metres over which a card of full size fills in. Undergrowth also has a range over which it goes.
export function* createCards({ parent, name='valley-cards', kinds, Q, shared, seasons, painted, show, gone=null, pixels, plates, loaded }) {
  const phone=Q.name==='phone', high=Q.name==='high', BLOCK=phone ? 164 : 104;
  const quad=new THREE.BufferGeometry();
  quad.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); quad.setIndex([0,1,2,1,3,2]);
  const { frames, colour, relief }=plates ?? (yield* portraits(kinds,pixels));
  if (!phone) colour.anisotropy=high ? 4 : 1;
  const each=f=>({ value:kinds.map(k=>new THREE.Vector4(...f(k.traits))) }), uSunC=shared.uSunC ?? { value:new THREE.Color(7,5.95,4.48) };
  const { uGale, uShock }={ ...surroundings(), ...shared };
  const uniforms={ ...Object.fromEntries(['uSunDir','uFogCool','uFogWarm','uFogP','uTime'].map(n=>[n,shared[n]])), uGale, uShock, uSunC, uPlate:{value:colour}, uRelief:{value:relief},
    uTintA:each(t=>[...t.tintA,t.amb]), uTintB:each(t=>[...t.tintB,t.under]), uTrans:each(t=>t.trans), uGone:{ value:new THREE.Vector2(...(gone ?? [1e5,2e5])) } };
  const soft=high && Q.a2c;
  if(loaded)uniforms.uLoaded={value:loaded};
  const plate=(range,far,turning)=>new THREE.ShaderMaterial({
    name:name+(far ? '-far' : '')+(turning ? '-season' : ''), side:THREE.DoubleSide, alphaToCoverage:soft,
    defines:{ KINDS:kinds.length, ...(loaded && {STREAMED:1}), ...(far && { ONE_VIEW:1 }), ...(turning && { SEASONS:1 }), ...(soft && { SOFT_EDGE:1 }), ...(gone && { LOWLY:1 }), ...(phone && !gone && { FEW_PIXELS:1 }) },
    uniforms:{ ...uniforms, uShow:{ value:range } }, vertexShader:VERTEX, fragmentShader:FRAGMENT,
  });
  const range=new THREE.Vector2(...show), mats=[false,true].map(far=>[false,true].map(turning=>plate(range,far,turning)));
  const spare=[], group=new THREE.Group(); group.name=name; group.userData.materials=mats.flat(); parent.add(group);
  // Where only one portrait is worn. By then a tree is a few dozen pixels tall.
  const FAR=gone ? -1 : high ? 420 : phone ? 170 : 260;
  const blocks=[], season=[0,0,0,0];

  // One block. Rows of 16 numbers stay in planting order and are dealt out anew as the eye goes round.
  function block(rows, away=null, host=group) {
    const n=rows.length/16, from=Float32Array.from(rows), b=new THREE.InstancedMesh(quad,mats[0][0],n);
    let x0=1e9, x1=-1e9, y0=1e9, y1=-1e9, z0=1e9, z1=-1e9, turning=false;
    for (let i=0; i<n; i++) {
      const o=i*16, r=from[o]*.5;
      x0=min(x0,from[o+12]-r); x1=max(x1,from[o+12]+r); z0=min(z0,from[o+14]-r); z1=max(z1,from[o+14]+r); y0=min(y0,from[o+13]); y1=max(y1,from[o+13]+from[o+5]*1.1);
      turning ||= from[o+3]>.004 || from[o+7]>.004;
    }
    b.name=name+'-block'; b.renderOrder=3; b.matrixAutoUpdate=false; b.instanceMatrix.setUsage(gone ? THREE.StaticDrawUsage : THREE.DynamicDrawUsage); b.instanceMatrix.array.set(from);
    b.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),hypot(x1-x0,y1-y0,z1-z0)/2+1);
    const own=away && plate(new THREE.Vector2(...away),false,turning); if (own) { spare.push(own); b.material=own; }
    host.add(b);
    return { mesh:b, n, from, box:[x0,x1,z0,z1], turning, own, keys:new Float32Array(n), order:null, side:-1, x:1e9, z:1e9, whole:null, parts:false, d:0 };
  }

  // Nearest first: whatever stands behind the first crowns is then never shaded.
  function arrange(b, eyeX, eyeZ, dx, dz, close) {
    const { n, from, keys, mesh }=b, out=mesh.instanceMatrix.array;
    b.order ||= Uint32Array.from({ length:n },(_,i)=>i);
    for (let i=0; i<n; i++) { const x=from[i*16+12]-eyeX, z=from[i*16+14]-eyeZ; keys[i]=close ? x*x+z*z : x*dx+z*dz; }
    b.order.sort((p,q)=>keys[p]-keys[q]);
    for (let i=0; i<n; i++) { const p=b.order[i]*16; for (let e=0; e<16; e++) out[i*16+e]=from[p+e]; }
    mesh.instanceMatrix.needsUpdate=true;
  }

  return {
    group, frames,
    // trees: typed or plain lists from plantForest. size(i) gives [scale, height scale]. Trees beyond the
    // painted season map bring their own snow, autumn and woodland.
    sow(trees, model, size, away=null, host=group) {
      const cells=new Map(), E=new Array(16);
      for (let i=0; i<trees.x.length; i++) {
        const k=model(trees.kind[i]), { half, low, high:top }=frames[k], [s,tall]=size(trees,i), x=trees.x[i], z=trees.z[i];
        if (trees.snow) { season[0]=trees.snow[i]; season[1]=trees.autumn[i]; season[2]=trees.wood[i]; } else seasonAt(seasons,x,z,season);
        const sy=(top-low)*tall, tone=trees.tone ? trees.tone[i] : 1;
        const { broad }=kinds[k];
        E[0]=2*half*s; E[1]=trees.a[i]; E[2]=loaded?(trees.h?.[i]??.5):1; E[3]=season[0]*(broad ? .85 : 1);
        E[4]=trees.leanX[i]*sy; E[5]=sy; E[6]=trees.leanZ[i]*sy; E[7]=season[1]*(broad || !painted ? 1 : .19);
        E[8]=tone; E[9]=grade(s)*(kinds[k].range??1); E[10]=k; E[11]=season[2];
        E[12]=x; E[13]=trees.y[i]+low*tall; E[14]=z; E[15]=1;
        const wide=trees.snow ? 420 : BLOCK, a=away ? 0 : floor(x/wide), b=away ? 0 : floor(z/wide), key=a*4096+b;
        if (!cells.has(key)) cells.set(key,{ rows:[], of:floor(a/2)*4096+floor(b/2) });
        cells.get(key).rows.push(...E);
      }
      const made=[...cells.values()].map(c=>({ of:c.of, b:block(c.rows,away,host) }));
      // In the distance four neighbours are drawn as one.
      if (!away && !trees.snow) for (const of of new Set(made.map(m=>m.of))) {
        const parts=made.filter(m=>m.of===of).map(m=>m.b); if (parts.length<2) continue;
        const all=new Float32Array(parts.reduce((n,p)=>n+p.from.length,0)); let o=0;
        for (const p of parts) { all.set(p.from,o); o+=p.from.length; }
        const whole=block(all,null,host); whole.parts=true; whole.mesh.visible=false; for (const p of parts) p.whole=whole;
        blocks.push(whole); // before its parts, which look at it
      }
      blocks.push(...made.map(m=>m.b));
      return made.map(m=>m.b.mesh);
    },
    // One block that comes and goes with the walker, its rows of 16 numbers filled in already.
    put(rows) { const b=block(rows); blocks.push(b); return b; },
    drop(b) { blocks.splice(blocks.indexOf(b),1); group.remove(b.mesh); b.mesh.dispose(); },
    // Ground and woods are drawn together from the nearest on, so that each hides what the other need not draw.
    update(x, z) {
      let turns=gone ? 0 : phone ? 1 : 3;
      for (const b of blocks) {
        const { mesh, box }=b, cx=(box[0]+box[1])/2, cz=(box[2]+box[3])/2;
        const d=b.d=hypot(max(box[0]-x,0,x-box[1]),max(box[2]-z,0,z-box[3])), close=d<60;
        if (b.parts) mesh.visible=d>FAR; else if (b.whole) mesh.visible=b.whole.d<=FAR;
        if (!mesh.visible && !b.own) continue;
        mesh.renderOrder=orderAt(max(d,26)-9);
        if (!b.own) mesh.material=mats[d>FAR ? 1 : 0][b.turning ? 1 : 0];
        if (!turns) continue;
        // Sorted again after a few steps, or once the block is seen from another side.
        const side=close ? 16 : round((atan2(cz-z,cx-x)/PI+1)*8)%16;
        if (side===b.side && !(close && hypot(b.x-x,b.z-z)>14)) continue;
        const l=hypot(cx-x,cz-z) || 1;
        arrange(b,x,z,(cx-x)/l,(cz-z)/l,close);
        b.side=side; b.x=x; b.z=z; turns--;
      }
    },
    sunC:uSunC,
    count:()=>blocks.reduce((n,b)=>n+(b.parts ? 0 : b.n),0),
    dispose() { for (const m of [...mats.flat(),...spare,colour,relief,quad]) m.dispose(); for (const b of blocks) b.mesh.dispose(); },
  };
}

// Where something d metres away comes among the ground tiles and tree blocks.
export const orderAt=d=>2+min(.99,abs(d)/5000);
