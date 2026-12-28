import * as T from 'three';
import { Geo, Rand, TAU, smooth } from '../valley-01/util.js';
import { leafBlade } from '../valley-01/foliage.js';
import { group, join, material, mesh, oval, shade, halo, stem, V } from './craft.js';
import { opening, tiny } from './scale.js';

const {PI,sin,cos}=Math;
const block=new T.BoxGeometry();
function timber(parent,mat,x,y,z,w,h,d) {
  const part=mesh(parent,mat,block,x,y,z);
  part.scale.set(w,h,d);
  return part;
}
function hoop(parent,mat,x,y,z,r,w) {
  return mesh(parent,mat,new T.TorusGeometry(r,w,7,48),x,y,z);
}
function turned(parent,mat,x,y,z,r0,r1,h,segments=24) {
  return mesh(parent,mat,new T.CylinderGeometry(r1,r0,h,segments),x,y,z);
}
function grain() {
  const map=document.createElement('canvas'),ctx=map.getContext('2d');
  map.width=512;map.height=768;
  ctx.fillStyle='#ffe9cb';ctx.fillRect(0,0,512,768);
  const r=Rand(944);
  for(let i=0;i<1580;i++) {
    const x=r()*512;
    ctx.strokeStyle=r.pick(['#ffeccb56','#491f0d26','#6d310e38']);
    ctx.lineWidth=r.range(.4,2.1);
    ctx.beginPath();
    for(let y=0;y<=768;y+=4) {
      const knot=Math.exp(-(((y-226)/57)**2));
      ctx.lineTo(x+3*sin(.033*x+y*.035)+knot*12*sin(x*.066),y);
    }
    ctx.stroke();
  }
  for(let i=0;i<32000;i++) {
    ctx.fillStyle=r.pick(['#6a432f3e','#ffffea53']);
    ctx.fillRect(r()*512,r()*768,1,r.range(1,6));
  }
  const tex=new T.CanvasTexture(map);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

function arch(parent,mat,r,w,z,y=1.58) {
  mesh(parent,mat,new T.TorusGeometry(r,w,10,42,PI),0,y,z);
  for(const s of [-1,1]) turned(parent,mat,s*r,y/2,z,w,w,y,12);
}

// An amber rosette of bent copper petals, echoed in the chamber.
function rose(parent,{iron,glass,brass},x,y,z) {
  oval(parent,glass,x,y,z,.317,.317,.023,true);
  hoop(parent,iron,x,y,z+.016,.342,.063);
  hoop(parent,brass,x,y,z+.064,.362,.024);
  hoop(parent,brass,x,y,z+.05,.292,.012);
  for(let i=0;i<8;i++) {
    const a=TAU*i/8;
    const ring=hoop(parent,iron,x+.169*cos(a),y+.169*sin(a),z+.033,.131,.014);
    ring.rotation.z=a;
    ring.scale.y=.51;
  }
  oval(parent,brass,x,y,z+.067,.071,.071,.042);
  halo(parent,x,y,z+.07,1.71,0xff9836,.27);
}

function lantern(parent,{brass,iron,glass},x,y,z) {
  timber(parent,iron,x,y+.34,z-.18,.06,.062,.36);
  hoop(parent,brass,x,y+.3,z,.054,.013);
  turned(parent,brass,x,y+.204,z,.164,.063,.112,8);
  turned(parent,iron,x,y+.151,z,.174,.174,.023,8);
  turned(parent,glass,x,y-.02,z,.105,.127,.321,8);
  turned(parent,brass,x,y-.208,z,.086,.146,.069,8);
  turned(parent,iron,x,y-.168,z,.149,.143,.031,8);
  oval(parent,brass,x,y-.269,z,.043,.074,.043);
  for(let i=0;i<8;i++) {
    const a=i/8*TAU;
    stem(parent,iron,[[x+.12*cos(a),y-.156,z+.12*sin(a)],[x+.138*cos(a),y+.15,z+.138*sin(a)]],.009,.012,2,5);
  }
  halo(parent,x,y,z+.14,1.85,0xff9129,.79);
}

function door(room,m) {
  const {iron,brass,plank,beam,paint}=m;
  const r=.842,h=1.58;
  const wall=new T.Shape();
  wall.moveTo(-2.87,-.065);wall.lineTo(-2.87,4.35);wall.lineTo(2.87,4.35);
  wall.lineTo(2.87,-.065);wall.lineTo(r,-.065);
  wall.absarc(0,h,r,0,PI,false);
  wall.lineTo(-r,-.065);
  mesh(room,beam,new T.ExtrudeGeometry(wall,{depth:.13,bevelEnabled:false}),0,0,-.17);
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) timber(room,plank,s*(1.213+i*.336),2,-.024,.32,4,.038);
    lantern(room,m,s*1.377,1.573,.375);
    timber(room,beam,s*1.41,.138,.027,.69,.261,.14);
    timber(room,brass,s*1.41,.285,.054,.69,.031,.13);
  }
  arch(room,iron,1.003,.146,.012);
  arch(room,plank,1,.122,.098);
  arch(room,brass,1.115,.021,.157);
  arch(room,brass,.908,.023,.174);
  for(let i=0;i<=22;i++) {
    const a=PI*i/22;
    const gem=oval(room,brass,1.009*cos(a),h+1.009*sin(a),.219,.043,.022,.011);
    gem.rotation.z=a;
  }
  for(const s of [-1,1]) {
    for(let i=0;i<10;i++) oval(room,brass,s*1.009,.23+i*.135,.22,.043,.021,.012).rotation.z=s*.48;
    turned(room,brass,s,.121,.092,.166,.151,.185,12);
  }
  timber(room,beam,0,.043,.13,2.42,.09,.47);
  timber(room,brass,0,.078,.34,2.32,.035,.037);
  const hinge=group(room,-r,0,-.017);
  const leaf=group(hinge,r);
  const span=r-.031;
  for(let i=0;i<9;i++) {
    const x=span*(2*i/9-1)+.006,w=2*span/9-.012;
    const board=new T.Shape();
    board.moveTo(x,.054);board.lineTo(x+w,.054);
    for(let j=0;j<=8;j++) {
      const u=x+w*(1-j/8);
      board.lineTo(u,h+Math.sqrt(span*span-u*u));
    }
    const slab=new T.ExtrudeGeometry(board,{depth:.083,bevelSize:.004,bevelThickness:.004,bevelSegments:1});
    mesh(leaf,paint,slab,0,0,-.052);
  }
  for(const y of [.407,1.235]) {
    timber(leaf,iron,-.491,y,.074,.74,.1,.047);
    for(const s of [-1,1]) {
      stem(leaf,iron,[[-.56,y,.077],[-.426,y+.058*s,.077],[-.398,y+.127*s,.078],
        [-.337,y+.165*s,.077],[-.273,y+.123*s,.077]],.037,.013);
      oval(leaf,brass,-.271,y+.124*s,.081,.021,.021,.019);
    }
    for(const x of [-.68,-.46,-.24]) oval(leaf,brass,x,y,.113,.029,.029,.018);
    timber(leaf,beam,0,y,-.078,1.58,.114,.048);
  }
  rose(leaf,m,0,1.756,.067);
  oval(leaf,iron,.512,1.012,.052,.126,.159,.048);
  oval(leaf,brass,.512,1.012,.156,.081,.081,.084);
  hoop(leaf,brass,.512,.91,.201,.102,.018);
  join(leaf);join(room);
  return hinge;
}

function shelves(room,{plank,beam,brass,glass}) {
  const r=Rand(892);
  const bindings=[0x304944,0x74352b,0x8e532e,0x94452a,0x2a3642].map(c=>material(c));
  for(const side of [-1,1]) {
    for(const y of [.13,.72,1.3,1.85]) {
      timber(room,plank,2.36*side,y,-2.61,.62,.094,3.519);
      timber(room,brass,2.041*side,y,-2.61,.022,.022,3.549);
      if(y>1.8) continue;
      for(let z=-4.28;z<-1.14;) {
        const height=r.range(.271,.445),w=r.range(.094,.167);
        const x=side*r.range(2.26,2.32);
        timber(room,r.pick(bindings),x,y+.05+height/2,z,.305,height,w);
        for(const y0 of [.094,height-.008]) timber(room,brass,x,y+y0,z,.318,.012,w);
        z+=w+.018;
      }
    }
    for(const z of [-4.3,-1.24]) {
      for(let i=0;i<3;i++) {
        const h=r.range(.17,.43),x=2.238*side,d=z+.094*i;
        turned(room,brass,x,1.911,d,.091,.064,.05,12);
        turned(room,plank,x,1.94+h/2,d,.044,.043,h,12);
        oval(room,glass,x,1.996+h,d,.027,.077,.029);
      }
      halo(room,2.17*side,2.39,z+.14,1.34,0xff9f29,.74);
    }
  }
}

function sanctuary(room,m,mats) {
  const {beam,brass,glass,iron,plank,paint}=m;
  timber(room,beam,0,1.72,-6.53,5.69,4.8,.25);
  timber(room,beam,0,4.03,-3.3,5.69,.2,6.53);
  for(const side of [-1,1]) timber(room,beam,side*2.7,1.8,-3.29,.2,4.39,6.5);
  for(let i=-6;i<=6;i++) {
    timber(room,plank,i*.414,.008,-3.32,.401,.086,6.59);
    timber(room,plank,i*.414,1.88,-6.351,.404,4.03,.095);
  }
  for(const z of [-.45,-4.72,-6.07]) {
    arch(room,beam,2.287,.171,z);
    arch(room,brass,2.155,.023,z+.102);
    for(const s of [-1,1]) turned(room,brass,s*2.287,1.426,z,.198,.187,.194,16);
  }
  shelves(room,m);
  const z=-4.33;
  shade(room,0,.056,z,4.46,4.3);
  shade(room,0,.778,z,1.72,1.74);
  for(const [y,r0,r1,h,mat] of [[.147,1.04,.97,.181,beam],[.253,.965,.926,.051,brass],
    [.413,.934,.723,.264,paint],[.577,.723,.881,.085,brass],[.652,.929,.907,.089,beam],
    [.735,.907,.826,.077,brass]]) turned(room,mat,0,y,z,r0,r1,h,40);
  for(let i=0;i<28;i++) {
    const a=TAU*i/28;
    const tooth=oval(room,brass,.835*cos(a),.418,z+.835*sin(a),.041,.121,.041);
    tooth.rotation.z=.58*cos(a); tooth.rotation.x=-.58*sin(a);
  }
  // An inlaid sun behind the seed, set far enough back to walk behind it.
  for(const [r,w,mat] of [[1.37,.112,iron],[1.31,.044,brass],[1.456,.019,glass],[1.13,.027,brass]]) {
    hoop(room,mat,0,1.77,-6.16,r,w);
  }
  for(let i=0;i<28;i++) {
    const a=TAU*i/28;
    oval(room,brass,1.582*cos(a),1.77+1.582*sin(a),-6.134,.099,.037,.035).rotation.z=a;
    oval(room,glass,1.31*cos(a),1.77+1.31*sin(a),-6.065,.017,.025,.02);
  }
  join(room);

  const seed=group(room,0,1.56,z);
  seed.rotation.z=-.233;
  const nut=material(0xf59124,{emissive:0xff5700,emissiveIntensity:.39,roughness:.22});
  const profile=[[0,-.691],[.064,-.571],[.203,-.527],[.33,-.408],[.403,-.219],
    [.427,.019],[.391,.186],[.294,.274],[0,.281]].map(p=>new T.Vector2(...p));
  const nutCurve=new T.SplineCurve(profile);
  mesh(seed,nut,new T.LatheGeometry(nutCurve.getPoints(31),48));
  oval(seed,beam,0,.233,0,.46,.274,.46,true);
  for(let j=0;j<5;j++) {
    const y=.142+j*.074,r=.462*Math.sqrt(1-((y-.222)/.287)**2),count=22-j*2;
    for(let i=0;i<count;i++) {
      const a=TAU*(i+j*.5)/count;
      const scale=oval(seed,j%2?plank:brass,r*cos(a),y,r*sin(a),.042,.078,.073);
      scale.rotation.y=-a;
      scale.rotation.z=.13+j*.17;
    }
  }
  hoop(seed,brass,0,.116,0,.446,.029).rotation.x=PI/2;
  stem(seed,beam,[[0,.39,0],[.032,.663,0],[.238,.827,0]],.064,.038);
  const leaf=new Geo({aFx:4});
  for(const s of [-1,1]) {
    leafBlade(leaf,'leaf0',new V(.057,.684,0),new V(s,.6,.018),s<0?.649:.445,.249,3,
      {roll:1.04*s,fold:.085},t=>[[.009*t,.24,.84,0]]);
  }
  mesh(seed,mats.ivy,leaf.build());
  halo(seed,0,-.12,.477,2.85,0xff8a1e,.46);
  join(seed);
  return seed;
}

export function burrow(scene,forest,mats) {
  const room=group(scene),inside=group(room);
  room.scale.setScalar(tiny);
  const map=grain(),wood=color=>material(color,{map,bumpMap:map,bumpScale:.0015});
  const m={
    plank:wood(0xaf6e47),beam:wood(0x513524),paint:wood(0x327976),
    iron:material(0x2b211d,{metalness:.22,roughness:.49}),
    brass:material(0xe4ac51,{metalness:.5,roughness:.34}),
    glass:new T.MeshBasicMaterial({color:new T.Color().setRGB(6,2.9,.4)})
  };
  const hinge=door(room,m),seed=sanctuary(inside,m,mats);
  const torch=new T.PointLight(0xffca7f,.092,.526);
  torch.position.set(0,2.41,2.47);room.add(torch);
  const amber=new T.PointLight(0xffae51,.089,.51);
  amber.position.set(.56,2.12,-3.45);room.add(amber);
  return (x,z,time)=>{
    const angle=opening(x,z)*1.69;
    if(hinge.rotation.y===0 && angle>0 && forest.ctx && !forest.muted) {
      forest.sound(false,-.45,0,.226,1820,210,.26);
      for(const [i,hz] of [659,988,1318].entries()) forest.sound(true,0,.16*i,.93,hz,hz,.041);
    }
    hinge.rotation.y=angle;
    inside.visible=angle>0;
    seed.position.y=1.532+.051*sin(time*1.85);
    amber.intensity=.082+.011*sin(time*1.85);
    torch.intensity=.083+.003*sin(time*6.79)+.004*sin(time*8.6);
  };
}
