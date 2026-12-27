import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { stag } from '../../game/wildlife/rimeantler/rig.js';
import { clamp, lerp, smooth, wrapPi } from '../valley-01/util.js';
import { rabbit } from './rabbit.js';
import { change } from './shift.js';

const {atan2,cos,sin,hypot,PI}=Math;
const home={x:-154,z:-548};
export const start={x:home.x-2.7,z:home.z+24,yaw:0,pitch:.126};
// A narrow walk through the bracken, with long gaps between trunks
// so the white coat can still be seen well beyond the forest detail limit.
export const meadow=[
  {...home,r:2.2,start},
  ...Array.from({length:9},(_,i)=>({x:home.x-.3*i,z:home.z+2.55*i,r:1.55})),
  ...Array.from({length:16},(_,i)=>({x:start.x,z:start.z+2.55*i,r:1.85})),
  ...Array.from({length:16},(_,i)=>({x:home.x-4-.51*i,z:home.z-3.1*i,r:2.1})),
  ...[2,5,8,11].map(d=>({x:home.x-d,z:home.z-3,r:2.2,start:{x:home.x-d-19,z:home.z-115}}))
];

const crouchTime=.38, flightTime=1.38;
const openingYaw=-1.11;
const bearing=(from,to)=>atan2(to.x-from.x,to.z-from.z);
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);

function contactShadow(scene,height){
  const geo=new PlaneGeometry(2.4,2.4,14,14).rotateX(-PI/2);
  const pos=geo.attributes.position;
  const shade=new Mesh(geo,new MeshBasicMaterial({color:0x100b1a,transparent:true,depthWrite:false}));
  shade.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=1.-smoothstep(.15,.5,length(vUv-.5));
      #include <opaque_fragment>
    `);
  };
  shade.material.defines={USE_UV:''};
  scene.add(shade);
  return (x,z,lift,weight)=>{
    shade.visible=weight>0;
    if(!shade.visible)return;
    const ground=height(x,z);
    shade.position.set(x,ground+.036,z);
    shade.material.opacity=.66*weight/(1+lift*1.4);
    for(let i=0;i<pos.count;i++)pos.setY(i,height(x+pos.getX(i),z+pos.getZ(i))-ground);
    pos.needsUpdate=true;
  };
}

// The gallop in the Rime Antler rig solves hooves against ground. Release
// those pins while airborne, then blend back into its stride on descent.
function leapBones(root) {
  const turn=new Quaternion(), axis=new Vector3(1,0,0);
  const legs=[];
  for(const s of ['L','R']) {
    const lead=s==='L'?1:-1;
    for(const [name,angle] of [
      ['Rear',.71+lead*.16],['RearUpper',.15],['RearLower',-.46],['RearFoot',.86],
      ['Fore',-.73+lead*.22],['ForeUpper',-.23],['ForeLower',1.06],['ForeFoot',.86]
    ]) legs.push({bone:root.getObjectByName(name+s),angle});
  }
  return (weight)=>{
    if(!weight)return;
    for(const {bone,angle} of legs) bone.quaternion.slerp(turn.setFromAxisAngle(axis,angle),weight);
  };
}

function chime(forest) {
  if(!forest.ctx || forest.muted)return;
  forest.sound(false,0,0,.72,450,3490,.22);
  for(const [i,pitch] of [392,587,784,1175,1568].entries())
    forest.sound(true,-.23+.085*i,.045*i,1.65,pitch*.98,pitch,.051-.005*i);
}

export async function apparition({scene,player,world,forest,reduced,quality}) {
  const {height}=world;
  // Run the existing leg solver in stag metres. A two-metre stride in its
  // coordinate system covers four metres here, including changes in height.
  const giant=new Group();
  giant.scale.setScalar(2);
  const deer=stag({player,quality,sight:Infinity},(x,z)=>height(2*x,2*z)/2);
  await deer.ready;
  giant.add(deer.body);scene.add(giant);
  const legs=leapBones(deer.body);
  const skin=deer.body.children.find(o=>o.material?.name==='Rime');
  const crown=deer.body.children.find(o=>o.material?.name==='Mineral');
  const pins=deer.body.children.find(o=>o.material?.isMeshBasicMaterial);
  const bunny=rabbit(skin.material.map);
  scene.add(bunny.root);
  const veil=change(scene,bunny.root,giant,reduced);
  const shade=contactShadow(scene,height);
  const pearl=new Color(0xffedc4), ice=new Color(0x86babc);
  const colors=crown.geometry.attributes.color;
  const tint=new Color();
  for(let i=0;i<colors.count;i++){
    const t=smooth(1.63,2.43,crown.geometry.attributes.position.getY(i));
    tint.copy(ice).lerp(pearl,t).multiplyScalar(.57+.82*colors.getY(i));
    colors.setXYZ(i,tint.r,tint.g,tint.b);
  }
  const motion={impact:0,drive:0,chew:0,down:0,side:1};
  const point={};
  let time,departed,age,initial,yaw,away,sign,nextBeat,speed,phase,lift,shift;

  function reset(form){
    time=0; departed=false; age=0; nextBeat=0;
    initial=form; yaw=openingYaw;speed=0;
    Object.assign(point,home);
    step(0,true);
  }
  function step(dt,resetting=false) {
    time+=dt;
    const isRabbit=initial==='rabbit';
    const gap=distance(point,player);
    if(!departed && gap<14.4) {
      departed=true;
      away=bearing(player,point);
      if(Math.abs(away)>PI-.25)away=-PI;
      sign=wrapPi(openingYaw-away)>0?1:-1;
      age=isRabbit?-crouchTime:-.29;
    }
    const before=age;
    if(departed) age+=dt;
    const air=isRabbit?clamp(age/flightTime,0,1):1;
    const run=age-(isRabbit?flightTime:0);
    lift=air*(1-air)*8.8;
    shift=isRabbit?smooth(.22,.62,air):1;
    phase=!departed?'watching':age<0?'crouching':run>=0?'galloping':shift===0?'leaping':shift<1?'changing':'descending';
    const windup=departed?smooth(-.32,0,age)*smooth(.28,0,age):0;
    const aware=smooth(21,13,gap);
    if(departed){
      const bend=isRabbit?1.41-1.25*smooth(.67,1.39,age):1.23-1.07*smooth(.04,1.1,age);
      const turn=wrapPi(away+sign*bend-openingYaw);
      yaw=openingYaw+turn*smooth(isRabbit?-.31:-.29,isRabbit?.19:.05,age);
      speed=age<=0?0:lerp(6.6,16.4,smooth(-.2,.46,run));
      const direction=isRabbit?yaw-.18*sign*smooth(1.25,.78,age):yaw;
      point.x+=sin(direction)*speed*dt;
      point.z+=cos(direction)*speed*dt;
      if(age>=0 && before<0){
        if(!reduced)world.shock(point.x,point.z,.52);
        if(isRabbit)chime(forest);
      }
      if(run>=nextBeat){
        nextBeat=run+.367;
        if(!reduced && run<.1)world.shock(point.x,point.z,1);
        if(forest.ctx && !forest.muted && gap<68) {
          const volume=.62*clamp(12/gap,0,1);
          forest.sound(false,0,0,.29,230,54,volume);
          forest.sound(false,-.16,.11,.21,325,91,volume*.76);
        }
      }
    }
    const {x,z}=point;
    const y=height(x,z)+lift;
    const eclipse=isRabbit&&!reduced?smooth(0,.64,age)*smooth(2.84,.96,age):0;
    world.look({exposure:.93-.48*eclipse});
    const glance=clamp(wrapPi(bearing(point,player)-yaw),-.88,.88);
    const look=(.42+.5*aware)*glance*(departed?smooth(.1,-.28,age):1);
    bunny.root.visible=shift<1;
    if(bunny.root.visible){
      bunny.root.position.set(x,y,z);
      bunny.root.rotation.y=yaw;
      bunny.pose(time,windup,smooth(0,.15,air),shift,look*.78);
    }
    giant.visible=shift>0;
    if(giant.visible){
      const landing=smooth(-.074,.039,run)*smooth(.29,.06,run);
      const stretch=smooth(.08,.38,air)*smooth(1,.74,air);
      const head=departed?smooth(-.29,.21,age):0;
      Object.assign(motion,{x:x/2,z:z/2,yaw,time,look,
        neck:lerp(-.71-.15*aware,-.36,head)+.042*sin(3*time)+.27*landing,
        pitch:.08+.052*cos(2*time)-.23*stretch+.09*landing,
        roll:.06*sin(2*time),brace:windup+landing,drive:.27*head});
      deer.pose(motion,dt,resetting);
      deer.body.position.y+=lift/2;
      deer.body.scale.setScalar(lerp(.49,1,smooth(.275,.785,air)));
      legs(stretch);
      pins.visible=!stretch;
      crown.material.emissive.set(0x71edff).multiplyScalar(.14+3.1*stretch);
      skin.material.emissive.set(0xd0faff).multiplyScalar(.09+.46*stretch);
    }
    shade(x,z,lift,isRabbit?smooth(.93,.68,air):0);
    veil(x,y,z,yaw,isRabbit?age:0,shift);
  }
  return {reset,step,state:()=>({initial,phase,...point,speed,gap:distance(player,point),age,lift,shift})};
}
