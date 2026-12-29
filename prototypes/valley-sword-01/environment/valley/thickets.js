// Flowers and shrubs for the dense places of the valley. Leaves are strips of a
// shared sheet. Bells, petals, seed heads and berries are modelled and take their skin from it.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, smooth, sweep } from '../../../valley-01/util.js';
import { along } from '../../../valley-01/foliage.js';
import { solidMips } from '../atlas.js';
import { kin } from '../leaf.js';

const { PI, abs, cos, sin, sign, hypot, min, max, round, floor, sqrt }=Math, V=THREE.Vector3, CUT=.4;

// ---- the sheet ----
// Eighths: x, y, w, h.
const CELLS={
  foxleaf:[0,0,2,4], willow:[2,0,1,2], roseleaf:[2,2,1,2], reed:[3,0,1,4], heath:[4,0,2,4], sword:[6,0,2,8],
  guelder:[0,4,3,3], juniper:[3,4,3,3],
  petal:[0,7,1,1], bell:[1,7,1,1], fire:[2,7,1,1], felt:[3,7,1,1], haw:[4,7,.5,1], sloe:[4.5,7,.5,1], dye:[5,7,1,1],
};
// s: left to right, t: stalk to tip.
const sheet=(name,s,t)=>{ const [x,y,w,h]=CELLS[name]; return [(x+(.012+.976*s)*w)/8,(y+(1-(.006+.988*t))*h)/8]; };

// Plain colours for whatever is too thin to show a grain. Three to a row in the last cell, one point serves a part.
const DYES={ moss:[92,118,60], wine:[128,62,62], straw:[172,146,92], bark:[92,72,52], sepal:[112,136,74], bud:[164,62,118], gold:[212,170,74], blush:[204,132,150], scale:[122,86,48] };
const INK=Object.fromEntries(Object.keys(DYES).map((name,i)=>[name,[(5+(i%3+.5)/3)/8,(7+(floor(i/3)+.5)/3)/8]]));
const dyed=name=>()=>INK[name], skin=cell=>(u,t)=>sheet(cell,u,t);

const css=(c,f=1,a=1)=>`rgba(${c.map(v=>clamp(v*f,0,255)|0).join()},${a})`;
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
function line(x,pts,width,style) { x.strokeStyle=style; x.lineWidth=max(.8,width); x.beginPath(); for (const [u,v] of pts) x.lineTo(u,v); x.stroke(); }
function blob(x,u,v,rx,ry,turn,style) { x.fillStyle=style; x.beginPath(); x.ellipse(u,v,rx,ry,turn,0,TAU); x.fill(); }
function atop(x,paint) { x.globalCompositeOperation='source-atop'; paint(); x.globalCompositeOperation='source-over'; }
function ramp(g,stops) { for (const [at,style] of stops) g.addColorStop(at,style); return g; }
// Points along a twig, each with its heading.
function path(u,v,a,len,bend,n) {
  const out=[]; for (let i=0; i<=n; i++) { out.push([u,v,a]); a+=bend/n; u+=sin(a)*len/n; v-=cos(a)*len/n; }
  return out;
}

// Half-width of a leaf from stalk (0) to tip (1). A small belly value puts the widest part low.
const half=(t,W,belly)=>W*.5*max(0,sin(PI*t**belly))**.85;
function outline(x,L,W,{ belly=.72, teeth=0, bite=.05 }) {
  const n=teeth||12, pts=[];
  for (let i=0; i<=n; i++) {
    const t=i/n; pts.push([t,half(t,W,belly)*(teeth ? 1-bite : 1)]);
    if (teeth && i<n) { const b=(i+.72)/n; pts.push([b,half(b,W,belly)*(1+bite*.4)]); }
  }
  x.beginPath(); x.moveTo(0,0);
  for (const [t,w] of pts) x.lineTo(-w,-L*t);
  for (const [t,w] of pts.reverse()) x.lineTo(w,-L*t);
  x.closePath();
}
// Ribs are light and the blade between them dark, because the close shader reads tone as relief.
function leaf(x,L,W,col,o) {
  const { belly=.72, veins=7, rise=.14, rib=1.42, edge }=o;
  outline(x,L,W,o); x.fillStyle=ramp(x.createLinearGradient(-W*.5,0,W*.5,0),[[0,css(col,.8)],[.48,css(col,.95)],[.52,css(col,1.14)],[1,css(col,.95)]]); x.fill();
  x.save(); x.clip();
  for (let i=0; i<veins; i++) for (const s of [-1,1]) {
    const t=.05+.84*(i+(s>0 ? .35 : 0))/veins, e=min(.97,t+rise*(1-t*.4)), w=half(e,W,belly)*.96;
    const run=(dy,width,style)=>{ x.strokeStyle=style; x.lineWidth=max(.6,width); x.beginPath(); x.moveTo(0,-L*t+dy); x.quadraticCurveTo(s*w*.55,-L*(t+.03)+dy,s*w,-L*e+dy); x.stroke(); };
    run(L*.02,L*.028,css(col,.55,.32)); run(0,L*.011,css(col,rib,.62));
  }
  line(x,[[0,0],[0,-L*.97]],L*.019,css(col,rib*1.08,.9)); x.restore();
  if (edge) { outline(x,L,W,o); x.strokeStyle=css(edge,1,.72); x.lineWidth=max(1,W*.06); x.stroke(); }
}

// Foxglove: a soft, quilted leaf with steep ribs and a coat of down.
function foxLeaf(x,R,w,h) {
  const L=h*.97, W=w*.88, col=[100,126,74], belly=.86;
  leaf(x,L,W,col,{ belly, teeth:30, bite:.04, veins:10, rise:.2, rib:1.5 });
  atop(x,()=>{ for (let i=0; i<420; i++) { const t=R(), u=R.range(-1,1)*half(t,W,belly), r=w*R.range(.008,.028); blob(x,u,-L*t,r,r*.55,-sign(u)*.7,css(col,R.range(.62,1.42),.13)); } });
}

// Frost rose: seven toothed leaflets, each with a rime-white margin.
function roseLeaf(x,R,w,h) {
  const o={ belly:.8, teeth:9, bite:.1, veins:5, rise:.16, edge:[194,210,206] }, tone=()=>mix([66,92,74],[110,134,110],R()), L=h*.262;
  line(x,[[0,0],[0,-h*.68]],w*.035,css([134,88,80]));
  for (const t of [.2,.42,.62]) for (const s of [-1,1]) { x.save(); x.translate(0,-h*(t+s*.012)); x.rotate(s*1.08); leaf(x,L,L*.66,tone(),o); x.restore(); }
  x.save(); x.translate(0,-h*.66); leaf(x,h*.32,h*.21,tone(),o); x.restore();
}

// Cattail: a long blade with parallel ribs, bleached at the foot and dry at the tip.
function reedBlade(x,R,w,h) {
  const L=h*.985, edge=t=>w*.45*(1-t**3.4)**.7;
  x.beginPath();
  for (let i=0; i<=40; i++) x.lineTo(-edge(i/40),-L*i/40);
  for (let i=40; i>=0; i--) x.lineTo(edge(i/40),-L*i/40);
  x.closePath(); x.fillStyle=ramp(x.createLinearGradient(0,0,0,-L),[[0,css([150,156,110])],[.12,css([88,118,64])],[.7,css([106,136,72])],[.9,css([138,136,76])],[1,css([158,124,72])]]); x.fill();
  x.save(); x.clip();
  for (let j=-6; j<=6; j++) line(x,Array.from({ length:21 },(_,i)=>[j/6.6*edge(i/20),-L*i/20]),w*.024,j%2 ? 'rgba(232,240,190,.2)' : 'rgba(20,36,12,.24)');
  for (let i=0; i<46; i++) blob(x,R.range(-.42,.42)*w,-L*R()**.5,w*R.range(.01,.03),h*R.range(.004,.016),0,css([122,88,48],1,.34));
  x.restore();
}

// Heather: a forked sprig. Tight scale leaves below, then bells crowded along every shoot.
function heatherSprig(x,R,w,h) {
  const k=w/256;
  const dress=(at,bare)=>{
    const n=at.length-1; atop(x,()=>line(x,at,17*k,'rgba(10,12,8,.42)')); line(x,at,3*k,css([98,72,52]));
    at.forEach(([u,v,a],i)=>{ for (const s of [-1,1]) {
      const t=i/n;
      if (t<bare || t>.96) { const e=a+s*R.range(.45,.9), l=k*R.range(7,11); line(x,[[u,v],[u+sin(e)*l,v-cos(e)*l]],2.6*k,css(mix([44,64,36],[114,128,72],R()))); continue; }
      const e=a+s*R.range(1.1,1.7), l=R.range(4,7)*k*lerp(1.1,.6,t), r=k*lerp(5.6,3.4,t), px=u+sin(e)*l, py=v-cos(e)*l, c=mix([110,60,110],[200,152,192],R()**1.2);
      blob(x,px,py,r*.72,r,e+s*.7,css(c)); blob(x,px+s*r*.2,py+r*.32,r*.3,r*.4,e+s*.7,css(c,1.26,.8));
    } });
  };
  const main=path(0,-h*.008,R.range(-.04,.04),h*.95,R.range(-.1,.1),round(h*.95/(6.5*k)));
  for (let i=0; i<11; i++) {
    const t=.17+.058*i, [u,v,a]=main[round(t*(main.length-1))], s=i&1 ? 1 : -1, len=w*.64*(1-.45*t)*R.range(.86,1.08);
    dress(path(u,v,a+s*R.range(.5,.74),len,-s*R.range(.1,.4),round(len/(6.5*k))),.26);
  }
  dress(main,.46);
}

// Sword fern: separate blades on a scaly rib. Each has a small ear at its foot that points up the frond.
function swordFrond(x,R,w,h) {
  const n=34, top=h*.975, gap=top/(n+1.2), p=gap*.42;
  for (let i=0; i<n; i++) for (const side of [-1,1]) {
    const t=(i+.5)/n, len=w*.475*sin(PI*(.1+.87*t))**.55*R.range(.95,1.03), up=-side, c=mix([42,74,36],[104,134,60],clamp(.15+.6*t+R.range(-.14,.16),0,1));
    x.save(); x.translate(0,-gap*(i+1.3+side*.12)); x.rotate(side*(1.38-.5*t*t+R.range(-.03,.03)));
    x.beginPath(); x.moveTo(-up*p*.6,0);
    x.bezierCurveTo(-up*p*.95,-len*.3,-up*p*.8,-len*.72,up*p*.35,-len);
    x.bezierCurveTo(up*p*.9,-len*.66,up*p*.85,-len*.3,up*p*.8,-len*.16);
    x.lineTo(up*p*1.5,-len*.1); x.lineTo(up*p*.9,0); x.closePath();
    x.fillStyle=ramp(x.createLinearGradient(-up*p,0,up*p,0),[[0,css(c,.76)],[.48,css(c,.94)],[.54,css(c,1.18)],[1,css(c,1.02)]]); x.fill();
    x.strokeStyle=css(c,.58,.42); x.lineWidth=max(.6,w*.005); x.beginPath();
    for (let j=1; j<8; j++) for (const q of [-1,1]) { const v=-len*j*.11; x.moveTo(0,v); x.lineTo(q*p*.66,v-len*.05); }
    x.stroke(); line(x,[[0,0],[up*p*.12,-len*.9]],w*.008,css(c,1.46,.85)); x.restore();
  }
  x.save(); x.translate(0,-top+gap*1.6); leaf(x,gap*1.6,gap*.8,[104,134,60],{ veins:3 }); x.restore();
  for (let i=0; i<10; i++) line(x,[[0,-top*i/10],[0,-top*(i+.95)/10]],w*.026*(1-i/12),css([134,110,62]));
  for (let i=0; i<46; i++) { const v=-top*R()**1.7*.3, s=R.sign(); line(x,[[0,v],[s*w*R.range(.014,.034),v-h*.006]],w*.007,css([116,76,42])); }
}

function ball(x,u,v,r,col,shine) { blob(x,u,v,r*1.12,r*1.12,0,css(col,.4)); blob(x,u,v,r,r,0,css(col)); blob(x,u-r*.28,v-r*.34,r*.36,r*.28,-.6,css(shine,1,.75)); }

// Berrybush: opposite leaves with three toothed lobes, as on a guelder rose, and fruit between them.
const LOBES=[[-2.3,.3],[-1.5,.56],[-.86,.82],[-.42,.58],[0,1],[.42,.58],[.86,.82],[1.5,.56],[2.3,.3]];
function lobedLeaf(x,r,col) {
  const at=(a,q)=>[sin(a)*q*r,-cos(a)*q*r];
  x.beginPath(); x.moveTo(0,0);
  for (let i=0; i<LOBES.length-1; i++) for (let j=0; j<3; j++) x.lineTo(...at(lerp(LOBES[i][0],LOBES[i+1][0],j/3),lerp(LOBES[i][1],LOBES[i+1][1],j/3)*(j===1 ? 1.08 : j ? .96 : 1)));
  x.lineTo(...at(2.3,.3)); x.closePath();
  x.fillStyle=ramp(x.createRadialGradient(0,0,0,0,0,r),[[0,css(col,1.2)],[.4,css(col,.86)],[1,css(col,1.08)]]); x.fill();
  for (const [a,q] of [LOBES[2],LOBES[4],LOBES[6]]) {
    const tip=at(a,q*.9); line(x,[[r*.03,r*.02],[tip[0]+r*.03,tip[1]+r*.02]],r*.07,css(col,.55,.4)); line(x,[[0,0],tip],r*.032,css(col,1.5,.85));
    for (const f of [.36,.56,.74]) for (const s of [-1,1]) line(x,[at(a,q*f),at(a+s*.2,q*(f+.16))],r*.018,css(col,1.4,.6));
  }
}
function guelderSpray(x,R,w,h) {
  const k=w/384, leaves=[], wood=[], fruit=[];
  const put=(u,v,a,r)=>{ const px=u+sin(a)*r*1.16, py=v-cos(a)*r*1.16; if (abs(px)<w*.485 && py>-h*.985 && py<-h*.015) leaves.push([R(),u,v,a,r]); };
  const shoot=(u,v,a,len,n,r,side)=>{
    for (let i=1; i<=n; i++) {
      const t=i/n, pu=u+sin(a)*len/n, pv=v-cos(a)*len/n; wood.push([[[u,v],[pu,pv]],(side ? 3 : 5.6)*k*(1.2-.7*t)]); u=pu; v=pv; a+=R.range(-.08,.08);
      if (!side && i<n) for (const s of [-1,1]) shoot(u,v,a+s*R.range(.74,1),w*lerp(.38,.16,t)*R.range(.86,1.1),2,r*.92,true);
      for (const s of [-1,1]) put(u,v,a+s*R.range(.76,1.25),r*R.range(.82,1.1)*(1-.22*t));
      if (side && i===1 && R()<.5) fruit.push([u,v]);
    }
    put(u,v,a,r);
  };
  shoot(0,-h*.01,R.range(-.04,.04),h*.76,4,w*.145,false);
  for (const [pts,r] of wood) line(x,pts,r,css([96,72,52]));
  leaves.sort((a,b)=>a[0]-b[0]).forEach(([,u,v,a,r],i)=>{
    const q=i/leaves.length, c=mix([48,76,36],[128,148,70],clamp(q*.7+R.range(-.15,.3),0,1)).map(e=>e*lerp(.78,1.1,q)); if (R()<.09) { c[0]*=1.34; c[2]*=.74; }
    x.save(); x.translate(u,v); x.rotate(a); line(x,[[0,0],[0,-r*.2]],3*k,css([140,88,64]));
    atop(x,()=>blob(x,0,-r*.62,r*.8,r*.7,0,'rgba(8,15,6,.42)')); x.translate(0,-r*.16); lobedLeaf(x,r,c); x.restore();
    if (i===floor(leaves.length*.62)) for (const [fu,fv] of fruit) for (let j=0; j<8; j++) { const e=j*2.4, l=k*(j ? R.range(9,17) : 0); ball(x,fu+sin(e)*l,fv+cos(e)*l+8*k,k*R.range(6,7.4),mix([146,26,24],[200,50,38],R()),[246,176,150]); }
  });
}

// Snow juniper: blunt plumes that all sweep forward, blue-green with a silver bloom.
function juniperSpray(x,R,w,h) {
  const k=w/384, cones=[];
  const plume=(u,v,a,len,bend,wide)=>{
    const n=max(5,round(len/(4.2*k))), at=path(u,v,a,len,bend,n);
    atop(x,()=>line(x,at,wide*2.1,'rgba(5,12,12,.46)')); line(x,at,wide*.7,css([24,42,38]));
    for (const [tone,share,width,open,long] of [[[38,64,58],.95,2.8,.95,1],[[62,94,82],.8,2.4,.76,1],[[100,130,116],.52,2,.55,.92],[[156,180,168],.26,1.6,.3,.7]]) {
      x.beginPath();
      at.forEach(([pu,pv,e],i)=>{ const t=i/n; for (const s of [-1,1]) { if (R()>share) continue; const b=e+s*open*R.range(.7,1.2)*(1-.4*t), l=wide*long*R.range(.75,1.15)*(1-.35*t*t); x.moveTo(pu,pv); x.lineTo(pu+sin(b)*l,pv-cos(b)*l); } });
      x.strokeStyle=css(tone); x.lineWidth=max(1,width*k); x.stroke();
    }
    return at;
  };
  const stem=path(0,-h*.01,0,h*.94,R.range(-.08,.08),40);
  line(x,stem.slice(0,22),6*k,css([104,78,58]));
  for (let i=0; i<15; i++) {
    const t=.07+.056*i, [u,v,a]=stem[round(t*40)], s=i&1 ? 1 : -1, len=w*.6*(1-.62*t)*R.range(.84,1.06), b=a+s*(.82-.26*t+R.range(-.07,.07)), bend=-s*R.range(.12,.5);
    const limb=path(u,v,b,len,bend,12);
    for (let j=0; j<4; j++) { const q=limb[3+j*2], e=j&1 ? 1 : -1; plume(q[0],q[1],q[2]+e*R.range(.5,.8),len*lerp(.42,.24,j/3),-e*.3,11*k); if (R()<.28) cones.push(q); }
    plume(u,v,b,len,bend,12.5*k);
  }
  plume(0,-h*.3,0,h*.65,0,12.5*k);
  for (const [u,v] of cones) ball(x,u+R.range(-8,8)*k,v+4*k,k*R.range(5.5,7),[84,104,140],[184,200,218]);
}

function petalShape(x,r,W,notch) {
  x.beginPath(); x.moveTo(0,0);
  x.bezierCurveTo(-W*.35,-r*.12,-W*1.15,-r*.42,-W*.95,-r*.76); x.bezierCurveTo(-W*.8,-r*1.02,-W*.25,-r*1.03,0,-r*(1-notch));
  x.bezierCurveTo(W*.25,-r*1.03,W*.8,-r*1.02,W*.95,-r*.76); x.bezierCurveTo(W*1.15,-r*.42,W*.35,-r*.12,0,0); x.closePath();
}
// One petal of the frost rose, warm at the heart and nearly white at the rim.
function rosePetal(x,R,w,h) {
  const r=h*.95, W=w*.43;
  petalShape(x,r,W,.05); x.fillStyle=ramp(x.createLinearGradient(0,0,0,-r),[[0,css([204,158,104])],[.16,css([196,96,124])],[.5,css([222,148,168])],[.84,css([238,206,214])],[1,css([240,238,244])]]); x.fill();
  x.save(); x.clip(); for (let i=-5; i<=5; i++) line(x,[[0,0],[i*W*.11,-r*.45],[i*W*.19,-r*R.range(.8,.94)]],w*.011,css([170,84,112],1,.24)); x.restore();
}
// A foxglove bell, unrolled. The seam runs along its upper side, and the long spotted lip is in the middle.
function bellSkin(x,R,w,h) {
  const rim=s=>.9+.075*smooth(.55,0,abs(s))-.035*abs(sin(s*PI*2.5));
  x.beginPath(); x.moveTo(-w*.6,h*.05); for (let i=0; i<=44; i++) { const s=lerp(-1.1,1.1,i/44); x.lineTo(s*w*.5,-h*rim(s)); } x.lineTo(w*.6,h*.05); x.closePath();
  x.fillStyle=ramp(x.createLinearGradient(0,0,0,-h),[[0,css([138,74,102])],[.18,css([166,78,128])],[.6,css([194,104,154])],[1,css([220,156,190])]]); x.fill();
  atop(x,()=>{
    for (let i=0; i<11; i++) line(x,[[(i/10-.5)*w,-h*.1],[(i/10-.5)*w,-h*.94]],w*.012,css([136,54,104],1,.22));
    x.save(); x.translate(0,-h*.78); x.scale(1,1.4); blob(x,0,0,w*.25,w*.25,0,ramp(x.createRadialGradient(0,0,0,0,0,w*.25),[[0,'rgba(246,230,234,.96)'],[.6,'rgba(242,216,226,.8)'],[1,'rgba(230,180,206,0)']])); x.restore();
    for (let i=0; i<15; i++) { const u=((i%3-1)*.095+R.range(-.03,.03))*w, v=-h*(.54+.027*i), r=w*R.range(.016,.028); blob(x,u,v,r*1.7,r*1.7,0,'rgba(250,238,240,.7)'); blob(x,u,v,r,r*1.15,0,css([92,26,58])); }
  });
  for (let i=0; i<5; i++) blob(x,((i+.5)/5-.5)*w,-h*.02,w*.085,h*.14,0,css([98,124,66],i&1 ? 1.08 : .92));
}
// Fireweed from the front. Petals reach into the corners of the cell, dark sepals show between them.
function fireFlower(x,R,w,h) {
  x.translate(0,-h*.5);
  for (let i=0; i<4; i++) { x.save(); x.rotate(i*PI/2); blob(x,0,-w*.25,w*.05,w*.22,0,css([118,42,80])); x.restore(); }
  for (let i=0; i<4; i++) {
    const r=w*(i===0 || i===3 ? .62 : .56), W=w*.2; x.save(); x.rotate((i+.5)*PI/2+R.range(-.07,.07)); petalShape(x,r,W,.1);
    x.fillStyle=ramp(x.createLinearGradient(0,0,0,-r),[[0,css([148,52,106])],[.4,css([188,78,142])],[1,css([216,124,174])]]); x.fill();
    for (const s of [-.5,0,.5]) line(x,[[0,-r*.1],[s*W,-r*.55],[s*W*1.2,-r*.88]],w*.012,css([132,40,96],1,.36)); x.restore();
  }
  for (let i=0; i<8; i++) { const a=i*TAU/8+R.range(-.2,.2), l=w*R.range(.15,.25), u=sin(a)*l, v=-cos(a)*l; line(x,[[0,0],[u,v]],w*.014,css([236,204,218])); blob(x,u,v,w*.026,w*.018,a,css([122,72,66])); }
  blob(x,0,0,w*.045,w*.045,0,css([238,230,214]));
}

function feltSkin(x,R,w,h) {
  const k=w/128, col=[96,60,35]; x.fillStyle=css(col); x.fillRect(-w,-h*1.1,w*2,h*1.2);
  for (let i=0; i<620; i++) { x.fillStyle=css(col,R.range(.56,1.55),.4); x.fillRect(R.range(-.52,.5)*w,-R()*h,k*R.range(1,3),k*R.range(2,7)); }
  x.fillStyle=ramp(x.createLinearGradient(0,0,0,-h),[[0,'rgba(24,14,8,.6)'],[.16,'rgba(24,14,8,0)'],[.86,'rgba(24,14,8,0)'],[1,'rgba(24,14,8,.5)']]); x.fillRect(-w,-h*1.1,w*2,h*1.2);
}
function berrySkin(x,w,h,col,shine) {
  x.fillStyle=ramp(x.createLinearGradient(0,0,0,-h),[[0,css(col,.62)],[.35,css(col,1.1)],[.76,css(col,.94)],[1,css(col,.42)]]); x.fillRect(-w,-h*1.1,w*2,h*1.2);
  blob(x,0,-h*.38,w*.2,h*.11,0,css(shine,1,.5));
}

// Painted once at load. solidMips() keeps the cover of every cell in its smaller copies and bleeds colour under the
// edges. To spread the load, a caller can paint this ahead of districtFlora() and leave it in tex.thickets.
export function paintThickets(size,seed,aniso=1) {
  const c=document.createElement('canvas'); c.width=c.height=size;
  const x=c.getContext('2d',{ willReadFrequently:true }), U=size/8, R=Rand(seed*103+29); x.lineCap=x.lineJoin='round';
  const cell=(name,fn)=>{ const [cx,cy,cw,ch]=CELLS[name]; x.save(); x.beginPath(); x.rect(cx*U,cy*U,cw*U,ch*U); x.clip(); x.translate((cx+cw/2)*U,(cy+ch)*U); fn(cw*U,ch*U); x.restore(); };
  for (const [name,paint] of Object.entries({ foxleaf:foxLeaf, roseleaf:roseLeaf, reed:reedBlade, heath:heatherSprig, sword:swordFrond, guelder:guelderSpray, juniper:juniperSpray, petal:rosePetal, bell:bellSkin, fire:fireFlower, felt:feltSkin })) cell(name,(w,h)=>paint(x,R,w,h));
  cell('willow',(w,h)=>leaf(x,h*.97,w*.76,[84,118,62],{ belly:.84, veins:11, rise:.1, rib:1.62 }));
  cell('haw',(w,h)=>berrySkin(x,w,h,[182,36,30],[250,186,160])); cell('sloe',(w,h)=>berrySkin(x,w,h,[88,108,146],[196,210,226]));
  cell('dye',(w,h)=>Object.values(DYES).forEach((col,i)=>{ x.fillStyle=css(col); x.fillRect(-w/2+i%3*w/3,-h+floor(i/3)*h/3,w/3+1,h/3+1); }));
  const data=new Uint8Array(x.getImageData(0,0,size,size).data.buffer), t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.mipmaps=solidMips(data,size,size,Object.values(CELLS).map(e=>e.map(v=>v/8)),round(CUT*255),{ bleed:true }); t.generateMipmaps=false; t.userData.covered=true;
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter;
  t.anisotropy=aniso; t.colorSpace=THREE.SRGBColorSpace; t.needsUpdate=true; t.name='valley-thickets';
  return t;
}

// ---- parts ----
// aFx carries flex, a number of the part's own, light and glow, as in the valley. A part keeps one number
// throughout, because distance takes it away as a whole.

// An arching strip of the sheet. Front faces are upper sides.
function ribbon(g,cell,{ x=0, y=0, z=0, yaw, L, W, p0, curl=0, pow=1.25, rows, fold=0, twist=0, flip=false, tone, root=0, flex=1, flexPow=1.4, shade=.3, light=1 }) {
  const dx=cos(yaw), dz=sin(yaw), base=g.count, st=L/rows, sides=fold ? [-1,0,1] : [-1,1], m=sides.length;
  let o=0, h=0;
  for (let r=0; r<=rows; r++) {
    const t=r/rows, p=p0-curl*t**pow, cp=cos(p), sp=sin(p), tw=twist*t, sx=-dz*cos(tw), sz=dx*cos(tw), sy=sin(tw), nx=-sp*dx, nz=-sp*dz;
    for (const s of sides) {
      const w=s*W*.5, f=s ? fold*W : 0, uv=sheet(cell,(flip ? 1-s : 1+s)/2,t), ax=nx+sx*s*.42, ay=cp*.9+.35, az=nz+sz*s*.42, l=hypot(ax,ay,az)||1;
      g.v(x+dx*o+sx*w+nx*f,y+h+sy*w+cp*f,z+dz*o+sz*w+nz*f, ax/l,ay/l,az/l, uv[0],uv[1], [lerp(root,flex,t**flexPow),tone,light*lerp(shade,1,smooth(0,.55,t)),0]);
    }
    const q=p0-curl*((r+.5)/rows)**pow; o+=cos(q)*st; h+=sin(q)*st; // from the middle of the step, so every tier is as tall
  }
  for (let r=0; r<rows; r++) for (let c=0; c<m-1; c++) { const a=base+r*m+c; g.tri(a,a+1,a+m); g.tri(a+1,a+m+1,a+m); }
}

// A stalk from just under the ground to H. It leans more the higher it gets.
const stalk=(H,{ x=0, z=0, yaw=0, lean=.05, joints=3 })=>Array.from({ length:joints+1 },(_,k)=>{ const t=k/joints, o=lean*H*t*t; return new V(x+cos(yaw)*o,H*t-.03*(1-t),z+sin(yaw)*o); });
const tube=(g,pts,r0,r1,ink,fx)=>sweep(g,pts,t=>lerp(r0,r1,t),3,dyed(ink),t=>[fx(t)]);
const heading=(out,yaw,pitch)=>out.set(cos(yaw)*cos(pitch),sin(pitch),sin(yaw)*cos(pitch));

const A=new V(), N=new V(), B=new V(), D=new V(), S=new V(), M=new V(), DOWN=new V(0,-1,0);
// A looks along d. N and B span the plane across it, and N x B = A.
function frame(d) { A.copy(d).normalize(); N.set(0,1,0); if (abs(A.y)>.9) N.set(1,0,0); N.addScaledVector(A,-N.dot(A)).normalize(); B.crossVectors(A,N); }

// A closed drop that hangs from p along d: a bud, a pod, a berry. 2n triangles, round by its normals.
function drop(g,p,d,L,r,n,uv,fx) {
  frame(d); const b=g.count, put=(o,q,x,y,z,s,t)=>{ const e=uv(s,t); g.v(p.x+A.x*o+x*q,p.y+A.y*o+y*q,p.z+A.z*o+z*q, x,y,z, e[0],e[1], fx); };
  put(0,0,-A.x,-A.y,-A.z,.5,0); put(L,0,A.x,A.y,A.z,.5,1);
  for (let j=0; j<n; j++) { const a=j/n*TAU, c=cos(a), s=sin(a); put(L*.5,r,N.x*c+B.x*s,N.y*c+B.y*s,N.z*c+B.z*s,abs(2*j/n-1),.5); }
  for (let j=0; j<n; j++) { const q=b+2+j, e=b+2+(j+1)%n; g.tri(b,e,q); g.tri(q,e,b+1); }
}

// A whole painted flower turned towards d, with its middle drawn back.
function flower(g,cell,c,d,size,fx) {
  frame(d); const b=g.count;
  for (const [s,t] of [[.5,.5],[0,0],[1,0],[1,1],[0,1]]) {
    const u=(s-.5)*2*size, v=(t-.5)*2*size, f=s===.5 ? 0 : size*.32, uv=sheet(cell,s,t), nx=A.x, ny=A.y+.3, nz=A.z, l=hypot(nx,ny,nz);
    g.v(c.x+N.x*u+B.x*v+A.x*f,c.y+N.y*u+B.y*v+A.y*f,c.z+N.z*u+B.z*v+A.z*f, nx/l,ny/l,nz/l, uv[0],uv[1], fx);
  }
  for (let k=0; k<4; k++) g.tri(b,b+1+k,b+1+(k+1)%4);
}

// A ring of cupped petals about d. Each lies with one edge over its neighbour. from and to are their pitch above the
// plane of the flower. They stay a little shaded towards the heart, and there snow (habitat.js) leaves them their colour.
function corolla(g,c,d,size,{ petals, rows, spin, from, to, tone, flex }) {
  frame(d);
  for (let j=0; j<petals; j++) {
    const a=spin+j/petals*TAU, b=g.count; D.copy(N).multiplyScalar(cos(a)).addScaledVector(B,sin(a)); S.crossVectors(D,A);
    let o=size*.05, h=0;
    for (let r=0; r<=rows; r++) {
      const t=r/rows, p=lerp(from,to,t), q=lerp(from,to,(r+.5)/rows); M.copy(A).multiplyScalar(cos(p)).addScaledVector(D,-sin(p));
      const nx=M.x*.8+D.x*.25, ny=M.y*.8+D.y*.25+.2, nz=M.z*.8+D.z*.25, l=hypot(nx,ny,nz)||1;
      for (const s of [-1,1]) {
        const w=s*size*.57, e=w*.17, uv=sheet('petal',(s+1)/2,t);
        g.v(c.x+D.x*o+A.x*h+S.x*w+M.x*e,c.y+D.y*o+A.y*h+S.y*w+M.y*e,c.z+D.z*o+A.z*h+S.z*w+M.z*e, nx/l,ny/l,nz/l, uv[0],uv[1], [flex,tone,lerp(.36,.62,t),0]);
      }
      o+=cos(q)*size/rows; h+=sin(q)*size/rows;
    }
    for (let r=0; r<rows; r++) { const q=b+r*2; g.tri(q,q+1,q+2); g.tri(q+1,q+3,q+2); }
  }
}

// ---- species ----
// Spires hung with bells on the side that faces the light, over a ruff of soft leaves.
function foxglove(R,{ spires, leaves, rows, joints, sides, barrel, buds, cauline }) {
  const g=new Geo({ aFx:4 }), p=new V(), d=new V();
  for (let i=0; i<leaves; i++) {
    const L=R.range(.27,.4)*(i>leaves*.7 ? .72 : 1);
    ribbon(g,'foxleaf',{ yaw:i*2.4+R.range(-.3,.3), L, W:L*.44, p0:R.range(.7,1.25), curl:R.range(.9,1.6), rows, fold:.07, twist:R.range(-.25,.25), tone:R(), flex:.35, shade:.36 });
  }
  spires.forEach(([H,bells],i)=>{
    const turn=R()*TAU, off=i ? R.range(.09,.14) : .015, face=turn+R.range(-.8,.8), tone=R(), sway=t=>.85*t**1.7;
    const pts=stalk(H,{ x:cos(turn)*off, z:sin(turn)*off, yaw:turn, lean:R.range(.02,.07), joints });
    tube(g,pts,.0075,.0026,'moss',t=>[sway(t),tone,.36+.5*t,0]);
    for (let k=0; k<cauline; k++) {
      const q=k/max(1,cauline-1), t=lerp(.12,.36,q), L=lerp(.2,.11,q); along(pts,t,p);
      ribbon(g,'foxleaf',{ x:p.x, y:p.y, z:p.z, yaw:turn+k*2.4, L, W:L*.42, p0:R.range(.5,.9), curl:R.range(.6,1.1), rows:max(1,rows-1), fold:.06, tone:R(), root:sway(t), flex:sway(t)+.15, shade:.6, light:.88 });
    }
    for (let k=0; k<bells; k++) {
      const q=k/(bells-1), t=lerp(.4,.94,q**.94), s=lerp(1,.52,q), yaw=face+[-.95,.15,.95,-.3][k%4]+R.range(-.18,.18), L=.06*s, r=.0185*s, f=sway(t), own=R(), light=R.range(.82,1);
      along(pts,t,p); p.x+=cos(yaw)*.006; p.z+=sin(yaw)*.006; heading(d,yaw,lerp(-.72,-.3,q)+R.range(-.1,.1));
      sweep(g,Array.from({ length:barrel+1 },(_,j)=>p.clone().addScaledVector(d,L*j/barrel)),(e,a)=>r*(.36+.64*smooth(0,.62,e)+.14*smooth(.7,1,e))*(1-.14*e*cos(a)),sides,(e,u)=>sheet('bell',u,e),e=>[[f+.06*e,own,light,0]]);
    }
    for (let k=0; k<buds; k++) {
      const q=(k+.5)/buds, t=lerp(.945,1,q), L=lerp(.027,.013,q); along(pts,t,p);
      drop(g,p,heading(d,face+k*2.4,lerp(-.2,.8,q)),L,L*.3,3,dyed(q<.6 ? 'blush' : 'sepal'),[sway(t),tone,.95,0]);
    }
  });
  return g.build();
}

// Red stems with narrow leaves in a spiral. Pods, open flowers and hanging buds follow each other up to a tapering tip.
function fireweed(R,{ stems, joints, leaves, rows, flowers, buds, pods, wide }) {
  const g=new Geo({ aFx:4 }), p=new V(), d=new V(), sway=t=>.9*t**1.6;
  for (let i=0; i<stems; i++) {
    const H=[1,.86,.93,.78][i], turn=i*2.4+R.range(-.4,.4), off=i ? R.range(.07,.13) : .02, tone=R(), pts=stalk(H,{ x:cos(turn)*off, z:sin(turn)*off, yaw:turn, lean:R.range(.03,.1), joints });
    tube(g,pts,.0052*wide,.0018*wide,'wine',t=>[sway(t),tone,.36+.6*t,0]);
    for (let k=0; k<leaves; k++) {
      const q=k/leaves, t=lerp(.08,.6,(k+R()*.8)/leaves), L=.155*sin(PI*lerp(.28,.8,q))*R.range(.88,1.12); along(pts,t,p);
      ribbon(g,'willow',{ x:p.x, y:p.y, z:p.z, yaw:turn+k*2.4+R.range(-.3,.3), L, W:L*.26*wide, p0:R.range(.4,.85), curl:R.range(.5,1.1), rows, twist:R.range(-.3,.3), tone:R(), root:sway(t), flex:sway(t)+.16, flexPow:1, shade:.62, light:lerp(.55,1,q) });
    }
    for (let k=0; k<pods; k++) { const t=lerp(.51,.6,(k+.5)/pods); along(pts,t,p); drop(g,p,heading(d,turn+k*2.4+.8,R.range(.7,1)),.06,.0021,3,dyed('wine'),[sway(t),tone,.9,0]); }
    for (let k=0; k<flowers; k++) {
      const q=k/(flowers-1), t=lerp(.6,.85,q); along(pts,t,p); heading(d,turn+k*2.4+R.range(-.25,.25),R.range(.2,.5)); p.addScaledVector(d,.012);
      flower(g,'fire',p,d,lerp(.028,.018,q),[sway(t),R(),1,0]);
    }
    for (let k=0; k<buds; k++) {
      const q=k/max(1,buds-1), t=lerp(.87,.99,q), L=lerp(.028,.014,q); along(pts,t,p); heading(d,turn+k*2.4,lerp(-.5,1.2,q)); p.addScaledVector(d,.006);
      drop(g,p,d,L,L*.19*wide,3,dyed('bud'),[sway(t),tone,1,0]);
    }
  }
  return g.build();
}

// Tall blades that turn in the light, a few of them bent over, and brown felt heads each with a dry spike above.
const HEAD=[[0,.3],[.07,.86],[.5,1],[.93,.86],[1,.3]];
function cattail(R,{ blades, rows, fold, heads, joints, sides, wide }) {
  const g=new Geo({ aFx:4 });
  for (let i=0; i<blades; i++) {
    const a=i*2.4+R.range(-.4,.4), q=sqrt(R())*.065, bent=i%4===2, L=R.range(1.24,1.62)*(i%5===4 ? .7 : 1);
    ribbon(g,'reed',{ x:cos(a)*q, y:-.05, z:sin(a)*q, yaw:a, L, W:.028*wide*R.range(.82,1.15), p0:R.range(1.4,1.54), curl:bent ? R.range(1.9,2.4) : R.range(.15,.6), pow:2.2, rows, fold, twist:R.range(-.9,.9), tone:R(), flexPow:1.8, shade:.34 });
  }
  for (let i=0; i<heads; i++) {
    const H=[1.6,1.42,1.51,1.3][i], turn=i*2.4+1+R.range(-.4,.4), off=R.range(.025,.06), tone=R(), sway=t=>.8*t**1.9, on=u=>lerp(.82,.975,u);
    const pts=stalk(H*.9,{ x:cos(turn)*off, z:sin(turn)*off, yaw:turn, lean:R.range(.02,.055), joints }), knob=t=>HEAD[round(t*4)];
    tube(g,pts,.0052*wide,.0036*wide,'moss',t=>[sway(t),tone,.34+.6*t,0]);
    sweep(g,HEAD.map(([u])=>along(pts,on(u),new V())),t=>.0155*(wide+1)/2*knob(t)[1],sides,(t,u)=>sheet('felt',u,knob(t)[0]),t=>[[sway(on(knob(t)[0])),tone,1,0]]);
    drop(g,pts[joints],new V().subVectors(pts[joints],pts[joints-1]),H*.1,.0036*wide,3,dyed('straw'),[.8,tone,1,0]);
  }
  return g.build();
}

// A cushion of sprigs. The outer ones start low and turn up at their ends.
function heather(R,{ sprigs, rows, fold }) {
  const g=new Geo({ aFx:4 });
  for (let i=0; i<sprigs; i++) {
    const q=sqrt((i+.5)/sprigs), yaw=i*2.4+R.range(-.4,.4), L=lerp(.51,.4,q)*R.range(.86,1.04);
    ribbon(g,'heath',{ x:cos(yaw)*q*.075, y:-.02, z:sin(yaw)*q*.075, yaw, L, W:L*.5, p0:lerp(1.52,.68,q)+R.range(-.12,.12), curl:lerp(.15,-.42,q), rows, fold, twist:R.range(-.6,.6), flip:R()<.5, tone:R(), flex:.6, shade:.34, light:lerp(1,.86,q) });
  }
  return g.build();
}

// Low red canes that bow outward, each with one wide double flower turned up to whoever stands over it.
function frostrose(R,{ canes, joints, sprouts, ruff, rows, fold, petalRows, inner, sides, buds }) {
  const g=new Geo({ aFx:4 }), p=new V(), d=new V(), sway=t=>.5*t*t;
  const frond=(yaw,L,o)=>ribbon(g,'roseleaf',{ yaw, L, W:L*.56, curl:R.range(.4,1), rows, fold, twist:R.range(-.3,.3), tone:R(), ...o });
  for (let i=0; i<ruff; i++) frond(i*2.4+R.range(-.3,.3),R.range(.15,.21),{ p0:R.range(.5,1.1), flex:.25, shade:.4 });
  for (let i=0; i<canes; i++) {
    const yaw=(i/canes)*TAU+R.range(-.35,.35), H=R.range(.29,.4), out=R.range(.11,.24), tone=R(), bloom=R(), spin=R()*TAU, size=R.range(.044,.053);
    const pts=Array.from({ length:joints+1 },(_,k)=>{ const t=k/joints, o=out*t**1.2+.015; return new V(cos(yaw)*o,H*sin(t*1.4)/sin(1.4)-.02*(1-t),sin(yaw)*o); });
    tube(g,pts,.0044,.0024,'wine',t=>[sway(t),tone,.36+.5*t,0]);
    for (let k=0; k<sprouts; k++) {
      const t=lerp(.3,.86,k/max(1,sprouts-1)); along(pts,t,p);
      frond(yaw+(k&1 ? 1 : -1)*R.range(.7,1.5),R.range(.12,.17),{ x:p.x, y:p.y, z:p.z, p0:R.range(.1,.65), root:sway(t), flex:sway(t)+.14, shade:.62, light:lerp(.7,1,t) });
    }
    p.copy(pts[joints]); heading(d,yaw+R.range(-.5,.5),R.range(.55,.85));
    corolla(g,p,d,size,{ petals:5, rows:petalRows, spin, from:.72, to:.12, tone:bloom, flex:.52 });
    corolla(g,p,d,size*.7,{ petals:inner, rows:1, spin:spin+.6, from:1.12, to:.8, tone:bloom, flex:.52 });
    drop(g,p,d,size*.42,size*.17,sides,dyed('gold'),[.52,bloom,.66,0]);
    if (i<buds) { along(pts,.66,p); drop(g,p,heading(d,yaw+(i&1 ? 1.1 : -1.1),1),.046,.0105,3,dyed('blush'),[sway(.66),tone,.6,0]); }
  }
  return g.build();
}

// A tall vase of narrow fronds, steep in the middle and arching at the rim, with new ones still rolled up at its heart.
function swordfern(R,{ fronds, rows, coils, turns }) {
  const g=new Geo({ aFx:4 });
  for (let i=0; i<fronds; i++) {
    const heart=i%4===3, yaw=(i/fronds)*TAU+R.range(-.2,.2), L=heart ? R.range(1.16,1.32) : R.range(1.3,1.54), off=heart ? .02 : .05;
    ribbon(g,'sword',{ x:cos(yaw)*off, y:-.02, z:sin(yaw)*off, yaw, L, W:L*.17, p0:heart ? 1.5 : R.range(1.28,1.45), curl:heart ? .5 : R.range(.95,1.5), pow:2.1, rows, fold:-.09, twist:R.range(-.3,.3), flip:R()<.5, tone:R(), shade:.28 });
  }
  for (let k=0; k<coils; k++) {
    const H=R.range(.3,.52), yaw=R()*TAU, x=cos(yaw)*.05, z=sin(yaw)*.05, tone=R(), pts=[]; let o=0, y=-.03, p=1.5, st=H/2;
    const mark=()=>pts.push(new V(x+cos(yaw)*o,y,z+sin(yaw)*o)), move=()=>{ o+=cos(p)*st; y+=sin(p)*st; mark(); };
    mark(); move(); move(); st=.18/turns;
    for (let i=0; i<turns; i++) { p-=TAU*1.15/turns; move(); st*=lerp(.76,.88,turns/10); }
    tube(g,pts,.0068,.0044,'scale',t=>[.3*t*t,tone,.45+.45*t,0]);
  }
  return g.build();
}

// Several stems from one root. Tiers of lobed leaves, and red clusters that hang beneath the upper ones.
function berrybush(R,{ stems, joints, sprays, rows, fold, clusters, berries, sides, arch }) {
  const g=new Geo({ aFx:4 }), p=new V(), q=new V(), hang=[], sway=t=>.55*t*t;
  for (let i=0; i<stems; i++) {
    const mid=i<stems*.3, yaw=i*2.4+R.range(-.35,.35), H=mid ? R.range(.98,1.07) : R.range(.76,.96), pts=stalk(H,{ x:cos(yaw)*.035, z:sin(yaw)*.035, yaw, lean:mid ? R.range(.05,.16) : R.range(.26,.44), joints });
    // Thin outer canes reach across the way. Bow at the elbow with the
    // weight of the fruit, leaving the foot planted when pushed aside.
    if (arch && !mid) for (let k=1;k<=joints;k++) {
      const t=k/joints, spread=t*t*.33;
      pts[k].x+=cos(yaw)*spread;
      pts[k].z+=sin(yaw)*spread;
      pts[k].y+=.19*sin(t*PI)-.12*t*t;
    }
    tube(g,pts,H*.0118,H*.0036,'bark',t=>[sway(t),.4,.3+.45*t,0]);
    for (let k=0; k<sprays; k++) {
      const t=lerp(.34,1,k/(sprays-1)), top=k===sprays-1, e=yaw+(top ? R.range(-.4,.4) : (k&1 ? 1 : -1)*R.range(.6,1.5)), L=lerp(.52,.37,t)*R.range(.9,1.1), p0=top ? R.range(.7,1.1) : R.range(.05,.5); along(pts,t,p);
      ribbon(g,'guelder',{ x:p.x, y:p.y, z:p.z, yaw:e, L, W:L*R.range(.92,1.04), p0, curl:R.range(.4,.85), rows, fold, twist:R.range(-.35,.35), flip:R()<.5, tone:R(), root:sway(t), flex:sway(t)+.34, flexPow:1.1, shade:.5, light:lerp(.66,1,t) });
      if (t>.5) hang.push([p.x+cos(e)*cos(p0)*L*.42,p.y+sin(p0)*L*.42-.02,p.z+sin(e)*cos(p0)*L*.42,sway(t)+.12]);
    }
  }
  for (let k=0; k<clusters; k++) {
    const [x,y,z,flex]=hang[floor((k+.5)*hang.length/clusters)], fx=[flex,R(),.96,0]; drop(g,p.set(x,y,z),DOWN,.055,.0022,3,dyed('wine'),fx);
    for (let j=0; j<berries; j++) { const a=j*2.4+k, o=j ? R.range(.016,.025) : 0; drop(g,q.set(x+cos(a)*o,y-(j ? R.range(.036,.05) : .056),z+sin(a)*o),DOWN,.0205,.0104,sides,skin('haw'),fx); }
  }
  return g.build();
}

// Wide and low. Limbs leave the root at every pitch from upright to nearly flat, and their plumes nod at the end.
function snowjuniper(R,{ limbs, rows, forks, sticks, cones, sides }) {
  const g=new Geo({ aFx:4 }), p=new V();
  for (let i=0; i<limbs; i++) {
    const q=(i+.5)/limbs, yaw=i*2.4+R.range(-.3,.3), L=lerp(.8,.62,q)*R.range(.9,1.06), p0=lerp(1.38,.4,q**.8)+R.range(-.1,.1), light=lerp(1,.84,q), dx=cos(yaw)*cos(p0), dy=sin(p0), dz=sin(yaw)*cos(p0);
    const spot=u=>p.set(dx*L*u,dy*L*u+.01,dz*L*u), bend=u=>.6*u**1.4;
    ribbon(g,'juniper',{ yaw, L, W:L*.78, p0, curl:R.range(.25,.6), pow:1.7, rows, fold:-.12, twist:R.range(-.4,.4), flip:R()<.5, tone:R(), flex:.6, shade:.24, light });
    for (let k=0; k<forks; k++) {
      const u=R.range(.28,.55), l=L*R.range(.5,.62); spot(u);
      ribbon(g,'juniper',{ x:p.x, y:p.y, z:p.z, yaw:yaw+(k&1 ? 1 : -1)*R.range(.7,1.15), L:l, W:l*.82, p0:p0*.8+R.range(-.1,.25), curl:R.range(.1,.4), rows:max(1,rows-1), fold:-.12, flip:R()<.5, tone:R(), root:bend(u), flex:.62, shade:.42, light });
    }
    if (i<sticks) tube(g,[0,.3,.6].map(u=>spot(u).clone()),.011,.004,'bark',t=>[bend(t*.6),.4,.26+.3*t,0]);
    if (i>=limbs-cones) { const u=R.range(.5,.8), s=yaw+PI/2, o=R.range(-.05,.05); spot(u); p.x+=cos(s)*o; p.z+=sin(s)*o; p.y+=.012; drop(g,p,DOWN,.0185,.0098,sides,skin('sloe'),[bend(u),R(),1,0]); }
  }
  return g.build();
}

// Woody canes arc out over the lip (+X) before hanging in front of the rock.
// The shorter sprays grow back toward the light from the same knot at the rim.
function cragvine(R,canes,sprays,rows,spreading) {
  const g=new Geo({aFx:4}), p=new V();
  for (let i=0;i<canes;i++) {
    const side=(i%2 ? 1 : -1)*(.035+.088*i)*(spreading ? 1.4 : .84);
    const reach=R.range(.4,.55), drop=(i ? R.range(.35,1.13) : 1.18)*(spreading ? .74 : 1);
    const bend=R.range(-.17,.17), lift=R.range(.1,.27);
    const pts=[new V(0,-.09,0),new V(.11,.15,side*.33),new V(reach*.7,lift,side*.72),
      new V(reach,-.04,side),new V(reach+.03,-.39*drop,side*1.04+bend),
      new V(reach-.04,-.73*drop,side*1.2+bend*.8),new V(reach+.02,-drop,side*1.16+bend*.54)];
    // Keep a cane and its leaves together through the distance fade.
    const sway=t=>.39*t*t, tone=R();
    tube(g,pts,.015,.003,'bark',t=>[sway(t),tone,.36+.33*t,0]);
    for (let j=0;j<sprays;j++) {
      const t=lerp(.16,.98,(j+R.range(-.12,.12))/(sprays-1)), L=R.range(.49,.67)*(1-.32*t), up=t<.36;
      along(pts,t,p);
      ribbon(g,spreading ? 'juniper' : 'guelder',{x:p.x,y:p.y,z:p.z,yaw:(j%2 ? -1 : 1)*R.range(.39,1.56),
        L,W:L,p0:up ? R.range(.4,1.33) : R.range(-1.11,-.05),curl:R.range(.39,.92),
        rows,fold:rows>1 ? -.09 : 0,twist:R.range(-.65,.65),flip:R()<.5,tone,root:sway(t),
        flex:sway(t)+.21,shade:.38,light:up ? 1 : R.range(.68,.92)});
    }
  }
  return g.build();
}

// One flush, from a spreading, wavy cap to the small buttons coming up beside it.
// The cap closes at its centre, then doubles back under the rim to meet the stem.
function woodcaps(R,count,cols) {
  const g=new Geo({aFx:4,aCol:3}), uv=()=>[0,0];
  const profile=[[0,1],[.44,.95],[.81,.69],[1,.26],[.94,.13],[.72,.14],[.16,.27]];
  const colours=[[.16,.043,.018],[.28,.074,.022],[.43,.14,.037],[.56,.26,.09],[.65,.45,.26],[.38,.25,.13],[.19,.12,.064]];
  for (let k=0;k<count;k++) {
    const age=1-k/count, a=k*2.39+R.range(-.22,.22), dx=cos(a), dz=sin(a);
    const r=.014+.036*age, h=.04+.05*age, d=k ? R.range(.063,.093) : 0;
    const phase=R()*TAU, honey=R.range(.84,1.42), tone=R();
    const stem=[0,.4,.7,1].map(t=>{
      const w=d*(1+.29*t*t), bend=.008*sin(PI*t);
      return new V(dx*w-dz*bend,lerp(-.025,h+.32*r,t),dz*w+dx*bend);
    });
    sweep(g,stem,t=>r*(.18+.16*(1-t)**2),5,uv,(t,b)=>[[0,tone,.28+.52*t+.08*cos(3*b),0],[.59,.48,.32]]);
    const tip=stem[3], p=new Float32Array(profile.length*cols*3);
    profile.forEach(([q,y],i)=>{
      for (let j=0;j<cols;j++) {
        const b=TAU*j/cols, o=(i*cols+j)*3, wave=sin(3*b+phase)+.35*sin(5*b);
        const spread=r*q*(1+.065*wave*age), tilt=.19*cos(b-a)+.092*wave*q*age;
        p[o]=tip.x+cos(b)*spread;
        p[o+1]=h+r*(y*(1.12-.63*age)-q*tilt);
        p[o+2]=tip.z+sin(b)*spread*.91;
      }
    });
    g.surface(profile.length,cols,p,true,uv,(i,j)=>{
      const [red,green,blue]=colours[i], light=(i>4?.56:1)+.09*sin(TAU*j/cols*3+phase);
      return [[0,tone,light,0],[red,green*honey,blue*honey]];
    });
  }
  return g.build();
}

// The same record as growFlora(): name -> { reach, cell, cast, variants }.
export function districtFlora({ Q, seed, mats, tex }) {
  const high=Q.name==='high', phone=Q.name==='phone', n=(h,l,p)=>high?h:phone?p:l, far=n(1.35,1,.74), wide=phone?1.5:1, out={};
  // Kept with the other sheets, so that whoever disposes of those takes this one along. Without a page to paint on,
  // as in a test, the models are still complete and wear the wild sheet.
  const map=tex.thickets ||= typeof document==='undefined' ? tex.wild : paintThickets(phone?512:1024,seed,min(Q.aniso||1,4));
  const R=k=>Rand(seed*107+k*23), fade=(a,b,c)=>[a*far,b*far,c*far], warm=[1.5,1.34,.52], petal=[1.3,1.14,.88];
  const cloth=(base,o)=>kin(base,{ map, alphaTest:CUT, ...o });
  const add=(name,reach,cell,material,geometry,cast=false)=>{ out[name]={ reach:reach*far, cell, cast:cast&&!phone, variants:[{ geometry, material }] }; };

  const spire=cloth(mats.leaf,{ fade:fade(23,31,6), wind:[.055,1.05,.012,.002], field:.6, tintA:[.84,.93,.88], tintB:[1.14,1.06,.92], trans:[...petal,1.9], amb:1.24, gloss:.012 });
  add('foxglove',31,18,spire,foxglove(R(1),{ spires:n([[1.18,18],[.94,12]],[[1.18,17],[.94,11]],[[1.18,12],[.94,8]]), leaves:n(9,7,5), rows:n(3,2,1), joints:n(5,4,2), sides:n(4,4,3), barrel:n(2,1,1), buds:n(5,4,2), cauline:n(3,3,2) }),true);
  add('fireweed',31,18,spire,fireweed(R(2),{ stems:n(4,3,3), joints:n(4,3,2), leaves:n(14,11,7), rows:n(2,2,1), flowers:n(11,9,6), buds:n(7,5,3), pods:n(3,2,0), wide }),true);

  const reed=cloth(mats.leaf,{ fade:fade(26,34,6), wind:[.075,.95,.01,.003], field:.75, tintA:[.8,.92,.8], tintB:[1.2,1.1,.8], trans:[...warm,2.1], amb:1.2, gloss:.03 });
  add('cattail',34,18,reed,cattail(R(3),{ blades:n(15,10,7), rows:n(5,4,3), fold:n(.12,0,0), heads:n(4,3,2), joints:n(4,3,2), sides:n(8,6,4), wide }),true);

  const cushion=cloth(mats.leaf,{ fade:fade(20,27,5), wind:[.02,1.5,.008,.003], field:.4, tintA:[.86,.92,.92], tintB:[1.14,1.06,.94], trans:[...petal,1.6], amb:1.22, gloss:.012 });
  add('heather',27,16,cushion,heather(R(4),{ sprigs:n(28,20,16), rows:n(3,2,2), fold:n(-.07,-.07,0) }));
  add('frostrose',27,18,cushion,frostrose(R(5),{ canes:n(6,5,4), joints:n(4,3,2), sprouts:n(3,3,2), ruff:n(6,5,4), rows:n(2,1,1), fold:n(.08,.08,0), petalRows:n(2,2,1), inner:n(5,4,3), sides:n(4,4,3), buds:n(4,3,2) }));

  const plume=cloth(mats.pinna,{ fade:fade(24,32,6), wind:[.05,.85,.04,.002], field:Q.fullWorld ? 1.24 : undefined, tintA:[.76,.9,.8], tintB:[1.2,1.1,.8], trans:[...warm,2.3], amb:1.14, gloss:.028 });
  add('swordfern',32,16,plume,swordfern(R(6),{ fronds:n(16,12,9), rows:n(6,4,3), coils:n(3,2,1), turns:n(9,6,5) }),true);

  const bush=cloth(mats.leaf,{ fade:fade(28,37,7), wind:[.05,.9,.022,.006], field:Q.fullWorld ? 1.18 : .45, tintA:[.8,.92,.82], tintB:[1.2,1.08,.84], trans:[...warm,2.3], amb:1.26, gloss:.022 });
  add('berrybush',37,20,bush,berrybush(R(7),{ stems:n(6,5,4), joints:n(4,3,2), sprays:n(5,4,4), rows:2, fold:n(-.055,-.055,0), clusters:n(8,6,4), berries:n(5,5,4), sides:n(4,3,3), arch:Q.fullWorld }),true);

  const evergreen=cloth(mats.leaf,{ fade:fade(26,34,6), wind:[.024,.8,.01,.002], dodge:[.3,1.2], field:.3, tintA:[.78,.88,.92], tintB:[1.1,1.06,.94], trans:[.95,1,.66,1.1], amb:1.2, gloss:.012 });
  add('snowjuniper',34,18,evergreen,snowjuniper(R(8),{ limbs:n(16,12,9), rows:n(3,2,2), forks:n(2,2,1), sticks:n(6,5,3), cones:n(12,8,4), sides:n(4,3,3) }));
  add('mushrooms',17,12,mats.solid,woodcaps(R(9),n(4,3,3),n(13,9,7)));
  const vine=cloth(mats.leaf,{wind:[.045,.92,.017,.007],field:0,tintA:[.53,.73,.68],tintB:[1.6,1.18,.56],trans:[...warm,2.1],amb:1.23,gloss:.019});
  const cascade=(k,wide)=>cragvine(R(k),n(5,4,4),n(10,9,8),n(3,2,1),wide);
  add('cragvine',43,18,vine,cascade(10,false),true);
  out.cragvine.variants.push({geometry:cascade(11,true),material:vine,evergreen:true});
  return out;
}
