import {BufferGeometry, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Vector3} from 'three';
import {gait} from '../gait.js';

const {sin, cos, abs, hypot, max, PI} = Math;
const {clamp, smoothstep} = MathUtils;

const sides = [[-1,'R'],[1,'L']];

// The valley's direct light only casts scenery shadows. Draw soft local
// occlusion under the belly and at the four independent hoof contacts.
function shade(model) {
  const p=[], color=[], index=[], rings=[];
  const g=new BufferGeometry();
  for (let k=0;k<5;k++) {
    const base=p.length/3, ring=[];
    for (let i=0;i<13;i++) {
      const a=i*PI/6;
      const x=i ? cos(a)*(k ? .32 : 1.14) : 0;
      const z=i ? sin(a)*(k ? .38 : 2.01) : 0;
      ring.push({x,z});
      p.push(x,0,z);
      color.push(.004,.003,.001,i ? 0 : .76);
      if(i) index.push(base,base+(i%12)+1,base+i);
    }
    rings.push(ring);
  }
  const attr=new Float32BufferAttribute(p,3);
  g.setAttribute('position',attr);
  g.setAttribute('color',new Float32BufferAttribute(color,4));
  g.setIndex(index);
  const shape=new Mesh(g,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shape.frustumCulled=false;
  model.add(shape);
  return function plant(i,x,y,z,fade=1) {
    if(!i) {
      shape.visible=fade>.01;
      shape.material.opacity=fade;
    }
    for(const [j,v] of rings[i].entries()) attr.setXYZ(i*13+j,x+v.x,y+.026,z+v.z);
    attr.needsUpdate=true;
  };
}

// Where the hooves stand, spread for a sweep of the head.
const spreading=(brace,sign)=>smoothstep(brace, sign > 0 ? 0 : .19, sign > 0 ? .8 : 1);
const tread=height=>gait({height,rate:[.85,.25],duty:[.66,.058,.3],trotting:[1.2,2.2],running:[3.4,5],lift:[.09,.2],
  shift:.1,far:.78,rest(h,a) {
    const spread=spreading(a.brace,h.sign);
    h.x=h.sign*((h.front ? .39 : .35)+spread*(h.front ? .154 : .046));
    h.z=h.front ? .67+.062*spread : -.84-.062*spread;
  }});

// Solve the hock (rear) or carpus (front) in the plane through the leg
// and planted hoof. The joints face opposite ways in the two pairs.
function limb(bones, name, side, sign, plant, foot) {
  const upper = bones[name + side], knee = bones[name + 'Knee' + side], heel = bones[name + 'Heel' + side];
  const front = name === 'Fore', bend = front ? 1 : -1;
  const a = knee.position.length(), b = heel.position.length();
  const hip = new Vector3(), goal = new Vector3(), joint = new Vector3(), pole = new Vector3(0,0,bend);
  const localA = knee.position.clone().normalize(), localB = heel.position.clone().normalize();
  const inv = new Quaternion(), hipRotation = new Quaternion();
  const at = new Vector3();

  return (steps, actor, rig, {brace, down}) => {
    const hoof = steps.feet[(sign > 0 ? 2 : 0) + (front ? 1 : 0)], spread = spreading(brace,sign);
    // A planted hoof stays where it is while the body moves on.
    steps.local(hoof,actor,rig.position.y,at);
    const x = at.x - sign*.12*down, z = at.z - down*bend*.23, land = at.y;
    plant(foot,x,land,z+.034);
    const y = .139 + land + hoof.rise*(1-down) + sin(PI*spread)*.065 + .35*down;
    // Update the two parent matrices only. Body transforms are relative to
    // the animal root, so a moving or sloped ground never drifts the feet.
    hip.copy(upper.position).applyMatrix4(upper.parent.matrix);
    if (front) hip.applyMatrix4(bones.Loin.matrix);
    goal.set(x,y,z).sub(hip);
    const span = goal.length(), d = clamp(span, abs(a-b)+.01, a+b-.001);
    goal.normalize();
    const length = (a*a + d*d - b*b)/(2*d);
    joint.copy(pole).addScaledVector(goal,-goal.dot(pole)).normalize()
      .multiplyScalar(Math.sqrt(max(0,a*a-length*length))).addScaledVector(goal,length);
    inv.copy(bones.Loin.quaternion);
    if (front) inv.multiply(bones.Withers.quaternion);
    inv.invert();
    upper.quaternion.setFromUnitVectors(localA,hip.copy(joint).normalize());
    goal.multiplyScalar(d).sub(joint);
    knee.scale.y = max(1, (span-a)/b);
    knee.quaternion.setFromUnitVectors(localB,goal.normalize());
    heel.quaternion.copy(knee.quaternion).invert();
    heel.rotateX(hoof.arc*.41);
    heel.rotateY(sign*(.082+spread*.12));
    knee.quaternion.premultiply(hipRotation.copy(upper.quaternion).invert());
    upper.quaternion.premultiply(inv);
  };
}

export function rigBarkjaw(model, variant) {
  const bones = {}, details = [];
  model.traverse(o => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isSkinnedMesh) return;
    if (o.material.name === 'Shag') details.push(o);
    if (variant && ['Shag','Bangs','Winter nap'].includes(o.material.name)) {
      o.material = o.material.clone();
      o.material.color.setRGB(.69,.64,.59);
    }
  });
  const plant=shade(model);
  const legs = sides.flatMap(([sign,side],i) =>
    ['Fore','Hind'].map((name,k)=>limb(bones,name,side,sign,plant,i*2+k+1)));
  const lids = sides.map(([s])=>new Vector3(.86,0,-s*.62).normalize());
  const {Loin,Withers,Poll,Tassel,Switch,Locks,Baleen,Gullet} = bones;
  const base = Loin.position.clone(), face = Poll.position.clone();
  const jaw = new Vector3(), tip = new Vector3();
  let steps;
  // Check a capsule along each actual swinging blade, including the wrist.
  function touches(p) {
    for (const [s,side] of sides) {
      for (const h of [-1,1]) {
        const joint = bones['Knuckle'+(h===1?'High':'Low')+side];
        joint.updateWorldMatrix(true,false);
        jaw.setFromMatrixPosition(joint.matrixWorld);
        tip.set(-s*.33,-h*.13,.21).applyMatrix4(joint.matrixWorld).sub(jaw);
        const t = clamp(((p.x-jaw.x)*tip.x+(p.z-jaw.z)*tip.z)/(tip.x**2+tip.z**2),0,1);
        if (hypot(p.x-jaw.x-t*tip.x,p.z-jaw.z-t*tip.z) < .418) return true;
      }
    }
    return false;
  }

  function pose(ctx, a, time, motion) {
    const {brace, unfurl, close, bite, chew, pull, swing, thrust, gaze, flinch, down, stride, dt=0, fresh} = motion;
    steps ??= tread(ctx.height);
    const going = steps.step({x:a.x,z:a.z,yaw:a.yaw,brace,down},dt,fresh);
    const phase = going.phase*2*PI, run = going.run*stride, trot = stride*(1-.45*run), rock = run*sin(phase-.3);
    const t = time+variant*3.1, breath = sin(t*2.35);
    const tension = max(brace,stride,flinch);
    model.position.set(a.x,ctx.height(a.x,a.z),a.z);
    model.rotation.set(0,a.yaw,down*a.side*1.35,'YXZ');
    model.position.y += down*.28;
    const d = hypot(ctx.player.x-a.x,ctx.player.z-a.z);
    plant(0,0,0,.03,(1-smoothstep(d,16,24))*max(0,1-down*11));
    for (const detail of details) detail.visible = d < (ctx.quality==='phone' ? 8 : 16)*(ctx.sight ?? 1);
    Loin.position.copy(base);
    Loin.position.x += .026*sin(phase)*trot+.048*swing;
    Loin.position.y += .012*breath + .03*sin(phase*2)*trot-.055*rock-.086*brace-.038*flinch-.15*down;
    Loin.position.z += .06*brace + .17*thrust-.068*pull-.19*flinch;
    Loin.rotation.set(.019*trot*sin(phase*2)-.1*rock,.12*swing,.018*trot*sin(phase));
    Withers.scale.x = 1+.018*breath;
    Withers.rotation.set(-.057*brace-.051*thrust+.015*breath+.05*rock,.16*swing+.064*gaze,-.042*swing);
    Poll.position.copy(face);
    Poll.position.z += .046*thrust-.038*pull;
    Poll.rotation.set(-.09+.041*sin(t*1.8)*(1-tension)+.025*stride*cos(2*phase)
      +.147*brace+.072*pull-.185*flinch-.096*thrust+.38*down,
      gaze+.46*swing+.046*chew*close, .034*sin(t*1.5)-.16*swing+.123*chew*close+.16*a.side*flinch,'YXZ');
    Locks.rotation.x = .023*sin(t*3.2)+.052*stride*sin(phase*2.1)-.13*flinch;
    Locks.rotation.z = -.12*swing+.055*sin(t*2.8);
    Tassel.rotation.x = .046+.11*sin(t*1.94)+.21*stride;
    Tassel.rotation.z = .31*sin(t*2.51)+.14*sin(t*3.5)+.47*stride*sin(phase);
    Switch.rotation.z = .31*sin(t*2.51-1.6)+.26*stride*cos(phase);
    Switch.rotation.x = .07+.16*cos(t*2.08);
    const blink = smoothstep(cos(.76+t*1.34+.3*sin(t*.4)),.981,1);
    // Opposed files rock against one another. The two rakers exchange the
    // leading edge of the strip while the four outer scutes pin the tree.
    Gullet.rotation.z = .17*chew-.25*bite;
    Baleen.rotation.z = -.21*chew+.14*bite;
    Gullet.scale.x = Gullet.scale.y = .8+.24*unfurl+.046*bite;
    for (const [s,side] of sides) {
      bones['Lid'+side].quaternion.setFromAxisAngle(lids[+(s>0)],.99*max(blink,flinch,down)+.12*pull);
      bones['Nostril'+side].scale.y = 1+.14*breath-.62*pull-.46*flinch;
      bones['Ear'+side].rotation.set(.096*cos(t*3+s)+.39*brace,.46*s*brace,s*(.092*sin(t*3.45)+.49*max(0,sin(t*1.66+s))**16));
      bones['Hook'+side].rotation.set(.47*s*(1-unfurl)+.35*bite-.082*s*pull,.186*chew+s*.28*(1-unfurl),s*.18*(1-unfurl));
      for (const h of [-1,1]) {
        const key = (h===1?'High':'Low') + side;
        const open = smoothstep(unfurl,h===1 ? 0 : .1,h===1 ? .91 : 1);
        const grip = smoothstep(close,h===1 ? 0 : .07,h===1 ? .94 : 1);
        const flex = .078*chew*grip;
        bones['Root'+key].rotation.set(
          h*(.512-.78*open+.26*grip)+.16*flex,
          s*(.112+.543*open-.66*grip)+flex, -s*h*.095*open,'YXZ');
        bones['Knuckle'+key].rotation.set(
          h*(-.27+.36*open-.074*grip)+.35*flex,
          s*(-.78+1.07*open-.34*grip)+.53*flex, s*h*.09*open,'YXZ');
      }
    }
    Loin.updateMatrix();
    Withers.updateMatrix();
    for (const leg of legs) leg(steps,a,model,motion);
    Poll.updateMatrix();
    return jaw.set(0,-.31,.66).applyMatrix4(Poll.matrix)
      .applyMatrix4(Withers.matrix).applyMatrix4(Loin.matrix)
      .applyQuaternion(model.quaternion).add(model.position);
  }
  return {model, pose, touches};
}
