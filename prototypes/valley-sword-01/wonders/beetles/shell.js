import { Float32BufferAttribute, Group } from 'three';
import { smooth, TAU } from '../../../valley-01/util.js';
import { sentries } from '../../../root-door-03/sentries.js';
import { door } from '../tiny/place.js';
import { warning, rest } from './guard.js';

const {abs,cos,hypot,max,sin}=Math;

// The study batches each material into one mesh. Put the stride into
// relative shapes on those batches, so even the spurs on the shins and
// their shadows walk without a separate draw for every joint.
function rig(part,jaws=false) {
  // Only the joined batches use body coordinates. The study also
  // shares unit spheres with the lanterns and library. Leave those alone.
  if(part.geometry.type!=='BufferGeometry') return;
  const g=part.geometry, p=g.attributes.position;
  const shapes=Array.from({length:jaws?1:4},()=>new Float32BufferAttribute(new Float32Array(p.count*3),3));
  const gold=part.material.color.getHex()===0xcf8e35;
  let used=false;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), s=Math.sign(x), w=abs(x);
    if(jaws) {
      if(z<.195 || y>-.049) continue;
      const by=smooth(.195,.32,z);
      shapes[0].setXYZ(i,s*.122*by,.008*by,.042*by);
    } else {
      // The centre leg swings with the opposite front and rear legs.
      if(w<.31 || y>.32) continue;
      const pair=z>.13?1:z<-.17?-1:0;
      if(gold && hypot(w-.427+.034*pair*pair,y-.283,z-.278*pair+.037)>.036) continue;
      const tripod=pair?s:-s;
      const joint=smooth(.31,.43,w), toe=joint*(.42+.58*smooth(.28,.067,y));
      shapes[0].setXYZ(i,0,0,.136*tripod*toe);
      shapes[tripod>0?1:2].setXYZ(i,.018*s*toe,.096*toe,0);
      shapes[3].setXYZ(i,-s*.235*toe,.21*toe,-pair*.12*toe);
    }
    used=true;
  }
  if(!used) return;
  g.morphAttributes.position=shapes;
  g.morphTargetsRelative=true;
  part.updateMorphTargets();
  return part.morphTargetInfluences;
}

function animate(body,a) {
  const head=body.children.find(m=>m.isGroup);
  const [left,right,brow]=head.children.filter(m=>m.isGroup),feelers=[left,right];
  const enamel=brow.children.find(m=>body.children.some(b=>b.material===m.material)).material;
  const shadow=body.children.find(m=>m.material?.transparent);
  body.parent.add(shadow);
  const legs=body.children.filter(m=>m.isMesh && !m.material.vertexColors).map(m=>rig(m)).filter(Boolean);
  const jaws=head.children.filter(m=>m.isMesh).map(m=>rig(m,true)).filter(Boolean);
  const lights=new Set(),halos=[];
  body.traverse(m=>{
    if(m.isSprite) halos.push(m);
    if(m.material?.emissiveIntensity>2) lights.add(m.material);
  });
  const size=a.size;
  body.scale.setScalar(size);
  shadow.scale.setScalar(size);
  return ()=>{
    const {state,age,time,yaw}=a;
    body.visible=shadow.visible=!!a.hp || age<2.1;
    if(!body.visible) return;
    const wind=state==='windup'?smooth(0,warning*.86,age):0;
    const rush=state==='lunge'?1:0;
    const spent=state==='recover'?1-smooth(.16,rest,age):0;
    const flinch=state==='flinch'?sin(Math.PI*age/.33):0;
    const dead=a.hp?0:smooth(0,.52,age);
    const sink=a.hp?0:smooth(.8,2.1,age);
    const pulse=.5+.5*cos(time*36);
    const step=a.walked*TAU/.575, up=sin(step), gait=a.pace*(1-dead);
    for(const shape of legs) {
      shape[0]=-cos(step)*gait;
      shape[1]=max(0,up)*gait;
      shape[2]=max(0,-up)*gait;
      shape[3]=dead;
    }
    for(const shape of jaws) shape[0]=wind+.84*rush+.08*abs(sin(time*4));
    const x=a.x-door.x,z=a.z-door.z;
    shadow.position.set(x,.004,z);
    shadow.rotation.set(-Math.PI/2,yaw,0,'YXZ');
    const lift=.085*wind+.032*flinch+.014*gait*abs(up)+.57*dead-.89*sink;
    body.position.set(x,.0016+size*lift,z);
    body.rotation.set(-.175*wind+.028*spent-.14*flinch,yaw,
      .036*up*gait+.24*a.side*flinch+3.03*a.side*dead,'YXZ');
    head.rotation.set(.052*sin(time*3.4)-(a.engaged ? .19 : 0)-.31*wind+.23*spent-.15*rush,
      (a.engaged ? .03 : .24)*sin(time*2.7),0);
    for(const [i,feeler] of feelers.entries()) {
      const side=i?1:-1;
      feeler.rotation.set(.26*sin(time*5+i)-.54*wind+.47*rush,
        side*(.17*sin(time*3.6+i)+.49*wind-.66*rush),side*.16*cos(time*6+i));
    }
    for(const mat of lights) {
      mat.emissive.setRGB(1,.36-.33*wind,.017);
      mat.emissiveIntensity=(2.65+wind*(4+4*pulse)+a.flash*45)*(1-dead);
    }
    // At arm's length both tips can be outside the frame. The forehead
    // between them gives the same warning as the lights on the antennae.
    enamel.emissive.setRGB(1,.105,.006);
    enamel.emissiveIntensity=wind*(.65+.55*pulse)+a.flash*3;
    for(const halo of halos) {
      halo.material.color.setRGB(1,.45-.39*wind,.047);
      halo.material.opacity=(.78+.22*wind)*(1-dead);
      halo.scale.setScalar(.21+wind*(.19+.13*pulse));
    }
  };
}

export function shells({scene,tex,world},bugs) {
  const root=new Group();
  root.name='Root beetles';
  root.position.set(door.x,world.height(door.x,door.z),door.z);
  // Keep the four lacquered shells, gold filigree and lights of Test 3.
  // Discard the old fixed obstacles. The targets themselves now move.
  sentries(root,()=>0,[],tex);
  const poses=[...root.children].map((body,i)=>animate(body,bugs[i]));
  scene.add(root);
  return {
    view(near) {
      root.visible=near;
      if(near) for(const pose of poses) pose();
    },
    dispose() {
      root.removeFromParent();
      const materials=new Set(),geometries=new Set();
      root.traverse(m=>{
        if(m.material) materials.add(m.material);
        if(m.isMesh) geometries.add(m.geometry);
      });
      for(const m of materials) m.dispose();
      for(const g of geometries) g.dispose();
    }
  };
}
