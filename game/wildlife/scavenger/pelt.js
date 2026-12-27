import {Rand} from '../../../prototypes/valley-01/util.js';
import {surface, loft, v, dye, grain, TAU, smooth, lerp} from './surfaces.js';
const {sin,cos,abs,min,max}=Math;

// Z station, spine, breadth, height. A single skin runs from the seat
// across both shoulders and under the eyes to the paired lip cushions.
const profile=loft([
  [-.576,.41,.002,.003],[-.562,.422,.106,.129],[-.5,.436,.196,.222],
  [-.392,.449,.248,.273],[-.292,.456,.251,.274],[-.111,.433,.224,.239],
  [.049,.431,.223,.227],[.187,.449,.248,.239],[.262,.462,.25,.24],
  [.325,.493,.215,.215],[.381,.525,.189,.194],[.458,.551,.181,.18],
  [.515,.548,.175,.164],[.574,.54,.155,.145],[.617,.526,.128,.129],
  [.647,.511,.106,.112],[.701,.485,.083,.086],[.749,.465,.079,.065],
  [.793,.462,.062,.047],[.815,.465,.031,.023],[.82,.466,.002,.002]
]);

function marking(a,z,y) {
  const b=abs(a), ridge=.72+.12*sin(z*11+.5)+.058*cos(z*24);
  const gold=dye(0xc38342).lerp(dye(0xffcc79),smooth(.2,.8,z)*.71);
  const black=dye(0x171724).lerp(dye(0x3c302c),.46+.33*sin(b*2.7+z*9));
  const fleck=.026*sin(a*37+z*16)+.036*sin(a*59-z*41)+.018*cos(z*81+a*12);
  const flank=abs(b+fleck-ridge)-.151;
  const hip=abs(b+fleck-1.42-.2*cos(z*11))-.12;
  const blaze=abs(b+fleck-.46+smooth(.57,.74,z)*.26)-.131;
  const mask=abs(b+fleck-1.02+.1*sin(z*19))-.15;
  const band=1-smooth(-.09,.095,min(flank,max(hip,(z-.19)*2)));
  const brows=1-smooth(-.07,.08,min(blaze,max(mask,(z-.61)*5)));
  const bridge=smooth(.628,.794,z)*(1-smooth(.42,.93,b));
  const beard=smooth(.423,.565,z)*smooth(1.38,1.75,b);
  const stripe=lerp(band,brows,smooth(.3,.48,z));
  return black.lerp(gold,max(stripe,.44*beard,.78*bridge))
    .lerp(dye(0xb28e7b),smooth(.61,.782,z)*.35)
    .multiplyScalar(.42+.68*smooth(.22,.62,y));
}

export function sculptPelt(j,legs,skeleton,quality,key=()=>undefined) {
  const pelt=surface(true,key('pelt')), claws=surface(true,key('claws')), random=Rand(551139);
  const fine=quality==='phone' ? .34 : quality==='high' ? 1.24 : .88;
  function spine(u,t) {
    const [z,y,w,h]=profile(t), a=TAU*(u-.5), x=-w*sin(a);
    const cheek=smooth(.655,.75,z);
    const p=v(x,y+h*cos(a)-.011*cheek*Math.exp(-x*x*3500),z);
    p.x*=1+.18*cheek*smooth(.464,.44,p.y);
    const c=marking(a,z,p.y);
    // Cut in the orbital socket and the lower margin under the eye.
    const socket=Math.exp(-((z-.615)**2+(p.y-.584)**2)*560);
    p.x*=1-.087*socket;
    c.multiplyScalar(1-.72*socket);
    return z<.18 ? [p,c,j.rump,j.chest,smooth(-.28,.18,z)] :
      [p,c,j.chest,j.head,smooth(.22,.482,z)];
  }
  pelt.grid(80,68,spine,false,6,5);
  pelt.guard(spine,9560*fine,random,p=>(.048-.036*smooth(.34,.741,p.z))*
    (.62+.54*smooth(.18,.697,p.y)),-1,.27);

  // The short brush drops away from the top of the haunches.
  const brush=loft([[-.48,.497,.056],[-.54,.48,.079],[-.625,.436,.083],[-.686,.369,.075],
    [-.734,.303,.054],[-.759,.263,.004]]);
  function tail(u,t) {
    const [z,y,r]=brush(t), a=TAU*u;
    const p=v(.039*t+cos(a)*r,y-sin(a)*r*.85,z+sin(a)*r*.54);
    const gold=smooth(.27,.44,t)*(1-smooth(.55,.648,t));
    return [p,dye(0x27232a).lerp(dye(0xd39550),gold),j.rump,j.tail,smooth(0,.37,t)];
  }
  pelt.grid(20,16,tail,false,2);
  pelt.guard(tail,620*fine,random,()=>.046,1);

  for (const {side,fore,base,knee,pad,upper,lower,foot} of legs) {
    const quarter=loft([
      [.602,base.z-.012,.119,.047,.068,0], [.516,base.z,.134,.112,.129,0],
      [.402,base.z+.012,.151,.133,.165,.22], [.304,knee.z,.163,.111,.139,.82],
      [.236,knee.z+.005,.173,.091,.115,1], [.156,lerp(knee.z,pad.z,.63),.187,.078,.092,1.55],
      [.104,pad.z,.192,.076,.084,1.89],[.06,pad.z+.017,.197,.068,.075,2],
      [.035,pad.z+.021,.197,.043,.041,2]
    ]);
    function leg(u,t) {
      const [y,z,x,w,h,bend]=quarter(t);
      const a=TAU*u, footSpace=fore ? 1 : .92;
      const p=v(x*side+w*cos(a),y,z+h*sin(a)*footSpace);
      const streak=smooth(.364,.54,y)*smooth(.193,.297,abs(p.x));
      const c=dye(0x2d2627).lerp(dye(0x9d6136),streak*.39)
        .multiplyScalar(.63+.48*smooth(.058,.383,y));
      return bend<1 ? [p,c,upper,lower,bend] : [p,c,lower,foot,min(1,bend-1)];
    }
    pelt.grid(24,18,leg,false,2.4,2);
    pelt.guard(leg,1200*fine,random,p=>.051*smooth(.027,.175,p.y),1);
    // A broad planted palm, five unequal, splayed knuckles and hooked,
    // horn-tipped claws. Toe pads and nail tips stay on the same plane.
    const x=pad.x,z=pad.z;
    pelt.oval(v(x,.04,z+.013),.075,.041,.086,dye(0x271f1d),foot);
    for(let i=-2; i<=2; i++) {
      const reach=(fore?.131:.117)-.011*i*i-.003*i;
      const tip=x+i*.033*side;
      const baseColour=dye(0x583a33).multiplyScalar(.85+random()*.29);
      claws.cord(9,8,t=>[v(lerp(x,tip,.68+t*.32),.041+.015*sin(t*3)-.015*t,
        z+lerp(.042,reach,t)),.026*(1-.35*t)*(.93+.17*sin(4*t)),
        baseColour.clone().multiplyScalar(.83+.24*sin(t*17))],foot);
      claws.cord(8,7,t=>[v(tip+.004*i*side*t,.032+.006*sin(t*3.4)-.027*t,
        z+reach-.012+(fore?.069:.054)*t), .0145*(1-t*t*.99),
        dye(0x201c20).lerp(dye(0xab815f),t*t*.38)],foot);
    }
  }

  const map=grain(567821,4);
  return [
    pelt.build('Sable and honey',{map,bumpMap:map,bumpScale:.00125,roughness:.89},skeleton),
    claws.build('Digging claws',{roughness:.46},skeleton)
  ];
}
