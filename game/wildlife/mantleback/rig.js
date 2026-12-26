import {Bone,DoubleSide,Group,MathUtils,RepeatWrapping,Skeleton,SRGBColorSpace,Texture,TextureLoader} from 'three';
import {surface,v,smooth,lerp} from '../scavenger/surfaces.js';
import {Rand,wrapPi} from '../../../prototypes/valley-01/util.js';
import {anatomy,skull} from './anatomy.js';
import {garden,distantGarden} from './garden.js';
import {litter} from './litter.js';

const {sin,cos,hypot,min,max,PI}=Math;
const {clamp}=MathUtils;

function pigments() {
  const ready=[];
  function paint(url) {
    if(typeof document==='undefined') return null;
    const texture=new Texture(new ImageData(Uint8ClampedArray.of(209,209,209,255),1,1));
    texture.colorSpace=SRGBColorSpace;
    texture.wrapS=texture.wrapT=RepeatWrapping;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    ready.push(new TextureLoader().loadAsync(url.href).then(map=>{
      map.colorSpace=SRGBColorSpace;
      map.wrapS=map.wrapT=RepeatWrapping;
      map.anisotropy=4;
      texture.dispose();
      texture.copy(map);
    },()=>{}));
    return texture;
  }
  const hide=paint(new URL('./hide.webp',import.meta.url));
  const horn=paint(new URL('./scute.webp',import.meta.url));
  const earth=paint(new URL('./humus.webp',import.meta.url));
  const honey=paint(new URL('./honey.webp',import.meta.url));
  return {hide,horn,earth,honey,ready:Promise.all(ready)};
}

// Keep the foot pivots in world space while the heavy carapace rocks over
// them. Diagonal pairs alternate and each step has a fixed landing point.
// A running step reaches ahead to where the shoulder will be in mid stance,
// once per beat. In the surge both forefeet leap first, then the hind feet.
function plant(leg,joint,a,ctx,dt,down) {
  const c=cos(a.yaw),s=sin(a.yaw);
  const x=a.x+c*leg.x+s*leg.z,z=a.z+c*leg.z-s*leg.x;
  if(leg.x0===undefined) Object.assign(leg,{x0:x,z0:z,yaw:a.yaw,t:1});
  const leap=a.state==='lunge',running=a.roam && !down && (leap||a.pace>0);
  const swing=running?.9*a.step:.442;
  const due=running ? leg.beat!==a.beat && (leap?leg.front||a.age>.14:leg.pair===a.pair) :
    leg.pair===a.pair && !down &&
    (hypot(x-leg.x0,z-leg.z0)>.098 || Math.abs(wrapPi(a.yaw-leg.yaw))>.21);
  if(leg.t>=1 && due) Object.assign(leg,{t:0,x1:x,z1:z,next:a.yaw,beat:a.beat});
  if(running && leg.t<1) {
    const time=(1-leg.t)*swing+.55*a.step;
    const run=leap?a.lead:a.speed*time,next=a.yaw+a.spin*time;
    leg.x1=a.x+sin(a.course)*run+cos(next)*leg.x+sin(next)*leg.z;
    leg.z1=a.z+cos(a.course)*run+cos(next)*leg.z-sin(next)*leg.x;
    leg.next=next;
  }
  let lift=0,px=leg.x0,pz=leg.z0,yaw=leg.yaw;
  if(leg.t<1) {
    leg.t=min(1,leg.t+dt/swing);
    const k=smooth(0,1,leg.t);
    px=lerp(px,leg.x1,k);
    pz=lerp(pz,leg.z1,k);
    yaw+=k*wrapPi(leg.next-yaw);
    lift=sin(k*PI);
    if(leg.t===1) Object.assign(leg,{x0:px,z0:pz,yaw});
  }
  const dx=px-a.x,dz=pz-a.z;
  joint.position.set(c*dx-s*dz,-.004+ctx.height(px,pz)-a.floor+.143*lift*(1+.55*a.pace),c*dz+s*dx);
  joint.rotation.set(-.19*lift,wrapPi(yaw-a.yaw),-.117*lift*leg.side,'YXZ');
}

export function rig(ctx,site) {
  const light=ctx.quality==='phone',maps=pigments();
  const root=new Group(),model=new Group(),bones=[],bind=[];
  const bed=litter(site,light,maps.earth);
  root.add(bed.root,model);
  model.name='Mantleback';
  function bone(name,p,parent) {
    const b=new Bone();
    b.name=name;
    b.position.copy(p);
    if(parent!==undefined) b.position.sub(bind[parent]);
    (bones[parent]??model).add(b);
    bind.push(p);
    return bones.push(b)-1;
  }
  const body=bone('Carapace',v(0,.94,0));
  const head=bone('Skull',skull);
  const jaw=bone('Mandible',v(0,.57,1.98),head);
  const blink=bone('Eyelids',v(0,.803,2.259),head);
  const filter=bone('Leaf bundle',v(0,.52,2.528),head);
  const legs=[];
  for(const side of [-1,1]) for(const front of [true,false]) {
    const x=side*(front?.918:.946),z=front?.928:-1.109;
    const foot=bone(front?'Forefoot':'Hindfoot',v(x,0,z));
    legs.push({x,z,side,front,foot,pair:front?side:-side});
  }
  const parts={body,head,jaw,filter,blink,bone,legs,light,r:Rand(site.seed),
    horn:surface(true),hide:surface(true),eyes:surface(true),moss:surface(true),
    caps:surface(true),stems:surface(true),carry:surface(true)};
  anatomy(parts);
  const caps=garden(parts);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  function finish(key,name,roughness,map,bumpScale=0,extra={}) {
    const mesh=parts[key].build('Mantleback • '+name,{map,bumpMap:map,bumpScale,roughness,...extra},skeleton);
    mesh.boundingSphere.center.set(0,1,.48);
    mesh.boundingSphere.radius=3.32;
    mesh.castShadow=!light && ['horn','hide','caps'].includes(key);
    model.add(mesh);
    return mesh;
  }
  finish('horn','Layered horn',.58,maps.horn,.0096,{side:DoubleSide});
  finish('hide','Ochre scales',.61,maps.hide,.0087,{side:DoubleSide});
  finish('caps','Honey caps',.228,maps.honey,.0013,{side:DoubleSide});
  finish('moss','Bog moss',.94,maps.earth,.004,{side:DoubleSide});
  finish('stems','Gills and wood anemone',.72,maps.honey,.001,{side:DoubleSide});
  finish('carry','Windfall',.53,maps.horn,.002,{side:DoubleSide});
  finish('eyes','Amber',.19,null,0,{side:DoubleSide});
  const detail=model.children.filter(m=>m.isMesh);
  // Where animals are seen from afar, distant.js thins out these very meshes. Elsewhere one plain dome does.
  const whole=ctx.sight>1;
  let silhouette;
  if(!whole) {
    const far=parts.far=surface(true);
    const simple={...parts,distant:true,light:true,horn:far,hide:far,caps:far,stems:far};
    anatomy(simple);
    distantGarden(simple,caps);
    silhouette=finish('far','Distant garden',.68,maps.horn,0,{side:DoubleSide});
  }

  function reset() {
    for(const l of legs) l.x0=l.beat=undefined;
  }
  function pose(a,dt,d) {
    const {x,z,yaw,age,time,alarm,impact,side,pace,thud}=a;
    const c=cos(yaw),s=sin(yaw),floor=a.floor=ctx.height(x,z);
    model.position.set(x,floor,z);
    model.rotation.y=yaw;
    const down=a.state==='dead'?smooth(.02,.82,age):0;
    const charge=a.state==='windup'?smooth(.033,.624,age):0;
    const attack=a.state==='lunge',extend=attack?smooth(0,.244,age):0;
    const brace=charge+(attack?1-extend:0);
    const drive=attack?extend*(1-smooth(.286,.55,age)):0;
    const wake=1-down;
    const phase=time%5.66;
    const calm=(1-alarm)*wake;
    const lift=smooth(.437,1.89,phase)*(1-smooth(3.84,5.41,phase));
    const haul=calm*lift;
    const chew=sin(phase*10.4)*lift*calm;
    const step=sin(5.83*time)*calm;
    const breathe=wake*sin(time*1.94);
    // Full world only: rear up on noticing the player, pound along in
    // pursuit and sag with the head low while recovering from a shove.
    const rear=a.state==='notice'?smooth(0,.3,age)*(1-smooth(.6,.9,age)):0;
    const pant=a.roam&&a.state==='recover'?smooth(0,.3,age)*(1-smooth(.85,1.25,age)):0;
    const bound=pace*sin(a.stride),rock=bound*a.pair;
    const shake=charge*sin(age*34)+.8*rear*sin(age*27);
    const roll=step*.038+.132*impact*side+.024*shake-.118*down*side+.045*rock;
    const back=bones[body];
    const left=ctx.height(x-c,z+s),right=ctx.height(x+c,z-s);
    const fore=ctx.height(x+s,z+c),aft=ctx.height(x-s,z-c);
    back.position.set(.058*step+.093*impact*side,
      .94+.024*breathe+.054*haul-.161*brace+.071*drive-.313*down+
        .062*bound-.042*thud+.07*rear-.07*pant,
      .064*step-.122*brace+.136*drive-.131*impact+.05*pace);
    back.rotation.set(clamp((aft-fore)*.39,-.31,.31)+.071*brace-.092*drive-.053*haul+.047*down+
      .035*pace+.03*thud-.07*rear+.05*pant,
      .09*impact*side,clamp((right-left)*.39,-.31,.31)+roll);
    for(const l of legs) plant(l,bones[l.foot],a,ctx,dt,down);

    // Independent skull and jaw. The folded throat stretches between the
    // shell and skull. Sample ground under the lip, not under the animal.
    const tuck=.57*brace+.24*impact;
    const extension=skull.z+.081*sin(time*2.15)*calm-.091*haul-tuck+.581*drive-.28*down+
      .1*pace+.06*rear-.11*pant;
    const turn=a.turn+.079*chew+.118*impact*side+.21*down*side;
    const reach=extension+.405;
    const ground=ctx.height(x+sin(yaw+turn)*reach,z+cos(yaw+turn)*reach)-floor;
    const y=.412+.28*haul+.019*chew+.328*alarm+.075*brace+.162*drive+.078*impact+
      .26*rear-.2*pant+.05*bound-.05*thud;
    const skullBone=bones[head];
    skullBone.position.set(extension*sin(turn),ground+lerp(y,.276,down),extension*cos(turn));
    skullBone.rotation.set(.154*calm-.224*haul-.087*brace+.072*drive+.037*chew-
      .21*rear+.15*pant+.05*thud,turn,.069*sin(time*1.93)*wake+.13*impact*side-.25*side*down,'YXZ');
    bones[jaw].rotation.x=.075+.087*calm+.085*chew+.041*breathe+.267*drive+.113*down+
      .24*rear+pant*(.13+.06*sin(age*13));
    bones[blink].scale.y=max(.007,1-down-.966*smooth(.98,1,cos(time*1.48-2.37))-.64*impact);
    const wet=calm*smooth(.33,.86,phase)*(1-smooth(2.94,3.98,phase));
    bones[filter].scale.setScalar(max(.001,wet));
    bones[filter].rotation.set(.23*chew-.23*wet,.2*chew,.19*step);
    for(const [i,{id,size}] of caps.entries()) {
      const sway=sin(2.56*time+i)*.04*wake+.077*shake+.28*drive-.16*brace+.13*thud;
      bones[id].rotation.set(sway*size,-.004*i,(.49*impact*side+step*.059+down*side*.17+.12*rock)*size);
    }
    // The nest stays behind when its owner gives chase.
    const nest=a.nest??d,range=light?12:18,near=whole||d<range;
    for(const mesh of detail) mesh.visible=near;
    bed.detail(whole||nest<range);
    bed.root.visible=whole||nest<31;
    if(silhouette) silhouette.visible=!near;
    if(attack) skullBone.localToWorld(a.strike.set(0,-.038,.251));
    bones[caps[1].id].localToWorld(a.gills.set(0,.269,0));
    return floor+back.position.y;
  }
  return {root,pose,reset,ready:maps.ready};
}
