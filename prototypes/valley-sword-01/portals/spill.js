// What gives a gate away to somebody close by: a tongue of snow that has blown out through the gap, and a few flakes that
// drift out over it and melt. The snow only lies on the open side, so nothing of it is seen from the trail.
import * as T from 'three';
import { Geo, Rand, smooth } from '../../valley-01/util.js';
import { AIR } from '../../valley-01/materials.js';

const { abs, max, min }=Math;

export function spill(gate,y0,outside,shared,quality) {
  const phone=quality==='phone', root=new T.Group(), R=Rand(gate.slot*31+7);
  root.position.set(gate.x,y0,gate.z); root.rotation.y=gate.turn; root.name='spilled-snow';
  const g=new Geo({ aLie:1 }), ACROSS=26, OUT=22, W=gate.apart+.5, D=4;
  for (let j=0; j<=OUT; j++) for (let i=0; i<=ACROSS; i++) {
    const u=(i/ACROSS*2-1)*W, v=-.06+D*(j/OUT)**1.25;
    // Deep against the trunks and in the middle of the gap, run out to nothing in front.
    const lie=min(1.15,smooth(1,.1,v/D+.25*max(0,abs(u)/W-.55))*1.2)*smooth(W,W-.55,abs(u));
    g.v(u,outside(gate,u,v)+.012+.07*max(0,lie-.35),v,0,1,0,u,v,[lie]);
    if (i && j) { const d=j*(ACROSS+1)+i, c=d-1, b=d-ACROSS-1, a=b-1; g.tri(a,d,b); g.tri(a,c,d); }
  }
  const sheet=g.build(); sheet.computeVertexNormals();
  const m=new T.MeshLambertMaterial({ color:0xb4c8de,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4 });
  m.customProgramCacheKey=()=>'gate-snow';
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,shared);
    s.vertexShader='attribute float aLie; varying float vLie; varying vec3 vWP; varying vec2 vAt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLie=aLie; vAt=uv; vWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying float vLie; varying vec3 vWP; varying vec2 vAt; uniform sampler2D uNoise;\n'+AIR+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec4 wide=texture2D(uNoise,vWP.xz*.19), fine=texture2D(uNoise,vWP.xz*1.3);
        float cover=vLie*1.02+.12-.95*wide.r-.52*fine.g;
        diffuseColor.a*=smoothstep(.0,.17,cover);
        if (diffuseColor.a<.01) discard;
        diffuseColor.rgb*=.80+.28*fine.r;`)
      // A faint blue sheen right at the gap.
      .replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(.10,.20,.42)*exp(-max(0.,vAt.y)*.62);\n#include <opaque_fragment>')
      .replace('#include <tonemapping_fragment>','gl_FragColor.rgb=groveAir(gl_FragColor.rgb,vWP);\n#include <tonemapping_fragment>');
  };
  const snow=new T.Mesh(sheet,m); snow.receiveShadow=true; snow.renderOrder=-49; snow.name='gate-snow';
  root.add(snow);

  const N=phone ? 26 : 54, at=new Float32Array(N*3), own=new Float32Array(N);
  for (let i=0; i<N; i++) { at.set([(R()*2-1)*(gate.apart-.3),.4+R()*3.3,R()],i*3); own[i]=R(); }
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.BufferAttribute(at,3)); points.setAttribute('aOwn',new T.BufferAttribute(own,1));
  const flakes=new T.Points(points,new T.ShaderMaterial({ transparent:true,depthWrite:false,uniforms:{ uTime:shared.uTime,uPx:{ value:400 } },
    vertexShader:`attribute float aOwn; uniform float uTime,uPx; varying float vK;
      void main(){
        float life=7.+4.*aOwn, t=fract(uTime/life+aOwn*7.31), far=t*(2.2+1.9*aOwn);
        vec3 p=vec3(position.x*(1.+.12*far)+.24*sin(uTime*.7+aOwn*40.),position.y-t*(1.1+2.*aOwn)+.10*sin(uTime*1.1+aOwn*17.),far+.05);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vK=smoothstep(0.,.08,t)*(1.-smoothstep(.6,1.,t))*step(.02,p.y);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(uPx*(.014+.012*aOwn)/max(.1,-mv.z),1.2,9.);
      }`,
    fragmentShader:`varying float vK;
      void main(){
        float a=vK*(1.-smoothstep(.14,.5,length(gl_PointCoord-.5)));
        gl_FragColor=vec4(vec3(.82,.92,1.05),a*.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  flakes.frustumCulled=false; flakes.renderOrder=31; flakes.name='gate-flakes';
  root.add(flakes);
  return { root,update(px,clear) {
    root.visible=clear>0;
    m.opacity=clear;
    flakes.material.uniforms.uPx.value=px;
  } };
}
