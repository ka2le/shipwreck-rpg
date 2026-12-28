import { BackSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// A band of deep evening far above the western lake. The sun breaks
// through the ice along its edge. It stays behind the swimmers, clear
// of the northern pass, without changing the daylight on the ground.
export function cirrus({uNoise,uSunDir}) {
  const layer=new Mesh(new PlaneGeometry(4550,4000),new ShaderMaterial({
    side:BackSide,transparent:true,depthWrite:false,
    uniforms:{uNoise,uSunDir,uTime:{value:0}},
    vertexShader:`
      varying vec3 vWorld;
      varying vec2 vEdge;
      void main(){
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        vEdge=uv*2.-1.;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:`
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform sampler2D uNoise;
      varying vec3 vWorld;
      varying vec2 vEdge;
      void main(){
        vec3 ray=normalize(vWorld-cameraPosition);
        float sun=max(0.,dot(ray,uSunDir));
        vec2 uv=vWorld.xz*vec2(.00057,.00039)+uTime*vec2(.00068,-.00015);
        vec2 eddy=texture2D(uNoise,uv*.63).rg-.5;
        vec3 silk=texture2D(uNoise,uv*vec2(4.,1.4)+eddy*.39).rgb;
        float curl=smoothstep(.43,.75,.49*silk.r+.32*silk.g+.19*eddy.r+.095);
        float edge=sqrt(length(vEdge*vEdge));
        float cover=(1.-smoothstep(.42,.93,edge+.12*eddy.g))*smoothstep(.37,.73,ray.y);
        float warm=pow(sun,7.);
        vec3 colour=mix(vec3(.006,.016,.063),vec3(.11,.18,.38),1.-ray.y);
        colour+=vec3(.68,.21,.115)*warm*(1.-smoothstep(.38,.72,ray.y));
        colour+=mix(vec3(.045,.085,.195),vec3(.53,.19,.16),warm)*curl*.57;
        gl_FragColor=vec4(colour,cover*.96*(1.-pow(sun,45.)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  layer.rotation.x=-Math.PI/2;
  layer.position.set(-1160,1360,80);
  return layer;
}
