import {Rand} from '../../../prototypes/valley-01/util.js';
import {surface, loft, v, dye, grain, TAU, smooth, lerp} from '../scavenger/surfaces.js';

const {sin,cos,abs,min,max,exp} = Math;

// From the root of the skirt to the tip of the nose. The sockets, cheek
// folds and the dark saddle beneath the white mantle share a single hide.
const stations = loft([
  [-.742,.634,.001,.005],[-.719,.657,.138,.152],[-.637,.659,.242,.244],
  [-.463,.672,.297,.31],[-.271,.673,.302,.317],[-.085,.69,.32,.334],
  [.106,.676,.335,.325],[.233,.669,.306,.292],[.334,.672,.24,.244],
  [.415,.664,.22,.219],[.492,.637,.213,.197],[.555,.619,.197,.18],
  [.617,.595,.17,.148],[.671,.561,.135,.119],[.727,.523,.104,.089],
  [.785,.493,.081,.068],[.835,.477,.047,.045],[.851,.48,.002,.003]
]);

export function coat({j, skeleton, density, key}) {
  const hide=surface(true,key('hide')), quills=surface(true,key('quills'));
  const random=Rand(934);
  function skin(u,t) {
    const [z,y,w,h]=stations(t), a=TAU*(u-.5), b=abs(a);
    const flank=sin(a), top=cos(a);
    const p=v(-w*flank,y+h*top,z);
    const rim=smooth(.739,.686,z)*smooth(.531,.642,z);
    const socket=exp(-(((z-.661)*20)**2+((p.y-.604)*22)**2));
    p.x*=1-.14*socket+.055*rim*smooth(.52,.46,p.y);
    const cleft=exp(-p.x*p.x*5100)*smooth(.691,.805,z);
    p.y-=.008*cleft;
    const strand=.03*cos(38*a+18*z)+.045*sin(19*a+7*z)+.025*cos(81*a-17*z);
    const hood=smooth(.18,.465,z), light=smooth(2.33,1.27,b+strand*2);
    const tan=dye(0x856958).lerp(dye(0xede8df),.39+.48*smooth(-.2,.92,top));
    const fur=dye(0x30292b).lerp(tan,max(light,hood));
    const liner=exp(-(((z-.666)*10)**2+((p.y-.6-.61*(.658-z))*26)**2));
    fur.lerp(dye(0x312123),min(.965,socket+.94*liner)*smooth(.038,.107,abs(p.x)));
    fur.lerp(dye(0x9c7d68),.54*smooth(.784,.85,z));
    fur.multiplyScalar((.56+.39*hood+strand)*(.61+.39*smooth(.34,.705,p.y)));
    return z<.12 ? [p,fur,j.hips,j.chest,smooth(-.4,.12,z)] :
      [p,fur,j.chest,j.head,smooth(.21,.455,z)];
  }
  hide.grid(68,61,skin,false,6,5);
  hide.guard(skin,5200*density,random,p=>(.173-.151*smooth(.2,.66,p.z))*
    (1-.7*smooth(.71,.83,p.z))*(.44+.56*smooth(.37,.75,p.y)), -1,.4);

  // Layer arched, ridged guard hairs over the shorter undercoat. Longer
  // vanes on the spine stand up separately during the warning. Roots take
  // their weights from the hide, tips ride the raised crest.
  for(let i=0;i<1280*density && !quills.kept;i++) {
    const t=random.range(.084,.676);
    const a=1.95*random.sign()*random()**1.14;
    const u=a/TAU+.5;
    const [start,,joint,next,w]=skin(u,t);
    const along=skin(u,t-.001)[0].sub(start).normalize();
    const across=skin(u+.001,t)[0].sub(start).normalize();
    const out=v().crossVectors(along,across).normalize();
    const top=cos(a), shoulder=smooth(-.5,.1,start.z);
    const fringe=smooth(.52,-.41,top);
    const sweep=lerp(.425,.072,smooth(-.089,.587,start.z));
    const len=sweep*random.range(.75,1.34);
    const width=(.004+.028*random()**1.24)*(1-.71*smooth(.25,.58,start.z))/Math.sqrt(density);
    const height=len*random.range(.26,.55);
    const rake=random.range(-.21,.21)+.53*sin(a);
    const tint=dye(0xeeeae2).lerp(dye(0xffedcd),random()*.25+.18*fringe)
      .multiplyScalar((.69+.45*random())*(.63+.37*smooth(-.39,.84,top)));
    const draw=v().addScaledVector(along,.88).addScaledVector(across,rake);
    draw.lerp(v(-sin(a)*.12,-.41,-.94),.69*smooth(-.4,-.7,start.z));
    const sway=.86*smooth(.14,.81,top)*shoulder;
    quills.grid(2,3,(u,k)=>{
      const ridge=1-abs(u*2-1);
      const taper=(1-k*k)*(.33+.67*sin(k*3.48));
      const p=start.clone().addScaledVector(across,width*(u*2-1)*taper)
        .addScaledVector(draw,len*k)
        .addScaledVector(out,height*(1.9*k-.99*k*k-.085)+width*ridge*.19*taper);
      p.y-=fringe*len*.26*k*k;
      const c=tint.clone().multiplyScalar((.42+.73*smooth(-.04,.83,k))*(.75+.25*ridge));
      return k<.001||start.z>.248||sway<.05 ? [p,c,joint,next,w] :
        [p,c,j.chest,j.crest,sway*k];
    },true,1,1,false);
  }
  const map=grain(4488,1.25);
  const pelt=hide.build('Hoarfrost undercoat',{map,bumpMap:map,bumpScale:.0011},skeleton);
  const cloak=quills.build('Ivory hackles',{map,bumpMap:map,bumpScale:.00082},skeleton);
  return [pelt,cloak];
}
