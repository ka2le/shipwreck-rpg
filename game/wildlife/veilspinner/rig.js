import {Bone, Group, Skeleton, MathUtils} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {v, surface, grain} from '../scavenger/surfaces.js';
import {carapace, legs} from './anatomy.js';
import {fans, cast} from './silk.js';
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
  const hide=skin.build('Lilac velvet and chitin',{
    color:0xd9e1ff,map:grainMap,bumpMap:grainMap,bumpScale:.00148,roughness:.48
  },skeleton);
  const hairs=fur.build('Silver-tipped setae',{color:0xe1e6ff,roughness:.58},skeleton);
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
  const net=cast(wings.map);
  root.add(net);
  const hub=wings.left.hub.clone().sub(wings.left.shoulder.rest), source=v();

  return {net,pose(a,reset) {
    const {x,z,y,yaw,down,charge,drive}=a;
    const dx=Math.sin(yaw)*.54,dz=Math.cos(yaw)*.54;
    a.slope=MathUtils.clamp(ctx.height(x-dx,z-dz)-ctx.height(x+dx,z+dz),-.31,.31);
    model.position.set(x,y,z);
    model.rotation.y=yaw;
    body(a);
    walk(a,ctx,reset);
    wings.pose(a);
    const range=Math.hypot(x-ctx.player.x,z-ctx.player.z)/(ctx.sight ?? 1);
    const near=range<(phone?7:12);
    hairs.visible=near;
    beads.visible=range<17;
    web.material.opacity=(1-.81*down)*(.98-.15*charge);
    web.material.emissiveIntensity=.87+.69*charge+.33*drive;
    shade(x,z,near);
    wings.left.shoulder.localToWorld(source.copy(hub));
    water(source,a.time,near&&a.watering);
  }};
}
