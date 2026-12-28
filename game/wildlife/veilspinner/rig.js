import {Bone, Group, Skeleton, MathUtils} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {v, surface, grain, smooth, TAU} from '../scavenger/surfaces.js';
import {carapace, legs} from './anatomy.js';
import {fans, cast, drawThreads} from './silk.js';
import {garden, contact} from './garden.js';

export function sculpt(root,ctx,site) {
  const phone=ctx.quality==='phone', high=ctx.quality==='high';
  const density=phone?.32:high?1.32:.81;
  const model=new Group(),bones=[];
  const [skin,fur,enamel]=['skin','fur','enamel'].map(part=>surface(true,'veilspinner '+part+ctx.quality));
  function joint(name,p=v(),parent=model) {
    const bone=new Bone();
    bone.name=name;
    bone.rest=p.clone();
    bone.position.copy(p);
    if(parent.isBone) bone.position.sub(parent.rest);
    parent.add(bone);
    bone.slot=bones.push(bone)-1;
    return bone;
  }
  const rig={phone,density,skin,fur,enamel,joint,random:Rand(1807)};
  const body=carapace(rig), walk=legs(rig), wings=fans(rig);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  const grainMap=grain(813,1.91);
  const hide=skin.build('Banded velvet and chitin',{
    color:0xfffaff,map:grainMap,bumpMap:grainMap,bumpScale:.00148,roughness:.48
  },skeleton);
  const hairs=fur.build('Silver-tipped setae',{color:0xfff4e3,roughness:.58},skeleton);
  const beads=enamel.build('Amber eyes and beads',{roughness:.13},skeleton);
  const web=wings.build(skeleton);
  hide.castShadow=!phone;
  web.renderOrder=2;
  for(const mesh of [hide,hairs,beads,web]) {
    mesh.boundingSphere.center.set(0,1.35,0);
    mesh.boundingSphere.radius=3.63;
    model.add(mesh);
  }
  model.name='Veilspinner';
  root.add(model);
  const water=garden(root,site,phone);
  const shade=contact(root,ctx);
  const net=cast(wings.map), reel=drawThreads(model,wings);
  root.add(net);
  const hub=wings.left.hub.clone().sub(wings.left.shoulder.rest), source=v();

  let cycle=0;
  return {net,pose(state,reset) {
    // Deform around the game's moving strike centre, leaving its timing,
    // target position and the trajectory of released silk untouched.
    const {x,z,y,yaw,down,charge,drive,pace=0,dt,time,sag=0}=state;
    const t=state.state==='spring'?MathUtils.clamp((state.age-.16)/.38,0,1):0;
    const air=4*t*(1-t);
    cycle=reset ? 0 : (cycle+dt*(1.65+.54*pace))%1;
    const running=smooth(.3,4,pace)*(1-air)*(1-down);
    const dx=Math.sin(yaw)*.54,dz=Math.cos(yaw)*.54;
    const bank=ctx.height(x+dz,z-dx)-ctx.height(x-dz,z+dx);
    const sway=.056*running*Math.sin(TAU*cycle)+MathUtils.clamp(bank,-.37,.37)*.48*(1-air);
    const breath=state.breath+sag*Math.sin(time*10)*(1-down);
    const a={...state,pace,sag,cycle,air,sway,breath,
      rise:state.rise+.39*air+.037*running*Math.cos(2*TAU*cycle)+.045*sag*breath};
    a.slope=MathUtils.clamp(ctx.height(x-dx,z-dz)-ctx.height(x+dx,z+dz),-.31,.31);
    model.position.set(x,y,z);
    model.rotation.y=yaw;
    body(a);
    const feet=walk(a,ctx,reset);
    wings.pose(a);
    reel(a);
    const range=Math.hypot(x-ctx.player.x,z-ctx.player.z)/(ctx.sight ?? 1);
    const near=range<(phone?7:12);
    hairs.visible=near;
    beads.visible=range<17;
    web.material.opacity=(1-.81*down)*(1-.23*sag);
    web.material.emissiveIntensity=.87+1.23*charge+.57*drive-.44*sag;
    shade(a,feet,range<16);
    wings.left.shoulder.localToWorld(source.copy(hub));
    water(source,a.time,near&&a.watering);
  }};
}
