import * as T from 'three';
import { Geo, Rand, TAU, sweep } from '../valley-01/util.js';
import { poolLevel } from '../sleeping-hill-02/land.js';

// The notch opens at a different angle on every pad. Lift the ridges of
// the radiating veins just enough to catch the grazing light from the pass.
function pad(g,r,x,z,size) {
  const yaw=r()*TAU, spread=r.range(.035,.21), yellow=r(), y=poolLevel+r.range(.004,.009);
  const k=g.count, n=36;
  for(let i=0;i<=n;i++) {
    const a=yaw+(TAU-spread)*i/n;
    const vein=i%4===0, edge=size*(1+.08*Math.sin(a*4)+.054*Math.sin(a*7)+.018*Math.cos(a*17));
    for(const t of [0,.48,.96,1]) {
      const c=Math.cos(a+.13*t), s=Math.sin(a+.13*t);
      const d=edge*t;
      const h=size*t*(.057*t*t*(1+.82*Math.cos(a*3))+(vein?.011:0));
      const light=(vein?1.13:1)*(.46+t*.59);
      g.v(x+c*d,y+h,z+s*d*.88,-c*t*.24,1,-s*t*.24,t,i/n,
        [light*(.046+.086*yellow),light*(.103+.074*yellow),light*.033]);
    }
    if(!i) continue;
    for(let j=0;j<3;j++) {
      const a=k+(i-1)*4+j;
      g.tri(a,a+4,a+1); g.tri(a+1,a+4,a+5);
    }
  }
}

function reed(g,r,x,y,z) {
  const h=r.range(.59,1.11), lean=r.range(-.16,.19);
  const top=new T.Vector3(x+lean,y+h,z+.078);
  const stem=[new T.Vector3(x,y-.05,z),new T.Vector3(x+lean*.3,y+h*.63,z+.035),top];
  sweep(g,stem,()=>.005,5,()=>[0,0],t=>[[.04+.07*t,.08+.12*t,.021]]);
  const head=[0,.011,.13,.15,.166,.208].map(d=>top.clone().add(new T.Vector3(lean*d,d,.066*d)));
  sweep(g,head,t=>t===0?.005:t>.76?.002:.019,7,()=>[0,0],t=>[[.076+t*.064,.029+t*.023,.011]]);
  for(let i=0;i<7;i++) {
    const a=r()*TAU,c=Math.cos(a),s=Math.sin(a),k=g.count;
    const reach=r.range(.13,.41), length=h*r.range(.58,1.03), hue=r.range(.84,1.27);
    for(let j=0;j<=6;j++) {
      const t=j/6, d=reach*t*t, up=length*t-d*d*1.22;
      for(const side of [-1,0,1]) {
        const w=side*.013*(1-t**4), light=(.11+.89*t)*(side?.81:1.16);
        g.v(x+c*d-s*w,y+up-.025-Math.abs(w)*.28,z+s*d+c*w,-c*.55-s*side*.31,.53,-s*.55+c*side*.31,0,0,
          [light*.129*hue,light*.219,light*.055]);
      }
      if(!j) continue;
      for(let b=0;b<2;b++) {
        const q=k+(j-1)*3+b;
        g.tri(q,q+1,q+3); g.tri(q+1,q+4,q+3);
      }
    }
  }
}

export function waterside({root,terrain,seed,tex}) {
  const g=new Geo({color:3}), r=Rand(seed+61), occupied=[];
  // Patches in sheltered inlets leave the middle open for the reflections.
  for(const [u,v] of [[-9.16,-5.7],[-4.3,-8.6],[4.05,-5.19],[8.95,-5.15]]) {
    for(let i=0;i<26;i++) {
      const x=u+r.gauss()*.98,z=v+r.gauss()*.68,size=r.range(.068,.206);
      if(terrain.shore(x,z)>.94 || occupied.some(p=>Math.hypot(x-p.x,z-p.z)<(size+p.size)*.94)) continue;
      pad(g,r,x,z,size);
      occupied.push({x,z,size});
    }
  }
  for(const [u,v] of [[-10.43,-5.2],[-7.6,-8.5],[-3.14,-7.2],[3.4,-5.6],[7.38,-4.63],[7.08,-8.25]]) {
    for(let i=0;i<32;i++) {
      const x=u+r.gauss()*.74, z=v+r.gauss()*.76, y=terrain.height(x,z);
      if(y>poolLevel+.077 || y<poolLevel-.19) continue;
      reed(g,r,x,y,z);
    }
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex.noise};
    shader.vertexShader='varying vec2 vPad;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vPad=uv;');
    shader.fragmentShader='varying vec2 vPad; uniform sampler2D uNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      if(vPad.x>0.) {
        float s=vPad.y*9., d=abs(fract(s+.5)-.5);
        float line=1.-smoothstep(.004,.042,d);
        float fork=abs(fract(vPad.x*8.-d*.89)-.5);
        vec3 freckles=texture2D(uNoise,vPad*vec2(.9,3.)).rgb;
        float vein=max(line,.54*(1.-smoothstep(.018,.09,fork))*smoothstep(.15,.43,vPad.x));
        diffuseColor.rgb*=.71+.52*freckles.g;
        diffuseColor.rgb+=vec3(.075,.067,.024)*vein;
        float rim=smoothstep(.945,1.,vPad.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.168,.084,.02),smoothstep(.68,.88,freckles.b+rim*.27)*.64);
      }`);
  };
  const plants=new T.Mesh(g.build(),material);
  plants.name='Rushes and floating pads';
  plants.receiveShadow=plants.castShadow=true;
  root.add(plants);
  return plants;
}
