import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const TAU=Math.PI*2;
function field(random,size=512) {
  const tile=document.createElement('canvas'), ctx=tile.getContext('2d');
  tile.width=tile.height=size;
  ctx.fillStyle='#777264';
  ctx.fillRect(0,0,size,size);
  const buffer=document.createElement('canvas');
  for(const n of [4,8,16,32,64,128,256,512]){
    buffer.width=buffer.height=n;
    const c=buffer.getContext('2d'), pixels=c.createImageData(n,n);
    for(let i=0;i<pixels.data.length;i+=4){
      const f=random(),g=random();
      pixels.data.set([f*104+36+g*35,f*84+48+g*51,f*79+36+g*15,255],i);
    }
    c.putImageData(pixels,0,0);
    ctx.globalAlpha=.43;ctx.drawImage(buffer,0,0,size,size);
  }
  ctx.globalAlpha=1;
  for(let i=0;i<8000;i++){
    const x=random()*size, y=random()*size, a=TAU*random();
    ctx.fillStyle=['#131a1966','#4643348a','#c7b98a66','#a7906744'][i%4];
    ctx.beginPath();ctx.ellipse(x,y,random()*2+.25,random()*.72+.2,a,0,TAU);ctx.fill();
  }
  const texture=new T.CanvasTexture(tile);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(28,28);texture.anisotropy=4;
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// Soft, out-of-focus canopy well behind the specimen.
function background(random) {
  const panel=document.createElement('canvas'), ctx=panel.getContext('2d');
  panel.width=1800;panel.height=640;
  const shade=ctx.createLinearGradient(0,0,0,640);
  for(const [t,h] of [[0,'#2b453f'],[.25,'#4d6659'],[.5,'#93a178'],[.74,'#4b6854'],[1,'#243a32']]) shade.addColorStop(t,h);
  ctx.fillStyle=shade;ctx.fillRect(0,0,1800,640);
  ctx.filter='blur(18px)';
  for(let i=0;i<40;i++){
    const x=random()*1800;
    ctx.fillStyle=random()>.4?'#11292677':'#22372b63';
    ctx.fillRect(x,-70,random()*82+15,780);
  }
  ctx.filter='blur(8px)';
  for(let i=0;i<800;i++){
    const x=random()*1800, y=random()*510, a=random()*18+2;
    ctx.fillStyle=['#f5e6a439','#ffeabf49','#95bd824f','#13383271','#29482878'][i%5];
    ctx.beginPath();ctx.arc(x,y,a,0,TAU);ctx.fill();
  }
  ctx.filter='none';
  const map=new T.CanvasTexture(panel);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.CylinderGeometry(19,19,46,80,1,true),
    new T.MeshBasicMaterial({map,side:T.BackSide,toneMapped:false,fog:false}));
  mesh.position.y=2.2;
  mesh.material.transparent=true;
  const edge=document.createElement('canvas');
  edge.height=256;edge.width=1;
  const ec=edge.getContext('2d'),g=ec.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'white');g.addColorStop(.36,'#ccc');g.addColorStop(.68,'#000');g.addColorStop(1,'#000');
  ec.fillStyle=g;ec.fillRect(0,0,1,256);
  mesh.material.alphaMap=new T.CanvasTexture(edge);
  return mesh;
}

function grass(scene,random) {
  const positions=[], colors=[], idx=[];
  const base=new T.Color(), upper=new T.Color(), col=new T.Color();
  for(let i=0;i<4500;i++){
    const angle=random()*TAU,r=.9+random()**1.35*3.2;
    const x=Math.cos(angle)*r,z=Math.sin(angle)*r;
    if(Math.sin(x*5)+Math.cos(z*4)+random()*.95<-.45) continue;
    const h=(.12+random()*.32)*Math.min(1,(r-.82)*.64);
    base.setHex(0x293826);
    upper.setHex([0x95ab62,0x787c3f,0xb7af65,0x68844b,0x8c954a][i%5]);
    for(let b=0;b<6;b++){
      const a=random()*TAU, len=h*(.4+random()*.6),width=.003+random()*.011;
      const dx=Math.cos(a),dz=Math.sin(a),s=positions.length/3,lean=random()*.48+.15;
      for(let j=0;j<3;j++){
        const t=j/2, bend=(t*.1+t*t*lean)*len+.016, w=width*(1-t*.98);
        col.lerpColors(base,upper,t*(.78+random()*.22));
        for(const sign of [-1,1]){
          positions.push(x+dx*bend+sign*dz*w,t*len-.005,z+dz*bend-sign*dx*w);
          colors.push(col.r,col.g,col.b);
        }
        if(j){const k=s+j*2; idx.push(k-2,k-1,k,k,k-1,k+1);}
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  const blades=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  blades.receiveShadow=true;scene.add(blades);
}

function scatter(scene,random) {
  const count=1400;
  const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.72}),count);
  const pose=new T.Object3D(), tint=new T.Color();
  for(let i=0;i<count;i++){
    const a=TAU*random(), d=.48+random()*2.2,r=.004+random()**3*.067*Math.min(1,d-.39);
    pose.position.set(Math.cos(a)*d,-.003,Math.sin(a)*d);
    pose.rotation.set(random()*.2,TAU*random(),random()*.28);
    pose.scale.set(r*(1+random()),r*.56,r);pose.updateMatrix();
    stones.setMatrixAt(i,pose.matrix);
    stones.setColorAt(i,tint.setHex([0x474541,0x776b56,0x60584e,0x99805d][i%4]));
  }
  stones.castShadow=stones.receiveShadow=true;
  scene.add(stones);
  // A soft patch of damp soil grounds the animal even on low shadow settings.
  const pad=document.createElement('canvas');pad.width=pad.height=128;
  const ctx=pad.getContext('2d'), gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'#0e1111cc');gradient.addColorStop(.4,'#0d120d99');gradient.addColorStop(1,'#10100f00');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const ao=new T.Mesh(new T.PlaneGeometry(1.3,1.25),new T.MeshBasicMaterial({map:new T.CanvasTexture(pad),transparent:true,depthWrite:false}));
  ao.rotation.x=-Math.PI/2;ao.position.y=.0003;scene.add(ao);
  for(const [x,z,w,d] of [[.31,.37,.19,.30],[-.245,.43,.20,.31],[.40,-.375,.25,.17],[-.41,-.515,.26,.18]]){
    const patch=ao.clone();patch.position.set(x,.001,z);patch.scale.set(w,d,1);scene.add(patch);
  }
}
export function meadow(scene,renderer) {
  let seed=67267;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  scene.background=new T.Color('#19332f');scene.fog=new T.Fog('#243e35',3,6);
  const generator=new T.PMREMGenerator(renderer), studio=new RoomEnvironment();
  scene.environment=generator.fromScene(studio,.04,.1,100,{size:64}).texture; scene.environmentIntensity=.25;
  studio.dispose();generator.dispose();
  const ground=field(random);
  const plane=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({
    map:ground,bumpMap:ground,bumpScale:.008,roughness:.78,color:0x9b8270}));
  plane.rotation.x=-Math.PI/2;plane.receiveShadow=true;scene.add(plane,background(random));
  scatter(scene,random);grass(scene,random);
  const sky=new T.HemisphereLight(0xfff3e1,0x596275,1.32);
  const key=new T.DirectionalLight(0xffdda9,2.35);
  key.position.set(-2.2,3,2.4);key.castShadow=true;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera,{left:-1.45,right:1.45,top:1.45,bottom:-1.45,near:.1,far:9});
  key.shadow.normalBias=.002;key.shadow.bias=-.00015;key.shadow.radius=2;
  const rim=new T.DirectionalLight(0xbadfff,2.25);rim.position.set(1,1,-2);
  const fill=new T.DirectionalLight(0xbddafd,.91);fill.position.set(3,2,2);
  scene.add(sky,key,rim,fill);
  const target=new T.Vector3(0,.27,.05);
  return (_time,camera)=>{
    const dist=camera.position.distanceTo(target);
    scene.fog.near=dist+.45;
    scene.fog.far=dist+3.4;
  };
}
