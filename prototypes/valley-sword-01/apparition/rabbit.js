// The white rabbit's body: sits, nibbles, washes, listens, hops and leaps. Its paws stay where they stand while the back
// moves above them. The bones have the names of the stag's, see sculpt.py.
import { Color, Float32BufferAttribute, Group, MeshStandardMaterial, Quaternion, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp, smooth } from '../../valley-01/util.js';
import { plainBones } from '../../../game/wildlife/arrive.js';
import { paint, winterLight } from '../../white-stag-02/coat.js';
import { changing, coatOf, fur } from './fur.js';

const { sin, cos, max, sqrt, abs }=Math;
const X=new Vector3(1,0,0), sides=[[-1,'R'],[1,'L']];
// The ear tips of the seated animal reach the crown of an ordinary Rime Antler.
const SIZE=1.77;

// Keep the carved toes, eyelids and cupped ears of the jointed skin. Carry the
// study's dark ear tips and warm eyes through the change into the stag's face.
function winterCoat(skin) {
  const {geometry:g,skeleton,material}=skin, joints=g.attributes.skinIndex;
  const frost=new Color(0x393e51), inside=new Color(0xdb705a), amber=new Color(0xfaa03d);
  paint(g,(c,x,y,z,ny,i)=>{
    const bone=skeleton.bones[joints.getX(i)].name;
    if(material.name==='Gloss') {
      if(bone.startsWith('Lid') && c.r>.09 && c.r<.55) c.copy(amber);
      return;
    }
    if(bone.startsWith('Ear')) {
      const t=(y-1.215)/.675;
      c.lerp(inside,.87*smooth(.87,.41,c.g)).lerp(frost,smooth(.74,.97,t));
    } else if(bone==='Poll') {
      const socket=Math.hypot(abs(x)-.104,y-1.145,z-.595);
      c.lerp(frost,.83*smooth(.092,.042,socket));
    }
  });
}

// Two links from a joint to a point, bent towards pole. All in the metres of the body.
function limb(bones,names,poleOf) {
  const [a,b,c]=names.map(n=>bones[n]), ab=b.position.clone(), bc=c.position.clone(), la=ab.length(), lb=bc.length();
  const ra=ab.clone().normalize(), rb=bc.clone().normalize(), hip=new Vector3(), way=new Vector3(), pole=new Vector3(), knee=new Vector3();
  const u=new Quaternion(), v=new Quaternion(), foot=new Quaternion();
  const rest=a.position.clone();
  return (chest,goal,pitch)=>{
    hip.copy(rest).applyQuaternion(chest.quaternion).add(chest.position);
    way.subVectors(goal,hip);
    const far=way.length(), d=clamp(far,abs(la-lb)+.01,la+lb-.004);
    way.divideScalar(far);
    pole.copy(poleOf).addScaledVector(way,-way.dot(poleOf)).normalize();
    const along=(la*la+d*d-lb*lb)/(2*d);
    knee.copy(way).multiplyScalar(along).addScaledVector(pole,sqrt(max(0,la*la-along*along)));
    u.setFromUnitVectors(ra,pole.copy(knee).normalize());
    a.quaternion.copy(chest.quaternion).invert().multiply(u);
    v.setFromUnitVectors(rb,pole.copy(way).multiplyScalar(d).sub(knee).normalize());
    b.quaternion.copy(u).invert().multiply(v);
    foot.setFromAxisAngle(X,pitch);
    c.quaternion.copy(v).invert().multiply(foot);
  };
}

export async function rabbit({ surface=()=>{},shine,layers=14,height }) {
  const { scene }=await new GLTFLoader().loadAsync(new URL('./rabbit.glb',import.meta.url).href);
  plainBones(scene);
  const body=new Group(), bones={}, skins={};
  body.name='white-rabbit';
  scene.traverse(o=>{ if(o.isBone) bones[o.name]=o; });
  scene.traverse(o=>{
    if(!o.isSkinnedMesh) return;
    const { geometry:g }=o, { position:p,uv }=g.attributes, name=o.material.name, n=p.count, long=new Float32Array(n);
    for(let i=0;i<n;i++) {
      if(uv) long[i]=uv.getX(i)*.1;
    }
    g.setAttribute('aSeam',new Float32BufferAttribute(new Float32Array(n),1));
    g.setAttribute('aFur',new Float32BufferAttribute(long,1));
    const material=new MeshStandardMaterial({ name,vertexColors:true,roughness:{ Rime:.95,Gloss:.13,Soft:.62 }[name] });
    if(name!=='Soft') winterCoat(o);
    o.material.dispose();
    surface(material);
    changing(material,shine,{ old:true });
    const skin=skins[name]=new SkinnedMesh(g,material);
    skin.bind(o.skeleton,o.bindMatrix);
    skin.frustumCulled=false; skin.receiveShadow=true;
    body.add(skin);
  });
  body.add(bones.Chest);
  winterLight(body);
  const coat=coatOf({ name:'Rabbit fur' });
  surface(coat);
  const hair=fur(skins.Rime,coat,{ layers,cell:.0135,shine,old:true,root:.72,tip:1.14 });
  body.add(hair.mesh);

  const { Chest,Ruff,Throat,Poll,Chin,Tail }=bones, stand={}, neutral=new Quaternion(), turn=new Quaternion();
  for(const b of Object.values(bones)) stand[b.name]=b.position.clone();
  const own={}; // where every joint of the resting body lies
  body.updateMatrixWorld(true);
  for(const b of Object.values(bones)) own[b.name]=new Vector3().setFromMatrixPosition(b.matrixWorld);
  body.scale.setScalar(SIZE);
  const limbs=sides.map(([s,k])=>({ s,k,
    fore:limb(bones,['Fore'+k,'ForeUpper'+k,'ForeLower'+k],new Vector3(s*.12,0,-1)),
    rear:limb(bones,['Rear'+k,'RearUpper'+k,'RearLower'+k],new Vector3(s*.42,.25,1)),
    wrist:own['ForeLower'+k],heel:own['RearLower'+k] }));
  const goal=new Vector3(), other=new Vector3(), pivot=new Vector3(0,.3,-.3), arm=new Vector3();

  function soil(foot) {
    const s=sin(body.rotation.y), c=cos(body.rotation.y), {x,y,z}=body.position;
    const floor=height(x+SIZE*(foot.x*c+foot.z*s),z+SIZE*(foot.z*c-foot.x*s));
    return clamp((floor-y)/SIZE,-.14,.14);
  }

  // time runs on. crouch, rise, nibble, wash, stretch and tuck go from 0 to 1. look turns the head, prick lets both ears
  // follow what it listens to, lay folds them back.
  function pose({ time:t,crouch=0,rise=0,nibble=0,wash=0,stretch=0,tuck=0,look=0,nod=0,tilt=0,lay=0,prick=0,alarm=0,plant=1 }) {
    const calm=1-max(crouch,stretch,tuck), breath=sin(t*(4.4+5*alarm))*calm, sniff=sin(t*17+2*sin(t*2.3))*(.4+.6*smooth(-.2,.5,sin(t*.9)))*calm;
    const paw=sin(t*11)*wash;
    // The back. It rises over the haunches, or sinks between them before a leap.
    const pitch=-.6*rise-.27*wash+.34*nibble+.1*crouch+.1*stretch*(1-tuck)-.24*tuck+.012*breath;
    neutral.setFromAxisAngle(X,pitch);
    arm.set(0,.58,0).sub(pivot).applyQuaternion(neutral);
    Chest.position.copy(pivot).add(arm);
    Chest.position.y+=.006*breath-.15*crouch-.075*nibble+.02*stretch+.05*rise;
    Chest.position.z+=.05*crouch-.02*nibble+.06*stretch-.03*rise;
    Chest.quaternion.copy(neutral);
    Chest.scale.setScalar(1+.007*breath);
    // The neck carries the head to the grass and keeps it level otherwise.
    Ruff.rotation.set(.62*nibble+.1*crouch+.34*stretch+.1*rise,look*.24,0,'YXZ');
    Throat.rotation.set(.6*nibble+.16*crouch+.42*stretch,look*.24,0,'YXZ');
    turn.copy(Chest.quaternion).multiply(Ruff.quaternion).multiply(Throat.quaternion);
    Poll.rotation.set(nod+.8*nibble+.12*wash+.05*stretch-.06*rise+.012*sniff+.02*sin(t*1.3),look,tilt+.035*sin(t*.83)+.13*paw,'YXZ');
    Poll.quaternion.premultiply(turn.invert());
    Chin.rotation.x=.05*(1+sin(t*15))*nibble;
    Poll.scale.set(1,1,1);
    Tail.rotation.set(-.5*crouch-.25*stretch,.12*max(0,sin(t*1.1))**20*sin(t*30),0);
    const blink=max(0,sin(t*1.17+.6*sin(t*.37)))**240;
    for(const { s,k,fore,rear,wrist,heel } of limbs) {
      const ear=bones['Ear'+k], flick=max(0,cos(t*1.7+s*1.9))**40, idle=sin(t*.61+s*1.3);
      ear.rotation.set(-.05-.95*lay+.12*prick-.32*nibble+.1*idle*calm-.16*rise,
        s*(.35*(1-prick)*(1-lay)+.24*idle*calm)+look*.3*prick,-s*(.02+.11*(1-prick)*calm+.05*nibble-.1*lay+.32*flick*calm),'YXZ');
      bones['Lid'+k].scale.y=1-.95*max(blink,.16*lay);
      // Fore paws: on the ground, before the breast or at the nose, stretched ahead, or drawn in for the landing.
      goal.copy(wrist);
      goal.z+=.1*nibble-.02*crouch; goal.y+=.014*nibble+plant*soil(goal);
      other.set(s*.1,Chest.position.y+.02,.36+.02*sin(t*2+s)); goal.lerp(other,rise*(1-wash));
      other.set(s*(.07+.012*paw*s),Chest.position.y+.27+.055*sin(t*11+s*.6),.55); goal.lerp(other,wash);
      other.set(s*.11,Chest.position.y-.1+.05*s*stretch,.98); goal.lerp(other,stretch);
      other.set(s*.13,Chest.position.y-.36,.5); goal.lerp(other,tuck*stretch);
      fore(Chest,goal,.9*max(rise,wash)-1.15*stretch*(1-tuck)-.2*tuck*stretch);
      // Hind feet: flat, then on their toes, then trailing behind with the soles up, then swung forward.
      goal.copy(heel);
      goal.y+=plant*soil(goal);
      other.set(s*.24,Chest.position.y-.17-.13*s*stretch,-.9+.13*s); goal.lerp(other,stretch);
      other.set(s*.24,Chest.position.y-.36,-.02); goal.lerp(other,tuck*stretch);
      rear(Chest,goal,lerp(2.45*stretch,-.55,tuck*stretch));
    }
  }
  return { body,bones,skins,hair,stand,pose };
}
