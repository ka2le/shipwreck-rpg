import {DoubleSide,Mesh,ShaderMaterial} from 'three';
import {Geo} from '../valley-01/util.js';

// Keep the spray attached to the lip in the moving ridge's local space.
// Each stream loses itself in the mist before reaching the pass floor.
export function falls(mountain,edge,{shared}) {
  const g=new Geo(),time={value:0};
  for(const [angle,width,speed] of [
    [2.46,42,10],[2.39,17,9],[1.77,20,9],[1.69,32,8],[1.65,14,8],
    [.95,37,13],[.90,21,11],[.87,18,12],[.62,16,10]
  ]) {
    const lip=edge(angle),nx=Math.cos(angle),nz=Math.sin(angle);
    const duration=Math.sqrt((lip.y+165)*mountain.scale.y/4.9);
    for(let i=0;i<=24;i++) {
      const age=duration*i/24,drop=4.9*age*age/mountain.scale.y;
      const out=speed*.72*age/mountain.scale.x-6,spread=width*(.58+.17*age);
      for(const side of [-1,1]) {
        const x=lip.x+nx*out+nz*side*spread+drop*.052;
        const z=lip.z+nz*out-nx*side*spread;
        g.v(x,lip.y+4-drop,z,0,1,0,side,age);
      }
      if(i) {
        const k=g.count-2;
        g.tri(k-2,k-1,k);
        g.tri(k-1,k+1,k);
      }
    }
  }
  const sheets=new Mesh(g.build(),new ShaderMaterial({
    uniforms:{uNoise:shared.uNoise,uTime:time},
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float uTime;
      varying vec4 vDrop;
      void main(){
        vec3 p=position;
        p.x+=uv.y*1.6*sin(2.4*(uTime-uv.y)+p.z*.06);
        vDrop=vec4(uv,p.y,p.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 vDrop;
      uniform sampler2D uNoise;
      uniform float uTime;
      void main(){
        float x=vDrop.x,age=vDrop.y;
        vec2 q=vec2(x*.59+vDrop.w*.0025,(age-uTime)*.23);
        vec4 n=texture2D(uNoise,q);
        vec4 thread=texture2D(uNoise,q*vec2(.72,.37)+.067*n.gb);
        float core=max(0.,1.-abs(x+.16*(n.b-.5)));
        float a=smoothstep(.05,.74,core)*smoothstep(.39,.73,n.r*.51+thread.r*.67);
        a+=.19*smoothstep(.25,.91,core);
        a*=smoothstep(-146.,237.,vDrop.z)*(1.-smoothstep(3.,7.,age));
        vec3 c=mix(vec3(.39,.61,.72),vec3(1.43,1.52,1.53),.14+thread.g*.81);
        gl_FragColor=vec4(c,min(.85,a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sheets.renderOrder=3;
  mountain.add(sheets);
  return t=>time.value=t;
}
