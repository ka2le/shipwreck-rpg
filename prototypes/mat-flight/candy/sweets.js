import { CapsuleGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, Shape, Vector3 as V } from 'three';
import { Rand, TAU, smooth } from '../../valley-01/util.js';
import { ball, block, dress, dye, eye, fast, join, loft, tone, tube, turned } from '../reef/clay.js';

const {sin,cos,abs,floor,min,max,sqrt,PI}=Math;
export const confetti=['#ff3d7f','#ffd23a','#3fbcff','#7bdc4b','#ffffff','#a35cff','#ff8a2b'];
const cream='#fff6ea';
// One inside a stripe, minus one between two stripes.
const stripe=x=>1-4*abs(x-floor(x)-.5);
const wrap=a=>a-TAU*floor(a/TAU+.5);
// Shade a finished shape by where its surface faces.
const formed=(g,low=.7,high=1.04,pale=.1)=>dress(g,(x,y,z,nx,ny)=>dye(low+(high-low)*(.5+.5*ny),pale*max(0,ny)));

// The arms of the swirl follow the columns of the mesh and stay sharp.
export function swirl(sides=48,rings=14) {
  const front=Array.from({length:rings},(_,i)=>{ const r=(i/(rings-1))**.86; return [r,.2*(1-r**5)**.5]; });
  const rows=[...front,...front.slice(0,-1).reverse().map(([r,z])=>[r,-z])];
  return loft(rows.length,sides,(u,v,i)=>{
    const [r,z]=rows[i], a=v*TAU+2.4*(1-r);
    return [r*cos(a),-r*sin(a),z,dye(.9+.12*r),cream,stripe(v*6)*r];
  });
}
export const stick=()=>dress(new CylinderGeometry(1,1,1,10,1,true).translate(0,-.5,0),(x,y)=>tone('#ffe3cc','#ffffff',1+y));

export function cane(sides=16,steps=44) {
  return tube([[0,-.6,0,.24],[0,1,0,.24],[0,2.4,0,.24],[.03,3.1,0,.24],[.3,3.72,0,.24],[.85,3.95,0,.24],[1.4,3.7,0,.24],[1.62,3.1,0,.24],[1.62,2.75,0,.23]],
    dye(1),{steps,sides,ends:3,twist:4.4,cap:(u,v)=>[cream,stripe(v*2)]});
}

// Dough underneath, icing with a wavy edge and sprinkles on the side toward +z.
export function doughnut({hole=.62,tube:t=.38,around=72,sides=22,sprinkles=70,seed=3}={}) {
  const R=Rand(seed), big=hole+t, f=R()*TAU;
  const edge=a=>1.04+.13*sin(a*7+f)+.09*sin(a*12+f*2);
  const at=(a,b,r)=>[(big+r*cos(b))*cos(a),(big+r*cos(b))*sin(a),-r*sin(b)];
  const ring=loft(around,sides,(u,v)=>{
    const a=u*TAU, b=v*TAU, bare=abs(wrap(b+PI/2))-edge(a), r=t*(1+.075*smooth(.1,-.12,bare));
    return [...at(a,b,r),dye(.94+.08*cos(b+PI/2)),tone('#c97b34','#f0b56a',.5+.5*cos(b)),bare*t];
  },{loop:true});
  const parts=[ring], d=new V(), x=new V(1,0,0);
  for(let i=0;i<sprinkles;i++) {
    const a=i/sprinkles*TAU*5+R()*.3, b=-PI/2+R.range(-.8,.8), p=at(a,b,t*1.1);
    d.set(cos(b)*cos(a),cos(b)*sin(a),-sin(b));
    x.set(R.gauss(),R.gauss(),R.gauss()).cross(d).normalize();
    parts.push(dress(lay(x,t),'#fff',()=>[confetti[i%confetti.length],1]).translate(...p));
  }
  return join(parts);
}
// A capsule stands along y. Lay it along a direction.
const lay=(dir,t)=>new CapsuleGeometry(t*.052,t*.2,2,6).rotateX(Math.acos(max(-1,min(1,dir.y)))).rotateY(Math.atan2(dir.x,dir.z));

export const gumdrop=(sides=26)=>turned([[.46,-.12],[.55,.02],[.56,.22],[.49,.54],[.36,.8],[.2,.94],[0,.99]],(x,y)=>dye(.66+.36*y,.1*smooth(.5,1,y)),{sides,steps:12});
export const marshmallow=(sides=22)=>formed(turned([[0,0],[.3,0],[.44,.03],[.5,.14],[.5,.56],[.44,.68],[.3,.71],[0,.71]],'#fff',{sides}),.82,1.02,.3);
export const bean=()=>formed(tube([[-.3,0,0,.2],[0,.07,0,.22],[.3,0,0,.2]],'#fff',{steps:5,sides:12,ends:4}),.72,1.05,.2);
export const crumb=()=>dress(new CapsuleGeometry(.035,.14,2,6).rotateZ(PI/2),dye(1));

// Whipped cream, piped in a dot.
export const dollop=(sides=14)=>formed(turned([[.4,-.25],[.54,-.06],[.57,.14],[.5,.34],[.34,.5],[.16,.6],[0,.63]],'#fff',{sides,shape:(r,y,a)=>[r*(1+(sides>12?.045*cos(a*6+y*5):0)),y]}),.7,1.04,.3);
// A hill of layer cake. Its icing lies on top like snow and has run over the
// edge here and there.
export const hill=(noise,seed,sides=84)=>{
  const flank=a=>1+.13*sin(a*2+seed)+.08*sin(a*3+seed*2.3)+.09*noise.n2(cos(a)*2.6+seed*5,sin(a)*2.6);
  return turned([[1.05,-.2],[1,.02],[.96,.15],[.95,.24],[.9,.33],[.8,.42],[.6,.51],[.36,.57],[.15,.595],[0,.6]],(x,y,z)=>dye(.8+.3*y+.12*noise.n2(x*4+seed,z*4+y*6)),
    {sides,steps:26,shape:(r,y,a)=>[r*(1+(flank(a)-1)*smooth(0,.6,r)),y*(1+.16*sin(a+seed)*smooth(.9,.2,r)+.1*noise.n2(r*cos(a)*3+seed,r*sin(a)*3))],
      cap:(x,y,z,u,a)=>['#fff',y-.33+.06*sin(a*9+seed)+.055*sin(a*16+seed*3)+.05*noise.n2(cos(a)*7,sin(a)*7+seed)]});
};

// A ball of ice cream with a ruffled skirt. Sauce runs down from the top.
export function scoop(noise,{sides=44,rings=26,sauce=null,seed=1,rough=.05}={}) {
  const runs=a=>.5+.2*sin(a*5+seed)+.14*sin(a*8+seed*2.3);
  return loft(rings,sides,(u,v)=>{
    const a=v*TAU, e=-.62+u*(PI/2+.62), skirt=Math.exp(-(((e+.28)/.17)**2));
    const lace=noise.n3(cos(a)*3.1+seed*7,e*2.2,sin(a)*3.1+4), n=noise.n3(cos(a)*cos(e)*4+seed*5,sin(e)*4,sin(a)*cos(e)*4);
    const inside=sauce?e-runs(a):-1, r=1+rough*n+skirt*(.1+.1*lace)+.035*smooth(-.04,.07,inside);
    return [r*cos(e)*cos(a),r*sin(e)+.3,-r*cos(e)*sin(a),dye(.72+.3*smooth(-.6,.9,e)+.08*n-.1*Math.exp(-(((e+.06)/.1)**2)),.14*max(0,sin(e))),sauce??'#fff',inside];
  });
}

// Whipped into a peak, one long squeeze from foot to tip.
export function peak({turns=4,steps=92,sides=12,tall=1.75}={}) {
  const knots=Array.from({length:turns*8+2},(_,i,n=turns*8+1)=>{
    const t=i/n, a=t*turns*TAU, r=.72*(1-t)**.92;
    return [r*cos(a),.22+tall*t**1.02,r*sin(a),.36*(1-t)**.8+.02];
  });
  return formed(join([tube(knots,'#fff',{steps,sides,ends:3}),tube([[0,0,0,.62],[0,tall*.55,0,.2]],'#fff',{steps:2,sides:8,ends:1})]),.6,1.05,.2);
}

export function cloudlet(seed,steps=16) {
  const R=Rand(seed), parts=[ball([0,.05,0],[1.1,.62,.8],'#fff',steps)];
  for(let i=0;i<6;i++) { const a=i/6*TAU+R(), r=R.range(.5,.72); parts.push(ball([1.05*cos(a)*R.range(.7,1),R.range(-.02,.22),.62*sin(a)],[r,r*.8,r*.86],'#fff',steps)); }
  parts.push(ball([.1,.46,0],[.66,.52,.6],'#fff',steps));
  return formed(join(parts),.72,1,.5);
}
// A tree of candy floss: a trunk and limbs of cinnamon bark, with a soft cloud
// caught at the end of each. The clouds shade each other where they meet.
export function floss(noise,seed,steps=13) {
  const R=Rand(seed), wood=(u,v)=>tone('#4a2413','#8f5230',.35+.4*u+.25*sin(v*TAU)), limbs=[], clouds=[];
  const dx=R.range(-.35,.35), dz=R.range(-.35,.35), at=y=>[dx*(y/2.6)**1.6+.08*sin(y*2.2+seed),y,dz*(y/2.6)**1.6];
  limbs.push(tube([[.12,-.5,0,.46],[.03,.05,0,.3],[...at(.8),.21],[...at(1.7),.17],[...at(2.7),.11]],wood,{steps:steps>9?9:4,sides:steps>9?10:6,ends:1}));
  for(let i=0;i<6;i++) {
    const a=i*2.4+R()*.7, y=1.25+i*.27, out=R.range(.95,1.35)*(1-.09*i), [x0,,z0]=at(y), tip=[x0+out*cos(a),y+R.range(.5,.85),z0+out*sin(a)], r=R.range(.6,.82);
    limbs.push(tube([[x0,y,z0,.1],[x0+out*.5*cos(a+.2),y+.18,z0+out*.5*sin(a+.2),.075],[...tip,.04]],wood,{steps:3,sides:5,ends:1}));
    clouds.push([...tip,r],[tip[0]+.5*cos(a+1.3),tip[1]-.12,tip[2]+.5*sin(a+1.3),r*.68],[tip[0]*.6,tip[1]+.36,tip[2]*.6,r*.74]);
  }
  clouds.push([...at(3.25),.86],[at(3.1)[0]+.5,3.02,at(3.1)[2]-.3,.6]);
  const puffs=join(clouds.map(([x,y,z,r])=>ball([x,y,z],[r,r*.86,r],'#fff',steps)));
  const p=puffs.attributes.position, n=puffs.attributes.normal;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), k=.17*noise.n3(x*2.1+seed,y*2.1,z*2.1)+.07*noise.n3(x*5,y*5+seed,z*5);
    p.setXYZ(i,x+k*n.getX(i),y+k*n.getY(i),z+k*n.getZ(i));
  }
  const soft=dress(puffs,(x,y,z,nx,ny)=>{
    let open=1;
    for(const [a,b,c,r] of clouds) { const d=Math.hypot(x-a,(y-b)/.86,z-c)/r; if(d<.93) open*=.72+.28*max(0,d); }
    return dye((.6+.24*ny+.13*(y-1.7))*max(.5,open),.12*max(0,ny));
  });
  return join([soft,...limbs.map(fast)]);
}
export function lolly() {
  const ice=dress(block(1.3,2.3,.56,.27,dye(1),null,5).translate(0,2.1,0),(x,y,z,nx,ny)=>dye(.8+.22*(.5+.5*ny)-.12*(abs(abs(x)-.32)<.1?1:0)),
    (x,y)=>[cream,y-2.42-.12*sin(x*7+1)-.05*sin(x*13)]);
  return join([ice,fast(block(.3,1.7,.15,.07,'#f1c98c').translate(0,.3,0))]);
}
export function macaron(sides=34) {
  const rows=[[0,0],[.66,0],[.9,.07],[1,.22],[.97,.29],[1.05,.33],[1.05,.39],[.94,.42],[.89,.44],[.89,.57],[.94,.59],[1.05,.62],[1.05,.68],[.97,.72],[1,.79],[.9,.94],[.66,1.02],[0,1.04]];
  return turned(rows,(x,y,z,u)=>dye(y>.3 && y<.4 || y>.6 && y<.7?.86:.92+.1*y,.05),{sides,cap:(x,y)=>['#fff0d8',.09-abs(y-.505)],shape:(r,y,a)=>[r*(y>.3 && y<.4 || y>.6 && y<.7?1+.018*sin(a*17):1),y]});
}
export function cupcake(noise,sauce='#fff') {
  const cup=turned([[0,0],[.74,0],[.8,.04],[1.06,.98],[1.1,1.06],[1,1.05]],(x,y)=>dye(1),{sides:72,shape:(r,y,a)=>[r*(1+.035*cos(a*24)*min(1,y*3+.2)),y],cap:(x,y,z,u,a)=>['#fff3d9',stripe(a/TAU*12)]});
  const parts=[fast(cup.scale(1,1,1)),formed(peak({turns:3,steps:72,sides:14,tall:1}).scale(1.36,1,1.36).translate(0,.86,0),.72,1.05,.25)];
  return join([...parts,fast(cherry().scale(.27,.27,.27).translate(0,2.06,0)),...sprinkled(26,sauce)]);
}
function sprinkled(n) {
  const R=Rand(n);
  return Array.from({length:n},(_,i)=>{ const a=i*2.4, k=R(), r=1.1*(1-.75*k); return dress(new CapsuleGeometry(.03,.12,2,6),'#fff',()=>[confetti[i%confetti.length],1]).rotateZ(R()*3).rotateY(R()*6).translate(r*cos(a),1.1+.78*k,r*sin(a)); });
}
export const cherry=()=>join([ball([0,.86,0],[1,.92,1],(x,y,z)=>tone('#c30f35','#ff3b55',.5+.5*y),24),tube([[0,1.62,0,.07],[.12,2.4,0,.055],[.55,3,.1,.06]],'#6d9b2f',{steps:8,sides:7})]);

// Six sour ribbons side by side, low enough to make you duck.
export const belts=['#ff4d5e','#ff9a2e','#ffdd3d','#5fd662','#3fb4ff','#a869ff'];
export function sours() {
  return join(belts.map((c,i)=>{
    const k=(5-i)*.4, rx=5.55+k, top=1.42+k, foot=-4.2;
    return tube(Array.from({length:15},(_,j)=>{ const a=PI*j/14; return [-rx*cos(a),foot+(top-foot)*sin(a)**.8,0,.235]; }),(u,v)=>c,{steps:52,sides:12});
  })).scale(1,1,1.9);
}

export function bear() {
  const parts=[ball([0,.98,0],[.72,.86,.6],'#fff',28),ball([0,.9,-.17],[.52,.6,.5],'#fff',24),ball([0,2.02,-.04],[.62,.56,.53],'#fff',28),ball([0,1.88,-.46],[.31,.24,.2],'#fff',20)];
  for(const s of [-1,1]) parts.push(ball([s*.45,2.48,0],[.22,.22,.15],'#fff',16),ball([s*.42,.24,-.34],[.32,.32,.5],'#fff',18));
  parts.push(tube([[-.55,1.42,-.08,.21],[-.88,1.12,-.24,.2],[-.84,.86,-.46,.19]],'#fff',{steps:6,sides:14,ends:4}));
  const face=[fast(ball([0,1.99,-.64],[.1,.075,.06],'#4a1730',12)),fast(tube([[-.17,1.86,-.632,.02],[-.09,1.785,-.655,.027],[0,1.76,-.662,.029],[.09,1.785,-.655,.027],[.17,1.86,-.632,.02]],'#4a1730',{steps:12,sides:8,ends:2}))];
  for(const s of [-1,1]) face.push(fast(eye([s*.245,2.14,-.46],.135,-s*.38)),fast(ball([s*.4,1.95,-.385],[.1,.07,.06],'#ffa3bd',12)));
  return join([formed(join(parts),.78,1.05,.12),...face]);
}
// Hinged at the shoulder, so a bear can wave.
export const paw=()=>formed(tube([[0,0,0,.21],[.3,.42,-.1,.2],[.36,.78,-.16,.2]],'#fff',{steps:6,sides:14,ends:4}),.78,1.05,.12);

// Baked ginger, iced along every edge. The door faces +z.
export function house(icing='#ff7fb6',seed=1) {
  const R=Rand(seed), wall=new Shape(), parts=[], w=1.75, h=2.1, top=3.75;
  wall.moveTo(-w,0); wall.lineTo(w,0); wall.lineTo(w,h); wall.lineTo(0,top); wall.lineTo(-w,h); wall.closePath();
  const ginger=(x,y,z,nx,ny)=>tone('#a75f27','#dd9a4e',.45+.16*y+.2*ny);
  parts.push(dress(new ExtrudeGeometry(wall,{depth:3,bevelSize:.12,bevelThickness:.12,bevelSegments:3}).translate(0,0,-1.5),ginger));
  const slope=Math.atan2(top-h,w), side=Math.hypot(w,top-h)+.62;
  for(const s of [-1,1]) {
    const roof=dress(block(side,.3,4,.14,'#fff',null,3),(x,y)=>tone('#7b4222','#8f5129',.5),(x,y,z)=>[icing,y>-.02?.42+x*s*-1+side/2-.75+.13*sin(z*4.4+s)+.08*sin(z*7+1):-1]);
    parts.push(roof.translate(s*side/2,0,0).rotateZ(-s*slope).translate(0,top+.24,0));
    const n=8;
    for(let i=0;i<n;i++) parts.push(ball([s*(w+.42),h-.36,-1.75+i*3.5/(n-1)],[.15,.2,.15],'#ffffff',10));
  }
  for(let i=0;i<6;i++) parts.push(dress(new IcosahedronGeometry(.2,2),confetti[[0,1,2,3,5,6][i]]).translate(0,top+.52,-1.6+i*.64));
  const door=(k,c,z)=>{ const g=new Shape(); g.moveTo(-k,0); g.lineTo(k,0); g.lineTo(k,1.05); g.absarc(0,1.05,k,0,PI); g.lineTo(-k,0); return dress(new ExtrudeGeometry(g,{depth:.08,bevelSize:.04,bevelThickness:.04,bevelSegments:2}),c).translate(0,.02,z); };
  parts.push(door(.6,'#ffffff',1.6),door(.47,'#7c3f22',1.68),ball([.27,.85,1.82],[.075,.075,.06],'#ffd23a',10));
  for(const s of [-1,1]) {
    parts.push(ball([s*1.12,1.45,1.62],[.4,.4,.08],'#ffffff',22),ball([s*1.12,1.45,1.68],[.29,.29,.08],'#ffe27a',20),block(.07,.6,.06,.02,'#ffffff').translate(s*1.12,1.45,1.75),block(.6,.07,.06,.02,'#ffffff').translate(s*1.12,1.45,1.75));
    parts.push(cane(10,22).scale(.55,.55,.55).rotateY(s>0?0:PI).translate(s*1.62,0,1.82));
  }
  parts.push(ball([0,2.72,1.63],[.33,.33,.08],'#ffffff',20),ball([0,2.72,1.7],[.23,.23,.07],'#7fd6ff',18));
  for(let i=0;i<5;i++) parts.push(ball([-1.3+i*.65,h+.1+(1.3-abs(-1.3+i*.65))*.62,1.64],[.11,.11,.07],confetti[i+1],10));
  parts.push(block(.62,1.4,.62,.12,'#e8514f').translate(1.02,top-.1,-.7),block(.78,.24,.78,.11,'#ffffff').translate(1.02,top+.66,-.7));
  for(const [x,y,r] of [[1.06,1.25,.3],[1.3,1.72,.4],[1.1,2.3,.5]]) parts.push(ball([x,top+y,-.7],[r,r*.86,r],'#ffd9ec',14));
  // The canes come dyed red here.
  for(const g of parts) { const c=g.attributes.color; for(let i=0;i<c.count;i++) if(c.getX(i)===1 && c.getY(i)===0) c.setXYZ(i,.86,.03,.1); }
  return join(parts);
}

// Towers of sugar with wafer hats. The gate faces +z, sixteen metres wide.
export async function castle(breathe) {
  const walls=[], hats=[], white='#ffffff';
  const tower=(x,z,r,h,c,hat)=>{
    const f=x*3+z;
    walls.push(turned([[r*1.12,-1],[r*1.1,.3],[r,.8],[r*.97,h*.5],[r,h-.7],[r*1.16,h-.35],[r*1.2,h],[r*1.1,h+.16],[0,h+.2]],(px,y)=>tone(c[0],c[1],.35+.6*y/h),
      {sides:40,cap:(px,y,pz,u,a)=>[white,(y-(h-.75)+.26*sin(a*6+f)+.16*sin(a*10+f*2))*.9]}).translate(x,0,z));
    if(hat==='cone') hats.push(turned([[r*1.42,0],[r*1.36,.16],[0,r*2.9]],'#e9a24f',{sides:36,steps:0}).translate(x,h+.05,z));
    else walls.push(paint(peak({turns:3,steps:60,sides:12,tall:1.7}).scale(r*1.3,r*1.15,r*1.3),hat).translate(x,h-.1,z));
    const tip=hat==='cone'?h+r*2.85:h+r*2.1;
    walls.push(ball([x,tip,z],[r*.24,r*.24,r*.24],'#ff3557',16));
    for(let i=0;i<3;i++) { const a=PI/2+(i-1)*.85, y=h*(.42+.16*(i%2)), px=x+r*1*cos(a), pz=z+r*1*sin(a);
      walls.push(ball([0,0,0],[.42,.58,.12],white,18).rotateY(PI/2-a).translate(px,y,pz),ball([0,0,.07],[.29,.44,.1],'#ffe27a',16).rotateY(PI/2-a).translate(px,y,pz)); }
  };
  const paint=(g,c)=>dress(g,(x,y,z,nx,ny)=>tone(tone(c,'#7a2a5c',.25),tone(c,'#ffffff',.3),.5+.5*ny));
  tower(0,-3.4,2.5,8.2,['#ff8fbf','#ffd1e4'],'cone');
  tower(-4.4,-1.2,1.7,6,['#ffcf8f','#fff0d0'],'#ff8fc0'); tower(4.4,-1.2,1.7,6,['#ffcf8f','#fff0d0'],'#8fd9ff');
  tower(-7.6,.4,1.35,4.3,['#a9e8d4','#e2fff4'],'cone'); tower(7.6,.4,1.35,4.3,['#a9e8d4','#e2fff4'],'cone');
  await breathe();
  walls.push(block(8.6,3.7,1.6,.3,'#fff',null,3).translate(0,1.5,.6));
  dress(walls.at(-1),(x,y)=>tone('#f79ac4','#ffc9df',y/3),(x,y,z)=>[white,(y-2.8+.2*sin(x*3.1)+.12*sin(x*5.3+1))*.9]);
  for(let i=0;i<7;i++) walls.push(formedPlain(marshmallow(18).scale(1.05,1,1.05),i%2?'#ffb8d8':white).translate(-3.6+i*1.2,3.28,.6));
  const arch=(k,c,z,d=.2)=>{ const g=new Shape(); g.moveTo(-k,-1); g.lineTo(k,-1); g.lineTo(k,1.3); g.absarc(0,1.3,k,0,PI); g.lineTo(-k,-1); return dress(new ExtrudeGeometry(g,{depth:d,bevelSize:.1,bevelThickness:.1,bevelSegments:3,curveSegments:16}),c).translate(0,0,z); };
  walls.push(arch(1.5,white,1.35),arch(1.16,'#7c3f22',1.52),ball([.5,1.2,1.92],[.14,.14,.1],'#ffd23a',12));
  for(const s of [-1,1]) {
    const c=cane(16,44).scale(1,.95,1).rotateY(s>0?0:PI).translate(s*2.05,-.4,2);
    const col=c.attributes.color; for(let i=0;i<col.count;i++) col.setXYZ(i,.86,.03,.1);
    walls.push(c);
  }
  await breathe();
  return [join(walls),join(hats)];
}
const formedPlain=(g,c)=>dress(g,(x,y,z,nx,ny)=>tone(tone(c,'#c06a9a',.3),c,.6+.5*ny));
