import * as T from 'three';
import { Geo, Rand, TAU, curve, sweep } from '../valley-01/util.js';
import { PATH } from '../valley-01/layout.js';
import { leafBlade, twig } from '../valley-01/foliage.js';
import { seam, x0 } from '../tree-portal-01/crossing.js';

const V=T.Vector3, up=new V(0,1,0);
const {sin,cos}=Math;

function mesh(parent,geometry,material) {
  const part=new T.Mesh(geometry,material);
  part.castShadow=part.receiveShadow=true;
  parent.add(part);
  return part;
}

// Keep the grove's relief maps, wind and backlighting. A second, smaller scale
// of bark and a wash of light through gaps in the canopy bring out the grain.
function daylight(material,key,detail='') {
  const out=material.clone();
  out.customProgramCacheKey=()=>key;
  out.onBeforeCompile=shader=>{
    material.onBeforeCompile(shader);
    shader.uniforms.oakGap={value:new T.Vector2(x0,seam)};
    shader.fragmentShader='uniform vec2 oakGap;\n'+shader.fragmentShader;
    // On the trunk the original planar moss projection runs almost
    // parallel to the bark. Use the curved surface coordinates here.
    shader.fragmentShader=shader.fragmentShader.replace('texture2D(uMoss, mu)','texture2D(uMoss,vUv0*vec2(1.,2.))');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 foot=vWP.xz-uSunDir.xz*vWP.y/uSunDir.y;
      vec4 gap=texture2D(uNoise,foot*.18+sin(uTime*.7)*.003);
      float spot=smoothstep(.525,.693,gap.r*.62+gap.b*.38+.15*(texture2D(uNoise,foot*.723).a-.5));
      float pool=1.-smoothstep(3.,7.,distance(foot,oakGap));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.69,.29)*spot*pool*.85;
      `+detail+`
      #include <opaque_fragment>`);
  };
  return out;
}

// Layered fans of bracket fungus. The rim turns back under the cap, from
// cream through amber to a dark russet where each shelf enters the bark.
function bracket(g,at,yaw,r,phase,cols) {
  const profile=[
    [0,.28,0x52200f],[.32,.26,0x8c3215],[.49,.21,0xc8501b],[.57,.19,0xe4721b],
    [.65,.17,0xa53b16],[.73,.14,0xe76513],[.86,.11,0xf39624],[.94,.09,0xffcb58],
    [1,.06,0xffecad],[.99,.008,0xffce73],[.79,-.062,0xefa145],[.34,-.16,0x993611],[0,-.25,0x410f08]
  ];
  const P=[],colors=[];
  for(const [q,b,tint] of profile) {
    for(let i=0;i<cols;i++) {
      const t=TAU*i/cols;
      const flutes=sin(t*5+phase)*.07+cos(t*13+1.4*phase)*.047+sin(t*21)*.03;
      const x=r*(q*cos(t)*(1+flutes)+.16),z=r*q*1.17*sin(t)*(1+flutes);
      P.push(at.x+x*cos(yaw)-z*sin(yaw),at.y+r*(b+q*(flutes*.76+.12*sin(t+phase))),
        at.z+z*cos(yaw)+x*sin(yaw));
      colors.push(new T.Color(tint).multiplyScalar((1+flutes)*(.75+.25*cos(t))).toArray());
    }
  }
  g.surface(profile.length,cols,P,true,(i,j)=>[j/cols,profile[i][0]],(i,j)=>[colors[i*cols+j%cols]]);
}

function caps(uNoise,frozen) {
  const material=new T.MeshLambertMaterial({vertexColors:true});
  material.customProgramCacheKey=()=>frozen?'bracket-frost':'bracket';
  material.onBeforeCompile=shader=>{
    shader.uniforms.grain=uNoise;
    shader.vertexShader='varying vec3 p; varying float rise;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\np=position; rise=normal.y;');
    shader.fragmentShader='varying vec3 p; varying float rise; uniform sampler2D grain;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec4 speck=texture2D(grain,p.xz*4.3+p.y*2.);
        diffuseColor.rgb*=.74+.51*speck.a;
        `+(frozen?`
          float snow=smoothstep(.1,.62,rise+speck.r*.44);
          diffuseColor.rgb=mix(diffuseColor.rgb*.47,vec3(.69,.85,.98)*(.75+.36*speck.g),snow);
        `:'')+`
        totalEmissiveRadiance+=diffuseColor.rgb*.071;`);
  };
  return material;
}

function treeGarden(tree,cx,height,R,light,ivy,fans) {
  // Probe the actual fluted surface. Varying the artwork detail changes
  // both the profile of the roots and the number of faces around the bole.
  const ray=new T.Raycaster(),dir=new V();
  function surface(a,h) {
    dir.set(cos(a),0,sin(a));
    const start=new V(cx,height(cx,seam)+h,seam).addScaledVector(dir,2.4);
    ray.set(start,dir.clone().negate());
    return ray.intersectObject(tree,false)[0]?.point;
  }
  const facing=cx<x0?0:Math.PI;
  for(const side of [-1,1]) {
    const center=facing+side*R.range(.79,1.19);
    const high=cx<x0?1.18:1.88;
    for(let k=0;k<(cx<x0?7:5);k++) {
      const a=center+R.gauss()*.23+.12*sin(k*1.25);
      const at=surface(a,high+.079*(k-3)+R.gauss()*.047);
      if(at) bracket(fans,at,a,R.range(.058,.155)*(k===3?1.48:1),R()*TAU,light?20:39);
    }
    for(const offset of [.31,1.46,2.18].slice(0,light?2:3)) {
      const pts=[],phase=R()*TAU;
      const top=R.range(2.65,4.2);
      for(let h=.11;h<top;h+=R.range(.078,.132)) {
        const a=facing+side*offset+.26*sin(h*1.67+phase)+.073*cos(h*4.1);
        const point=surface(a,h);
        if(!point) continue;
        const n=new V(cos(a),0,sin(a)), at=point.addScaledVector(n,.018);
        pts.push(at);
        for(const s of [-1,1]) {
          const L=R.range(.081,.21)*(1-.4*h/top);
          const leafDir=new V().crossVectors(n,up).multiplyScalar(s*R.range(.36,1.22));
          leafDir.addScaledVector(n,.37).y=-R.range(.54,.96);
          const tone=R();
          leafBlade(ivy,R.pick(['ivyA','ivyB']),at,leafDir,L,L*1.12,light?1:2,
            {face:n,fold:.11,wave:.04,droop:.035},u=>[[.14*u,tone,.62+.38*u,.18]]);
        }
      }
      if(pts.length>1) twig(ivy,pts,.014,.0025,4,()=>[[0,.44,.8,0]]);
    }
  }
}

export function dressOaks(forest,night,height,{quality,seed,uNoise}) {
  const ivy=new Geo({aFx:4}), fans=new Geo({color:3}), R=Rand(seed+183);
  const wood=forest.getObjectByName('grove-wood-near').material;
  const bark=daylight(wood,'grove-oaks',`
    vec4 fleck=texture2D(uBark,vUv0*vec2(5.,3.));
    outgoingLight*=.73+.53*fleck.a;
    outgoingLight+=vec3(.03,.022,.006)*mw*bm.r;
  `);
  const frost=wood.clone();
  frost.customProgramCacheKey=()=> 'snow-oaks';
  frost.onBeforeCompile=shader=>{
    wood.onBeforeCompile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('texture2D(uMoss, mu)','texture2D(uMoss,vUv0*vec2(1.,2.))')
      .replace('#include <opaque_fragment>',`
      vec4 rime=texture2D(uNoise,vUv0*vec2(.55,.93));
      float cover=smoothstep(.34,.81,bWN.y+.47*(bm.a-.5)+.69*(rime.r-.5)+mw*.16);
      outgoingLight=mix(outgoingLight*vec3(.63,.77,1.07),
        vec3(.17,.28,.46)*(.48+bm.r*.57+rime.g*.36)*max(.48,bWN.y),cover);
      #include <opaque_fragment>`);
  };
  // Only the two freestanding oaks are direct children. Their transforms
  // have already been applied and each copy follows its own bank.
  for(const parent of [forest,night]) {
    let side=-1;
    for(const tree of parent.children) {
      if(tree.material!==wood || tree.isInstancedMesh) continue;
      const {uv}=tree.geometry.attributes;
      for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*2,uv.getY(i)*1.58);
      tree.material=parent===forest?bark:frost;
      if(parent===forest) treeGarden(tree,x0+side*2.76,height,R,quality==='phone',ivy,fans);
      side=1;
    }
  }
  mesh(forest,ivy.build(),daylight(forest.getObjectByName('climbers').material,'oak-ivy'));
  const shells=fans.build();
  mesh(forest,shells,caps(uNoise,false));
  mesh(night,shells,caps(uNoise,true));
}

// Tight groups of wood anemones above the ferns, six cupped petals and a
// raised button of pollen. Warm centres pick up the colour of the fungus.
function anemone(g,R,x,y,z) {
  const h=R.range(.28,.65),r=R.range(.031,.061),a=R()*TAU;
  const tip=new V(x+cos(a)*h*.26,y+h,z+sin(a)*h*.26);
  sweep(g,[new V(x,y-.05,z),new V(x,y+h*.54,z),tip],t=>.004-t*.001,4,()=>[0,0],
    t=>[[.035+.13*t,.113+.14*t,.018]]);
  const phase=R()*TAU,tilt=R.range(.22,.91);
  for(let k=0;k<6;k++) {
    const b=phase+TAU*k/6, len=r*R.range(.83,1.14);
    const P=[];
    for(const [t,w] of [[0,.09],[.45,.36],[.81,.39],[1,.21]]) {
      for(const s of [-1,0,1]) {
        const dz=sin(b)*t+cos(b)*s*w,dx=cos(b)*t-sin(b)*s*w;
        const rise=t*t*.24+Math.abs(s)*.077+tilt*(dz*cos(a)+dx*sin(a));
        P.push(tip.x+len*dx,tip.y+len*rise,tip.z+len*dz);
      }
    }
    g.surface(4,3,P,false,()=>[0,0],(i,j)=>[[[.92,.31,.017],[1,.77,.29],[1,.94,.71],[1,.97,.88]][i]]);
  }
  sweep(g,[tip,tip.clone().addScaledVector(up,r*.18),tip.clone().addScaledVector(up,r*.27)],
    t=>r*.24*(1-t*t),6,()=>[0,0],()=>[[1,.46,.017]]);
}

export function dressBanks(forest,height,{quality,seed}) {
  const R=Rand(seed+217), light=quality==='phone';
  const leaves=new Geo({aFx:4}), flowers=new Geo({color:3}), path=curve(PATH);
  const ground=forest.getObjectByName('ground');
  ground.material=daylight(ground.material,'grove-path',`
    outgoingLight*=.79+.41*gEa.a;
    outgoingLight+=cG*pool*vec3(.15,.077,.032);`);
  for(const s of [-1,1]) {
    for(let k=0;k<15;k++) {
      const z=seam+R.range(-7,7),x=path(z)+s*R.range(.85,2.75);
      for(let i=0;i<(light?4:9);i++) {
        const u=x+R.gauss()*.24,v=z+R.gauss()*.32;
        anemone(flowers,R,u,height(u,v),v);
      }
    }
    for(let k=0;k<(light?90:180);k++) {
      const z=seam+R.range(-7,7),x=path(z)+s*(R()**.6)*1.42;
      const a=R()*TAU,L=R.range(.07,.17),tone=R(),dx=cos(a),dz=sin(a);
      const y=height(x,z), rise=(height(x+L*dx,z+L*dz)-y)/L;
      leafBlade(leaves,R.pick(['leaf1','leaf3','leaf3']),new V(x,y+.005,z),
        new V(dx,rise+.23,dz),L,.51*L,3,{droop:.25,fold:.17,wave:.13},
        t=>[[0,tone,.7+.3*t,.12]]);
    }
  }
  const litter=daylight(forest.getObjectByName('climbers').material,'fallen-oak',`
    outgoingLight=outgoingLight.g*mix(vec3(.9,.91,.32),vec3(4.,1.24,.23),vFx.x*1.53);
  `);
  mesh(forest,leaves.build(),litter);
  mesh(forest,flowers.build(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
}
