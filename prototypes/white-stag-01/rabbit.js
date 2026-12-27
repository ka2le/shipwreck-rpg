import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, Mesh,
  MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { smooth } from '../valley-01/util.js';

const {sin,cos,max,min,sqrt}=Math;

// Join adjoining volumes in one skin. Each last number controls how far the
// fur softens a crease, in metres. Only the surface survives construction.
function sculpt(parent,material,centre,radius,forms) {
  const size=54, field=new MarchingCubes(size,material,false,false,28000);
  field.isolation=0;
  let index=0;
  for(let k=0;k<size;k++) for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=(i*2/size-1)*radius+centre[0];
    const y=(j*2/size-1)*radius+centre[1];
    const z=(k*2/size-1)*radius+centre[2];
    let d=10;
    for(const [u,v,w,a,b,c,r] of forms) {
      const t=(sqrt(((x-u)/a)**2+((y-v)/b)**2+((z-w)/c)**2)-1)*min(a,b,c);
      const h=max(r-Math.abs(t-d),0);
      d=min(d,t)-.25*h*h/r;
    }
    field.field[index++]=-d;
  }
  field.update();
  const geo=new BufferGeometry(), n=field.count;
  for(const key of ['position','normal']) {
    geo.setAttribute(key,new BufferAttribute(field.geometry.attributes[key].array.slice(0,n*3),3));
  }
  geo.scale(radius,radius,radius);
  geo.translate(...centre);
  const position=geo.attributes.position, uv=new BufferAttribute(new Float32Array(2*n),2);
  for(let i=0;i<n;i++) uv.setXY(i,position.getY(i)*1.6,position.getZ(i)+.64*position.getX(i));
  geo.setAttribute('uv',uv);
  parent.add(new Mesh(geo,material));
}

function uprightEar(parent,coat,s) {
  const ear=new Group();
  ear.position.set(.152*s,.26,-.1);
  parent.add(ear);
  const shape=new SphereGeometry(1,36,32);
  const p=shape.attributes.position;
  const colors=new BufferAttribute(new Float32Array(p.count*3),3);
  const ivory=new Color(0xfff9ea), rose=new Color(0xe38a74), tint=new Color();
  for(let i=0;i<p.count;i++){
    const t=(p.getY(i)+1)*.5, x=p.getX(i), z=p.getZ(i);
    const inner=smooth(.55,.79,z)*smooth(.08,.27,t);
    tint.copy(ivory).lerp(rose,inner*.95);
    colors.setXYZ(i,tint.r,tint.g,tint.b);
    p.setXYZ(i,.19*x*(.81+t*.39)+s*.06*t*t,t*1.36,
      .082*z-.081*inner-.21*t*t+.06*t);
  }
  shape.setAttribute('color',colors);
  shape.computeVertexNormals();
  ear.add(new Mesh(shape,coat));
  return ear;
}

export function rabbit(map) {
  const root=new Group(), body=new Group(), head=new Group();
  root.add(body); body.add(head);
  const coat=new MeshStandardMaterial({color:0xfffdea,map,bumpMap:map,bumpScale:.21,roughness:.88});
  const earCoat=coat.clone(); earCoat.vertexColors=true;
  const eye=new MeshStandardMaterial({color:0x301c19,roughness:.14});
  const gleam=new MeshStandardMaterial({emissive:0xfff9e3});
  const nose=new MeshStandardMaterial({color:0x85463d});
  const whisker=new MeshStandardMaterial({color:0xd9c8ac});
  const sphere=new SphereGeometry(1,24,16);
  function oval(parent,mat,x,y,z,a,b,c) {
    const part=new Mesh(sphere,mat);
    part.position.set(x,y,z);
    part.scale.set(a,b,c);
    parent.add(part);
    return part;
  }
  // Facing +Z. The back rises behind the cheeks, the haunches tuck up on
  // either side of the rump, and a short dewlap rests above the paws.
  sculpt(body,coat,[0,.86,-.04],1.22,[
    [0,.68,-.31,.54,.67,.67,.1],
    [0,.88,.03,.44,.62,.65,.25],
    [0,1.24,.33,.36,.48,.41,.19],
    [0,1.14,.55,.35,.27,.25,.13],
    ...[-1,1].map(s=>[s*.373,.57,-.245,.273,.49,.59,.115])
  ]);
  sculpt(head,coat,[0,0,.065],.585,[
    [0,.034,-.045,.388,.411,.394,.04],
    [0,-.021,.17,.308,.304,.313,.11],
    [0,-.229,.284,.211,.14,.204,.076],
    ...[-1,1].flatMap(s=>[
      [s*.184,-.129,.065,.222,.236,.241,.065],
      [s*.097,-.15,.366,.133,.131,.153,.045]
    ])
  ]);
  const snout=oval(head,nose,0,-.096,.506,.076,.044,.036);
  oval(body,coat,0,.58,-.948,.198,.22,.21);
  const pairs=[-1,1].map(s=>{
    const ear=uprightEar(head,earCoat,s);
    const lid=new Group();
    lid.position.set(.304*s,.055,.228);
    lid.rotation.y=s*.97; head.add(lid);
    oval(lid,eye,0,0,0,.091,.102,.056);
    oval(lid,gleam,.025,.035,.051,.016,.018,.01);
    for(let i=0;i<4;i++) {
      const path=new CatmullRomCurve3([
        new Vector3(s*.142,-.142,.472),new Vector3(s*.33,-.1-i*.035,.565),
        new Vector3(s*(.55+i*.034),-.06-i*.084,.52)
      ]);
      head.add(new Mesh(new TubeGeometry(path,6,.003,4,false),whisker));
    }
    const front=new Group(), rear=new Group();
    front.position.set(s*.189,.86,.381);
    rear.position.set(s*.424,.36,-.28);
    body.add(front,rear);
    oval(front,coat,0,-.22,.012,.123,.347,.138);
    oval(front,coat,0,-.53,.031,.087,.266,.093);
    oval(front,coat,0,-.768,.124,.106,.106,.194);
    oval(rear,coat,0,-.237,.227,.139,.131,.429);
    return {s,ear,lid,front,rear};
  });

  function pose(t,crouch,flight,change,look) {
    const sniff=sin(14*t+.7*sin(4*t));
    const stretch=flight*(1-.38*change);
    body.scale.set(1+.077*crouch-.4*change,1-.23*crouch+.012*sin(3*t)-.18*change,1+.32*stretch+.29*change);
    body.rotation.x=.38*stretch;
    body.position.set(0,.29*stretch+change*1.1,-.42*stretch);
    head.position.set(0,1.64+.026*sniff+.023*sin(3*t)-.15*crouch,.492+.1*crouch+.23*change);
    head.rotation.set(.046*sin(5*t)-.28*stretch,look*(1-flight),.053*cos(1.7*t),'YXZ');
    snout.position.y=-.096+.011*sniff;
    for(const {s,ear,lid,front,rear} of pairs){
      const flick=max(0,cos(t*3+s*2))**16;
      ear.rotation.set(-.088+s*.095+.19*flick-.86*crouch-1.08*stretch,
        s*(.4+.16*sin(2*t+s)), -s*(.154+.055*sin(1.8*t+s)+.23*flick),'YXZ');
      ear.scale.y=1-.81*change;
      lid.scale.y=1-.96*max(0,sin(2.4*t))**84;
      front.rotation.x=-stretch*(1.95+.13*s);
      rear.rotation.x=stretch*(2.5+.09*s);
    }
  }
  return {root,pose};
}
