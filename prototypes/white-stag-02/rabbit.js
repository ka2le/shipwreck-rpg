import { CatmullRomCurve3, Color, DoubleSide, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { rabbit as rig } from '../white-stag-01/rabbit.js';
import { smooth } from '../valley-01/util.js';
import { fringe, paint } from './coat.js';

const {abs,cos,hypot,max,sin}=Math;
const ivory=new Color(0xfffcf4), down=new Color(0x9ca7b5), frost=new Color(0x46495a);
const sphere=new SphereGeometry(1,20,12);
function oval(parent,mat,x,y,z,w,h,d){
  const mesh=new Mesh(sphere,mat);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  parent.add(mesh);
  return mesh;
}

function crease(parent,material,width,knots){
  const path=new CatmullRomCurve3(knots.map(p=>new Vector3(...p)));
  parent.add(new Mesh(new TubeGeometry(path,10,width,5),material));
}

// Keep the original cup. Roll the rim inward and let the warm inner skin
// show through the thin top of each ear. Both animals have the same dark tips.
function earSkin(mesh,s){
  mesh.material.name='Rime';
  const p=mesh.geometry.attributes.position;
  const peach=new Color(0xffb073), rose=new Color(0xb24e47);
  paint(mesh.geometry,(c,x,y,z,ny,i)=>{
    const t=y/1.36, u=x-s*.06*t*t;
    const inside=smooth(.98,.54,c.g);
    const rim=smooth(.08,.14,abs(u));
    p.setXYZ(i,1.08*u+s*(.1*t*t+.029*sin(5*t)),y,z-.039*inside+.034*rim);
    const tip=smooth(.79,.98,t+.1*rim);
    c.copy(rose).lerp(peach,smooth(.28,.94,t)).lerp(ivory,1-inside)
      .lerp(frost,tip).multiplyScalar(.73+.34*t);
  });
  mesh.geometry.computeVertexNormals();
  fringe(mesh,500,(_,y)=>.033+.042*smooth(.42,.1,y));
}

export function rabbit(map,height) {
  const base=rig(map), {root}=base;
  // Test 1 gives each ear, eye and paw a pivot on the two sculpted volumes.
  const [body]=root.children, [head,barrel,tail]=body.children;
  const [skull,nose]=head.children;
  const pivots=body.children.filter(o=>o.isGroup&&o!==head);
  const senses=head.children.filter(o=>o.isGroup);
  const coat=barrel.material;
  coat.name='Rime';
  coat.bumpScale=.1;
  const shaded=coat.clone();
  shaded.vertexColors=true;
  // The travelling seam exposes the far side of the torso for a few frames.
  shaded.side=DoubleSide;
  const feet=coat.clone();
  feet.color.set(0xd0d5df);
  barrel.material=skull.material=shaded;
  const lip=new MeshStandardMaterial({color:0x522d2d,roughness:.65});
  const foxglove=new MeshStandardMaterial({color:0xb45b43,roughness:.28});
  const lining=new MeshStandardMaterial({color:0x2a171c,roughness:.4});
  const iris=new MeshStandardMaterial({color:0xab5113,emissive:0x7d2c05,roughness:.2});
  const pupil=new MeshStandardMaterial({color:0x0c0708,roughness:.17});
  for(const whisker of head.children.filter(o=>o.geometry instanceof TubeGeometry)){
    const {path}=whisker.geometry.parameters;
    whisker.geometry.dispose();
    whisker.geometry=new TubeGeometry(path,9,.005,4);
  }
  nose.material=foxglove;
  nose.scale.set(.078,.049,.043);
  crease(head,lip,.008,[[0,-.116,.526],[0,-.166,.507],[0,-.196,.476]]);
  tail.position.set(0,.66,-1.01);
  tail.scale.set(.208,.261,.232);
  // Under the chin and behind the forearms the guard coat parts, exposing
  // the cooler dense undercoat. Deepen the crease ahead of the haunch.
  paint(barrel.geometry,(c,x,y,z,ny,i)=>{
    const hip=hypot((z+.21)/.52,(y-.48)/.54)+.023*sin(z*22+y*13);
    const flank=smooth(.18,.4,abs(x));
    const fold=smooth(.32,.02,abs(hip-1))*flank*smooth(-.52,.04,z);
    const thigh=smooth(1,.32,hip)*flank;
    barrel.geometry.attributes.position.setX(i,x*(1+.11*thigh-.067*fold));
    const chest=smooth(.27,.59,z)*smooth(.56,.86,y);
    c.copy(ivory).lerp(down,.72*smooth(.75,.11,y)+.41*smooth(.1,-.8,ny))
      .multiplyScalar(1-.43*fold-.45*chest+.34*thigh);
  });
  fringe(barrel,7100,(x,y,z)=>.054+.11*smooth(.31,.55,z)*smooth(.5,1.08,y));
  paint(skull.geometry,(c,x,y,z,ny)=>{
    const socket=hypot(abs(x)-.306,y-.06,(z-.23)*.9);
    c.copy(ivory).lerp(down,.52*smooth(.11,-.14,y)*smooth(.46,.13,z))
      .lerp(frost,.78*smooth(.165,.074,socket));
    c.multiplyScalar(1-.28*smooth(.05,-.75,ny));
  });
  fringe(skull,3500,(x,y,z)=>smooth(.21,.02,z)*(.04+.053*smooth(.07,-.19,y)));
  const pairs=[-1,1].map((s,i)=>{
    const ear=senses[2*i], lid=senses[2*i+1], front=pivots[2*i], rear=pivots[2*i+1];
    earSkin(ear.children[0],s);
    const [eye,spark]=lid.children;
    eye.material=lining;
    eye.scale.set(.108,.098,.064);
    oval(lid,iris,0,-.002,.048,.077,.075,.029);
    oval(lid,pupil,.004,.005,.065,.052,.059,.022);
    spark.position.set(.018,.034,.084);
    spark.scale.set(.019,.017,.007);
    crease(lid,lining,.014,[[-.105,0,.019],[-.045,.082,.038],[.05,.085,.03],[.108,.008,.003]]);
    crease(head,lip,.006,[[0,-.198,.476],[s*.049,-.224,.484],[s*.121,-.21,.497],[s*.19,-.198,.457]]);
    oval(nose,lip,.49*s,.18,.81,.21,.23,.17);
    const paw=front.children[2], pad=rear.children[0];
    const wrist=new Group();
    wrist.position.set(0,-.725,.065);
    front.add(wrist);
    paw.position.sub(wrist.position);
    wrist.add(paw);
    paw.material=pad.material=feet;
    paw.scale.set(.121,.112,.187);
    pad.scale.set(.136,.129,.428);
    // The short arcs at the tips break up the mitten silhouette.
    for(let toe=-1;toe<=1;toe++){
      oval(wrist,feet,toe*.066,-.076,.208-.018*abs(toe),.052,.07,.095);
      oval(rear,feet,toe*.072,-.28,.573-.019*abs(toe),.059,.077,.114);
    }
    return {s,ear,front,wrist,rear};
  });
  function pose(t,crouch,flight,shift,look){
    base.pose(t,crouch,flight,shift,look);
    const {x,z}=root.position, yaw=root.rotation.y;
    const settle=1-flight;
    const ground=height(x,z);
    function plant(leg,y,offset){
      const u=leg.position.x, v=leg.position.z+offset;
      const step=height(x+cos(yaw)*u+sin(yaw)*v,z-sin(yaw)*u+cos(yaw)*v)-ground;
      leg.position.y=y+step*settle;
    }
    body.rotation.x-=.42*flight;
    body.scale.y*=1-.16*flight;
    body.position.y+=.14*flight;
    head.rotation.x+=.32*flight;
    head.position.z+=.185*flight;
    tail.rotation.x=-.48+.11*sin(t*4);
    for(const {s,ear,front,wrist,rear} of pairs){
      const alert=max(0,cos(t*2.7+1.6*s))**18;
      ear.rotation.z-=s*(.064+.096*alert)*settle;
      ear.rotation.x-=(.14+.09*flight)*s;
      ear.rotation.y-=s*.22;
      front.rotation.x=flight*(-1.51+.16*s+.37*shift);
      wrist.rotation.x=flight*(1.68+.17*s);
      rear.rotation.x=flight*(2.7-.28*s);
      rear.position.z=-.28-.34*flight;
      rear.position.x=s*(.424-.079*flight);
      plant(front,.86,.21);
      plant(rear,.36-.076*flight,.25);
    }
  }
  return {root,pose};
}
