import * as T from 'three';
import { FALLS } from '../valley-sword-01/environment/valley/gorge.js';

// The leaves and loose spray reveal the direction from a distance. They
// come out of the pool, slow against gravity and clear the crest together.
const current=/* glsl */`
  uniform float uTime;
  const vec3 foot=vec3(${FALLS.x}.,${FALLS.pool}.,${FALLS.z}.);
  vec3 arc(float life, float lane, float drift, float size) {
    float t=1.-life*1.29;
    float height=${FALLS.top-FALLS.pool}.+1.5+size*5.;
    float x=-1.9+(17.+drift*4.)*t+1.1*sin(6.*life+lane);
    float z=lane*(1.+.21*t)+.64*sin(9.*life+12.*drift);
    return foot+vec3(x,height*(1.-t*t),z);
  }
  float clearOfEye(vec3 p) {
    return smoothstep(.5,2.,distance(p,cameraPosition));
  }`;

// Reuse the valley's autumn leaf atlas and its varied silhouettes. Give
// each turning leaf a steady speed through the spray and its own spin.
function leaves({geometry,material}) {
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:material.uniforms,side:T.DoubleSide,
    vertexShader:/* glsl */`
      ${current}
      attribute vec3 aQ; varying vec2 vU; varying vec3 vP; varying float vW;
      void main() {
        float w=aQ.z, time=uTime*(2.+w)+w*70.;
        float life=fract(position.x+uTime*(.123+.054*w));
        vec3 p=arc(life,(position.y-.5)*12.,position.z,w);
        float a=time*.82, b=sin(time)*1.3+.23;
        vec3 u=vec3(cos(a),0.,sin(a)), v=vec3(-sin(a)*sin(b),cos(b),cos(a)*sin(b));
        float size=(.15+.18*w)*smoothstep(.0,.08,life)*(1.-smoothstep(.85,1.,life));
        p+=(u*aQ.x+v*aQ.y)*size*clearOfEye(p);
        vU=uv; vP=p; vW=w;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:material.fragmentShader
  }));
  mesh.name='swept-leaves';
  mesh.frustumCulled=false;
  return mesh;
}

// Draw the finest droplets above the rim as well, so they still surround
// the rider when the main sheets of white water have passed beneath them.
function spindrift(spray,clock) {
  const mesh=new T.Points(spray.geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{uTime:clock,uPx:spray.material.uniforms.uPx},
    vertexShader:/* glsl */`
      ${current}
      attribute vec4 aGo; attribute vec2 aLook;
      uniform float uPx; varying vec2 vDrop;
      void main() {
        float w=aLook.y, drift=fract(aGo.x*3.1);
        float life=fract(aGo.w+uTime*(.18+.09*drift));
        vec3 p=arc(life,(fract(aGo.z*2.)-.5)*15.,drift,w*w);
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float size=uPx*(.026+.074*w*w)/max(.1,-eye.z);
        gl_PointSize=clamp(size,1.3,36.);
        float fade=smoothstep(.03,.24,life)*(1.-smoothstep(.84,1.,life));
        vDrop=vec2(fade*clearOfEye(p)*min(1.,size)*.78,w);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 vDrop;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        float glow=1.-smoothstep(.03,.48,length(p+vec2(.21,.32)));
        vec3 color=mix(vec3(.39,.76,.98),vec3(2.6,2.4,1.9),glow+.2*vDrop.y);
        gl_FragColor=vec4(color,vDrop.x*(1.-smoothstep(.38,1.,length(p))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='rising-spray';
  mesh.frustumCulled=false;
  mesh.renderOrder=9;
  return mesh;
}

export function reverseCurrent(scene) {
  const fall=scene.getObjectByName('gorge-falls');
  const spray=scene.getObjectByName('gorge-spray');
  // The pool, the nine sheets and their splash share a set of uniforms.
  // Detach just their clock from the valley's wind and weather.
  const up={value:0}, clock=fall.material.uniforms.uTime;
  fall.material.uniforms.uTime=up;
  fall.parent.add(leaves(scene.getObjectByName('falling-leaves')),spindrift(spray,clock));
  return time=>{ up.value=-time*.9; };
}
