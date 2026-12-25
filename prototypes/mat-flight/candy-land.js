import * as T from 'three';
import { Rand, TAU, clamp, curve, place, smooth } from '../valley-01/util.js';
import { length } from './flight.js';
import { levels } from './levels.js';
import { routes } from './routes.js';
import { clayWorld, dyed, garden, groundStrips, hue, join, loft, tone, tube, workshop } from './reef/clay.js';
import { bean, bear, belts, cane, castle, cherry, cloudlet, confetti, crumb, cupcake, dollop, doughnut, floss, gumdrop, hill, house, lolly, macaron, marshmallow, paw, peak, scoop, sours, stick, swirl } from './candy/sweets.js';

const route=routes.candy, {at,heading,height,stream,river}=route;
const V=T.Vector3, {sin,cos,abs,floor,hypot,max,min,PI}=Math;
const turns=levels.find(l=>l.id==='candy').turns;
const pink='#ff4f9c', cherryRed='#ff3048', lemon='#ffcf2e', mint='#2fd3a4', sky='#3fb2ff', grape='#a45cff', tangerine='#ff8b2b', lime='#83d93d';
const bright=[pink,cherryRed,lemon,mint,sky,grape,tangerine,lime];
const pastel=['#ff9cc8','#ffd98a','#9ff0cf','#a8d8ff','#cdb0ff','#ffb9a0'];

// Icing spread with a knife: red is the height of the strokes, green and
// blue their slope. The tile repeats every fourteen metres.
async function icingTile(breathe) {
  const n=256, data=new Uint8Array(n*n*4);
  const wave=(u,v)=>.6*sin(TAU*(5*v+.5*sin(TAU*u)+.32*sin(TAU*(2*u+v))))+.4*sin(TAU*(3*u+4*v+.6*sin(TAU*(u-v))));
  for(let i=0;i<n;i++) { if(i%64===0) await breathe(); for(let j=0;j<n;j++) {
    const u=j/n, v=i/n;
    data.set([128+120*wave(u,v),128+220*(wave(u+.004,v)-wave(u-.004,v)),128+220*(wave(u,v+.004)-wave(u,v-.004)),255],(i*n+j)*4);
  } }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}

export async function candyLand({scene:valley,renderer,noise,tex,touch,breathe}) {
  const scene=new T.Scene(), R=Rand(611), {spot,frame,shape,yaw}=workshop(scene,route,length);
  scene.background=new T.Color('#ffd9cf');
  // The riders and the ring have three's own lights. All else is clay.
  const key=new T.DirectionalLight('#fffaf2',2.6);
  key.position.set(-.5,.74,.5);
  scene.add(key,new T.HemisphereLight('#ffffff','#ffe3ea',2.4));
  const {shared,clay,dome,bake}=clayWorld({
    sun:[-.5,.74,.5],light:['#fff0dc',.96],sky:['#ffdcf3',.6],bounce:['#ffb4d4',.5],glow:['#ffffff',.3],
    high:['#ff9ad0'],horizon:['#ffe4c9'],low:['#ffcfe2'],fog:[.0062,24],
    uniforms:{uIcing:{value:await icingTile(breathe)},uBands:{value:belts.map(hue)},uBow:{value:.46}},
    glsl:`
      uniform sampler2D uIcing;
      uniform vec3 uBands[6];
      uniform float uBow;
      vec3 air(vec3 r){ return mix(mix(uHorizon,uHigh,smoothstep(.01,.3,r.y)),uLow,smoothstep(0.,-.25,r.y)); }
      float glimmer(vec3 p,vec3 n){ return 0.; }`
  });
  await breathe();

  const sweet=clay({gloss:.5,shine:50}), dough=clay({gloss:.6,paint:.12,shine:55}), soft=clay({gloss:.16});
  const jelly=clay({gloss:.85,jelly:.4,shine:70});
  // Mountains show through more air than small things do.
  const grand=clay({gloss:.16,surface:'far*=.62;'}), sauced=clay({gloss:.45,shine:40,surface:'far*=.62;'});
  const turning=clay({gloss:.75,shine:60,bend:`
    float a=uTime*(.32+.2*fract(id*.37))*(mod(id,2.)<1.?1.:-1.), c=cos(a), s=sin(a);
    p.xy=mat2(c,s,-s,c)*p.xy;
    n.xy=mat2(c,s,-s,c)*n.xy;`});
  // Wafers are pressed in a grid. The surface turns with the shape it is on.
  const grid=(u,v)=>`
    vec2 q=abs(fract(vec2(${u},${v}))-.5);
    float line=smoothstep(.36,.46,max(q.x,q.y));
    base*=mix(.8,1.16,line)*(.94+.06*sin(vO.y*9.));`;
  const wafer=clay({gloss:.2,surface:grid('vO.x*1.1+vO.y*1.1','vO.x*1.1-vO.y*1.1')}), cone=clay({gloss:.2,surface:grid('atan(vO.z,vO.x)*2.86+vO.y*.8','atan(vO.z,vO.x)*2.86-vO.y*.8')});
  const icing=clay({gloss:.22,shine:24,surface:`
    float near=1.-smoothstep(14.,60.,far);
    vec4 t=texture2D(uIcing,vP.xz*.071);
    N=normalize(N-vec3(t.g-.5,0.,t.b-.5)*1.15*near);
    base*=.82+.14*t.r;
    // Grains of sugar catch the sun close by.
    vec2 g=vP.xz*13., cell=floor(g);
    base+=.3*step(.978,fract(sin(dot(cell,vec2(12.99,78.23)))*43758.5))*smoothstep(.4,.24,length(g-cell-.5))*(1.-smoothstep(5.,16.,far));`});
  // Warm chocolate. It glows like caramel at a low angle and glints toward
  // the light ahead, with a few lazy swirls of milk sliding along.
  const chocolate=clay({gloss:0,surface:`
    vec2 q=vP.zx*vec2(.017,.08);
    vec4 t=texture2D(uIcing,q+vec2(uTime*.02,0.)), k=texture2D(uIcing,q*vec2(1.7,1.3)+vec2(uTime*.031,.37));
    float calm=1.-smoothstep(10.,44.,far);
    N=normalize(vec3((t.b+k.b-1.)*-.5*calm,1.,(t.g+k.g-1.)*-.3*calm));
    float vein=1.-smoothstep(.02,.16,abs(t.r-.5));
    base=mix(base,vec3(.5,.22,.09),vein*.5*(1.-smoothstep(8.,34.,far)));`,finish:`
    float rise=pow(1.-max(dot(N,V),0.),3.), shine=max(dot(R,normalize(vec3(-.3,.5,-.85))),0.);
    c+=vec3(.62,.3,.2)*rise;
    c+=vec3(1.,.86,.74)*(smoothstep(.972,.985,shine)*.34+pow(shine,18.)*.1);`});

  const {bed,plant,view}=garden(scene,34);
  const kinds={}, far={reach:240}, small={reach:60}, huge={reach:300};
  for(const [name,make,material,look={},lite] of [
    ['swirl',()=>swirl(),turning,{},()=>swirl(24,8)],['stick',stick,sweet],['cane',()=>cane(),sweet,{},()=>cane(8,20)],
    ['gumdrop',()=>gumdrop(),jelly,{},()=>gumdrop(12)],['marsh',()=>marshmallow(),soft,{reach:80}],['bean',bean,jelly,{...small}],
    ['ring',()=>doughnut({around:44,sides:16,sprinkles:34}),dough,{},()=>doughnut({around:24,sides:9,sprinkles:0})],
    ['floss',()=>floss(3),soft,{...far},()=>floss(3,8)],['lolly',lolly,sweet],['macaron',()=>macaron(),soft,{},()=>macaron(16)],['cupcake',()=>cupcake(noise),sweet],
    ['dollop',()=>dollop(20),soft,{reach:80,cast:false},()=>dollop(9)],['crumb',crumb,sweet,{reach:34,cast:false}],
    ['scoop',()=>scoop(noise),soft,{...far},()=>scoop(noise,{sides:22,rings:13})],['fudge',()=>scoop(noise,{sauce:'#6b3216',seed:3}),sweet,{...far},()=>scoop(noise,{sauce:'#6b3216',seed:3,sides:26,rings:14})],
    ['berry',()=>scoop(noise,{sauce:'#e8285c',seed:5}),sweet,{...far},()=>scoop(noise,{sauce:'#e8285c',seed:5,sides:26,rings:14})],
    ['peak',()=>peak(),soft,{...far,close:70},()=>peak({steps:64,sides:10})],['scoopBig',()=>scoop(noise,{sides:56,rings:32}),grand,huge],['fudgeBig',()=>scoop(noise,{sauce:'#6b3216',seed:3,sides:64,rings:36}),sauced,huge],['berryBig',()=>scoop(noise,{sauce:'#e8285c',seed:5,sides:64,rings:36}),sauced,huge],
    ['peakBig',()=>peak({steps:220,sides:16}),grand,huge],['hillA',()=>hill(1),soft,far],['hillB',()=>hill(4),soft,far],
  ]) {
    const shape=make();
    shape.name=name;
    kinds[name]=bed(shape,material,{...look,lite:lite?.()});
    await breathe();
  }
  const dry=(x,z,room)=>abs(x-stream(-z))>room;
  const put=(name,x,z,size,color,{turn=R()*TAU,y=height(x,z)-.04*size,tall=size,normal=null}={})=>
    kinds[name](place(x,y,z,turn,size,normal,normal?1:0,tall),color);
  // A lolly stands on its stick with its face to the riders.
  const lollipop=(p,h,r,color,turn)=>{
    const y=height(p.x,p.z);
    kinds.stick(place(p.x,y+h,p.z,turn,.075*r+.03,null,0,h));
    kinds.swirl(place(p.x,y+h,p.z,turn,r),color);
  };

  function treat(s,x,back,size,kind,color=R.pick(bright)) {
    const p=spot(s,x,back), face=yaw(s)+(x>0?-.35:.35)+R.gauss()*.25;
    if(!dry(p.x,p.z,3.5+size*.4)) return;
    if(kind==='lollies') for(const [dx,dz,h,r] of [[0,0,2.7,1],[1.15,-.7,1.9,.7],[-1.05,-.5,1.55,.6]])
      lollipop(spot(s,x+dx*size,back+dz*size),h*size,r*size,dx?R.pick(bright.filter(c=>c!==color)):color,face);
    else if(kind==='gumdrops') for(const [dx,dz,k] of [[0,0,1.25],[1.05,.3,.85],[-.95,.4,.95],[.25,1.05,.65]]) { const q=spot(s,x+dx*size,back+dz*size); put('gumdrop',q.x,q.z,size*k,dx||dz?R.pick(bright):color); }
    else if(kind==='canes') for(const [dx,k,turn] of [[-.15,1,0],[.4,.82,PI]]) { const q=spot(s,x+dx*size,back); put('cane',q.x,q.z,size*k,dx>0?R.pick([mint,pink,cherryRed]):cherryRed,{turn:face+turn}); }
    else if(kind==='macarons') { let y=height(p.x,p.z)-.1; for(let i=0;i<3+(size>1.1);i++) { put('macaron',p.x+R.gauss()*.12*size,p.z+R.gauss()*.12*size,size*(1-.08*i),R.pick(pastel),{y}); y+=1.02*size*(1-.08*i); } }
    else if(kind==='doughnut') { const k=size*1.05; put('ring',p.x,p.z,k,R.pick([pink,'#ff86bd',sky,mint,'#7a3d1d']),{turn:face,y:height(p.x,p.z)+.82*k}); }
    else if(kind==='marshes') for(const [dx,dz,k,y] of [[0,0,1.2,0],[1,.35,1,0],[-.9,.5,.95,0],[.15,.1,.95,.8]]) { const q=spot(s,x+dx*size,back+dz*size); put('marsh',q.x,q.z,size*k,R.pick(['#ffffff','#ffc6df','#ffe9b8','#cdeeff']),{y:height(q.x,q.z)-.06+y*size}); }
    else if(kind==='lolly') for(const [dx,k,turn] of [[0,1,0],[1.5,.8,-.3]]) { const q=spot(s,x+dx*size,back-dx*.4); put('lolly',q.x,q.z,size*k,dx?R.pick(bright):color,{turn:face+turn}); }
    else if(kind==='floss') for(const [dx,dz,k] of [[0,0,1.3],[1.6,-.9,1]]) { const q=spot(s,x+dx*size,back+dz*size); put('floss',q.x,q.z,size*k,R.pick(['#ff93cb','#9fd4ff','#ffc4e4','#c9b3ff'])); }
    else if(kind==='cupcake') put('cupcake',p.x,p.z,size,R.pick(['#ff8fc0','#fff0d6','#9fe8d0','#cdb0ff']));
    else if(kind==='scoops') for(const [dx,dz,k] of [[0,0,1.5],[1.7,.3,1.1],[-1.5,.5,1.2]]) { const q=spot(s,x+dx*size,back+dz*size); put(R.pick(['scoop','fudge','berry']),q.x,q.z,size*k,R.pick(['#ff9ac2','#fff0cf','#9bedcd','#ffe08a']),{y:height(q.x,q.z)}); }
  }
  const clearOf=(s,room)=>turns.every(g=>abs(g.s-s)>room);

  // The choose screen looks down the trail from here, the celebration from
  // the far end. Both frames are arranged by hand.
  lollipop(spot(0,-5.4,-3.2),3.7,1.35,pink,yaw(0)+.3);
  lollipop(spot(0,-7.6,-5.4),5.1,1.55,lemon,yaw(0)+.25);
  treat(0,-4.4,-1.2,.72,'gumdrops',mint);
  treat(0,-10.5,-9,1.5,'floss');
  treat(0,6,-4.4,1.42,'doughnut');
  lollipop(spot(0,8.3,-7),4.6,1.5,sky,yaw(0)-.3);
  treat(0,4.7,-1.5,.68,'gumdrops',cherryRed);
  treat(0,11,-10,1.3,'canes');
  treat(0,-3.7,-6.6,.6,'marshes');
  for(const side of [-1,1]) for(let s=9,last='';s<length-14;s+=R.range(4.6,6.6)) {
    const kind=R.pick(['lollies','gumdrops','canes','macarons','doughnut','marshes','lolly','floss','cupcake','gumdrops','lollies'].filter(k=>k!==last));
    last=kind;
    if(clearOf(s,5)) treat(s,side*R.range(6.4,8.6),0,R.range(.78,1.12),kind);
    if(R()<.9) treat(s+2.4,side*R.range(12,18),0,R.range(1.3,2),R.pick(['lollies','floss','scoops','doughnut','canes','lolly','cupcake','floss']));
  }
  await breathe();
  // Sprinkles and jelly beans lie in the icing.
  for(let s=-9;s<length+26;s+=.32) {
    const p=spot(s,R.range(-9,9));
    if(dry(p.x,p.z,3.1)) put('crumb',p.x,p.z,R.range(.9,1.6),R.pick(confetti),{y:height(p.x,p.z)+.03});
    if(R()<.13) { const q=spot(s,R.sign()*R.range(2.2,6)); if(dry(q.x,q.z,3.6)) put('bean',q.x,q.z,R.range(.4,.75),R.pick(bright),{y:height(q.x,q.z)+.08}); }
  }
  // Cream is piped along both banks of the river.
  for(let north=-26,i=0;north<430;north+=.66,i++) for(const side of [-1,1]) {
    const lean=(stream(north+1)-stream(north-1))/2, k=side*3.25*Math.sqrt(1+lean*lean), x=stream(north)+k;
    const pearl=i%2?.56:.92;
    put('dollop',x,-north,pearl,i%2?'#ff8fc0':'#ffe6f0',{y:height(x,-north)-.02,tall:pearl});
  }
  await breathe();
  // Glazed hills roll away on both sides, mountains of ice cream behind them.
  for(const side of [-1,1]) for(let s=-22,i=side>0?1:0;s<length+120;s+=R.range(17,25),i++) {
    const p=spot(s,side*R.range(38,58)), w=R.range(13,20);
    if(side>0 && s>112 && s<178) continue;
    put(i%2?'hillA':'hillB',p.x,p.z,w,pastel[(i*2+(side>0))%pastel.length],{y:height(p.x,p.z)-w*.16,tall:w*R.range(.85,1.25)});
    for(let j=0;j<3;j++) { const a=R()*TAU, r=w*R.range(.2,.55), h=height(p.x,p.z)-w*.16+w*.6*Math.sqrt(1-(r/w)**2)*.92; if(j) put('floss',p.x+r*cos(a),p.z+r*sin(a),R.range(2,3.2),R.pick(pastel),{y:h}); }
  }
  const mountain=(x,z,w,kind,first)=>{
    const y=height(clamp(x,-80,80),z)-w*.2;
    if(kind==='whip') { put('peakBig',x,z,w,R.pick(['#ffb4d6','#fff2dc']),{y,tall:w*1.05}); put('gumdrop',x+.02*w,z,w*.2,cherryRed,{y:y+w*1.9}); return; }
    const flavours=[['fudge','#fff0cf'],['berry','#ffb0d0'],['scoop','#7fe8c4'],['scoop','#ff9ac2'],['fudge','#ffd98a']], f=first??floor(R()*5);
    for(const [dx,dy,dz,k,i] of [[-.72,.2,.1,.92,0],[.74,.12,.2,.84,1],[.02,.2,-.5,.95,2],[0,1.12,0,.82,3]]) { const [n,c]=flavours[(f+i)%5]; put(n+'Big',x+dx*w,z+dz*w,w*k,c,{y:y+dy*w}); }
    put('gumdrop',x,z,w*.26,cherryRed,{y:y+w*2.12});
  };
  for(const side of [-1,1]) for(let s=30,i=side>0;s<length+60;s+=R.range(52,70),i=!i) { const p=spot(s,side*R.range(74,92)); mountain(p.x,p.z,R.range(9,12.5),i?'whip':'scoops'); }
  // Three scoops, sauce and a cherry against the sky of the choose screen.
  const sundae=spot(146,34);
  mountain(sundae.x,sundae.z,9,'scoops',2);
  await breathe();

  // What the riders fly around, in each ring's own frame.
  const stands=new Map(), world=new V();
  const plants=(g,name,x,y,z,size,color,turn=0,tall=size)=>{ world.set(x,y,z).applyMatrix4(g.matrixWorld); kinds[name](place(world.x,world.y,world.z,g.rotation.y+turn,size,null,0,tall),color); };
  const lollyAt=(g,x,y,z,r,color)=>{ plants(g,'swirl',x,y,z,r,color); plants(g,'stick',x,y,z,.07*r+.05,undefined,0,y+4); };
  const build={
    36(g) {
      lollyAt(g,1.25,1.05,0,1.75,pink);
      lollyAt(g,-6.95,1.2,0,1.75,lemon);
      lollyAt(g,4.7,.1,-.8,1.25,sky);
      lollyAt(g,-9.6,.2,-.9,1.3,mint);
      for(const [x,z,k,c] of [[.4,.9,.8,cherryRed],[2.1,1,1,mint],[-6.2,.9,.9,grape],[-7.8,.8,1.1,tangerine]]) plants(g,'gumdrop',x,-2.55,z,k,c);
    },
    74(g) { shape(dyed(doughnut({hole:2.62,tube:1.14,around:96,sides:30,sprinkles:120,seed:9}),'#ff6fb2'),glazed,g,2.9,.57); },
    112(g) {
      for(const [name,x,y,z,k,c] of [['scoop',0,-1.8,0,2,'#ff9ac2'],['fudge',-3,-1.8,-.2,2.05,'#fff0cf'],['berry',3,-1.88,-.2,2.1,'#a9f0d5'],['scoop',-1.6,-2.5,1.7,1.4,'#fff0cf'],['scoop',1.7,-2.52,1.8,1.45,'#9bdcff'],
        ['berry',-6.3,-1.1,-.4,2.7,'#ff9ac2'],['fudge',6.4,-1,-.4,2.75,'#ffe08a'],['scoop',-9.6,-2,-1,2.6,'#9bedcd'],['scoop',9.8,-1.9,-1,2.6,'#ff9ac2']]) plants(g,name,x,y,z,k,c,x);
      shape(cherry(),sweet,g,-6.3,2,-.4,0,.62);
      shape(cherry(),sweet,g,6.4,2.2,-.4,1,.62);
    },
    150(g) {
      // A wafer bridge crosses the river here, low over the chocolate.
      const deck=loft(41,20,(u,v)=>{
        const a=v*TAU, x=-7.6+15.2*u, y=1.62-2.05*(abs(x)/7.6)**2.2, c=cos(a), s=sin(a), k=(abs(c)**5+abs(s)**5)**-.2;
        return [x,y+.36*c*k,-1.5*s*k,tone('#c07a35','#e9ad5c',.55+.45*c)];
      });
      shape(deck,wafer,g);
      shape(join([-1,1].flatMap(z=>[tube(Array.from({length:13},(_,i)=>{ const x=-7.4+14.8*i/12; return [x,2.08-2.05*(abs(x)/7.6)**2.2,z*1.38,.2]; }),'#fff8f2',{steps:44,sides:10}),
        ...Array.from({length:19},(_,i)=>{ const x=-5.4+i*.6, y=1.95-2.05*(abs(x)/7.6)**2.2; return tube([[x,y,z*1.5,.15],[x,y-.32-.16*sin(i*2.1),z*1.56,.13]],'#fff8f2',{steps:2,sides:8,ends:3}); })])),soft,g);
      for(const s of [-1,1]) {
        for(const [y,k] of [[-3.7,1.9],[-2.35,1.75],[-1.1,1.6]]) plants(g,'macaron',s*6.3,y,0,k,s>0?(y>-2?'#ff9cc8':y>-3?'#9ff0cf':'#ffd98a'):(y>-2?'#a8d8ff':y>-3?'#ff9cc8':'#cdb0ff'),0,k*.8);
        for(const [x,y] of [[2.2,2],[4.4,1.55]]) plants(g,'gumdrop',s*x,y-.05,.95,.52,x<3?cherryRed:lime);
        plants(g,'cane',s*7.2,-.4,1.2,.85,cherryRed,s>0?PI:0);
      }
      plants(g,'gumdrop',0,2.05,.95,.6,lemon);
    },
    188(g) {
      // Two canes lean together into a heart.
      for(const s of [-1,1]) {
        const c=tube([[2.72,-3.4,0,.34],[2.72,-1,0,.34],[2.74,1.2,0,.34],[2.6,2.7,0,.34],[2.05,3.75,0,.34],[1.15,4.2,0,.34],[.36,3.82,0,.34],[.06,3.1,0,.32]].map(([x,y,z,r])=>[s*x,y,z,r]),'#fff',
          {steps:64,sides:20,ends:4,twist:s*6.5,cap:(u,v)=>{ const k=1-4*abs(v*2-floor(v*2)-.5); return [k>0?'#fff8f0':s>0?cherryRed:pink,1]; }});
        shape(c,sweet,g,2.92,0,.02*s);
      }
      for(const [x,z,k,c] of [[-1.05,.3,1.15,mint],[-2.3,-.2,1.5,lemon],[-1.6,1.1,.75,cherryRed],[6.9,.2,1.3,sky],[8.1,-.3,1.6,tangerine]]) plants(g,'gumdrop',x,-2.6,z,k,c);
    },
    226(g) {
      for(const [x,z,k,c] of [[2.8,.6,.95,lemon],[4,-.2,1.35,pink],[-6,.6,.9,sky],[-7.3,-.1,1.4,lime]]) plants(g,'gumdrop',x,-2.6,z,k,c);
    },
    264(g) {
      for(const [x,z,k,c] of [[0,0,1.52,'#ff8fc0'],[-3.35,-.2,1.52,'#fff0d6'],[3.35,-.2,1.52,'#9fe8d0'],[-6.9,-.6,2.2,'#cdb0ff'],[6.9,-.6,2.2,'#ffb0c8']]) plants(g,'cupcake',x,-2.62,z,k,c,x);
    },
    302(g) {
      shape(sours(),sweet,g,0,.06);
      for(const s of [-1,1]) for(const [x,z,k,c] of [[7.2,1,1.2,s>0?pink:mint],[5.6,1.5,.8,lemon],[8.6,.2,1.5,s>0?sky:grape]]) plants(g,'gumdrop',s*x,-2.7,z,k,c);
    },
    340(g) {
      let y=-2.7;
      ['#ff9cc8','#ffd98a','#9ff0cf','#cdb0ff','#ff9cc8','#a8d8ff'].forEach((c,i)=>{ const k=1.22-.03*i; plants(g,'macaron',-.72+.1*sin(i*2.2),y,.08*cos(i*1.7),k,c,i,k*.95); y+=1.04*k*.95-.03; });
      lollyAt(g,7.1,1,0,1.8,grape);
      lollyAt(g,9.7,.2,-.8,1.3,cherryRed);
      for(const [x,z,k,c] of [[-2.6,.2,1.2,tangerine],[-3.7,-.4,1.5,sky],[6.3,1,.9,mint]]) plants(g,'gumdrop',x,-2.6,z,k,c);
    }
  };
  const glazed=clay({gloss:.75,paint:.12,shine:60});
  for(const gate of turns) {
    const g=frame(gate.s);
    g.rotation.order='YXZ';
    build[gate.s](g);
    stands.set(gate.s,g);
    await breathe();
  }

  // Gingerbread houses along the way, most of them in the village.
  const homes=[];
  for(const c of ['#ff7fb6','#fff3ea','#8fe3ff']) { homes.push(house(c,homes.length+1)); await breathe(); }
  for(const [s,x,i,k=1] of [[25,-15.5,0,1.25],[57,14,1,1.1],[172,-14,2,1.15],[181,12.5,0,1.1],[196,-12,1,1.2],[204,13.5,2,1.2],[213,-15,0,1.3],[279,14.5,1,1.15],[322,13,0,1.1]]) {
    const p=spot(s,x), turn=yaw(s)+(x<0?.85:-.85);
    shape(homes[i],sweet,scene,p.x,height(p.x,p.z)-.12,p.z,turn,k);
  }
  const [walls,hats]=await castle(breathe), fort=frame(length+57);
  fort.position.y=height(fort.position.x,fort.position.z)+.4;
  shape(walls,sweet,fort,0,0,0,0,1.14);
  shape(hats,cone,fort,0,0,0,0,1.14);
  await breathe();

  lollipop(spot(length,-5.9,-4),3.8,1.4,cherryRed,yaw(length)+.3);
  lollipop(spot(length,-8.2,-7),5,1.6,sky,yaw(length)+.25);
  lollipop(spot(length,6,-4.2),3.9,1.4,lemon,yaw(length)-.3);
  lollipop(spot(length,8.6,-7.4),5.1,1.65,pink,yaw(length)-.25);
  treat(length,-4.7,-1.6,.7,'gumdrops',lemon);
  treat(length,4.8,-1.8,.7,'gumdrops',grape);
  treat(length,-12,-12,1.6,'floss');
  treat(length,12.5,-13,1.6,'floss');
  for(let i=1;i<7;i++) for(const s of [-1,1]) treat(length+6+i*6.6,s*(5.4+.5*i),0,1.05,i%2?'canes':'gumdrops');
  // Behind the castle the sky is left to the rainbow.
  for(const [x,back,w,kind] of [[-39,-92,11,'scoops'],[41,-96,11.5,'whip'],[-76,-120,15,'whip'],[80,-118,15,'scoops']]) { const p=spot(length,x,back); mountain(p.x,p.z,w,kind); }

  plant();
  // Each stretch has its own flavour of icing.
  const flavours=[[-40,'#ffb8da'],[30,'#ffb8da'],[66,'#ffdf9e'],[100,'#d3f5e4'],[126,'#d3f5e4'],[168,'#ffcba4'],[206,'#ffcba4'],[238,'#aeeed3'],[262,'#d8c2ff'],[290,'#ffb5d8'],[330,'#ffd9a6'],[366,'#ffb8da'],[480,'#ffb8da']];
  const flavour=n=>{ let i=0; while(i<flavours.length-2 && n>flavours[i+1][0]) i++; const [a,c]=flavours[i],[b,d]=flavours[i+1]; return tone(c,d,smooth(a,b,n)); };
  scene.add(...await groundStrips(route,[-88,-66,-50,-39,-31,-25,-21,-17.5,-15,-13,-11.4,-10,-8.8,-7.7,-6.6,-5.5,-4.4,-3.3,-2.2,-1.1,0,1.1,2.2,3.3,4.4,5.5,6.6,7.7,8.8,10,11.4,13,15,17.5,21,25,31,39,50,66,88],[34,-540],1.1,icing,
    (x,y,z,d)=>tone(tone(flavour(-z),'#fff6f2',.2*(1-smooth(3,14,abs(d)))+.16*noise.n2(x*.09,z*.09)),'#c86a9c',.34*(1-smooth(1.6,3.5,abs(x-stream(-z))))),breathe));
  await breathe();
  for(let a=-30;a<530;a+=80) {
    const strip=loft(41,9,(u,v)=>{ const n=a+80*u; return [stream(n)+(v-.5)*7.4,river(n),-n,tone('#54240e','#602b13',v)]; },{open:true});
    const m=new T.Mesh(strip,chocolate);
    m.renderOrder=1;
    scene.add(m);
  }

  const back=dome(`
    vec3 s=normalize(vec3(-.5,.3,-.6));
    c+=vec3(1.,.86,.7)*pow(max(dot(r,s),0.),9.)*.22;
    // A rainbow over the end of the trail. It grows as the friends come closer.
    float d=acos(dot(r,normalize(vec3(-.13+.4*(uBow-.46),-.25,-1.)))), k=(uBow-d)/(.17*uBow);
    if(k>-.1 && k<1.1){
      float i=clamp(k,0.,.9999)*6., f=fract(i);
      vec3 a=uBands[int(i)], b=uBands[min(int(i)+1,5)];
      vec3 bow=mix(a,b,smoothstep(.8,1.,f));
      c=mix(c,mix(bow,vec3(1.),.12),smoothstep(-.03,.05,k)*smoothstep(1.03,.95,k)*smoothstep(-.03,.07,r.y)*.94);
    }`);
  scene.add(back);

  // Marshmallow clouds drift behind the hills.
  const puffs=[cloudlet(2,18),cloudlet(5,18)].map(g=>{ const m=new T.InstancedMesh(g,clay({gloss:.05}),17); m.name='cloud'; m.frustumCulled=false; for(let i=0;i<17;i++) m.setColorAt(i,hue(i%3?'#ffffff':'#ffe0f0')); scene.add(m); return m; });
  const banks=Array.from({length:34},(_,i)=>({a:-1.5+3*((i*.618)%1)+R.gauss()*.05,d:R.range(105,190),y:R.range(9,40),w:R.range(5,13),t:R.gauss()*.4,p:R()*TAU}));
  // Sprinkles float down around the riders.
  const rain=new T.InstancedMesh(crumb(),clay({gloss:.4,bend:`
    vec3 seed=fract(vec3(id*.6180,id*.7549,id*.5698)), box=vec3(26.,15.,34.), low=cameraPosition-vec3(13.,6.,33.);
    float a=uTime*(1.+seed.x)+id, b=uTime*.7+id*2.;
    p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
    p.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xz;
    vec3 o=seed*box+vec3(.5*sin(uTime*.6+id),-uTime*(.45+.4*seed.y),.4*cos(uTime*.5+id));
    o=low+mod(o-low,box);
    p=p*smoothstep(2.2,5.,distance(o,cameraPosition))+o;`}),touch?70:120);
  for(let i=0;i<rain.count;i++) { rain.setMatrixAt(i,new T.Matrix4()); rain.setColorAt(i,hue(R.pick(confetti))); }
  rain.frustumCulled=false;
  scene.add(rain);

  // Gummy bears wave as the riders pass and dance at the end.
  const crowd=[[0,8.6,-12,1.05,cherryRed],[0,-9.2,-13.5,1.15,lime],[60,-7.4,0,1.1,tangerine],[93,8,0,1.1,sky],[131,-7.6,0,1.05,pink],[166,8.4,0,1.15,lime],[182,-9.6,0,1.1,cherryRed],
    [226,1.62,.1,1.56,cherryRed],[226,-9.4,.6,1.1,lemon],[246,8,0,1.1,grape],[285,-8,0,1.1,tangerine],[320,8.2,0,1.05,cherryRed],[356,-7.6,0,1.1,sky],
    [length,-7.4,-10,1.25,lime],[length,7.6,-10.4,1.25,cherryRed],[length,-10.8,-15.5,1.35,tangerine],[length,11.2,-16,1.35,sky]].map(([s,x,z,k,c],i)=>{
      const p=spot(s,x,z), stand=s===226 && x>0;
      return {s:s===length?length+10:s,x:p.x,z:p.z,y:stand?at(226).y-2.62:height(p.x,p.z)-.03,k,c,turn:yaw(s)+PI+(stand?0:clamp(x*-.055,-.6,.6)),i};
    });
  const bodies=new T.InstancedMesh(bear(),jelly,crowd.length), paws=new T.InstancedMesh(paw(),jelly,crowd.length);
  const M=new T.Matrix4(), hinge=new T.Matrix4(), tilt=new T.Quaternion(), size=new V(), axis=new V(0,1,0), euler=new T.Euler();
  function pose(b,time,joy) {
    const t=time*2.2+b.i*1.9, hop=joy*abs(sin(time*5+b.i))*.42, squash=1+.025*sin(t*2)-.05*joy*cos(time*10+b.i*2);
    M.compose(world.set(b.x,b.y+hop,b.z),tilt.setFromEuler(euler.set(0,b.turn+.1*sin(t*.5),.05*sin(t))),size.set(b.k*(2-squash),b.k*squash,b.k*(2-squash)));
    bodies.setMatrixAt(b.i,M);
    hinge.makeRotationZ(-.28+.42*sin(time*6+b.i)).setPosition(.55,1.46,-.1);
    paws.setMatrixAt(b.i,hinge.premultiply(M));
  }
  crowd.forEach(b=>{ bodies.setColorAt(b.i,hue(b.c)); paws.setColorAt(b.i,hue(b.c)); pose(b,0,0); });
  bodies.name='bear'; paws.name='paw';
  bodies.frustumCulled=paws.frustumCulled=false;
  bodies.layers.enable(1);
  scene.add(bodies,paws);

  bake(renderer,scene,[-52,48],[-8,18],[30,-440],touch?[1024,4096]:[1536,4096]);
  globalThis.probe?.({scene,renderer,tex,valley});
  return {
    scene, eye:1.15,
    obstacle(group,gate) {
      const g=stands.get(gate.s);
      if(g.children.length) group.add(...g.children);
      scene.remove(g);
    },
    update(s,time,dt,camera) {
      if(globalThis.course) globalThis.course.camera=camera;
      const mat=scene.getObjectByName('Ellie')?.parent;
      shared.uTime.value=time;
      if(mat) shared.uRide.value.set(mat.position.x,mat.position.y,mat.position.z,mat.rotation.y);
      shared.uBow.value=.46+.1*smooth(200,length,s);
      back.position.copy(camera.position);
      view(camera.position);
      banks.forEach((b,i)=>{
        const a=b.a+.02*sin(time*.05+b.p), m=puffs[i%2];
        M.compose(world.set(camera.position.x*.9+b.d*sin(a),b.y+.5*sin(time*.2+b.p),camera.position.z-b.d*cos(a)),tilt.setFromAxisAngle(axis,b.t-a),size.set(b.w,b.w*.8,b.w*.8));
        m.setMatrixAt(floor(i/2),M);
      });
      for(const m of puffs) m.instanceMatrix.needsUpdate=true;
      const joy=smooth(length-14,length-2,s);
      for(const b of crowd) if(b.s-s>-9 && b.s-s<80) pose(b,time,b.s>length?joy:0);
      bodies.instanceMatrix.needsUpdate=paws.instanceMatrix.needsUpdate=true;
    }
  };
}
