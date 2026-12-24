import {Group,DoubleSide} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {surface,loft,v,dye,TAU,smooth,grain} from './surfaces.js';
const {cos,sin,abs}=Math;

// A stranded shoal. Each fish rests on its side with one eye facing up.
function herring(b,p,turn,scale) {
  function local(x,y,z) {
    return p.clone().add(v(x*cos(turn)+z*sin(turn),y,z*cos(turn)-x*sin(turn)).multiplyScalar(scale));
  }
  const profile=loft([[-.193,.003,.004],[-.159,.022,.034],[-.095,.032,.053],
    [-.026,.035,.057],[.051,.026,.043],[.119,.012,.017],[.133,.008,.014]]);
  b.grid(14,15,(u,t)=>{
    const [x,h,r]=profile(t),a=TAU*u;
    const c=dye(0xc0caca).lerp(dye(0x203951),smooth(-.42,.83,cos(a)))
      .multiplyScalar(.87+.16*cos(27*t+a)+.09*sin(43*t-a*4));
    return [local(x,.029+h*sin(a),-cos(a)*r+.015*sin(t*4.4)),c];
  });
  const eye=local(-.136,.055,-.002);
  b.oval(eye,.013*scale,.006*scale,.013*scale,dye(0xd0a76c),0,8,4);
  b.oval(eye.add(v(0,.004*scale,0)),.008*scale,.005*scale,.008*scale,dye(0x122336),0,8,5);
  for(const s of [-1,1]) {
    b.grid(6,4,(u,t)=>{
      const x=.117+t*(.04+u*.06);
      const rib=.0018*sin(25*u)+.003;
      return [local(x,.023+rib,-.013+s*(.014*u+t*(.011+.04*u))),
        dye(0x57758a).lerp(dye(0xc3deed),.32+.25*sin(23*u)+.12*t)];
    },false,0,1,false);
  }
  b.cord(4,8,t=>[local(-.09+.011*sin(3*t),.032+.031*sin(3*t),-.034+.093*t),
    .0021*scale,dye(0x567486)]);
}

function fruit(b,p,size,tilt) {
  const shape=loft([[-.026,.036],[.022,.031],[.069,.026],[.099,.044],
    [.113,.079],[.096,.11],[.101,.117],[.129,.105],[.166,.061],[.172,.001]]);
  b.grid(24,16,(u,t)=>{
    const [y,r]=shape(t), a=u*TAU;
    const grooves=.9+.13*sin(11*a)+.06*cos(3*a);
    const hat=smooth(.56,.684,t);
    const c=dye(0xffdea4).lerp(dye(0x9d541f),smooth(.24,.54,t))
      .lerp(dye(0xe58419).lerp(dye(0x8c320b),smooth(.68,.95,t)),hat);
    c.multiplyScalar(.94+.14*cos(a*12)+.07*sin(33*t+a));
    return [p.clone().add(v(r*cos(a)+y*tilt,y+.043*r*grooves*sin(5*a),-r*sin(a)*grooves)
      .multiplyScalar(size)),c];
  });
}

// Fallen bark shelters two separate stores. The trampled lane and prints
// follow the snow surface, including the raised lip of the drift.
function passage(b,site,random) {
  const at=(x,z,h=0)=>{const p=site.point(x,z); return v(p.x,p.y+h,p.z);};
  const lane=x=>-.32+.37*cos(1.02*x);
  b.grid(90,17,(u,t)=>{
    const x=-2.29+5.24*u;
    const edge=(t-.5)*2;
    const z=lane(x)+edge*(.44+.076*sin(7*x)+.067*cos(13*x)+random.range(-.074,.074));
    const melt=smooth(.8,1.34,x);
    const dirt=dye(0x382117).lerp(dye(0x784c2c),random()*.76)
      .lerp(dye(0xa6bbc0),melt*(.28+abs(edge)*.67));
    return [at(x,z,.009),dirt.multiplyScalar(random.range(.75,1.16))];
  },true,14,4,false);
  for(let i=0; i<20; i++) {
    const x=-2.08+.235*i, z=lane(x)+(i%2?.13:-.13)+random.range(-.047,.047);
    const ahead=i<10?-1:1;
    const ink=dye(x<1?0x432919:0x736452);
    b.oval(at(x,z,.012),.054,.003,.059,ink,0,8,4);
    for(let j=-2;j<=2;j++) {
      b.oval(at(x+ahead*(.07-.005*j*j),z+j*.025,.012),.021,.003,.011,ink,0,5,3);
    }
  }
  for(let i=0; i<240; i++) {
    const x=random.range(-2.87,2.1);
    const z=lane(x)+random.sign()*random.range(.28,.92);
    const turn=random()*TAU, reach=random.range(.047,.14);
    const c=dye(random.pick([0xb24e19,0xa36b1e,0x714127,0x995827,0x56431c]));
    b.grid(2,4,(u,t)=>{
      const d=(t-.5)*reach, w=(u-.5)*reach*sin(3.14*t)*.65;
      return [at(x+d*cos(turn)-w*sin(turn),z+w*cos(turn)+d*sin(turn),
        .008+.27*abs(w)+.017*t*t),c.clone().multiplyScalar(.63+.25*u)];
    },false,0,1,false);
  }
  // Bridge the snow lip with a rigid tube of bark. Turn over each ragged
  // end to meet the darker lining, keeping the near hollow readable.
  const splinters=Array.from({length:64},()=>random.range(-.062,.057));
  const west=at(.121,.798,.088),east=at(.865,.681,.083);
  b.grid(64,30,(u,t)=>{
    const a=TAU*u, tooth=splinters[Math.round(u*64)%64];
    const outside=t<.5||t===1;
    const r=(outside?.157:.097)+tooth*.255+.012*cos(7*a+.64*t);
    const run=t<.5?t*30/14:Math.max(0,(29-30*t)/14);
    const p=west.clone().lerp(east,run+tooth);
    const c=dye(outside?0x53311c:0x1d130d).lerp(dye(0x786130),
      outside?smooth(.12,.98,sin(a*4+5*t))*.46:0);
    p.y+=r*sin(a);
    p.x-=sin(site.yaw)*r*cos(a);
    p.z-=cos(site.yaw)*r*cos(a);
    return [p,c.multiplyScalar(random.range(.48,1.27))];
  },false,4,6);
  for(let i=0;i<36;i++) {
    const p=west.clone().lerp(east,random());
    const a=random.range(-.89,.83);
    p.y+=.148*cos(a);
    p.z+=.146*sin(a);
    b.oval(p,.062,.025,.054,dye(random.pick([0x736220,0x3c4016,0x50621e])),0,8,4);
  }
}

export function stores(site,mask) {
  const root=new Group(), random=Rand(56642);
  const trail=surface();
  passage(trail,site,random);
  const map=grain(8531,3);
  root.add(trail.build('Worn crossing',{side:DoubleSide,map,bumpMap:map,bumpScale:.0018}));
  const sources=[site.point(-1.967,-.474),site.point(2.62,-.51)];
  const caches=[site.point(-.091,.638),site.point(1.069,.68)];
  const food=sources.map((start,i)=>{
    const patch=surface(), morsel=surface();
    const end=caches[i];
    for(const centre of [start,end]) {
      const n=centre===end?3:i?8:5;
      for(let j=0; j<n; j++) {
        const a=2.4*j, r=(centre===end?.092:.119)*Math.sqrt(j+1);
        const x=centre.x+cos(a)*r, z=centre.z+sin(a)*r;
        const dx=x-site.x,dz=z-site.z;
        const y=site.point(dx*cos(site.yaw)-dz*sin(site.yaw),dz*cos(site.yaw)+dx*sin(site.yaw)).y;
        const pos=v(x,y+(i?0:.003*j+.007),z);
        if (i) fruit(patch,pos,random.range(.59,1.09),random.range(-.46,.46));
        else herring(patch,pos,site.yaw+random.range(-.6,.64),random.range(.78,1.18));
      }
    }
    const finish={side:DoubleSide,roughness:i?.68:.33,metalness:i?0:.23};
    root.add(patch.build(i?'Winter fungi':'Summer shoal',finish));
    if(i) fruit(morsel,v(),1,.12);
    else herring(morsel,v(),0,1);
    const from=morsel.build(i?'Golden cap':'Silver herring',finish);
    const to=from.clone(), carry=from.clone();
    root.add(from,to);
    mask.add(carry);
    from.position.copy(start);
    to.position.copy(end);
    from.position.y+=i?.018:.043;
    to.position.y+=i?.017:.05;
    to.rotation.y=site.yaw-.81;
    carry.position.set(i?.042:-.046,.403,i?.774:.78);
    return {from,to,carry};
  });

  function pose(a) {
    for(let i=0; i<2; i++) {
      const {carry,to,from}=food[i];
      const full=a.fill[i];
      carry.visible=full>.05 && a.state!=='dead';
      carry.scale.setScalar((i?.51:.572)*smooth(.05,.81,full));
      carry.rotation.set(i?1.64:-.78+sin(a.phase*2)*a.drive*.16,i?.84:-.71,
        i?-.6:-2.1+.09*sin(a.time*6.3));
      to.visible=a.stock[i]>.01;
      to.scale.setScalar(Math.min(a.stock[i],1));
      from.visible=full<.95;
      from.scale.setScalar(1-full);
    }
  }
  return {root,pose,sources,caches};
}
