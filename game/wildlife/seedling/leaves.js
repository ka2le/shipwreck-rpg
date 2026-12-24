import {dye, v, smooth, TAU} from '../scavenger/surfaces.js';
import {Rand} from '../../../prototypes/valley-01/util.js';

const {sin, cos, abs, max, PI} = Math;
const compass=(a,d,y=0)=>v(d*sin(a),y,d*cos(a));

export function trefoil(mesh, stem, tip, size, joint) {
  mesh.cord(4,4,t=>[stem.clone().lerp(tip,t).add(v(0,.01*sin(t*PI),0)),
    .0027*(1-.45*t),dye(0x789534)],joint);
  for(let i=0;i<3;i++) {
    const a=TAU*i/3+tip.x*5;
    mesh.grid(4,4,(u,t)=>{
      const w=u*2-1;
      const len=t*(.9+.16*abs(w));
      const p=tip.clone().add(compass(a,size*len,size*(.21*abs(w)+.2*t)))
        .add(compass(a+PI/2,size*.63*w*(.004+sin(2.42*t))**.81));
      return [p,dye(0x508126).lerp(dye(0xb5ca48),.17+.24*abs(w)+.36*(t===.75)),joint];
    },true,.2,.3,false);
  }
}

// Curved saw-tooth blades. The leaf droops as a whole but each lobe
// folds away from the raised central vein at its own angle.
function leaf(mesh,j,detail,rand,a,length,lift,drop,base) {
  const size=rand.range(.194,.267)*length, twist=rand.range(-.46,.46);
  const c=dye(rand.pick([0x759724,0x93af24,0x70962a,0x587e1f,0x4a7726,0x8e9a1f]));
  const steps=detail?22:16;
  const stem=t=>base.clone().add(compass(a+twist*t*.31,length*t,lift*t-drop*t*t));
  const joint=j.crown[a>PI?0:1];
  mesh.cord(5,6,t=>[stem(t),.007*(1-.91*t),dye(0x8b8e22)],joint);
  mesh.grid(detail?8:6,steps,(u,t)=>{
    const w=2*u-1, r=abs(w);
    const edge=r>.98?(Math.round(t*steps)%2?1.14:.96):1;
    const k=sin(PI*t), width=size*edge*w*max(.003,k**.73)*(1.12-.33*t);
    const p=stem(t).add(compass(a+PI/2,width,width*twist*t));
    const vein=cos(TAU*(t*steps*.5-r*.95));
    p.y+=size*k*(.23-.43*r+.29*r*r+.065*vein+.067*sin(24*t+w));
    p.add(compass(a,abs(width)*(.21+(edge-1)*1.02)));
    const tint=c.clone().lerp(dye(0xb5b93c),.29*smooth(.52,1.05,t)+.17*r)
      .multiplyScalar((.23+.62*smooth(.05,.71,t))*(.77+.25*vein+rand.range(-.13,.14)));
    if (!w) tint.lerp(dye(0x9a8b34),.6);
    if (r>.98) tint.lerp(dye(0xe4b13b),rand.range(.035,.24));
    return [p,tint,j.core,joint,smooth(0,.45,t)];
  },true,.34,.82,false);
}

function bloom(mesh, base, tip, n, size, bone, detail) {
  const u=v(0,1,0).cross(n).normalize(), vv=n.clone().cross(u);
  const at=(a,d,z)=>tip.clone().addScaledVector(u,d*cos(a)).addScaledVector(vv,d*sin(a)).addScaledVector(n,z);
  mesh.cord(6,7,t=>[base.clone().lerp(tip,t).add(v(.022*sin(t*PI),.014*sin(t*PI),0)),
    .008-.003*t,dye(0x77841d)],bone);
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.65;
    mesh.grid(6,6,(w,t)=>{
      const r=2*w-1;
      const width=size*.47*r*(sin(t*PI)**.53)*(.58+.67*t);
      const h=size*(t*t*.22+.15*r*r+.07*sin(2.5*a)*t);
      const p=at(a,size*(.08+t*.9),h).addScaledVector(u,-width*sin(a)).addScaledVector(vv,width*cos(a));
      const c=dye(0xeeae24).lerp(dye(0xfff9ea),smooth(.03,.46,t)).multiplyScalar(1.13+.21*cos(14*w));
      return [p,c,bone];
    },true,.1,.24,false);
  }
  mesh.oval(tip,.016,.015,.017,dye(0xfaa51b),bone,9,6);
  for(let i=0;i<(detail?13:8);i++) {
    const a=i*2.39, r=size*(.19+.108*sin(a*7));
    const h=size*(.29+.17*cos(4*a));
    mesh.cord(4,2,t=>[at(a,t*r,h*t),.0014,dye(0xfbe1a5)],bone);
    mesh.oval(at(a,r,h),.0037,.0039,.0038,dye(0xf89a09),bone,5,3);
  }
}

export function crown(mesh,j,detail) {
  const rand=Rand(516);
  for(let i=0;i<19;i++){
    const a=(i*2.4+.16)%TAU;
    const top=i>=11, front=cos(a)>.58;
    const reach=rand.range(.39,.58)*(top?.74:1)*(front?.84:1);
    const lift=rand.range(.26,.46)+(top?.14:0);
    const drop=lift*(top?rand.range(.54,.91):front?1.13:rand.range(1.05,1.42));
    const start=compass(a,.034,top?.782:.731);
    leaf(mesh,j,detail,rand,a,reach,lift,drop,start);
  }
  for(const a of [.04,1.07,1.32,2.4,3.8,4.35,5.1]) {
    leaf(mesh,j,detail,rand,a,.321,.194,.331,compass(a,.031,.74));
  }
  bloom(mesh,v(.014,.73,.027),v(.112,.967,.254),v(.2,.36,.91).normalize(),.081,j.crown[1],detail);
  bloom(mesh,v(.044,.751,.027),v(.273,.908,.21),v(.65,.31,.67).normalize(),.059,j.crown[1],detail);
  const base=v(.032,.735,.009), bud=v(-.165,.913,.076);
  mesh.cord(5,5,t=>[base.clone().lerp(bud,t),.005,dye(0x83902a)],j.crown[0]);
  mesh.oval(bud,.014,.028,.014,dye(0xece18d),j.crown[0],6,5);
}
