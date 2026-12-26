// What breaks off the ships up there. Every piece is built the way it comes to rest, in metres, with the soil at
// y = 0 and its lowest parts already driven in.
import * as T from 'three';
import { AIR } from '../valley-01/materials.js';
import { Geo, Rand, TAU, lerp, smooth } from '../valley-01/util.js';
import { bend, blend, hoop, lathe, move, part, plate, stuff, wire } from './satchel/models.js';

const {sin,cos,abs,max,min,PI,hypot}=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z);
// Colour, metal, roughness and how far cloth of it flaps.
const OAK=stuff(0x6f4a2c,0,.78), PALE=stuff(0x9a7146,0,.8), DARK=stuff(0x3a261a,0,.82), BLUE=stuff(0x2c5c5c,0,.62), RED=stuff(0x662a1f,0,.6);
const IRON=stuff(0x3a3634,.72,.6), RUST=stuff(0x57311d,.35,.84), BRASS=stuff(0xb98739,1,.36), HEMP=stuff(0x97805a,0,.92), WEED=stuff(0x34501f,0,.6);
const BARNACLE=stuff(0xb5ad97,0,.8), GILT=stuff(0xd9a13d,1,.3);
const shade=([c,s],k)=>[c.map(v=>v*k),s];
const grain=(x,y,z,s=0)=>[x*.07+y*.07,s*1.3+z*.9+y*.1];

// A sawn timber along +X from 0. Its edges are worn round and one end may be torn off.
function timber(g,L,w,t,skin,random,{rows=2,torn=0,sag=0}={}) {
  const b=min(.014,t*.24), W=w/2-b, H=t/2-b, own=shade(skin,random.range(.72,1.2)), seed=random()*9;
  const ring=[[-W,t/2],[0,t/2],[W,t/2],[w/2,H],[w/2,-H],[W,-t/2],[0,-t/2],[-W,-t/2],[-w/2,-H],[-w/2,H]], n=ring.length;
  const tear=ring.map(([z])=>torn*(.5+.5*sin(z/w*17+seed*5))*random.range(.5,1)), p=[];
  const at=(i,j)=>{ const u=i/rows, [z,y]=ring[j]; return [u*(L-(u===1 ? tear[j] : 0)),y+sag*sin(PI*u),z]; };
  for(let i=0;i<=rows;i++) for(let j=0;j<n;j++) p.push(...at(i,j));
  const uv=(i,j)=>{ const [x,y,z]=at(i,j%n); return [x*.085+seed,(z+y*1.3)*1.35+seed]; };
  g.surface(rows+1,n,p,true,uv,()=>own);
  const end=shade(own,.74);
  for(const last of [false,true]) {
    const cap=[], i=last ? rows : 0, mid=[last ? L-torn*.5 : 0,sag*sin(PI*i/rows),0], around=ring.map((_,j)=>at(i,j)).flat(), centre=ring.flatMap(()=>mid);
    cap.push(...(last ? [...around,...centre] : [...centre,...around]));
    g.surface(2,n,cap,true,(r,j)=>[j*.21+seed,r*.05],()=>last && torn ? PALE : end);
  }
}
const nail=(g,x,y,z,skin=IRON)=>part(g,move(x,y,z),()=>lathe(g,[[.017,-.004],[.014,.008],[0,.011]],skin,{seg:6,sharp:0}));

const make={
  // Sixteen staves between four hoops, lying in the bed it made for itself.
  barrel(g,random) {
    part(g,move(0,.35,0,PI/2+.06,.0,.0),()=>{
      const half=.53, girth=y=>.335+.1*(1-(y/half)**2), rows=10, staves=16, p=[], tint=Array.from({length:staves},()=>random.range(.72,1.2));
      for(let i=0;i<=rows;i++) for(let j=0;j<staves*3;j++) {
        const y=lerp(-half,half,i/rows), a=TAU*j/(staves*3), r=girth(y)*(j%3===0 ? .975 : 1);
        p.push(r*cos(a),y,-r*sin(a));
      }
      g.surface(rows+1,staves*3,p,true,(i,j)=>[i*.05+(j/3|0)*.37,j*.11],(i,j)=>shade(blend(OAK,DARK,i===0||i===rows ? .6 : j%3===0 ? .55 : .1),tint[(j/3|0)%staves]));
      for(const side of [-1,1]) {
        const y=side*half, r=girth(half), lid=[[r,y],[r-.035,y+side*.004],[r-.04,y-side*.045],[r*.5,y-side*.045],[0,y-side*.045]];
        lathe(g,side>0 ? lid : [...lid].reverse(),DARK,{seg:36,sharp:0,uv:(x,_,z)=>[x*.09+side,z*1.6]});
        for(const at of [.44,.21]) { const h=side*at; lathe(g,[[girth(h)-.004,h-.034],[girth(h-.03)+.011,h-.032],[girth(h+.03)+.011,h+.032],[girth(h)-.004,h+.034]],random()<.5 ? IRON : RUST,{seg:36,sharp:.004}); }
      }
      part(g,move(0,0,girth(0)+.004,PI/2),()=>lathe(g,[[.042,-.02],[.04,.022],[.03,.03],[0,.03]],PALE,{seg:12}));
    });
  },
  // Boards on battens. One has sprung and shows the dark inside.
  crate(g,random) {
    const S=.86, h=.74;
    part(g,move(0,h/2-.05,0,.05,0,-.045),()=>{
      const inside=shade(DARK,.28);
      part(g,move(-S/2+.03,-h/2+.03,0),()=>timber(g,S-.06,S-.06,.02,inside,random));
      for(const [turn,lift] of [[0,0],[PI/2,0],[PI,0],[-PI/2,0]]) part(g,move(0,lift,0,0,turn),()=>{
        for(let k=0;k<4;k++) part(g,move(-S/2,-h/2+(k+.5)*h/4,S/2-.022,PI/2,0,turn===0 && k===2 ? .045 : 0),()=>timber(g,S,h/4-.012,.03,k%2 ? OAK : PALE,random));
        for(const side of [-1,1]) { part(g,move(side*(S/2-.06),-h/2-.012,S/2+.006,0,0,PI/2),()=>part(g,move(0,0,0,PI/2),()=>timber(g,h+.024,.1,.032,OAK,random)));
          for(const y of [-.27,-.09,.09,.27]) part(g,move(side*(S/2-.06),y,S/2+.022,PI/2),()=>nail(g,0,0,0)); }
        part(g,move(-S/2+.07,-h/2+.05,S/2+.008,PI/2,Math.atan2(h-.1,S-.14)),()=>timber(g,hypot(S-.14,h-.1),.075,.028,PALE,random));
      });
      for(let k=0;k<5;k++) { if(k===3) continue; part(g,move(-S/2-.01,h/2+.012,-S/2+(k+.5)*S/5,0,k===4 ? -.09 : 0,k===4 ? .05 : 0),()=>timber(g,S+.02,S/5-.014,.028,k%2 ? PALE : OAK,random,{torn:k===2 ? .16 : 0})); }
      for(const z of [-1,1]) wire(g,bend(12,t=>[.13*cos(PI*t),-.02-.09*sin(PI*t),z*(S/2+.045+.03*sin(PI*t))]),(t,a)=>.017*(1+.25*cos(2*a-t*34)),HEMP,6);
    });
  },
  // Somebody's whole life in a box, bound in iron.
  chest(g,random) {
    const L=.98, D=.56, h=.36;
    part(g,move(0,h/2-.045,0,-.06,0,.05),()=>{
      for(const z of [-1,1]) for(let k=0;k<3;k++) part(g,move(-L/2,-h/2+(k+.5)*h/3,z*(D/2-.018),PI/2),()=>timber(g,L,h/3-.006,.036,k%2 ? RED : shade(RED,.8),random));
      for(const x of [-1,1]) for(let k=0;k<3;k++) part(g,move(x*(L/2-.018),-h/2+(k+.5)*h/3,D/2,0,PI/2),()=>part(g,move(0,0,0,PI/2),()=>timber(g,D,h/3-.006,.036,shade(RED,.72),random)));
      // The lid is coopered like half a barrel.
      const n=7, R=D/2+.012, tall=.2;
      for(let k=0;k<n;k++) { const a=PI*(k+.5)/n; part(g,move(-L/2-.012,h/2+.012+tall*sin(a),-R*cos(a),-(PI/2-a)*.82),()=>timber(g,L+.024,.128,.03,k%2 ? RED : shade(RED,.84),random)); }
      for(const x of [-1,1]) { const face=[[-R,h/2],[R,h/2],...Array.from({length:9},(_,i)=>{ const a=PI*(i+1)/10; return [R*cos(a),h/2+tall*sin(a)]; })];
        part(g,move(x*(L/2-.01),0,0,0,0,0),()=>part(g,move(0,0,0,0,0,PI/2),()=>plate(g,face.map(([z,y])=>[y,z]),-.012,.012,shade(RED,.6),grain))); }
      for(const x of [-.36,0,.36]) {
        const strap=[[-h/2-.004,D/2+.006],[h/2,D/2+.006],...Array.from({length:11},(_,i)=>{ const a=PI*i/10; return [h/2+.03+(tall+.006)*sin(a),(R+.012)*cos(a)]; }),[h/2,-D/2-.006],[-h/2-.004,-D/2-.006]], q=[];
        for(const [y,z] of strap) q.push(x-.032,y,z,x+.032,y,z);
        g.surface(strap.length,2,q,false,(i,j)=>[i*.05,j*.2],()=>x ? IRON : GILT);
        for(const y of [-.11,.1]) for(const z of [-1,1]) part(g,move(x,y,z*(D/2+.008),z*PI/2),()=>nail(g,0,0,0,x ? RUST : BRASS));
      }
      part(g,move(0,h/2-.035,D/2+.012,PI/2),()=>{ plate(g,[[-.075,-.085],[.075,-.085],[.085,.03],[0,.105],[-.085,.03]],0,.016,GILT); plate(g,[[-.012,-.02],[.012,-.02],[.018,.035],[-.018,.035]],.016,.02,shade(DARK,.2)); part(g,move(0,.018,-.032),()=>lathe(g,[[.022,0],[.02,.006],[0,.006]],shade(DARK,.2),{seg:12,sharp:0})); });
      for(const x of [-1,1]) wire(g,bend(14,t=>[x*(L/2+.03+.035*sin(PI*t)),.02-.1*sin(PI*t),.1*cos(PI*t)]),.013,IRON,7);
    });
  },
  // As tall as a man and a half. One arm has gone in, the other still points at the sky it fell from.
  anchor(g,random) {
    part(g,move(-.5,.03,0,.16,.35,-.72),()=>{
      const eight=(r,k=1)=>(t,a)=>r*(1-.3*t*k)*(1+.03*cos(8*a));
      wire(g,bend(8,t=>[0,lerp(-.05,2.36,t),0]),eight(.098),(t,a)=>blend(IRON,RUST,.3+.4*sin(t*9+a*2)),8,(t,s)=>[t*.6,s*.8]);
      const arm=t=>{ const a=lerp(-1.02,1.02,t); return [1.12*sin(a),1.02-1.1*cos(a),0]; };
      wire(g,bend(26,arm),(t,a)=>lerp(.105,.05,abs(2*t-1)**1.5)*(1+.03*cos(6*a)),(t,a)=>blend(IRON,RUST,.35+.35*sin(t*21+a)),8,(t,s)=>[t*.8,s*.7]);
      for(const side of [-1,1]) {
        const a=side*.8;
        // A spade that lies on the inside of the arm, its broad face to the shank.
        part(g,move(1.05*sin(a),1.02-1.02*cos(a),0,0,0,a),()=>plate(g,[[-.24,-.13],[.02,-.22],[.27,-.06],[.36,0],[.27,.06],[.02,.22],[-.24,.13]].map(([u,w])=>[side*u,w]),-.022,.022,blend(IRON,RUST,.4),grain));
      }
      // The stock lies across the arms, two baulks of oak strapped together.
      part(g,move(0,2.12,-1.02,0,-PI/2),()=>{ for(const y of [-.052,.052]) part(g,move(0,0,y),()=>timber(g,2.04,.1,.17,DARK,random,{rows:3}));
        for(const x of [.2,.62,1.42,1.84]) lathePart(g,x); });
      part(g,move(0,2.42,0,PI/2,0,.2),()=>hoop(g,.16,.028,RUST,{n:24}));
      wire(g,bend(20,t=>[.05+.5*t+.1*sin(t*7),2.3-.62*t-1.1*t*t,.12+.42*t+.1*cos(t*8)]),(t,a)=>.036*(1+.25*cos(3*a-t*62))*(t>.93 ? 1.6 : 1),HEMP,9);
      for(let i=0;i<15;i++) { const t=random.range(.05,.95), p=arm(t), a=random()*TAU; part(g,move(p[0]+.08*cos(a),p[1]+.08*sin(a),random.range(-.07,.07),random()*3,0,random()*3),()=>lathe(g,[[.032,0],[.02,.026],[.012,.026],[.008,.012],[0,.012]],BARNACLE,{seg:7,sharp:0})); }
      for(let i=0;i<4;i++) { const y=random.range(.3,1.5), l=random.range(.3,.7); wire(g,bend(7,t=>[.09+.05*sin(t*6+i),y-l*t,.06*cos(i*2+t*4)]),t=>.02*(1-.7*t),WEED,5); }
    });
    function lathePart(g,x) { part(g,move(x,0,0,0,0,PI/2),()=>lathe(g,[[.128,-.03],[.137,-.028],[.137,.028],[.128,.03]],RUST,{seg:4,sharp:0})); }
  },
  // The top of a mast, come down like a spear. Its yard still holds what is left of a sail.
  mast(g,random) {
    part(g,move(0,-1,0,.12,0,-.2),()=>{
      const H=8.4, spar=(from,to,r0,r1,skin,seg=12)=>wire(g,bend(9,t=>[0,1,2].map(i=>lerp(from[i],to[i],t))),(t,a)=>lerp(r0,r1,t)*(1+.02*cos(5*a+t*9)),(t,a)=>shade(skin,.86+.2*sin(a*3+t*4)),seg,(t,s)=>[t*.7,s*1.2]);
      spar([0,0,0],[0,H,0],.17,.09,OAK);
      // Torn wood at its foot shows above the ground.
      for(let i=0;i<9;i++) { const a=i*TAU/9; wire(g,[V(.13*cos(a),1.2+.1*sin(i*3),.13*sin(a)),V(.2*cos(a),1.5+.25*sin(i*5),.2*sin(a)),V(.29*cos(a),1.52+.42*abs(sin(i*7)),.29*sin(a))],t=>.045*(1-t)+.004,PALE,5); }
      for(const y of [2.6,4.35,6.1]) part(g,move(0,y),()=>lathe(g,[[.13,-.06],[.175,-.055],[.175,.055],[.13,.06]],RUST,{seg:16,sharp:.004}));
      part(g,move(0,6,.16,0,0,.24),()=>{
        spar([-2.35,0,0],[2.1,0,0],.085,.06,DARK,9);
        part(g,move(-2.35,0,0,0,0,PI/2),()=>lathe(g,[[.1,-.04],[.1,.05],[0,.06]],RUST,{seg:9,sharp:0}));
        // Canvas in three strips of cloth. The weather has eaten its foot.
        const cols=26, rows=11, q=[], foot=Array.from({length:cols+1},(_,j)=>lerp(1.3,3.15,.5+.5*sin(j*1.7+2)*cos(j*.63))*(j%9===4 ? .4 : 1));
        for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) { const u=j/cols, v=i/rows, y=-foot[j]*v; q.push(lerp(-2.1,1.85,u)+.12*v*sin(j),y-.05,.12+.42*sin(PI*min(1,v*.8))*sin(PI*u)+.05*sin(j*2.1+v*5)); }
        const canvas=stuff(0xd9cba6,0,.94);
        g.surface(rows+1,cols+1,q,false,(i,j)=>[j*.16,i*.13],(i,j)=>{ const [c,s]=shade(canvas,(j%9===0 ? .7 : 1)*(.92+.1*sin(j*3+i*2))*(1-.25*(i/rows)**3)); return [c,[s[0],s[1],.16*(i/rows)**1.4]]; });
        for(let j=0;j<=cols;j+=2) { const x=lerp(-2.1,1.85,j/cols); part(g,move(x,0,.02,0,PI/2,0),()=>part(g,move(0,0,0,PI/2),()=>hoop(g,.1,.012,HEMP,{n:10,seg:4}))); }
      });
      for(const [y,x,z,l] of [[6.7,1.5,.7,5.6],[6.9,-1.1,-1,5.2],[5.2,.35,.5,3.4]]) wire(g,bend(16,t=>[x*t+.12*sin(t*9),y-l*t,z*t+.1*sin(t*7)]),(t,a)=>.024*(1+.25*cos(2*a-t*70)),t=>{ const [c,s]=HEMP; return [c,[s[0],s[1],.05*t*t]]; },6);
    });
  },
  // A steering wheel that has lost its ship, on its rim in the moss.
  wheel(g,random) {
    part(g,move(0,.62,0,-.42,.0,.1),()=>part(g,move(0,0,0,PI/2),()=>{
      for(const [r,w] of [[.62,.052],[.56,.03]]) hoop(g,r,w,w>.04 ? OAK : BRASS,{n:56,seg:9});
      lathe(g,[[0,-.12],[.13,-.11],[.16,-.05],[.16,.05],[.13,.11],[.075,.125],[.07,.15],[0,.155]],DARK,{seg:28});
      lathe(g,[[.05,.15],[.085,.15],[.085,.165],[.03,.18],[0,.18]],BRASS,{seg:20});
      for(let k=0;k<8;k++) { if(k===5) continue; const a=k*TAU/8; part(g,move(0,0,0,0,a),()=>part(g,move(.12,0,0,0,0,-PI/2),()=>lathe(g,[[.026,0],[.04,.06],[.028,.13],[.036,.22],[.028,.32],[.034,.44],[.034,.52],[.024,.56],[.034,.62],[.037,.7],[.02,.77],[0,.775]],k===2 ? shade(PALE,1) : OAK,{seg:11,sharp:0,uv:(x,y,z,s)=>[y*.2+k,s]}))); }
      wire(g,bend(14,t=>[.3+.25*sin(t*5),.06-.0*t,-.5+.9*t]),(t,a)=>.017*(1+.25*cos(2*a-t*50)),HEMP,6);
    }));
  },
  // A ship's boat, heeled over on its bilge, with a hole that explains itself.
  dinghy(g,random) {
    const half=1.8, beam=x=>.7*(1-abs(x/half)**2.6)**.66*(x>0 ? 1 : 1-.18*(x/half)**2), keel=x=>.17*(x/half)**4, sheer=x=>.6+.2*(x/half)**2;
    part(g,move(0,-.05,0,.47,0,-.05),()=>{
      const rows=30, strakes=6, ks=[];
      for(const side of [-1,1]) for(let i=0;i<strakes;i++) for(const f of [.02,.98]) ks.push(side*(i+f)/strakes);
      ks.sort((a,b)=>a-b);
      // k runs from one gunwale under the keel to the other. Each strake laps over the one below.
      const at=(x,k,off=0)=>{ const u=abs(k), a=u*PI/2, f=(u*strakes)%1; return [x,lerp(keel(x),sheer(x),1-cos(a)**1.25)-(1-f)*.012*cos(a),Math.sign(k)*(beam(x)*sin(a)**.72+.014*(1-f)-off)]; };
      const n=ks.length, p=[], hole=(x,k)=>hypot((x+.45)/.4,(k-.52)/.24)<1+.2*sin(x*40);
      for(let i=0;i<=rows;i++) { const x=lerp(-half+.004,half-.004,i/rows); for(const k of ks) p.push(...at(x,k)); }
      const from=g.i.length, base=g.count;
      g.surface(rows+1,n,p,false,(i,j)=>[i*.03+(j>>1)*.31,j*.23],(i,j)=>{ const s=min(j>>1,n/2-1-(j>>1)); return shade(s===0 ? GILT : s<3 ? BLUE : blend(BLUE,OAK,.45+.5*sin(i*.7+j)),(j%2===(j<n/2 ? 0 : 1) ? 1.1 : .8)*(.9+.15*sin(i*1.9+j*5))); });
      // Take the broken planks out of it.
      const tris=g.i.splice(from);
      for(let t=0;t<tris.length;t+=3) { const v=tris[t]-base, i=v/n|0; if(!hole(lerp(-half,half,(i+.5)/rows),ks[v%n])) g.i.push(tris[t],tris[t+1],tris[t+2]); }
      const square=(t,a)=>(cos(a)**6+sin(a)**6)**(-1/6);
      wire(g,bend(18,t=>{ const x=lerp(-half-.02,half+.03,t), e=smooth(.93,1,t)+smooth(.07,0,t); return [x,keel(x)-.03+e*.62,0]; }),(t,a)=>.045*square(t,a),DARK,8,(t,s)=>[t*.8,s]);
      for(const side of [-1,1]) wire(g,bend(26,t=>{ const x=lerp(-half+.01,half-.01,t); return [x,sheer(x)+.012,side*(beam(x)+.012)]; }),(t,a)=>.03*square(t,a),OAK,8,(t,s)=>[t*.7,s]);
      for(let i=1;i<9;i++) { const x=lerp(-half,half,i/9); wire(g,bend(14,t=>{ const q=at(x,lerp(-.97,.97,t),.02); return [q[0],q[1]+.022,q[2]]; }),.018,PALE,5); }
      for(const [x,y] of [[-1.02,.42],[-.08,.38],[.92,.4]]) part(g,move(x,y,-beam(x)*.93,0,-PI/2),()=>timber(g,beam(x)*1.86,.2,.035,x<-1 ? PALE : OAK,random,{torn:x>.5 ? .5 : 0}));
      for(let i=0;i<5;i++) part(g,move(-.72+.13*i,.32+.04*sin(i*3),.6+.03*sin(i*2),.5,.35*i-.9,.5),()=>timber(g,.36,.1,.018,PALE,random,{torn:.2}));
      // One oar has stayed with it.
      part(g,move(-1.3,.52,-.18,0,.16,.1),()=>{ wire(g,[V(0,0,0),V(2.5,0,0)],.024,PALE,8,(t,s)=>[t*.6,s]); part(g,move(2.4,0,0),()=>timber(g,.62,.16,.022,PALE,random)); });
    });
    wire(g,bend(18,t=>[half-.1+.75*t+.08*sin(t*9),.5*(1-t)**3+.025,.25*sin(t*4)]),(t,a)=>.02*(1+.25*cos(2*a-t*60)),HEMP,6);
  },
  // The bow of a small brig. It has struck nose first and leans on its own broken frames.
  bow(g,random) {
    const L=5.6, wide=u=>2.05*smooth(0,.92,u)**.62, tall=3.9;
    part(g,move(-1.1,-1.35,0,0,0,.52),()=>{
      const rows=22, strakes=13, skin=(u,v,side)=>{ // u from the stem aft, v from the keel up
        const rake=1.15*v*v, w=wide(u)*(.10+.9*smooth(0,.62,v)**.7)*(1+.12*v*v*(1-u));
        return V(-.55*rake*(1-u)*1.9+L*u,tall*v+.5*(1-u)**2*v,side*max(.035,w));
      };
      for(const side of [-1,1]) for(let s=0;s<strakes;s++) {
        const reach=lerp(.55,1,random())*(s>10 ? .8 : 1), p=[], n=6, torn=random.range(0,.05), paint=s===8 ? GILT : s>8 ? BLUE : s<3 ? shade(DARK,.9) : OAK, own=shade(paint,random.range(.75,1.15));
        for(let i=0;i<=rows;i++) for(let j=0;j<n;j++) {
          const u=min(1,reach*i/rows-(i===rows ? torn*random() : 0)), inner=j>=3, v=(s+[.03,.5,.97,.97,.5,.03][j])/strakes;
          const at=skin(u,v,side); at.z+=side*((j===1||j===4 ? .012 : 0)-(inner ? .09 : 0)); p.push(at.x,at.y,at.z);
        }
        if(side<0) for(let i=0;i<=rows;i++) { const o=i*n*3, row=p.slice(o,o+n*3); for(let j=0;j<n;j++) for(let c=0;c<3;c++) p[o+j*3+c]=row[(n-1-j)*3+c]; }
        g.surface(rows+1,n,p,true,(i,j)=>[i*.11+s*.3,j*.31+s*.17],(i,j)=>shade(own,(i===0 ? .7 : 1)*(.92+.12*sin(i*2.1+s*4))));
      }
      // Stem, frames and what is left of the deck beams.
      wire(g,bend(14,t=>{ const p=skin(0,t*1.06,0); return [p.x-.06,p.y,0]; }),(t,a)=>.15*(cos(a)**6+sin(a)**6)**(-1/6),DARK,8,(t,s)=>[t*.5,s]);
      for(let k=1;k<7;k++) for(const side of [-1,1]) { const u=k/6.4, high=lerp(.6,1.02,random()); wire(g,bend(12,t=>{ const p=skin(u,max(.02,t*high),side); return [p.x,p.y,p.z-side*.16]; }),(t,a)=>.085*(cos(a)**6+sin(a)**6)**(-1/6)*(t>.95 ? .5 : 1),OAK,8,(t,s)=>[t*.6,s]); }
      for(const u of [.42,.62,.8]) { const p=skin(u,.74,1); part(g,move(p.x,p.y,-p.z+.12,0,-PI/2),()=>timber(g,p.z*2-.24,.15,.17,OAK,random,{rows:3,torn:u>.7 ? .8 : 0})); }
      wire(g,bend(9,t=>[-1.15-2.5*t,tall*1.0+1.05*t,0]),(t)=>.135-.06*t,OAK,10,(t,s)=>[t*.5,s]);
      part(g,move(-2.3,tall+.48,0,0,0,PI/2+.4),()=>lathe(g,[[.1,-.05],[.135,-.045],[.135,.045],[.1,.05]],RUST,{seg:14,sharp:.004}));
      for(const side of [-1,1]) wire(g,bend(16,t=>[lerp(-3.2,1.8,t),lerp(tall+.8,tall*.9,t)-1.1*sin(PI*t),side*(.1+1.5*t)]),(t,a)=>.022*(1+.25*cos(2*a-t*70)),HEMP,6);
    });
  }
};
export const WRECKS=Object.keys(make);

export function wreck(id,seed=7) {
  const g=new Geo({color:3,aSurf:3});
  make[id](g,Rand(seed+id.length*31));
  return g.build();
}

// Salt, water and years. Timber, iron and canvas share one program. Wet things catch the sky even in the shade,
// and far ones stand in the same mist as the forest.
export function seaworn(shared,{bump=.3,extra}={}) {
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,bumpMap:shared.uNoise.value,bumpScale:bump});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute vec3 aSurf; varying vec2 vSurf; uniform float uTime;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      vSurf=aSurf.xy;
      if(aSurf.z>0.) transformed+=vec3(.25,.1,1.)*aSurf.z*(sin(uTime*4.1+position.x*2.3+position.y*1.7)+.5*sin(uTime*7.3+position.x*5.1));`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSurf;\n'+AIR)
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=.46+1.06*texture2D(bumpMap,vBumpMapUv).g;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vSurf.y;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vSurf.x*.55;') // it has nothing to mirror out here
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        float grazing=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.27,.34,.41);
        reflectedLight.indirectSpecular+=vec3(.04,.087,.13)*grazing*(1.-.6*vSurf.y);`)
      .replace('#include <tonemapping_fragment>',`
        vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,wp);
        #include <tonemapping_fragment>`);
    extra?.(shader);
  };
  material.customProgramCacheKey=()=>'seaworn'+(extra ? '-'+extra.name : '');
  return material;
}
