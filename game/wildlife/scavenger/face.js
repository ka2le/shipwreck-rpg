import {Group} from 'three';
import {surface,loft,v,dye,grain,TAU,smooth,lerp} from './surfaces.js';
const {sin,cos,exp}=Math;

// The cheek is gathered at the back of the lip. Store the two rest shapes
// in the same topology so the folds stretch across the widening barrel.
function gusset(side,map,key) {
  function shape(load) {
    const hide=surface(false,key('cheek'+side+load));
    const profile=loft([
      [.262,.202,.55,.002,.003], [.27,.209,.548,.045,.054],
      [.298,.217,.551,.075,.082], [.367,.225,.566,.091,.106],
      [.431,.202,.585,.091,.11], [.478,.163,.59,.071,.108],
      [.509,.123,.583,.061,.084], [.529,.102,.573,.028,.05],
      [.54,.096,.568,.003,.003]
    ]);
    hide.grid(88,36,(u,t)=>{
      const [y,x,z,w,h]=profile(t);
      const a=TAU*u, around=cos(a), front=-sin(a);
      const belly=Math.max(0,sin(Math.PI*t))**.61;
      const pinch=exp(-((around-.14)**2)*14)*smooth(.2,.8,front)*(1-load);
      const crease=sin(9*a+3.1*t+.68*sin(t*6.4-a))+.51*sin(19*a+6*t)
        +.28*sin(36*a-8*t+2*sin(12*t))+.15*cos(65*t+13*a);
      const pleat=crease*belly*lerp(.122,.061,load);
      const stretch=belly*load;
      const p=v(
        side*(x+.012*stretch+w*(around*(1+pleat+.82*stretch)-.12*belly*t)),
        y-.036*load*(1-t)+.014*around*belly+.004*pleat,
        z+h*(front*(1+pleat+.51*stretch)-pinch*.84)
      );
      const c=dye(0x582e20).lerp(dye(0xab6434),.68*belly+.22*t)
        .lerp(dye(0x56291b),.63*smooth(.54,.8,t));
      const mottling=.094*sin(24*a+4*t)+.07*sin(55*t-7*a)+.04*sin(106*t+31*a);
      c.multiplyScalar((.82+.19*crease+mottling-.41*pinch)*(.44+.73*smooth(.25,.42,y)));
      return [p,c];
    },side<0,2.1,1.31);
    return hide.build('Ochre cheek',{map,bumpMap:map,bumpScale:.00125,roughness:.55});
  }
  const cheek=shape(0), full=shape(1);
  for(const name of ['position','normal']) {
    cheek.geometry.morphAttributes[name]=[full.geometry.attributes[name]];
  }
  cheek.updateMorphTargets();
  full.material.dispose();
  const pivot=new Group();
  pivot.position.set(.13*side,.532,.593);
  cheek.position.copy(pivot.position).negate();
  pivot.add(cheek);
  return {pivot,cheek};
}

function muzzle(head,jaw,black,key) {
  const tips=surface(false,key('teeth')), nose=surface(false,key('nose'));
  const bridge=loft([[.777,.465,.023,.02],[.792,.471,.041,.03],
    [.814,.47,.045,.028],[.83,.466,.033,.023],[.837,.466,.001,.001]]);
  nose.grid(26,12,(u,t)=>{
    const [z,y,w,h]=bridge(t),a=TAU*u;
    const c=dye(0x21161a).lerp(dye(0x593627),smooth(-.23,1,cos(a))*.63);
    return [v(-sin(a)*w*(.91+.2*cos(a)),y+h*cos(a),z),c];
  });
  const gums=surface(false,key('gums'));
  gums.oval(v(0,.414,.709),.065,.022,.086,dye(0x27131a));
  gums.oval(v(0,.397,.715),.061,.021,.081,dye(0x734937));
  gums.oval(v(0,.431,.724),.049,.011,.065,dye(0xc56661));
  jaw.add(gums.build('Jaw',{roughness:.56}));
  for(const side of [-1,1]) {
    black.oval(v(side*.021,.469,.831),.011,.0085,.0054,dye(0x0b0809));
    for(let i=0; i<3; i++) {
      const sharp=i===1;
      tips.cord(7,5,t=>[v(side*(.057-.002*t),.431-t*(sharp?.043:.023),
        .705+i*.026-.009*t*t), (sharp?.009:.007)*(1-t*.98),dye(0xffdfac)],0);
    }
    const whiskers=surface(false,key('whiskers'+side));
    for(let i=0; i<12; i++) {
      const start=v(side*(.084-.011*(i%3)),.433+.007*(i%4),.757+.014*(i%3));
      black.oval(start,.004,.003,.004,dye(0x432829),0,6,4);
      const k=i/11;
      whiskers.cord(4,6,t=>[
        v(start.x+side*(.136+.039*sin(i*1.72))*t,
          start.y+t*(.178*k-.099)+.019*sin(3.21*t),start.z+(.021+.037*cos(i*2))*t),
        .00165*(1-.89*t),dye(0x9a6f51).lerp(dye(0xffefbf),t**.5)
      ]);
    }
    head.add(whiskers.build('Whiskers'));
  }
  head.add(tips.build('Ivory'),nose.build('Wet nose',{roughness:.28}));
}

export function sculptFace(head,key=()=>undefined) {
  const [black,eyes,pinpoints,ear]=['black','eyes','glints','ear'].map(part=>surface(false,key(part)));
  const jaw=new Group(), lids=new Group(), ears=new Group();
  head.add(jaw,lids,ears);
  jaw.position.set(0,.432,.623);
  const chin=new Group();
  chin.position.copy(jaw.position).negate();
  jaw.add(chin);
  muzzle(head,chin,black,key);
  const hide=grain(86574,2);
  const bags=[];
  for(const side of [-1,1]) {
    const bag=gusset(side,hide,key);
    bags.push(bag);
    head.add(bag.pivot);
    // Concave ear with a turned-over rim, russet inner hair and pale fringe.
    const edge=loft([[.001,-.031],[.55,-.023],[.86,.006],[.94,.014],
      [1,.009],[.94,-.01],[.55,-.033],[.001,-.048]]);
    ear.grid(32,16,(u,t)=>{
      const [r,h]=edge(t), a=TAU*u;
      const c=dye(0x301c19).lerp(dye(0x9b5b43),.5*r)
        .lerp(dye(0xebbc88),smooth(.21,.435,t)*(1-smooth(.5,.71,t)));
      const x=.044*r*cos(a)+.015*r*sin(a);
      return [v((.154+x+.52*h)*side,.661+.066*r*sin(a),
        .494-.58*x+h-.018*r*sin(a)),c];
    },side>0);

    const centre=v(side*.097,.582,.613);
    const out=v(.674*side,.09,.734), across=v(.734*side,0,-.674);
    function orbit(x,y,h) {
      return centre.clone().addScaledVector(out,h).addScaledVector(across,x).add(v(0,y+.12*x,0));
    }
    for (const top of [-1,1]) {
      black.cord(8,15,t=>[orbit(-.036*cos(t*Math.PI),top*.023*sin(t*Math.PI),.016),
        (.003+.005*sin(t*Math.PI))*(top===1?1.13:.8),
        dye(top===1?0x26171a:0x49332b)]);
    }
    eyes.grid(24,16,(u,t)=>{
      const a=TAU*u,b=Math.PI*t,r=sin(b);
      const iris=smooth(.15,.24,t)*(1-smooth(.26,.41,t));
      return [orbit(.032*r*cos(a),.024*r*sin(a),.026*cos(b)),
        dye(0x09070a).lerp(dye(0x9a4f23),iris*(.59-.31*sin(a)))];
    },side>0);
    pinpoints.oval(orbit(-.008,.009,.023),.005,.0046,.005,dye(0xe4f6ff),0,8,6);
    pinpoints.oval(orbit(.007,.012,.022),.002,.002,.002,dye(0xffebe0),0,6,4);
  }
  const sockets=black.build('Eye rims and whisker pads',{roughness:.48});
  head.add(sockets);
  const glass=eyes.build('Glossy iris',{roughness:.16});
  const catchlight=pinpoints.build('Eye glints',{emissive:0xc2edff});
  lids.position.y=.582;
  glass.position.y=catchlight.position.y=-.582;
  lids.add(glass,catchlight);
  const shell=ear.build('Ear folds');
  ears.position.set(0,.633,.489);
  shell.position.copy(ears.position).negate();
  ears.add(shell);

  function animate(a,bite,alarm,down) {
    jaw.rotation.x=.021+.48*bite+.16*down;
    const blink=smooth(.978,.999,cos(1.896*a.time-2.11));
    lids.scale.y=1-.965*Math.max(down,blink);
    ears.rotation.x=.13*sin(a.time*3.4)-.68*alarm+.26*blink;
    for (let i=0; i<2; i++) {
      const {pivot,cheek}=bags[i];
      const full=a.fill[i];
      cheek.morphTargetInfluences[0]=full;
      cheek.material.color.setRGB(1+.79*full,1+.88*full,1+.32*full);
      pivot.rotation.x=-.19*a.feed+.029*sin(a.time*6.4+i)+a.drive*.127*sin(a.phase*2-1.42+i);
      pivot.rotation.z=(i?1:-1)*(.039*sin(a.time*3.9+i)+.046*full)
        +.09*sin(a.phase-.61)*a.drive;
      pivot.scale.y=1-.18*a.feed+.02*sin(a.time*5.36+i)-.04*a.drive*cos(2*a.phase-.76);
    }
  }
  return animate;
}
