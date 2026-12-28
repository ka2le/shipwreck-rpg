import {BufferGeometry, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, RepeatWrapping, SkinnedMesh,
  Sphere, SRGBColorSpace, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clamp,lerp,smooth} from '../../../prototypes/valley-01/util.js';
import {gait} from '../gait.js';
import {picture} from '../pictures.js';

const {sin,cos,hypot,sqrt,abs,max,exp,atan2,PI}=Math;
const sides=[[-1,'R'],[1,'L']];

// Register the five surfaces synchronously for the valley's lighting and
// coverage pass. Only the vertex buffers and maps have to wait for I/O.
function coat(body) {
  const skins={}, bones={};
  for(const [name,roughness] of Object.entries({Rime:.84,Guard:.81,Soft:.7,Gloss:.23,Mineral:.34})) {
    const material=new MeshStandardMaterial({name,vertexColors:true,roughness});
    if(name==='Mineral') material.metalness=.08;
    const skin=skins[name]=new SkinnedMesh(new BufferGeometry(),material);
    skin.visible=false;
    skin.boundingSphere=new Sphere(new Vector3(0,1.6,.64),3.24);
    body.add(skin);
  }
  let disposed=false;
  async function load() {
    if(typeof document==='undefined') return;
    async function surface(name,url,strength) {
      const texture=await picture(url);
      if(disposed) return texture.dispose();
      texture.wrapS=texture.wrapT=RepeatWrapping;
      texture.colorSpace=SRGBColorSpace;
      texture.anisotropy=4;
      const m=skins[name].material;
      m.map=m.bumpMap=texture;
      m.bumpScale=strength;
      m.needsUpdate=true;
    }
    const model=new GLTFLoader().loadAsync(new URL('./stag.glb',import.meta.url).href);
    const [{scene}]=await Promise.all([model,
      surface('Rime',new URL('./ermine.webp',import.meta.url),.31),
      surface('Mineral',new URL('./veins.webp',import.meta.url),.44)]);
    scene.traverse(o=>{
      if(o.isBone) bones[o.name]=o;
      if(!o.isSkinnedMesh) return;
      o.material.dispose();
      if(disposed) {
        o.geometry.dispose();
        o.skeleton.dispose();
        return;
      }
      const skin=skins[o.material.name];
      skin.geometry.dispose();
      skin.geometry=o.geometry;
      skin.bind(o.skeleton,o.bindMatrix);
      skin.visible=true;
    });
    if(!disposed) body.add(bones.Chest);
  }
  return {bones,skins,ready:load(),dispose(){disposed=true;}};
}

// One diffuse contact shadow under the barrel and one at each planted hoof.
function contacts(body) {
  const points=[], colors=[], faces=[];
  for(let k=0;k<5;k++) {
    const start=points.length/3;
    for(let i=0;i<13;i++) {
      const a=i*PI/6;
      points.push(i?cos(a)*(k?.206:.72):0,0,i?sin(a)*(k?.253:1.32):0);
      colors.push(.008,.012,.018,i?0:k?.79:.54);
      if(i) faces.push(start,start+i%12+1,start+i);
    }
  }
  const geo=new BufferGeometry(), pos=new Float32BufferAttribute(points,3);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',new Float32BufferAttribute(colors,4));
  geo.setIndex(faces);
  const patches=new Mesh(geo,new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
  patches.frustumCulled=false;
  body.add(patches);
  return function shade(id,x,y,z) {
    for(let i=13*id;i<13*id+13;i++) pos.setXYZ(i,points[3*i]+x,y+(id?.021:.044),points[3*i+2]+z);
    pos.needsUpdate=true;
  };
}

function leg(name,sign,side,bones) {
  const upper=bones[name+side], elbow=bones[name+'Upper'+side];
  const knee=bones[name+'Lower'+side], heel=bones[name+'Foot'+side];
  const rest=elbow.position.clone().normalize(), ab=knee.position.clone(), bc=heel.position.clone();
  const axisA=ab.clone().normalize(),axisB=bc.clone().normalize();
  const length=elbow.position.length(), a=ab.length(), b=bc.length();
  const hip=new Vector3(), goal=new Vector3(), pole=new Vector3(), dir=new Vector3();
  const folded=new Vector3();
  const inv=new Quaternion(), u=new Quaternion(), v=new Quaternion();
  const front=name==='Fore', bend=front?1:-1;
  return function solve(x,y,z,lift,down) {
    // The upper joint pulls back against a compression in the foreleg,
    // forwards at the stifle. Solve the two remaining links to the pin.
    hip.copy(upper.position).applyMatrix4(bones.Chest.matrix);
    goal.set(x,y+.15-.088*down,z).sub(hip);
    const crouch=clamp(hip.y-y-1.09,-.5,.15);
    dir.copy(rest);
    dir.x+=goal.x*.61;
    dir.z+=goal.z*.58+crouch*bend*.66;
    folded.copy(rest).applyQuaternion(bones.Chest.quaternion);
    dir.lerp(folded,down);
    dir.normalize();
    u.setFromUnitVectors(rest,dir);
    upper.quaternion.copy(bones.Chest.quaternion).invert().multiply(u);
    goal.addScaledVector(dir,-length);
    const span=goal.length(), d=clamp(span,abs(a-b)+.004,a+b-.001);
    goal.normalize();
    const along=(a*a+d*d-b*b)/(2*d);
    pole.set(sign*.08,0,bend);
    pole.addScaledVector(goal,-goal.dot(pole)).normalize();
    pole.multiplyScalar(sqrt(max(0,a*a-along*along))).addScaledVector(goal,along);
    v.setFromUnitVectors(axisA,pole.normalize());
    elbow.quaternion.copy(u).invert().multiply(v);
    goal.multiplyScalar(span).addScaledVector(pole,-a);
    heel.position.copy(bc).multiplyScalar(goal.length()/b);
    inv.setFromUnitVectors(axisB,goal.normalize());
    knee.quaternion.copy(v).invert().multiply(inv);
    heel.quaternion.copy(inv).invert();
    heel.rotateZ(bones.Chest.rotation.z*down);
    heel.rotateX(lift*.46+down*.39);
    heel.rotateY(sign*(.075+.13*down));
  };
}

function feet(body,bones,shade,height) {
  const going=gait({height,rate:[.58,.255],duty:[.68,.058,.34],lift:[.11,.27],rest(h,a) {
    h.x=h.sign*((h.front?.18:.17)+.076*a.brace);
    h.z=h.front?.59+h.sign*.03+.149*a.brace:-.72-h.sign*.03-.079*a.brace;
  }});
  const local=new Vector3();
  function plant(a) {
    shade(0,0,0,0);
    for(const [i,h] of going.feet.entries()) {
      const {sign,front}=h;
      going.local(h,a,body.position.y,local);
      local.x=lerp(local.x,1.095*a.side+sign*.084,a.down);
      local.z=lerp(local.z,(front?.76:-.93),a.down);
      shade(i+1,local.x,local.y,local.z+.034);
      if(bones.Chest) {
        h.solve??=leg(front?'Fore':'Rear',sign,sign<0?'R':'L',bones);
        h.solve(local.x,local.y+h.rise,local.z,h.arc,a.down);
      }
    }
  }
  return {step:going.step,plant,list:going.feet};
}

export function stag(ctx,height) {
  const body=new Group(), chest=new Group(), ruff=new Group(), throat=new Group(), head=new Group();
  body.add(chest);
  chest.add(ruff);ruff.position.set(0,.07,.56);
  ruff.add(throat);throat.position.z=.4;
  throat.add(head);head.position.z=.48;
  const {bones,skins,ready,dispose}=coat(body);
  const shade=contacts(body), hooves=feet(body,bones,shade,height);
  const relative=new Quaternion();
  function pose(a,dt,reset) {
    const {time:t,down,impact,side,brace,drive,look,chew,neck,pitch,roll}=a;
    const breath=sin(t*2.56)*(1-down);
    const {phase,pace}=hooves.step(a,dt,reset), sn=sin(a.yaw), cs=cos(a.yaw);
    const going=smooth(.25,1.3,pace)*(1-down), quick=smooth(1.5,2.7,pace), run=smooth(4.5,6,pace)*(1-down);
    // It leans along the slope between its fore and hind hooves.
    const fore=height(a.x+.62*sn,a.z+.62*cs), rear=height(a.x-.75*sn,a.z-.75*cs);
    const slope=clamp(atan2(rear-fore,1.37),-.42,.42)*(1-down);
    // Sink onto each pair of legs and spring off again. A gallop rocks from the hind pair to the fore pair.
    const beat=-cos(4*PI*(phase-.21)), rock=cos(2*PI*(phase-.77));
    body.position.set(a.x,lerp(height(a.x,a.z),(fore+rear)*.5,.7),a.z);
    body.rotation.y=a.yaw;
    chest.position.set(-.05*look+.016*going*sin(2*PI*phase),1.31+.013*breath-.074*brace-.107*drive-.059*impact
      +going*lerp(.013,.037,quick)*beat*(1-.4*run)-.03*run-.953*down,.105*drive-.074*impact);
    chest.rotation.set(.022*breath+.055*drive+.78*slope+.085*run*rock+.012*going*beat,
      .091*look+.026*going*sin(2*PI*phase),-.078*look+.022*going*sin(2*PI*phase)+side*1.41*down,'YXZ');
    ruff.rotation.set(neck*.87+going*(.034*sin(4*PI*phase)-.05*run*rock),.28*look,0,'YXZ');
    ruff.quaternion.premultiply(relative.copy(chest.quaternion).invert());
    throat.rotation.set(.26*neck,.24*look,0,'YXZ');
    relative.copy(chest.quaternion).multiply(ruff.quaternion).multiply(throat.quaternion);
    head.rotation.set(pitch,look,roll,'YXZ');
    head.quaternion.premultiply(relative.invert());
    head.updateWorldMatrix(true,false);
    if(bones.Chest) {
      const {Chest,Poll,Ruff,Throat,Chin,Tail}=bones;
      Chest.position.copy(chest.position);
      Chest.quaternion.copy(chest.quaternion);
      Chest.updateMatrix();
      Ruff.quaternion.copy(ruff.quaternion);
      Throat.quaternion.copy(throat.quaternion);
      Poll.quaternion.copy(head.quaternion);
      Chin.rotation.x=.069*chew+.031*drive+.027*down;
      Chin.position.x=.009*chew*sin(t*8);
      Tail.rotation.set(.13+.22*brace,.17*sin(2*t),.41*sin(4*t)*max(0,sin(.84*t))**8);
      const blink=max(smooth(.98,1,cos(1.54*t+.51*sin(t)+1.4)),impact,down);
      for(const [s,k] of sides) {
        bones['Lid'+k].scale.y=1-blink*.91;
        const ear=bones['Ear'+k];
        ear.rotation.set(.16+.087*sin(t*3+s)-.32*brace,
          .27*s+.12*sin(2.4*t+s)+s*.49*max(0,sin(1.87*t+s))**16,
          s*(.12-.33*brace+.35*impact-.19*down),'YXZ');
      }
      const d=hypot(ctx.player.x-a.x,ctx.player.z-a.z)/(ctx.sight ?? 1);
      skins.Guard.visible=d<(ctx.quality==='phone'?5:10);
      skins.Gloss.visible=d<16;
    }
    hooves.plant(a);
  }
  return {body,head,pose,ready,dispose,feet:hooves.list,get grain(){return skins.Mineral.material.map;}};
}
