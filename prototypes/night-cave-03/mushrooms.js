import * as T from 'three';
import { Geo, Rand, TAU, clamp, place, smooth } from '../valley-01/util.js';

const {sin,cos}=Math;
const hues=[[.028,.77,.94],[.63,.19,.96],[1,.36,.069],[.052,1,.48]];
const extent=52;

// Shared by the floor, stone and water. Height limits the light's reach
// up the walls and the shallows pick up the colour of the nearest caps.
export function nightLight(height) {
  const size=512,pixels=new Uint8Array(size*size*4),k=size/extent;
  const glow=new T.DataTexture(pixels,size,size);
  glow.minFilter=glow.magFilter=T.LinearFilter;
  glow.needsUpdate=true;
  const stamp=(x,z,r,rgb)=>{
    const u=size/2+x*k,v=size/2+(z+17)*k,w=r*k;
    const level=255*clamp((height(x,z)+6)/8,0,1);
    for(let i=Math.max(0,Math.floor(v-w));i<Math.min(v+w,size);i++) {
      for(let j=Math.max(0,Math.floor(u-w));j<Math.min(u+w,size);j++) {
        const d=((i-v)**2+(j-u)**2)/(w*w);
        if(d>1)continue;
        const b=(i*size+j)*4;
        const weight=212*(1-d)**3;
        const prior=Math.max(pixels[b],pixels[b+1],pixels[b+2]);
        if(weight>prior)pixels[b+3]=level;
        for(let c=0;c<3;c++)pixels[b+c]=Math.min(255,pixels[b+c]+rgb[c]*weight);
      }
    }
  };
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
  for(let i=0;i<profile.length;i++)for(let j=0;j<sides;j++) {
    const [r,h]=profile[i];
    const a=-j*TAU/sides,k=r*(1+.042*sin(a*5+h*4)+.04*cos(a*3));
    const u=bell?.81-smooth(.71,1,h)*.18:1;
    const y=h+r*(.081*cos(a)+.056*sin(a*4)+.026*sin(a*10))-(bell?.14*smooth(.14,.6,h)*(1-smooth(.61,.95,h)):0);
    p.push(k*cos(a)*u+.117*sin(h*2.7),y,k*sin(a)*u+.093*h*h);
  }
  g.surface(profile.length,sides,p,true,(i,j)=>[j/sides,i/17],i=>[profile[i].slice(2)]);
  return g.build();
}

function skin(tex,visibility) {
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.visibility=visibility;
    shader.uniforms.freckles={value:tex.noise};
    shader.vertexShader='attribute vec2 tissue;varying vec4 skin;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n skin=vec4(uv,tissue);');
    shader.fragmentShader='uniform float visibility;uniform sampler2D freckles;varying vec4 skin;\n'+shader.fragmentShader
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
        outgoingLight=light*exp(-.034*length(vViewPosition))*visibility;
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
    uniforms:{time:world.shared.uTime,visibility:world.visibility},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 source,glow;
      uniform float time,visibility;
      varying vec3 tint;
      varying vec2 offset;
      void main(){
        float phase=glow.a+time*.16;
        vec3 drift=vec3(sin(phase*4.)*.83+fract(phase),fract(phase)*2.1,cos(phase*6.)*.4);
        bool spore=glow.w>0.;
        vec4 p=viewMatrix*vec4(source.xyz+(spore?drift:vec3(0)),1.);
        float dist=length(p.xyz);
        p.xy+=position.xy*source.w;
        // Bring the halo forward without changing its apparent size.
        // Its outer wisps would otherwise cut into the sloped vault.
        if(!spore)p.xyz*=max(.2,1.-source.w*.45/max(dist,.001));
        offset=position.xy*2.;
        float fade=spore?sin(3.14159*fract(phase)):.13*smoothstep(0.,source.w*.5,dist);
        tint=glow.rgb*visibility*fade*exp(-dist*.022);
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
  const r=Rand(214),puffs=[],batches=[[],[],[],[]];
  const gardens=[
    [-1.34,-1.96,.29,0],[1.53,-2.62,.54,1],
    [-1.75,-3.42,1.08,0],[2.14,-3.67,1.25,1],
    [1.73,-4.73,.41,0],[-2.8,-5.24,.57,2],[-4.45,-5.66,1.7,1],
    [4.42,-5.84,1.73,0],[5.85,-7.52,.68,3],
    [-4.11,-9.49,2.22,0],[-2.61,-8.15,.88,0],[-2.96,-9.16,.41,3],
    [3.51,-8.85,1.56,1],[2.72,-8.23,.56,1],[5.79,-10.64,.52,0],
    [4.53,-17.51,2.38,2],[3.71,-16.77,.71,2],[5.16,-18.48,1.34,1],
    [10.26,-13.68,1.43,3],[8.49,-14.41,.63,0],[13.17,-12.58,2.61,3],
    [15.38,-20.47,3.54,0],[14.07,-21.13,.91,1],[9.4,-21.52,1.22,1],
    [13.52,-27.51,1.89,0],[10.78,-26.39,.89,1],[8.05,-28.61,.91,0],
    [11.11,-31.37,2.88,1],[4.41,-34.17,1.18,2],[2.52,-29.97,1.53,0],
    [-1.74,-30.31,.91,3],[-3.73,-33.95,3.5,0],[-5.59,-32.84,1.73,0],
    [-9.31,-30.57,1.65,1],[-13.43,-28.52,.87,2],[-12.21,-25.34,2.11,2],
    [-6.43,-22.41,2.48,3],[-5.96,-21.48,.9,0],[-8.37,-22.66,.68,3],
    [-13.48,-20.51,.76,0],[-15.04,-19.93,3.61,1],[-16.34,-15.99,1.42,2],
    [-11.74,-14.88,.83,1],[-8.49,-14.14,1.74,0],[-9.62,-10.2,1.47,3]
  ];
  for(const [x,z,h,kind] of gardens) {
    const rgb=hues[kind],reach=.18+h*.44;
    stamp(x,z,.53+h*1.57,rgb);
    for(let j=0;j<14;j++) {
      const angle=j*2.4+r()*.45,d=j?reach*r.range(.45,1.52):0;
      const s=j===0?h:h*r.range(.14,.56)*(j>4?.46:1);
      const u=x+d*cos(angle),v=z+d*sin(angle),y=height(u,v);
      if(y<world.water-.06||Math.abs(u)<.95)continue;
      const hue=j>3&&r()<.21?hues[(kind+1)%4]:rgb;
      const w=s*r.range(.78,1.27);
      const batch=batches[j%2+(s<.44?2:0)];
      const body=[place(u,y-.016,v,TAU*r(),w,null,0,s,w),new T.Color(...hue).multiplyScalar(r.range(.76,1.32))];
      if(j&&d<.26*h+.4*w)continue;
      if(j<9||Q.name!=='phone')batch.push(body);
      if(j===0||s>1.3)puffs.push([u,y+s*.72,v,s*2.62,...hue,0]);
      if(s>1.16)solids.push([u,v,w*(s<2.8?.43:.23)+.22]);
    }
    for(let i=0;i<12;i++) {
      const a=TAU*r(),d=r()*reach*2;
      puffs.push([x+cos(a)*d,height(x,z)+r()*h*.8,z+sin(a)*d,r.range(.022,.069),...rgb,1+r()*32]);
    }
  }
  const mat=skin(tex,world.visibility);
  for(const [i,batch] of batches.entries()) {
    const sides=i>=2?10:Q.name==='phone'?14:25;
    const mesh=new T.InstancedMesh(fungus(i%2,sides),mat,batch.length);
    batch.forEach(([m,c],j)=>{
      mesh.setMatrixAt(j,m);
      mesh.setColorAt(j,c);
    });
    scene.add(mesh);
  }
  spores(world,puffs);
}
