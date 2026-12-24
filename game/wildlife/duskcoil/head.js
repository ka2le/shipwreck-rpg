import {Color,DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three';
import {Geo,curve,lerp,smooth,TAU} from '../../../prototypes/valley-01/util.js';

const {abs,sin,cos,pow,PI}=Math;
const paint=(a,b,t)=>new Color(a).lerp(new Color(b),t).toArray();
const batch=()=>new Geo({color:3});

// Each station gives the half breadth, ridge, lip and underside.
const skull=[
  [-.144,.136,.128,-.094,-.134],[-.06,.185,.187,-.107,-.187],
  [.032,.213,.197,-.074,-.163],[.128,.237,.194,-.061,-.109],
  [.239,.239,.169,-.078,-.084],[.362,.211,.152,-.089,-.087],
  [.44,.195,.133,-.082,-.081],[.515,.179,.104,-.074,-.073],
  [.59,.15,.074,-.063,-.063],[.646,.101,.043,-.055,-.054],
  [.676,.057,.017,-.052,-.051],[.683,.0001,-.027,-.027,-.027]
];
const chin=[
  [.021,.135,-.081,-.088,-.165],[.102,.196,-.066,-.071,-.182],
  [.219,.222,-.081,-.082,-.179],[.359,.204,-.095,-.096,-.179],
  [.441,.187,-.089,-.093,-.169],[.52,.164,-.081,-.086,-.158],
  [.587,.132,-.069,-.075,-.141],[.64,.082,-.06,-.068,-.117],
  [.662,.036,-.059,-.069,-.088],[.668,.002,-.065,-.071,-.077]
];

function form(g,rows,cols,fn) {
  const pos=[],uv=[],colors=[];
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
    const [x,y,z,c,u=0,v=0]=fn(i/(rows-1),TAU*j/cols,i,j);
    pos.push(x,y,z);
    colors.push([c]);
    uv.push([u,v]);
  }
  g.surface(rows,cols,pos,true,(i,j)=>uv[i*cols+j%cols],(i,j)=>colors[i*cols+j%cols]);
}

function jaw(data,lower,small) {
  const geo=batch(), cols=small?20:36;
  const [radius,ridge,lip,base]=[1,2,3,4].map(key=>curve(data.map(row=>[row[0],row[key]])));
  // A rounded V across the muzzle, with a much flatter, dark inner surface.
  const rows=small?22:34;
  const progress=t=>t*(.22+.78*t);
  form(geo,rows,cols,(t,a)=>{
    t=progress(t);
    if(!lower) a-=PI;
    const z=lerp(data.at(-1)[0],data[0][0],t);
    const h=cos(a), s=sin(a), edge=lip(z);
    const inside=lower?h:-h;
    const cheek=smooth(.52,.26,z)*smooth(-.07,.2,z);
    const x=radius(z)*Math.sign(s)*pow(abs(s),.88)*(1-.17*inside*cheek);
    const socket=smooth(.112,.023,abs(z-.373))*smooth(.24,.56,abs(s));
    const y=edge+(h>0?ridge(z)-edge:edge-base(z))*Math.sign(h)*pow(abs(h),inside>0?.76:1.04);
    const inner=smooth(-.04,.26,inside)*smooth(.052,.15,z);
    const color=paint(lower?0xffe2b9:0xffe6dc,0x542130,inner);
    const shade=(1-.49*socket*smooth(.91,.42,abs(h))*(lower?0:1))*(1-.51*smooth(.23,0,abs(h)));
    return [x,y,z,color.map(c=>c*shade*(lower?1.45:1.19)),0,.012+.315*t];
  });
  // Keep the seam inside each jaw. Narrow the scale rows over the snout
  // as the lip closes, avoiding a pinwheel of scales at the very tip.
  const stride=cols+1;
  for(let i=0;i<geo.count;i++) {
    const t=progress(Math.floor(i/stride)/(rows-1));
    const width=smooth(-.022,.19,t)*.72+.28;
    geo.u[2*i]=(lower?1:.5)+(i%stride/cols-.5)*width*(lower?.69:1);
  }
  return geo;
}

// Fleshy folds run across the palate. The grooves of the mouth floor
// converge around a darker tongue sheath just behind the lower lip.
function gums(geo,lower,small) {
  const data=lower?chin:skull;
  const [radius,bottom]=[1,lower?2:4].map(key=>curve(data.map(row=>[row[0],row[key]])));
  const cols=small?11:19;
  form(geo,small?18:32,cols,(t,a)=>{
    const z=lerp(.651,.11,t), x=sin(a);
    const cheek=smooth(.52,.26,z)*smooth(-.07,.2,z);
    const band=cos(82*z+2.55*x*x);
    const shade=.52+.13*band+.1*sin(a*7)+.12*abs(x);
    const root=smooth(.42,.91,t);
    const inset=.016+.0036*band+.008*pow(abs(x),6)+.007*cos(7*x)*Number(lower);
    const bulge=cos(a)>0?inset:.001;
    const c=paint(0x380d17,0xb85354,.61*abs(x)+.22*shade+.21*(1-t));
    const y=bottom(z)+(lower?1:-1)*bulge*(.32+.68*sin(t*PI));
    return [x*radius(z)*(.925-.069*cheek),y,z,c.map(k=>k*(1-.82*root)*(.66+.4*shade))];
  });
}

// Tapered ridges share this cross section with the tactile fins.
// The ridge catches a narrow strip of light along each edge.
function quill(geo,s,points,w,h,root,tip,small) {
  const [cx,cy,cz]=[0,1,2].map(k=>curve(points.map((p,i)=>[i/(points.length-1),p[k]])));
  const cols=small?6:10;
  form(geo,small?8:16,cols,(t,a)=>{
    const r=pow(1-t,.69)*(.71+.46*sin(PI*t))*pow(smooth(0,.22,t),.5)+.003;
    const c=paint(root,tip,smooth(.13,.96,t));
    const ridge=.41+.28*abs(cos(a))+.31*abs(cos(2*a))+.091*sin(17*t+a)+.069*sin(31*t+a*2);
    return [s*cx(t)+w*sin(a)*r,cy(t)+h*cos(a)*r,cz(t),c.map(k=>k*ridge)];
  });
}

function eye(geo,s,small) {
  const rim=[
    [.106,.092,-.041,0x472934],[.091,.082,.003,0x683c36],
    [.079,.072,.016,0x38212a],[.071,.067,.017,0x170d12],
    [.065,.062,.025,0x794011],[.058,.056,.031,0xbd6409],
    [.045,.053,.035,0xf2a422],[.025,.049,.04,0xffcb43],
    [.014,.047,.042,0x8c4711],[.012,.046,.043,0x120815],
    [.008,.035,.044,0x06030b],[.0001,.0001,.045,0x06030b]
  ];
  const cols=small?28:58;
  function point(dx,y,d,c) {
    return [s*(.194+.81*d-.4*dx),.024+.864*y+.085*dx,.395+.458*d+.78*dx,c];
  }
  form(geo,rim.length,cols,(t,a,i,j)=>{
    const [w,h,d,col]=rim[i];
    const c=new Color(col);
    if(i>3 && i<9) c.multiplyScalar(.72-.25*cos(a)+.22*sin(j*27.21)+.19*sin(j*58.76));
    return point(s*sin(a)*w,h*cos(a),d,c.toArray());
  });
  // Small wet highlights over the vertical slit.
  for(const [x,y,r,d] of [[.017,.026,.008,.041],[-.015,.031,.003,.04]]) {
    form(geo,4,8,(t,a)=>point(x+s*cos(a)*r*sin(t*PI),y+sin(a)*r*sin(t*PI),d+r*(t-.5),[3,2.2,1.53]));
  }
  form(geo,6,small?10:17,(t,a,i)=>{
    const k=sin(PI*t)*.018;
    const c=new Color([0x64313c,0x8c5c45,0x67322d,0x311625,0x160916,0x080309][i]);
    return [s*.118+.62*k*sin(a),-.004+k*cos(a),.634-s*.78*k*sin(a)+.007*t,c.toArray()];
  });
}

function fang(geo,x,z,r,h) {
  form(geo,8,8,(t,a)=>{
    const taper=pow(1-t,.73)*r+.0002;
    return [x*(1-.11*t)+sin(a)*taper,-.068-h*t,z+cos(a)*taper-.034*t*t,paint(0x9a493b,0xffdfa0,smooth(0,.39,t))];
  });
}

function tongue(small) {
  const fork=batch();
  for(const sign of [-1,0,1]) {
    form(fork,small?6:9,6,(t,a)=>{
      const h=sign ? .007*(1-t) : .014-.006*t;
      const f=sign ? t*.137+.209 : t*.216;
      const split=sign*t*(.065+.01*sin(t*PI));
      return [sin(a)*h+split,h*cos(a)+.014*sin(f*15)-f*.14,f,paint(0x140b19,0x431d37,t)];
    });
  }
  return fork;
}

export function head(phone,skin) {
  const root=new Group();
  const enamel=new MeshStandardMaterial({
    name:'Duskcoil enamel',vertexColors:true,side:DoubleSide,roughness:.36,metalness:.1
  });
  function add(name,geo,parent=root,material=enamel) {
    const mesh=new Mesh(geo.build(),material);
    mesh.name=name;
    mesh.castShadow=!phone;
    parent.add(mesh);
    return mesh;
  }
  add('Skull',jaw(skull,false,phone),root,skin);
  const hinge=new Group();
  root.add(hinge);
  hinge.position.set(0,-.071,.079);
  add('Mandible',jaw(chin,true,phone),hinge,skin).position.copy(hinge.position).negate();

  const mask=batch(),teeth=batch(),floor=batch(),roof=batch(),fins=[];
  gums(roof,false,phone);
  gums(floor,true,phone);
  const palate=add('Palate',roof);
  const throat=add('Tongue sheath',floor,hinge);
  throat.position.copy(hinge.position).negate();
  for(const s of [-1,1]) {
    eye(mask,s,phone);
    // Supraocular shield, a dividing brow, then a short swept crown.
    quill(mask,s,[[.078,.037,.583],[.15,.077,.467],[.172,.104,.36],[.171,.116,.232],[.191,.148,.034]],
      .059,.028,0x5d3942,0x613246,phone);
    quill(mask,s,[[.123,.067,.41],[.166,.099,.324],[.194,.118,.24],[.201,.146,.114]],
      .027,.019,0x653a42,0x99624c,phone);
    quill(mask,s,[[.104,.097,.402],[.132,.144,.239],[.136,.168,.071],[.181,.218,-.148]],
      .049,.023,0x46293c,0x975e62,phone);
    quill(mask,s,[[.054,.151,.253],[.063,.188,.106],[.063,.206,-.058],[.106,.261,-.222]],
      .047,.023,0x543044,0x8e5757,phone);
    quill(mask,s,[[.197,.038,.306],[.219,.086,.156],[.226,.107,.015],[.239,.153,-.167]],
      .028,.027,0x402337,0x71434d,phone);
    const rays=batch();
    for(let i=0;i<3;i++) {
      const h=.061-i*.061;
      const L=.61-i*.088;
      quill(rays,s,[[-.032,h,.074],[.024,h+.014,.008],[.058,h+.052-i*.014,-L*.38],
        [.086,h+.054-i*.023,-L*.72],[.113,h+.047-i*.042,-L]],.021,.038-i*.004,0x793f48,0xffdc99,phone);
      quill(rays,s,[[.004,h,.037],[.039,h+.018,-.015],[.079,h+.053-i*.017,-L*.39],[.117,h+.046-i*.041,-L*.97]],
        .007,.007,0x874746,0xffedc4,phone);
    }
    const fin=add('Ivory feelers',rays);
    fin.position.set(s*.212,0,.204);
    fins.push({fin,s});
    fang(teeth,s*.11,.564,.033,.136);
    for(let i=0;i<5;i++) fang(teeth,s*(.168-.008*i),.43-.053*i,.011,.036);
  }
  add('Eyes and crown',mask);
  const fangs=add('Fangs',teeth);
  fangs.geometry.translate(0,.068,-.564);
  fangs.position.set(0,-.068,.564);
  const fork=add('Forked tongue',tongue(phone));
  fork.position.set(0,-.057,.65);
  function pose(a) {
    root.position.set(a.x,a.y,a.z);
    root.rotation.set(a.pitch,a.yaw,a.roll,'YXZ');
    hinge.rotation.x=a.gape*.93;
    throat.visible=palate.visible=a.gape>.032;
    fangs.rotation.x=1.48*(1-smooth(.22,.82,a.gape));
    fangs.visible=a.gape>.16;
    const t=a.time%4.66;
    const flick=smooth(.02,.31,t)*smooth(1.11,.82,t);
    fork.visible=flick>.01 && a.gape<.025 && !a.down && a.ready<.16;
    fork.scale.z=.97*flick;
    fork.rotation.x=.07-.137*sin(28*t);
    fork.rotation.y=.108*sin(t*17);
    for(const {fin,s} of fins) {
      fin.rotation.y=-s*(.035+.31*a.ready+.058*a.gape+.028*sin(3*a.time));
      fin.rotation.x=.07*a.ready-.11*a.down;
    }
  }
  return {root,pose};
}
