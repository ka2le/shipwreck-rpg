import * as T from 'three';
import { Geo, Rand, TAU, clamp, place, smooth } from '../valley-01/util.js';

const {sin,cos}=Math;
const hues=[[.028,.77,.94],[.63,.19,.96],[1,.36,.069],[.052,1,.48]];
const extent=22;

// Shared by the floor, stone and water. Height limits the light's reach
// up the walls and the shallows pick up the colour of the nearest caps.
export function nightLight(height) {
  const size=256,pixels=new Uint8Array(size*size*4),k=size/extent;
  const glow=new T.DataTexture(pixels,size,size);
  glow.minFilter=glow.magFilter=T.LinearFilter;
  glow.needsUpdate=true;
  const stamp=(x,z,r,rgb)=>{
    const u=size/2+x*k,v=size/2+(z+6)*k,w=r*k;
    const level=255*clamp((height(x,z)+5)/8,0,1);
    for(let i=Math.max(0,Math.floor(v-w));i<Math.min(v+w,size);i++) {
      for(let j=Math.max(0,Math.floor(u-w));j<Math.min(u+w,size);j++) {
        const d=((i-v)**2+(j-u)**2)/(w*w);
        if(d>1)continue;
        const b=(i*size+j)*4;
        for(let c=0;c<3;c++)pixels[b+c]=Math.min(255,pixels[b+c]+rgb[c]*212*(1-d)**3);
        pixels[b+3]=level;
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
        float air=1.-exp(-.012*length(vViewPosition));
        outgoingLight=mix(light,vec3(.012,.025,.089),air)*visibility;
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
        p.z+=spore?0.:min(source.w*.13,dist*.5);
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
    [1.73,-4.73,.41,0],[-2.8,-5.24,.57,2],
    [-4.18,-5.65,1.91,1],[-5.48,-6.7,.74,0],
    [4.71,-5.93,2.1,0],[5.85,-7.52,.68,3],
    [5.26,-9.41,1.51,1],[4.29,-10.98,.49,0],
    [2.78,-11.89,1.18,2],[1.44,-12.58,.59,0],
    [-1.01,-12.77,.67,1],[-2.56,-12.17,1.53,0],
    [-4.16,-11.19,.74,3],[-5.34,-9.68,1.89,3],[-5.88,-8.92,.94,2]
  ];
  for(const [x,z,h,kind] of gardens) {
    const rgb=hues[kind],reach=.18+h*.44;
    stamp(x,z,.53+h*1.57,rgb);
    for(let j=0;j<(Q.name==='phone'?9:14);j++) {
      const angle=j*2.4+r()*.45,d=j?reach*r.range(.45,1.52):0;
      const s=j===0?h:h*r.range(.14,.66)*(j>4?.46:1);
      const u=x+d*cos(angle),v=z+d*sin(angle),y=height(u,v);
      if(y<world.water-.06||Math.abs(u)<.88&&v>-7)continue;
      const hue=j>3&&r()<.21?hues[(kind+1)%4]:rgb;
      const w=s*r.range(.78,1.27);
      const batch=batches[j%2+(s<.44?2:0)];
      batch.push([place(u,y,v,TAU*r(),w,null,0,s,w),new T.Color(...hue).multiplyScalar(r.range(.76,1.32))]);
      if(j===0||s>1.3)puffs.push([u,y+s*.72,v,s*2.62,...hue,0]);
      if(s>1.16)solids.push([u,v,s*.17+.21]);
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
