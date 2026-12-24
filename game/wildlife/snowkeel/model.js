import {Bone, Skeleton} from 'three';
import {sculpt,vec,section,smoothstep as step,lerp,tau} from './sculpt.js';
import {face} from './face.js';

const {sin,cos,abs,pow,exp,max}=Math;
const ivory=0xefe3cf, slate=0x44434a;

// Transverse stations: Z, half-breadth, belly, spine. The compressed
// peduncle flattens into a pair of flukes, usually below the snow.
const trunk=[
  [-1.57,.026,.13,.15],[-1.49,.117,.07,.24],[-1.3,.183,.017,.32],
  [-1.07,.33,-.073,.50],[-.79,.448,-.136,.647],[-.48,.526,-.15,.762],
  [-.16,.539,-.137,.811],[.095,.523,-.086,.824],[.29,.477,-.022,.796],
  [.44,.412,.048,.766],[.56,.36,.113,.743],[.70,.321,.196,.731],
  [.825,.279,.259,.697],[.916,.222,.315,.647],[.99,.179,.35,.611],
  [1.052,.154,.383,.592],[1.113,.124,.401,.581],[1.149,.085,.425,.565],
  [1.167,.036,.461,.545],[1.17,.003,.5,.506]
];

function spineWeight(b,z) {
  if(z<-.65) return [b.hips,b.flukes,1-step(z,-1.34,-.68)];
  if(z<0) return [b.ribs,b.hips,1-step(z,-.65,.03)];
  if(z<.46) return [b.ribs,b.neck,step(z,.15,.46)];
  return [b.neck,b.head,step(z,.46,.74)];
}

function body({grid,paint,groom,frost},b) {
  function surface(u,v) {
    const [z,r,low,high]=section(trunk,v);
    const a=u*tau,s=sin(a),h=cos(a);
    // Full jowls, a flat ploughing underside and a narrow nose bridge.
    const cheek=step(z,.46,.81)*(1-step(z,.87,1.08));
    const brow=exp(-(((z-.87)/.103)**2+((h-.58)/.24)**2));
    const pad=step(z,.945,1.093);
    const x=r*s*(1+(.09*cheek+.11*pad)*(1-h)*.68+.086*brow);
    let y=lerp(low,high,.5+.5*h);
    y+=.024*brow-.03*pow(s,2)*cheek+.009*sin(3*a+z*13)*pow(s,2)*(1-pad);
    const root=step(z,-.848,-.438)*(1-step(z,.172,.58))*step(h,.72,1);
    y+=.084*root*root;
    const p=vec(x,y,z);
    const streak=.065*sin(17*a+z*14)+.058*sin(10*a-z*8)+.045*sin(37*a+z*19);
    const saddle=step(h+streak,.13+.37*cheek,.73+.27*cheek)*(1-step(z,.84,1.04));
    const cheekMask=step(z,.765,1.076)*(1-step(h,.17,.91)) * step(h,-.73,-.28);
    const c=paint(0xeee7d9).lerp(paint(0xa6a09d),step(h+streak,-.36,.63))
      .lerp(paint(0x373741),saddle).lerp(paint(0xffefd8),cheek*(.36+.44*brow))
      .lerp(paint(0x594847),cheekMask).lerp(paint(0x38363c),root*.87);
    // Underarm occlusion and dark shading at the waterline.
    const underarm=exp(-(((z-.21)/.35)**2+((abs(x)-.475)/.20)**2+((y-.28)/.24)**2));
    c.multiplyScalar((.54+.46*step(y,-.025,.39))*(1-.63*underarm)*(1+.59*streak));
    const w=spineWeight(b,z);
    if(z>.89 && h<-.34) w.splice(0,3,b.head,b.jaw,step(z,.89,1.13)*step(-h,.34,.64));
    return [p,c,w,8*u,v*6.4];
  }
  grid(64,84,surface);
  groom(surface,9100,({z,y})=>.071*step(y,.07,.38)*(1-step(z,.57,.97)));
  // A single thick, backward-swept blade. Its trailing edge curls under
  // the worn tip, the anterior edge grows straight out of the mantle.
  const blade=[
    [.486,-.915,.53,.238],[.70,-.724,.472,.187],[.849,-.615,.335,.164],
    [.986,-.585,.076,.09],[1.12,-.63,-.22,.058],[1.211,-.714,-.47,.038],
    [1.24,-.841,-.59,.033],[1.254,-.874,-.674,.021],[1.261,-.839,-.838,.001]
  ];
  const keel=(u,v)=>{
    const [y,back,front,w]=section(blade,v);
    const a=tau*u,t=.5-.5*cos(a);
    const z=lerp(back,front,t);
    const score=sin(21*a+v*5)+.57*sin(47*a+v*8);
    const x=sin(a)*w*(.74+.46*t+.045*score);
    const horn=step(v-.07*t,.38,.84)*.95+.21*(1-step(t,0,.1));
    const c=paint(0x35373f).lerp(paint(0x676772),.26+.2*score)
      .lerp(paint(0xceae8a),Math.min(1,horn*horn))
      .lerp(paint(0xf4e4cb),step(v,.647,.974));
    const weight=[b.ribs,z<0?b.hips:b.neck,step(abs(z),.083,.69)*(1-step(y,.644,.954))];
    return [vec(x,y,z),c,weight,4*u,2.1*v];
  };
  grid(56,37,keel);
  groom(keel,650,({y})=>.061*(1-step(y,.877,1.03)));
  frost(keel,29,r=>[.42+.16*r(),.132+.522*r()]);
  for(const sign of [-1,1]) {
    grid(19,15,(u,v)=>{
      const w=.155*pow(sin(Math.PI*v),.55)+.002;
      const x=.069+.161*v+sin(tau*u)*w;
      const y=.122+cos(u*tau)*w*.36-.053*v;
      const z=-1.24-.535*v+.047*sin(tau*u)*sin(v*Math.PI);
      return [vec(sign*x,y,z),paint(slate).multiplyScalar(1+.26*sin(tau*u*6)),[b.flukes],u,v];
    },sign>0);
  }
  return (angle,station)=>surface(angle/tau,station/(trunk.length-1))[0];
}

// The forelimb bends back at the elbow then forwards at the wrist. The
// rotating local cross-sections keep the pile continuous over the bend.
const forelimb=[
  [.254,.37,.354,.17,.152,2.01],[.393,.402,.285,.241,.229,2.02],
  [.55,.37,.217,.248,.232,1.84],[.699,.312,.206,.217,.219,1.35],
  [.81,.264,.287,.201,.18,.72],[.87,.221,.418,.173,.145,.297],
  [.89,.18,.553,.156,.118,.165],[.92,.133,.688,.18,.09,.143],
  [.944,.109,.771,.133,.063,.133],[.95,.099,.83,.052,.025,.113]
];

function paddle({grid,groom,frost,paint},b,sign) {
  function surface(u,v) {
    const [cx,cy,cz,rx,ry,angle]=section(forelimb,v);
    const a=u*tau, fold=sin(a*8+3*v)+sin(a*13-6*v)*.36;
    const radial=sin(a)*rx*(1+.024*fold);
    const p=vec(sign*(cx+radial*cos(angle)),cy+cos(a)*ry*(1+.043*fold),cz-radial*sin(angle));
    const c=paint(ivory).lerp(paint(0x9d9790),step(v+.056*fold,.14,.471))
      .lerp(paint(slate),step(v+.048*fold,.37,.72)).multiplyScalar((.78+.22*cos(a))*(1+.116*fold));
    const w=v<.4?[b.shoulder,b.elbow,step(v,.19,.433)]:[b.elbow,b.wrist,step(v,.55,.776)];
    return [p,c,w,u*4,v*3.1];
  }
  grid(36,37,surface,sign<0);
  groom(surface,2350,p=>.074*(1-step(p.z,.33,.609)),sign<0);
  frost(surface,98,r=>[.35*(r()-.47),.246+.58*r()]);

  const angles=[-1.10,-.58,-.16,.263,.745,1.264], reach=[.339,.441,.48,.452,.373,.29];
  const tips=[b.digits];
  function relative(a,r,y,side=0) {
    return vec(sign*(.916+r*sin(a)+side*cos(a)),y,.611+r*cos(a)-side*sin(a));
  }
  // Both faces of a scalloped web. The six raised knuckles ride above
  // the membrane and the claw roots fit just inside their dark cuticles.
  for(const upper of [-1,1]) {
    grid(60,12,(u,v)=>{
      const f=u*5,i=Math.min(4,Math.floor(f)),q=f-i;
      const edge=lerp(reach[i],reach[i+1],q)-.054*sin(q*Math.PI);
      const ridge=pow(cos(q*Math.PI),6);
      const r=lerp(.071,edge,v);
      const thickness=(.014+.034*(1-v)+.011*ridge)*(1-step(v,.909,1));
      const p=relative(lerp(angles[i],angles[i+1],q),r,.137-.101*v+upper*thickness);
      const c=paint(0x39343b).lerp(paint(0x696167),ridge*.74+.23*step(v,.78,1));
      return [p,c,[b.wrist,b.digits,step(r,.165,.353)],3.3*u,1.31*v];
    },upper*sign<0,false);
  }
  angles.forEach((angle,i)=>{
    const length=reach[i];
    grid(15,13,(u,v)=>{
      const a=u*tau;
      const l=lerp(.047,length+.016,v);
      const r=(.038+.009*sin(v*4)+.003*cos(v*14))*step(1-v,0,.127)+.006;
      const p=relative(angle,l,.142-.101*v+r*cos(a)*.82,r*sin(a));
      const c=paint(0x48414a).multiplyScalar((.75+.27*cos(a))*(1-.35*step(v,.77,.94))*
        (.92+.08*sin(41*v+.4*sin(a*3))));
      return [p,c,[b.wrist,b.digits,step(l,.165,.353)],u,v*1.6];
    },sign<0);
    grid(15,10,(u,v)=>{
      const a=u*tau;
      const score=.11*cos(a*7)+.09*sin(a*11);
      const r=.044*(1+score*.4)*pow(max(0,1-v*v),.63)+.001;
      const p=relative(angle,length-.049+v*(.146-.01*abs(i-2)),.055-.044*v*v+r*cos(a)*.77,r*sin(a));
      const c=paint(0x403839).lerp(paint(0xb39980),step(v,.12,.43)).lerp(paint(0xebd2ae),step(v,.43,.98))
        .multiplyScalar((1+score)*(.79+.23*cos(a)));
      return [p,c,tips,u,.61*v];
    },sign<0);
  });
}

export function createModel(quality) {
  const bones=[],joints={};
  function joint(name,parent,x,y,z) {
    const bone=new Bone();
    bone.name=name;
    bone.position.set(x,y,z);
    if(parent!==undefined) {
      const base=bones[parent];
      bone.position.sub(base.getWorldPosition(vec()));
      base.add(bone);
    }
    joints[name]=bone;
    return bones.push(bone)-1;
  }
  const ribs=joint('ribs',undefined,0,.39,.122);
  const hips=joint('hips',ribs,0,.336,-.311);
  const flukes=joint('flukes',hips,0,.19,-1.043);
  const neck=joint('neck',ribs,0,.449,.313);
  const head=joint('head',neck,0,.476,.676);
  const jaw=joint('jaw',head,0,.408,.92);
  const shape=sculpt(quality);
  const surface=body(shape,{ribs,hips,flukes,neck,head,jaw});
  face(shape,{head,jaw},joint,surface);
  for(const sign of [-1,1]) {
    const shoulder=joint('shoulder'+sign,ribs,sign*.383,.399,.288);
    const elbow=joint('elbow'+sign,shoulder,sign*.731,.281,.245);
    const wrist=joint('wrist'+sign,elbow,sign*.89,.179,.557);
    const digits=joint('digits'+sign,wrist,sign*.928,.112,.798);
    paddle(shape,{shoulder,elbow,wrist,digits},sign);
  }
  return {mesh:shape.build(new Skeleton(bones)),joints};
}
