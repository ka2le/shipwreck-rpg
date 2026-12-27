import {Mesh,MeshStandardMaterial,Vector3} from 'three';
import {Geo,Rand,clamp} from '../../../prototypes/valley-01/util.js';
import {form,paint} from './surface.js';

const {sin,cos,hypot,max,PI}=Math;
const gravity=17.8,speed=5.5;
// In the Full world.
export const pace=16.5;
const forward=new Vector3(0,0,1);

function cinder() {
  const geo=new Geo({color:3});
  const rand=Rand(1975);
  for(let i=0;i<10;i++){
    const a=rand()*2*PI,r=i?rand.range(.008,.028):.116;
    const reach=i?rand.range(.09,.27):0;
    const distance=i?rand.range(.26,.64):.429;
    form(geo,i?5:12,i?5:12,(t,b)=>{
      const size=r*sin(PI*t**1.54);
      const h=reach*(1-t);
      return [cos(a)*h-sin(b)*size,sin(a)*h+cos(b)*size,.107-(1-t)*distance,
        paint(0xb13604,0xffd25a,t*t)];
    });
  }
  return new Mesh(geo.build(),new MeshStandardMaterial({
    vertexColors:true,emissive:0xff6411,emissiveIntensity:1.75,roughness:.36
  }));
}

export function ember(ctx,target,damage=27) {
  const bolt=cinder(),p=bolt.position,v=new Vector3(),old=new Vector3(),axis=new Vector3();
  const origin=new Vector3();
  let active=false,age=0;
  function launch(mouth,aim){
    p.copy(mouth);
    origin.copy(mouth);
    const x=aim.x-p.x,z=aim.z-p.z;
    const t=max(.17,hypot(x,z)/(ctx.fullWorld?pace:speed));
    v.set(x/t,clamp((aim.y-p.y)/t+.5*gravity*t,-3.6,ctx.fullWorld?9:6),z/t);
    bolt.quaternion.setFromUnitVectors(forward,axis.copy(v).normalize());
    active=bolt.visible=true;
    age=0;
  }
  function stop(){
    active=bolt.visible=false;
  }
  function update(dt) {
    if(!active)return;
    const player=ctx.player;
    age+=dt;
    old.copy(p);
    p.addScaledVector(v,dt);
    p.y-=.5*gravity*dt*dt;
    v.y-=gravity*dt;
    bolt.quaternion.setFromUnitVectors(forward,axis.copy(v).normalize());
    const dx=p.x-old.x,dz=p.z-old.z;
    const u=clamp(((player.x-old.x)*dx+(player.z-old.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const x=old.x+u*dx,z=old.z+u*dz,y=old.y+u*(p.y-old.y);
    // Sweep the visible core against the walker's vertical capsule. Keep
    // the launch point as the source of the push, even on a grazing hit.
    if(!ctx.clearPath(origin.x,origin.z,p.x,p.z) || p.y<=ctx.height(p.x,p.z)+.095 || age>1.3) stop();
    else if(hypot(player.x-x,player.z-z)<(ctx.fullWorld?.52:.386) && y>player.y-1.68 && y<player.y+.136){
      stop();
      return ctx.hurt({source:target,kind:'ember',x:origin.x,z:origin.z,damage,knockback:4.7});
    }
  }
  return {bolt,launch,update,stop,get active(){return active;}};
}
