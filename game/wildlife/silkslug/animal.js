import {Bone, Group, Skeleton, Quaternion, DataTexture, LinearFilter, Float32BufferAttribute} from 'three';
import {Rand, curve} from '../../../prototypes/valley-01/util.js';
import {surface, v, dye, smooth, lerp, TAU, loft} from '../scavenger/surfaces.js';
import {nacre} from './texture.js';

const {sin,cos,abs,min,PI}=Math;
const length=2.48, segments=22, shaft=8;
const height=curve([[0,.001],[.037,.081],[.159,.131],[.36,.282],[.528,.471],
  [.656,.491],[.779,.398],[.864,.287],[.902,.29],[.945,.301],[.974,.23],[.997,.089],[1,0]]);
const width=curve([[0,0],[.035,.151],[.129,.264],[.309,.364],[.523,.441],
  [.672,.419],[.813,.315],[.888,.245],[.939,.236],[.975,.196],[.991,.138],[1,0]]);

// Out from the dorsal seam, underneath the waved hem, down into the
// recess between mantle and muscle, then over the broad edge of the foot.
const section=loft([
  [0,1],[.14,.992],[.27,.974],[.43,.938],[.582,.878],[.71,.791],
  [.825,.711],[.92,.645],[.992,.584],[1.015,.54],[.99,.494],[.918,.478],
  [.82,.521],[.776,.48],[.78,.372],[.817,.263],[.891,.136],[.946,.069],
  [.937,.017],[.851,-.012],[.688,-.022],[.47,-.028],[.26,-.034],[0,-.038]
]);
const neck=loft([
  [0,.943],[.112,.966],[.246,.997],[.374,1.016],[.496,1.018],[.618,.981],
  [.707,.923],[.79,.83],[.829,.772],[.861,.702],[.885,.644],[.903,.557],
  [.912,.482],[.904,.411],[.89,.336],[.888,.273],[.928,.232],[1.019,.136],
  [1,.041],[.895,-.016],[.716,-.021],[.484,-.026],[.28,-.028],[0,-.028]
]);
function station(t) {
  const b=min(segments-1,Math.floor(t*segments));
  return [b,b+1,t*segments-b];
}

// Tighten the last few sections into a muscular, adhesive ring.
const pad=loft([[.119,.061,1.207],[.109,.047,1.228],[.091,.033,1.232],
  [.083,.021,1.218],[.071,.019,1.193],[.041,.014,1.183],[0,0,1.168]]);
function lip(u,t) {
  const [radius,h,z]=pad(t);
  const a=TAU*(u-.5), s=-sin(a), c=cos(a);
  const grit=1+.064*sin(9*a);
  const p=v(s*radius*grit,.099+h*c*grit+.015*s*s*(1-t),z-.028*s*s*(1-t));
  const pigment=dye(0xceaba8).lerp(dye(0x98686d),smooth(.241,.424,t))
    .lerp(dye(0x301427),smooth(.429,.725,t)).multiplyScalar(.866+.071*sin(14*a));
  return [p,pigment,segments];
}

function fold(u,t) {
  const a=abs(2*u-1), side=Math.sign(.5-u);
  const h=height(t), w=width(t);
  const front=smooth(.779,.903,t);
  const [x0,y0]=section(a), [x1,y1]=neck(a);
  const crest=lerp(x0,x1,front), level=lerp(y0,y1,front);
  const ridge=t*TAU*21+9*a+2.01*sin(10*t+side*.37)+.62*cos(a*8-t*27)+.49*sin(48*t);
  const groove=.5+.5*sin(ridge+.2*cos(2*ridge));
  const scallop=cos(49*t+.76*sin(t*16)+side*.38)+.46*sin(84*t+side*.61);
  const hem=smooth(.18,.36,a)*smooth(.58,.42,a)*(1-front);
  const flank=smooth(.43,.58,a)*smooth(.89,.73,a)*(1-front*.69);
  const top=smooth(.483,.39,a)*(1-.78*front);
  const ruffle=(.067*scallop-.03*groove)*hem;
  const pleat=.042*cos(t*116+4*a+.88*sin(14*t))+.021*sin(t*172+9*a);
  const furrow=.016*sin(ridge*1.98)+.04*groove;
  const edge=smooth(.66,.765,a)*smooth(.879,.758,a);
  const p=v(side*w*(crest+ruffle*.76+flank*pleat+top*furrow*crest+.042*edge*sin(111*t+side)),
    h*(level+ruffle+top*furrow*.66+flank*pleat*.5+.02*edge*cos(137*t)),(t-.5)*length);
  const closure=smooth(.963,.995,t);
  if(closure) p.lerp(lip(u,0)[0],closure);
  const wash=.5+.22*sin(t*37+7*a)+.14*sin(16*t-28*a)+.11*sin(ridge);
  const pearl=smooth(.38,.91,wash)*top;
  const ivory=smooth(.872,.964,t);
  const c=dye(0xc59f94).lerp(dye(0xb498c9),.23+.6*top)
    .lerp(dye(0x5dccf0),pearl*.92)
    .lerp(dye(0xf6d8b8),min(1,ivory*.83+edge*.64+hem*.56))
    .lerp(dye(0xe4c6de),top*.22+.21*front);
  const shadow=smooth(.416,.497,a)*smooth(.679,.512,a)*(1-front);
  const marking=sin(264*t+22*a+5*sin(31*t-a*6));
  c.multiplyScalar((1-.78*shadow)*(.86+.17*groove+.056*marking+pleat*3)
    *(.67+.33*smooth(.018,.144,level))*(1-.35*flank));
  return [p,c,...station(t)];
}

function skinDetail(skin,pearls,r,phone,high) {
  const rings=phone?36:high?58:48;
  const rows=phone?88:high?168:132;
  skin.grid(rings,rows,fold,false,2,3);
  skin.grid(rings,12,lip,false,.46,.24);
  // Clusters of minute translucent tubercles follow the two scalloped
  // edges. Each has the same pair of joint weights as its point of origin.
  for(let i=0;i<(phone?175:high?871:521);i++) {
    const t=r.range(.044,.841), a=i%4 ? r.range(.286,.421) : r.range(.002,.324);
    const [p,c,b,d,w]=fold(.5+.5*a*r.sign(),t);
    c.lerp(dye(r.pick([0xffdbcb,0xdfd7fa,0xc3ebff])),r.range(.43,.95));
    const radius=r.range(.003,.012)*(1+.25*sin(47*t))*(phone?1.38:1);
    pearls.grid(4,3,(u,s)=>{
      const x=radius*sin(PI*s);
      return [v(p.x+x*cos(TAU*u),p.y-radius*.98*cos(PI*s),p.z-x*sin(TAU*u)),c,b,d,w];
    });
  }
  return (rings+1)*(rows+1);
}

// Only the thin overhang admits much light. The foot, recess and face
// stay solid so the folds remain legible against a sunlit background.
function glaze(geometry,count) {
  const {color,uv}=geometry.attributes;
  const rgba=new Float32BufferAttribute(new Float32Array(color.count*4),4);
  for(let i=0;i<color.count;i++) {
    const a=abs(uv.getX(i)-1),t=uv.getY(i)/3;
    const hem=smooth(.03,.372,a)*smooth(.531,.417,a)*smooth(.853,.755,t);
    rgba.setXYZW(i,color.getX(i),color.getY(i),color.getZ(i),i<count?1-.176*hem:1);
  }
  geometry.setAttribute('color',rgba);
}

const antennaRadius=curve([[0,.056],[.058,.096],[.196,.056],[.373,.035],
  [.531,.029],[.781,.022],[.885,.022],[.95,.033],[.982,.028],[1,0]]);
const up=v(0,1,0);
function feeler(side,joint,skin,pearls,light,phone) {
  const socket=v(side*.116,.197,1.039);
  const joints=Array.from({length:shaft+1},(_,i)=>joint('Rhinophore '+side+' • '+i,v(0,i/shaft,0)));
  const base=joints[0].slot;
  function shape(u,t) {
    const turn=u*TAU, i=min(shaft-1,Math.floor(t*shaft));
    const ring=1+.026*sin(53*t+3*turn)+.021*sin(turn*8+t*4);
    const r=antennaRadius(t)*ring;
    const c=dye(0xc2a49d).lerp(dye(0x998eab),smooth(.14,.57,t))
      .lerp(dye(0x1daabe),smooth(.5,.91,t)).multiplyScalar(.74+.17*cos(4*turn+4*t)+.07*sin(70*t));
    return [v(r*cos(turn),t,-r*sin(turn)),c,base+i,base+i+1,t*shaft-i];
  }
  const reach=t=>t*(1+.681*(1-t));
  skin.grid(phone?10:17,phone?19:28,(u,t)=>{
    const point=shape(u,reach(t));
    const k=1-.372*smooth(.068,.796,reach(t));
    point[0].x*=k;
    point[0].z*=k;
    return point;
  },false,.32,.5);
  light.grid(phone?10:17,phone?19:32,(u,t)=>{
    const point=shape(u,reach(t));
    point[0].x*=1.067;
    point[0].z*=1.067;
    return point;
  },false,1,1);

  // Small wet ocelli embedded at the base, below the flexible portion.
  const pit=v(.19*side,.251,1.086);
  const head=segments-1;
  pearls.oval(pit,.028,.03,.032,dye(0x715450),head);
  const eye=pit.clone().add(v(.012*side,.004,.012));
  pearls.oval(eye,.021,.022,.023,dye(0x181321),head);
  pearls.oval(eye.add(v(.018*side,.013,.008)),.006,.005,.006,dye(0xfffdff).multiplyScalar(2),head,6,4);

  const basePos=v(), aim=v(), turn=new Quaternion();
  return (pose,headBone)=>{
    const {time,charge,drive,down,impact}=pose;
    const flex=(1-.67*down)*(1-.37*impact);
    const wave=sin(time*2.83+side*2.05);
    const reach=flex*(.527+.044*wave+.077*charge-.131*drive);
    const fan=flex*(.32+.076*sin(1.81*time+side*1.57)+.139*charge-.071*drive);
    const rise=flex*(.376+.099*sin(time*2.12+side*1.63)+.198*charge-.21*drive);
    basePos.copy(socket).sub(headBone.rest).multiply(headBone.scale)
      .applyQuaternion(headBone.quaternion).add(headBone.position);
    for(let i=0;i<=shaft;i++) {
      const t=i/shaft, bone=joints[i], curve=.63+.046*wave;
      const x=side*fan*(.493*t+.507*t*t), y=rise*t*(1+curve*(1-t));
      const z=reach*t*(.46+.54*t);
      aim.set(side*fan*(.493+1.014*t),rise*(1+curve*(1-2*t)),reach*(.46+1.08*t));
      bone.position.set(x,y,z).applyQuaternion(headBone.quaternion).add(basePos);
      turn.setFromUnitVectors(up,aim.normalize());
      bone.quaternion.copy(headBone.quaternion).multiply(turn);
      bone.scale.set(1-.46*down,.7*flex,1-.46*down);
    }
  };
}

export function sculpt(root,quality,floor,ground) {
  const phone=quality==='phone', high=quality==='high';
  const [skin,pearls,light]=['mantle','pearls','light'].map(part=>surface(true,'silkslug '+part+quality));
  const model=new Group(), bones=[];
  function joint(name,p) {
    const bone=new Bone();
    bone.name=name;
    bone.rest=p;
    bone.position.copy(p);
    bone.slot=bones.push(bone)-1;
    model.add(bone);
    return bone;
  }
  for(let i=0;i<=segments;i++) joint('Pedal wave '+i,v(0,0,length*(i/segments-.5)));
  const mantleCount=skin.kept ? 0 : skinDetail(skin,pearls,Rand(7261),phone,high);
  const tips=[-1,1].map(s=>feeler(s,joint,skin,pearls,light,phone));
  model.updateMatrixWorld(true);
  const rig=new Skeleton(bones);
  const map=nacre(phone);
  const mantle=skin.build('Opal mantle and pleated foot',{
    map,bumpMap:map,bumpScale:1.13,roughness:.218,metalness:.076,transparent:true
  },rig,shape=>glaze(shape,mantleCount));
  mantle.renderOrder=-1;
  const studs=pearls.build('Wet mantle beads and sensory pits',{roughness:.183},rig);
  const endGlow=new DataTexture(Uint8Array.from({length:64},(_,i)=>
    i%4===3 ? 255 : 255*smooth(.642,.917,Math.floor(i/4)/15)),1,16);
  endGlow.magFilter=LinearFilter;
  endGlow.needsUpdate=true;
  const bulbs=light.build('Luminous feeler tips',{
    emissive:0x00ffd3,emissiveMap:endGlow,roughness:.16,transparent:true,opacity:.87,depthWrite:false
  },rig);
  mantle.castShadow=!phone;
  const meshes=[mantle,studs,bulbs];
  model.add(...meshes);
  model.name='Silk Slug';
  root.add(model);
  const jaw=v(), saddle=v();
  function pose(a) {
    const {yaw,time,drive,charge,down,impact,side}=a;
    const dx=sin(yaw), dz=cos(yaw);
    const life=1-down, run=(a.run??0)*drive;
    for(const mesh of meshes) mesh.boundingSphere.radius=3.45+run;
    // The heel pushes to the lip of the stone. The rest of the surge
    // unfolds along the sole, keeping the jaw and feelers together.
    for(let i=0;i<=segments;i++) {
      const t=i/segments, b=bones[i], fore=smooth(.43,.958,t);
      const pulse=sin(23*t-4.1*time)*life;
      const rear=smooth(.39,.02,t);
      const advance=drive*1.01-charge*.468-impact*.237;
      const z=b.rest.z+advance*fore+.034*pulse+.121*down*rear+run*(.45+.55*smooth(0,.9,t));
      const x=sin(10*t-1.6*time)*.061*life+side*(.139*impact+.134*down)*fore;
      const lift=fore*(.413*charge+.137*drive+.021*life*(.95+sin(2.4*time)));
      const px=a.x+dx*z+dz*x, pz=a.z+dz*z-dx*x;
      const slope=(floor(px+dz*.36,pz-dx*.36)-floor(px-dz*.36,pz+dx*.36))/.72;
      // Beyond the stone the path can rise or fall by more than a metre.
      const ledge=floor(px,pz), over=run ? smooth(2.3,3.6,Math.hypot(px,pz)) : 0;
      const y=over ? lerp(ledge,ground(px,pz)+.24,over) : ledge;
      b.position.set(px,y+lift,pz);
      b.rotation.set(-fore*(.256*charge-.154*drive)+.086*impact,
        yaw+.095*cos(10*t-1.6*time)*life,slope+.37*impact*side+.145*side*down,'YXZ');
      b.scale.set(1+.049*pulse+.136*charge-.158*drive+.187*down,
        1+.067*pulse+.168*charge-.107*drive-.691*down-.24*impact,1);
    }
    const head=bones[segments-1];
    for(const flex of tips) flex(a,head);
    const nose=bones[segments];
    nose.scale.y*=.926+.52*charge+.251*drive+.06*sin(4*time);
    jaw.set(0,.099,0).multiply(nose.scale).applyQuaternion(nose.quaternion).add(nose.position);
    saddle.copy(bones[12].position);
    saddle.y+=.264*bones[12].scale.y;
    studs.visible=(a.range ?? a.distance)<(phone?9:15);
    bulbs.material.emissiveIntensity=(.831+.175*sin(time*3.1)+1.85*charge)*life;
    bulbs.material.color.setScalar(1-.84*down);
    mantle.material.color.setRGB(.83+.414*impact,.847-.36*impact-.19*down,.85-.241*down);
    mantle.material.emissive.setRGB(.014+.16*impact,.007+.057*charge,.018+.097*charge);
  }
  return {pose,jaw,saddle,bones,feelers:[bones[segments+shaft+1],bones.at(-1)]};
}
