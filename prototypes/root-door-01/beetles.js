import * as T from 'three';
import { Rand } from '../valley-01/util.js';
import { mesh, oval, shade } from './burrow.js';

const dark = new T.MeshPhongMaterial({color:0x44333d,specular:0x8192bc,shininess:31});
const copper = new T.MeshPhongMaterial({color:0xc67830,specular:0xfbc785,shininess:41});
const eye = new T.MeshPhongMaterial({color:0x070b0f,specular:0xd9faff,shininess:68});
const glint = new T.MeshBasicMaterial({color:0xfff9dd});

function taper(parent,mat,a,b,width) {
  const d=new T.Vector3(...b).sub(new T.Vector3(...a));
  const limb=mesh(parent,new T.CylinderGeometry(width*.54,width,d.length(),7),mat,...a);
  limb.position.addScaledVector(d,.5);
  limb.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
}

// The beetles face local +Z, resting on two tripods. Their forelegs stay
// planted while the head and antennae search for the passing walker.
function beetle(scene,x,z,yaw,size,color) {
  const bug=new T.Group();
  scene.add(bug);
  bug.position.set(x,0,z);
  bug.rotation.y=yaw;
  bug.scale.setScalar(size);
  shade(bug,1.56,2.1);
  const shell=new T.MeshPhongMaterial({color,specular:0xb8efff,shininess:32});
  oval(bug,dark,0,.24,-.05,.327,.195,.5);
  oval(bug,dark,0,.337,.262,.275,.189,.201);
  oval(bug,shell,0,.375,.235,.259,.166,.208);
  const head=new T.Group();
  head.position.set(0,.27,.39);
  bug.add(head);
  oval(head,dark,0,0,.054,.21,.156,.191);
  const feelers=[];
  for(const s of [-1,1]) {
    const wing=oval(bug,shell,s*.119,.341,-.159,.216,.233,.392);
    wing.rotation.z=-s*.18;
    const seam = new T.CatmullRomCurve3([
      new T.Vector3(s*.002,.478,.094),new T.Vector3(s*.013,.571,-.152),new T.Vector3(s*.014,.462,-.432)
    ]);
    mesh(bug,new T.TubeGeometry(seam,10,.014,5),copper);
    oval(head,copper,s*.158,.024,.146,.069,.078,.073);
    oval(head,eye,s*.17,.026,.162,.065,.071,.071);
    oval(head,glint,s*.171,.061,.222,.015,.013,.012);
    taper(head,dark,[s*.116,-.053,.168],[s*.065,-.142,.3],.054);

    const joint=new T.Group();
    joint.position.set(s*.109,.073,.173);
    head.add(joint);
    const arc=new T.CatmullRomCurve3([
      new T.Vector3(0,0,0),new T.Vector3(.13*s,.214,.124),new T.Vector3(.325*s,.261,.224)
    ]);
    mesh(joint,new T.TubeGeometry(arc,9,.013,6),dark);
    oval(joint,copper,s*.331,.261,.23,.041,.028,.049);
    feelers.push(joint);

    for(const k of [-1,0,1]) {
      const knee=[s*(.468-.052*k*k),.283,k*.349];
      const foot=[s*(.54-.09*k*k),.025,k*.475];
      taper(bug,dark,[s*.22,.19,k*.246],knee,.054);
      oval(bug,copper,...knee,.032,.034,.033);
      taper(bug,dark,knee,foot,.038);
      taper(bug,dark,foot,[foot[0]+s*.077,.008,foot[2]+k*.11],.024);
    }
  }
  bug.traverse(part=>{if(part.isMesh && !part.material.transparent) part.castShadow=true;});
  return (time,depth)=>{
    const phase=time*2.7+z*13;
    head.rotation.x=.14*Math.sin(phase)-.23*Math.exp(-((depth-z)**2)*13);
    head.rotation.y=.27*Math.sin(phase*.61);
    feelers[0].rotation.x=.29*Math.sin(phase*1.6);
    feelers[1].rotation.z=.39*Math.cos(phase*1.1);
  };
}

function mushrooms(scene) {
  const cream=new T.MeshLambertMaterial({color:0xffdfae});
  const red=new T.MeshPhongMaterial({color:0xb33e16,specular:0x85482a,shininess:22});
  const r=Rand(87);
  for(const [x,z,s] of [[-.49,1.395,.35],[-.385,1.57,.196],[.62,1.842,.53],[.474,1.74,.22],[-1.02,3.8,.41]]) {
    const mushroom=new T.Group();
    scene.add(mushroom);
    mushroom.position.set(x,-.018,z);
    mushroom.scale.setScalar(s);
    mushroom.rotation.z=Math.sign(x)*.24;
    mesh(mushroom,new T.CylinderGeometry(.098,.166,.82,13),cream,0,.39,0);
    oval(mushroom,cream,0,.719,0,.486,.103,.486);
    oval(mushroom,red,0,.797,0,.513,.226,.513);
    const spots=new T.InstancedMesh(new T.SphereGeometry(1,8,5),cream,17);
    mushroom.add(spots);
    const spot=new T.Object3D();
    spot.scale.set(.036,.016,.034);
    for(let i=0;i<spots.count;i++) {
      const a=i*2.4, b=r.range(.11,1.53);
      spot.position.set(.511*Math.cos(a)*Math.sin(b),.798+.226*Math.cos(b),.511*Math.sin(a)*Math.sin(b));
      spot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(
        .44*Math.cos(a)*Math.sin(b),Math.cos(b),.44*Math.sin(a)*Math.sin(b)).normalize());
      spot.updateMatrix();
      spots.setMatrixAt(i,spot.matrix);
    }
    mushroom.traverse(part=>{if(part.isMesh) part.castShadow=true;});
  }
}

export function verge(scene) {
  mushrooms(scene);
  const beetles=[
    beetle(scene,-.209,.487,.85,.218,0x0b8987),
    beetle(scene,.268,.85,-1.03,.205,0x3e699a)
  ];
  return (time,z)=>beetles.forEach(move=>move(time,z));
}
