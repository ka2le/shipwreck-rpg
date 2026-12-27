import {Group} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {surface, loft, v, dye, grain, TAU, smooth, lerp} from '../scavenger/surfaces.js';

const {sin,cos,abs,min,max,PI} = Math;
const velvet=loft([
  [-.03,.057,.032],[.038,.073,.043],[.137,.093,.05],
  [.25,.078,.04],[.349,.047,.023],[.423,.023,.012],[.46,.001,.001]
]);

// Two folds turn the lip of each ear inwards around the listening cup.
function ear(head,side,map,random,density,key) {
  const shell=surface(false,key('ear'+side));
  function fold(u,t) {
    const [y,w,h]=velvet(t), a=TAU*u;
    const x=cos(a), front=sin(a);
    const rim=smooth(.41,.89,abs(x));
    const flute=smooth(.99,.31,abs(x))*smooth(0,.3,front);
    const curl=.19*sin(15*a+1.5*t)*smooth(.29,0,t);
    const z=h*(front*(.67+.34*rim)-1.27*flute+.23+curl);
    const p=v(x*w+side*(.264*y+.033*t*t),y,z-.039*t);
    const c=dye(0x453834).lerp(dye(0x795442),.86*flute*smooth(.04,.77,t));
    c.lerp(dye(0x110e13),.79*flute*smooth(.57,.05,t));
    c.lerp(dye(0x9d816b),smooth(.87,1,abs(x))*(.2+.49*t));
    return [p,c];
  }
  shell.grid(36,20,fold,true,2,2);
  shell.guard(fold,260*density,random,(_,t)=>.037*(1-t),-1);
  const mesh=shell.build('Listening cup',{map,bumpMap:map,bumpScale:.00115});
  mesh.position.set(side*.117,.789,.494);
  head.add(mesh);
  return mesh;
}

export function face({j,bones,density,key}) {
  const random=Rand(8335);
  const head=new Group(), blink=new Group();
  head.position.copy(bones[j.head].position).negate();
  bones[j.head].add(head);
  blink.position.y=.6;
  head.add(blink);
  const [nose,iris,lid,light,feelers]=['nose','iris','lid','light','feelers'].map(part=>surface(false,key(part)));
  const bridge=loft([[.818,.481,.027,.02],[.838,.48,.042,.026],
    [.863,.478,.039,.022],[.873,.476,.017,.013],[.875,.477,.001,.001]]);
  nose.grid(30,14,(u,t)=>{
    const [z,y,w,h]=bridge(t), a=TAU*u;
    return [v(-sin(a)*w*(.94+.28*cos(a)),y+h*cos(a),z),
      dye(0x211519).lerp(dye(0x4c3933),.73*smooth(-.3,1,cos(a)))];
  });
  const ears=[];
  const map=grain(535,3);
  for(const s of [-1,1]) {
    ears.push(ear(head,s,map,random,density,key));
    nose.oval(v(s*.024,.482,.871),.009,.006,.003,dye(0x0e0a0a),0,10,6);
    lid.cord(6,14,t=>[v(s*(.012+.085*sin(t*1.52)),.443+.038*t*t,.83-.104*t),
      .0043*sin(t*PI),dye(0x4a2d24)]);

    // Narrow outer canthus, dark lower lid and a hooded brow over the iris.
    const at=v(.124*s,.602,.661), normal=v(.729*s,.221,.65).normalize();
    const side=v(.665*s,0,-.746), up=v(-.16*s,.975,-.147);
    function orbit(x,y,h) {
      return at.clone().addScaledVector(side,x).addScaledVector(up,y+.385*x).addScaledVector(normal,h);
    }
    for (const top of [-1,1]) {
      lid.cord(9,18,t=>{
        const k=sin(t*PI);
        const p=orbit(.052*cos(t*PI),top*(top===1?.021:.028)*k,.007+.003*k);
        return [p,(.003+(top===1?.011:.005)*k),
          dye(top===1?0x23191a:0x49332b).lerp(dye(0x92755f),1-k**.2)];
      });
    }
    iris.grid(36,16,(u,t)=>{
      const a=u*TAU, r=sin(t*PI);
      const k=smooth(.129,.166,t)*smooth(.443,.345,t);
      const c=dye(0x0c090b).lerp(dye(0xffa51e),k*(.64-.28*sin(a)+.13*sin(21*a+3*t)));
      const x=r*cos(a);
      return [orbit(.047*x,.027*r*sin(a)*(1-.18*x*x),.021*cos(t*PI)),c];
    },s>0);
    light.oval(orbit(-.009,.007,.021),.0042,.0039,.0042,dye(0xf6faff),0,8,6);
    light.oval(orbit(.007,.005,.021),.0019,.0019,.0019,dye(0xefe9d2),0,6,4);

    for(let i=0;i<13;i++) {
      const x=.054+.027*(i%3)*.51, y=.461+.009*(i%4), z=.82-.02*(i%3);
      const p=v(s*x,y,z);
      lid.oval(p,.0033,.0033,.0033,dye(0x674736),0,6,4);
      const l=random.range(.128,.225), h=(i-5)*.021;
      const reach=random.range(-.085,.06);
      feelers.cord(4,7,t=>[v(s*(x+l*t),y+t*h+.023*sin(t*PI),z+reach*t-.029*t*t),
        .00165*(1-.88*t),dye(0x907869).lerp(dye(0xfff9e9),t**.5)]);
    }
  }
  const gold=iris.build('Amber irises',{roughness:.27});
  const gleam=light.build('Reflections',{emissive:0xa7cfe9});
  gold.position.y=gleam.position.y=-.6;
  blink.add(gold,gleam);
  head.add(lid.build('Brows and lips'),nose.build('Rhinarium',{roughness:.39}),
    feelers.build('Whiskers'));
  return (time,alert,lock,pain,tilt,fall)=>{
    const close=smooth(.986,.999,cos(time*1.77-2.67));
    blink.scale.y=1-.96*max(fall,close*(1-alert),pain);
    for(let i=0;i<2;i++) {
      const side=i*2-1;
      const twitch=sin(23*time+1.3*i)*smooth(.66,.987,cos(time*3.1+i*3));
      ears[i].rotation.set(-.04-.28*alert-.91*lock-.33*pain-.82*fall+.13*twitch,
        side*(.263+.17*sin(4*time+i)+.43*twitch-.22*alert)+.5*tilt,
        -side*(.07+.23*lock+.15*fall)+.11*twitch);
    }
  };
}
