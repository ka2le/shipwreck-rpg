import {Mesh,MeshStandardMaterial,DoubleSide,Vector3,Quaternion,Euler} from 'three';
import {Geo,smooth,curve,lerp,TAU} from '../../../prototypes/valley-01/util.js';
import {paint,form,hideUV} from './surface.js';

const {sin,cos,abs,min,max,PI,hypot}=Math;

// Stations along the skull and lip, in metres from the hinge. Width,
// distance to crown and profile of the curved cutting edge.
const skull=[[-.135,.011,.068,-.073],[-.086,.1,.132,-.069],[.008,.141,.15,-.037],
  [.082,.147,.147,-.008],[.173,.117,.13,.003],[.23,.093,.092,.008],
  [.314,.064,.084,.013],[.365,.037,.064,.016],[.379,0,.017,.017]];
const chin=[[-.089,.021,.047,-.029],[.014,.146,.094,-.039],[.096,.152,.091,-.021],
  [.162,.129,.071,-.014],[.26,.094,.048,-.008],[.33,.06,.035,.002],
  [.36,.035,.026,.004],[.371,0,.004,.004]];

function muzzle(g,lower) {
  const joint=g.joint(lower?'Mandible':'Crown');
  const data=lower?chin:skull;
  const [radius,rise,edge]=[1,2,3].map(k=>curve(data.map(row=>[row[0],row[k]])));
  form(g,g.phone?22:34,g.phone?22:36,(t,a,u)=>{
    const z=lerp(data[0][0],data.at(-1)[0],.5-.5*cos(PI*t));
    const s=-sin(a),h=cos(a),outside=lower?-h:h;
    const cheek=smooth(.23,.095,z);
    const socket=lower?0:smooth(.087,.016,abs(z-.158))*smooth(.55,.89,abs(s));
    const rim=smooth(.35,.008,abs(outside));
    const x=radius(z)*Math.sign(s)*abs(s)**.87*(1-.043*socket+.043*cheek*h);
    const thick=lower?rise(z):rise(z)-edge(z);
    const y=edge(z)+(outside>=0 ? thick*h : .019*h*smooth(0,.026,radius(z)));
    const color=outside<-.046 ? paint(0x671e1b,0xb95836,abs(s)):
      paint(lower?0x996749:0x66544a,0xc2834c,rim*.54,(1-.62*socket)*(.92+.16*h));
    return [x,y,z,color,hideUV(.5+(u-.5)*.81,.024+.53*t),joint];
  });
  for(const sign of [-1,1]){
    for(let i=0;i<11;i++){
      const z=.152+.0197*i,w=radius(z)*.864,s=lower?1:-1;
      const y=edge(z),len=(lower?.027:.036)*(.87+.25*cos(i*4));
      g.strand(joint,[[sign*w,y-s*.006,z,.0072],[sign*w*.98,y+s*len*.54,z-.002,.0049],
        [sign*w*.935,y+s*len,z-.008,.0003]],t=>paint(0xb27346,0xffedc4,t),g.phone?4:6);
    }
    const lip=Array.from({length:18},(_,i)=>{
      const z=.052+((lower?.371:.379)-.052)*(1-(1-i/17)**1.39);
      return [sign*radius(z),edge(z),z,.004+.003*sin(PI*i/17)];
    });
    g.strand(joint,lip,0x966031);
  }
  if(lower){
    form(g,13,16,(t,a)=>{
      const h=sin(t*PI)**.65;
      return [-.087*h*sin(a),-.021+.035*h*cos(a)+.008*t,.035+.284*t,
        paint(0x85352e,0xb16050,t),undefined,joint];
    });
  }
  return joint;
}

// Slit pupils track with the crown. The aperture scales around its centre,
// disappearing behind the socket when the nictitating membrane closes.
function features(g,crown,side) {
  const s=side;
  const eye=g.joint('Amber iris'),origin=new Vector3(s*.095,.074,.163);
  const rotate=new Quaternion().setFromEuler(new Euler(-.12,s*.925,0,'YXZ'));
  const detail=(joint,fn,segments=24)=>{
    form(g,g.phone?9:14,g.phone?segments/2:segments,(t,a)=>{
      const [x,y,z,tint]=fn(t,a);
      const p=new Vector3(x,y,z).applyQuaternion(rotate);
      if(joint===crown)p.add(origin);
      return [p.x,p.y,p.z,tint,undefined,joint];
    });
  };
  detail(crown,(t,a)=>{
    const h=cos(a),r=.04+.008*cos(TAU*t);
    return [-r*sin(a),.83*r*h,.013+.012*sin(TAU*t)-.009*cos(TAU*t),
      paint(0x1d1411,0x755339,.47+.41*cos(TAU*t)+.12*h)];
  });
  detail(eye,(t,a)=>{
    const u=t*PI*.5,r=.039*cos(u),h=.84*r;
    const x=-r*sin(a),y=h*cos(a),z=.013+.026*sin(u);
    const pupil=hypot(x/.01,y/.022);
    const ring=smooth(.034,.02,r);
    return [x,y,z,paint(0x0e0906,0xc17824,ring*smooth(.83,1.19,pupil),1+.23*cos(17*a)-.16*sin(8*a))];
  },36);
  detail(eye,(t,a)=>[-.009-.004*sin(a)*sin(PI*t),.01+.004*cos(a)*sin(PI*t),
    .037-.003*cos(PI*t),paint(0xfff8eb,0xffffff,t,2.1)],12);
  // The brow and cheek ridges run into the orbit, with the same small
  // scales as the crown. Each ridge fades flush at the snout.
  for(let i=0;i<3;i++) {
    const ridge=i===0;
    form(g,19,10,(t,a,u)=>{
      const width=(ridge?.024:.014)*sin(PI*t)**.67;
      const z=lerp(ridge?-.11:-.055,ridge?.25:.194,t);
      const x=ridge?.083+.036*sin(3.13*t)-.03*t**5:.117+.03*sin(3.15*t)-.027*t**3;
      const y=ridge?.085+.03*sin(t*2.56)-.044*t**11:.01+.013*i+.01*sin(t*3);
      return [s*x-width*sin(a),y+width*cos(a)*.731,z,
        paint(0x624632,0x9c7450,.35+.33*cos(a)),hideUV(.24*u,.057+.36*t),crown];
    });
  }
  // Recessed paired nares.
  const path=[];
  for(let i=0;i<=16;i++) {
    const a=TAU*i/16;
    path.push([s*(.047+.006*cos(a)-.005*sin(a)),.05-.007*cos(a),.324+.016*sin(a),.004]);
  }
  g.strand(crown,path,0xa27a53);
  g.strand(crown,[[s*.051,.051,.312,.006],[s*.049,.05,.326,.012],
    [s*.044,.048,.338,.004]],0x231710);
  return {eye,origin};
}

function fin(honey,side) {
  const geo=new Geo({color:3});
  form(geo,19,10,(t,a,u)=>{
    const h=(u-.5)*2;
    const spread=sin(PI*(.054+.946*t**.74))**.81;
    const vein=.009*cos(t*17+h*4)*spread;
    const rim=smooth(.72,.99,abs(h));
    return [side*(.14*t+.06*spread+.056*h*spread+vein),
      .092*t+.074*h*spread+.018*sin(PI*t*1.76),-.475*t+.009*h*spread,
      paint(0xe89747,0x693623,rim,.72+.39*t),[.58+.08*u+.054*t,.175+.728*t]];
  },false);
  const mat=new MeshStandardMaterial({
    name:'Ear sail',side:DoubleSide,vertexColors:true,transparent:true,
    opacity:.86,depthWrite:false,roughness:.43,map:honey,emissiveMap:honey,emissive:0xcd7335
  });
  mat.forceSinglePass=true;
  const mesh=new Mesh(geo.build(),mat);
  mesh.position.set(side*.129,.075,-.023);
  return mesh;
}

function lantern(honey,phone) {
  const geo=new Geo({color:3});
  const width=curve([[0,.134],[.17,.179],[.47,.224],[.63,.213],[.82,.165],[.94,.104],[1,0]]);
  form(geo,phone?20:34,phone?36:78,(t,a,u)=>{
    const pleat=.006*(1-t)*cos(a*23+1.6*t+.6*sin(a*7));
    const r=width(t)+pleat;
    const shade=smooth(.02,.22,t)*smooth(1,.74,t);
    // Down is the growth axis. Extend the forward lobe to the point of
    // the chin, keeping the back of the pouch buried in the neck.
    const z=.131+.055*sin(PI*t)-.072*t;
    return [sin(a)*r,-.025-.433*t,z-r*1.28*cos(a),
      paint(0x915024,0xf5a84c,shade),[u,t]];
  });
  const mat=new MeshStandardMaterial({
    name:'Veined gular lantern',map:honey,roughness:.57,vertexColors:true,emissiveMap:honey,emissive:0xff972d
  });
  return new Mesh(geo.build(),mat);
}

export function visage(g,honey) {
  const crown=muzzle(g,false),chin=muzzle(g,true);
  const head=g.bones[crown],jaw=g.bones[chin];
  const eyes=[features(g,crown,-1),features(g,crown,1)];
  const sac=lantern(honey,g.phone);
  jaw.add(sac);
  const ears=[fin(honey,-1),fin(honey,1)];
  head.add(...ears);
  const flash=new Vector3(),mouth=new Vector3();
  function pose(a,pivot){
    const {time,charge,jolt,breath,dead,twist,look,gape,puff,heat}=a;
    const roll=.061*sin(time*1.8)+.39*twist+dead*.85;
    const tilt=.019*breath+.12*jolt+.061*charge-.045*dead;
    head.position.copy(pivot);
    jaw.position.copy(pivot);
    head.rotation.set(-tilt-.247*gape,look,roll,'YXZ');
    jaw.rotation.set(-tilt+.119*gape,look,roll,'YXZ');
    for(let i=0;i<2;i++) {
      const ear=ears[i],blink=smooth(.098,.021,abs((time+1.2)%4.15-.114));
      const {eye,origin}=eyes[i],b=g.bones[eye];
      b.position.copy(origin).applyQuaternion(head.quaternion).add(pivot);
      b.quaternion.copy(head.quaternion);
      b.scale.y=1-.93*max(blink,dead,jolt*.55);
      const flick=smooth(.27,0,abs((time+.11*i+.93)%2.87-.42));
      ear.rotation.set(.03*breath+.18*flick-.24*dead,(1-i*2)*(.16+.51*charge+.14*flick),0);
      ear.material.emissiveIntensity=.24+.6*heat;
    }
    sac.scale.set(.51+.49*puff,.24+.76*puff,.71+.29*puff);
    sac.material.emissiveIntensity=.01+heat*1.98;
    sac.material.emissive.setRGB(1,.25+.395*heat,.064+.137*heat);
    flash.set(0,-.232*sac.scale.y,.17).applyQuaternion(jaw.quaternion).add(pivot);
    mouth.set(0,.019+.03*gape,.383).applyQuaternion(head.quaternion).add(pivot);
  }
  return {pose,flash,mouth};
}
