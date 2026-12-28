import {v, dye, loft, TAU, smooth, lerp} from '../scavenger/surfaces.js';

const {sin,cos,abs,max,min,sqrt,PI}=Math;
const xAxis=v(1,0,0);

// Spinnerets, the soft pear-shaped silk sac, narrow waist, armoured
// shoulders and broad, almost flat front of the hunting mask.
const stations=loft([
  [-1.244,.875,.002,.003],[-1.191,.967,.178,.192],[-1.047,1.08,.389,.39],
  [-.853,1.117,.545,.54],[-.637,1.079,.602,.578],[-.427,1.015,.549,.517],
  [-.242,.936,.428,.431],[-.133,.838,.297,.281],[-.083,.772,.21,.157],
  [.015,.735,.334,.218],[.171,.725,.389,.257],[.311,.748,.378,.246],
  [.398,.785,.331,.213],[.513,.827,.361,.278],[.63,.843,.354,.267],
  [.729,.843,.309,.225],[.788,.851,.221,.156],[.813,.858,.004,.004]
]);

export function carapace({skin, fur, enamel, joint, density, random, phone}) {
  const waist=joint('Sternum',v(0,.728,.12));
  const tail=joint('Silk gland',v(0,.806,-.098));
  const face=joint('Mask',v(0,.755,.369));

  function coat(u,t) {
    const [z,y,w,h]=stations(t);
    const a=TAU*(u-.5), top=cos(a), side=-sin(a);
    const front=smooth(.372,.509,z);
    const back=smooth(-.087,-.234,z);
    const ribs=19*z+4*top-.4*sin(10*a)+.17*sin(34*z+11*a);
    const groove=.5+.5*cos(ribs);
    const scallop=.5+.5*cos(12*a+sin(23*z)*.53);
    const seam=sin(21*z+5*top);
    const plate=smooth(-.11,.03,z)*smooth(.649,.524,z)*smooth(.06,.68,top);
    const scale=1+back*(.026*scallop-.072*groove**4)+plate*(.052*seam-.054*scallop);
    const p=v(w*side*scale,y+h*top*scale,z);
    const eye=smooth(.635,.738,z)*smooth(.78,.848,p.y);
    p.y+=front*(.015*cos(6*a)-.01*eye);

    // Dark velvet broken by a leaf-shaped silver saddle. Russet shows
    // either side of the light markings and in the creases of the head.
    const speckle=.048*sin(37*a+11*z)+.064*sin(25*a+104*z)+.036*cos(31*a-68*z);
    const light=top+speckle;
    const edge=abs(a)-(.75+.23*sin(17*z)+.1*cos(28*z)+speckle);
    const stripe=smooth(.18,.025,abs(edge));
    const chevron=smooth(.55,.96,sin(ribs)) * smooth(-.12,-.39,edge);
    const plum=dye(0x271c2f).lerp(dye(0x684961),smooth(.14,.83,light))
      .lerp(dye(0xad502e),smooth(.24,.02,abs(edge-.165)))
      .lerp(dye(0xffedca),max(.87*stripe,.73*chevron,.83*smooth(.16,.02,abs(light+.08))))
      .lerp(dye(0x170e1e),.7*groove**3);
    const mask=dye(0x201624).lerp(dye(0x89515c),.76*smooth(.28,.99,light))
      .lerp(dye(0xe4aa74),smooth(.23,.05,abs(light-.68))*.51)
      .lerp(dye(0x15101d),max(.86*eye,.78*smooth(.842,.735,p.y)));
    const c=dye(0x291928).lerp(dye(0x784053),.4*scallop).lerp(plum,back).lerp(mask,front);
    c.lerp(dye(0xbe6e3e),.39*plate*smooth(.26,.061,abs(side-.06*sin(12*z))))
      .lerp(dye(0x160f1c),.76*plate*smooth(-.28,-.85,seam));
    c.multiplyScalar((.54+.51*smooth(-.89,.52,top)+speckle)*(.66+.34*max(back,front)));
    return z<0 ? [p,c,waist.slot,tail.slot,smooth(-.015,-.16,z)] :
      [p,c,waist.slot,face.slot,smooth(.282,.459,z)];
  }
  skin.grid(phone?44:80,phone?45:76,coat,false,5,5);
  fur.guard(coat,5300*density,random,p=>(.069+.016*smooth(.37,.65,p.z))*
    smooth(.774,.624,p.z),-1,.43);

  for(let i=0;i<122*density;i++) {
    const [p,,,b]=coat(random.range(.22,.78),random.range(.087,.37));
    const r=random.range(.004,.012);
    fur.oval(p,r*.92,r*.76,r*1.56,dye(0xf7dfd8),b,4,3);
  }

  const mouth=[];
  for(const s of [-1,1]) {
    const palp=joint('Feeler',v(.235*s,.715,.633));
    const fang=joint('Chelicera',v(.102*s,.774,.72));
    mouth.push({palp,fang,s});

    for (const [x,y,z,r] of [
      [.087,.925,.798,.069],[.217,.921,.752,.044],
      [.289,.96,.671,.028],[.195,.831,.779,.025]
    ]) {
      const centre=v(s*x,y,z);
      const n=v(x*1.75*s,(y-.864)*1.43,1).normalize();
      const right=v(0,1,0).cross(n).normalize(), up=n.clone().cross(right);
      skin.oval(centre,r*1.32,r*1.35,r*1.15,dye(0x100b16),face.slot,12,8);
      centre.addScaledVector(n,r*.48);
      enamel.grid(24,18,(u,t)=>{
        const h=t*PI, k=sin(h);
        const p=centre.clone().addScaledVector(right,k*r*cos(u*TAU))
          .addScaledVector(up,k*r*sin(u*TAU)).addScaledVector(n,-r*cos(h));
        const ray=.49+.36*sin(u*TAU*9)+.15*sin(u*TAU*14);
        const iris=smooth(.49,.623,t)*smooth(.787,.698,t);
        const c=dye(0x0b0914).lerp(dye(0x952904),iris)
          .lerp(dye(0xffa32d),iris*(.33+.31*ray-.22*sin(TAU*u)));
        c.lerp(dye(0x897595),smooth(.32,.89,k*sin(u*TAU))*.27);
        return [p,c.multiplyScalar(1+1.24*iris),face.slot];
      });
      const glint=centre.clone().addScaledVector(n,.87*r)
        .addScaledVector(up,.38*r).addScaledVector(right,-.31*r);
      enamel.oval(glint,.191*r,.163*r,.15*r,dye(0xfffdf3).multiplyScalar(3),face.slot,6,4);
    }

    // The swept bristles at the temple rise out of a dark orbital rim.
    for(let i=0;i<42*density;i++) {
      const t=random(), length=random.range(.043,.115);
      const root=v(s*(.055+.221*t),.996+.033*t,.743-.102*t*t);
      fur.cord(3,3,u=>[root.clone().add(v(s*length*u,.81*length*u*(2-u),-.54*length*u)),
        .007*(1-u),dye(0x63282a).lerp(dye(0xd49d60),u)],face.slot);
    }

    // Each mobile dark brush carries a sickle which hinges outwards
    // while the two longer, tufted palps draw the knot between them.
    function brush(u,t) {
      const a=u*TAU, r=.098*sin(PI*t)**.55;
      const p=v(s*(.09+.025*sin(PI*t))+r*cos(a),.812-.26*t,
        .756+.058*sin(PI*t)+r*sin(a));
      const c=dye(0x180f1e).lerp(dye(0xa34b31),.21+.18*cos(a*8+t)+.29*t*t);
      return [p,c,fang.slot];
    }
    skin.grid(15,13,brush,false,1,1);
    fur.guard(brush,density*248,random,()=>.052,1,.48);
    enamel.cord(10,12,t=>[v(s*(.113+.017*sin(PI*t)-.091*t*t),
      .651-.204*t,.848+.084*sin(t*PI)-.015*t),
      .048*(1-t*t),dye(0x632624).lerp(dye(0xffdeb2),smooth(.12,.77,t))],fang.slot);
    const finger=loft([[.206,.743,.61,.038],[.292,.682,.713,.067],
      [.321,.616,.829,.047],[.288,.521,.923,.034],[.247,.465,.944,.027],[.218,.427,.913,0]]);
    function feeler(u,t) {
      const [x,y,z,r]=finger(t), a=u*TAU;
      const p=v(s*x+r*cos(a),y+.63*r*sin(a),z+.87*r*sin(a));
      return [p,dye(0x362236).lerp(dye(0xdc9853),smooth(.183,.017,abs(t-.49+.046*sin(5*a)))),palp.slot];
    }
    skin.grid(10,15,feeler,false,1,1);
    fur.guard(feeler,density*206,random,()=>.064,1);
  }

  return pose=>{
    const {time,side,impact,alert,charge,drive,down,look,slope,breath,rise,sag,air,sway}=pose;
    waist.position.y=.728+rise;
    waist.rotation.set(slope*.52-.065*alert,0,sway+side*(.21*impact+.48*down));
    tail.position.y=.806+rise+.029*breath;
    tail.rotation.set(slope*.65+.046*breath+.146*alert-.23*drive-.37*down-.15*sag,
      .047*sin(time*1.49)-side*.23*impact-1.6*sway,.51*down*side);
    tail.scale.set(1+.036*breath+.047*alert,1+.03*breath+.071*alert,1-.062*charge);
    face.position.y=.755+rise+.018*sin(time*2.7)+.031*breath*sag;
    face.rotation.set(slope*.26+.045*sin(time*1.76)-.109*alert+.194*impact+.55*down+.32*sag-.18*air,
      look+.046*sin(time*2.23)+side*.32*impact,.63*sway+side*(.2*impact+.48*down));
    for (const {palp,fang,s} of mouth) {
      for (const bone of [palp,fang]) {
        bone.position.copy(bone.rest).sub(face.rest).applyQuaternion(face.quaternion).add(face.position);
        bone.quaternion.copy(face.quaternion);
      }
      palp.rotateX(-.15+.24*sin(time*5.9+s*1.45)-.61*charge+.32*drive-.44*air)
        .rotateY(s*(.156*sin(time*3.8)+.282*alert-.53*charge+.68*drive));
      fang.rotateZ(s*(.066+.093*sin(time*4.7+s)+.39*charge+.61*drive+.12*breath*sag));
    }
  };
}

// A tapered polished sleeve around each segment, with the darkest
// connective tissue visible at its edges and a fringe of tactile setae.
export function sleeve({skin,fur,density,phone,random},a,b,r0,r1,slot,bow=0,leg=false) {
  const axis=b.clone().sub(a).normalize();
  const up=v(0,0,1).cross(axis).normalize(), right=axis.clone().cross(up);
  const length=a.distanceTo(b);
  function section(u,t) {
    const angle=TAU*u;
    const ring=.5+.5*cos(19*angle+3*t);
    const ridge=.5+.5*cos(3*angle-3*t);
    const gap=smooth(.001,.07,t)*smooth(1,.933,t);
    const scale=.914+.133*ridge+.042*ring+.21*abs(cos(PI*t))**11-.19*(1-gap)
      +(leg?.23*sin(PI*t)**2:0);
    const r=lerp(r0,r1,t)*scale;
    const p=a.clone().lerp(b,t).addScaledVector(up,bow*sin(PI*t)+r*cos(angle))
      .addScaledVector(right,r*sin(angle));
    const crease=sin(44*t+.19*cos(11*angle));
    const broken=t+.067*cos(3*angle)+.029*crease+.028*ring;
    const cuff=abs(broken-(leg?.623:.215));
    const amber=smooth(.173,.046,abs(broken-.879));
    const hackle=smooth(.126,.017,cuff)*(.49+.33*ridge+.18*ring);
    const c=dye(0x201420).lerp(dye(0x76505c),gap*(.11+.42*ridge+.17*ring+.089*crease))
      .lerp(dye(0xb24b25),.57*amber)
      .lerp(dye(0xffdaae),.84*hackle);
    c.multiplyScalar(.82+.19*ridge+.14*ring);
    return [p,c,slot];
  }
  skin.grid(phone?8:13,phone?10:17,section,false,1,max(1,length*3));
  fur.guard(section,density*(64+length*116),random,(_,t)=>random.range(.034,.091)*(t>.54?1.31:.87),1,.4);
  skin.oval(b,r1*1.26,r1*1.26,r1*1.26,dye(0x40202c),slot,phone?6:9,phone?4:6);
  if(leg && r0>.044) {
    // Mottled, raised pores where the long guard hairs break the shell.
    for(let i=0;i<28*density;i++) {
      const [p]=section(random(),random.range(.16,.88));
      const size=random.range(.003,.011);
      fur.oval(p,1.58*size,size,size,dye(i%3?0x240e1a:0xdfa567),slot,4,3);
    }
  }
  if(r0>.032) {
    // Sensory spines in a loose comb around the outer lip of each joint.
    const count=leg?15:5;
    for(let i=0;i<count;i++) {
      const u=i/count+random.range(-.049,.049);
      const [p]=section(u,random.range(.833,.937));
      const length=leg?random.range(.063,.132):random.range(.032,.077);
      const dir=up.clone().multiplyScalar(cos(u*TAU)).addScaledVector(right,sin(u*TAU));
      fur.cord(3,2,t=>[p.clone().addScaledVector(dir,length*(.63*t-.17))
        .addScaledVector(axis,length*t),(leg?.008:.006)*(1-t),dye(0x793f2c).lerp(dye(0xf4c383),t)],slot);
    }
  }
}

// Front to back. Each foot has its own neutral stance. The two
// interleaved groups keep four feet down even when circling sideways.
const stance=[
  // hip x,z, foot x,z, femur, shin, thickness
  [.285,.411,1.254,1.436,.925,1.035,1.18],
  [.338,.256,1.843,.532,.905,.935,1],
  [.326,.119,1.828,-.508,.893,.897,.94],
  [.238,-.011,1.296,-1.384,.956,1.061,1.08]
];

function leg(rig,s,row) {
  const {joint,skin}=rig;
  const [hipX,hipZ,footX,footZ,reach,shin,size]=stance[row];
  const hip=v(s*hipX,.708,hipZ), foot=v(s*footX,0,footZ);
  const ankleOffset=v(-.093*s,.371,-footZ*.059);
  const parts=[reach,shin,ankleOffset.length()];
  const thickness=[.093,.064,.035,.01];
  const links=parts.map((length,i)=>{
    const bone=joint(['Femur','Tibia','Tarsus'][i]);
    sleeve(rig,v(),v(length,0,0),thickness[i]*size,thickness[i+1]*size,bone.slot,s*(i===0?-.046:.031),true);
    return bone;
  });
  const point=parts[2];
  for(const toe of [-1,1]) {
    skin.cord(5,5,t=>[v(point-.084+.089*t,.025*sin(PI*t),.021*toe*sin(t*PI*.72)),
      .018*(1-t),dye(0xa34b2c).lerp(dye(0xffdfa8),t)],links[2].slot);
  }
  const pole=v(.432*s,1,footZ*.38), axis=v(), bend=v();
  const base=v(),knee=v(),ankle=v(),tip=v();
  skin.oval(v(),thickness[0]*size,thickness[0]*size,thickness[0]*size,dye(0x311a28),links[0].slot,10,7);
  const planted=v(),takeoff=v(),goal=v(),desired=v();
  const curled=v(foot.x*.34,.145,foot.z*.43);
  const phase=(row%2===0)===(s>0)?0:.5;
  let step=1;
  function fit(i,start,end) {
    const bone=links[i];
    bone.position.copy(start);
    const length=axis.subVectors(end,start).length();
    bone.quaternion.setFromUnitVectors(xAxis,axis.normalize());
    bone.scale.x=length/parts[i];
  }

  return (pose,ctx,reset)=>{
    const {x,z,y,yaw,down,rise,time,pace,vx=0,vz=0,air,charge,drive,sag}=pose;
    const c=cos(yaw), k=sin(yaw);
    const stride=.075*sin(time*1.8+phase*TAU);
    const lead=air>0?0:min(.082,.37/(pace||1)), quick=1+.44*min(5,pace);
    desired.set(x+c*foot.x+k*(foot.z+stride)+lead*vx,0,z-k*foot.x+c*(foot.z+stride)+lead*vz);
    if(reset || air>0) {
      planted.copy(desired);
      step=1;
    }
    const lag=desired.distanceTo(planted);
    if(step===1 && (lag>.89 || (lag>.116 && (pose.cycle+phase+.039*row)%1<.32))) {
      takeoff.copy(planted);
      goal.copy(desired);
      step=0;
    }
    if(step<1) {
      step=min(1,step+pose.dt*4.68*quick);
      if(quick>1.4) goal.lerp(desired,.46);
      planted.lerpVectors(takeoff,goal,smooth(0,1,step));
    }
    const dx=planted.x-x, dz=planted.z-z;
    const ground=ctx.height(planted.x,planted.z);
    const lift=.168*sin(PI*step);
    tip.set(c*dx-k*dz,ground-y+.011+lift,k*dx+c*dz);
    // Fold the feet into the jump. On a throw the long front pair
    // hook in around the forming knot and snap out to brace the recoil.
    if(!row) {
      tip.x=lerp(tip.x,s*.595,charge);
      tip.y=lerp(tip.y,.966+rise,charge);
      tip.z=lerp(tip.z,1.58,charge)+(pose.state==='lunge'?.19*drive:0);
    }
    tip.x=lerp(tip.x,.72*foot.x,air);
    tip.z=lerp(tip.z,foot.z+.34,air);
    tip.y=lerp(tip.y,max(.593+.098*cos(row+s),ground-y+.43),air);
    tip.lerp(curled,down);
    ankle.copy(tip).addScaledVector(ankleOffset,1-.76*down);
    ankle.x+=.43*s*down;
    base.copy(hip);
    base.y+=rise+s*hipX*pose.sway;
    const span=axis.subVectors(ankle,base).length();
    axis.normalize();
    const along=(span*span+reach**2-shin**2)/(2*max(.001,span));
    bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize();
    knee.copy(base).addScaledVector(axis,along).addScaledVector(bend,sqrt(max(.002,reach**2-along**2)));
    knee.y=lerp(knee.y,.237,down+.29*sag*(1-down));
    knee.x+=s*(.31*down+.113*sag);
    fit(0,base,knee);
    fit(1,knee,ankle);
    fit(2,ankle,tip);
    return tip;
  };
}

export function legs(rig) {
  const limbs=[-1,1].flatMap(s=>stance.map((_,row)=>leg(rig,s,row)));
  const feet=[];
  return (pose,ctx,reset)=>{
    for(let i=0;i<limbs.length;i++) feet[i]=limbs[i](pose,ctx,reset);
    return feet;
  };
}
