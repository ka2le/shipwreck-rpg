import * as T from 'three';
import { Rand, place, TAU, smooth } from '../valley-01/util.js';
import { apple } from './fruit.js';
import { blade, instances } from './crown.js';

// Litter keeps the high-water mark of each nearby season. A quick crossing
// leaves a visible trace, which thins over three minutes of walking time.
export function deposits(last,season,dt,distance) {
  const close=1-smooth(18,38,distance);
  const keep=(old,now)=>Math.max(0,old-dt/180,close*smooth(.28,.92,now));
  return last.set(keep(last.x,season.x),keep(last.y,season.y),keep(last.z,season.z),keep(last.w,season.w));
}

export function windfalls(scene,world,root,atlas,season,quality) {
  const rand=Rand(664);
  const cover=new T.Vector4(0,0,0,0);
  const ground=new T.Group();
  ground.name='windfalls';
  ground.position.set(root.x,0,root.z);
  scene.add(ground);
  const height=(x,z)=>world.height(root.x+x,root.z+z);
  // Keep the banks in clumps and bias them towards the root hollows.
  const pockets=Array.from({length:96},()=>{
    const a=rand()*TAU,d=1+rand()**1.5*8.6;
    const x=Math.sin(a)*d,z=Math.cos(a)*d;
    const normal=new T.Vector3(height(x-.2,z)-height(x+.2,z),.4,height(x,z-.2)-height(x,z+.2)).normalize();
    return {x,z,normal};
  });
  function drop(r,y,stretch,flat,near=false){
    const pocket=rand.pick(pockets);
    const x=pocket.x+rand.gauss()*.54, z=pocket.z+rand.gauss()*.56;
    const bias=near?.63:1;
    return place(x*bias,height(x*bias,z*bias)+y,z*bias,rand()*TAU,r,pocket.normal,1,r*flat,r*stretch);
  }
  function carpet(name,geo,material,list,tint) {
    const mesh=instances(ground,name,geo,material,list);
    mesh.computeBoundingSphere();
    if(tint) list.forEach((v,i)=>mesh.setColorAt(i,tint()));
    return amount=>{ mesh.count=Math.round(list.length*amount); mesh.visible=mesh.count>0; };
  }
  const n=quality==='phone'?980:1820;
  const petal=new T.CircleGeometry(1,10).rotateX(-Math.PI/2);
  const p=petal.attributes.position, tints=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), z=p.getZ(i);
    p.setXYZ(i,x*(.81+.38*z),.3*x*x+.14*z*z,z);
    tints.push(.85+.15*z,.62+.35*z,.74+.21*z);
  }
  petal.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  petal.computeVertexNormals();
  const pink=carpet('petals',petal,new T.MeshLambertMaterial({emissive:0x351222,vertexColors:true,side:T.DoubleSide}),
    Array.from({length:n},()=>drop(rand.range(.014,.038),rand.range(.011,.034),1.3,1)),
    ()=>new T.Color().setRGB(1,rand.range(.19,.82),rand.range(.49,.81)));

  const leaf=blade().translate(0,-.5,0).rotateX(-Math.PI/2);
  const uv=leaf.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,.003+uv.getX(i)*.494,.003+uv.getY(i)*.494);
  const leaves=carpet('fallen-oak-leaves',leaf,
    new T.MeshLambertMaterial({map:atlas,alphaTest:.36,side:T.DoubleSide,emissive:0x571603}),
    Array.from({length:n},()=>drop(rand.range(.085,.17),rand.range(.026,.06),1.6,rand.range(.81,1.96))),
    ()=>new T.Color().setRGB(rand.range(5.3,9.3),rand.range(.21,3.8),.24));

  const shadows=[];
  const apples=Array.from({length:52},()=>{
    const r=rand.range(.059,.104);
    const spot=drop(r,r*.81,1,1);
    shadows.push(spot.clone().multiply(new T.Matrix4().makeTranslation(0,-.66,0)));
    return spot.multiply(new T.Matrix4().makeRotationZ(rand.range(-1.3,1.38)));
  });
  const contact=carpet('windfall-shadows',new T.PlaneGeometry(3.8,3.8).rotateX(-Math.PI/2),
    new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 vUV;
        void main(){
          vUV=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 vUV;
        void main(){ gl_FragColor=vec4(0.,0.,0.,.77*(1.-smoothstep(.2,1.,length(vUV)))); }`
    }),shadows);
  const fruit=carpet('fallen-apples',apple(false),new T.MeshStandardMaterial({
    roughness:.49,vertexColors:true,emissive:0x370805}),apples,
    ()=>new T.Color().setRGB(rand.range(.84,1.23),rand.range(.45,1.81),.41));
  const snow=new T.SphereGeometry(1,10,5), pos=snow.attributes.position, glints=[];
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const gain=.64+.29*y+.08*Math.sin(7*x+z*3);
    pos.setXYZ(i,x,y*(.9+.3*Math.sin(8*x-6*z)),z*(1+.19*Math.sin(7*x)));
    glints.push(gain*.69,gain*.86,gain);
  }
  snow.setAttribute('color',new T.Float32BufferAttribute(glints,3));
  snow.computeVertexNormals();
  const white=carpet('drifts',snow,new T.MeshLambertMaterial({vertexColors:true,emissive:0x293848}),
    Array.from({length:410},()=>drop(rand.range(.05,.21),.003,rand.range(.7,1.8),.23,true)));

  return (dt,distance,fresh)=>{
    if(fresh) cover.set(0,0,0,0);
    deposits(cover,season.value,dt,distance);
    ground.visible=distance<39;
    pink(cover.x);
    fruit(cover.y);
    contact(cover.y);
    leaves(cover.z);
    white(cover.w*(.14+.86*season.value.w));
  };
}
