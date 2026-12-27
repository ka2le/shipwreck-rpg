import {v, dye, loft, TAU, smooth, lerp} from '../scavenger/surfaces.js';

const {sin,cos,abs,max,min,sqrt,PI}=Math;
const xAxis=v(1,0,0);

// Sections from the spinnerets to the front of the mask. The narrower
// thorax carries both pairs of high arches just ahead of the waist.
const stations=loft([
  [-1.108,.818,.003,.004],[-1.077,.857,.137,.142],[-.985,.912,.324,.296],
  [-.828,.96,.455,.423],[-.607,.986,.512,.488],[-.382,.975,.49,.468],
  [-.219,.925,.417,.391],[-.113,.867,.288,.266],[-.063,.772,.21,.157],
  [.038,.734,.301,.188],[.187,.729,.339,.203],[.312,.739,.317,.196],
  [.412,.764,.263,.165],[.524,.796,.256,.21],[.638,.803,.242,.202],
  [.714,.797,.204,.167],[.768,.794,.126,.112],[.792,.794,.003,.005]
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
    const groove=.5+.5*cos(30*z+2.7*top+sin(a*5.1)*.16);
    const scallop=.5+.5*cos(12*a+sin(23*z)*.53);
    const scale=1+back*(.029*scallop-.061*groove**4);
    const p=v(w*side*scale,y+h*top*scale,z);
    const eye=smooth(.669,.751,z)*smooth(.001,.043,p.y-.77);
    p.y+=front*(.013*cos(6*a)-.01*eye);
    const chevron=sin(21*z+5*top-.33*sin(15*a)+.17*sin(34*z+11*a));
    const speckle=.056*sin(37*a+11*z)+.077*sin(25*a+104*z)+.029*cos(31*a-68*z);
    const silvery=smooth(-.02,.985,top+speckle);
    const band=smooth(.57,1,chevron)*smooth(-.4,.31,top);
    const c=dye(0x655169).lerp(dye(0xb998c9),.43+.47*silvery)
      .lerp(dye(0xffecdf),.42*band*back+.17*scallop)
      .lerp(dye(0x503848),.43*groove**3*back+.48*(1-front)*(1-back))
      .lerp(dye(0xcbbfcb),.41*front)
      .lerp(dye(0x4c3842),.81*eye+.78*front*smooth(.842,.735,p.y));
    c.multiplyScalar((.57+.47*smooth(-.9,.54,top)+speckle)*(.66+.34*max(back,front)));
    return z<0 ? [p,c,waist.slot,tail.slot,smooth(-.015,-.16,z)] :
      [p,c,waist.slot,face.slot,smooth(.282,.459,z)];
  }
  skin.grid(phone?36:64,phone?35:58,coat,false,5,5);
  fur.guard(coat,3890*density,random,p=>(.046+.016*smooth(.37,.65,p.z))*
    smooth(.784,.68,p.z),-1,.43);

  // Cream pin-flecks follow the grooves of the distending abdomen.
  for(let i=0;i<136*density;i++) {
    const [p,,,b]=coat(random.range(.22,.78),random.range(.087,.37));
    const r=random.range(.0026,.0105);
    fur.oval(p,r*.92,r*.76,r*1.56,dye(0xf7dfd8),b,4,3);
  }

  const mouth=[];
  for(const s of [-1,1]) {
    const palp=joint('Feeler',v(.145*s,.69,.65));
    const fang=joint('Chelicera',v(.063*s,.735,.724));
    mouth.push({palp,fang,s});

    for (const [x,y,z,r] of [
      [.055,.851,.768,.031],[.133,.868,.731,.024],
      [.188,.87,.684,.018],[.113,.802,.767,.014]
    ]) {
      const centre=v(s*x,y,z);
      const n=v(x*3.58*s,(y-.8)*2.1,1).normalize();
      const right=v(0,1,0).cross(n).normalize(), up=n.clone().cross(right);
      skin.oval(centre,r*1.35,r*1.26,r*1.15,dye(0x49303c),face.slot,10,7);
      centre.addScaledVector(n,r*.55);
      enamel.grid(14,9,(u,t)=>{
        const h=t*PI, k=sin(h);
        const p=centre.clone().addScaledVector(right,k*r*cos(u*TAU))
          .addScaledVector(up,k*r*sin(u*TAU)).addScaledVector(n,-r*cos(h));
        const iris=smooth(.42,.638,t)*smooth(.81,.683,t);
        const c=dye(0x130c11).lerp(dye(0xf4952b),iris*(.54+.33*sin(31*u)+.13*cos(44*u)));
        return [p,c,face.slot];
      });
      const glint=centre.clone().addScaledVector(n,.87*r)
        .addScaledVector(up,.38*r).addScaledVector(right,-.31*r);
      enamel.oval(glint,.158*r,.158*r,.14*r,dye(0xfffdf3).multiplyScalar(3),face.slot,6,4);
    }

    // Down-curving fangs, brushes and fine sensory hairs.
    function brush(u,t) {
      const a=u*TAU, r=.064*sin(PI*t)**.54;
      const p=v(s*(.055+.013*sin(PI*t))+r*cos(a),.764-.169*t,
        .749+.028*sin(PI*t)+r*sin(a));
      const c=dye(0x32232d).lerp(dye(0x83636a),.37+.22*cos(a*8+t));
      return [p,c,fang.slot];
    }
    skin.grid(13,10,brush,false,1,1);
    fur.guard(brush,density*162,random,()=>.052,1,.48);
    enamel.cord(8,9,t=>[v(s*(.065-.05*t*t),.652-.109*t,.786+.036*sin(t*PI)),
      .031*(1-t*t),dye(0x3c222d).lerp(dye(0xe4b894),t**3)],fang.slot);
    const finger=loft([[.129,.7,.63,.03],[.161,.673,.688,.046],
      [.19,.61,.754,.033],[.174,.55,.817,.021],[.181,.508,.832,.014],[.178,.486,.815,0]]);
    function feeler(u,t) {
      const [x,y,z,r]=finger(t), a=u*TAU;
      const p=v(s*x+r*cos(a),y+.63*r*sin(a),z+.87*r*sin(a));
      return [p,dye(0xc8adbe).lerp(dye(0x402934),t*t),palp.slot];
    }
    skin.grid(10,12,feeler,false,1,1);
    fur.guard(feeler,density*145,random,()=>.046,1);
  }

  return (pose)=>{
    const {time,side,impact,alert,charge,drive,down,look,slope,breath,rise}=pose;
    waist.position.y=.728+rise;
    waist.rotation.set(slope*.52-.065*alert,0,side*(.21*impact+.48*down));
    tail.position.y=.806+rise+.011*breath;
    tail.rotation.set(slope+.036*breath+.146*alert-.23*drive-.37*down,
      .026*sin(time*1.49)-side*.23*impact,.51*down*side);
    tail.scale.set(1+.021*breath+.047*alert,1+.012*breath+.071*alert,1-.062*charge);
    face.position.y=.755+rise+.014*sin(time*2.7);
    face.rotation.set(slope*.28+.032*sin(time*1.76)-.22*alert+.194*impact+.55*down,
      look+.046*sin(time*2.23)+side*.32*impact,side*(.2*impact+.48*down));
    for (const {palp,fang,s} of mouth) {
      for (const bone of [palp,fang]) {
        bone.position.copy(bone.rest).sub(face.rest).applyQuaternion(face.quaternion).add(face.position);
        bone.quaternion.copy(face.quaternion);
      }
      palp.rotateX(-.15+.16*sin(time*5.9+s*1.45)-.93*charge+.32*drive)
        .rotateY(s*(.117*sin(time*3.8)+.198*alert+.55*drive));
      fang.rotateZ(s*(.063+.093*sin(time*4.7+s)+.39*charge+.61*drive));
    }
  };
}

// A tapered polished sleeve around each segment, with the darkest
// connective tissue visible at its edges and a fringe of tactile setae.
export function sleeve({skin,fur,density,phone,random},a,b,r0,r1,slot,bow=0) {
  const axis=b.clone().sub(a).normalize();
  const up=v(0,0,1).cross(axis).normalize(), right=axis.clone().cross(up);
  const length=a.distanceTo(b);
  function section(u,t) {
    const angle=TAU*u;
    const ring=.5+.5*cos(19*angle+3*t);
    const ridge=.5+.5*cos(3*angle-3*t);
    const gap=smooth(.001,.07,t)*smooth(1,.933,t);
    const scale=.908+.122*ridge+.042*ring+.181*abs(cos(PI*t))**15-.23*(1-gap);
    const r=lerp(r0,r1,t)*scale;
    const p=a.clone().lerp(b,t).addScaledVector(up,bow*sin(PI*t)+r*cos(angle))
      .addScaledVector(right,r*sin(angle));
    const crease=sin(44*t+.19*cos(11*angle));
    const c=dye(0x372532).lerp(dye(0xc2a2b9),gap*(.39+.29*ridge+.17*ring+.069*crease))
      .lerp(dye(0xc78c67),.36*abs(cos(PI*t))**13);
    return [p,c,slot];
  }
  skin.grid(phone?7:11,phone?8:12,section,false,1,max(1,length*3));
  fur.guard(section,density*(62+length*88),random,()=>random.range(.028,.074),1,.4);
  skin.oval(b,r1*1.08,r1*1.08,r1*1.08,dye(0x644354),slot,phone?6:9,phone?4:6);
  if(r0>.032) {
    // Sensory spines in a loose comb around the outer lip of each joint.
    for(let i=0;i<5;i++) {
      const u=i*.2+random.range(-.049,.049);
      const [p]=section(u,random.range(.833,.937));
      const length=random.range(.032,.077);
      const dir=up.clone().multiplyScalar(cos(u*TAU)).addScaledVector(right,sin(u*TAU));
      fur.cord(3,2,t=>[p.clone().addScaledVector(dir,length*(t-.17))
        .addScaledVector(axis,length*.86*t*t),.005*(1-t),dye(0xc9a298)],slot);
    }
  }
}

function leg(rig,s,row) {
  const {joint,skin}=rig;
  const hip=v(.226*s,.701,[.354,.229,.035][row]);
  const foot=v(s*[1.06,1.462,1.19][row],0,[1.158,.183,-1.035][row]);
  const ankleOffset=v(-.135*s,.354,[-.097,.004,.126][row]);
  const reach=[.707,.686,.746][row], shin=[.708,.663,.783][row];
  const parts=[reach,shin,ankleOffset.length()];
  const thickness=[.067,.048,.028,.009];
  const links=parts.map((length,i)=>{
    const bone=joint(['Femur','Tibia','Tarsus'][i]);
    sleeve(rig,v(),v(length,0,0),thickness[i],thickness[i+1],bone.slot,s*(i===0?-.029:.018));
    return bone;
  });
  const point=parts[2];
  skin.cord(6,5,t=>[v(point-.036+.053*t,.014*sin(PI*t),0),
    .012*(1-t),dye(0x4a2b35)],links[2].slot);
  const pole=v(.47*s,1,[.26,.051,-.58][row]), axis=v(), bend=v();
  const base=v(),knee=v(),ankle=v(),tip=v();
  const planted=v(),takeoff=v(),goal=v(),desired=v();
  const curled=v([.406,.587,.429][row]*s,.14,[.568,.146,-.523][row]);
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
    const {x,z,y,yaw,down,rise,time}=pose, c=cos(yaw), k=sin(yaw);
    const stride=.075*sin(time*1.8+phase*TAU);
    // Running, a foot comes down ahead of where the body is.
    const lead=min(.34,(pose.pace ?? 0)*.085)/((pose.pace ?? 0)||1), quick=1+.42*min(5,pose.pace ?? 0);
    desired.set(x+c*foot.x+k*(foot.z+stride)+lead*(pose.vx ?? 0),0,z-k*foot.x+c*(foot.z+stride)+lead*(pose.vz ?? 0));
    if(reset) {
      planted.copy(desired);
      step=1;
    }
    // Alternate diagonal pairs and leave an unmoving footprint between steps.
    const lag=desired.distanceTo(planted);
    if(step===1 && (lag>(quick>1.4 ? .55 : .37) || (lag>.104 && (time*2.76*quick+phase)%1<.44))) {
      takeoff.copy(planted);
      goal.copy(desired);
      step=0;
    }
    if(step<1) {
      step=min(1,step+pose.dt*5.65*quick);
      if(quick>1.4) goal.lerp(desired,.5);
      planted.lerpVectors(takeoff,goal,smooth(0,1,step));
    }
    const dx=planted.x-x, dz=planted.z-z;
    tip.set(c*dx-k*dz,ctx.height(planted.x,planted.z)-y+.015+.133*sin(PI*step),k*dx+c*dz);
    tip.lerp(curled,down);
    ankle.copy(tip).addScaledVector(ankleOffset,1-.76*down);
    ankle.x+=.43*s*down;
    base.copy(hip);
    base.y+=rise;
    const span=axis.subVectors(ankle,base).length();
    axis.normalize();
    const along=(span*span+reach**2-shin**2)/(2*max(.001,span));
    bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize();
    knee.copy(base).addScaledVector(axis,along).addScaledVector(bend,sqrt(max(.002,reach**2-along**2)));
    knee.y=lerp(knee.y,.257,down);
    knee.x+=s*.31*down;
    fit(0,base,knee);
    fit(1,knee,ankle);
    fit(2,ankle,tip);
  };
}

export function legs(rig) {
  const limbs=[-1,1].flatMap(s=>[0,1,2].map(row=>leg(rig,s,row)));
  return (pose,ctx,reset)=>limbs.forEach(plant=>plant(pose,ctx,reset));
}
