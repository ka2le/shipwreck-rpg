// The fittings of the Full world's screen: blackened iron, worn gold and a cut ruby.
const {PI,sin,cos,min,max,abs,pow}=Math, TAU=2*PI;

const shape=(...p)=>c=>{ c.beginPath(); p.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath(); c.fill(); };
const trace=(width,p,shut=true)=>c=>{ c.lineWidth=width; c.beginPath(); p.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y)); if(shut) c.closePath(); c.stroke(); };
const disc=(x,y,r)=>c=>{ c.beginPath(); c.arc(x,y,r,0,TAU); c.fill(); };
const ring=(x,y,r,width)=>c=>{ c.lineWidth=width; c.beginPath(); c.arc(x,y,r,0,TAU); c.stroke(); };
const all=(...draw)=>c=>draw.forEach(d=>d(c));
const lozenge=(x,y,a,b)=>shape([x-a,y],[x,y-b],[x+a,y],[x,y+b]);
const mirror=(draw,{x,y})=>c=>{ draw(c); c.save(); if(x!==undefined) { c.translate(2*x,0); c.scale(-1,1); } if(y!==undefined) { c.translate(0,2*y); c.scale(1,-1); } draw(c); c.restore(); };
// A thorn: a bent spine, thick near its root and drawn out to a point.
const thorn=(from,bend,to,width)=>c=>{
  const left=[], right=[], n=40;
  for(let i=0;i<=n;i++) {
    const t=i/n, u=1-t, at=q=>u*u*from[q]+2*u*t*bend[q]+t*t*to[q], go=q=>2*u*(bend[q]-from[q])+2*t*(to[q]-bend[q]);
    const dx=go(0), dy=go(1), l=Math.hypot(dx,dy) || 1, r=width/2*pow(u,.85)*min(1,.45+t*5);
    left.push([at(0)-dy/l*r,at(1)+dx/l*r]); right.unshift([at(0)+dy/l*r,at(1)-dx/l*r]);
  }
  shape(...left,...right)(c);
};
const star=(x,y,points,far,near,turn=-PI/2)=>shape(...Array.from({length:points*2},(_,i)=>{ const r=i%2 ? near : far, a=turn+i*PI/points; return [x+r*cos(a),y+r*sin(a)]; }));

// Flat faces round a table, as a stone is cut.
const cut=(x0,y0,r,{sides=8,table=.5,rise=9,sx=1,sy=1}={})=>(x,y)=>{
  let h=rise;
  const u=(x-x0)/sx, v=(y-y0)/sy;
  for(let i=0;i<sides;i++) { const a=(i+.5)*TAU/sides, d=u*cos(a)+v*sin(a); h=min(h,(r-d)/(r*(1-table))*rise); }
  for(let i=0;i<sides;i++) { const a=i*TAU/sides, d=u*cos(a)+v*sin(a); h=min(h,(r*1.045-d)/(r*(1-table)*.8)*rise*.86); }
  return max(0,h);
};
const many=(n,f)=>all(...Array.from({length:n},(_,i)=>f(i)));

// The gauge. Its trough is left open for the blood behind it, and the stone comes on its own so that it can beat.
const bar=[[70,47],[502,47],[521,56],[551,75],[521,94],[502,103],[70,103]];
const trough=[[110,60.500],[501,60.500],[523,75],[501,89.500],[110,89.500]];
const horns=mirror(all(thorn([104,46],[170,16],[268,38],15),thorn([92,38],[136,2],[204,22],13),thorn([178,41],[232,30],[322,45],8)),{y:75});
const health={w:560,h:150,scale:2,parts:[
  {draw:horns,form:'chamfer',bevel:7,rise:6.500,base:1,skin:'gold'},
  {draw:mirror(all(thorn([498,50],[526,36],[486,26],11),thorn([518,56],[545,47],[528,28],8)),{y:75}),form:'chamfer',bevel:6,rise:5.500,base:1,skin:'gold'},
  {draw:shape(...bar),bevel:4,rise:5,base:2,skin:'iron'},
  {draw:trace(4.200,bar),bevel:2.100,rise:3.200,base:5,skin:'gold'},
  {draw:trace(3,trough),bevel:1.500,rise:2,base:6,skin:'gold'},
  {draw:mirror(all(...[1,2,3].map(i=>lozenge(123+i*100,53.800,7,5))),{y:75}),form:'chamfer',bevel:4.500,rise:4,base:6.500,skin:'gold'},
  {draw:shape(...trough),hole:true},
  {draw:star(75,75,4,74,34),form:'chamfer',bevel:17,rise:14,base:3,skin:'gold'},
  {draw:star(75,75,4,64,42,-PI/4),form:'chamfer',bevel:12,rise:10,base:4,skin:'iron'},
  {draw:disc(75,75,49),bevel:6,rise:6,base:8,skin:'iron'},
  {draw:ring(75,75,46.500,5),bevel:2.500,rise:3.500,base:13,skin:'gold'},
  {draw:many(24,i=>lozenge(75+39.500*cos(i*TAU/24),75+39.500*sin(i*TAU/24),2,2)),form:'chamfer',bevel:2,rise:1.800,base:13.500,skin:'gold'},
  {draw:ring(75,75,33.500,5.500),bevel:2.750,rise:5,base:13,skin:'gold'},
  {draw:disc(75,75,31),hole:true}
]};
const heart={w:150,h:150,scale:2,parts:[
  {draw:disc(75,75,33),form:'flat',bevel:1,rise:0,base:0,skin:'black'},
  {draw:shape(...Array.from({length:8},(_,i)=>[75+31.500*cos((i+.5)*TAU/8+TAU/16),75+31.500*sin((i+.5)*TAU/8+TAU/16)])),form:'flat',bevel:1,rise:40,base:2,skin:'ruby',height:cut(75,75,30,{rise:15})}
]};

// The rim of every button.
const rim={w:200,h:200,scale:1.500,parts:[
  {draw:star(100,100,4,99,58),form:'chamfer',bevel:14,rise:12,base:1,skin:'gold'},
  {draw:star(100,100,4,91,70,-PI/4),form:'chamfer',bevel:9,rise:8,base:2,skin:'iron'},
  {draw:disc(100,100,84),bevel:6,rise:6,base:5,skin:'iron'},
  {draw:ring(100,100,81,5),bevel:2.500,rise:3.500,base:10,skin:'gold'},
  {draw:many(4,q=>many(5,i=>{ const a=q*PI/2+(i+1)*PI/12, r=72.500, s=i===2 ? 1.500 : 1, x=100+r*cos(a), y=100+r*sin(a); return c=>{ c.save(); c.translate(x,y); c.rotate(a); lozenge(0,0,4.200*s,2*s)(c); c.restore(); }; })),form:'chamfer',bevel:2,rise:2.200,base:10,skin:'gold'},
  {draw:many(4,q=>{ const a=q*PI/2; return c=>{ c.save(); c.translate(100+76*cos(a),100+76*sin(a)); c.rotate(a); lozenge(0,0,15,7)(c); c.restore(); }; }),form:'chamfer',bevel:7,rise:8,base:9,skin:'gold'},
  {draw:ring(100,100,63.500,5),bevel:2.500,rise:4,base:10,skin:'gold'},
  {draw:disc(100,100,61),hole:true}
]};

// What each button does, cast in the same metal.
const turned=(a,draw,k=1)=>c=>{ c.save(); c.translate(60,60); c.rotate(a); c.scale(k,k); c.translate(-60,-60); draw(c); c.restore(); };
const sword={w:120,h:120,scale:2,parts:[
  {draw:turned(PI/4,shape([60,3],[66.500,15],[65,80],[55,80],[53.500,15]),1.24),form:'chamfer',bevel:6.500,rise:6,base:2,skin:'steel'},
  {draw:turned(PI/4,shape([59,22],[61,22],[61.300,72],[58.700,72]),1.24),cut:true,bevel:1.200,rise:1.600},
  {draw:turned(PI/4,trace(6.500,[[60,84],[60,101]],false),1.24),bevel:3.200,rise:4,base:3,skin:'leather'},
  {draw:turned(PI/4,mirror(thorn([58,81],[78,80],[88,69],12),{x:60}),1.24),form:'chamfer',bevel:5,rise:6,base:4,skin:'gold'},
  {draw:turned(PI/4,lozenge(60,80,8,10),1.24),form:'chamfer',bevel:6,rise:7,base:5,skin:'gold'},
  {draw:turned(PI/4,lozenge(60,107,7.500,8.500),1.24),form:'chamfer',bevel:6,rise:7,base:4,skin:'gold'}
]};
// A gloved fist, straight from the front, with a guard on every knuckle.
const pad=(x,y,w,h,r)=>c=>{ c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); };
const finger=i=>pad(16.500+i*21.500,[27,20,22,31][i],22.500,[52,60,58,47][i],10);
const fist={w:120,h:120,scale:2,parts:[
  {draw:shape([32,82],[88,82],[93,114],[27,114]),bevel:8,rise:7,base:1,skin:'leather'},
  {draw:trace(5,[[28,104],[92,104]],false),bevel:2.500,rise:4,base:7,skin:'gold'},
  {draw:pad(20,44,80,50,17),bevel:12,rise:9,base:2,skin:'leather'},
  ...[0,3,1,2].map(i=>({draw:finger(i),bevel:9.500,rise:9.500,base:8,skin:'leather'})),
  {draw:turned(.2,pad(20,68,67,23,11.500)),bevel:11,rise:11,base:13,skin:'leather'},
  {draw:turned(.2,pad(66,71.500,17,16,7)),bevel:3,rise:2.500,base:23,skin:'gold'},
  {draw:many(4,i=>lozenge(27.700+i*21.500,[42,36,38,46][i],8.500,11)),form:'chamfer',bevel:6,rise:7,base:16,skin:'gold'}
]};
const vial=c=>{ c.beginPath(); c.moveTo(51,40); c.bezierCurveTo(51,50,30,56,30,78); c.bezierCurveTo(30,97,44,104,60,110); c.bezierCurveTo(76,104,90,97,90,78); c.bezierCurveTo(90,56,69,50,69,40); c.closePath(); c.fill(); };
const potion={w:120,h:120,scale:2,parts:[
  {draw:vial,bevel:26,rise:17,base:1,skin:'blood'},
  {draw:all(thorn([60,113],[26,104],[27,64],10),thorn([60,113],[94,104],[93,64],10)),form:'chamfer',bevel:4.500,rise:5,base:11,skin:'gold'},
  {draw:thorn([60,114],[60,92],[60,66],10),form:'chamfer',bevel:4.500,rise:5,base:14,skin:'gold'},
  {draw:trace(8,[[48,40],[72,40]],false),bevel:4,rise:5,base:9,skin:'gold'},
  {draw:shape([53,14],[67,14],[69,36],[51,36]),bevel:4,rise:5,base:7,skin:'iron'},
  {draw:trace(6,[[51,24],[69,24]],false),bevel:3,rise:4,base:10,skin:'gold'},
  {draw:lozenge(60,10,8,9),form:'chamfer',bevel:6,rise:7,base:8,skin:'gold'}
]};
// A traveller's pack with its bedroll strapped on top.
const box=(x,y,w,h,r)=>c=>{ c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); };
const flap=c=>{ c.beginPath(); c.moveTo(23,38); c.lineTo(97,38); c.quadraticCurveTo(103,54,99,67); c.quadraticCurveTo(60,80,21,67); c.quadraticCurveTo(17,54,23,38); c.closePath(); };
const satchel={w:120,h:120,scale:2,parts:[
  {draw:all(box(8,56,24,46,9),box(88,56,24,46,9)),bevel:9,rise:7,base:1,skin:'leather'},
  {draw:box(20,34,80,78,14),bevel:12,rise:9,base:4,skin:'leather'},
  {draw:box(12,10,96,27,13),bevel:13,rise:13,base:5,skin:'cloth'},
  {draw:c=>{ flap(c); c.fill(); },bevel:6,rise:6,base:12,skin:'leather'},
  {draw:c=>{ flap(c); c.lineWidth=3.200; c.stroke(); },bevel:1.600,rise:2.400,base:15,skin:'gold'},
  {draw:all(box(33,8,11,84,2),box(76,8,11,84,2)),bevel:2.500,rise:2.500,base:19,skin:'black'},
  {draw:mirror(all(lozenge(38.500,84,11,12),shape([34,90],[43,90],[43,102],[38.500,108],[34,102])),{x:60}),form:'chamfer',bevel:5,rise:6,base:20,skin:'gold'},
  {draw:mirror(all(box(31.500,12,14,5,1),box(31.500,29,14,5,1)),{x:60}),bevel:2,rise:3,base:21,skin:'gold'},
  {draw:star(60,58,4,16,7),form:'chamfer',bevel:6,rise:6,base:18,skin:'gold'}
]};
const post=x=>shape([x-7,34],[x,22],[x+7,34],[x+7,86],[x,98],[x-7,86]);
const pause={w:120,h:120,scale:1.500,parts:[{draw:mirror(post(44),{x:60}),form:'chamfer',bevel:7,rise:7,base:2,skin:'gold'}]};
const spike=a=>turned(a,shape([60,16],[68,54],[68,66],[60,104],[52,66],[52,54]));
const close={w:120,h:120,scale:1.500,parts:[{draw:spike(PI/4),form:'chamfer',bevel:8,rise:7,base:2,skin:'gold'},{draw:spike(-PI/4),form:'chamfer',bevel:8,rise:7,base:2,skin:'gold'}]};

// A frame that is cut in nine by the style sheet, so its sides must stay the same all along.
const S=520, square=a=>[[a,a],[S-a,a],[S-a,S-a],[a,S-a]];
const corners=draw=>mirror(mirror(draw,{x:S/2}),{y:S/2});
const slant=draw=>c=>{ draw(c); c.save(); c.transform(0,1,1,0,0,0); draw(c); c.restore(); };
const frame={w:S,h:S,scale:1.250,parts:[
  {draw:trace(24,square(26)),join:'miter',bevel:6,rise:6,base:1,skin:'iron'},
  {draw:trace(4,square(15)),join:'miter',bevel:2,rise:3,base:6,skin:'gold'},
  {draw:trace(3.400,square(36.500)),join:'miter',bevel:1.700,rise:2.600,base:6,skin:'gold'},
  {draw:corners(slant(all(thorn([42,30],[92,4],[158,25],15),thorn([48,40],[78,52],[132,33],12),thorn([34,24],[62,-2],[98,10],10)))),form:'chamfer',bevel:6.500,rise:7,base:7,skin:'gold'},
  {draw:corners(lozenge(33,33,31,31)),form:'chamfer',bevel:9,rise:8,base:7,skin:'iron'},
  {draw:corners(trace(4,[[5,33],[33,5],[61,33],[33,61]])),join:'miter',bevel:2,rise:3.500,base:14,skin:'gold'},
  {draw:corners(lozenge(33,33,17,17)),form:'chamfer',bevel:5,rise:5,base:15,skin:'gold'},
  {draw:corners(lozenge(33,33,12,12)),form:'flat',bevel:1,rise:30,base:17,skin:'ruby',height:(x,y)=>{ const u=min(x,S-x)-33, v=min(y,S-y)-33; return max(0,min(4.500,(12-abs(u)-abs(v))*.95)); }}
]};
// Enter, and the other plates that carry words.
const plate=[[36,14],[324,14],[352,50],[324,86],[36,86],[8,50]], inner=[[42,24],[318,24],[339,50],[318,76],[42,76],[21,50]];
const button={w:360,h:100,scale:2,parts:[
  {draw:mirror(all(thorn([44,16],[22,0],[2,22],10),thorn([44,84],[22,100],[2,78],10)),{x:180}),form:'chamfer',bevel:5,rise:5,base:2,skin:'gold'},
  {draw:shape(...plate),bevel:5,rise:5,base:2,skin:'iron'},
  {draw:shape(...inner),cut:true,bevel:2,rise:2.500,skin:'black'},
  {draw:trace(4,plate),join:'miter',bevel:2,rise:3.200,base:5,skin:'gold'},
  {draw:trace(2,inner),join:'miter',bevel:1,rise:1.600,base:5,skin:'gold'},
  {draw:mirror(lozenge(9,50,8.500,12),{x:180}),form:'chamfer',bevel:6,rise:7,base:7,skin:'gold'}
]};
export const pieces={health,heart,rim,sword,fist,potion,satchel,pause,close,frame,button};
