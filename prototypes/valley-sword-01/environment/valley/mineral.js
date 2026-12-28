// Shared by exposed rock and the stones that have fallen away from it.
// aFault carries the bedding coordinate, fissure depth, dampness and open sky.
import { Geo, Rand, TAU, lerp, place, smooth } from '../../../valley-01/util.js';
import { swap } from './ground.js';
import { flint, shale } from './shale.js';

const { abs, sin, cos, max, hypot }=Math;

export function mineral(rock) {
  const m=rock.clone();
  m.customProgramCacheKey=()=>rock.customProgramCacheKey()+'-mineral';
  m.onBeforeCompile=(shader,renderer)=>{
    rock.onBeforeCompile(shader,renderer);
    const tile=shale(shader.uniforms.uRock.value);
    shader.uniforms.uRock={value:tile};
    swap(shader,'fragmentShader','uniform sampler2D uRock, uMoss;',`uniform sampler2D uRock, uMoss;
      ${flint(tile)}`);
    shader.vertexShader='attribute vec4 aFault; varying vec4 vFault;\n'+shader.vertexShader;
    shader.fragmentShader='varying vec4 vFault;\n'+shader.fragmentShader;
    // Instanced slabs are stretched in three independent directions. Correct
    // the normals before choosing the faces that hold moss or collect snow.
    swap(shader,'vertexShader','gn = mat3(instanceMatrix) * gn;',`
      mat3 axes=mat3(instanceMatrix);
      gn=axes*(gn/max(vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])),vec3(.000001)));`);
    swap(shader,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\n vFault = aFault;');
    swap(shader,'fragmentShader','vec3 rWN = normalize(vWN)',`
      vec3 plane = normalize(cross(dFdx(vWP),dFdy(vWP)));
      vec3 rWN = normalize(mix(normalize(vWN),plane,.21))`);
    swap(shader,'fragmentShader','rp = vWP*1.04',`
      rp = vWP*.63 + .079*texture2D(uNoise,vWP.xz*.13+vWP.y*vec2(.11,-.14)).rgb`);
    swap(shader,'fragmentShader','texture2D(uMoss, vWP.xz*1.1 + vWP.y*vec2(.9,.7))',`
      texture2D(uMoss, rp.zy*1.9)*rw.x + texture2D(uMoss, rp.xz*1.9)*rw.y + texture2D(uMoss, rp.xy*1.9)*rw.z;
      vec4 mineralGrain=flint(vWP,rw,vViewPosition.z);
      rk.r=clamp(rk.r+.56*mineralGrain.w,0.,1.)`);
    swap(shader,'fragmentShader','rWN + bump*2.1','rWN + bump*1.72 + mineralGrain.xyz*.89');
    // Thin clay seams follow the same fold as the much wider recesses in the mesh.
    swap(shader,'fragmentShader','vec3 cM = mix(',`
      float bed = vFault.x + (bz.g-.5)*.24 + (rk.a-.5)*.09;
      float along = dot(vWP.xz,vec2(.79,.63));
      vec4 strata = texture2D(uNoise,vec2(along*.026,bed*.148));
      float slit = abs(fract(bed*.66 + strata.b*.41)-.5);
      float crack = (1.-smoothstep(.008,.054+fwidth(bed)*.23,slit))*smoothstep(.34,.61,strata.r);
      float tear = abs(fract(along*.31-bed*.075+bz.g*.13+strata.a*.08)-.5);
      float rift = (1.-smoothstep(.004,.029,tear))*smoothstep(.40,.66,strata.b);
      float joint = smoothstep(.34,.88,vFault.y+(bz.r-.50)*.43);
      float stain = texture2D(uNoise,vec2(along*.33,vWP.y*.031)+.023*bz.gb).g;
      float damp = clamp(vFault.z + .75*(stain-.52) + .17*(bz.b-.5),0.,1.);
      float face = 1.-smoothstep(.5,.96,abs(rWN.y));
      cR *= mix(vec3(.51,.68,.88),vec3(1.55,1.16,.71),smoothstep(.27,.75,strata.g));
      float calcite = smoothstep(.63,.75,bz.b+.33*(rk.r-.50))*smoothstep(.47,.67,strata.a);
      cR += vec3(.14,.125,.095)*calcite;
      cR += vec3(.126,.112,.100)*smoothstep(.63,.75,strata.b+(rk.a-.50)*.28)*face;
      cR *= mix(.62,1.53,strata.r)*(1.-.76*max(crack*face,rift))*(1.-.74*joint);
      cR *= mix(vec3(1.),vec3(.30,.41,.47),damp);
      float growth = rWN.y*.37 + bz.g*.52 + .23*stain + .37*bm.a + .18*vFault.z;
      mw = max(mw,smoothstep(.80,1.,growth))*(1.-smoothstep(.65,.97,damp))*(1.-.81*joint);
      vec3 cM = mix(`);
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      {
        float sky = vFault.w*(1.-.33*joint);
        reflectedLight.indirectDiffuse *= sky;
        reflectedLight.directDiffuse *= mix(.18,1.,sky);
        vec3 eye = normalize(vViewPosition);
        float rim = pow(1.-clamp(dot(eye,normal),0.,1.),4.);
        reflectedLight.indirectDiffuse += vec3(.083,.135,.16)*rim*damp*sky*(1.-mw);
      }`);
  };
  return m;
}

// A fallen wedge. Clip the shoulders obliquely and break one edge on a partly
// opened seam. Keep most of the width low down so even a tilted ledge has weight.
export function boulder(g,noise,seed,rows,cols,{ x=0,y=0,z=0,rx=1,ry=1,rz=1,yaw=0,damp=0 }={}) {
  const R=Rand(seed), P=[], fault=[], { n3 }=noise, c=cos(yaw), s=sin(yaw);
  const lean=R.range(-.29,.29), slope=R.range(-.45,.42), cut=R.range(.16,.53), offset=R()*74;
  const planes=[];
  for (let k=0;k<8;k++) {
    const a=TAU*(k+R()*.63)/8, v=R.range(-.29,.62), f=1/(hypot(1,v)*R.range(.78,1.02));
    planes.push([f*cos(a),f*v,f*sin(a)]);
  }
  for (let i=0;i<rows;i++) for (let j=0;j<cols;j++) {
    const a=-j/cols*TAU, b=lerp(-TAU/4,TAU/4,i/(rows-1));
    const u=cos(a)*cos(b), v=sin(b), w=sin(a)*cos(b);
    let d=max(.86,1.06*v+slope*u+.14*w,-v);
    for (const [a,b,c] of planes) d=max(d,a*u+b*v+c*w);
    const grain=n3(offset+u*3.1,v*3.1,w*3.1);
    const seam=v+slope*u+.14*w+.081*grain, split=smooth(.19,.012,abs(seam-cut))*smooth(-.36,.74,w);
    const r=(1-.13*split+.098*grain+.037*n3(u*8.1,v*8.1,w*8.1))/d;
    const X=(u+lean*v)*r*rx, Z=w*r*rz;
    P.push(x+c*X+s*Z,y+ry*v*r,z+c*Z-s*X);
    fault.push([seam*1.35*ry,split,damp,.56+.44*smooth(-.32,.42,v)]);
  }
  g.surface(rows,cols,P,true,()=>[0,0],(i,j)=>[fault[i*cols+j%cols]]);
}

export function stoneShape(noise,seed,rows,cols) {
  const g=new Geo({aFault:4});
  boulder(g,noise,seed,rows,cols);
  return g.build();
}

// A detached block, a shelf in its parent seam and two broken shoulders.
// The spalls overlap the foot of the block. The shoulders remain clear of
// the central ledges where the snails look for purchase.
export function looseStone(noise,seed,rows,kind) {
  const [m,n]=rows>8 ? [6,9] : rows>5 ? [5,7] : [4,5];
  const g=new Geo({aFault:4}), R=Rand(seed*397);
  boulder(g,noise,seed,rows,rows*2);
  for (let i=0;i<kind%4;i++) {
    const a=R.range(-1,1)+i*2.35, r=R.range(.28,.58);
    boulder(g,noise,seed+57+i,m,n,{
      x:cos(a)*.74,z:sin(a)*.74,y:-.09,rx:r,rz:r*R.range(.68,1.4),ry:r*R.range(.54,1.53),yaw:a+.4,
    });
  }
  return g.build();
}

// Keep the surveyed centres and obstacle radii. Sink the uphill edge into
// its seam and turn the broader shoulders across the contour on a steep face.
export function seatedStones(rocks,land) {
  const out=new Float32Array(16*rocks.x.length);
  for (let i=0;i<rocks.x.length;i++) {
    const x=rocks.x[i], z=rocks.z[i], r=rocks.r[i], h=rocks.h[i], a=rocks.a[i];
    const n=land.normal(x,z,undefined,max(.32,.54*r)), bank=smooth(.98,.55,n.y);
    const angle=lerp(a,Math.atan2(n.x,n.z)+.37*sin(a),bank);
    const y=rocks.y[i]-h*(.09+.32*bank+.83*smooth(.74,.37,n.y));
    place(x,y,z,angle,r,n,.38+.44*bank,h,r*lerp(.72,1.08,h%1)).toArray(out,i*16);
  }
  return out;
}
