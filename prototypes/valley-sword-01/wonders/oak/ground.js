import { Matrix4, Vector3 } from 'three';
import { Rand, smooth } from '../../../valley-01/util.js';
import { windfalls } from '../../../season-tree-03/windfalls.js';

// Break up the bright rim where melting drifts meet the moss. Sample the
// same field on each patch so neighbouring piles run together.
function melt(material,noise) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.uNoise=noise;
    const vary='varying vec3 vCrust;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCrust=vec3((instanceMatrix*vec4(position,1.)).xz,position.y);
    `);
    shader.fragmentShader=vary+'uniform sampler2D uNoise;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float grit=texture2D(uNoise,vCrust.xy*4.2).a;
        float depth=vCrust.z+.95*texture2D(uNoise,vCrust.xy*2.).b+.48*grit;
        if(depth<.93) discard;
        vec3 ice=mix(vec3(.29,.50,.66),vec3(.94,.98,1.),smoothstep(.93,1.66,depth));
        diffuseColor.rgb*=ice*(.73+.37*grit);
      `);
  };
}

// The study lays the windfalls in clumps in the hollows. Let the apples
// reach those same spots from the nearest branch, with a little rebound.
function dropPaths(apples,shade,tree,spurs) {
  const rand=Rand(933);
  const from=spurs.map(p=>p.clone().multiply(tree.scale).setY(p.y*tree.scale.y+tree.position.y-.18));
  const paths=[];
  for(let i=0;i<apples.count;i++) {
    const rest=new Matrix4(), shadow=new Matrix4();
    apples.getMatrixAt(i,rest);
    shade.getMatrixAt(i,shadow);
    const end=new Vector3().setFromMatrixPosition(rest);
    let best=Infinity, start;
    for(const p of from) {
      const d=(p.x-end.x)**2+(p.z-end.z)**2;
      if(d<best && p.y>end.y+.3) {start=p;best=d;}
    }
    const duration=Math.sqrt(2*(start.y-end.y)/13);
    paths.push({start,end,rest,shadow,duration,delay:rand()*.45+i*.034});
  }
  return paths;
}

export function ground(group,ctx,root,tree,spurs,atlas,season) {
  const {world,quality,forest,player}=ctx;
  const settle=windfalls(group,world,root,atlas,season,quality);
  const patch=group.getObjectByName('windfalls');
  melt(patch.getObjectByName('drifts').material,ctx.shared.uNoise);
  const apples=patch.getObjectByName('fallen-apples'), shade=patch.getObjectByName('windfall-shadows');
  const petals=patch.getObjectByName('petals'), leaves=patch.getObjectByName('fallen-oak-leaves');
  const paths=dropPaths(apples,shade,tree,spurs);
  // Counts change over a walk. Keep the whole arc inside the culling sphere.
  apples.boundingSphere.radius+=tree.scale.y*9;
  const point=new Vector3(), turn=new Matrix4(), pose=new Matrix4();
  let age=0,lastSound=0,previous=0,falling=0;
  function step(dt,distance,fresh=false) {
    if(fresh) { age=previous=falling=lastSound=0; }
    settle(dt,player.debugFlight?Infinity:distance,fresh);
    if(player.debugFlight) patch.visible=distance<39;
    age+=dt;
    if(!apples.count) { previous=falling=0; return; }
    if(!falling && apples.count===previous) return;
    falling=0;
    shade.count=0;
    for(let i=0;i<apples.count;i++) {
      const path=paths[i], {start,end,rest,duration,delay}=path;
      if(i>=previous) path.release=age+delay;
      const t=age-path.release;
      if(t>=duration+.32 || distance>=39) {
        apples.setMatrixAt(i,rest);
        shade.setMatrixAt(shade.count++,path.shadow);
        continue;
      }
      falling++;
      const u=Math.max(0,Math.min(1,t/duration));
      const bounce=Math.max(0,(t-duration)/.32);
      point.lerpVectors(start,end,u);
      point.y=start.y+(end.y-start.y)*u*u+.15*4*bounce*(1-bounce);
      pose.copy(rest).multiply(turn.makeRotationZ((1-u)*2.8)).setPosition(point);
      apples.setMatrixAt(i,pose);
      if(t>=duration && t-dt<duration && age>lastSound+.23 && forest.ctx && !forest.muted) {
        const x=root.x+end.x-player.x,z=root.z+end.z-player.z,d=Math.hypot(x,z);
        if(d>15) continue;
        const pan=(x*Math.cos(player.yaw)-z*Math.sin(player.yaw))/Math.max(.5,d);
        forest.sound(false,pan,0,.2,480,118,.34*smooth(16,1,d));
        lastSound=age;
      }
    }
    previous=apples.count;
    apples.instanceMatrix.needsUpdate=true;
    shade.instanceMatrix.needsUpdate=true;
  }
  return {
    step,
    state:()=>({petals:petals.count,apples:apples.count-falling,falling,leaves:leaves.count})
  };
}
