import {Euler,Quaternion} from 'three';
import {Rand,clamp} from '../../../prototypes/valley-01/util.js';
import {surface,loft,v,dye,grain,lerp,TAU,smooth} from '../scavenger/surfaces.js';

const {sin,cos,max,min,sqrt,PI}=Math;
const X=v(1,0,0);

// Each ring carries two skin weights. Turning the plane of the rings with
// the tendon keeps the same continuous surface through strongly bent joints.
function tendon(mesh,rings,joints,sides,steps,flat=1,hue=0x30292b) {
  const sections=loft(rings);
  const axis=v(), left=v(1,0,0), up=v();
  function centre(t) {
    const [x,y,z]=sections(clamp(t,0,1));
    return v(x,y,z);
  }
  function sample(u,t) {
    const [x,y,z,r,b]=sections(t);
    if(!u) {
      axis.copy(centre(t+.006)).sub(centre(t-.006)).normalize();
      up.crossVectors(axis,left).normalize();
      left.crossVectors(up,axis).normalize();
    }
    const a=TAU*u, muscle=.063*cos(4*a+t*3)+.033*sin(t*24-8*a);
    const p=v(x,y,z).addScaledVector(left,r*cos(a)*(1+muscle))
      .addScaledVector(up,r*flat*sin(a)*(1+muscle));
    const crease=sin(t*133)*sin(a*4+t*43)+.55*cos(15*a-8*t);
    const c=dye(hue).multiplyScalar((.89+muscle*2+.21*crease)*(.53+.55*smooth(0,.5,p.y)));
    const k=clamp(b,0,joints.length-1), i=min(joints.length-2,Math.floor(k));
    return [p,c,joints[i],joints[i+1],k-i];
  }
  mesh.grid(sides,steps,sample,false,1,1.45);
}

function boneChain({bones,joint},names,centres) {
  const ids=names.map((name,i)=>joint(name,centres[i].clone()));
  const links=ids.map(i=>bones[i]);
  const axes=centres.slice(0,-1).map((p,i)=>centres[i+1].clone().sub(p).normalize());
  function set(...points) {
    for(let i=0;i<points.length;i++) {
      links[i].position.copy(points[i]);
      if(i<axes.length) links[i].quaternion.setFromUnitVectors(axes[i],
        points[i+1].clone().sub(points[i]).normalize());
    }
  }
  return {ids,links,set};
}

function finger(rig,skin,nails,wrist,side,index) {
  const offset=index-1.5;
  const x=wrist.x+side*.054*offset;
  const y=wrist.y, z=wrist.z;
  const scale=[.89,1,.97,.72][index];
  const base=v(x,y-.025,z+.14+.063*scale);
  const hinge=v(x+side*offset*.025,y-.121*scale,z+.316*scale);
  const end=v(hinge.x+side*offset*.01,y-.251*scale,hinge.z-.003);
  const tip=v(end.x-side*.009,y-.315*scale,end.z-.042*scale);
  const knuckle=rig.joint('Knuckle',base), hook=rig.joint('Hook',hinge);
  const b=rig.bones[knuckle], h=rig.bones[hook];
  const root=rig.bones[wrist.id];
  const first=base.clone().sub(wrist), second=hinge.clone().sub(base), third=tip.clone().sub(hinge);
  const mid=base.clone().lerp(hinge,.5), shaft=hinge.clone().lerp(end,.58);
  tendon(skin,[
    [wrist.x+side*offset*.022,y,z+.065,.024,0],
    [lerp(wrist.x,x,.74),y-.006,z+.133,.03,.008],
    [x,y-.024,base.z-.006,.023,.34],
    [x,y-.023,base.z+.004,.026,.59],
    [mid.x,mid.y+.006,mid.z,.018,1],
    [hinge.x,hinge.y+.012,hinge.z-.007,.018,1.29],
    [hinge.x,hinge.y,hinge.z,.021,1.55],
    [shaft.x,shaft.y,shaft.z+.003,.014,2],
    [end.x,end.y,end.z,.011,2]
  ],[wrist.id,knuckle,hook],9,22,.95,0x382e2b);
  const nail=end.clone().lerp(hinge,.17);
  nails.cord(8,7,t=>[nail.clone().lerp(tip,t).add(v(0,-.013*sin(t*PI),.011*sin(t*PI))),
    .0137*(1-t**1.45),dye(0x261921).lerp(dye(0x927966),t**3)],hook);
  const q=new Quaternion(), point=v();
  // The rendered claw and the hit test share this same three-link chain.
  return (time,lift,strike,spread)=>{
    const ripple=sin(time*8.46+index*.93);
    const curl=lift*(.24+.24*ripple+.12*index)-strike*.38+spread*.21;
    b.position.copy(first).applyQuaternion(root.quaternion).add(root.position);
    b.quaternion.copy(root.quaternion).multiply(q.setFromAxisAngle(X,curl));
    h.position.copy(second).applyQuaternion(b.quaternion).add(b.position);
    h.quaternion.copy(b.quaternion).multiply(q.setFromAxisAngle(X,
      lift*(.28+.47*cos(time*6.86+index))-.24*strike));
    point.copy(third).applyQuaternion(h.quaternion).add(h.position);
    return {point,b,h};
  };
}

function foreleg(rig,skin,nails,s) {
  const shoulder=v(s*.242,.677,.174), elbow=v(s*.503,.398,.133), wrist=v(s*.536,.315,.628);
  const chain=boneChain(rig,['Shoulder','Elbow','Wrist'],[shoulder,elbow,wrist]);
  const palm=chain.links[2];
  wrist.id=chain.ids[2];
  tendon(skin,[
    [s*.147,.699,.19,.08,0],[s*.231,.646,.183,.132,0],
    [s*.321,.589,.16,.121,0],[s*.407,.531,.128,.105,.08],
    [s*.458,.453,.115,.081,.26],[s*.506,.399,.139,.082,.51],
    [s*.515,.388,.216,.081,.79],[s*.514,.378,.299,.075,1],
    [s*.52,.351,.424,.056,1],[s*.533,.326,.564,.041,1.18],
    [s*.536,.315,.628,.05,1.55],[s*.536,.311,.672,.049,1.93],
    [s*.536,.303,.739,.038,2]
  ],chain.ids,20,37,1,0x372f2e);
  tendon(skin,[
    [wrist.x,.315,.619,.039,0],[wrist.x,.315,.667,.055,0],
    [wrist.x,.305,.746,.091,1],[wrist.x,.3,.78,.09,1],
    [wrist.x,.29,.813,.073,1],[wrist.x,.287,.825,.021,1]
  ],[wrist.id,wrist.id],18,12,.42);
  const digits=Array.from({length:4},(_,i)=>finger(rig,skin,nails,wrist,s,i));
  const shoulderNow=v(), elbowNow=v(), wristNow=v();
  const dir=v(), pole=v(), angles=new Euler();
  const points=[];
  return function pose(hand,ground) {
    const {x,z,altitude,lift,strike,spread,turn,roll,time,base}=hand;
    palm.position.set(x,0,z);
    palm.quaternion.setFromEuler(angles.set(.02-.24*strike,turn,roll,'YXZ'));
    let y=-Infinity;
    for(let i=0;i<digits.length;i++) {
      const {point}=points[i]=digits[i](time,lift,strike,spread);
      y=max(y,ground(point.x,point.z)-point.y);
    }
    y+=altitude;
    for(const {point,b,h} of points) {
      point.y+=y;
      b.position.y+=y;
      h.position.y+=y;
    }
    wristNow.set(x,y,z);
    shoulderNow.copy(base);
    // Solve the outward elbow after the leading fingertip has found snow.
    const length=dir.subVectors(wristNow,shoulderNow).length();
    dir.normalize();
    const reach=clamp(length,.128,.895);
    const along=(reach*reach+.39**2-.509**2)/(2*reach);
    const height=sqrt(max(0,.39**2-along**2));
    pole.set(.79*s,-.62,-.91);
    pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    elbowNow.copy(shoulderNow).addScaledVector(dir,along).addScaledVector(pole,height);
    chain.set(shoulderNow,elbowNow,wristNow);
    return points;
  };
}

function haunch(rig,skin,nails,side,random) {
  const hip=v(side*.223,.656,-.452), knee=v(side*.311,.415,-.234);
  const heel=v(side*.345,.186,-.598), pad=v(side*.365,.065,-.515);
  const chain=boneChain(rig,['Thigh','Stifle','Hock','Pad'],[hip,knee,heel,pad]);
  const paw=chain.ids[3];
  const stations=loft([
    [.189,.797,-.483,.052,.095,0],[.22,.713,-.478,.15,.166,0],
    [.259,.607,-.414,.153,.221,.1],[.287,.479,-.332,.138,.222,.33],
    [.311,.414,-.304,.119,.182,.62],[.331,.32,-.411,.093,.162,1],
    [.342,.247,-.535,.078,.099,1.57],[.345,.193,-.593,.067,.078,2],
    [.354,.134,-.565,.058,.068,2.4],[.365,.068,-.515,.065,.09,2.89],
    [.365,.031,-.502,.065,.06,3]
  ]);
  function fur(u,t) {
    const [x,y,z,w,h,b]=stations(t);
    const a=TAU*u;
    const pigment=dye(0x332c2e).lerp(dye(0x675343),.59*smooth(.17,.61,y));
    const k=clamp(b,0,3), i=min(2,Math.floor(k));
    return [v(side*x+w*cos(a),y,z+h*sin(a)),pigment,chain.ids[i],chain.ids[i+1],k-i];
  }
  skin.grid(23,25,fur,false,2.4,2);
  skin.guard(fur,940*rig.density,random,p=>.058*smooth(.08,.38,p.y),1);
  skin.oval(v(pad.x,.043,-.475),.088,.044,.117,dye(0x2a2526),paw);
  for(let i=0;i<4;i++) {
    const reach=[.163,.184,.174,.144][i], off=side*(i-1.5)*.045;
    skin.cord(9,8,t=>[v(pad.x+off*(.53+.47*t),.04+.013*sin(t*PI)-.015*t,
      pad.z+lerp(.044,reach,t)),.032-.009*t,dye(0x2c2324)],paw);
    nails.cord(7,6,t=>[v(pad.x+off,.031-.027*t*t,pad.z+reach-.016+.065*t),
      .015*(1-t*t),dye(0x180f17).lerp(dye(0x715645),t**2)],paw);
  }
  return ({x,z,y,pitch,rise,base})=>{
    const shift=z-pad.z;
    chain.set(base,v(side*.311+(x-pad.x)*.5,.415+.51*rise+.48*y,-.234+.45*shift),
      v(x-.02*side,.186+.88*y+.12*rise,-.598+shift),v(x,.065+y,z));
    chain.links[3].rotation.set(pitch,.085*side,0);
  };
}

export function limbs(rig) {
  const skin=surface(true,rig.key('limbs')), nails=surface(true,rig.key('nails')), random=Rand(833);
  const feet=[-1,1].map(side=>({
    side,foreleg:foreleg(rig,skin,nails,side),hind:haunch(rig,skin,nails,side,random)
  }));
  return {feet, build(skeleton) {
    const map=grain(8293,.9);
    return [skin.build('Bare fingers and haunches',{map,bumpMap:map,bumpScale:.00191,roughness:.83},skeleton),
      nails.build('Horn tips',{roughness:.39},skeleton)];
  }};
}
