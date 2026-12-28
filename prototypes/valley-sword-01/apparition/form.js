// One body between two animals. Rabbit and stag have the same joints, so halfway through the leap both skins hang on one
// skeleton that is part rabbit and part stag, and fill the same shape. The wave of light then only has to pass over it.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp } from '../../valley-01/util.js';

const { max }=Math;
const limb=['Fore','ForeUpper','ForeLower','Rear','RearUpper','RearLower'];
const heads=['Chin','EarR','EarL','LidR','LidL'];
// When the light reaches each part, from the first to the last bit of it. It starts at the nose, runs back along the neck
// and spine, and out through each leg on its way.
const reached={ Poll:[0,.2],Chin:[.02,.1],Ear:[.16,.3],Lid:[.08,.12],Throat:[.18,.28],Ruff:[.26,.4],Chest:[.34,.95],Tail:[.94,1],
  Fore:[.42,.5],ForeUpper:[.5,.58],ForeLower:[.58,.64],ForeFoot:[.64,.68],Rear:[.76,.85],RearUpper:[.85,.92],RearLower:[.92,.97],RearFoot:[.97,1] };

// The room every bone's part of the skin takes up around its joint, in metres: a box, and how thick it is around the way
// to the next joint.
function measure(skin,bones,size) {
  const { skeleton,geometry:g }=skin, { position:p,skinIndex:id,skinWeight:w }=g.attributes, out={}, v=new Vector3(), rest=new Matrix4(), at=new Vector3();
  for(const [i,bone] of skeleton.bones.entries()) {
    const next=bone.children.find(o=>o.isBone && limb.some(n=>bone.name.slice(0,-1)===n)), way=next?.position.clone();
    out[bone.name]={ i,bone,joint:new Vector3().setFromMatrixPosition(rest.copy(skeleton.boneInverses[i]).invert()),
      lo:new Vector3(1,1,1).multiplyScalar(9),hi:new Vector3(1,1,1).multiplyScalar(-9),
      next:next?.name,length:way && way.length()*size,way:way?.normalize(),thick:0,n:0 };
  }
  const list=skeleton.bones.map(b=>out[b.name]);
  for(let i=0;i<p.count;i++) {
    let best=0; for(let j=1;j<4;j++) if(w.getComponent(i,j)>w.getComponent(i,best)) best=j;
    const part=list[id.getComponent(i,best)];
    v.fromBufferAttribute(p,i).sub(part.joint).multiplyScalar(size);
    part.lo.min(v); part.hi.max(v);
    if(part.way) { part.thick+=at.copy(v).addScaledVector(part.way,-v.dot(part.way)).length(); part.n++; }
  }
  for(const part of list) { part.thick/=part.n || 1; part.size=size; }
  return out;
}

// Writes aSeam on every skin of one animal: when, from 0 to 1, the wave reaches each corner.
function wavefront(skins,parts) {
  const v=new Vector3();
  for(const skin of Object.values(skins)) {
    const { position:p,skinIndex:id,skinWeight:w,aSeam }=skin.geometry.attributes, list=skin.skeleton.bones.map(b=>parts[b.name]);
    for(let i=0;i<p.count;i++) {
      let sum=0, all=0;
      for(let j=0;j<4;j++) {
        const much=w.getComponent(i,j), part=list[id.getComponent(i,j)];
        if(!much || !part) continue;
        const { name }=part.bone, [from,to]=reached[name] ?? reached[name.slice(0,-1)];
        v.fromBufferAttribute(p,i).sub(part.joint).multiplyScalar(part.size);
        const t=part.way ? v.dot(part.way)/part.length : name.startsWith('Ear') ? v.length()/max(part.hi.y,part.hi.x-part.lo.x)
          : name.endsWith('Foot'+name.slice(-1)) ? .5 : (part.hi.z-v.z)/(part.hi.z-part.lo.z);
        sum+=much*(from+(to-from)*clamp(t,0,1)); all+=much;
      }
      aSeam.setX(i,sum/(all || 1));
    }
    aSeam.needsUpdate=true;
  }
}

export function form(rabbit,stag,size) {
  const a=measure(rabbit.skins.Rime,rabbit.bones,rabbit.body.scale.x), b=measure(stag.skins.Rime,stag.bones,size), names=Object.keys(a).filter(n=>b[n]);
  wavefront(rabbit.skins,a); wavefront(stag.skins,b);
  const all=[...Object.values(rabbit.bones),...Object.values(stag.bones)];
  const joints=Object.fromEntries(names.map(n=>[n,{ p:new Vector3(),q:new Quaternion(),pa:new Vector3(),pb:new Vector3(),qa:new Quaternion(),qb:new Quaternion() }]));
  const none=new Vector3(), way=new Vector3(), was=new Vector3(), fit=new Vector3(), off=new Vector3(), lo=new Vector3(), hi=new Vector3();
  const q=new Quaternion(), m=new Matrix4(), n=new Matrix4(), one=new Vector3(1,1,1);
  let held=false;
  const hold=on=>{ if(on!==held) for(const bone of all) bone.matrixWorldAutoUpdate=!on; held=on; };

  // The box of one animal becomes the box between the two.
  function box(part,k,ra,sb) {
    lo.lerpVectors(ra.lo,sb.lo,k); hi.lerpVectors(ra.hi,sb.hi,k);
    fit.subVectors(hi,lo).divide(way.subVectors(part.hi,part.lo).max(one.setScalar(.01)));
    one.setScalar(1);
    off.copy(lo).sub(way.copy(part.lo).multiply(fit));
  }
  function along(part,J,next,own,k,ra,sb) {
    way.subVectors(next.p,J.p); const length=way.length(); way.divideScalar(length);
    q.setFromUnitVectors(was.copy(part.way).applyQuaternion(own),way).multiply(own);
    const x=length/part.length, y=lerp(ra.thick,sb.thick,k)/part.thick, d=part.way, e=x-y;
    m.compose(J.p,q,one);
    n.set(y+e*d.x*d.x,e*d.x*d.y,e*d.x*d.z,0, e*d.y*d.x,y+e*d.y*d.y,e*d.y*d.z,0, e*d.z*d.x,e*d.z*d.y,y+e*d.z*d.z,0, 0,0,0,1);
    m.multiply(n);
  }
  const scaled=new Matrix4(), local=new Matrix4(), head=new Matrix4();

  // Both animals have been posed. k says how much of a stag the body is.
  function set(k) {
    hold(false);
    rabbit.body.updateMatrixWorld(true); stag.root.updateMatrixWorld(true);
    if(k<=0 || k>=1) return;
    for(const name of names) {
      const J=joints[name];
      a[name].bone.matrixWorld.decompose(J.pa,J.qa,none); b[name].bone.matrixWorld.decompose(J.pb,J.qb,none);
      J.p.lerpVectors(J.pa,J.pb,k); J.q.slerpQuaternions(J.qa,J.qb,k);
    }
    hold(true);
    for(const [mine,own,size] of [[a,'qa',rabbit.body.scale.x],[b,'qb',stag.root.scale.x]]) {
      scaled.makeScale(size,size,size);
      for(const name of names) {
        const part=mine[name], J=joints[name], world=part.bone.matrixWorld;
        if(heads.includes(name)) continue;
        if(part.way) along(part,J,joints[part.next],J[own],k,a[name],b[name]);
        else { box(part,k,a[name],b[name]); m.compose(J.p,J.q,one); m.multiply(n.makeTranslation(off.x,off.y,off.z)).scale(fit); }
        world.copy(m).multiply(scaled);
        if(name==='Poll') head.copy(world);
      }
      // Eyes, ears and jaw stay where they are on their own animal's head. The rabbit's ears grow longer meanwhile.
      for(const name of heads) {
        const { bone }=mine[name], world=bone.matrixWorld;
        local.compose(bone.position,bone.quaternion,bone.scale);
        world.copy(head).multiply(local);
        if(mine===a && name.startsWith('Ear')) world.scale(fit.set(1-.25*k,1+.55*k,1-.25*k));
      }
    }
  }
  return { set,release:()=>hold(false) };
}
