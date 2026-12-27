import {
  AnimationMixer, InstancedMesh, MathUtils, Matrix4, PlaneGeometry, ShaderMaterial, Sphere, Vector3
} from 'three';
import { ventPlumes } from '../../creatures-01/steam.js';
import { footholds } from './feet.js';

const { smoothstep, clamp, damp } = MathUtils;
const { sin, cos, PI } = Math;

function steam(root,model) {
  // The Snow Shelf sockets are expressed in the mesh's bind space. Undo
  // the moving parent's transform before calculating local plume drift.
  const inverse=new Matrix4();
  const outlets=[[-.504,2.597,.672,.35],[.169,2.320,.662,.307],
    [.807,1.937,.556,.26],[1.376,1.802,.44,.197]];
  const jets=outlets.flatMap(([x,y,z,width],i)=>[-1,1].map(side=>{
    const joint=model.getObjectByName('flue'+i+'_'+side);
    const local=new Matrix4();
    return {mouth:new Vector3(x,y,-side*z), width,
      node:{get matrixWorld(){return local.multiplyMatrices(inverse,joint.matrixWorld);}}};
  }));
  let start=0;
  const plume=ventPlumes(model,jets,true,t=>smoothstep(t-start,.32,.72)*(1-smoothstep(t-start,.98,1.32)));
  const mist=plume.group.children.find(o=>o.isInstancedMesh);
  mist.frustumCulled=true;
  mist.boundingSphere=new Sphere(new Vector3(0,3,0),4);
  root.add(mist);
  const density=mist.geometry.getAttribute('density');
  function update(clock,strike,range,drop,clip) {
    mist.visible=range<23 && drop<1;
    if (!mist.visible) return;
    start=clock-strike;
    inverse.copy(root.matrixWorld).invert();
    plume.update(clip,clock);
    const alpha=(1-drop)*(1-smoothstep(range,14,23));
    if (alpha<1) {
      for (let i=0; i<density.count; i++) density.setX(i,density.getX(i)*alpha);
    }
  }
  return {update,dispose:()=>mist.dispose()};
}

// The basalt under the nest is level. Draw the body, feet, tail and clutch
// occlusion together, with the planted pads darker than the raised ones.
function contact(root,feet) {
  const geo=new PlaneGeometry(2,2);
  geo.rotateX(-PI*.5);
  const material=new ShaderMaterial({
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1,
    vertexShader:`
      varying vec2 at;
      varying float strength;
      void main(){
        at=position.xz;
        strength=instanceMatrix[1].y;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 at;
      varying float strength;
      void main(){
        float weight=max(0.,1.-dot(at,at));
        gl_FragColor=vec4(.023,.016,.009,strength*weight*weight);
      }`
  });
  const marks=new InstancedMesh(geo,material,9);
  marks.boundingSphere=new Sphere(new Vector3(),7);
  root.add(marks);
  const m=new Matrix4();
  let ledge;
  function patch(i,x,z,rx,rz,a,yaw=0) {
    m.makeRotationY(yaw);
    m.elements[0]*=rx; m.elements[2]*=rx;
    m.elements[8]*=rz; m.elements[10]*=rz;
    m.elements[5]=a;
    let y=.007;
    if(ledge.height) {
      const c=cos(ledge.yaw),s=sin(ledge.yaw);
      y+=ledge.height(ledge.x+x*c+z*s,ledge.z+z*c-x*s)-ledge.y;
    }
    marks.setMatrixAt(i,m.setPosition(x,y,z));
  }
  return (body,range)=>{
    marks.visible=range<24;
    if (!marks.visible) return;
    ledge=body;
    patch(0,-.12,0,3.54,2.1,.81);
    patch(1,-2.16,.19,1.41,1.05,.47);
    patch(2,2.32,.42,1.45,.84,.42,-.42);
    patch(3,2.92,1.34,.66,1.08,.32);
    const dx=body.eggs.x-body.x,dz=body.eggs.z-body.z,c=cos(body.yaw),s=sin(body.yaw);
    patch(4,c*dx-s*dz,s*dx+c*dz,1.52,1.04,.89,body.eggs.yaw-body.yaw);
    feet.forEach((f,i)=>patch(i+5,f.px,f.pz,1.08,.71,.83/(1+f.lift*9),f.yaw-body.yaw));
    marks.instanceMatrix.needsUpdate=true;
  };
}

export function animate(root,gltf) {
  const {scene:model,animations}=gltf;
  const bone=name=>model.getObjectByName(name);
  const pelvis=bone('pelvis'),head=bone('head'),jaw=bone('jaw'),tail=bone('tail0');
  const mixer=new AnimationMixer(model);
  const watch=mixer.clipAction(animations.find(c=>c.name==='Ledge watch')).play();
  const guard=mixer.clipAction(animations.find(c=>c.name==='Guard')).play();
  const walking=footholds(model);
  const shadows=contact(root,walking.feet), vents=steam(root,model);
  const skull=new Vector3(), tusks=new Vector3();
  const offset=new Vector3(), correct=new Matrix4();
  // Compose extra rotations over the sampled guard instead of modifying
  // its channels. The mixer can reuse the same sample on a stopped frame.
  head.matrixAutoUpdate=jaw.matrixAutoUpdate=false;
  function adjust(joint,x,y,z,yaw,pitch,shift) {
    joint.updateMatrix();
    correct.makeRotationY(yaw);
    correct.multiply(pitchMatrix.makeRotationZ(pitch));
    offset.set(-x,-y,-z).applyMatrix4(correct);
    offset.x+=x+shift; offset.y+=y; offset.z+=z;
    joint.matrix.premultiply(correct.setPosition(offset));
  }
  const pitchMatrix=new Matrix4();
  let attention=0, look=0, trail=0;
  function reset(body) {
    attention=look=trail=0;
    walking.reset(body);
    update(0,body,0);
  }
  function update(dt,body,range) {
    const {x,y,z,yaw,target,clock,strike,age,flinch,side,hop=0,push=0}=body;
    const dead=!target.hp;
    const drop=dead?smoothstep(age,0,.62):0;
    const load=smoothstep(strike,0,.66)*(1-smoothstep(strike,.72,.98))*(1-drop);
    const drive=smoothstep(strike,.72,.98)*(1-smoothstep(strike,1.06,1.52))*(1-drop);
    const fall=smoothstep(strike,.84,1)*(1-smoothstep(strike,1.02,1.46))*(1-drop);
    const beat=walking.update(dt,body,drop);
    root.position.set(x,y+hop*clamp(push*.12,0,.32),z);
    root.rotation.y=yaw;

    attention=damp(attention,target.engaged || body.wary?1:0,6,dt);
    look=damp(look,body.look,9,dt);
    trail=damp(trail,clamp(body.turn,-1,1),3.7,dt);
    // Keep the original resting eyes, breath and guarding display. The jaw
    // opens with the vents, then snaps shut on the downstroke.
    guard.weight=Math.max(smoothstep(strike,0,.3),attention*.76)*(1-smoothstep(strike,1.58,1.94));
    guard.time=strike>0 ? .62+strike*1.94 : .62*smoothstep(age,0,.32);
    if (dead) {
      guard.weight=MathUtils.lerp(guard.weight,1,drop);
      guard.time=MathUtils.lerp(guard.time,3.54,drop);
    }
    watch.weight=1-guard.weight;
    watch.time=clock%watch.getClip().duration;
    mixer.update(0);

    const wince=flinch*sin((1-flinch)*PI);
    const sway=beat.sway*(1-.74*(load+drive))*(1-drop);
    const sink=drop*.068;
    pelvis.position.set(.13*load-.09*drive+.12*wince,
      (.19+.041*beat.heave+.036*load-.108*fall)*(1-drop)-sink,
      .064*sway+.089*wince*side+.13*drop*side);
    pelvis.rotation.set(.039*sway+.065*wince*side+.125*drop*side,
      .02*sway,-.061*load+.054*fall+.027*drop);
    // Let the curved tail lag behind the hips and clear the clutch.
    tail.rotation.set(0,-.19*trail+.044*sin(clock*2.7),.116*(1-drop));
    tail.position.set(1.37,.65,0).applyQuaternion(tail.quaternion).multiplyScalar(-1);
    tail.position.x+=1.37; tail.position.y+=.65;
    const aim=look-.19*attention-.11*guard.weight;
    adjust(head,-1.41,.84,.025,aim+.135*wince*side,
      -.13*load+.233*drive-.12*wince+.161*drop,.085*load-.285*drive+.077*wince);
    adjust(jaw,-1.87,.772,.102,0,-jaw.rotation.z*drive+.064*drop,0);
    root.updateMatrixWorld(true);
    skull.set(-2.26,1,.16).applyMatrix4(head.matrixWorld);
    tusks.set(-2.91,.774,.27).applyMatrix4(jaw.matrixWorld);
    shadows(body,range);
    vents.update(clock,strike,range,drop,guard.getClip());
  }
  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    vents.dispose();
  }
  return {update,reset,skull,tusks,dispose};
}
