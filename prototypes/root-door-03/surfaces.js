import * as T from 'three';

// Bake contact under the individual leaves, feet and slate. A second shadow
// camera would still miss the millimetre gap between stone and soil.
function contacts(outside,mats,Q) {
  const size=Q.name==='phone'?768:1536;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,size,size);
  ctx.scale(size/5,size/5);
  ctx.translate(2.5,1.9);
  const grad=ctx.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'#000');grad.addColorStop(.51,'#000c');grad.addColorStop(1,'#0000');
  ctx.fillStyle=grad;
  function stamp(x,z,a,w,d,strength) {
    ctx.save();
    ctx.translate(x,z);
    ctx.rotate(a);
    ctx.scale(w,d);
    ctx.globalAlpha=strength;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const m=new T.Matrix4(),v=new T.Vector3(),sc=new T.Vector3(),q=new T.Quaternion();
  outside.traverse(model=>{
    if(model.name==='beetle') {
      const {x,z}=model.position,s=model.scale.x;
      stamp(x,z,-model.rotation.y,.71*s,.9*s,.95);
    }
    const mat=model.material;
    if(!model.isInstancedMesh || ![mats.grass,mats.rock,mats.leaf,mats.ivy].includes(mat)
        && model.name!=='mushrooms') return;
    for(let i=0;i<model.count;i++) {
      model.getMatrixAt(i,m);
      m.decompose(v,q,sc);
      if(Math.abs(v.x)>2.38 || v.z>2.95 || v.z<-.86) continue;
      const a=Math.atan2(m.elements[2],m.elements[0]);
      if(mat===mats.rock) stamp(v.x,v.z,a,sc.x*1.52,sc.z*1.55,.91);
      else if(model.name==='mushrooms') stamp(v.x,v.z,a,sc.x*.52,sc.z*.52,.91);
      else stamp(v.x,v.z,a,sc.x*.156,sc.z*.156,.56);
    }
  });
  stamp(0,.026,0,.231,.086,.89);
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;
  return map;
}

// Extend the reviewed valley shaders after the miniature scale adjustments.
function finish(mat,edit) {
  const compile=mat.onBeforeCompile;
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    edit(shader);
  };
}

export function finishSurfaces(outside,mats,Q) {
  const contact=contacts(outside,mats,Q);
  finish(mats.ground,shader=>{
    shader.uniforms.uContact={value:contact};
    shader.fragmentShader='uniform sampler2D uContact;\n'+shader.fragmentShader
      .replace('float damp =',`
        vec2 contactUv=(gp+vec2(2.5,1.9))*.2;
        float contact=texture2D(uContact,contactUv).r;
        vec4 sand=texture2D(uMoss,gp*6.06+grit.ra*.016);
        float speck=smoothstep(.55,.79,sand.r+.15*grit.b);
        vec3 flecks=vec3(.39,.28,.16)*speck;
        cG=mix(cG,cG*(.51+1.01*grit.a+.47*sand.r)+flecks*.127,nearSoil*(1.-mosW*.86));
        cG*=mix(1.,.19+.81*contact,nearSoil);
        float damp =`)
      .replace('gN2 *=','gN2+=(sand.gb-.5)*nearSoil*.62; gN2 *=')
      .replace('vec3 Rw =','g*=mix(1.,contact,nearSoil); vec3 Rw =');
  });
  finish(mats.rock,shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb = mix(cR, cM, mw);',`
      float polish=smoothstep(.12,.95,rWN.y);
      vec4 veins=texture2D(uRock,vWP.xz*4.6+.03*bz.xy);
      cR*=mix(vec3(.33,.26,.23),vec3(.97,1.,1.04),polish)*(.72+.68*veins.r);
      cR+=vec3(.12,.086,.04)*smoothstep(.75,.87,veins.a)*polish;
      diffuseColor.rgb=mix(cR,cM,mw);`);
  });
  finish(mats.bark,shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb = mix(cB, cM, mw);',`
      float nearBark=1.-smoothstep(.65,3.,length(vViewPosition));
      vec4 fuzz=texture2D(uMoss,mu*9.52);
      vec4 checks=texture2D(uBark,vUv0*vec2(6.,4.));
      bk.gb+=nearBark*(checks.gb-.5)*.49;
      cB*=mix(vec3(1.),vec3(1.09,.92,.75)*(.52+1.12*checks.r),nearBark);
      cM=mix(cM,cM*vec3(.85,1.04,.84)*(.25+1.75*fuzz.r),nearBark);
      diffuseColor.rgb=mix(cB,cM,mw);`);
  });
  finish(mats.grass,shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('float vein=',`
      // Long windblown tips at the side of the tree can pierce the roof.
      if(abs(vWP.x)<.22 && vWP.z<-.012 && vWP.z>-.54 && vWP.y<.33) discard;
      float stripe=vBlade.x*36.+streaks.g*1.75;
      float catchLight=smoothstep(.82,.99,sin(stripe))*(1.-smoothstep(.34,1.5,fwidth(stripe)));
      grain*=.84+.23*streaks.b;
      float vein=catchLight*.21+`)
      .replace('totalEmissiveRadiance += diffuseColor.rgb*vEm;',`
        float bladeRim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        totalEmissiveRadiance+=vec3(.56,.71,.24)*vCol*(vig*.83+rib*.33+bladeRim*.75)*vBlade.y;
        totalEmissiveRadiance+=diffuseColor.rgb*vEm;`);
  });
  for(const mat of [mats.ivy,mats.leaf]) finish(mat,shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('float gH =',`
      vec2 uvLeaf=vMapUv*vec2(34.,11.);
      vec4 tissue=texture2D(uNoise,uvLeaf);
      diffuseColor.rgb*=vec3(.77,.85,.98)*(.69+tissue.g*.48+tissue.a*.19);
      float gH =`);
  });
}
