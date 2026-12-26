import {BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, RepeatWrapping, SkinnedMesh,
  Sphere, SRGBColorSpace, TextureLoader, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clamp,lerp,smooth} from '../../../prototypes/valley-01/util.js';

const {abs,cos,sin,hypot,sqrt,max,min,PI} = Math;

const v = (x,y,z) => new Vector3(x,y,z);
const sides = [[-1,'R'],[1,'L']];

// Register the materials before the grove's lighting pass. The model comes
// in with the rest of the study's assets. Player contact needs no I/O.
function coat(body) {
  const skins={}, bones={};
  let disposed=false;
  for (const [name,roughness] of Object.entries({
    Pelt:.84,Wire:.81,Horn:.32,Soft:.69,Amber:.24,Blade:.53
  })) {
    const m=new MeshStandardMaterial({name,vertexColors:true,roughness});
    if (name==='Amber') m.emissive.setHex(0x6a3710);
    if (name==='Blade') m.side=DoubleSide;
    const skin=skins[name]=new SkinnedMesh(new BufferGeometry(),m);
    skin.visible=false;
    skin.boundingSphere=new Sphere(v(0,.8,0),2.3);
    skin.castShadow=name==='Pelt'||name==='Blade';
    body.add(skin);
  }
  async function load() {
    if(typeof document==='undefined') return;
    const loader=new TextureLoader();
    async function surface(name,url,strength) {
      const t=await loader.loadAsync(url.href);
      if(disposed) return t.dispose();
      t.wrapS=t.wrapT=RepeatWrapping;
      t.colorSpace=SRGBColorSpace;
      t.anisotropy=4;
      t.flipY=false;
      const m=skins[name].material;
      m.map=m.bumpMap=t;
      m.bumpScale=strength;
      m.needsUpdate=true;
    }
    const [{scene}]=await Promise.all([
      new GLTFLoader().loadAsync(new URL('./prowler.glb',import.meta.url).href),
      surface('Pelt',new URL('./wiry.webp',import.meta.url),.37),
      surface('Blade',new URL('./holly.webp',import.meta.url),.36)
    ]);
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
  return {skins,bones,ready:load(),dispose(){disposed=true;}};
}

// Shadow under the breast and four individual pads. Contract each one on
// liftoff. They share the prowler's local frame and a single draw.
function contactShadows(body) {
  const points=[],colors=[],faces=[];
  for(let k=0;k<5;k++) {
    const j=points.length/3;
    for(let i=0;i<15;i++) {
      const a=i*PI/7;
      points.push(i?cos(a)*(k?.224:.71):0,0,i?sin(a)*(k?.33:1.41):0);
      colors.push(.008,.009,.012,i?0:k?.82:.61);
      if(i) faces.push(j,j+i%14+1,j+i);
    }
  }
  const geo=new BufferGeometry(), pos=new Float32BufferAttribute(points,3);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',new Float32BufferAttribute(colors,4));
  geo.setIndex(faces);
  const patches=new Mesh(geo,new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
  patches.frustumCulled=false;
  body.add(patches);
  return function shade(id,x,y,z,size) {
    for(let i=15*id;i<15*id+15;i++) {
      pos.setXYZ(i,points[3*i]*size+x,y+(id?.021:.045),points[3*i+2]*size+z);
    }
    pos.needsUpdate=true;
  };
}

// A dog folds its elbows back and stifles forward. Solve from the hip
// to the carpus/hock after subtracting the tilted last segment.
function chain(bones,{name,side,sign,front}) {
  const top=bones[name+side], mid=bones[name+'Bend'+side];
  const wrist=bones[name+'Wrist'+side], paw=bones[name+'Paw'+side];
  const ab=mid.position.clone(), bc=wrist.position.clone(), cd=paw.position.clone();
  const a=ab.length(), b=bc.length(), bend=front?-1:1;
  const axisA=ab.clone().normalize(), axisB=bc.clone().normalize(), axisC=cd.clone().normalize();
  const hip=v(), dir=v(), pole=v(), last=v(), joint=v(), xAxis=v(1,0,0);
  const A=new Quaternion(), B=new Quaternion(), C=new Quaternion();
  return function solve(goal,orient,reach,down) {
    hip.copy(top.position).applyMatrix4(bones.Chest.matrix);
    last.copy(cd);
    last.z+=front?.042*reach:.034;
    last.y+=front?.066*reach:.009;
    last.normalize().multiplyScalar(cd.length());
    dir.copy(goal).sub(hip).sub(last);
    const d=dir.length(), stretch=max(1,d/(a+b-.001));
    dir.normalize();
    const length=clamp(d/stretch,abs(a-b)+.001,a+b-.001);
    const along=(length*length+a*a-b*b)/(2*length);
    pole.set(sign*.125,0,bend);
    pole.addScaledVector(dir,-dir.dot(pole)).normalize();
    joint.copy(dir).multiplyScalar(along).addScaledVector(pole,sqrt(max(0,a*a-along*along)));
    dir.multiplyScalar(length).sub(joint);
    A.setFromUnitVectors(axisA,joint.normalize());
    B.setFromUnitVectors(axisB,dir.normalize());
    C.setFromUnitVectors(axisC,last.normalize());
    top.quaternion.copy(bones.Chest.quaternion).invert().multiply(A);
    mid.quaternion.copy(A).invert().multiply(B);
    wrist.quaternion.copy(B).invert().multiply(C);
    paw.quaternion.copy(C).invert().multiply(orient);
    mid.position.copy(ab).multiplyScalar(stretch);
    wrist.position.copy(bc).multiplyScalar(stretch);
    if(down) {
      // As the body rolls, draw the limbs up against the chest.
      top.quaternion.slerp(A.setFromAxisAngle(xAxis,bend*(.25+sign*.16)),down);
      mid.quaternion.slerp(B.setFromAxisAngle(xAxis,-bend*.28),down);
      wrist.quaternion.slerp(C.identity(),down);
      paw.quaternion.slerp(A.setFromAxisAngle(xAxis,.26),down);
    }
  };
}

function paws(body,bones,ctx) {
  const shade=contactShadows(body);
  const feet=sides.flatMap(([sign,side])=>['Fore','Hind'].map(name=>({
    sign,side,name,front:name==='Fore',pin:v(),start:v(),end:v(),goal:v(),
    paw:new Group()
  })));
  for(const foot of feet) body.add(foot.paw);
  let last,delay;
  function plant(a,dt,reset) {
    const {x,z,yaw,spin,brace,drive,swipe,lift,landing,down}=a;
    const c=cos(yaw),s=sin(yaw);
    if(reset) {last=-1;delay=0;}
    delay-=dt;
    shade(0,0,0,.098,1-.34*lift);
    for(const [i,h] of feet.entries()) {
      const {pin,start,end,goal,front,sign,paw}=h;
      const lead=front&&sign===1, pair=(front?1:-1)*sign;
      const ox=sign*((front?.226:.189)+.054*brace);
      const oz=front?.556+.115*sign-.091*brace:-.614-.113*sign+.12*brace;
      const angle=yaw+spin*.078;
      const gx=x+cos(angle)*ox+sin(angle)*oz, gz=z-sin(angle)*ox+cos(angle)*oz;
      if(reset||landing||lift>=.995) {
        pin.set(gx,ctx.height(gx,gz),gz);
        start.copy(pin);
        end.copy(pin);
        h.u=1;
        h.duration=.18;
      }
      if(h.u===1&&!down&&!lift) {
        const d=hypot(pin.x-gx,pin.z-gz);
        if(d>.105 && (last===pair||delay<=0||d>.34)) {
          start.copy(pin);
          end.set(gx,ctx.height(gx,gz),gz);
          h.u=0;
          h.duration=clamp(.19-.021*abs(spin),.118,.19);
          if(last!==pair) {last=pair;delay=.105;}
        }
      }
      h.u=min(1,h.u+dt/h.duration);
      const step=sin(PI*h.u);
      pin.lerpVectors(start,end,smooth(0,1,h.u));
      goal.copy(pin).sub(body.position);
      goal.set(c*goal.x-s*goal.z,goal.y+.09+.134*step,s*goal.x+c*goal.z);
      let pitch=step*.31, sweep=0;
      if(lift) {
        // Lift the lead forearm out to one side before the cross-body
        // slash. The other foot folds against the breast in flight.
        const lateral=lead?.58-.88*swipe:front?-.34:.22*sign;
        const height=lead?1.12-.69*swipe:front?.56:.4;
        const forward=lead?.92+.48*drive:front?.58:-.94+.28*swipe;
        goal.set(lerp(goal.x,lateral,lift),lerp(goal.y,height,lift),lerp(goal.z,forward,lift));
        pitch=lerp(pitch,lead?-.34+.87*swipe:front?.88:1,lift);
        sweep=lead?-.42*lift:0;
      }
      paw.position.copy(goal);
      paw.rotation.set(pitch,sign*.066+sweep,lead?-.28*lift:0,'YXZ');
      shade(i+1,goal.x,pin.y-body.position.y,goal.z+.078,(1-.49*step)*(1-lift)*(1-down));
      if(bones.Chest) {
        h.solve??=chain(bones,h);
        h.solve(goal,paw.quaternion,front?lift:0,down);
      }
    }
  }
  return {plant,claw:feet.find(h=>h.front&&h.sign===1).paw};
}

export function prowler(ctx) {
  const body=new Group(), skin=coat(body);
  const {bones,skins}=skin;
  const {plant,claw}=paws(body,bones,ctx);
  function pose(a,dt,reset=false) {
    const {x,z,yaw,time:t,step,stride,look,brace,side,drive,lift,swipe,down,impact}=a;
    body.position.set(x,ctx.height(x,z),z);
    body.rotation.y=yaw;
    const breath=sin(t*2.7)*(1-down);
    const walk=sin(step)*stride;
    const spring=.219*drive, dip=.203*brace+.083*impact;
    const shift=.051*walk-.063*brace-.093*lift;
    if(bones.Chest) {
      const {Chest,Neck,Head,Jaw,Crest,Collar,Brush0,Brush1,Brush2}=bones;
      const y=.891+.019*breath-dip+spring+.032*sin(2*step)*stride;
      Chest.position.set(shift*(1-down),lerp(y,.323,down),-.112*brace+.075*drive);
      Chest.rotation.set(.067+.069*brace-.12*drive+.082*impact,
        .043*walk-.154*lift*(.5+swipe),.042*walk+.093*brace+side*(1.46*down+.202*impact),'YXZ');
      Chest.updateMatrix();
      Neck.rotation.set(-.041+.035*breath+.029*brace-.12*lift-.29*impact,lerp(.51*look-.208*lift,-side*.065,down),.026*sin(2.1*t),'YXZ');
      Head.rotation.set(.014-.27*brace+.12*lift-.16*impact-.062*breath,
        lerp(.49*look+side*.24*impact+.24*lift,-side*.082,down),.043*sin(1.7*t)-.11*brace+.13*side*impact,'YXZ');
      Jaw.rotation.x=.021+.012*breath+.369*brace+.46*lift+.159*impact+.08*down;
      Crest.position.y=.21+.083*brace+.021*breath+.022*drive;
      Collar.position.y=.16+.071*brace+.012*breath;
      Crest.rotation.x=.102*brace-.055*drive;
      Collar.rotation.x=.117*brace-.042*drive;
      const wag=(.26*sin(2.38*t)+.21*look)*(1-down);
      Brush0.rotation.set(.107+.07*breath-.12*brace+.31*lift+.12*down,wag,0);
      Brush1.rotation.set(.13*drive,.33*sin(2.38*t-.65)*(1-down),0);
      Brush2.rotation.set(.16*sin(2*t-1.6),.32*sin(2.38*t-1.29)*(1-down),0);
      const blink=max(smooth(.986,1,cos(1.72*t+.31*sin(t)+1.9)),impact,down);
      for(const [s,k] of sides) {
        const ear=bones['Ear'+k];
        ear.rotation.set(.046*sin(4*t+s)-.64*brace-.49*lift,
          s*(.164+.27*max(0,sin(t*1.9+s))**18)+.21*look,
          s*(-.27*brace-.34*impact-.37*down)+.053*sin(3*t+s),'YXZ');
        bones['Eye'+k].scale.y=1-blink*.965;
      }
      const d=hypot(ctx.player.x-x,ctx.player.z-z)/(ctx.sight ?? 1);
      const phone=ctx.quality==='phone';
      skins.Wire.visible=d<(phone?6:11);
      skins.Soft.visible=skins.Amber.visible=d<(phone?10:17);
      skins.Horn.visible=d<(phone?16:23);
    }
    plant(a,dt,reset);
    claw.updateWorldMatrix(true,false);
  }
  return {body,claw,pose,ready:skin.ready,dispose:skin.dispose,
    get holly(){return skins.Blade.material.map;}};
}
