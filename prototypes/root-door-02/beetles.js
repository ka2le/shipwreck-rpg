import * as T from 'three';
import { Geo, TAU, smooth } from '../valley-01/util.js';
import { group, join, material, mesh, oval, shade, stem, V } from './craft.js';

const {sin,cos,hypot}=Math;
const horn=material(0x30222b,{roughness:.43,metalness:.18});
const dark=material(0x191526,{roughness:.42});
const gold=material(0xcf8e35,{roughness:.34,metalness:.36});
const eye=material(0x0b1720,{roughness:.17});
const shine=new T.MeshBasicMaterial({color:0xfff9cd});

function iridescence(color) {
  const shell=material(color,{vertexColors:true,metalness:.27,roughness:.29,side:T.DoubleSide});
  shell.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge = 1. - abs(dot(normal,normalize(vViewPosition)));
      vec3 iridescence = mix(vec3(.023,.16,.29),vec3(.39,.21,.03),smoothstep(.41,.84,edge));
      outgoingLight += iridescence * pow(edge,1.45);
      #include <opaque_fragment>`);
  };
  return shell;
}

// Paired wing cases share a centre seam. Each rises off the dark abdomen,
// then tapers into the tail with eight fine ridges and rows of small pits.
function elytra(parent,mat,s) {
  const g=new Geo({color:3}),points=[];
  const rows=25,cols=32;
  function point(t,u) {
    const a=1.694*u;
    const bulge=cos(1.57*t**2.5)**.59;
    const w=bulge*(.314+.055*sin(t*4.22));
    const rib=sin(u*TAU*8);
    const pit=Math.max(0,cos(u*TAU*8))**3*Math.max(0,sin(t*TAU*16))**3;
    const r=1+rib*.008-pit*.014;
    return [.005*s+s*w*sin(a)*r,.293+bulge*(.247+.034*sin(t*4.2))*cos(a)*r,.139-.709*t];
  }
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) points.push(...point(i/(rows-1),j/(cols-1)));
  g.surface(rows,cols,points,false,(i,j)=>[j/cols,i/rows],(i,j)=>{
    const u=j/(cols-1),t=i/(rows-1);
    const pit=Math.max(0,cos(u*TAU*8))**3*Math.max(0,sin(t*TAU*16))**3;
    const value=(.86+.15*sin(u*TAU*8)-.51*pit)*(1-.68*u*u);
    return [[value*(.73+.16*t),value,value*(.78+.22*sin(t*3))]];
  });
  mesh(parent,mat,g.build());
  for(const u of [.029,.91]) {
    const line=Array.from({length:13},(_,i)=>point(i/12*.976,u));
    stem(parent,gold,line,.009,.004,20,5);
  }
  for(let i=0;i<5;i++) {
    const [x,y,z]=point(.13+.145*i,.68+.089*sin(i*1.6));
    oval(parent,gold,x,y,z,.009,.012,.014);
  }
}

function leg(parent,s,k) {
  const hip=[.17*s,.204,k*.22];
  const knee=[(.427-.034*k*k)*s,.283,.278*k-.037];
  const ankle=[(.52-.061*k*k)*s,.046,.483*k-.043];
  const claw=[ankle[0]+s*.054,.008,ankle[2]+k*.071];
  stem(parent,horn,[hip,[s*.319,.211,k*.25],knee],.041,.03,6);
  oval(parent,gold,...knee,.035,.034,.035);
  stem(parent,dark,[knee,[knee[0]+s*.063,.211,.36*k-.036],ankle],.026,.018,7);
  stem(parent,horn,[ankle,claw,[claw[0]+s*.028,.005,claw[2]+k*.074]],.022,.005,5);
  for(let j=0;j<3;j++) {
    const p=new V(...ankle).lerp(new V(...knee),.13+j*.12);
    stem(parent,horn,[[p.x,p.y,p.z],[p.x+s*.047,p.y-.022,p.z+.022*k]],.011,.001,2,4);
  }
}

function beetle(scene,height,solids,x,z,yaw,size,color) {
  const bug=group(scene,x,height(x,z),z);
  bug.rotation.y=yaw;
  bug.scale.setScalar(size);
  const shell=iridescence(color), head=group(bug,0,.313,.39),feelers=[];
  solids.push({cx:x,cz:z,r:size*.422});
  shade(bug,0,.011,0,1.71,2.38);
  oval(bug,horn,0,.269,-.179,.327,.16,.409,true);
  for(let i=0;i<6;i++) {
    const w=.323-.007*(i-2)**2;
    oval(bug,dark,0,.223,.071-.098*i,w,.123,.119);
  }
  oval(bug,horn,0,.346,.223,.303,.201,.219,true);
  // A folded collar overhangs the seam at the front of the wing cases.
  const enamel=material(color,{roughness:.34,metalness:.28});
  oval(bug,gold,0,.368,.196,.292,.174,.198,true);
  oval(bug,enamel,0,.391,.189,.299,.185,.192,true);
  oval(head,horn,0,-.013,.064,.209,.154,.174,true);
  oval(head,dark,0,.012,.087,.194,.137,.157,true);
  for(const s of [-1,1]) {
    elytra(bug,shell,s);
    for(const k of [-1,0,1]) leg(bug,s,k);
    oval(head,gold,s*.158,.02,.146,.069,.078,.073);
    oval(head,eye,s*.17,.026,.162,.065,.071,.071,true);
    oval(head,shine,s*.176,.06,.22,.011,.01,.009);
    oval(head,shine,s*.158,.077,.206,.006,.007,.006);
    stem(head,horn,[[s*.122,-.056,.161],[s*.105,-.099,.244],[s*.048,-.124,.306],
      [s*.014,-.094,.324]],.041,.003,8);
    const joint=group(head,s*.102,.079,.173);
    stem(joint,horn,[[0,0,0],[.083*s,.148,.104],[.248*s,.193,.206],[.341*s,.164,.258]],.014,.005);
    for(let i=0;i<3;i++) {
      oval(joint,gold,s*(.314+.018*i),.174-.009*i,.24+.013*i,.014,.017,.013);
    }
    join(joint);
    feelers.push(joint);
  }
  join(bug);join(head);
  return (time,player)=>{
    const phase=time*2.7+z*13;
    const dx=player.x-x,dz=player.z-z;
    const attention=smooth(.74,.12,hypot(dx,dz));
    const side=sin(Math.atan2(dx,dz)-yaw);
    head.rotation.x=.066*sin(phase)-.25*attention;
    head.rotation.y=.183*sin(phase*.61)+.31*side*attention;
    feelers[0].rotation.x=.32*sin(phase*1.6);
    feelers[1].rotation.z=.39*cos(phase*1.1);
  };
}

export function beetles(scene,height,solids) {
  const move=[
    beetle(scene,height,solids,-.219,.669,.785,.219,0x098685),
    beetle(scene,height,solids,.254,1.124,-1.03,.187,0x3458af),
    beetle(scene,height,solids,.961,.973,-.46,.174,0x94512d),
    beetle(scene,height,solids,-.989,1.345,2.3,.14,0x1d7b52)
  ];
  return (time,player)=>move.forEach(update=>update(time,player));
}
