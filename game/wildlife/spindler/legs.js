import {Matrix4} from 'three';
import {v,dye,smooth,TAU,lerp} from '../scavenger/surfaces.js';

const {sin,cos,hypot,sqrt,max,min,abs,PI}=Math;

// Hip, patella, ankle and claw in rest space. The first pair hook inwards
// at the strand while the hind pair reach far back around the silk gland.
const rows=[
  [[.216,.646,.44],[.688,.805,.887],[.62,.486,1.656],[.387,2.126]],
  [[.264,.631,.303],[.914,.948,.72],[1.14,.544,1.454],[1.181,1.806]],
  [[.302,.648,.16],[1.087,1.052,.496],[1.649,.649,.963],[1.89,1.189]],
  [[.318,.64,.016],[1.176,1.157,.143],[1.896,.642,.229],[2.207,.24]],
  [[.319,.648,-.132],[1.129,1.281,-.314],[1.925,.771,-.643],[2.247,-.807]],
  [[.276,.681,-.261],[.953,1.447,-.754],[1.693,.873,-1.496],[1.86,-1.849]]
];

function armour({skin,fur,density,phone,random,joint},section,length,size) {
  const name=['Femur','Tibia','Hook'][section];
  const bone=joint(name,v());
  const r0=[.079,.066,.044][section]*size, r1=[.064,.047,0][section]*size;
  const bow=[-.016,.024,.094][section];
  const hook=section===2;
  const phase=random()*TAU;
  // A scalloped collar at each flexure thins into three longitudinal ridges.
  function sleeve(u,t) {
    const a=TAU*u;
    const stripe=cos(3*a+phase+t*1.35);
    const scale=cos(t*26+.68*sin(5*a+phase));
    const rust=smooth(.68,.999,cos(a*9+2*t+phase))*smooth(.12,.95,scale);
    const seams=abs(cos(PI*t))**24;
    const lip=hook?0:smooth(.76,.891,t)*smooth(.986,.893,t);
    const notch=smooth(.83,1,cos(14*t-.71*sin(4*a+phase)));
    const k=1+.088*stripe+.055*scale+.25*lip-.146*seams-.031*notch;
    const radius=lerp(r0,r1,hook?t**1.35:t)*k;
    const p=v(radius*cos(a),sin(PI*t)*bow+radius*sin(a),length*t);
    const c=dye(0x271815).lerp(dye(0x594054),.57+.343*stripe+.18*scale)
      .lerp(dye(0xae7044),.37*lip+.52*rust+.2*notch)
      .lerp(dye(0x100d17),hook?smooth(.09,.74,t):.74*seams)
      .multiplyScalar(.91+.17*sin(a)+.11*sin(a*7-t*18));
    return [p,c,bone.slot];
  }
  skin.grid(phone?7:11,phone?9:16,sleeve,false,1,1.65);
  fur.guard(sleeve,(hook?45:109)*density,random,(_,t)=>hook?.052*smooth(.76,.19,t):.078,1);
  if(!hook) skin.oval(v(0,0,length),r1*1.03,r1*1.02,r1,dye(0x392020),bone.slot,8,5);

  // Sparse, backward swept combs of stiff sensory spines above the short pile.
  const count=phone?5:12;
  for(let i=0;i<count;i++) {
    const u=i*.39+phase, t=(i+random())*(hook?.53:.973)/count;
    const [base]=sleeve(u,t);
    const extent=random.range(.044,.109)*(hook?.68:1);
    const vector=v(cos(u*TAU),sin(u*TAU),.64);
    fur.cord(3,2,w=>{
      const p=base.clone().addScaledVector(vector,extent*(w-.12));
      p.z+=w*w*.043;
      return [p,.0051*(1-w),dye(0x4a2c2d).lerp(dye(0xdfb57b),w)];
    },bone.slot);
  }
  return bone;
}

function leg(rig,breast,s,row) {
  const {skin}=rig;
  const mirror=([x,y,z])=>v(s*x,y,z);
  const [hip,cap,hock]=rows[row].slice(0,3).map(mirror);
  const [u,w]=rows[row][3];
  const feeler=row===0&&s===-1;
  const claw=v(u*s,feeler?.135:0,w+(s===1?.036*sin(row*2-1):0));
  const offset=hock.clone().sub(claw);
  const upper=hip.distanceTo(cap), lower=cap.distanceTo(hock);
  const length=[upper,lower,offset.length()];
  const segments=length.map((l,i)=>armour(rig,i,l,1.03-.025*row));
  const pole=cap.clone().sub(hip), socket=hip.clone().sub(breast.rest);
  const axis=hock.clone().sub(hip).normalize();
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  skin.oval(hip,.119,.092,.078,dye(0x49303b),breast.slot,9,7);
  const root=v(),ankle=v(),knee=v(),foot=v(),bend=v(),dir=v();
  const basis=new Matrix4(), across=v(), up=v();
  const start=v(),to=v(),planted=v(),next=v(),curl=v();
  const phase=((row+s*.5)*.5+row*.12+1)%1;
  let progress,arc;

  function aim(i,a,b) {
    const link=segments[i];
    link.position.copy(a);
    const span=dir.subVectors(b,a).length();
    dir.normalize();
    // Keep the claw's curve pointing away from the animal as the leg folds.
    across.set(claw.z-hip.z,0,hip.x-claw.x).normalize();
    up.crossVectors(dir,across).normalize();
    across.crossVectors(up,dir);
    link.quaternion.setFromRotationMatrix(basis.makeBasis(across,up,dir));
    link.scale.z=span/length[i];
  }

  function plant(a,ctx,thread,reset) {
    const {x,y,z,yaw,down,state,coil,flight,age,dt,stride}=a, c=cos(yaw), k=sin(yaw);
    const gathering=coil*(1-.063*row);
    const reach=claw.x*(1-.235*gathering-.09*flight)+s*(row===0?.34*gathering:0);
    const spread=claw.z*(1-.245*gathering)+flight*(row<2?.089:-.461);
    next.set(x+c*reach+k*spread,0,z-k*reach+c*spread);
    // On the run every claw reaches ahead to where the body will be.
    const pace=hypot(a.vx||0,a.vz||0);
    if(pace>1.5 && state!=='lunge') {
      const ahead=min(.13,.3/pace);
      next.x+=a.vx*ahead;
      next.z+=a.vz*ahead;
    }
    next.y=ctx.height(next.x,next.z)+.007;
    const onSilk=feeler&&(state==='listen'||state==='windup'&&age<.121);
    if(onSilk) next.copy(thread);
    if(reset) {
      progress=1;
      arc=0;
      planted.copy(next);
    }
    const lag=hypot(next.x-planted.x,next.z-planted.z);
    const front=row<2;
    if(state==='lunge') {
      // The hind feet leave the ground last. Plant the foremost claws
      // before the belly drops back between the supporting legs.
      if(age===0) start.copy(planted);
      const airborne=smooth(.008*row,.232+.011*row,age);
      planted.lerpVectors(start,next,airborne);
      progress=1;
    } else {
      const beat=(stride+phase)%1;
      const settle=state==='listen'&&age>.12;
      if(onSilk&&lag<.34&&progress===1) planted.copy(thread);
      else if(progress===1 && (lag>.507 || (lag>(settle?.019:.107)&&beat<.4)
          || (settle && lag>.006 && age>.5+phase*.28))) {
        start.copy(planted);
        to.copy(next);
        progress=0;
        arc=.068+min(.163,.342*lag);
      }
      if(progress<1) {
        if(progress<.75) to.copy(next);
        progress=min(1,progress+dt*(lag>.47?14:7.8));
        planted.lerpVectors(start,to,smooth(0,1,progress));
      }
    }
    const dx=planted.x-x, dz=planted.z-z;
    foot.set(c*dx-k*dz,planted.y-y+arc*sin(progress*PI),k*dx+c*dz);
    foot.y+=gathering*(front?(row?.18:.547):0)+(.149+.295*(row<2))*flight;
    curl.set(s*(.366+.106*row),.16+.027*row,claw.z*.381+.043);
    foot.lerp(curl,down);
    ankle.copy(foot).addScaledVector(offset,1-.36*down-.24*gathering);
    ankle.x+=s*.472*down;
    root.copy(socket).applyQuaternion(breast.quaternion).add(breast.position);

    // Two-link IK from an animated socket to the planted ankle. Project
    // the rest patella onto the moving bend plane to fan each knee apart.
    const span=dir.subVectors(ankle,root).length();
    dir.normalize();
    const d=(span*span+upper*upper-lower*lower)/(2*max(.001,span));
    bend.copy(pole);
    bend.y+=gathering*.561;
    bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    knee.copy(root).addScaledVector(dir,d).addScaledVector(bend,sqrt(max(.002,upper*upper-d*d)));
    knee.y=lerp(knee.y,.193+.032*row,down);
    knee.x=lerp(knee.x,s*(.791+.092*row),down);
    knee.z=lerp(knee.z,claw.z*.54,down);
    aim(0,root,knee);
    aim(1,knee,ankle);
    aim(2,ankle,foot);
  }
  return {plant,foot};
}

export function legs(rig,breast) {
  const limbs=[-1,1].flatMap(s=>rows.map((_,i)=>leg(rig,breast,s,i)));
  return {feet:limbs.map(l=>l.foot),pose(a,ctx,thread,reset) {
    for(const limb of limbs) limb.plant(a,ctx,thread,reset);
  }};
}
