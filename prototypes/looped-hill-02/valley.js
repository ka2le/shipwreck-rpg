import * as T from 'three';
import { Geo, Rand, smooth, TAU, place } from '../valley-01/util.js';
import { buildVista } from '../valley-01/vista.js';
import { buildAtmosphere } from '../valley-01/atmosphere.js';
import { AIR } from '../valley-01/materials.js';
import { width } from '../looped-hill-01/profile.js';

const river=x=>45+5.9*Math.sin(x*.109)+1.4*Math.cos(x*.18);
const bank=(x,z)=>Math.abs(z-river(x));

function stream({root,shared,terrain,mats}) {
  const geo=new Geo();
  for(let i=0;i<240;i++) {
    const x=i*.82-98;
    for(const k of [-1,1]) geo.v(x,-2,river(x)+k*6.4,0,1,0,x,k);
    if(i>0) {
      const t=2*i;
      geo.tri(t-2,t-1,t);geo.tri(t,t-1,t+1);
    }
  }
  const water=new T.ShaderMaterial({
    uniforms:shared,
    vertexShader:`
      varying vec3 p;
      varying vec2 flow;
      void main(){
        p=position;
        flow=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${AIR}
      varying vec3 p;
      varying vec2 flow;
      uniform sampler2D uNoise;
      uniform float uTime;
      void main(){
        vec2 st=vec2(flow.x*.073-uTime*.081,flow.y);
        vec3 a=texture2D(uNoise,st).rgb;
        vec4 b=texture2D(uNoise,st*4.+a.rg*.27+vec2(.13*uTime,0.)).rgba;
        float foam=smoothstep(.72,.93,b.r*.6+a.g*.35+abs(st.y)*.36);
        float sky=smoothstep(.28,.65,.68*a.r+.34*b.g);
        vec3 c=mix(vec3(.008,.088,.12),vec3(.11,.47,.45),sky);
        c=mix(c,vec3(.75,.94,.98),foam);
        gl_FragColor=vec4(groveAir(c,p),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  root.add(new T.Mesh(geo.build(),water));
  const r=Rand(823);
  const shore=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mats.rock,380);
  for(let i=0;i<shore.count;i++) {
    const x=r.range(-59,59),z=river(x)+r.sign()*r.range(2.9,8.3),w=r.range(.32,1.67);
    shore.setMatrixAt(i,place(x,terrain.height(x,z)-.23*w,z,TAU*r(),w,null,0,.64*w,w*.84));
  }
  root.add(shore);
}

export function valley(env) {
  const {root,noise,Q}=env;
  const height=(x,z)=>{
    const d=Math.hypot(x,z);
    const y=-1.24+smooth(24,94,d)*(8+26*noise.fbm(.019*x,.018*z)+3*noise.fbm(.068*x,.081*z));
    return -3.2+smooth(2.5,6.1,bank(x,z))*(2+smooth(7,38,bank(x,z))*(1.2+y));
  };
  const terrain={height,valleyX:()=>0};
  const floor=new T.PlaneGeometry(410,410,Q.mtCols,Q.mtCols).rotateX(-Math.PI/2);
  const {position:p}=floor.attributes, colour=[];
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i);
    const shade=.6+.66*noise.fbm(x*.11,z*.095);
    colour.push(.079*shade,.157*shade,.046*shade);
    p.setY(i,height(x,z));
  }
  floor.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  floor.computeVertexNormals();
  const meadow=new T.MeshLambertMaterial({vertexColors:true,fog:false});
  meadow.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,env.shared);
    shader.vertexShader='varying vec3 field;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfield=position;');
    shader.fragmentShader=AIR+'uniform sampler2D uNoise; varying vec3 field;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 grove=texture2D(uNoise,field.xz*.052).rgb;
        vec3 crowns=texture2D(uNoise,field.xz*.173).rgb;
        float woods=smoothstep(.24,.74,.62*grove.r+.46*crowns.b+.11*grove.g);
        diffuseColor.rgb*=mix(vec3(1.46,1.25,1.15),vec3(.16,.27,.68),woods)*(.29+1.24*crowns.r);
      `)
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,field);
        #include <tonemapping_fragment>
      `);
  };
  const valley=new T.Mesh(floor,meadow);
  valley.receiveShadow=true;
  root.add(valley);
  const vista=buildVista({...env,terrain});
  buildAtmosphere({...env,terrain});
  stream({...env,terrain});
  // Let sunlight thread the opposing birches instead of cutting through
  // the solid hillside. Haze sits on the far bank above the treetops.
  const beams=root.getObjectByName('sunbeams');
  const shafts=[[-8,2,-6,2.1],[-6,1,-7,1.35],[-5,1,-8,.6],[-4,.5,4,2.25],[5,.4,4,2.4],
    [-2,1.5,11,1.1],[2,1.5,12,2],[-8,17,5,1.78],[-7,18,6,.83],[-3,24,7,2.1]];
  const {position,aS,aL}=beams.geometry.attributes;
  shafts.forEach(([x,y,z,w],i)=>{
    for(let j=4*i;j<4*i+4;j++) {
      position.setXYZ(j,x,y,z);
      aS.setZ(j,w);
      aL.setXY(j,27,.56);
    }
  });
  beams.geometry.setDrawRange(0,6*shafts.length);
  beams.material.forceSinglePass=true;
  const mist=root.getObjectByName('mist');
  mist.material.forceSinglePass=true;
  const banks=mist.geometry.attributes;
  for(let j=0;j<12;j++) {
    banks.position.setXYZ(j,Math.floor(j/4)*34-34,2,57);
    banks.aS.setZ(j,61);
    banks.aL.setXY(j,12,.45);
  }

  const forest=root.getObjectByName('valley-forest');
  const r=Rand(921),near=[],far=[];
  for(let i=0;i<forest.count;i++) {
    const m=new T.Matrix4();
    forest.getMatrixAt(i,m);
    let x=m.elements[12],z=m.elements[14];
    // Tuck new fir stands around the opposite skyline, opening a gap
    // above the river to see past the trees as the world turns over.
    if(i%7===0) {
      x=r.sign()*r.range(18,50);
      z=r.range(-57,37);
      const h=r.range(5.1,14.4);
      m.makeScale(h*.89,h,r.pick([1,2,3,4,8]));
      m.setPosition(x,height(x,z)-.45,z);
    } else if(i%3===0 || bank(x,z)<7 || z>20 && Math.abs(x)<20) {
      x=r.range(-95,95);
      z=river(x)+r.range(8,94);
      const h=r.range(5.2,17.1);
      m.makeScale(h*r.range(.67,1),h,r.pick([1,2,3,5,8]));
      m.setPosition(x,height(x,z)-.73,z);
    }
    // Hide only the trees that sit between the survey camera and the bluff.
    (x>width+5 && z>-.49*(46-x)-8 && z<31?near:far).push(m);
  }
  [...far,...near].forEach((m,i)=>forest.setMatrixAt(i,m));
  const peaks=root.getObjectByName('mountains');
  for(const sign of [-1,1]) {
    const ridge=peaks.clone();
    ridge.rotation.y=sign*TAU/3;
    peaks.parent.add(ridge);
  }
  return camera=>{
    forest.count=far.length+(camera.position.x>width?0:near.length);
    vista.update(camera.position,camera.far);
  };
}
