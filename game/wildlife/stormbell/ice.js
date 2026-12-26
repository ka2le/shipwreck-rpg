import * as T from 'three';
import {Noise,clamp,smooth,TAU} from '../../../prototypes/valley-01/util.js';
import {skin} from './tissue.js';

const ice=/* glsl */`
  vec2 p=vWorld.xz-uCore.xz;
  vec2 s=vWorld.xz;
  vec2 dust=grain(s*.16), mist=grain(s*.012), mottling=grain(s*.003);
  float fracture=texture2D(uMap,s*.154+.176+.001*mist).g;
  float edge=smoothstep(.57,.76,vUV.x+mist.y*.052+dust.y*.04);
  vec3 n=normalize(N+vec3(dust.x,.0,dust.y)*.035+vec3(mist*.036,.0));
  vec3 reflected=reflect(-view,n);
  float spec=max(dot(reflected,uSunDir),0.);
  float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.);
  vec3 deep=vec3(.022,.055,.098)*(1.+mottling.r*.79+mist.x*.29+dust.x*.11);
  vec3 haze=mix(vec3(.063,.138,.202),vec3(.44,.55,.69),fresnel);
  colour=mix(deep,haze,.28+fresnel*.47);
  colour+=vec3(.32,.68,.85)*fracture*(.39+dust.x*.42);
  colour+=vec3(.17,.22,.28)*smoothstep(.42,.64,vUV.x+mist.x*.07);
  colour+=vec3(.88,.71,.55)*(pow(spec,430.)*2.7+pow(spec,33.)*.24);
  float scatter=pow(max(0.,dot(n,uSunDir)),1.6);
  vec3 snow=vec3(.48,.63,.82)*(.63+scatter+mist.x*.26+dust.y*.22+mottling.y*.25);
  colour=mix(colour,snow,edge);
  float hoar=smoothstep(.72,.93,vUV.x+mist.y*.24+mottling.y*.28);
  colour+=vec3(.39,.55,.67)*smoothstep(.37,.48,dust.y)*(.18+.43*hoar);
  float beneath=exp(-dot(p,p)*1.48);
  colour*=1.-beneath*.43;
  colour+=vec3(.038,.106,.23)*beneath*(.45+uCharge*1.6)*uLife;
  if(uFade<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>uFade) discard;
`;

// Reproject only the two moving meshes onto the ice. Their original
// geometry and animation buffers are shared, with no second world render.
function echo(mesh,plane,centre,uniforms,bell) {
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,plane:{value:plane},centre:{value:centre}},
    side:T.FrontSide,transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec3 plane,centre;
      varying vec3 vImage;
      varying vec2 vSurface;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        vec3 image=p-2.*plane*dot(p-centre,plane);
        float eye=max(.01,dot(cameraPosition-centre,plane));
        float drop=max(.0,dot(p-centre,plane));
        vImage=p;
        vec3 point=mix(cameraPosition,image,eye/(drop+eye));
        vSurface=point.xz-centre.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point+.003*plane,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uMap;
      uniform vec3 uCore;
      uniform float uCharge,uLife;
      varying vec3 vImage;
      varying vec2 vSurface;
      void main(){
        vec2 rough=texture2D(uMap,vSurface*.037).ba;
        float a=(1.-smoothstep(1.47,2.13,length(vSurface)+.14*rough.x))*uLife;
        float heart=exp(-4.*length(vImage-uCore));
        vec3 c=${bell?'vec3(.19,.132,.32)':'vec3(.044,.014,.089)'};
        c+=vec3(.024,.23,.55)*heart*(1.+uCharge);
        gl_FragColor=vec4(c,a*(.18+.21*rough.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const image=new T.Mesh(mesh.geometry,mat);
  image.name='Reflection';
  // Looking straight down, the real bell can be above the frustum.
  image.frustumCulled=false;
  image.renderOrder=-1;
  mesh.add(image);
  return image;
}

export function icePool(ctx,site,root,uniforms,bell,arms) {
  const {height}=ctx;
  const {x,z,seed}=site, {n2}=Noise(seed);
  // Follow the existing water surface at a thermal spring. An ice mesh
  // sitting halfway up the mineral rim can leave a sharp blue seam.
  const water=ctx.world?.land?.probe(x,z).level;
  if(ctx.fullWorld && water>height(x,z)) {
    return {surface:()=>water,slopeX:0,slopeZ:0,reflect(distance) {
      uniforms.uFade.value=clamp((42-distance)/11,0,1);
    }};
  }
  // A small sheet follows the average grade. The soft snow outside the
  // clear centre conforms to each sample, then tapers into the valley.
  const dx=(height(x+2,z)-height(x-2,z))*.25;
  const dz=(height(x,z+2)-height(x,z-2))*.25;
  const plane=new T.Vector3(-dx,1,-dz).normalize();
  let level=height(x,z)+.071;
  for(let i=0;i<32;i++) {
    const u=Math.cos(i*TAU/32)*2.12,v=Math.sin(i*TAU/32)*2.12;
    level=Math.max(level,height(x+u,z+v)-dx*u-dz*v+.04);
  }
  level=Math.min(level,height(x,z)+.18);
  const surface=(px,pz)=>level+dx*(px-x)+dz*(pz-z);
  const pos=[],uv=[],indices=[];
  const sides=ctx.quality==='phone'?69:103;
  const rings=[0,.18,.36,.48,.56,.59,.62,.65,.68,.71,.75,.79,.83,.88,.93,.97,1];
  for(let i=0;i<rings.length;i++) for(let j=0;j<sides;j++) {
    const t=rings[i],a=TAU*j/sides;
    const r=t*(3.25+.12*Math.sin(a*7)+.106*Math.sin(3*a+1)+.09*Math.sin(13*a+2));
    const u=x+Math.sin(a)*r, v=z+Math.cos(a)*r;
    const edge=t+n2(u,v)*.042;
    const inner=smooth(.6,.81,edge);
    const outer=smooth(.77,1,edge);
    const ridge=.13+.072*n2(u*1.5,v*1.5)+.039*n2(u*4,v*4);
    const y=surface(u,v);
    const h=y+inner*(height(u,v)+ridge-y+.038)-outer*(ridge+.17);
    pos.push(u,h,v);
    uv.push(edge,0);
    if(i) {
      const k=(i-1)*sides+j,l=(i-1)*sides+(j+1)%sides;
      if(i>1) indices.push(k,k+sides,l);
      indices.push(k+sides,l+sides,l);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const pool=new T.Mesh(geo,skin(uniforms,ice));
  pool.name='Cracked ice and hoarfrost';
  root.add(pool);
  const centre=new T.Vector3(x,level,z);
  const echoes=[echo(bell,plane,centre,uniforms,true),echo(arms,plane,centre,uniforms,false)];
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  return {surface,slopeX:dx*c-dz*s,slopeZ:dx*s+dz*c,reflect(distance) {
    for(const echo of echoes) echo.visible=distance<9.5;
    uniforms.uFade.value=clamp((42-distance)/11,0,1);
  }};
}
