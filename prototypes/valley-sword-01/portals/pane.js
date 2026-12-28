import * as T from 'three';


const VERTEX=`
  attribute vec4 aRim; varying vec4 vRim; varying vec3 vAt;
  void main(){
    vRim=aRim; vAt=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    // Stepping through, the eye comes nearer than anything may be drawn. The gap stays before it all the same.
    gl_Position.z=max(gl_Position.z,-gl_Position.w*.99999);
  }`;
const HEAD=`
  varying vec4 vRim; varying vec3 vAt;
  uniform sampler2D uLive,uGrain; uniform vec4 uLiveAt;
  vec3 beyond(){ return texelFetch(uLive,ivec2(gl_FragCoord.xy-uLiveAt.xy),0).rgb; }`;
const ruled=(geometry,material,at,y)=>{
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(at.x,y,at.z); mesh.rotation.y=at.turn;
  mesh.updateMatrixWorld(); mesh.matrixAutoUpdate=mesh.frustumCulled=mesh.visible=false;
  return mesh;
};

// Out in the valley: a living view through the gap, and from farther off nothing but wood.
export function outer(geometry,gate,y,live,shared) {
  const uniforms={ ...live,uGrain:shared.uNoise,uClear:{ value:0 } };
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
