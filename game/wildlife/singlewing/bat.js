import {Bone, DoubleSide, Group, Skeleton} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {surface, loft, v, dye, smooth, grain, TAU, lerp} from '../scavenger/surfaces.js';
import {wings} from './wing.js';

const {sin,cos,abs,exp,max,PI}=Math;

// Z along spine, height, half breadth, half depth. The flight muscles
// swell both shoulders and run smoothly into the neck.
const trunk=loft([
  [-.419,-.046,.003,.003],[-.377,-.037,.076,.083],[-.31,-.023,.124,.125],
  [-.2,-.019,.154,.146],[-.082,-.006,.183,.186],[.028,.018,.185,.193],
  [.117,.034,.164,.172],[.172,.043,.134,.134],[.223,.063,.143,.134],
  [.277,.065,.139,.129],[.327,.055,.108,.094],[.358,.046,.078,.062],
  [.391,.043,.055,.042],[.423,.04,.031,.023],[.433,.04,.003,.003]
]);

function coat(u,t) {
  const [z,y,w,h]=trunk(t), a=TAU*(u-.5);
  const p=v(-sin(a)*w,y+h*cos(a),z);
  const muscle=exp(-((z-.025)**2)*76)*smooth(-.06,.105,p.y)*smooth(0,.116,abs(p.x));
  const socket=exp(-((z-.323)**2+(p.y-.086)**2)*784);
  p.x*=1+.126*muscle-.103*socket;
  const cheek=exp(-((z-.32)**2+(p.y-.027)**2)*895);
  p.x*=1+.066*cheek;
  const ripple=.052*cos(32*a+z*13)+.074*sin(21*a-z*7)+.073*cos(41*z+a*8);
  const bib=smooth(.52,-.96,cos(a)+ripple);
  const collar=exp(-((z-.131+.043*bib+.032*ripple+.022*cos(4*a))**2)*156);
  const blaze=smooth(.219,.3,z)*smooth(.94,1,cos(a));
  const mask=exp(-((z-.315)**2+(p.y-.091)**2)*298);
  const c=dye(0x30202a).lerp(dye(0x794329),.49*bib+.18*ripple)
    .lerp(dye(0xc97735),collar*.87)
    .lerp(dye(0xf7cb8f),.68*collar*bib+.41*cheek+.58*blaze)
    .lerp(dye(0x201624),.82*mask)
    .lerp(dye(0x71433d),smooth(.337,.396,z))
    .multiplyScalar((1-.71*socket)*(.99+ripple));
  return [p,c,0,1,smooth(.098,.223,z)];
}

function ears(head,light,keep) {
  const ears=[];
  for (const side of [-1,1]) {
    const ear=new Group();
    ear.position.set(.089*side,.132,.229);
    head.add(ear);
    const flesh=surface(false,keep('ear'+side));
    function shell(t,u) {
      // A folded helix around a hollow, pink concha. The open face
      // turns outwards along its length, the tip rolls gently back.
      const k=sin(PI*t);
      const notch=side>0 ? .014*exp(-((t-.702)**2)*1400) : .009*exp(-((t-.48)**2)*1600);
      const width=(.042*(1-t)+.087*k**.86)*(1-.39*t)-notch*smooth(.27,.91,u);
      const rim=u**6;
      const x=u*width, wrinkle=.0042*sin(39*t-2*u+.6*sin(7*t))*k;
      return v(side*(.143*t-.022*k+x),.312*t+.029*x-.026*u*k,
        -.082*t**2-.43*x-.043*k+.081*rim*k+.019*u*u+wrinkle);
    }
    flesh.grid(light ? 12 : 20,light ? 19 : 26,(u,t)=>{
      const x=2*u-1;
      const shade=.8+.24*cos(t*39-x*2+.6*sin(7*t))-.084*cos(t*87+x);
      const tip=smooth(.57,.96,t);
      return [shell(t,x),dye(0x411a24).lerp(dye(0xed8d4a),smooth(.082,.62,t))
        .lerp(dye(0x512639),.83*tip)
        .lerp(dye(0x2a1923),.87*abs(x)**4).multiplyScalar(shade)];
    },side<0,1,1,false);
    for(const edge of [-1,1]){
      flesh.cord(6,16,t=>[shell(t,edge),.002+.013*(1-t)**1.05,
        dye(0x2d1f24).lerp(dye(0xcd8754),.6*t*t)]);
    }
    for(let i=0;i<6;i++) {
      const start=.135+i*.078;
      flesh.cord(4,9,t=>[shell(start+.19*t+.022*sin(PI*t),-.72+t*1.34).add(v(0,0,.002)),
        (.0037-.0003*i)*(1-.89*t),dye(0xa34b36).lerp(dye(0xdb723c),t)]);
    }
    flesh.cord(6,9,t=>[shell(.05+.72*t,-.73+.25*sin(PI*t)),
      .006*(1-.92*t),dye(0xe69659)]);
    flesh.cord(9,8,t=>[v(side*(.008+.033*sin(PI*t)),.126*t,.019-.032*t),
      .019*(1-t**1.8),dye(0xb95d3f)]);
    ear.add(flesh.build('Singlewing • pinna',{roughness:.65,side:DoubleSide,emissive:0x210c0a}));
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
  blink.position.y=.095;
  details.add(jaw,blink);
  const bridge=loft([
    [.362,.049,.043,.032],[.394,.054,.042,.034],[.416,.054,.041,.029],
    [.43,.048,.024,.021],[.436,.04,.002,.003]
  ]);
  lids.grid(24,18,(u,t)=>{
    const [z,y,w,h]=bridge(t), a=u*TAU;
    const crease=sin(t*27+cos(a))*.004*(1-t), ridge=.009*cos(a*3)*cos(a)**2;
    return [v(-sin(a)*(w+crease+.009*cos(a)),y+(h+crease+ridge)*cos(a),z),
      dye(0x38222a).lerp(dye(0x995749),.39+.23*cos(t*27)+.16*cos(a))];
  });
  // A lance-shaped nose leaf rises between the nostrils, with parallel
  // cartilage ridges down the centre and a fluted amber edge.
  const leaf=loft([[.05,.036,.425],[.076,.046,.43],[.099,.033,.41],
    [.122,.024,.386],[.151,.017,.372],[.19,.001,.346]]);
  lids.grid(19,16,(u,t)=>{
    const [y,w,z]=leaf(t),a=TAU*u;
    const h=(.008+.004*cos(6*a)*sin(PI*t))*(1-t**4);
    return [v(w*cos(a),y,z-h*sin(a)),dye(0x4c2630).lerp(dye(0xd08c59),.74*t+.2*cos(6*a))];
  });
  // Open the lower lip separately. The tongue and rear hooks come
  // forward as the animal takes the strike.
  mouth.oval(v(0,-.008,.042),.056,.022,.076,dye(0x4f2528));
  mouth.oval(v(0,.005,.021),.052,.041,.045,dye(0x5c3032));
  mouth.oval(v(0,.012,.056),.05,.016,.06,dye(0x240815));
  lids.oval(v(0,.001,.365),.053,.024,.047,dye(0x1e0810));
  mouth.oval(v(0,.023,.071),.034,.009,.041,dye(0xbc5d66));
  for (const side of [-1,1]) {
    function orbit(x,y,depth) {
      return v(side*(.086+.791*x+.61*depth),.095+y+.226*x,.32-.61*x+.791*depth);
    }
    for(const dir of [-1,1]) {
      lids.cord(7,15,t=>[orbit(-.038*cos(t*PI),dir*.025*sin(t*PI),.008),
        .005+.005*sin(PI*t),dye(dir>0 ? 0x2c181f : 0x774938)]);
    }
    lids.cord(8,16,t=>[orbit(-.053+.091*t,.028+.014*sin(t*PI),.004),
      .004+.012*sin(PI*t),dye(0x6a3728).lerp(dye(0xeab45c),sin(PI*t)**3)]);
    eyes.grid(light ? 16 : 24,16,(u,t)=>{
      const a=TAU*u,b=t*PI,s=sin(b);
      const iris=smooth(.12,.19,t)*(1-smooth(.24,.33,t));
      const glow=.58-.31*sin(a)+.15*sin(17*a);
      return [orbit(.033*cos(a)*s,.024*sin(a)*s,.023*cos(b)),
        dye(0x0d070a).lerp(dye(0xff9f1f),iris*glow)];
    },side>0);
    catchlight.oval(orbit(-.008,.009,.022),.0056,.005,.0046,dye(0xfffaf0),0,8,6);
    catchlight.oval(orbit(.007,.012,.021),.002,.002,.002,dye(0xffeddb),0,6,4);
    lids.oval(v(side*.023,.062,.437),.013,.009,.005,dye(0x150810),0,10,7);
    lids.cord(6,13,t=>[v(side*(.023+.015*cos(TAU*t)),.062+.011*sin(TAU*t)+.005*cos(TAU*t),
      .436-.002*cos(TAU*t)),.0046+.002*sin(TAU*t),dye(0x885149)]);
    lids.cord(7,11,t=>[v(side*(.063-.052*t),.009+.003*cos(PI*t),.351+.071*t),
      .005+.005*sin(PI*t),dye(0x42161d)]);
    for(let i=0; i<3; i++){
      const radius=i===1?.0105:.005;
      lids.cord(8,8,t=>[v(side*(.053-.009*i-.008*t*t),.018-t*radius*5.65,
        .38+i*.018+.012*sin(PI*t)),radius*(1-.98*t**1.56),dye(0x944936).lerp(dye(0xffe8bd),smooth(.04,.44,t))]);
      mouth.cord(6,5,t=>[v(side*(.04-.009*i),.014+.021*t,.078+.016*i),
        .006*(1-.97*t),dye(0xf6d8b2)]);
    }
    for(let i=0;i<(light ? 4 : 7);i++){
      const k=i*.74, z=.371+.016*sin(k);
      const start=v(side*(.063-.011*sin(k)),.024+.018*cos(1.33*k),z);
      lids.oval(start,.0026,.0023,.003,dye(0x5e2e2e),0,5,4);
      lids.cord(4,6,t=>[v(start.x+side*(.081+.037*cos(3*k))*t,
        start.y+.061*sin(k)*t+.012*sin(PI*t),z+.061*cos(k)*t),
        .00117*(1-.92*t),dye(0xa56656).lerp(dye(0xffdfba),.85*t)]);
    }
  }
  jaw.add(mouth.build('Singlewing • lower lip',{roughness:.41}));
  details.add(lids.build('Singlewing • muzzle',{roughness:.46}));
  const glass=eyes.build('Singlewing • amber',{roughness:.153});
  const gleam=catchlight.build('Singlewing • eye glints',{emissive:0xd9eeff});
  glass.position.y=gleam.position.y=-.095;
  blink.add(glass,gleam);
  return (time,alert,bite,down,wind,near,hang,stir)=>{
    details.visible=near;
    blink.scale.y=1-.987*max(down,hang*(1-stir),smooth(.985,1,cos(1.71*time-2.6))*(1-alert));
    jaw.rotation.x=-.051+.048*sin(time*6.17)+.98*bite+.14*down;
    for (let i=0;i<2;i++) {
      const b=pinnae[i], side=i ? 1 : -1;
      const twitch=sin(time*8.46+i)**9;
      b.rotation.x=.093*cos(time*4.34+i)-.75*wind-.73*down+.19*alert-.5*hang*(1-stir);
      b.rotation.z=side*(.176*alert-.24*wind-.09*sin(time*3.47+2*i)-.41*down-.35*hang*(1-stir));
      b.rotation.y=side*(.14*cos(time*3.37+3*i)+.23*twitch+.37*stir);
    }
  };
}

function hindquarters(coat,light,key) {
  const tail=loft([[-.332,-.043,.044],[-.39,-.06,.029],[-.45,-.082,.019],
    [-.5,-.102,.012],[-.55,-.126,.006],[-.61,-.153,.001]]);
  coat.grid(9,18,(u,t)=>{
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
    // The thin tail membrane can cup air between the outstretched legs.
    coat.grid(8,10,(u,t)=>{
      const [z,y]=tail(.9*t);
      const p=v(0,y,z).lerp(v(side*(.083+.023*t),-.08-.129*t,-.25-.133*t),u);
      p.z+=.043*sin(PI*u)*t**3;
      return [p,dye(0x914737).lerp(dye(0x4a242c),u),3,b,u];
    },side<0,1,1,false);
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

export function bat(quality,patagium,flock=false,slot=0) {
  const light=quality==='phone', model=new Group(), keep=part=>flock ? 'bat-'+part+'-'+quality : undefined;
  model.name='Singlewing';
  const pins=[v(),v(0,.046,.168),v(0,-.07,-.39),v(0,-.1,-.5),
    v(0,-.126,-.55),v(.104,-.115,-.26),v(-.104,-.115,-.26)];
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
  guard.guard(coat,light ? 2270 : quality==='high' ? 8230 : 5620,Rand(157),p=>{
    const mane=exp(-((p.z-.128)**2)*136);
    return (.034+(.049+.013*cos(p.x*48+p.y*28))*mane)*smooth(.373,.214,p.z);
  },-1,.23);
  const toes=hindquarters(pelt,light,keep('toes'));
  const fur=grain(734,4.7);
  // Members of the flock share one coat and wing pattern, in different shades of russet.
  const color=flock ? [0xe5b3a5,0xfff8ea,0xeccfbe,0xcc9d95,0xffe6cb][slot%5] : 0xffffff;
  const skin=pelt.build('Singlewing • velvet',{color,map:fur,bumpMap:fur,bumpScale:.0011,roughness:.84},rig);
  skin.castShadow=true;
  const details=new Group();
  details.add(toes.build('Singlewing • talons',{roughness:.43},rig),
    guard.build('Singlewing • guard hairs',{color,roughness:.93},rig));
  body.add(skin,details);
  const sail=wings(model,light,patagium,keep,color);
  body.scale.setScalar(1.13);

  function pose(a,down,near) {
    const {phase,time,yaw,roll,dive,alert,bank,hang=0,stir=0}=a;
    details.visible=near;
    const live=1-down;
    const breathe=sin(time*2.72);
    const twist=slot%2?-1:1;
    model.rotation.set(lerp(lerp(a.pitch,.083,down),PI/2+.033*breathe,hang),yaw,
      lerp(roll*live+.048*down,twist*PI,hang),'YXZ');
    body.scale.y=1.13+.028*breathe*hang;
    const search=sin(time*2.35);
    bones[1].rotation.set(lerp((.054+sin(phase-.54)*.04+.429*alert-.17*dive+.25*a.brake*(1-alert))*live,
      .97+.32*stir+.055*breathe,hang),
      lerp(a.look+.09*search*(1-alert),-a.look*stir+.14*search,hang)*live,
      lerp(-.74*roll*live,.048*sin(time*2.9)+.16*stir*search,hang));
    for(let i=2;i<=4;i++) {
      bones[i].rotation.y=(.143*sin(phase*.54-i*.92)+.343*bank)*live+.11*down;
      bones[i].rotation.x=lerp((.087*sin(phase-i*.67)+.027-.14*dive)*live+.085*down,-.67,hang);
    }
    for(let i=5;i<=6;i++) {
      const side=i===5?1:-1;
      bones[i].rotation.x=lerp(.13*sin(phase+side*.4)+.19+.44*dive+.38*down,-.054,hang);
      bones[i].rotation.y=side*(.077+.28*dive);
    }
    animate(time,alert,max(.79*alert,dive,.3*stir),down,dive,near,hang,stir);
    sail(a,down);
  }
  return {model,pose,muzzle:()=>head.localToWorld(v(0,.01,.398))};
}
