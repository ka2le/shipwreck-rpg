import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { Geo, Rand, TAU, lerp, smooth, sweep } from '../../../prototypes/valley-01/util.js';

const { abs, sin, cos, PI } = Math;
const bone=0xdec69c, root=0x87513d, tendon=0xcc9473, wine=0x4b2126, muscle=0xab4635;

// Each fish lies on its side. Leave the torn flank at the exact scent
// position, with the longer bones clear of the approaching muzzle.
// Yaw, length scale, remains of skull, tail, colour of dried skin.
const shapes = [
  [-.23,.9, true, true, 0x50736a],
  [ .46,.86, false, true, 0x455b70],
  [1.32,1.1, true, false, 0x625841],
  [2.77,.87, false, false, 0x486658],
  [-1.17,.73, true, true, 0x476877],
  [-.63,1.07, false, true, 0x735242],
  [1.8,.89, true, false, 0x546a70],
  [2.84,.93, false, false, 0x746347],
];

export function sculpt(site,index,height) {
  const [yaw,size,skull,tail,skin]=shapes[index%shapes.length];
  const random=Rand(927+index*71), {range}=random;
  const meat=new Geo({color:3}), shade=new Geo({color:4});
  const tone=new Color(), tint=new Color();
  const color=(a,b=a,t=0,k=1)=>[tone.setHex(a).lerp(tint.setHex(b),t).multiplyScalar(k).toArray()];

  // A single sweep holds both the chalky tip and the stained root.
  function strand(path,radii,tip=bone,base=root,sides=7,curve=false) {
    const points=path.map(p=>new Vector3(...p));
    const line=curve ? new CatmullRomCurve3(points).getPoints(2*(points.length-1)) : points;
    sweep(meat,line,(t,a)=>{
      const u=t*(radii.length-1),lo=Math.floor(u);
      return lerp(radii[lo],radii[Math.ceil(u)],u-lo)*(1+.08*sin(3*a+4*t));
    },sides,()=>[0,0],(t,a)=>color(base,tip,smooth(0,.63,t),.76+.22*cos(a)));
  }
  // Cross sections in X. Vary width, twist and pigmentation around each
  // section instead of stacking ellipsoids on top of the rib cage.
  function lobe(rows,dye,sides=12) {
    const surface=[];
    for (const [x,y,z,ry,rz] of rows) {
      for (let j=0;j<sides;j++) {
        const a=TAU*j/sides, r=range(.9,1.1);
        surface.push(x+r*.009*sin(3*a),y+cos(a)*ry*r,z+sin(a)*rz*r);
      }
    }
    meat.surface(rows.length,sides,surface,true,()=>[0,0],(i,j)=>dye(i,TAU*(j%sides)/sides));
  }
  // Dark wet hollows beneath the food, individual scraps and dropped bones.
  function stain(x,z,w,d,strength) {
    const count=13;
    for(let i=0;i<3;i++) for(let j=0;j<count;j++) {
      const a=TAU*j/count,r=[0,.53,1][i]*range(.89,1.11);
      const k=shade.v(x+w*r*cos(a),.019,z+d*r*sin(a),0,1,0,0,0,
        [.028,.006,.003,strength*[1,.72,0][i]]);
      if(i) {
        const next=k+(j===count-1?1-count:1);
        shade.tri(k-count,next,k);
        if(i>1) shade.tri(k-count,next-count,next);
      }
    }
  }
  const bend=range(.11,.26);
  const spine=x=>.17-bend*2.7*x*x;
  const arch=x=>.084+.104*smooth(.06,.32,abs(x))*(1-smooth(.34,.69,abs(x)));
  const scraps=()=>color(wine,muscle,range(.1,1),range(.66,1.27));
  stain(-.08,.04,.89,.41,.88);
  // Folded skin beneath the cage. A torn cream edge borders the red interior.
  const hide=[];
  for(let i=0;i<=14;i++) {
    const x=-.55+i*.079, w=sin(PI*i/14)**.54;
    hide.push([x,.025,spine(x)-.096,.092*w*range(.8,1.12),.255*w]);
  }
  lobe(hide,(i,a)=>abs(a-PI)<1.9 ? color(skin,0xaaad93,range(.06,.38)) :
    abs(a-.1)<1 || a>5.3 ? scraps() : color(tendon,wine,range(.1,.55)),16);

  // Vertebrae have flared ends, a pinched waist and paired, broken ribs.
  const count=tail?14:11;
  for(let i=0;i<count;i++) {
    const x=-.445+i*.078,y=arch(x),z=spine(x),r=.046-.016*(i/count);
    strand([-.046,-.038,-.007,.031,.044]
      .map(dx=>[x+dx,arch(x+dx),spine(x+dx)]),[.012,r,r*.65,r,.012],bone,root,8);
    if(i===5 || i===6 || i>10) continue;
    const h=range(.83,1.07)*(i>7 ? .84 : 1);
    const broken=random()<(tail ? .23 : .39) || i===4;
    const reach=range(.057,.104)*Math.sign(x);
    strand([[x,y,z],[x+reach*.18,y+.067*h,z-.027],[x+reach*.36,.312*h,z-.121],
      [x+reach*.56,.29*h,z-.227],[x+reach*.82,.218*h,z-.311],[x+reach,.119,z-.314]]
      .slice(0,broken?3:6),broken?[.026,.018,.009]:[.025,.02,.018,.015,.011,.003],bone,root,7,true);
    if(i%4!==1) strand([[x,y,z],[x+.015,y*.78,z+.065],[x+.063,.063,z+.106],
      [x+.102,.018,z+.089]],[.018,.016,.011,.002]);
  }
  // Loose cuts of the fillet, with seams of old fat between muscle bands.
  for (const side of [-1,1]) {
    for(let i=0;i<4;i++) {
      const x=side*(.158+i*.083),h=range(.056,.136);
      lobe([[x-.084,.063,-.08,.012,.02],[x-.018,.076,-.049,h,.128],
        [x+.052,.066,-.016,h*.71,.102],[x+.09,.06,.02,.008,.01]],scraps,9);
      strand([[x-.037,.06,-.163],[x-.009,h+.064,-.09],[x+.025,h+.058,-.015],
        [x+.081,.098,.069]],[.003,.009,.006,.002],tendon,wine,5);
    }
  }

  if(skull) {
    stain(-.62,.02,.41,.29,.74);
    // Narrow rostrum, flared gill covers, one vacant upward-facing orbit.
    lobe([[-.934,.104,.056,.003,.008],[-.919,.108,.056,.029,.048],[-.854,.132,.049,.052,.095],
      [-.706,.156,.016,.121,.149],[-.578,.133,.008,.152,.19],
      [-.473,.094,.017,.106,.183],[-.453,.084,.013,.012,.103]],
      (i,a)=>color(i<4?bone:skin,root,.24+.19*sin(a*3),.86+.25*cos(a)),16);
    for(const s of [-1,1]) {
      strand([[-.535,.143,.152*s],[-.637,.047,.145*s],[-.798,.027,.093*s],
        [-.94,.027,.024*s],[-.96,.044,0]],[.048,.039,.025,.02,.006],bone,root,7,true);
      strand([[-.92,.1,.041*s+.043],[-.836,.107,.095*s+.04],
        [-.72,.092,.139*s+.018],[-.613,.12,.17*s]],[.009,.013,.008,.002],root,bone);
      for(let j=0;j<3;j++) {
        const x=-.636+j*.04;
        strand([[x,.25,.012],[x+.07,.196,.146*s],[x+.083,.124,.193*s],
          [x+.049,.055,.15*s]],[.012,.025,.017,.003],skin,bone,6,true);
      }
    }
    const socket=[];
    for(const [r,h] of [[.085,-.021],[.065,.024],[.049,.023],[.044,.013],[0,.014]]) {
      for(let j=0;j<16;j++) {
        const a=-TAU*j/16;
        socket.push(-.71+r*sin(a),.245+.68*r*cos(a)+h,.117-.74*r*cos(a)+h);
      }
    }
    meat.surface(5,16,socket,true,()=>[0,0],i=>color(i<2?bone:i===2?root:0x261817));
  } else {
    // A split lower jaw left where the head has been dragged away.
    for(const s of [-1,1]) {
      strand([[-.41,.138,.12*s],[-.523,.104,.213*s],[-.705,.034,.156*s],
        [-.832,.02,.042*s],[-.866,.056,.025*s]],[.024,.045,.028,.022,.004],bone,root,7,true);
    }
  }
  if(tail) {
    stain(.687,-.023,.408,.206,.65);
    lobe([[.382,.085,.076,.008,.02],[.476,.094,.055,.081,.121],
      [.569,.078,.016,.061,.071],[.65,.068,-.018,.024,.044]],
      (i,a)=>color(i===0?muscle:skin,0xb7bd9e,.36+.28*cos(a*2)));
    // The rays of both lobes remain after the membrane tatters.
    for(const s of [-1,1]) for(let i=0;i<9;i++) {
      const u=i/8,l=range(.83,1.13),x=.76+.201*u*u;
      strand([[.612,.07,-.016],[.695,.071,.091*u*s-.022],
        [lerp(.691,x,.62),.041+.045*u,(.014+.183*u)*s-.035],
        [x,.024+u*.026,(.032+.276*u)*l*s-.046]],
        [.018,.019,.016,.003],i%3?skin:0xa4a681,0x35312d,5);
    }
  }

  for(let i=0;i<7;i++) {
    const x=range(-.69,.55), z=(i%2?1:-1)*range(.279,.44), w=range(.035,.1);
    stain(x,z,w*1.65,w,.69);
    if(i%3===0) {
      strand([[x-w,.008,z-.028],[x,.052,z],[x+w,.016,z+.034]],[.005,.019,.009]);
    } else {
      lobe([[x-w,.008,z,.003,.004],[x-w*.44,.016,z,w*.31,w*.29],
        [x,.019,z-.012,w*.38,w*.57],[x+w*.36,.012,z-.032,w*.28,w*.43],
        [x+w,.004,z-.029,.002,.006]],scraps,7);
    }
  }

  // Only these loose fibres follow the teeth. The skeleton stays planted.
  const first=meat.count;
  for(let i=0;i<5;i++) {
    const x=(i-2)*.049;
    strand([[x-.063,.062,.105],[x-.041,.094,.055],[x,.114,.012],
      [x+.014,.119,-.035],[x+.041,.055,-.099]],[.02,.04,.029,.019,.003],
      i===1?tendon:muscle,wine);
  }

  // Drape both meshes over one small ground sample grid. Avoid a full
  // terrain query per vertex, especially on the steep far overlook.
  const c=cos(yaw)*size,s=sin(yaw)*size;
  const soil=Array.from({length:13},(_,j)=>Array.from({length:21},(_,i)=>{
    const x=(i-10)*.125,z=(j-6)*.125;
    return height(site.x+c*x+s*z,site.z+c*z-s*x)-site.y;
  }));
  for(const geo of [meat,shade]) for(let i=0;i<geo.count;i++) {
    const k=3*i,x=geo.p[k],y=geo.p[k+1],z=geo.p[k+2];
    const u=10+x*8,v=6+z*8,a=Math.floor(u),b=Math.floor(v);
    const row=j=>lerp(soil[j][a],soil[j][a+1],u-a);
    geo.p[k]=x*c+z*s;
    geo.p[k+1]=y*size+lerp(row(b),row(b+1),v-b);
    geo.p[k+2]=z*c-x*s;
    // Apply the inverse transpose of the local ground shear to the normals.
    const nx=geo.n[k]-geo.n[k+1]*(soil[b][a+1]-soil[b][a])*8/size;
    const nz=geo.n[k+2]-geo.n[k+1]*(row(b+1)-row(b))*8/size;
    geo.n[k]=(nx*c+nz*s)/size; geo.n[k+2]=(nz*c-nx*s)/size;
    geo.u[2*i]=x*3.1+y*.53; geo.u[2*i+1]=z*4.2+y*2.8;
    if(geo===meat) {
      const light=(.22+.78*smooth(.013,.132,y))*range(.76,1.17);
      for(let j=0;j<3;j++) geo.x[0].a[k+j]*=light;
    }
  }
  return {body:meat.build(),shadow:shade.build(),first};
}
