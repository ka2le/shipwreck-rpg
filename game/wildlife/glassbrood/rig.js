import {
  Bone,DoubleSide,Group,MathUtils,RepeatWrapping,Skeleton,SRGBColorSpace,Texture,Vector2
} from 'three';
import {picture} from '../pictures.js';
import {surface,v,smooth} from '../scavenger/surfaces.js';
import {Rand,wrapPi,lerp} from '../../../prototypes/valley-01/util.js';
import {sculpt,shoulder,mouth} from './body.js';
import {clutch} from './clutch.js';
import {resting,spring} from './spring.js';

const {sin,cos,max,min,PI,abs,hypot}=Math;
const {clamp}=MathUtils;

function textures() {
  const ready=[];
  function load(url,colour=true) {
    if(typeof document==='undefined') return null;
    const map=new Texture();
    ready.push(picture(url,{onto:map}));
    if(colour) map.colorSpace=SRGBColorSpace;
    map.wrapS=map.wrapT=RepeatWrapping;
    map.anisotropy=4;
    return map;
  }
  const hide=load(new URL('./skin.webp',import.meta.url));
  const glands=load(new URL('./glands.webp',import.meta.url),false);
  const mineral=load(new URL('./travertine.webp',import.meta.url));
  const vessels=load(new URL('./vessels.webp',import.meta.url),false);
  return {hide,glands,mineral,vessels,ready:Promise.all(ready)};
}

// While pivoting, alternately lift diagonal pairs. Once placed, each
// palm stays anchored through the recoil and the next intake of breath.
// ox and oz are where the body stood when the palm came down.
function step(f,bones,bank,a,dt,down){
  const {foot,elbow,x,z,side,front}=f,{yaw,floor}=a;
  const error=wrapPi(a.land-f.angle),gone=hypot(a.x-f.ox,a.z-f.oz);
  if(!down && f.phase===1 && f.pair===a.pair && (abs(error)>.067 || gone>.07)){
    Object.assign(f,{phase:0,arc:error,px:f.ox,pz:f.oz});
  }
  let lift=0,turn=f.angle;
  if(f.phase<1) {
    f.phase=min(1,f.phase+dt/.144);
    const k=smooth(0,1,f.phase);
    turn+=k*f.arc;
    lift=sin(k*PI);
    f.ox=lerp(f.px,a.x+.08*a.vx,k);
    f.oz=lerp(f.pz,a.z+.08*a.vz,k);
    if(f.phase===1) f.angle=turn;
  }
  const delta=wrapPi(turn-yaw),s=sin(turn),c=cos(turn);
  const y=bank.floor(f.ox+c*x+s*z,f.oz+c*z-s*x)-floor;
  const dx=f.ox-a.x,dz=f.oz-a.z,across=cos(yaw)*dx-sin(yaw)*dz,ahead=sin(yaw)*dx+cos(yaw)*dz;
  const palm=bones[foot];
  palm.position.set(cos(delta)*x+sin(delta)*z+across,y+.115*lift+.002,cos(delta)*z-sin(delta)*x+ahead);
  palm.rotation.set(-lift*.22,delta,-side*lift*.11,'YXZ');
  const hinge=bones[elbow];
  hinge.rotation.y=delta*.39;
  hinge.position.set(.695*side+.31*(palm.position.x-x)+side*.054*down,
    .346+y*.71+.064*lift-.164*down,(front?.31:-.411)+.49*(palm.position.z-z));
}

export function rig(ctx,site) {
  const root=new Group(),model=new Group(),bones=[],bind=[],maps=textures();
  const phone=ctx.quality==='phone',bank=spring(ctx,site,maps.mineral);
  model.name='Glassbrood';
  root.add(bank.root,model);
  function bone(name,p,parent) {
    const b=new Bone();
    b.name=name;
    b.position.copy(p);
    if(parent!==undefined) b.position.sub(bind[parent]);
    (bones[parent]??model).add(b);
    bind.push(p);
    return bones.push(b)-1;
  }
  const back=bone('Spine',v(0,.51,0)),head=bone('Skull',shoulder);
  const jaw=bone('Jaw',v(0,.419,1.052),head),blink=bone('Lids',v(0,.567,1.271),head);
  const gullet=bone('Pouch',v(0,.448,.985),head);
  const drips=[bone('Chin droplet',v(-.103,.315,1.36),jaw),bone('Cheek droplet',v(.161,.329,1.24),jaw)];
  const tail=bone('Sacrum',v(0,.362,-1.03),back);
  const tip=bone('Fin',v(.121,.152,-1.84),tail);
  const feet=[];
  for(const side of [-1,1]) for(const front of [true,false]){
    const x=side*.805,z=front?.644:-.67;
    const foot=bone(front?'Forefoot':'Hindfoot',v(x,0,z));
    const elbow=bone(front?'Elbow':'Knee',v(.695*side,.346,front?.31:-.411));
    feet.push({x,z,side,front,foot,elbow,pair:front?side:-side});
  }
  const palms=feet.map(f=>bones[f.foot]);
  const parts={back,head,jaw,blink,tail,tip,gullet,drips,feet,bones,bind,bone,phone,high:ctx.quality==='high',
    r:Rand(site.seed),hide:surface(true),enamel:surface(true)};
  sculpt(parts);
  const {cluster,young}=clutch(parts,ctx,maps.vessels);
  const far=surface(true),simple={...parts,hide:far,far:true};
  sculpt(simple);
  clutch(simple);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  function assemble(batch,name,pbr) {
    const mesh=batch.build('Glassbrood • '+name,{side:DoubleSide,...pbr},skeleton);
    mesh.boundingSphere.radius=3;
    model.add(mesh);
    return mesh;
  }
  const adult=assemble(parts.hide,'Verrucose skin',{
    map:maps.hide,normalMap:maps.glands,normalScale:new Vector2(.89,.89),roughness:.347
  });
  adult.castShadow=!phone;
  const detail=assemble(parts.enamel,'Eyes and larvae',{roughness:.276});
  const distant=assemble(far,'Distant skin',{roughness:.471});

  function reset(){
    for(const f of feet) Object.assign(f,{angle:site.yaw+resting,phase:1,ox:site.x,oz:site.z});
  }
  function pose(a,dt,d) {
    const {time,yaw,age,charge,alarm,snap,impact,side}=a;
    const s=sin(yaw),c=cos(yaw);
    const down=a.state==='dead'?smooth(0,.756,age):0,life=1-down;
    const calm=life*(1-alarm),breathe=sin(time*2.75)*life;
    const floor=a.floor=bank.floor(a.x,a.z);
    const ground=(x,z)=>bank.floor(a.x+c*x+s*z,a.z+c*z-s*x)-floor;
    model.position.set(a.x,floor,a.z);
    model.rotation.y=yaw;
    const pitch=clamp((ground(0,-.8)-ground(0,.8))*.57,-.3,.3);
    const roll=clamp((ground(.75,0)-ground(-.75,0))*.61,-.3,.3);
    const spine=bones[back],wobble=sin(time*36)*charge;
    spine.position.set(.083*impact*side+.054*down*side,.51+.019*breathe+.047*alarm-.09*charge-.177*down,
      .039*calm*sin(time*1.6)-.085*charge+.036*snap-.112*impact);
    spine.rotation.set(pitch-.07*alarm+.075*charge-.061*snap+.087*down,
      .092*impact*side,roll+.018*breathe+.01*wobble+.191*impact*side-.393*side*down);
    spine.scale.x=1+.026*breathe;
    const tailPitch=clamp(ground(0,-2)-ground(0,-1)-pitch,-.167,.167);
    bones[tail].rotation.set(tailPitch+.029*alarm-.055*down,
      .155*sin(time*1.77)*life+.14*impact*side,-.17*roll);
    bones[tip].rotation.set(-.062,.32*sin(time*1.77-.92)*life,0);
    for(const f of feet) step(f,bones,bank,a,dt,down);
    const egg=bank.update(time,a.offset,a.roll,d,a,palms);
    const skull=bones[head],x=calm*a.offset*.462+.074*impact*side+.079*down*side;
    const reach=1+calm*a.roll-.148*charge-.122*alarm+.15*snap-.143*impact-.07*down;
    const tilt=.403*calm-.127*alarm-.19*charge-.121*snap+.126*down+.019*breathe;
    const turn=a.turn*life+a.offset*.943*calm+.157*impact*side+.286*down*side;
    const height=ground(x+.45*sin(turn),reach+.45*cos(turn));
    skull.position.set(x+.29*sin(turn),height+.508+.239*alarm+.051*charge+.054*snap-.194*down
      +.027*calm*sin(time*2.14)+.008*wobble+.062*impact,reach);
    skull.rotation.set(tilt,turn,.043*breathe+.112*side*impact-.34*side*down,'YXZ');
    bones[jaw].rotation.x=.023+.023*breathe+.087*charge+.546*snap+.197*impact+.167*down;
    bones[gullet].scale.set(.79+.813*charge,.68+1.62*charge,.823+.823*charge);
    for(const [i,id] of drips.entries()){
      const t=(time*(.681+.118*i)+.35+.43*i)%1;
      const drop=bones[id],drain=smooth(.79,.98,t);
      drop.position.copy(bind[id]).sub(bind[jaw]);
      drop.position.y-=.245*drain;
      drop.rotation.x=-tilt;
      drop.scale.setScalar(max(.001,calm*smooth(0,.61,t)*(1-smooth(.94,1,t))));
      drop.scale.y*=1+.59*sin(5*t);
    }
    bones[blink].scale.y=max(.017,life-.982*smooth(.969,1,cos(time*1.518-2.79))-.814*impact-.463*snap);
    for(const [i,id] of young.entries()) {
      bones[id].rotation.set(.059*sin(time*2.62+i)+.081*snap,.239*sin(time*1.87+i*2.03),.17*sin(time*1.62+i));
    }
    const near=ctx.sight>1 || d<(phone?11:16);
    adult.visible=detail.visible=cluster.visible=near;
    distant.visible=!near;
    skull.localToWorld(a.muzzle.copy(mouth).sub(shoulder));
    a.egg.copy(egg);
    return floor+spine.position.y;
  }
  // The host releases ordinary material maps. This one lives inside a
  // shader uniform and would otherwise outlive the encounter.
  return {root,pose,reset,ready:maps.ready,dispose:()=>maps.vessels?.dispose()};
}
