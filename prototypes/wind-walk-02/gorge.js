import * as T from 'three';
import { Geo, Rand, TAU, smooth, place } from '../valley-01/util.js';
import { AIR } from '../valley-01/materials.js';
import { mineral, stoneShape } from '../valley-sword-01/environment/valley/mineral.js';

const river=x=>.95*Math.sin(.28*x)+4.2*Math.sin(.057*x+.4);
const waterline=-33.5;

// Move the distant grove's unused cards down into pockets of sheltered
// soil. Stagger the size and height of the crowns below the cliff line.
export function dressValley({root,terrain}) {
  const cards=root.getObjectByName('valley-forest'), m=new T.Matrix4(), r=Rand(371);
  for(let i=0;i<cards.count;i++) {
    cards.getMatrixAt(i,m);
    const x=m.elements[12],z=m.elements[14];
    if(Math.hypot(x,z)>58 && z<48 && (Math.abs(x)>19 || z< -135)) continue;
    if(r()<.59) {
      const along=r.range(-57,57);
      const side=r.sign();
      const p=river(along)+side*r.range(6.6,15.1);
      const y=terrain.height(along,p);
      if(y>waterline && y< -8) {
        const h=r.range(4.5,12);
        m.makeScale(.83*h,h,r.pick([1,2,3,7]));
        m.setPosition(along,y-1,p);
        cards.setMatrixAt(i,m);
        continue;
      }
    }
    const south=81+z*.44;
    m.setPosition(x,terrain.height(x,south)-.6,south);
    cards.setMatrixAt(i,m);
  }

  // The grove's pools of sun normally follow the ground. Here their foot
  // is in open air, high above the water and just below the crowns.
  const beams=root.getObjectByName('sunbeams');
  const {position,aS,aL}=beams.geometry.attributes;
  const shafts=[
    [-6,-5,9,1.9,.45],[-9,-6,9,2.4,.31],[-7,-6,7,.6,.51],
    [5,-6,12,1.9,.38],[3,-5,12,.87,.49],[4,-6,11,.4,.46],
    [11,-14,-7,3.1,.27],[-13,-15,-4,3.4,.29],
    [-4,-8,-16,3.6,.47],[3,-9,-18,1.7,.32]
  ];
  shafts.forEach(([x,y,z,w,k],i)=>{
    for(let j=4*i;j<4*i+4;j++){
      position.setXYZ(j,x,y,z);
      aS.setZ(j,w);
      aL.setXY(j,33,k);
    }
  });
  beams.geometry.setDrawRange(0,6*shafts.length);
  beams.material.forceSinglePass=true;
  const mist=root.getObjectByName('mist');
  mist.material.forceSinglePass=true;
  const banks=mist.geometry.attributes;
  [[-17,-27,1],[15,-24,3],[-32,-13,-5],[36,-11,6]].forEach(([x,y,z],i)=>{
    for(let j=i*4;j<i*4+4;j++) {
      banks.position.setXYZ(j,x,y,z);
      banks.aS.setZ(j,22);
      banks.aL.setXY(j,11,.41);
    }
  });
}

// Broken stone continues from the foot of the wall into the river.
// Carry the plan of each rock into the water mesh to split the flow,
// draw a bow of white water and trail the wake into the pool below it.
export function riverGorge({root,shared,terrain,mats,noise}) {
  const r=Rand(458), gravel=[],shoal=[];
  for(let i=0;i<360;i++){
    const x=r.range(-47,47), offset=r.sign()*r.range(3.2,12);
    const z=river(x)+offset;
    const h=terrain.height(x,z);
    if(h<waterline-2 || h> -10) continue;
    const w=r.range(.79,2.82);
    gravel.push(place(x,h-w*.34,z,r()*TAU,w,null,0,w*r.range(.48,1.32),w*.84));
  }
  for(let i=0;i<25;i++){
    const x=r.range(-48,48), side=r.sign()*r.range(1.3,4.8);
    for(let j=0;j<5;j++) {
      const width=j===0?r.range(.7,1.52):r.range(.18,.58);
      const along=x+r.gauss()*1.7,z=side+r.gauss()*1.38;
      gravel.push(place(along,waterline-width*.24,river(along)+z,r()*TAU,width,null,0,.72*width,.92*width));
      shoal.push([along,z,width]);
    }
  }
  // A steep run of fractured stone where the walls turn away below
  // the far forest. These blocks stay beyond the walkable shelves.
  for(const sign of [-1,1]) for(let i=0;i<74;i++) {
    const x=sign*r.range(38,63),z=r.range(-22,23);
    const y=terrain.height(x,z);
    if(y<waterline || y>4) continue;
    const w=r.range(2,5.3);
    gravel.push(place(x,y-w*.62,z,r()*TAU,w,null,0,w*1.52,w*.92));
  }
  const rocks=new T.InstancedMesh(stoneShape(noise,542,4,7),mineral(mats.rock),gravel.length);
  gravel.forEach((m,i)=>rocks.setMatrixAt(i,m));
  rocks.renderOrder=1;
  root.add(rocks);

  const g=new Geo({wash:2}), across=27;
  for(let i=0;i<=200;i++) {
    const x=(i-100)*.53;
    const here=shoal.filter(([u])=>x-u<7 && x-u> -3);
    for(let j=0;j<across;j++) {
      const z=13.6*(j/(across-1)-.5);
      let foam=0,wake=0;
      for(const [u,v,w] of here) {
        const dx=(x-u)/w,dz=(z-v)/w;
        foam=Math.max(foam,.73*(1-smooth(.84,1.46,Math.hypot(dx,dz))));
        if(dx<0)continue;
        const split=smooth(5.2,.3,dx)*Math.exp(-1.6*dz*dz);
        foam=Math.max(foam,.9*split);
        wake+=split*dz;
      }
      const k=g.v(x,waterline,river(x)+z,0,1,0,x,z,[foam,wake]);
      if(i && j) {
        g.tri(k-across-1,k-across,k-1);
        g.tri(k-across,k,k-1);
      }
    }
  }
  const water=new T.ShaderMaterial({
    uniforms:shared,
    vertexShader:/* glsl */`
      attribute vec2 wash;
      varying vec3 p;
      varying vec4 flow;
      void main(){
        p=position;
        flow=vec4(uv,wash);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      ${AIR}
      varying vec3 p;
      varying vec4 flow;
      uniform float uTime;
      uniform sampler2D uNoise;
      void main(){
        vec2 st=flow.xy;
        st.y+=flow.w*1.6;
        vec2 bend=texture2D(uNoise,.052*st-vec2(.044*uTime,0.)).rg-.5;
        vec2 uv=vec2((st.x-2.37*uTime)*.119,st.y*.37)+.33*bend;
        vec4 riffle=texture2D(uNoise,uv);
        vec3 wave=texture2D(uNoise,2.1*uv+riffle.rg*.19+vec2(.18*uTime,0.)).rgb;
        float shoal=flow.z+.64*smoothstep(3.,6.,abs(st.y));
        float lace=riffle.r*.67+wave.b*.23+.48*bend.x+.48*shoal;
        float white=smoothstep(.60,.84,lace)*(.44+.81*wave.r);
        float sky=smoothstep(.1,.68,bend.y+.51*wave.g);
        vec3 pool=mix(vec3(.006,.061,.084),vec3(.033,.32,.282),sky);
        pool+=vec3(.094,.14,.12)*riffle.a*sky;
        float shadow=smoothstep(-.4,.1,bend.y+(.46-abs(st.y)*.105));
        vec3 water=mix(pool,vec3(.51,.91,.85),white)*(.48+.62*shadow);
        gl_FragColor=vec4(groveAir(water,p),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  root.add(new T.Mesh(g.build(),water));
}
