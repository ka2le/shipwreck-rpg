import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// Petals and leaves start at actual spray tips. Snow can drift a few
// metres beyond the crown. Each stays in the clearing if you walk away.
export function drift(tree,leaves,season,clock) {
  const rand=Rand(758);
  const {position,uv1}=leaves.geometry.attributes;
  const pos=[], params=[], corner=[], indices=[];
  function particle(x,y,z,kind) {
    const n=pos.length/3, age=rand(), seed=rand();
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
      pos.push(x,y,z); corner.push(a,b);
      params.push(age,seed,kind);
    }
    indices.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  for(let i=2;i<position.count;i+=4) {
    if(uv1.getX(i)<.99 || rand()>.086)continue;
    const p=new T.Vector3().fromBufferAttribute(position,i)
      .lerp(new T.Vector3().fromBufferAttribute(position,i+1),.5);
    particle(p.x,p.y,p.z,0);
  }
  for(let i=0;i<1640;i++) {
    const d=Math.sqrt(rand())*10,a=rand()*TAU;
    particle(d*Math.sin(a),rand.range(11,16),d*Math.cos(a),1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('aDrift',new T.Float32BufferAttribute(params,3));
  geo.setAttribute('aCorner',new T.Float32BufferAttribute(corner,2));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ season, clock, blade:{value:leaves.material.map} },
    vertexShader:/* glsl */`
      attribute vec3 aDrift;
      attribute vec2 aCorner;
      varying vec4 vColor;
      varying vec2 vUV;
      varying float vLeaf;
      uniform vec4 season;
      uniform float clock;
      void main(){
        float seed=aDrift.y, time=clock*(.88+.53*seed), t=seed*29.+time*1.83;
        bool flake=aDrift.z>.5;
        float age=fract(aDrift.x+time*(flake?.065:.128));
        vec3 p=position;
        p.y*=1.-age;
        p.xz+=vec2(.89,.43)*age+vec2(sin(t),cos(t*.69))*(flake?.21:.44);
        p.y+=.125*abs(cos(t));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float d=-mv.z;
        float keep=smoothstep(.04,.18,age)*(1.-smoothstep(.85,1.,age))*smoothstep(.34,1.35,d);
        vec2 corner=aCorner;
        float size;
        vLeaf=0.;
        if(flake) {
          size=.014+.022*seed;
          vColor=vec4(vec3(.86,.95,1.),season.w*keep);
        } else {
          float leaf=season.z;
          vec3 amber=mix(vec3(.81,.048,.009),vec3(1.,.51,.018),seed);
          vec3 pale=mix(vec3(1.,.41,.46),vec3(1.,.87,.74),seed);
          vColor=vec4(mix(pale,amber,leaf),keep*(season.x+leaf));
          size=(.033+.061*leaf)*(.73+.49*seed);
          corner.x*=.29+.48*abs(cos(t));
          vLeaf=leaf;
        }
        vUV=aCorner;
        float roll=t*.67;
        mv.xy+=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*corner*size;
        gl_Position=projectionMatrix*mv;
        if(vColor.a<.02) gl_Position=vec4(2.,2.,2.,1.);
      }
    `,
    fragmentShader:/* glsl */`
      uniform sampler2D blade;
      varying vec4 vColor;
      varying vec2 vUV;
      varying float vLeaf;
      void main(){
        float r=length(vUV);
        vec4 c=vColor;
        if(vLeaf>.015){
          vec4 b=texture2D(blade,vUV*.247+.25);
          c.a*=mix(1.-smoothstep(.52,.98,r),b.a,vLeaf);
          c.rgb*=mix(1.,.56+2.6*b.g,vLeaf);
        }else c.a*=1.-smoothstep(.32,.98,r);
        gl_FragColor=c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  mesh.name='orchard-drift';
  mesh.renderOrder=22;
  tree.add(mesh);
}
