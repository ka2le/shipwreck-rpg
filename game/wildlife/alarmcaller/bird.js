import {Group, TextureLoader, SRGBColorSpace} from 'three';
import {surface, loft, v, dye, smooth, TAU, lerp} from '../scavenger/surfaces.js';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {plumage} from './plumage.js';

const {sin,cos,abs,PI}=Math;

// Station, centre height and two section radii. The small bird is shown
// enlarged at the perch so the face and the moving throat read in combat.
const trunk=loft([
  [-.314,.296,.009,.006],[-.281,.276,.067,.067],[-.226,.267,.116,.104],
  [-.162,.272,.146,.136],[-.072,.281,.163,.15],[.006,.298,.16,.152],
  [.081,.325,.188,.139],[.15,.37,.162,.126],[.212,.412,.092,.094],[.221,.447,.016,.018]
]);
const skull=loft([
  [-.008,.414,.021,.031],[.025,.445,.059,.073],[.094,.479,.09,.099],
  [.155,.502,.095,.104],[.205,.528,.079,.095],[.244,.547,.057,.074],
  [.274,.55,.036,.048],[.296,.557,.019,.016]
]);

// Blend the two feather tracts into the chest. The eye-stripe rides
// higher towards the bill. Its red inner streak stops before the pupil.
function pelt(head,light,rng) {
  function coat(u,t) {
    const [x,y,h,w]=(head?skull:trunk)(t), a=u*TAU;
    const k=sin(a*39+19*x)*.004+sin(17*a+29*x)*.006;
    const p=v(x,y+h*cos(a)*(1+k),w*sin(a)*(1+k));
    const buff=dye(0xd8ad77).lerp(dye(0xffdaae),.54*smooth(.28,.11,p.y));
    let c=buff.lerp(dye(0x754533),smooth(.14,.83,cos(a)+k*6));
    if(head) {
      const row=p.y-(.554+(x-.225)*.391)+k*.38;
      const stripe=dye(0x321f1d).lerp(dye(0xd2381a),
        smooth(-.002,-.012,row)*smooth(-.026,-.017,row)*smooth(.085,.15,x)*smooth(.225,.196,x));
      const mask=smooth(.034,.016,abs(row+.004))*smooth(.032,.15,x);
      c.lerp(dye(0xffe6c6),smooth(.006,.042,abs(row))*smooth(.07,.045,abs(row)));
      c.lerp(dye(0x9e451d),smooth(.031,.057,row)).lerp(stripe,mask);
    }
    const shade=head ? .86+.26*smooth(.368,.55,p.y) :
      1.04-.62*smooth(.1,.26,p.x)-.39*smooth(.35,.07,p.y);
    return [p,c.multiplyScalar(shade*(1+4*k))];
  }
  const g=surface();
  g.grid(light?28:48,light?17:28,coat,false,1,1);
  g.guard(coat,(light?460:1380)*(head?.51:1),rng,
    p=>head ? lerp(.033,.008,smooth(.05,.242,p.x)) : .028+.011*smooth(.35,.13,p.y));
  const mesh=g.build(head?'Buff supercilium and eye stripe':'Tawny mantle',{roughness:.93});
  const uv=mesh.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,.01+.98*uv.getY(i),.51+.486*uv.getX(i));
  return mesh;
}

function face(light) {
  const orbit=surface(), eyes=surface(), jaw=surface();
  const pivot=v(.272,.551,0);
  for(const s of [-1,1]) {
    const eye=(x,y,d)=>v(.228+.822*x+.488*d,.557+.887*y,s*(.075-.53*x+.76*d));
    for(const dir of [-1,1]) {
      orbit.cord(6,12,t=>[
        eye(-.022*cos(t*PI),dir*.02*sin(t*PI),.003),.0031+.0005*sin(t*PI),
        dye(dir===1?0x301b17:0x684338)
      ]);
    }
    eyes.grid(light?16:24,14,(u,t)=>{
      const a=u*TAU, b=.61*PI*t;
      const ring=smooth(.29,.33,t)*smooth(.69,.54,t);
      const c=dye(0x120b0c).lerp(dye(0x8e3716),ring*(.58-.28*sin(a)+.11*sin(a*16)));
      return [eye(.0207*sin(b)*cos(a),.0198*sin(b)*sin(a),.017*cos(b)),c];
    },s>0);
    eyes.oval(eye(.004,.006,.016),.0025,.0029,.0026,dye(0xd8efff).multiplyScalar(3),0,8,5);
    eyes.oval(eye(-.007,.003,.016),.0014,.0014,.0014,dye(0xbcdbee),0,6,4);
    orbit.oval(v(.307,.573,.018*s),.007,.0031,.0029,dye(0x200f0b),0,9,5);
  }
  // The two mandibles meet at the gape, with a ruddy tongue visible
  // only when the thin lower half hinges down.
  for(const upper of [true,false]){
    const g=upper?orbit:jaw;
    g.grid(12,13,(u,t)=>{
      const a=u*TAU, taper=(1-.99*t)**1.11;
      const outside=upper?cos(a):-cos(a);
      const h=outside>0 ? (upper?.02:.013)*taper**.73 : .003*taper;
      const curve=.041*t+.009*sin(t*PI);
      const p=v(.256+.144*t,.547+curve+h*cos(a)+(upper?.0006:-.0006),.036*taper*sin(a));
      const horn=dye(upper?0x292026:0x5b3931).lerp(dye(0x72594d),t*.72);
      return [p,horn.lerp(dye(0xd26558),smooth(.24,-.58,outside)*smooth(.95,.47,t))];
    });
  }
  jaw.cord(8,10,t=>[v(.257+.064*t,.545+.03*t,0),.01*(1-t**1.8),dye(0xbd4e46)]);
  const eye=eyes.build('Chestnut iris',{roughness:.14});
  eye.geometry.translate(0,-.557,0);
  eye.position.y=.557;
  const bill=jaw.build('Gape and tongue',{roughness:.51});
  bill.geometry.translate(-pivot.x,-pivot.y,0);
  bill.position.copy(pivot);
  return {eye,bill,mask:orbit.build('Horn and orbital rim',{roughness:.48})};
}

// Splay three toes over the crown and curl a short hallux backwards.
// Each foot sits on a different side of the same low, slanting bough.
function feet(light) {
  const g=surface();
  const spur=(t)=>dye(0x663827).lerp(dye(0xc48e6c),.34+.3*cos(18*PI*t));
  for(const s of [-1,1]){
    const x=-s*.079,z=.044*s;
    const base=v(x,.003-.11*x,z);
    const hock=v(x-.068,.09-.11*x,.068*s);
    const fleck=t=>1+.064*sin(22*PI*t);
    g.cord(8,light?10:21,t=>[base.clone().lerp(hock,t),
      (.009+.005*(2*t-1)**4)*fleck(t),spur(t)]);
    g.oval(hock,.013,.013,.013,dye(0x754533),0,8,6);
    g.cord(8,12,t=>[hock.clone().lerp(v(x-.002,.207,z),t),
      .011+.046*smooth(.21,.98,t),dye(0x66382b).lerp(dye(0xac764f),t)]);
    for(const digit of [-1,0,1,2]){
      const rear=digit===2;
      function curl(t){
        const u=(rear?-.061:.081)*t+(rear?0:digit*.038*t);
        const q=s*(.452+(rear?-1.31:1.25-.18*abs(digit))*t);
        return v(x+u-.027*t**3,.013-.106*(x+u)+.102*(cos(q)-1),.101*sin(q));
      }
      g.cord(6,light?7:13,t=>[curl(t),(.008-.004*t)*fleck(t),spur(t)]);
      g.cord(5,5,t=>[curl(1+.296*t),.005*(1-.98*t),dye(0x39211b)]);
    }
  }
  return g.build('Scuted toes and recurved claws',{roughness:.62});
}

// The throat stays anchored to the jaw and breast. Most of the extra
// volume unfolds forward and down. Fine pleats remain under the chin.
function throat(light) {
  const contours=loft([
    [.145,.106,.007,.008, .076,.234,.006,.006],
    [.167,.12,.074,.068, .101,.244,.114,.112],
    [.227,.128,.113,.105, .173,.254,.198,.184],
    [.319,.149,.112,.12, .269,.238,.246,.22],
    [.403,.18,.091,.11, .38,.238,.211,.202],
    [.469,.212,.079,.086, .462,.224,.119,.133],
    [.514,.24,.055,.053, .514,.24,.061,.061],
    [.548,.25,.031,.023, .548,.25,.031,.023]
  ]);
  function shape(inflated) {
    const g=surface();
    g.grid(light?44:76,light?20:34,(u,t)=>{
      const [y,x,d,w]=contours(t).slice(inflated?4:0);
      const a=TAU*(u-.5);
      const top=smooth(.23,.89,t);
      const ripple=sin(a*18+1.6*t+.38*sin(7*a+4*t))+.34*cos(a*31-t*6);
      const edge=1+ripple*(.003+top*.058+(inflated?0:.027));
      const p=v(x+d*cos(a)*edge,y,-w*sin(a)*edge);
      const occlusion=.37+.63*smooth(-.59,.66,cos(a));
      return [p,dye(0xffffff).multiplyScalar(occlusion*(1+.29*ripple*top))];
    },false,1,1);
    const mesh=g.build('Gular membrane',{color:0xc5202f,roughness:.58,emissive:0xbe2133});
    return mesh;
  }
  const mesh=shape(false), opened=shape(true);
  for(const field of ['position','normal']) {
    mesh.geometry.morphAttributes[field]=[opened.geometry.attributes[field]];
  }
  mesh.updateMorphTargets();
  return mesh;
}

export function songbird(quality) {
  const light=quality==='phone', rng=Rand(429);
  const model=new Group(), chest=new Group(), head=new Group();
  const throatMesh=throat(light);
  const bills=face(light);
  const loader=new TextureLoader(), loading=[];
  function paint(url,apply) {
    if(typeof document==='undefined') return null;
    const painting=loader.loadAsync(url.href).then(map=>{
      map.colorSpace=SRGBColorSpace;
      map.anisotropy=light ? 2 : 4;
      apply(map);
    },()=>{});
    loading.push(painting);
  }
  const body=pelt(false,light,rng), cap=pelt(true,light,rng);
  const {wings,tail,crest}=plumage(light,rng);
  paint(new URL('./feathers.webp',import.meta.url),map=>{
    for(const m of [body.material,cap.material,tail.material]){
      m.map=map; m.needsUpdate=true;
    }
  });
  paint(new URL('./gular.webp',import.meta.url),map=>{
    const m=throatMesh.material;
    m.color.set(0xffffff); m.emissive.set(0xffffff);
    m.map=m.emissiveMap=map; m.needsUpdate=true;
  });
  const ankle=feet(light), neck=v(.157,.468,0);
  head.add(cap,crest,bills.mask,bills.bill,bills.eye);
  chest.add(body,throatMesh,head,...wings,tail);
  model.add(chest,ankle);
  function pose(a) {
    const {time:t,voice,air,flinch,side,fall,effort}=a;
    const breath=.45*sin(5*t)+.18*sin(7*t);
    const flick=smooth(.42,.91,sin(t*3.06)+.24*sin(5.1*t));
    const glance=.5*Math.tanh(6*sin(2.51*t))+.5*Math.tanh(4*cos(3.92*t));
    const shrug=sin(43*t)*flinch;
    chest.rotation.z=.018*breath+.053*effort+.117*flinch-.025*fall;
    chest.position.y=.004*breath+.012*effort+.017*flinch;
    head.rotation.set(.053*glance-.21*flinch,-.092-.13*glance*(1-effort),
      .032*glance+.067*voice+.16*flinch-.27*fall);
    head.position.copy(neck).applyEuler(head.rotation).negate().add(neck);
    bills.eye.scale.y=1-.94*Math.max(fall,smooth(.997,1,sin(2.34*t-.28)));
    bills.bill.rotation.z=-.001-.637*voice-.27*flinch;
    crest.rotation.z=-.066*effort-.047*flick+.053*shrug;
    tail.rotation.set(.124*sin(4*t),.087*cos(3.4*t),.31-.33*flick-.33*effort-.31*flinch+.42*fall);
    wings.forEach((wing,i)=>{
      const s=i?1:-1;
      const open=.063*effort+flinch*(.7+.13*side*s)+.18*shrug+.22*fall;
      wing.rotation.set(-s*open*.58,s*open,-open*.4+.008*sin(6*t));
    });
    throatMesh.morphTargetInfluences[0]=air*(.985+.015*sin(76*t));
    throatMesh.material.emissiveIntensity=.095+.35*air;
  }
  return {model,pose,ready:Promise.all(loading)};
}
