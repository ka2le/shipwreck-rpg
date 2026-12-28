import {Matrix4} from 'three';
import {v,dye,smooth,TAU,lerp} from '../scavenger/surfaces.js';

const {sin,cos,hypot,sqrt,max,min,abs,PI}=Math;

// Hip, patella, ankle and claw in rest space. The first pair hook inwards
// at the strand while the hind pair reach far back around the silk gland.
const rows=[
  [[.259,.575,.448],[.816,.892,.878],[.638,.498,1.681],[.387,2.126]],
  [[.312,.631,.308],[1.067,1.286,.82],[1.267,.629,1.504],[1.121,1.899]],
  [[.351,.648,.16],[1.083,1.101,.436],[1.721,.549,.934],[1.91,1.228]],
  [[.348,.64,.016],[1.336,1.447,.101],[1.914,.708,.128],[2.264,.193]],
  [[.349,.648,-.132],[1.228,1.276,-.391],[1.937,.772,-.639],[2.263,-.786]],
  [[.296,.681,-.261],[1.018,1.587,-.963],[1.541,.833,-1.636],[1.637,-2.083]]
];

function armour({skin,fur,density,phone,random,joint},section,length,size,front) {
  const name=['Femur','Tibia',front?'Silk comb':'Hook'][section];
  const bone=joint(name,v());
  const r0=[.106,.084,.057][section]*size, r1=[.076,.054,0][section]*size;
  const bow=[-.033,.041,front?.122:.086][section];
  const hook=section===2;
  const phase=random()*TAU;
  // A scalloped collar at each flexure thins into three longitudinal ridges.
  function sleeve(u,t) {
    const a=TAU*u;
    const stripe=cos(3*a+phase+t*1.35),scale=cos(t*32+.68*sin(5*a+phase));
    const seam=abs(cos(PI*t))**18;
    const band=t+.047*stripe+.018*cos(7*a-6*t);
    const pale=smooth(.114,.032,abs(band-(section===0?.728:.296)));
    const rust=smooth(.27,.094,abs(band-(section===0?.642:.319)));
    const lip=hook?0:smooth(.761,.907,t)*smooth(.994,.917,t);
    const bulge=section===0?.23*sin(t*PI)**2:.186*smooth(.024,.19,t)*smooth(.57,.231,t);
    const k=1+.119*stripe+.047*scale+.29*lip-.193*seam+bulge;
    const radius=lerp(r0,r1,hook?t**1.28:t)*k;
    const p=v(radius*cos(a),sin(PI*t)*bow+radius*sin(a),length*t);
    const c=dye(0x150f1a).lerp(dye(0x492734),.46+.33*stripe+.16*scale)
      .lerp(dye(0xad4b1f),.24*lip+.71*rust)
      .lerp(dye(0xe4b67a),(.57+.25*scale+.137*stripe)*pale)
      .lerp(dye(0x100e19),hook?smooth(.12,.43,t):.8*seam)
      .multiplyScalar(.82+.24*sin(a)+.14*sin(a*7-t*18));
    return [p,c,bone.slot];
  }
  skin.grid(phone?8:13,phone?12:19,sleeve,false,1,1.65);
  fur.guard(sleeve,(hook?84:238)*density,random,(_,t)=>
    hook?.074*smooth(.72,.19,t):.083+.072*smooth(.32,.08,abs(t-.57)),1);
  if(!hook) {
    // The top scale overhangs the bend. Its flutes narrow to a dark crease
    // where the lower segment swings under the lip of the joint.
    function cap(u,t) {
      const a=TAU*u,h=sin(a),groove=cos(6*a+t*3);
      const r=r1*sin(t*PI)**.69*(1.186+.19*h+.105*groove);
      const p=v(r*cos(a),r*h,length+r1*(t-.49)*(2.19+.57*h));
      const c=dye(0x211323).lerp(dye(0x794133),(.45+.38*groove)*(.51+.45*h))
        .lerp(dye(0xc1864a),smooth(.14,.02,abs(t-.52+.11*groove))*.4)
        .multiplyScalar(.49+.38*sin(PI*t));
      return [p,c,bone.slot];
    }
    skin.grid(phone?8:14,phone?6:9,cap,false,1,.4);
    fur.guard(cap,48*density,random,()=>.066,1);
  }

  // The inward edge of each foreclaw has a comb for raking silk.
  const teeth=hook&&front, count=phone?6:11;
  for(let i=0;i<count;i++) {
    const u=teeth?.737+.029*random():i*.39+phase, t=.074+(i+random())*(hook?.62:.87)/count;
    const [base]=sleeve(u,t);
    const extent=teeth?.128-.095*t:random.range(.057,.147)*(hook?.68:1);
    const vector=v(cos(u*TAU),sin(u*TAU),teeth?.12:.49);
    fur.cord(4,3,w=>{
      const p=base.clone().addScaledVector(vector,extent*(w-.12));
      p.z+=w*w*(teeth?-.039:.074);
      return [p,(teeth?.017:.011)*(1-w),dye(0x3a1920).lerp(dye(0xe5ae65),w*w)];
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
  const claw=v(u*s,feeler?.238:0,w+(s===1?.036*sin(row*2-1):0));
  const offset=hock.clone().sub(claw);
  const upper=hip.distanceTo(cap), lower=cap.distanceTo(hock);
  const length=[upper,lower,offset.length()];
  const segments=length.map((l,i)=>armour(rig,i,l,[1.09,1,.862,1.043,.873,.983][row],row===0));
  const pole=cap.clone().sub(hip), socket=hip.clone().sub(breast.rest);
  const axis=hock.clone().sub(hip).normalize();
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  skin.oval(hip,.148,.119,.093,dye(0x331823),breast.slot,10,8);
  const root=v(),ankle=v(),knee=v(),foot=v(),bend=v(),dir=v();
  const basis=new Matrix4(), across=v(), up=v();
  const start=v(),to=v(),planted=v(),next=v(),curl=v();
  const phase=((row+s*.5)*.5+row*.057+1)%1;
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
    const {x,y,z,yaw,down,state,coil,flight,age,dt,stride,raise}=a, c=cos(yaw), k=sin(yaw);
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
    // The pair that samples the strand opens like a pair of sickles. Once
    // both tips stop high above the eyes the hunter can no longer turn.
    if(row===0) {
      const sample=s===1&&state==='listen'?smooth(.47,1,sin(a.time*3.13))*(1-a.alert):0;
      foot.y+=.242*sample;
      foot.z-=.16*sample;
      foot.x=lerp(foot.x,s*.668,raise);
      foot.y=lerp(foot.y,1.269+.038*s,raise);
      foot.z=lerp(foot.z,1.191,raise);
    } else if(row===1) foot.y+=.396*raise;
    foot.y+=(.149+.294*front)*flight;
    if(front) foot.x+=s*.51*flight;
    curl.set(s*(.366+.106*row),.16+.027*row,claw.z*.381+.043);
    foot.lerp(curl,down);
    ankle.copy(foot).addScaledVector(offset,1-.36*down-.24*gathering);
    if(!row) {
      ankle.x+=s*.114*raise;
      ankle.y=lerp(ankle.y,foot.y+.562,raise);
      ankle.z+=.219*raise;
    }
    ankle.x+=s*.472*down;
    root.copy(socket).applyQuaternion(breast.quaternion).add(breast.position);

    // Two-link IK from an animated socket to the planted ankle. Project
    // the rest patella onto the moving bend plane to fan each knee apart.
    const span=dir.subVectors(ankle,root).length();
    dir.normalize();
    const d=(span*span+upper*upper-lower*lower)/(2*max(.001,span));
    bend.copy(pole);
    bend.y+=gathering*.561;
    if(!row) bend.z-=raise*1.83;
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
