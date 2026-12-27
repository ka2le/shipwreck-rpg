import {Bone, DoubleSide, Group, Skeleton} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {surface, loft, v, dye, smooth, grain, TAU, lerp} from '../scavenger/surfaces.js';
import {wings} from './wing.js';

const {sin,cos,abs,exp,max,PI}=Math;

// Z along spine, height, half breadth, half depth. The flight muscles
// swell both shoulders and run smoothly into the neck.
const trunk=loft([
  [-.419,-.046,.003,.003],[-.377,-.037,.076,.083],[-.31,-.023,.124,.125],
  [-.2,-.019,.155,.155],[-.082,-.006,.17,.176],[.028,.018,.162,.174],
  [.117,.034,.136,.152],[.172,.043,.115,.118],[.223,.063,.125,.129],
  [.277,.065,.119,.122],[.327,.055,.092,.087],[.358,.046,.069,.061],
  [.391,.043,.055,.042],[.423,.04,.031,.023],[.433,.04,.003,.003]
]);

function coat(u,t) {
  const [z,y,w,h]=trunk(t), a=TAU*(u-.5);
  const p=v(-sin(a)*w,y+h*cos(a),z);
  const muscle=exp(-((z-.025)**2)*76)*smooth(-.06,.105,p.y)*smooth(0,.116,abs(p.x));
  const socket=exp(-((z-.323)**2+(p.y-.086)**2)*784);
  p.x*=1+.126*muscle-.103*socket;
  const brow=smooth(.15,.303,z)*smooth(.75,1,cos(a));
  const chin=smooth(-.2,.3,z)*smooth(-.28,-1,cos(a));
  const flare=.062*cos(32*a+z*13)+.074*sin(21*a-z*7)+.073*cos(41*z+a*8);
  const flanks=smooth(.78,-.89,cos(a)+flare);
  const c=dye(0x30222b).lerp(dye(0x755143),.17+.54*flanks+.18*brow)
    .lerp(dye(0xbc9978),.37*chin)
    .lerp(dye(0xab665c),.79*smooth(.317,.413,z))
    .multiplyScalar((1-.78*socket)*(.96+flare));
  return [p,c,0,1,smooth(.098,.223,z)];
}

function ears(head,light,keep) {
  const ears=[];
  for (const side of [-1,1]) {
    const ear=new Group();
    ear.position.set(.079*side,.147,.226);
    head.add(ear);
    const flesh=surface(false,keep('ear'+side));
    function shell(t,u) {
      // A folded helix around a hollow, pink concha. The open face
      // turns outwards along its length, the tip rolls gently back.
      const k=sin(PI*t);
      const width=(.036*(1-t)+.058*k**.69)*(1-.187*t);
      const rim=u**6;
      const x=u*width, wrinkle=.0026*sin(27*t-2*u+.6*sin(7*t))*k;
      return v(side*(.119*t-.018*k+x),.324*t+.019*x-.011*u*k,
        -.065*t-.48*x-.03*k+.062*rim*k+.013*u*u+wrinkle);
    }
    flesh.grid(light ? 10 : 18,18,(u,t)=>{
      const x=2*u-1;
      const shade=.71+.22*cos(t*29-x*1.6)+.25*t;
      return [shell(t,x),dye(0x7f353b).lerp(dye(0xe4a2af),smooth(.065,.61,t))
        .lerp(dye(0xcc756f),.59*abs(x)**5).multiplyScalar(shade)];
    },side<0,1,1,false);
    for(const edge of [-1,1]){
      flesh.cord(6,16,t=>[shell(t,edge),.002+.008*(1-t)**1.5,
        dye(0x673936).lerp(dye(0xe3ad9c),.74*t)]);
    }
    for(let i=0;i<6;i++) {
      const start=.088+i*.092;
      flesh.cord(4,9,t=>[shell(start+.14*t+.054*sin(PI*t)+(i%2?.028:0),-.72+t*1.5),
        (.0031-.00036*i)*(1-.95*t),dye(0xb56363)]);
    }
    flesh.cord(6,9,t=>[shell(.05+.72*t,-.73+.25*sin(PI*t)),
      .006*(1-.92*t),dye(0xaa5e61)]);
    flesh.cord(9,8,t=>[v(side*(.008+.017*sin(PI*t)),.104*t,.015-.022*t),
      .018*(1-t**1.8),dye(0xc87d78)]);
    ear.add(flesh.build('Singlewing • pinna',{roughness:.65,side:DoubleSide,emissive:0x240914}));
    ears.push(ear);
  }
  return ears;
}

function face(head,light,keep) {
  const pinnae=ears(head,light,keep);
  const details=new Group();
  head.add(details);
  const [eyes,lids,catchlight,mouth]=['eyes','lids','glints','mouth'].map(part=>surface(false,keep(part)));
  const jaw=new Group(), blink=new Group();
  jaw.position.set(0,.01,.305);
  blink.position.y=.085;
  details.add(jaw,blink);
  const bridge=loft([
    [.362,.049,.043,.032],[.394,.054,.042,.034],[.416,.054,.041,.029],
    [.43,.048,.024,.021],[.436,.04,.002,.003]
  ]);
  lids.grid(24,18,(u,t)=>{
    const [z,y,w,h]=bridge(t), a=u*TAU;
    const crease=sin(t*27+cos(a))*.004*(1-t), ridge=.009*cos(a*3)*cos(a)**2;
    return [v(-sin(a)*(w+crease+.009*cos(a)),y+(h+crease+ridge)*cos(a),z),
      dye(0x7a3935).lerp(dye(0xc17474),.38+.23*cos(t*27)+.14*cos(a))];
  });
  // Open the lower lip separately. The tongue and rear hooks come
  // forward as the animal takes the strike.
  mouth.oval(v(0,-.008,.042),.053,.019,.076,dye(0x773f3d));
  mouth.oval(v(0,.005,.021),.052,.041,.045,dye(0x5c3032));
  mouth.oval(v(0,.005,.056),.049,.011,.061,dye(0x2a0a13));
  mouth.oval(v(0,.009,.071),.034,.009,.041,dye(0xbc5d66));
  for (const side of [-1,1]) {
    function orbit(x,y,depth) {
      return v(side*(.084+.673*x+.734*depth),.085+y+.124*x,.318-.734*x+.673*depth);
    }
    for(const dir of [-1,1]) {
      lids.cord(7,15,t=>[orbit(-.036*cos(t*PI),dir*.028*sin(t*PI),.003),
        .004+.005*sin(PI*t),dye(dir>0 ? 0x43222b : 0x975751)]);
    }
    eyes.grid(light ? 16 : 28,18,(u,t)=>{
      const a=TAU*u,b=t*PI,s=sin(b);
      const iris=smooth(.116,.16,t)*(1-smooth(.26,.34,t));
      const glow=.42-.29*sin(a)+.09*sin(23*a);
      return [orbit(.037*cos(a)*s,.032*sin(a)*s,.024*cos(b)),
        dye(0x0d070a).lerp(dye(0xf78626),iris*glow)];
    },side>0);
    catchlight.oval(orbit(-.008,.011,.022),.0056,.005,.0046,dye(0xfffaf0),0,8,6);
    catchlight.oval(orbit(.007,.012,.021),.002,.002,.002,dye(0xffeddb),0,6,4);
    lids.oval(v(side*.019,.058,.429),.01,.006,.003,dye(0x210f13),0,10,7);
    lids.cord(6,13,t=>[v(side*(.019+.013*cos(TAU*t)),.058+.008*sin(TAU*t)+.004*cos(TAU*t),
      .429-.004*cos(TAU*t)),.0033+.002*sin(TAU*t),dye(0xc2776b)]);
    lids.cord(7,11,t=>[v(side*(.063-.052*t),.009+.003*cos(PI*t),.351+.071*t),
      .005+.005*sin(PI*t),dye(0x42161d)]);
    for(let i=0; i<3; i++){
      const radius=.004+(i===1?.0023:0);
      lids.cord(7,6,t=>[v(side*(.044-.006*i-.006*t),.016-t*radius*4,
        .365+i*.019+.009*sin(PI*t)),radius*(1-.96*t),dye(0xffdfb5)]);
    }
    for(let i=0;i<(light ? 5 : 10);i++){
      const k=i*.74, z=.371+.016*sin(k);
      const start=v(side*(.063-.011*sin(k)),.024+.018*cos(1.33*k),z);
      lids.oval(start,.0026,.0023,.003,dye(0x5e2e2e),0,5,4);
      lids.cord(4,6,t=>[v(start.x+side*(.097+.041*cos(3*k))*t,
        start.y+.061*sin(k)*t+.012*sin(PI*t),z+.061*cos(k)*t),
        .00124*(1-.92*t),dye(0xa56656).lerp(dye(0xffdfba),.85*t)]);
    }
  }
  jaw.add(mouth.build('Singlewing • lower lip',{roughness:.41}));
  details.add(lids.build('Singlewing • muzzle',{roughness:.46}));
  const glass=eyes.build('Singlewing • amber',{roughness:.153});
  const gleam=catchlight.build('Singlewing • eye glints',{emissive:0xd9eeff});
  glass.position.y=gleam.position.y=-.085;
  blink.add(glass,gleam);
  return (time,alert,bite,down,wind,near)=>{
    details.visible=near;
    blink.scale.y=1-.987*max(down,smooth(.985,1,cos(1.71*time-2.6))*(1-alert));
    jaw.rotation.x=-.115+.038*sin(time*6.17)+.76*bite+.14*down;
    for (let i=0;i<2;i++) {
      const b=pinnae[i], side=i ? 1 : -1;
      b.rotation.x=.084*cos(time*4.34+i)-.54*wind-.66*down+.097*alert;
      b.rotation.z=side*(.129*alert-.17*wind-.076*sin(time*3.47+2*i)-.41*down);
      b.rotation.y=side*(.14*cos(time*3.37+3*i)+.23*sin(time*8.46+i)**9);
    }
  };
}

function hindquarters(coat,light,key) {
  const tail=loft([[-.332,-.043,.044],[-.42,-.057,.031],[-.52,-.084,.019],
    [-.68,-.102,.012],[-.883,-.141,.007],[-1.11,-.193,.001]]);
  coat.grid(11,24,(u,t)=>{
    const [z,y,r]=tail(t), a=TAU*u;
    const p=v(r*cos(a),y-r*sin(a),z);
    const c=dye(0x663935).lerp(dye(0xc68465),.37*t+.12*cos(t*45));
    if (t<.27) return [p,c,0,2,smooth(0,.27,t)];
    return t<.58 ? [p,c,2,3,smooth(.27,.58,t)] : [p,c,3,4,smooth(.58,.93,t)];
  },false,1,3);
  const hooks=surface(true,key);
  for(const side of [-1,1]) {
    const b=side>0 ? 5 : 6;
    const leg=loft([[-.207,-.082,.088,.053],[-.256,-.114,.105,.054],
      [-.309,-.137,.113,.048],[-.341,-.18,.109,.024],[-.375,-.2,.105,.02]]);
    coat.grid(14,11,(u,t)=>{
      const [z,y,x,r]=leg(t), a=TAU*u;
      return [v(side*x+r*cos(a),y-r*sin(a),z),dye(0x57362f).lerp(dye(0xb66e5b),t**3),
        0,b,smooth(.07,.59,t)];
    },false,1,1);
    // Five curling toes. Each tip turns back on itself.
    for(let i=-2; i<=2; i++) {
      const length=.072-.006*i*i, wide=i*.013;
      hooks.cord(light ? 5 : 7,7,t=>[v(side*(.104+wide*(t+.25)),
        -.196-.059*t-.01*sin(PI*t),-.364-length*t),
        .011*(1-.39*t)*(.93+.12*cos(14*t)),dye(0x985140)],b);
      hooks.cord(6,6,t=>[v(side*(.104+wide*1.25),-.255+.037*t-.003*sin(PI*t),
        -.364-length-.021*sin(PI*t*.84)),.0078*(1-.98*t),
        dye(0x462524).lerp(dye(0xebbc91),t*t*.74)],b);
    }
  }
  return hooks;
}

export function bat(quality,patagium,flock=false) {
  const light=quality==='phone', model=new Group(), keep=part=>flock ? 'bat-'+part+'-'+quality : undefined;
  model.name='Singlewing';
  const pins=[v(),v(0,.046,.168),v(0,-.07,-.417),v(0,-.1,-.614),
    v(0,-.141,-.869),v(.104,-.115,-.26),v(-.104,-.115,-.26)];
  const body=new Group();
  model.add(body);
  const bones=pins.map(p=>{
    const bone=new Bone();
    bone.position.copy(p);
    body.add(bone);
    return bone;
  });
  // Three linked caudals allow the tail to trail a bank.
  for (const i of [3,4]) {
    bones[i-1].add(bones[i]);
    bones[i].position.sub(pins[i-1]);
  }
  const head=new Group();
  head.position.copy(pins[1]).negate();
  bones[1].add(head);
  const animate=face(head,light,keep);
  model.updateMatrixWorld(true);
  const rig=new Skeleton(bones);
  const pelt=surface(true,keep('pelt')), guard=surface(true,keep('guard'));
  pelt.grid(light ? 36 : 52,light ? 33 : 53,coat,false,3,4);
  guard.guard(coat,light ? 2090 : quality==='high' ? 7700 : 5380,Rand(157),p=>
    lerp(.041,.009,smooth(.119,.361,p.z))*smooth(.37,.33,p.z),-1,.21);
  const toes=hindquarters(pelt,light,keep('toes'));
  const fur=grain(734,4.7);
  const skin=pelt.build('Singlewing • velvet',{map:fur,bumpMap:fur,bumpScale:.0011,roughness:.84},rig);
  skin.castShadow=true;
  const details=new Group();
  details.add(toes.build('Singlewing • talons',{roughness:.43},rig),
    guard.build('Singlewing • guard hairs',{roughness:.93},rig));
  body.add(skin,details);
  const sail=wings(model,light,patagium,keep);
  body.scale.setScalar(1.13);

  function pose(a,down,near) {
    const {phase,time,yaw,roll,dive,alert,bank}=a;
    details.visible=near;
    const live=1-down;
    model.rotation.set(lerp(a.pitch,.083,down),yaw,roll*live+.048*down,'YXZ');
    bones[1].rotation.set((.042+sin(phase-.54)*.04+.402*alert-.17*dive)*live,
      (a.look+.09*sin(time*2.35)*(1-alert))*live,-.74*roll*live);
    for(let i=2;i<=4;i++) {
      bones[i].rotation.y=(.143*sin(phase*.54-i*.92)+.343*bank)*live+.11*down;
      bones[i].rotation.x=(.087*sin(phase-i*.67)+.027-.14*dive)*live+.085*down;
    }
    for(let i=5;i<=6;i++) {
      const side=i===5?1:-1;
      bones[i].rotation.x=.13*sin(phase+side*.4)+.19+.44*dive+.38*down;
      bones[i].rotation.y=side*(.077+.28*dive);
    }
    animate(time,alert,max(.64*alert,dive),down,dive,near);
    sail(a,down);
  }
  return {model,pose,muzzle:()=>head.localToWorld(v(0,.01,.398))};
}
