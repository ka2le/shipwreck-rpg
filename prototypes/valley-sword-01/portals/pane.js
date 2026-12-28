// What fills a gap: the picture of the other land, straight from the renderer. In the hollow there may be ice before it. It
// is thick where nobody has come through yet. On the others it melts from the middle when the land behind has arrived, and
// until then a small painting of that place shimmers through.
import * as T from 'three';
import { NIGHT } from './night.js';

const VERTEX=`
  attribute vec4 aRim; varying vec4 vRim; varying vec3 vAt, vRay;
  uniform vec3 uEye;
  void main(){
    vRim=aRim; vAt=position; vRay=position-uEye;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    // Stepping through, the eye comes nearer than anything may be drawn. The gap stays before it all the same.
    gl_Position.z=max(gl_Position.z,-gl_Position.w*.99999);
  }`;
const HEAD=`
  varying vec4 vRim; varying vec3 vAt, vRay;
  uniform sampler2D uLive,uGrain; uniform vec4 uLiveAt; uniform float uTime;
  vec3 beyond(){ return texelFetch(uLive,ivec2(gl_FragCoord.xy-uLiveAt.xy),0).rgb; }`;
// A picture straight from the canvas is finished already, everything else still has to be.
const FINISH=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

const ruled=(geometry,material,at,y)=>{
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(at.x,y,at.z); mesh.rotation.y=at.turn;
  mesh.updateMatrixWorld(); mesh.matrixAutoUpdate=mesh.frustumCulled=mesh.visible=false;
  return mesh;
};

// Out in the valley: the snow behind the gap, and from farther off nothing but wood.
export function outer(geometry,gate,y,live,shared) {
  const uniforms={ ...live,uGrain:shared.uNoise,uTime:shared.uTime,uEye:{ value:new T.Vector3() },uClear:{ value:0 } };
  const mesh=ruled(geometry,new T.ShaderMaterial({ name:'gap-out',uniforms,transparent:true,vertexShader:VERTEX,
    fragmentShader:`${HEAD} uniform float uClear;
      void main(){
        float edge=min(min(vRim.x,vRim.y),vRim.w), rime=texture2D(uGrain,vAt.xy*1.1).r;
        // Hoarfrost has crept a finger's breadth along the bark.
        float frost=smoothstep(.16+.2*rime,.0,edge)*(.4+.6*texture2D(uGrain,vAt.xy*4.3).g);
        gl_FragColor=vec4(mix(beyond(),vec3(.71,.82,.95),frost*.55),uClear);
      }` }),gate,y);
  mesh.renderOrder=-50; mesh.name='gap';
  return { mesh,uniforms };
}

export const SIGHT={ x:1.6,y:.9,back:-1,far:22 }; // of the paintings: how wide, how high, from how far before the gap
// In the hollow: the day out there.
export function inner(geometry,gate,live,shared,painting) {
  const uniforms={ ...live,uGrain:shared.uNoise,uTime:shared.uTime,uEye:{ value:new T.Vector3() },
    uMelt:{ value:0 },uArrived:{ value:0 },uAwake:{ value:0 },uPainting:{ value:painting },uDay:{ value:new T.Color(gate.day) } };
  const mesh=ruled(geometry,new T.ShaderMaterial({ name:'gap-in',uniforms,side:T.BackSide,vertexShader:VERTEX,
    fragmentShader:`${HEAD} uniform float uMelt,uArrived,uAwake; uniform sampler2D uPainting; uniform vec3 uDay; ${NIGHT.replace(/uniform[^;]*;/g,'')}
      vec3 painted(vec2 shake,float blur){
        vec3 at=vAt+normalize(vRay)*${SIGHT.far.toFixed(1)}-vec3(0.,1.62,${(-SIGHT.back).toFixed(1)});
        vec2 st=vec2(-at.x,at.y)/max(at.z,.5)/vec2(${SIGHT.x},${SIGHT.y})*.5+.5;
        return textureLod(uPainting,clamp(st+shake,.004,.996),blur).rgb;
      }
      void main(){
        float edge=min(min(vRim.x,vRim.y),min(vRim.z*.8,vRim.w));
        float grain=texture2D(uGrain,vAt.xy*.43).r*.6+texture2D(uGrain,vAt.xy*1.7+.3).g*.4;
        float hold=1.-smoothstep(0.,1.1,edge);
        float ice=smoothstep(-.12,.2,grain*.8+hold*.58+.5-uMelt*1.66);
        vec3 behind=vec3(0.);
        if (uArrived>0.) behind=beyond();
        if (ice<=0. && uArrived>=1.) { gl_FragColor=vec4(behind,1.); return; }
        // It froze running down: long flutes, with bubbles and feathers of rime in between.
        vec4 wide=texture2D(uGrain,vAt.xy*vec2(.21,.13)+.6);
        vec2 run=vec2(vAt.x*.42+.30*(wide.r-.5)+.05*sin(vAt.y*1.3+vAt.x*2.),vAt.y*.060+.10*wide.g);
        vec4 a=texture2D(uGrain,run), b=texture2D(uGrain,run*vec2(2.3,3.6)+.4), c=texture2D(uGrain,vAt.xy*2.6);
        float flute=a.r*.65+b.g*.35, lean=(texture2D(uGrain,run+vec2(.012,0.)).r-texture2D(uGrain,run-vec2(.012,0.)).r)*9.;
        vec3 n=normalize(vec3(-lean*.32,(c.g-.5)*.3,-1.)), d=normalize(vRay), r=reflect(d,n);
        float grazing=pow(1.-abs(dot(d,n)),3.);
        // The moon stands across the pond, so the ice looks right at it.
        // Dark where it is clear and deep, pale where it is full of air, whitest low down where it has piled up.
        float air=smoothstep(.44,.72,wide.b*.42+a.g*.25+b.r*.2+c.r*.13+.24*smoothstep(1.3,-.1,vAt.y)-.03);
        vec3 frozen=mix(vec3(.007,.020,.048),vec3(.045,.105,.19),smoothstep(.35,.72,flute));
        frozen=mix(frozen,vec3(.17,.27,.39),air*.62);
        frozen+=vec3(.50,.66,.86)*pow(max(0.,-r.z*.80+r.y*.42-lean*.10),14.)*.40*(.3+flute);
        frozen+=grazing*vec3(.05,.08,.15);
        frozen=mix(frozen,vec3(.24,.34,.46),.62*smoothstep(.24,.0,edge+.22*(c.a-.5)+.2*(wide.a-.5)));
        frozen+=uDay*uAwake*(.05+.30*smoothstep(.62,.2,flute)*(1.-hold*.6));
        gl_FragColor=vec4(frozen,1.);
        ${FINISH}
        vec2 bent=vec2(lean*.013,(c.g-.5)*.022)*ice;
        if (uAwake>0.) {
          vec3 pale=mix(painted(bent,.6+1.7*ice+1.4*air),behind,uArrived);
          behind=mix(behind,pale,step(.0001,1.-uArrived));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,pale*vec3(.96,1.02,1.08)+gl_FragColor.rgb*.22,uAwake*(1.-uArrived)*(.74+.2*smoothstep(.7,.3,flute)-.42*air)*(1.-hold*.5));
        }
        gl_FragColor.rgb=mix(behind,gl_FragColor.rgb,ice);
      }` }),gate.home,0);
  mesh.name='gap';
  return { mesh,uniforms };
}
