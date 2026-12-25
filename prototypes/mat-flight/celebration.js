// The party after a flight: confetti, soft fireworks, balloons and, for a perfect flight, a rainbow behind the
// friends. Everything is sized to what the camera sees and stays behind or beside them, never across a face.
import * as THREE from 'three';
import { Rand, TAU } from '../valley-01/util.js';
import { Clay, clay, rgb } from './clay.js';
import { airy, view } from './shine.js';
import { ease } from './flight.js';

const { sin, cos, min, max, PI }=Math;
const display='\n#include <colorspace_fragment>\n';
const paint=['#ff5a7d','#ffc93a','#4fd8ea','#7fe07d','#a88bff','#ff9a4a','#ffffff'].map(c=>new THREE.Color(c));

export function createCelebration() {
  const root=new THREE.Group(), R=Rand(77), uAge={value:0}, uWide={value:new THREE.Vector2(4,3)}, uCalm={value:0};
  root.visible=false;

  // Small round-cornered papers: two poppers at the sides, then a gentle rain.
  const N=210, paper=new THREE.InstancedBufferGeometry(), seed=[], tint=[], kind=[];
  paper.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.7,0,.5,-.7,0,.62,0,0,.5,.7,0,-.5,.7,0,-.62,0,0],3));
  paper.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
  for(let i=0;i<N;i++) { seed.push(R(),R(),R(),R()); tint.push(...paint[i%paint.length].toArray()); kind.push(i<90 ? (i%2 ? 1 : -1) : 0); }
  paper.setAttribute('aSeed',new THREE.InstancedBufferAttribute(new Float32Array(seed),4));
  paper.setAttribute('aTint',new THREE.InstancedBufferAttribute(new Float32Array(tint),3));
  paper.setAttribute('aSide',new THREE.InstancedBufferAttribute(new Float32Array(kind),1));
  paper.instanceCount=N;
  const confetti=new THREE.Mesh(paper,new THREE.ShaderMaterial({name:'confetti',side:THREE.DoubleSide,toneMapped:false,uniforms:{uAge,uWide,uCalm},
    vertexShader:`attribute vec4 aSeed; attribute vec3 aTint; attribute float aSide; uniform float uAge,uCalm; uniform vec2 uWide; varying vec3 vC;
      void main(){
        float t=uAge-.04*aSeed.w; vec3 at; float size=.05+.035*aSeed.z, depth, on=1.;
        if(aSide!=0.) { // thrown up from beside the mat, slowed by the air, then floating down
          float u=max(0.,t-.1-.25*aSeed.x), v=1.-exp(-u*2.1);
          depth=-.5-3.*aSeed.y;
          at=vec3(aSide*(uWide.x*.92-(.25+.95*aSeed.z)*v*uWide.x*.8),-.5+(1.1+1.25*aSeed.w)*v*uWide.y*.86-.34*u*u/(1.+.28*u),depth);
          on=step(.001,u);
        } else {
          float fall=.5+.45*aSeed.z, h=uWide.y+1.2, y=mod(aSeed.y*h+t*fall,h);
          depth=-.7-3.4*aSeed.w;
          at=vec3((aSeed.x*2.-1.)*uWide.x*1.1,uWide.y+.4-y,depth);
          on=step(aSeed.y*h*.7,t*fall+.0001)*step(fract(aSeed.x*7.3),mix(1.,.45,smoothstep(7.,12.,t)));
        }
        at.xy*=1.-depth*.16;
        float q=uAge*(2.2+3.*aSeed.x)*(1.-.8*uCalm)+aSeed.y*20.;
        at.x+=.16*sin(q*.6); at.z+=.1*cos(q*.5);
        vec3 p=position*size*on; float c=cos(q), s=sin(q), c2=cos(q*.7+2.), s2=sin(q*.7+2.);
        p=vec3(p.x*c2-p.y*s2,(p.x*s2+p.y*c2)*c,(p.x*s2+p.y*c2)*s);
        vC=aTint*(.84+.16*abs(c))+.1*pow(abs(c),8.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(at+p,1.);
      }`,
    fragmentShader:`varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);${display}}`
  }));
  confetti.frustumCulled=false;

  // Fireworks like dandelions: soft balls that open, glitter and sink.
  const B=6, K=64, P=[], burst=[];
  for(let b=0;b<B;b++) for(let k=0;k<K;k++) {
    const y=1-2*(k+.5)/K, r=Math.sqrt(1-y*y), a=k*2.4;
    P.push(cos(a)*r,y,sin(a)*r); burst.push(b,R(),k%3===0 ? .55 : 1,0);
  }
  const flowers=new THREE.BufferGeometry();
  flowers.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  flowers.setAttribute('aBurst',new THREE.Float32BufferAttribute(burst,4));
  const fireworks=new THREE.Points(flowers,new THREE.ShaderMaterial({...airy,name:'fireworks',
    uniforms:{uAge,uWide,uPx:view,uHue:{value:[1,0,2,4,3,5].map(i=>paint[i])},uSpot:{value:[[-.72,.86,.55],[.74,.94,1.25],[-.3,1.06,2.1],[.42,1.02,3],[-.84,.6,3.9],[.86,.62,4.7]].map(v=>new THREE.Vector3(...v))}},
    vertexShader:`attribute vec4 aBurst; uniform float uAge,uPx; uniform vec2 uWide; uniform vec3 uHue[6],uSpot[6]; varying vec4 vC;
      void main(){
        int b=int(aBurst.x+.5); vec3 spot=uSpot[b];
        float t=mod(uAge-spot.z,6.2); t=uAge<spot.z ? -1. : t;
        float k=clamp(t/1.9,0.,1.), open=1.-pow(1.-k,3.), depth=-3.6;
        vec3 p=vec3(spot.x*uWide.x*.92,spot.y*uWide.y*.96,0.)*(1.-depth*.17)+vec3(0.,0.,depth)+position*aBurst.z*open*min(uWide.x*.62,1.5)-vec3(0.,.55*k*k,0.);
        float a=t<0. ? 0. : smoothstep(0.,.06,k)*pow(1.-k,1.15)*(.75+.25*sin(uAge*22.+aBurst.y*50.));
        vC=vec4(mix(uHue[b],vec3(1.),aBurst.z<.9 ? .55 : .12),a);
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=uPx*(.13+.1*(1.-k))*step(.001,a)/max(.5,-mv.z);
      }`,
    fragmentShader:`varying vec4 vC;
      void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard;
        float a=vC.a*(1.-r)*(1.-r*.5); gl_FragColor=vec4(mix(vC.rgb,vec3(1.),smoothstep(.35,0.,r)*.75),1.);${display}
        gl_FragColor=vec4(gl_FragColor.rgb*a,a*.8); }`
  }));
  fireworks.frustumCulled=false;
  fireworks.renderOrder=17;

  // The rainbow grows from one little cloud to the other.
  const arch=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.5).translate(0,.61,0),new THREE.ShaderMaterial({name:'rainbow',transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{uAge,uBand:{value:['#ff5a76','#ff9a3d','#ffdc3f','#59d97a','#3fb8ff','#a877ff'].map(c=>new THREE.Color(c))},uSize:{value:new THREE.Vector2(1,1)}},
    vertexShader:'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform float uAge; uniform vec2 uSize; uniform vec3 uBand[6]; varying vec2 vP;
      float puff(vec2 p,vec2 c,float r){ return smoothstep(r,r-.02,length((p-c)*vec2(1.,uSize.y/uSize.x))); }
      void main(){
        float r=length(vP), way=vP.y<0. ? step(0.,vP.x) : atan(vP.y,-vP.x)/3.14159, grown=uAge*.72-.25; // from left to right
        float k=(1.-r)/.045, i=clamp(floor(k),0.,5.), f=k-i;
        vec3 c=uBand[int(i)]; c=mix(c,uBand[int(min(i+1.,5.))],smoothstep(.75,1.,f)*.6);
        c=mix(c,vec3(1.),.1+.35*pow(.5+.5*sin(way*26.-uAge*4.),18.));
        float a=smoothstep(0.,.25,k)*smoothstep(6.,5.7,k)*step(0.,vP.y+.05)*smoothstep(grown,grown-.06,way)*.94;
        float cloud=0.; float s=vP.x<0. ? 1. : smoothstep(.9,1.1,grown);
        vec2 q=vec2(abs(vP.x),vP.y);
        cloud=max(puff(q,vec2(.865,-.02),.105),max(puff(q,vec2(.77,-.045),.08),max(puff(q,vec2(.965,-.045),.085),puff(q,vec2(.895,.05),.07))));
        cloud*=s*smoothstep(0.,.3,uAge)*smoothstep(-.125,-.07,vP.y);
        c=mix(c,mix(vec3(.83,.9,1.),vec3(1.),smoothstep(-.1,.06,vP.y)),cloud);
        a=max(a,cloud);
        if(a<.01) discard;
        gl_FragColor=vec4(c,a);${display}
      }`
  }));
  arch.frustumCulled=false;
  arch.renderOrder=11;

  // Balloons rise on both sides and far behind.
  const skin=new Clay(), white=[1,1,1,.5], shade=[.78,.66,.8,.5];
  const outline=[[0,-1.2],[.2,-1.16],[.55,-.93],[.84,-.58],[.99,-.12],[1,.2],[.88,.6],[.62,.88],[.32,1.02],[0,1.07]];
  { const P=[], n=18; for(const [r,y] of outline) for(let i=0;i<n;i++) { const a=-i/n*TAU; P.push(r*cos(a),y,r*sin(a)); }
    skin.surface(outline.length,n,P,true,()=>[0,0],i=>[white.map((v,e)=>shade[e]+(v-shade[e])*min(1,i/4))]); }
  skin.turned([[0,-1.17],[.14,-1.2],[.2,-1.36],[0,-1.33]],'#ffffff',{sides:10,alpha:.5});
  skin.limb([[0,-1.3,0,.025],[.12,-2.1,0,.025],[-.08,-2.9,0,.025],[.05,-3.7,0,.02]],'#fff6dd',{sides:5,steps:9});
  skin.ball(-.38,.42,.76,.17,'#ffffff',{sy:1.5,sz:.4,n:3});
  const M=9, balloons=new THREE.InstancedMesh(skin.build(),clay({fog:false}),M), dummy=new THREE.Object3D();
  balloons.frustumCulled=false;
  const flock=Array.from({length:M},(_,i)=>{ balloons.setColorAt(i,paint[i%6]); return {side:i%2 ? 1 : -1,x:R.range(.62,1.02),z:i<4 ? R.range(-1.6,-.6) : R.range(-4.6,-2.6),v:R.range(.5,.78),wait:i*.42,q:R()*9}; });
  root.add(arch,confetti,fireworks,balloons);

  // Where the friends hover, how the camera sees them and how much of the screen is free, in metres there.
  const seen=new THREE.Vector3(), lean=new THREE.Matrix4();
  root.matrixAutoUpdate=false;
  return {root,update(party,{position,camera,wide,high,low,calm}) {
    root.visible=!!party;
    if(!party) return;
    uAge.value=party.age;
    uCalm.value=calm ? 1 : 0;
    // What lies farther back is shifted, so that it still stands behind them on the screen.
    seen.copy(position).applyMatrix4(camera.matrixWorldInverse);
    const distance=-seen.z;
    lean.set(1,0,-seen.x/distance,0,0,1,-seen.y/distance,0,0,0,1,0,0,0,0,1);
    root.matrix.compose(position,camera.quaternion,root.scale).multiply(lean);
    root.matrixWorldNeedsUpdate=true;
    uWide.value.set(max(1.7,wide),max(1.6,high));
    const behind=9.5, k=(distance+behind)/distance;
    arch.visible=party.perfect;
    arch.position.set(0,-.35*k,-behind);
    arch.scale.set(wide*k*.93,min(wide*k,(high+.35)*k*.97),1);
    arch.material.uniforms.uSize.value.set(arch.scale.x,arch.scale.y);
    flock.forEach((b,i)=>{
      // All of them rise together at first. After that only a few are on their way, so that the animals can be seen.
      const h=(high+low+3.6)*2.7, u=party.age-b.wait, y=-low-1.4+((max(0,u)*b.v)%h), k=1-b.z*.17;
      dummy.position.set(b.side*b.x*max(1.75,wide)*k+.12*sin(party.age*1.1+b.q),y*k,b.z);
      dummy.rotation.set(0,0,.09*sin(party.age*1.4+b.q));
      dummy.scale.setScalar(u<0 ? 0 : .34);
      dummy.updateMatrix();
      balloons.setMatrixAt(i,dummy.matrix);
    });
    balloons.instanceMatrix.needsUpdate=true;
  }};
}
