import { Mesh, Vector3 } from 'three';
import { Geo, Rand, sweep, TAU } from '../../../valley-01/util.js';
import { AIR } from '../../../valley-01/materials.js';

// Keep the bank under the roots, including the downhill side of each fork.
export function roots(tree,wood,world,shared,season) {
  const rand=Rand(213), g=new Geo({color:3});
  const {position:p,scale:s}=tree;
  function buttress(angle,start,end,radius,bend) {
    const points=[];
    for(let i=0;i<=12;i++) {
      const t=i/12, d=start+(end-start)*t;
      const a=angle+.13*Math.sin(d*3+angle*2)+bend*t*t;
      const x=Math.sin(a)*d,z=Math.cos(a)*d;
      const y=(world.height(p.x+x*s.x,p.z+z*s.z)-p.y)/s.y;
      points.push(new Vector3(x,y+.9*Math.max(0,1-d/2)**3-.064*t,z));
    }
    sweep(g,points,(t,a)=>radius*(1-.91*t)*(1+.12*Math.sin(a*4+t*3)),10,
      (t,u,length)=>[u*.68,length*.57],()=>[[.72,.69,.65]]);
  }
  for(let i=0;i<9;i++){
    const angle=(i+rand()*.65)*TAU/9, length=rand.range(1.48,2.38);
    buttress(angle,0,length,rand.range(.18,.31),0);
    if(i%3) buttress(angle,length*.44,length*1.03,.102,rand.sign()*.31);
  }
  const geo=g.build();
  geo.computeTangents();
  const root=new Mesh(geo,wood.material);
  root.name='oak-buttresses';
  root.castShadow=root.receiveShadow=wood.castShadow=wood.receiveShadow=true;
  const mat=wood.material;
  mat.map.anisotropy=mat.normalMap.anisotropy=4;
  mat.normalScale.multiplyScalar(1.18);
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 vOak,vBarkNormal; varying float vHeight;\n';
    Object.assign(shader.uniforms,shared,{season});
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vHeight=position.y;
      vOak=(modelMatrix*vec4(position,1.)).xyz;
      vBarkNormal=normalize(mat3(modelMatrix)*normal);
    `);
    shader.fragmentShader=vary+AIR+'uniform vec4 season; uniform sampler2D uNoise;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 n=normalize(vBarkNormal);
        vec2 st=vOak.xz+vOak.y*vec2(.36,.6);
        float patchiness=texture2D(uNoise,st*.28).g;
        float flecks=texture2D(uNoise,st*1.7).b;
        float ridges=texture2D(map,vMapUv*3.71).r;
        diffuseColor.rgb*=.72+2.25*ridges;
        float growth=patchiness+.35*flecks+.41*n.y-.19*vHeight;
        float moss=smoothstep(.63,.91,growth);
        vec3 velvet=mix(vec3(.016,.043,.008),vec3(.21,.32,.052),flecks);
        diffuseColor.rgb=mix(diffuseColor.rgb,velvet*(.59+2.7*ridges),moss*.68);
        // Light reflected from the canopy warms the bark. The sky and the
        // surrounding valley still belong to the weather system.
        diffuseColor.rgb*=1.+season.x*vec3(.35,.07,.17)+season.z*vec3(.49,.04,-.15);
        float rime=season.w*smoothstep(.02,.62,n.y+(patchiness-.5)*1.12+(flecks-.5)*.62);
        float ice=.49+.51*flecks+.23*patchiness;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.78,.92)*ice,rime*.94);
      `)
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,vOak);
        #include <tonemapping_fragment>
      `);
  };
  return root;
}

// Keep the original, much cheaper crossed sprays beyond the detailed oak.
// The same season drives both representations.
export function distant(leaves,shared,season) {
  leaves.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared,{season});
    shader.vertexShader='varying vec3 vOak;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vOak=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=AIR+'varying vec3 vOak; uniform vec4 season;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float g=diffuseColor.g;
        vec3 blossom=vec3(1.,.31,.38)*(.35+g);
        vec3 autumn=vec3(2.6,.47,.03)*g;
        diffuseColor.rgb=mix(mix(diffuseColor.rgb,blossom,season.x),autumn,season.z);
        diffuseColor.a*=1.-season.w;
      `)
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,vOak);
        #include <tonemapping_fragment>
      `);
  };
}
