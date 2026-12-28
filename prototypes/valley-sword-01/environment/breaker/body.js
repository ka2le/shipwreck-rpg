// The wave's own ground. It wears the valley's litter, moss and earth, laid along the path that is walked, so that
// a wall and a ceiling look no different underfoot. The water it once was still shows in it: long furrows that run up
// the face and over, bare earth between them, and foam that has turned to pale stone.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../valley-01/util.js';
import { floorMaterial, swap } from '../valley/ground.js';
import { BREAKER } from './earth.js';
import { aisle } from './grove.js';
import { HALF, LIP, curl } from './shape.js';

const { abs, hypot, max, min }=Math;

export function earthMaterial({ tex, shared, Q }) {
  const m=floorMaterial({ tex,shared },{ far:false,morph:[1e6,2e6],fine:false,kind:'rocky' }), compile=m.onBeforeCompile, key=m.customProgramCacheKey();
  m.name='breaker-earth';
  m.customProgramCacheKey=()=>key+'-breaker';
  m.onBeforeCompile=shader=>{
    compile(shader);
    Object.assign(shader.uniforms,{ uUnder:{ value:.09 },uWay:{ value:new THREE.Vector4(BREAKER.ax,BREAKER.az,BREAKER.x,BREAKER.z) } });
    const vary='varying vec4 vFlow, vCrest; varying vec3 vPull;\n';
    shader.vertexShader='attribute vec4 aFlow, aCrest; attribute vec3 aPull;\n'+vary+shader.vertexShader;
    swap(shader,'vertexShader','vWP = gw.xyz;','vWP = gw.xyz; vFlow = aFlow; vCrest = aCrest; vPull = aPull;');
    shader.fragmentShader=vary+'uniform vec4 uWay;\n'+shader.fragmentShader.replaceAll('abs(gN.y)','abs(gN[1])').replaceAll('gN.y','vFlow.w');
    swap(shader,'fragmentShader','vec2 gp = vWP.xz;',`vec2 gp = vFlow.xy;
  // u runs along the crest and w against the pull of the wave.
  vec2 off = gp - uWay.zw; float u = dot(off, uWay.xy), w = off.y*uWay.x - off.x*uWay.y;`);
    // Its layers were laid by the water, so they follow the furrows instead of the level.
    swap(shader,'fragmentShader','float bed = vWP.y + .14*vWP.x - .21*vWP.z','float bed = .9*u + .11*w');
    swap(shader,'fragmentShader','diffuseColor.rgb = cG;',`
  float drawn = vCrest.x, foam = vCrest.y, turf = vCrest.z;
  { vec2 q = vec2(u + 1.3*(gMac.r - .5), w);
    vec4 a = texture2D(uNoise, q*vec2(.043, .0046)), b = texture2D(uNoise, q*vec2(.13, .0125) + .37), c = texture2D(uNoise, q*vec2(.47, .034) + .11);
    float strand = a.r*.55 + b.g*.45, fine = c.b;
    // Long bare furrows between combed turf.
    float bare = smoothstep(.47, .68, drawn + (strand - .5)*.55 + (fine - .5)*.30 + (nh.z - .5)*.16)*step(.02, drawn);
    vec3 loam = mix(vec3(.030,.019,.012), vec3(.150,.094,.052), clamp(fine*.9 + (rk.r - .5)*.8, 0., 1.));
    loam = mix(loam, vec3(.205,.135,.070), smoothstep(.56, .72, b.r)*.55);
    loam *= .62 + .75*smoothstep(.30, .62, c.g);
    vec3 sward = mix(vec3(.020,.036,.009), vec3(.118,.150,.034), clamp(.15 + .9*c.r + (nh.z - .5)*.6, 0., 1.))*mix(vec3(.82,1.02,.9), vec3(1.25,1.06,.78), a.g);
    float grown = turf*smoothstep(.30, .55, strand + .25*(1. - drawn) + (gMac.g - .5)*.5)*(1. - bare);
    cG = mix(cG, sward, .72*grown);
    cG = mix(cG, loam, bare);
    // Foam: a lace of pale stone, drawn out on the face and thick along the lip.
    vec2 f = vec2(u*.115 + .10*b.r, w*.050 + .13*a.b);
    vec4 l1 = texture2D(uNoise, f), l2 = texture2D(uNoise, f*2.7 + .4);
    // From afar the noise evens out, which would close the lace. It keeps its share of white there instead.
    float blur = smoothstep(2., 9., length(fwidth(f))*256.);
    float net = mix(1. - smoothstep(.012, .04 + .08*foam, abs(l1.g - .5)), .3*foam, blur), web = mix(1. - smoothstep(.01, .035 + .07*foam, abs(l2.r - .5)), .25*foam, min(1., blur*2.7));
    float white = foam*clamp(net*(.30 + .95*l2.b) + web*.62*smoothstep(.25, .8, foam), 0., 1.)*smoothstep(.34, .66, rk.r*.55 + c.r*.5 + foam*.24);
    cG = mix(cG, mix(vec3(.24,.215,.165), vec3(.60,.575,.49), rk.r*.8 + .25*c.r), white*.85);
    cM *= 1. - bare; nh.z = mix(nh.z, .4 + .5*c.g, bare); nh.xy += (c.ba - .5)*.5*drawn;
    // Fine gravel and leaf litter interrupt the long furrows on the
    // trodden route. Use the same coordinates on the wall and ceiling.
    float track = smoothstep(.19,.75,vG.x + .46*(gMac.r-.5) + .25*(rk.a-.5));
    if(track>0.) {
      vec2 dirt = vec2(u,w)*.76 + .16*gMac.gb;
      vec4 clay = texture2D(uEarth,dirt), grit = texture2D(uEarth,2.4*dirt.yx);
      vec4 drift = texture2D(uLitter,dirt*.56);
      float leaves = smoothstep(.51,.73,drift.a + .22*(1.-vG.x) + .14*(gMac.b-.5));
      vec3 soil = mix(vec3(.053,.028,.012),vec3(.31,.17,.077),clay.r*.86 + grit.r*.44);
      cG = mix(cG,mix(soil*(.72+.65*grit.a),drift.rgb*vec3(1.35,1.1,.78),leaves),.94*track);
      nh.xy = mix(nh.xy,1.6*(clay.gb-.5)+.87*(grit.gb-.5),track*(1.-leaves));
    }
  }
  diffuseColor.rgb = cG;`);
    swap(shader,'fragmentShader','normalize(gN + vec3(nh.x, 0., nh.y)*1.1 + wall)',`normalize(gN + ((vec3(uWay.x,0.,uWay.y)*uWay.x - vPull*uWay.y)*nh.x + (vec3(uWay.x,0.,uWay.y)*uWay.y + vPull*uWay.x)*nh.y)*1.1 + wall)`);
    // The sunny meadow shines back up into the hollow.
    swap(shader,'fragmentShader','reflectedLight.indirectDiffuse *= vG.w*(.58 + .58*nh.z);',`reflectedLight.indirectDiffuse *= vG.w*(.58 + .58*nh.z);
      reflectedLight.indirectDiffuse += diffuseColor.rgb*(vec3(.74,.78,.42)*vCrest.w + vec3(.17,.195,.175)*(1. - .7*vFlow.z))*(.62 + .5*nh.z);`);
    swap(shader,'fragmentShader','float wooded = vL.w*(1. - cover*.45);','float wooded = 1. - vFlow.z;');
  };
  return m;
}

// The body as one mesh. every is how many rows and columns of the lattice a side of its cells spans.
export function buildBody(breaker,{ every=1,noise,light }) {
  const { wave }=breaker, { columns:n, rows:R, X, Y, Z, N, A, comb }=wave, { n2 }=noise;
  const cols=[], rows=[]; for (let i=0;i<n-1;i+=every) cols.push(i); cols.push(n-1); for (let j=0;j<R-1;j+=every) rows.push(j); rows.push(R-1);
  const C=cols.length, K=rows.length, count=C*K+2*(C+K), P=new Float32Array(count*3), V=new Int16Array(count*4), G=new Uint8Array(count*4), L=new Uint8Array(count*4), F=new Float32Array(count*4), W=new Uint8Array(count*4), T=new Int8Array(count*4);
  const byte=v=>Math.round(255*clamp(v,0,1)), p={}, index=[];
  cols.forEach((i,a)=>{
    // Metres along the cut, over the relief as it is walked.
    let len=0; const run=new Float32Array(R); for (let j=1;j<R;j++) run[j]=len+=hypot(Y[i*R+j]-Y[i*R+j-1],Z[i*R+j]-Z[i*R+j-1]);
    const x=X(i), k=curl(x);
    rows.forEach((j,b)=>{
      const o=i*R+j, q=b*C+a, v=j/(R-1), d=i*R+max(0,j-1), u=i*R+min(R-1,j+1), ty=Y[d]-Y[u], tz=Z[d]-Z[u], tl=hypot(ty,tz) || 1;
      breaker.world(x,Z[o],p); P[q*3]=p.x-BREAKER.x; P[q*3+1]=Y[o]; P[q*3+2]=p.z-BREAKER.z;
      const nx=N[o*3], ny=N[o*3+1], nz=N[o*3+2], ax=BREAKER.ax, az=BREAKER.az;
      V[q*4]=32767*(nx*ax-nz*az); V[q*4+1]=32767*ny; V[q*4+2]=32767*(nx*az+nz*ax);
      breaker.world(x,Z[i*R]-run[j],p); F[q*4]=p.x; F[q*4+1]=p.z; F[q*4+2]=light.sun(x,v); 
      // Steep for whoever walks there, not steep as the crow flies.
      const g=wave.G[o]; F[q*4+3]=lerp(clamp(Math.cos(g)*ny+Math.sin(g)*nz,0,1),1,.55);
      T[q*4]=-127*az*tz/tl; T[q*4+1]=127*ty/tl; T[q*4+2]=127*ax*tz/tl;
      const edge=min(run[j],len-run[j],(HALF-.5-abs(x))*1.4), in3=smooth(.4,4.5,edge), wild=n2(x*.09+2,v*7), roofed=smooth(1.9,2.7,A[o])*k;
      const face=smooth(.06,.17,v)*smooth(.66,.56,v)*k, lip=smooth(.46,.55,v)*smooth(.675,.60,v)*k, crest=smooth(.58,.68,v)*smooth(.99,.82,v);
      const path=smooth(1.83,.48,abs(x-aisle(v))+.42*n2(x*.93,v*73))*smooth(.78,.70,v)*smooth(0,.012,v);
      G[q*4]=byte(path); G[q*4+1]=byte(.24+.16*n2(x*.42,v*31)+.22*face*smooth(.3,.1,v));
      G[q*4+2]=byte(.50+.42*n2(x*.14+2,v*11)+.18*in3-.5*path); G[q*4+3]=byte(light.sky(x,v));
      L[q*4]=L[q*4+1]=0; L[q*4+2]=128; L[q*4+3]=byte(.30*roofed);
      W[q*4]=byte(in3*max(face*(1-.25*roofed),.42*crest*smooth(.99,.86,v))*smooth(.42,-.30,comb[o])); W[q*4+1]=byte(in3*clamp(.95*lip+.24*face*smooth(.16,.42,v)+.03*crest+.3*wild*lip,0,1)); W[q*4+2]=byte(in3*(.55+.45*crest)); W[q*4+3]=byte(light.glow(x,v)*1.6);
    });
  });
  const quad=(a,b,c,d)=>index.push(a,b,c,b,d,c);
  for (let b=0;b<K-1;b++) { for (let a=0;a<C-1;a++) { const o=b*C+a; quad(o,o+1,o+C,o+C+1); } }
  // A strip that hangs into the ground on all four sides.
  let at=C*K;
  const hem=(list,turn)=>{ list.forEach((from,k)=>{ const q=at+k; for (let e=0;e<3;e++) P[q*3+e]=P[from*3+e]; P[q*3+1]-=1.7; for (const array of [V,G,L,F,W,T]) for (let e=0;e<4;e++) array[q*4+e]=array[from*4+e]; if (k) { const a=list[k-1], b=from, c=q-1, d=q; if (turn) quad(b,a,d,c); else quad(a,b,c,d); } }); at+=list.length; };
  hem(cols.map((_,a)=>a),true); hem(cols.map((_,a)=>(K-1)*C+a),false); hem(rows.map((_,b)=>b*C),false); hem(rows.map((_,b)=>b*C+C-1),true);
  const g=new THREE.BufferGeometry(), set=(name,array,size,normal=false)=>g.setAttribute(name,new THREE.BufferAttribute(array,size,normal));
  set('position',P,3); set('normal',V,4,true); set('aMorph',new Float32Array(count),1); set('aGround',G,4,true); set('aLand',L,4,true); set('aFlow',F,4); set('aCrest',W,4,true); set('aPull',T,4,true);
  g.setIndex(new THREE.BufferAttribute(count>65535 ? new Uint32Array(index) : new Uint16Array(index),1)); g.computeBoundingSphere();
  return g;
}
