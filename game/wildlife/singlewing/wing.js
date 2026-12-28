import {Bone, DoubleSide, Group, Matrix4, Skeleton, SkinnedMesh} from 'three';
import {surface, loft, v, dye, smooth, lerp} from '../scavenger/surfaces.js';

const {sin,cos,abs,PI}=Math;

// Shoulder, elbow and wrist. Digits II to V splay from the same knuckle.
// In the hanging animal the elbow closes, the thumb turns out and the long
// second finger crosses the breast. The short fifth one stays at the flank.
const root=[.11,.073,.065];
const spread={
  elbow:[.438,.214,-.155],wrist:[.802,.512,.289],
  fingers:[
    [[1.079,.54,.24],[1.408,.48,.127],[1.702,.335,-.074],[1.947,.064,-.336]],
    [[1.001,.438,.119],[1.215,.295,-.062],[1.394,.102,-.26],[1.499,-.146,-.513]],
    [[.887,.383,.082],[.957,.188,-.142],[.996,-.034,-.358],[.978,-.238,-.592]],
    [[.733,.358,.072],[.652,.155,-.173],[.583,-.047,-.374],[.524,-.232,-.543]],
    [[.617,.327,.055],[.448,.139,-.143],[.28,-.022,-.286],[.123,-.168,-.389]]
  ]
};
const wrapped={
  elbow:[.241,.057,-.132],wrist:[.198,-.105,.206],
  fingers:[
    [[.115,-.207,.182],[.036,-.236,.015],[.021,-.212,-.217],[.045,-.145,-.393]],
    [[.192,-.168,.155],[.118,-.209,-.009],[.074,-.197,-.236],[.093,-.126,-.425]],
    [[.223,-.106,.108],[.192,-.16,-.036],[.146,-.152,-.23],[.138,-.098,-.401]],
    [[.236,-.038,.108],[.232,-.037,-.073],[.196,-.06,-.239],[.165,-.035,-.353]],
    [[.208,.037,.086],[.215,.079,-.078],[.18,.042,-.251],[.129,-.006,-.321]]
  ]
};

function fan(skin,spar,light,fold) {
  const {wrist,elbow,fingers}=fold ? wrapped : spread;
  const rays=fingers.map(p=>loft([wrist,...p]));
  const arm=loft([wrist,elbow,root]);
  const flank=loft([root,[.156,.009,-.062],[.14,-.053,-.235],fingers[4][3]]);
  const around=t=>t<=.52 ? arm(t/.52) : flank((t-.52)/.48);
  const bone=dye(0x482729), knuckle=dye(0x854531), ivory=dye(0xf6d697);
  const ray=(i,t)=>v(...(i===5?around(t):rays[i](t)));

  for(let i=0;i<5;i++) {
    // The slack at each free edge hangs in a deep scallop. Taut ridges
    // radiate from the joints, with small puckers where they reach the hem.
    function panel(u,t) {
      const p=ray(i,t),q=ray(i+1,t),width=p.distanceTo(q);
      p.lerp(q,u);
      const arc=sin(PI*u), edge=t**7, seam=sin(u*PI*6+.86*sin(8*t+i*3));
      const ripple=sin(u*PI*12+sin(7*t+i)+3*t)+.46*seam;
      if(i<4) {
        const bite=(i===0?.37:.27)*arc**.74+.018*sin(19*u+i)+.009*sin(73*u);
        const d=edge*width*arc**.16*bite;
        p.y+=d*(fold?.07:.69);
        p.z+=d*(fold?.3:.8);
        p.x+=d*(fold?-.14:.07);
      }
      const fullness=width*arc*(.078+.016*ripple+.03*edge*seam);
      p.y+=fullness*(fold?-.8:.87);
      p.z-=fullness*.7;
      const light=.22+.78*arc**.48;
      const mark=t+.035*seam+.013*sin(23*u);
      const rim=smooth(.79,.94,mark),tip=smooth(.91,1,t);
      const c=dye(0x71546a).lerp(dye(0xffde80),light*smooth(.06,.68,t))
        .lerp(dye(0x5d4566),.85*rim)
        .lerp(dye(0xffd681),.91*tip)
        .multiplyScalar((.69+.38*light+.11*ripple+.11*cos(43*u+7*t))*(i===4?.65:1));
      return [p,c];
    }
    const n=light?12:17;
    skin.grid(n,light?16:24,panel,false,0,1,false);
    if(i===4) continue;
    spar.cord(5,n,u=>[panel(u,1)[0],.0032+.0021*cos(PI*u)**4,dye(0xb5754f)]);
    // The fine secondary veins branch off a digit rather than crossing it.
    for(let j=0;j<4;j++) {
      const from=.27+.14*j;
      const k=j%2 ? 1 : 0;
      spar.cord(3,8,t=>[panel(k+(1-k*2)*(.54+.072*sin(9*i+j))*t,
        from+.19*t+.011*sin(9*t+2*i))[0],.0029*(1-.88*t),dye(0x542a2f)]);
    }
  }

  for(let i=0;i<5;i++) {
    const radius=t=>(i===0?.021:.014)*(1-.83*t)*(1+.2*cos(t*4*PI)**12);
    spar.cord(light?6:8,28,t=>[ray(i,t),radius(t),
      bone.clone().lerp(knuckle,.2+.43*t+.22*cos(t*8*PI))]);
    for(let j=1;j<=3;j++) {
      const t=j/4,r=radius(t)*1.25;
      spar.oval(ray(i,t),r,r,r,knuckle,0,7,5);
    }
  }

  // A furred upper arm and lean radius frame a second, narrow membrane.
  skin.grid(7,18,(u,t)=>{
    const p=v(...arm(t)).lerp(v(...wrist).lerp(v(...root),t),u);
    p.y+=.028*sin(PI*t)*sin(PI*u);
    return [p,dye(0xc49366).multiplyScalar(.69+.26*cos(17*u+3*t))];
  },false,0,1,false);
  spar.cord(8,19,t=>[v(...wrist).lerp(v(...root),t),.014+.019*t*t,bone]);
  spar.cord(light?8:12,28,t=>{
    const r=.029+.014*cos(2*t*PI)**6+.046*smooth(.46,.81,t);
    const c=bone.clone().lerp(knuckle,.39+.32*cos(4*PI*t)).lerp(dye(0x733e29),smooth(.55,.9,t));
    return [v(...arm(t)),r,c];
  });
  const hook=loft([[0,0,0],[.008,.065,.044],[.011,.092,.073],[.027,.1,.11],[.054,.077,.135]]);
  spar.oval(v(...wrist),.047,.032,.039,bone,0,10,7);
  for(const side of [1,-1]) {
    spar.cord(5,15,t=>[v(...arm(t*.73)).add(v(.018*(1-t)*side,-.024,-.009)),
      .006*(1-.91*t),knuckle]);
  }
  spar.cord(7,15,t=>{
    const [x,y,z]=hook(t);
    return [v(...wrist).add(fold?v(x,-y,z):v(x,y,z)),.022*(1-t**1.8),
      bone.clone().lerp(ivory,smooth(.53,.96,t))];
  });
}

const pivots=[root,spread.elbow,spread.wrist,spread.fingers[0][1]];
function chain() {
  const links=[new Bone()];
  for(const [i,p] of pivots.entries()) {
    const bone=new Bone();
    bone.position.set(...p);
    if(i) bone.position.sub(v(...pivots[i-1]));
    links[i].add(bone);
    links.push(bone);
  }
  links[0].updateMatrixWorld(true);
  return links;
}

// The same indices, UVs and joints drive flight and the folded cloak.
// Save the second pose once, alongside the shared geometry for this flock.
const folds=new WeakMap();
function rigPart(mesh,key,membrane) {
  const g=mesh.geometry;
  if(!folds.has(g.index)) {
    const {position:p,skinIndex,skinWeight,uv}=g.attributes;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i);
      if(membrane) uv.setXY(i,x/2.06,(z+.74)/1.21);
      const span=x+.12*z;
      const b=span<.22?0:span<.5?1:span<.93?2:3;
      const start=[.093,.22,.5,.93][b],end=[.22,.5,.93,1.58][b];
      const k=smooth(start,end,span);
      skinIndex.setXYZW(i,b,b+1,0,0);
      skinWeight.setXYZW(i,1-k,k,0,0);
    }
    const {position,normal}=key.build('fold').geometry.attributes;
    folds.set(g.index,{position:[position],normal:[normal]});
  }
  g.morphAttributes=folds.get(g.index);
  mesh.updateMorphTargets();
  mesh.boundingSphere.center.set(.8,.19,0);
  mesh.boundingSphere.radius=1.94;
  mesh.castShadow=membrane;
}

export function wings(model,light,map,keep,color) {
  const links=chain(),rig=new Skeleton(links);
  const skin=surface(true,keep('web')),spar=surface(true,keep('hand'));
  const close=surface(),crease=surface();
  if(!skin.kept) {
    fan(skin,spar,light,false);
    fan(close,crease,light,true);
  }
  const web=skin.build('Singlewing • patagium',{
    color,map,bumpMap:map,bumpScale:.0019,emissiveMap:map,emissive:0x9f4e29,
    roughness:.64,side:DoubleSide,alphaTest:.31
  },rig);
  const hand=spar.build('Singlewing • hand',{roughness:.48},rig);
  rigPart(web,close,true);
  rigPart(hand,crease,false);

  function reflect(mesh,bones) {
    const twin=new SkinnedMesh(mesh.geometry,mesh.material);
    twin.bind(bones,new Matrix4());
    Object.assign(twin,{name:mesh.name,castShadow:mesh.castShadow,receiveShadow:true,boundingSphere:mesh.boundingSphere.clone()});
    return twin;
  }
  const other=chain(),mirror=new Skeleton(other,rig.boneInverses.map(m=>m.clone()));
  const pair=[[1,links,[hand,web]],[-1,other,[reflect(hand,mirror),reflect(web,mirror)]]].map(([side,bones,parts])=>{
    const arm=new Group();
    arm.scale.x=side;
    arm.add(bones[0],...parts);
    model.add(arm);
    return {side,bones,parts};
  });
  return (a,down)=>{
    const {phase,lift,brake,dive,bank,impact,tuck,hang=0,stir=0}=a;
    const drive=(1-.93*brake)*(1-.82*dive)*(1-down)*(1-tuck);
    for(const {side,bones,parts} of pair) {
      const fold=lerp(.19*dive+.21*tuck,.78,down);
      const closed=1-.079*stir-.016*(1+sin(a.time*2+side));
      const wrapped=lerp(fold,closed,smooth(.06,.68,hang));
      for(const part of parts) part.morphTargetInfluences[0]=wrapped;
      const open=1-hang;
      const stroke=(.47*sin(phase)*drive+.15*brake+lift-.23*impact-.1*side*bank)*(1-down);
      const sweep=a.sweep+.24*dive;
      bones[1].rotation.set(open*(.13*drive*cos(phase)-.26*brake+.24*dive),
        open*(sweep+.22*tuck)*(1-down),open*lerp(stroke,.96,tuck),'ZYX');
      bones[2].rotation.set(open*(.16*cos(phase-.6)*drive-.1*brake),
        open*(-.1-.08*bank*side+.14*tuck),open*(.13*sin(phase-.87)*drive-.28*dive));
      bones[3].rotation.set(open*(-.1*cos(phase-.9)*drive+.12*dive),
        open*(.26*dive+.17*tuck+.1*drive*sin(phase-.8)),
        open*(-.25*cos(phase-.3)*drive-.13*brake-.27*tuck-.07*side*bank));
      bones[4].rotation.z=open*(-.22*cos(phase-1.1)*drive-.12*brake-.1*impact);
    }
    web.material.emissiveIntensity=.24+.57*brake+.09*abs(bank);
  };
}
