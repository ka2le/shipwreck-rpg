import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide,
  Float32BufferAttribute, Mesh, MeshBasicMaterial, Points, PointsMaterial,
  Sprite, SpriteMaterial, Vector3 } from 'three';
import { Rand, lerp, smooth, TAU } from '../valley-01/util.js';

const {sin,cos,pow}=Math;

// Both skins share a single moving seam in world space. A warm edge passes
// from muzzle to rump. The crown branches out from the base as it crosses.
function seam(root,old,uniforms) {
  const materials=new Set();
  root.traverse(o=>{ if(o.material?.isMeshStandardMaterial) materials.add(o.material); });
  for(const material of materials){
    const crown=material.name==='Mineral', spiral=material.name==='Gloss';
    material.customProgramCacheKey=()=>old?'winter-coat':crown?'growing-crown':spiral?'spirals':'new-coat';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      const common='varying vec3 vBody; uniform vec3 uOrigin; uniform float uChange;\n';
      shader.vertexShader=common+shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n'+(crown||spiral?`
          vec3 burr=vec3(sign(position.x)*.08,1.47,1.57);
          vec3 branch=position-burr;
          float growth=smoothstep(.15,.88,uChange);
          // Gloss includes both the little mineral spirals and the eyes below.
          if(${crown?'true':'position.y>1.55'}) transformed=burr+branch*vec3(growth*growth,growth,growth);
        `:''))
        .replace('#include <project_vertex>',`
          #include <project_vertex>
          vBody=(modelMatrix*vec4(transformed,1.)).xyz-uOrigin;
        `);
      shader.fragmentShader=common+'uniform vec3 uFacing;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
          if(uChange>0. && uChange<1.) {
            float fleck=.12*sin(dot(vBody,vec3(19.,7.,6.)))+.045*sin(58.*vBody.y+13.*vBody.x);
            float front=dot(uFacing,vBody)+fleck+uChange*6.2-3.48;
            if(${old?'front>.09':'front<-.09'}) discard;
            float rim=1.-smoothstep(.0,.45,abs(front));
            outgoingLight+=vec3(5.,2.15,.42)*rim;
          }
          #include <opaque_fragment>
        `);
    };
  }
}

function glowMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'), g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fff');g.addColorStop(.14,'#ffffffbd');
  g.addColorStop(.42,'#ffffff35');g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new CanvasTexture(canvas);
}

// Twin veils spiral out of the tracks and sweep up past the new antlers.
// Every point lags behind the leap. Nothing follows the camera.
function veil(scene,sign,material) {
  const n=70, geometry=new BufferGeometry(), faces=[];
  const pos=new Float32BufferAttribute(new Float32Array(6*n),3);
  const colors=[];
  for(let i=0;i<n;i++) {
    const u=i/(n-1);
    const gold=new Color(sign<0?0xf9a94f:0x50caff).lerp(new Color(0xfff3db),u);
    for(const edge of [1,0]) colors.push(gold.r,gold.g,gold.b,edge*sin(u*Math.PI)**.76);
    const p=i*2;
    if(i>0)faces.push(p-2,p-1,p,p,p-1,p+1);
  }
  geometry.setAttribute('position',pos);
  geometry.setAttribute('color',new Float32BufferAttribute(colors,4));
  geometry.setIndex(faces);
  const mesh=new Mesh(geometry,material);
  scene.add(mesh);mesh.frustumCulled=false;
  return (origin,path,age)=>{
    mesh.visible=age>0&&age<1.38;
    if(!mesh.visible)return;
    for(let i=0;i<n;i++){
      const u=i/(n-1), f=age*.92-.58*(1-u), angle=TAU*(f*.83+.03)+sign*.14;
      const r=sign*(.58+1.24*sin(Math.PI*f*.88));
      const x=origin.x+path.x*f+r*cos(angle),z=origin.z+path.z*f+r*sin(angle);
      const y=origin.y+.35+f*3.1+3.4*sin(f*Math.PI*.9)+.37*sin(2*angle);
      const width=.41*sin(Math.PI*u);
      pos.setXYZ(2*i,x,y,z);
      pos.setXYZ(2*i+1,x-.18*width,y+width,z+.75*sign*width);
    }
    pos.needsUpdate=true;
  };
}

export function change(scene,bunny,stag,reduced) {
  const uniforms={uOrigin:{value:new Vector3()},uFacing:{value:new Vector3()},uChange:{value:0}};
  seam(bunny,true,uniforms);seam(stag,false,uniforms);
  const map=glowMap();
  const light={blending:AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false};
  const flare=new Sprite(new SpriteMaterial({...light,map,color:0xffb051}));
  scene.add(flare);
  const silk=new MeshBasicMaterial({...light,vertexColors:true,side:DoubleSide});
  const veils=[-1,1].map(s=>veil(scene,s,silk));
  const random=Rand(126), n=reduced?62:420;
  const particles=Array.from({length:n},()=>({
    start:random.range(.02,.92),angle:random()*TAU,r:random.range(.35,2.65),
    speed:random.range(.5,3.8),lift:random.range(-.5,2.6)
  }));
  const geo=new BufferGeometry(), pos=new Float32BufferAttribute(new Float32Array(n*3),3);
  const color=new Float32BufferAttribute(new Float32Array(n*3),3);
  geo.setAttribute('position',pos);geo.setAttribute('color',color);
  const motes=new Points(geo,new PointsMaterial({...light,vertexColors:true,map,size:.188}));
  motes.frustumCulled=false;
  scene.add(motes);
  const from=new Vector3(), path=new Vector3();
  return (x,y,z,yaw,age,shift)=>{
    uniforms.uOrigin.value.set(x,y,z);
    uniforms.uFacing.value.set(sin(yaw),0,cos(yaw));
    uniforms.uChange.value=shift;
    const glow=smooth(.03,.46,age)*smooth(1.09,.49,age);
    flare.visible=glow>0;
    flare.position.set(x,y+1.58,z);
    flare.scale.setScalar(4.4+3.6*glow);
    flare.material.opacity=glow*(reduced?.26:.59);
    if(age<=0) from.set(x,y,z);
    if(age>0 && age<1.18) path.set(x-from.x,0,z-from.z).divideScalar(Math.max(age,.08));
    silk.opacity=smooth(.1,.32,age)*smooth(1.36,.71,age)*(reduced?.3:.81);
    for(const paint of veils) paint(from,path,age);
    motes.visible=age>0 && age<2.8;
    if(!motes.visible)return;
    for(let i=0;i<n;i++){
      const p=particles[i], t=age-p.start;
      const a=p.angle+t*p.speed, r=p.r*(.45+t*1.14);
      const arc=p.start*1.1;
      pos.setXYZ(i,from.x+path.x*arc+cos(a)*r,
        from.y+.33+3.8*sin(arc*Math.PI*.89)+p.lift+p.speed*t-2.31*t*t,
        from.z+path.z*arc+sin(a)*r);
      const intensity=3.1*smooth(0,.1,t)*smooth(1.81,.16,t)*pow(.75+.25*cos(a*8),2);
      color.setXYZ(i,intensity,intensity*.67,intensity*(i%3?.18:.85));
    }
    pos.needsUpdate=color.needsUpdate=true;
  };
}
