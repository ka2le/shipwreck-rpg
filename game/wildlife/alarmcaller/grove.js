import {CatmullRomCurve3, Group, MeshBasicMaterial, Vector3} from 'three';
import {Geo, Rand, lerp, smooth, sweep, TAU} from '../../../prototypes/valley-01/util.js';
import {batch, frond, surfaces} from '../claspwood/boughs.js';

const {sin,cos,hypot}=Math;
export const perch=1.056;

function strain(parent,wood,ground,light) {
  // Same ring count, centreline stations and radii at rest, raised,
  // and extended. The collision spine follows the rendered morph.
  const paths=[
    [[.85,.083,.46],[1.18,.047,.92],[1.49,.014,1.14],[1.68,.016,1.53],
     [1.53,.031,1.93],[1.23,.013,2.24],[1.17,-.047,2.58]],
    [[.84,.16,.39],[.92,.55,.57],[.88,.97,.74],[.71,1.31,.86],
     [.48,1.39,.83],[.24,1.29,.79],[.13,1.10,.76]],
    [[.55,.18,.49],[.15,.42,.82],[-.103,.71,1.22],[-.16,.93,1.66],
     [-.18,.95,2.09],[-.24,.79,2.41],[-.52,.62,2.59]]
  ];
  const steps=27, sides=light ? 9 : 15;
  const shapes=paths.map(path=>{
    const nodes=[[.447,.28,.112],[.63,.18,.28],...path];
    return new CatmullRomCurve3(nodes.map(([x,h,z])=>new Vector3(x,h+ground(x,z),z))).getPoints(steps);
  });
  const radius=t=>.139*(1-.98*t)**.73*(1+.085*sin(t*31));
  const parts=shapes.map(points=>{
    const g=new Geo({color:3});
    sweep(g,points,(t,a)=>radius(t)*(1+.095*sin(4*a+11*t)+.06*cos(7*a-4*t)),sides,
      (t,u)=>[u*(1-.81*t),t*2.35],(t,a)=>{
        const c=.86+.18*cos(a)+.11*sin(t*13+3*a);
        return [[c*(1.07+t*.19),.93*c,.75*c]];
      });
    return g.build();
  });
  const geometry=parts[0];
  for(const key of ['position','normal']) {
    geometry.morphAttributes[key]=parts.slice(1).map(g=>g.attributes[key]);
  }
  const vine=batch(parent,'Hidden yew feeder',geometry,wood);
  const pts=shapes[0].map(p=>p.clone());
  function pose(lift,lash) {
    vine.morphTargetInfluences[0]=lift*(1-lash);
    vine.morphTargetInfluences[1]=lift*lash;
    if(lash>0) for(let i=0;i<=steps;i++){
      pts[i].copy(shapes[1][i]).lerp(shapes[2][i],lash).lerp(shapes[0][i],1-lift);
    }
  }
  function touches(x,y,z) {
    for(let i=8;i<steps;i++){
      const a=pts[i], b=pts[i+1], dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const r=radius((i+t)/steps);
      const h=lerp(a.y,b.y,t);
      if(h>y+r || h<y-1.6-r) continue;
      if(hypot(a.x+dx*t-x,a.z+dz*t-z)<.27+r) return a.clone().lerp(b,t);
    }
  }
  return {pose,touches};
}

export function grove(site,light,graft){
  const base=site.point(0,0), parent=new Group();
  parent.position.set(site.x,base.y,site.z);
  parent.rotation.y=site.yaw;
  const ground=(x,z)=>site.point(x,z).y-base.y;
  const rng=Rand(site.seed);
  const paints=surfaces();
  const timber=new Geo({color:3}), leaves=new Geo({color:3}), moss=new Geo({color:4});

  function limb(path,sides,n,age=false){
    const curve=new CatmullRomCurve3(path.map(([x,h,z])=>new Vector3(x,h+ground(x,z)*smooth(.81,.08,h),z)));
    const points=curve.getPoints(n), phase=rng()*TAU;
    const start=timber.count, cols=sides+1;
    const width=t=>{
      const u=t*(path.length-1), i=Math.min(Math.floor(u),path.length-2);
      return lerp(path[i][3],path[i+1][3],u-i);
    };
    const rough=sides>=20?1:.53;
    sweep(timber,points,(t,a)=>width(t)*(1+rough*(
      .105*sin(a*5+12*t)+.06*sin(9*a-16*t+phase)+.047*cos(a*14+14*t))),
    sides,(t,u,l)=>[u*Math.max(.14,width(t)*4.1),l/1.1],
    (t,a)=>{
      const shade=.77+.14*cos(a*5+t*12)+.19*sin(9*a-16*t+phase);
      return [[shade*1.12,shade,shade*.9]];
    });

    if(!age) return;
    // Small, torn velvet patches cling to the damp upper ridges.
    for(let i=0;i<=n;i++) for(let j=0;j<=sides;j++){
      const k=start+i*cols+j;
      const p=new Vector3().fromArray(timber.p,k*3), normal=new Vector3().fromArray(timber.n,k*3);
      const damp=.31+.44*normal.y+.18*sin(9*p.x-3*p.y)+.21*cos(12*p.z+6*p.y)+.11*rng.gauss();
      const wet=damp*smooth(.17,.315,Math.abs(p.x));
      p.addScaledVector(normal,.002+.017*wet);
      const c=rng.range(.56,1.13);
      const id=moss.v(p.x,p.y,p.z,normal.x,normal.y,normal.z,timber.u[k*2]*1.8,timber.u[k*2+1]*1.6,
        [c,c,c*.82,wet]);
      if(i && j){
        moss.tri(id-cols-1,id-cols,id-1);
        moss.tri(id-cols,id,id-1);
      }
      if(wet>.73 && normal.y>-.11 && rng()<.105 && (Math.abs(p.x)>.23||p.y<.56)) {
        const size=rng.range(.035,.12);
        frond(leaves,3,p,rng()*TAU,rng.range(.45,1.1),size,size*1.46,.32,rng.gauss(),.8,2);
      }
    }
  }

  limb([[-1.27,-.32,-.57,.79],[-1.36,.41,-.49,.583],[-1.25,1.14,-.48,.5],
    [-1.34,1.84,-.63,.52],[-1.45,2.62,-.54,.41],[-1.26,3.54,-.48,.304],
    [-.86,4.49,-.78,.16],[-1.05,5.67,-.31,.002]],light?22:34,light?25:42,true);

  // The arched front bough turns back into the soil at the mouth
  // of the loose root. Keep the span under the toes nearly level.
  limb([[-1.39,1.68,-.46,.266],[-1.01,1.28,-.29,.194],[-.70,1.15,-.16,.128],
    [-.35,1.055,-.09,.113],[-.212,.995,-.029,.094],[0,perch-.09,0,.088],
    [.19,.946,.025,.089],[.383,.814,.073,.102],[.416,.608,.09,.118],
    [.38,.373,.068,.168],[.543,.18,.16,.184],[.703,-.087,.36,.078]],
    light?13:19,light?33:55,true);

  for(let i=0;i<8;i++){
    const a=TAU*(i+.33)/8, x=sin(a),z=cos(a), end=1.75+.44*x+.23*z;
    const path=[[-1.29,.98,-.54,.249]];
    for(let j=1;j<=6;j++){
      const t=j/6, r=end*t**1.5, bend=.13*sin(a*5+9*t);
      path.push([-1.29+x*r-z*bend,.072+.73*(1-t)**3-.19*t**9,-.54+z*r+x*bend,.334*(1-.94*t)]);
    }
    limb(path,light?7:11,light?9:15,i%2===0);
  }
  function spray(p,a,len) {
    for(let i=0;i<(light?4:6);i++){
      const l=len*rng.range(.65,1.23);
      frond(leaves,i===1?1:0,p,a+rng.range(-1.26,1.26),rng.range(.24,.91),
        l,l*rng.range(.56,1.12),rng.range(.31,.91),rng.range(-.89,.89),rng.range(.57,1.07),light?2:3);
    }
  }
  if(graft)graft(parent,-1.27,.14,-.52,.93,1.96);
  else for(let i=0;i<(light?13:18);i++){
    const a=2.4*i,x=sin(a),z=cos(a),t=i/(light?13:18);
    const y=2.25+3.1*t, len=(1.34+.48*x)*(.98-.55*t*t);
    const path=[[-1.27+.34*t,y,-.55,.153-.087*t]];
    for(let j=1;j<=5;j++){
      const r=len*j/5;
      const p=new Vector3(-1.24+.32*t+x*r+.109*sin(j),y+.24*sin(j*.7)+.42*r,-.51+z*r+.073*cos(j));
      path.push([...p.toArray(),.123*(1.03-j/5)]);
      if(j>=3) spray(p,a+(j%2?-.72:.72),.77-.22*t);
    }
    limb(path,light?5:7,9);
  }
  for(const [x,y,z,a] of [[-.83,1.22,-.13,-1.16],[-1.03,1.39,-.07,1.02],[.49,.35,.08,1.19]]){
    spray(new Vector3(x,y,z),a,.31);
  }

  // Leaf litter and fern rosettes sit on the actual terrain.
  for(let i=0;i<(light?125:268);i++) {
    const a=rng()*TAU,r=Math.sqrt(rng())*2.76,x=r*sin(a)-.23,z=r*cos(a);
    const p=new Vector3(x,ground(x,z)+.023,z);
    if(i%8===0 && (Math.abs(x)>.72||z<-.5)){
      for(let j=0;j<7;j++){
        const w=rng.range(.19,.42);
        frond(leaves,4,p,j*TAU/7,rng.range(1.05,1.55),w,.64*w,.9,rng.gauss()*.44,rng.range(.58,1.11),3);
      }
    } else {
      const w=rng.range(.076,.224);
      frond(leaves,rng.pick([5,5,6]),p,rng()*TAU,rng.range(.04,.31),w,.8*w,.19,rng.gauss()*.56,rng.range(.23,.89),1);
    }
  }
  const shade=new Geo({color:4}), steps=light?18:32;
  for(let i=0;i<=steps;i++) for(let j=0;j<=steps;j++){
    const x=(j/steps-.5)*5.94,z=(i/steps-.5)*5.94;
    const ao=Math.max(.56*smooth(2.85,.63,hypot(x,z)),
      .94*smooth(1.6,.47,hypot(x+1.23,z+.51)),.85*smooth(.69,.17,hypot(x-.54,z-.18)));
    const k=shade.v(x,ground(x,z)+.021,z,0,1,0,0,0,[.01,.009,.006,ao]);
    if(i&&j) {
      shade.tri(k-steps-2,k-1,k);
      shade.tri(k-steps-2,k,k-steps-1);
    }
  }
  batch(parent,'Needle litter shadow',shade.build(),new MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }));
  batch(parent,'Crooked yew',timber.build(),paints.wood).castShadow=true;
  batch(parent,'Velvet moss',moss.build(),paints.moss);
  batch(parent,'Dark needles and ferns',leaves.build(),paints.leaves);
  const obstacles=[[-1.32,-.49,.62],[-.69,-.16,.19],[0,0,.324],[.407,.09,.237]]
    .map(([x,z,bodyRadius])=>({...site.point(x,z),bodyRadius}));
  return {parent,obstacles,ground,ready:paints.ready,rootlet:strain(parent,paints.wood,ground,light)};
}
