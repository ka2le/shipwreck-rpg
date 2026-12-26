import {Group, BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3, Quaternion} from 'three';
import {clamp,lerp,smooth} from '../../../prototypes/valley-01/util.js';
import {dishes} from './water.js';

const {sin,cos,hypot,sqrt,max,min,PI} = Math;
const v = (x,y,z) => new Vector3(x,y,z);
const sides = [[-1,'R'],[1,'L']];

// Split the stance and swing. A planted hoof keeps a fixed world point
// while the torso passes over it. Predict the next foothold from the motion
// at that shoulder, including displacement due to a turn.
function leg(bones,name,key,s) {
  const upper = bones[name+key], lower = bones[name+'Knee'+key], toe = bones[name+'Hoof'+key];
  const fore = name==='Fore', bend = fore ? 1 : -1;
  const shin = toe.position.clone(), thigh = lower.position.clone();
  const first = thigh.length(), second = shin.length();
  thigh.normalize();
  shin.normalize();
  const heel=v(), last=v(), start=v(), end=v(), step=v(), hip=v(), goal=v(), knee=v();
  const inverse = new Quaternion();
  let time, duration, firstFrame;

  function reset() {
    firstFrame = true;
    time = duration = 0;
  }
  function pose(a,dt,ground,plant,slot) {
    const {x,z,yaw,brace,drive,phase,down} = a;
    const c=cos(yaw), b=sin(yaw);
    const u=s*((fore ? .41 : .37)+(fore ? .084 : .048)*brace+.17*down);
    const w=fore ? .81+.124*brace : -.81-.068*brace;
    const gx=x+c*u+b*w, gz=z-b*u+c*w;
    if (firstFrame) {
      heel.set(gx,0,gz);
      last.copy(heel);
      firstFrame=false;
    }
    const offset=hypot(gx-heel.x,gz-heel.z);
    const swing=sin(phase+(s*bend>0 ? 0 : PI))>=0;
    if (time>=duration && ((swing && offset>.128) || offset>.294 || (drive<.23 && offset>.04))) {
      step.set(gx-last.x,0,gz-last.z).divideScalar(dt||1);
      duration=.21-.106*min(1,step.length()/4.6);
      time=0;
      start.copy(heel);
      step.multiplyScalar(duration*1.3).clampLength(0,a.state==='lunge' ? .57 : .21);
      end.set(gx,0,gz).add(step);
    }
    last.set(gx,0,gz);
    let lift=0, flex=0;
    if(time<duration) {
      time=min(duration,time+dt);
      const t=time/duration;
      heel.lerpVectors(start,end,smooth(0,1,t));
      lift=sin(PI*t)*(.085+.08*drive);
      flex=.48*sin(2*PI*t);
    }

    const paw=fore && s===-1;
    const scrape=paw ? a.sweep : 0;
    const localX=c*(heel.x-x)-b*(heel.z-z)-.092*scrape;
    const localZ=b*(heel.x-x)+c*(heel.z-z)+.36*scrape;
    const floor=ground(localX,localZ);
    const digLift=paw ? a.dig : 0;
    const height=lift*(1-down)+digLift*.25;
    flex+=digLift*.53;
    if (paw) {
      a.footX=x+c*localX+b*(localZ+.16);
      a.footZ=z-b*localX+c*(localZ+.16);
    }
    plant(slot,localX,floor,localZ+.082,1-smooth(.03,.24,height));

    // Two-link inverse kinematics. The hock and carpus face opposite ways.
    hip.copy(upper.position).applyMatrix4(upper.parent.matrix);
    goal.set(localX,floor+.14+height,localZ).sub(hip);
    const span=goal.length(), d=clamp(span,first-second+.014,first+second-.001);
    goal.normalize();
    const length=(first*first+d*d-second*second)/(2*d);
    knee.set(s*(.19+down),0,bend);
    knee.addScaledVector(goal,-knee.dot(goal)).normalize()
      .multiplyScalar(sqrt(max(0,first*first-length*length))).addScaledVector(goal,length);
    upper.quaternion.setFromUnitVectors(thigh,hip.copy(knee).normalize());
    lower.quaternion.setFromUnitVectors(shin,goal.multiplyScalar(d).sub(knee).normalize());
    // A little stretch along the limb on rough ground.
    lower.scale.y=max(1,(span-first)/second);
    toe.quaternion.copy(lower.quaternion).invert();
    toe.rotateX(flex+clamp((floor-ground(localX,localZ+.23))*4,-.33,.33));
    toe.rotateY(s*(.098+brace*.11+down*.25));
    lower.quaternion.premultiply(inverse.copy(upper.quaternion).invert());
    upper.quaternion.premultiply(inverse.copy(upper.parent.quaternion).invert());
  }
  return {reset,pose};
}

function shadows(model) {
  const xyz=[],rgba=[],index=[];
  for(let k=0;k<5;k++) for(let i=0;i<13;i++) {
    xyz.push(0,0,0);
    rgba.push(.012,.006,.003,i ? 0 : .74);
    const start=k*13;
    if(i) index.push(start,start+(i%12)+1,start+i);
  }
  const geo=new BufferGeometry();
  const pos=new Float32BufferAttribute(xyz,3);
  const colour=new Float32BufferAttribute(rgba,4);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',colour);
  geo.setIndex(index);
  const shade=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shade.frustumCulled=false;
  model.add(shade);
  return (slot,x,y,z,fade)=>{
    const start=slot*13;
    pos.setXYZ(start,x,y+.04,z);
    for(let i=1;i<=12;i++) {
      const t=i*PI/6;
      pos.setXYZ(start+i,x+cos(t)*(slot ? .36 : 1.24),y+.025,z+sin(t)*(slot ? .45 : 1.94));
    }
    colour.setW(start,fade*.84);
    pos.needsUpdate=colour.needsUpdate=true;
  };
}

export function rig(ctx,root) {
  // A logical skull also runs the contact tests in a headless walk.
  const body=ctx.cuphorn ?? new Group();
  const bones={};
  let shag, horn;
  body.traverse(o=>{
    if (o.isBone) bones[o.name]=o;
    if (o.material?.name==='Shag') shag=o;
    if (o.material?.name==='Mineral horn') horn=o.geometry;
  });
  const {Skull=new Group(),Loins,Withers,Brush,Tip,Forelock}=bones;
  if (!bones.Skull) body.add(Skull);
  root.add(body);
  const legs=Loins ? sides.flatMap(([s,key])=>['Fore','Hind'].map(name=>leg(bones,name,key,s))) : [];
  const plant=shadows(body);
  const eyes=sides.map(([s])=>v(.83,0,-s*.61).normalize());
  const face=new Group();
  face.position.set(0,-1.19,-.99);
  Skull.add(face);
  const water=horn && dishes(ctx,root,face,horn);
  // Overlapping sections follow each bowl, its taper and the bony bridge.
  const samples=[[0,1.25,1.34,.235]];
  for(const [s] of sides) samples.push([s*.31,1.29,1.21,.17],[s*.55,1.24,1.24,.185],
    [s*.91,1.225,1.33,.416],[s*1.176,1.24,1.33,.22]);
  const check=v();
  function contact(player) {
    return samples.some(([x,y,z,r])=>{
      check.set(x,y,z).applyMatrix4(face.matrixWorld);
      return check.y<player.y+r && check.y>player.y-1.6-r &&
        hypot(player.x-check.x,player.z-check.z)<r+.27;
    });
  }

  function pose(a,dt,close,coat=close) {
    const {x,z,yaw,time,age,state,pain,side,phase,work,drive,turn,brace,raise,thrust}=a;
    const down=a.down=state==='dead' ? smooth(.04,.84,age) : 0;
    const sway=drive*sin(phase), bounce=drive*sin(phase*2);
    const breathe=sin(time*2.39)*(1-down);
    const cycle=(time+.31)%6.68;
    const rake=cycle%1.46;
    const digs=cycle<2.92 ? work : 0;
    a.dig=digs*sin(PI*min(1,rake/.72))**2;
    a.sweep=digs*(smooth(.15,.64,rake)-smooth(.69,1.06,rake));
    a.kick=digs*smooth(.71,.99,rake)*(1-smooth(.99,1.37,rake));
    const drink=work*smooth(3,3.98,cycle)*(1-smooth(4.79,5.91,cycle));
    const tip=work*(.77+.23*sin(time*2.4))*(1-smooth(1.05,2.38,cycle));
    const settle=state==='recover' ? sin(PI*min(1,age/.56)) : 0;
    const c=cos(yaw),b=sin(yaw);
    const floor=ctx.height(x,z);
    const ground=(u,w)=>ctx.height(x+c*u+b*w,z-b*u+c*w)-floor;
    const front=ground(0,.61), rear=ground(0,-.7);
    const slope=clamp((rear-front)/1.31,-.34,.34);
    const lean=.029*sway+.059*a.dig-.035*turn;
    const lift=.021*breathe+.054*bounce-.16*brace-.102*drink+.046*raise-.05*settle;
    const lead=.084*thrust-.087*brace-.078*pain;
    body.position.set(x,floor,z);
    body.rotation.y=yaw;
    Skull.position.set(lean+.04*a.sweep+.16*down,1.19+ground(0,.99)+lift-.095*a.sweep
      -.16*drink+.076*raise+.069*thrust-.76*down,.99+lead+.089*thrust+.047*drink+.12*down);
    Skull.rotation.set(slope+.051*work+.091*tip+.225*drink-.17*raise+.211*brace-.225*thrust
      +.033*breathe-.215*pain+.05*settle-.173*down,
      -.23*work+.054*work*sin(time*1.87)+.12*turn+.13*side*pain+.22*down,
      -.155*tip+.065*work*sin(time*2.3-1.5)-.039*a.dig-.08*sway+.144*pain*side-.12*down,'YXZ');
    face.updateWorldMatrix(true,false);
    if (!Loins) {
      a.footX=x;
      a.footZ=z;
      return;
    }
    shag.visible=coat;
    Loins.position.set(-lean*.48,.98+rear+.012*breathe-.035*bounce-.064*brace-.505*down,
      -.61-.07*brace-.066*pain);
    Loins.rotation.set(slope-.026*bounce,-.052*sway-.04*turn,.047*sway-.22*down);
    Withers.position.set(lean,1.03+front+lift-.558*down,.49+lead);
    Withers.rotation.set(slope+.06*brace+.04*drink,.067*sway+.04*turn,
      -.084*sway-.103*pain*side-.045*a.dig-.26*down);
    Withers.scale.x=1+.016*breathe;
    Brush.rotation.set(.16+.075*breathe+.42*drive,0,.26*sin(time*2.63)+.28*turn);
    Tip.rotation.set(.083*sin(time*4.2),0,.41*sin(time*2.63-1.36));
    Forelock.rotation.set(.06*breathe-.21*pain+.16*thrust,0,.084*sin(time*3.1)-.13*turn);
    const blink=smooth(.981,1,cos(time*1.46+1.6+.26*sin(time*.8)));
    for(const [s,key] of sides) {
      bones['Lid'+key].quaternion.setFromAxisAngle(eyes[+(s>0)],1.02*max(blink,pain,down));
      bones['Nose'+key].scale.x=1+.09*breathe+.17*brace;
      bones['Ear'+key].rotation.set(.23*brace,s*.37*raise,
        s*(.08*sin(time*3+s)+.36*max(0,sin(time*2.1+s))**18));
    }
    Loins.updateMatrix();
    Withers.updateMatrix();
    plant(0,0,0,.04,.84);
    legs.forEach((limb,i)=>limb.pose(a,dt,ground,plant,i+1));
    water.update(a,dt,close);
  }
  return {pose,contact,get spilling(){return water?.spilling ?? false;},
    reset(){legs.forEach(l=>l.reset());water?.reset();}};
}
