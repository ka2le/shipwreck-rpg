import * as T from 'three';
import { Geo, Rand, TAU, clamp, place, smooth } from '../valley-01/util.js';

const {sin,cos,hypot}=Math;
const hues=[[.028,.77,.94],[.63,.19,.96],[1,.36,.069],[.052,1,.48]];
const extent=144;

// A small map of irradiance, shared by every surface in the valley. Height
// attenuates the light up a tree trunk and keeps the distant crowns dark.
export function nightLight({mats,height}) {
  const size=512,pixels=new Uint8Array(size*size*4),k=size/extent;
  const glow=new T.DataTexture(pixels,size,size);
  glow.minFilter=glow.magFilter=T.LinearFilter;
  glow.needsUpdate=true;
  const stamp=(x,z,r,rgb)=>{
    const u=size/2+x*k,v=size/2+(z+51)*k,w=r*k;
    for(let i=Math.max(0,Math.floor(v-w));i<Math.min(v+w,size);i++) {
      for(let j=Math.max(0,Math.floor(u-w));j<Math.min(u+w,size);j++) {
        const d=((i-v)**2+(j-u)**2)/(w*w);
        if(d>1)continue;
        const b=(i*size+j)*4;
        for(let c=0;c<3;c++)pixels[b+c]=Math.min(255,pixels[b+c]+rgb[c]*212*(1-d)**3);
        pixels[b+3]=255*clamp((height(x,z)+3)/16,0,1);
      }
    }
  };
  for(const mat of [mats.rock,mats.bark,mats.fern,mats.ground,mats.grass]) {
    const patch=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-phosphor';
    mat.onBeforeCompile=(shader,renderer)=>{
      patch(shader,renderer);
      shader.uniforms.lightField={value:glow};
      shader.fragmentShader='uniform sampler2D lightField;\n'+shader.fragmentShader
        .replace('gl_FragColor.rgb = groveAir',`
          vec4 glow=texture2D(lightField,(vWP.xz+vec2(0.,51.))/144.+.5);
          float rise=vWP.y-(glow.a*16.-3.);
          gl_FragColor.rgb+=glow.rgb*(.031+diffuseColor.rgb*1.29)*exp(-.39*abs(rise))*smoothstep(.0,.93,abs(vWP.z));
          gl_FragColor.rgb = groveAir`);
    };
  }
  stamp(0,-.8,4.2,[1,.72,.28]);
  return {glow,stamp};
}

function fungus(bell,sides) {
  // Radius, height, cap illumination and gill depth along the stem, under
  // the skirt, around the rolled rim, then back up to the crown.
  const profile=[
    [.118,-.09,.01,0],[.12,.025,.02,0],[.071,.19,.036,0],[.056,.38,.079,0],
    [.061,.55,.13,0],[.078,.613,.28,.33],[.12,.66,.85,1],[.224,.664,1,1],
    [.32,.66,.82,1],[.404,.611,.99,1],[.422,.599,1.82,.38],[.432,.62,1.2,0],
    [.411,.701,.54,0],[.356,.824,.28,0],[.26,.934,.42,0],[.145,.984,.21,0],
    [.039,1,.32,0],[0,1,.39,0]
  ];
  const p=[],g=new Geo({tissue:2});
  const rows=sides<10?[0,3,6,9,10,13,15,17]:profile.map((_,i)=>i);
  for(const i of rows) for(let j=0;j<sides;j++) {
    const [r,h]=profile[i];
    const a=-j*TAU/sides,k=r*(1+.042*sin(a*5+h*4)+.04*cos(a*3));
    const u=bell?.81-smooth(.71,1,h)*.18:1;
    const y=h+r*(.081*cos(a)+.056*sin(a*4)+.026*sin(a*10))-(bell?.14*smooth(.14,.6,h)*(1-smooth(.61,.95,h)):0);
    p.push(k*cos(a)*u+.117*sin(h*2.7),y,k*sin(a)*u+.093*h*h);
  }
  g.surface(rows.length,sides,p,true,(i,j)=>[j/sides,rows[i]/17],i=>[profile[rows[i]].slice(2)]);
  return g.build();
}

function skin(tex) {
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.freckles={value:tex.noise};
    shader.vertexShader='attribute vec2 tissue;varying vec4 skin;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n skin=vec4(uv,tissue);');
    shader.fragmentShader='uniform sampler2D freckles;varying vec4 skin;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float a=skin.x*6.283185, t=skin.y;
        vec2 st=(1.-t)*vec2(cos(a),sin(a));
        vec4 n=texture2D(freckles,st*1.27+.63);
        vec2 fleck=st*23.+n.rg*.31;
        float chance=fract(sin(dot(floor(fleck),vec2(97.13,471.36)))*752.7);
        float dots=(1.-smoothstep(.039,.19,length(fract(fleck)-.5)))*smoothstep(.46,.79,chance);
        float ribs=sin(a*39.+n.r*1.4);
        float gill=.58+.46*ribs;
        vec3 hue=diffuseColor.rgb;
        vec3 white=mix(hue,vec3(1.),.59);
        vec3 cap=mix(hue,white,skin.w*.47+smoothstep(.87,1.7,skin.z)*.62);
        cap*=skin.z*(.44+n.r*.84+n.b*.17)*mix(1.,gill,skin.w);
        cap+=white*dots*1.58*smoothstep(.66,.78,t);
        cap+=hue*pow(abs(ribs),5.)*.18*(1.-smoothstep(.48,.72,t))*smoothstep(.28,.64,t);
        vec3 stem=mix(vec3(.015,.008,.021),white,skin.z)*(.53+.78*n.r+.12*sin(24.*a+t*7.));
        vec3 light=mix(stem,cap,smoothstep(.22,.38,t));
        light+=hue*.12*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
        float air=1.-exp(-.012*length(vViewPosition));
        outgoingLight=mix(light,vec3(.039,.071,.162),air);
        #include <opaque_fragment>`);
  };
  return mat;
}

// Billboards around a fruiting body, plus spores carried off by the wind.
function spores(world,puffs) {
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  geo.setAttribute('source',new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(p=>p.slice(0,4))),4));
  geo.setAttribute('glow',new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(p=>p.slice(4))),4));
  geo.instanceCount=puffs.length;
  const haze=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{time:world.shared.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 source,glow;
      uniform float time;
      varying vec3 tint;
      varying vec2 offset;
      void main(){
        float phase=glow.a+time*.16;
        vec3 drift=vec3(sin(phase*4.)*.83+fract(phase),fract(phase)*2.1,cos(phase*6.)*.4);
        bool spore=glow.w>0.;
        vec4 p=viewMatrix*vec4(source.xyz+(spore?drift:vec3(0)),1.);
        float dist=length(p.xyz);
        p.xy+=position.xy*source.w;
        p.z+=spore?0.:min(source.w*.13,dist*.5);
        offset=position.xy*2.;
        float fade=spore?sin(3.14159*fract(phase)):.13*smoothstep(0.,source.w*.5,dist);
        tint=glow.rgb*fade*exp(-dist*.022);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tint; varying vec2 offset;
      void main(){
        float a=pow(max(0.,1.-length(offset)),2.6);
        gl_FragColor=vec4(tint,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  haze.frustumCulled=false;
  world.scene.add(haze);
}

export function colonies(world,tex,stamp) {
  const {height,scene,solids,Q}=world;
  const r=Rand(214),puffs=[],batches=[[],[]];
  const gardens=[
    [-1.22,-1.89,.48,0],[1.36,-2.16,.71,1],[-1.95,-3.86,1.38,0],[2.67,-4.65,1.91,1],
    [1.71,-6.69,.67,0],[-3.72,-8.22,2.1,3],[4.13,-9.6,1.21,2],[-1.66,-10.51,.72,1],
    [6,-13.1,2.86,0],[-9,-15.59,3.8,1],[-5.7,-19,1.43,2],
    [-17,-26,5.7,0],[-19.3,-29,2.82,3],[19,-27,4.1,1],[21,-21,1.83,0],
    [5.4,-45,1.71,2],[-6,-49,2.88,0],[26,-57,8.9,1],[31,-54,5.72,0],
    [-28,-67,7.31,3],[10,-85,8.15,0],[-16,-93,4.8,1],[-37,-31,5.29,2]
  ];
  for(let i=0;i<130;i++) {
    const a=r()*TAU,d=61*Math.sqrt(r()),x=d*cos(a),z=-51+d*sin(a);
    if(z>-4||hypot(x,z)<18||height(x,z)<world.water+.16||gardens.some(([u,v])=>hypot(x-u,z-v)<4.4))continue;
    gardens.push([x,z,.56+3.46*r()**3,r.pick([0,0,1,2,3])]);
  }
  for(const [x,z,h,kind] of gardens) {
    const rgb=hues[kind],reach=.31+h*.46;
    stamp(x,z,1.23+h*1.2,rgb);
    for(let j=0;j<(Q.name==='phone'?9:14);j++) {
      const angle=j*2.4+r()*.45,d=j?reach*r.range(.45,1.52):0;
      const s=j===0?h:h*r.range(.15,.69)*(j>4?.46:1);
      const u=x+d*cos(angle),v=z+d*sin(angle),y=height(u,v);
      if(y<world.water-.06||Math.abs(u)<.86&&v>-21)continue;
      const hue=j>3&&r()<.21?hues[(kind+1)%4]:rgb;
      const w=s*r.range(.78,1.27);
      batches[j%2].push([place(u,y,v,TAU*r(),w,null,0,s,w),new T.Color(...hue).multiplyScalar(r.range(.76,1.32))]);
      if(j===0||s>1.3)puffs.push([u,y+s*.72,v,s*2.62,...hue,0]);
      if(s>1.53)solids.push([u,v,s*.17+.21]);
    }
    for(let i=0;i<12;i++) {
      const a=TAU*r(),d=r()*reach*2;
      puffs.push([x+cos(a)*d,height(x,z)+r()*h*.8,z+sin(a)*d,r.range(.034,.12),...rgb,1+r()*32]);
    }
  }
  const mat=skin(tex);
  const meshes=batches.map((batch,i)=>[7,Q.name==='phone'?14:23].map(sides=>{
    const mesh=new T.InstancedMesh(fungus(i,sides),mat,batch.length);
    mesh.frustumCulled=false;
    scene.add(mesh);
    return mesh;
  }));
  spores(world,puffs);
  // Keep the fluting at arm's length. Out across the lake a cap often
  // occupies only a few pixels and the smaller offspring disappear first.
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere();
  return camera=>{
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(let i=0;i<batches.length;i++) {
      for(const mesh of meshes[i])mesh.count=0;
      for(const [m,c] of batches[i]) {
        bounds.center.setFromMatrixPosition(m);
        bounds.radius=m.elements[5];
        const ratio=bounds.center.distanceTo(camera.position)/bounds.radius;
        if(ratio>144||!frustum.intersectsSphere(bounds))continue;
        const mesh=meshes[i][ratio<21?1:0];
        mesh.setMatrixAt(mesh.count,m);
        mesh.setColorAt(mesh.count++,c);
      }
      for(const mesh of meshes[i]) {
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      }
    }
  };
}
