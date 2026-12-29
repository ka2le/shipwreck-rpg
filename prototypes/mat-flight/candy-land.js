import * as T from 'three';
import { Rand, TAU, clamp, curve, place, smooth } from '../valley-01/util.js';
import { length as midpoint } from './flight.js';
import { levels } from './levels.js';
import { fullLength as length, routes } from './routes.js';
import { clayWorld, dyed, garden, groundStrips, hue, join, loft, tone, tube, wild, workshop } from './reef/clay.js';
import { bean, bear, belts, cane, castle, cherry, confetti, crumb, cupcake, dollop, doughnut, floss, gumdrop, hill, hillside, hilltop, house, lolly, macaron, marshmallow, paw, peak, scoop, sours, stick, swirl } from './candy/sweets.js';

const route=routes.candy, {at,heading,height,stream,river}=route;
const V=T.Vector3, {sin,cos,abs,floor,hypot,max,min,PI}=Math;
const turns=levels.find(l=>l.id==='candy').longTurns;
const pink='#e8367f', cherryRed='#d8202f', lemon='#eeb01c', mint='#1fae86', sky='#2b8fe0', grape='#8a44d8', tangerine='#ea6a16', lime='#6fb02a';
const bright=[pink,cherryRed,lemon,mint,sky,grape,tangerine,lime];
const pastel=['#f08fb4','#f0c26a','#86d8b4','#8fc2ea','#b79be0','#f0a284'];
// Grass in mint and pistachio, leaves in raspberry, lilac and peach.
const greens=['#7fb23a','#57a85a','#a0be44','#46a884'], leaves=['#e8558c','#a878dc','#ee9a5a','#52b48e','#ec76ac'], blooms=['#ffffff','#ffd75a','#ff9cc4','#c9a4ff'];
const chocolates=['#4a2210','#6b3518','#8a4a20','#c98a45','#e8cfa8'];

// Icing spread with a knife: red is the height of the strokes, green and
// blue their slope. The tile repeats every fourteen metres.
async function icingTile(breathe) {
  const n=128, data=new Uint8Array(n*n*4);
  const wave=(u,v)=>.6*sin(TAU*(5*v+.5*sin(TAU*u)+.32*sin(TAU*(2*u+v))))+.4*sin(TAU*(3*u+4*v+.6*sin(TAU*(u-v))));
  for(let i=0;i<n;i++) { if(i%32===0) await breathe(); for(let j=0;j<n;j++) {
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
  // The riders and the star have three's own lights. All else has clay.js.
  const key=new T.DirectionalLight('#fff1dc',2.7);
  key.position.set(-.66,.62,.42);
  scene.add(key,new T.HemisphereLight('#fff0fb','#ffb6d3',2.3));
  const {shared,clay,leaf,dome,bake}=clayWorld({
    tex,sun:[-.66,.62,.42],light:['#ffe6bd',1.9],sky:['#b9b8ff',.6],bounce:['#f2a48e',.45],glow:['#ffffff',.2],
    high:['#6f9cec'],horizon:['#ffd2b0'],low:['#f0b6c4'],fog:[.0066,18],
    uniforms:{uIcing:{value:await icingTile(breathe)},uBands:{value:belts.map(hue)},uBow:{value:.46},uBlush:{value:new T.Color('#f79fc2')}},
    glsl:`
      uniform sampler2D uIcing;
      uniform vec3 uBands[6],uBlush;
      uniform float uBow;
      vec3 air(vec3 r){ return mix(mix(mix(uHorizon,uBlush,smoothstep(0.,.17,r.y)),uHigh,smoothstep(.1,.52,r.y)),uLow,smoothstep(0.,-.25,r.y)); }
      // The shade of the clouds wanders over the hills.
      float glimmer(vec3 p,vec3 n){ return -.42*smoothstep(.5,.62,texture2D(uNoise,p.xz*.0062+uTime*.0016).r); }`
  });
  await breathe();

  // Sugar glitters on whatever has been rolled in it.
  const glitter=`
    float grain=fract(sin(dot(floor(vO*46.),vec3(12.99,78.23,37.72)))*43758.5);
    c+=uSun*open*smoothstep(.9,1.,grain)*step(.4,fract(grain*7.+dot(V,vec3(3.1,2.3,4.7))))*.55*(1.-smoothstep(12.,40.,far));`;
  const crumbs={map:'uEarth',size:1.5,bump:1.2,dark:.66,light:1.28,hollow:.4,own:true}, clumps={map:'uMoss',size:1.1,bump:1.3,dark:.7,light:1.2,hollow:.42,own:true};
  const sweet=clay({gloss:.5,shine:60,skin:{map:'uRock',size:.8,bump:.3,dark:.86,light:1.1,hollow:.16}});
  const dough=clay({gloss:.55,paint:.06,shine:55,skin:{...crumbs,size:1.1,cover:[.1,1]}});
  const cream=clay({gloss:.14,skin:{map:'uMoss',size:.7,bump:.4,dark:.88,light:1.08,hollow:.2,own:true}}), crust=clay({gloss:.1,skin:{...crumbs,size:.9,bump:.7,dark:.8,light:1.15}});
  const jelly=clay({gloss:.75,jelly:.3,shine:70,skin:{map:'uMoss',size:.9,bump:.16,dark:.92,light:1.05,hollow:.1,own:true}});
  const sugared=clay({gloss:.16,jelly:.2,skin:{...crumbs,size:1.9,bump:1.5,dark:.74,light:1.35,hollow:.22},finish:glitter});
  const baked=clay({gloss:.06,paint:.35,shine:40,skin:{map:'uEarth',size:.9,bump:1.1,dark:.62,light:1.3,hollow:.45,cover:[1,.22]}});
  const nougat=clay({gloss:.22,shine:30,skin:{map:'uRock',size:.8,bump:1.5,dark:.6,light:1.35,hollow:.4}});
  // Ice cream is rough where the spoon has torn it. Mountains of it show
  // through more air than small things do.
  const gelato=clay({gloss:.12,paint:.6,skin:{...clumps,cover:[1,.1]}}), grand=clay({gloss:.1,paint:.4,skin:{...clumps,size:1.7,bump:1.5,cover:[1,.25]},surface:`
    far*=.62;
    vec2 k=skin(uRock,vP*.13,1.1*(1.-cap),N); base*=mix(.76,1.18,k.x);`});
  // Spun sugar: threads and clumps, a soft edge, and light that sinks in. The
  // painted part is the bark of the tree.
  const spun=clay({gloss:.03,jelly:.26,thin:.4,alphaToCoverage:true,surface:`
    if(vCap.a>0.){ vec2 k=skin(uBark,vP*vec3(1.1,.55,1.1),1.8,N); base*=mix(.5,1.5,k.x); shade*=.5+.5*k.y; }
    else {
      float round=max(dot(N,V),0.);
      vec2 k=skin(uMoss,vP*.62,1.5,N), t=skin(uMoss,vP*1.9,.8,N);
      base*=mix(.78,1.2,k.x)*mix(.8,1.18,t.x); shade*=.6+.4*k.y;
      alpha=smoothstep(.06,.34,round+(t.y-.5)*.85);
      if(alpha<.1) discard;
    }`});
  // Layers of sponge and cream, icing on top.
  const layered=clay({gloss:.03,paint:.2,surface:`
    far*=.8;
    float layer=fract(vP.y*.36+.5*texture2D(uNoise,vP.xz*.011).a), filling=smoothstep(.74,.78,layer)*smoothstep(1.,.96,layer);
    vec2 k=skin(uEarth,vP*.33,mix(1.8,.3,cap),N), m=skin(uMoss,vP*.12,.7,N);
    base=mix(mix(mix(vec3(.60,.30,.095),vC,.16),vec3(.86,.74,.66),filling)*mix(.6,1.3,k.x),mix(vC,vec3(.86,.74,.74),.5)*mix(.94,1.04,k.x),cap)*mix(.84,1.12,m.x);
    shade*=mix(.62+.38*k.y,1.,cap);`});
  const turning=clay({gloss:.62,shine:70,skin:{map:'uRock',size:.7,bump:.2,dark:.88,light:1.07,hollow:.1,own:true},bend:`
    float a=uTime*(.32+.2*fract(id*.37))*(mod(id,2.)<1.?1.:-1.), c=cos(a), s=sin(a);
    p.xy=mat2(c,s,-s,c)*p.xy;
    n.xy=mat2(c,s,-s,c)*n.xy;`});
  // Wafers are pressed in a grid. The surface turns with the shape it is on.
  const grid=(u,v)=>({gloss:.08,skin:{...crumbs,size:1.3,bump:.8},surface:`
    vec2 q=abs(fract(vec2(${u},${v}))-.5);
    float line=smoothstep(.36,.46,max(q.x,q.y));
    base*=mix(.62,1.2,line)*(.94+.06*sin(vO.y*9.)); shade*=.6+.4*line;`});
  const wafer=clay(grid('vO.x*1.1+vO.y*1.1','vO.x*1.1-vO.y*1.1')), cone=clay(grid('atan(vO.z,vO.x)*2.86+vO.y*.8','atan(vO.z,vO.x)*2.86-vO.y*.8'));
  // The land: biscuit crumbs, with icing spread over them like thawing snow.
  // It ends in a thick round rim and has been dusted with sugar.
  const icing=clay({gloss:.2,shine:24,surface:`
    float near=1.-smoothstep(16.,70.,far);
    vec4 q=texture2D(uNoise,vP.xz*.083), t=texture2D(uIcing,vP.xz*.071), e=texture2D(uEarth,vP.xz*.46), m=texture2D(uMoss,vP.xz*.33);
    const vec2 mixed=vec2(.7,1.5);
    float spread=dot(q.ga,mixed), rim=vCap.a+spread-1.1, bare=smoothstep(-.03,.05,rim+(e.a-.5)*.16);
    // Lean the normal over the rounded edge of the icing.
    float depth=clamp(.06-rim*2.,0.,1.);
    vec3 px=dFdx(vP), py=dFdy(vP), rx=cross(py,N), ry=cross(N,px), slope=(dFdx(vCap.a)*rx+dFdy(vCap.a)*ry)/dot(px,rx);
    slope.xz+=(vec2(dot(texture2D(uNoise,vP.xz*.083+vec2(.02,0.)).ga,mixed),dot(texture2D(uNoise,vP.xz*.083+vec2(0.,.02)).ga,mixed))-spread)*4.15;
    vec3 thick=normalize(N+slope*(1.-depth)*step(.001,depth)*.24/max(sqrt(depth),.3)*(1.-smoothstep(20.,46.,far)));
    vec3 ice=normalize(thick+(vec3(m.g-.5,0.,m.b-.5)*.6-vec3(t.g-.5,0.,t.b-.5)*1.)*near), dry=normalize(N+vec3(e.g-.5,0.,e.b-.5)*2.1*near);
    float ripple=1.-smoothstep(.0,.055,abs(texture2D(uNoise,vP.xz*.043+.12*(q.rb-.5)).r-.5));
    base=mix(mix(vC,vC*mix(vec3(1.),uBlush*uBlush*1.3,.75),ripple*.6)*(.78+.24*t.r+.2*(m.r-.5)),vCap.rgb*mix(.5,1.45,e.r)*(.8+.4*q.b),bare);
    N=normalize(mix(ice,dry,bare));
    gloss=mix(.2,.02,bare);
    shade*=mix(.8+.2*m.a,(.5+.5*e.a)*(1.-.6*smoothstep(.3,0.,rim)),bare);
    // Grains of sugar catch the sun close by.
    vec2 g=vP.xz*13., cell=floor(g);
    base+=.4*(1.-bare)*step(.978,fract(sin(dot(cell,vec2(12.99,78.23)))*43758.5))*smoothstep(.4,.24,length(g-cell-.5))*(1.-smoothstep(5.,16.,far));`});
  // Melted milk chocolate, thick and smooth, with lazy swirls of milk, foam along the
  // banks and the sky in every slow wave.
  const chocolate=clay({gloss:0,surface:`
    float calm=1.-smoothstep(14.,70.,far);
    vec2 flow=vec2(0.,uTime*.22), p=vP.xz+flow;
    vec4 t=texture2D(uIcing,p*vec2(.05,.028)), k=texture2D(uIcing,p.yx*vec2(.061,.09)+.37), q=texture2D(uNoise,p*.045);
    N=normalize(vec3((t.g+k.b-1.)*-.46*calm,1.,(t.b+k.g-1.)*-.46*calm));
    float swirl=texture2D(uNoise,p*.05+.3*(q.rg-.5)).b, vein=1.-smoothstep(.0,.045,abs(swirl-.5));
    float foam=smoothstep(-.5,-.16,vCap.a+.34*(k.r-.5)+.07*sin(uTime*.7+vP.z*.8));
    base=mix(vC*(.75+.5*t.r),vec3(.60,.33,.16),vein*.6*(1.-smoothstep(10.,36.,far)));
    base=mix(base,vec3(.68,.46,.29)*(.75+.5*texture2D(uMoss,p*.8).r),foam*.7);`,finish:`
    float graze=1.-max(dot(N,V),0.), wet=1.-.8*foam;
    vec3 up=normalize(vec3(R.x,abs(R.y)+.02,R.z));
    c=mix(c,air(up)*vec3(1.,.86,.78),(.035+.62*pow(graze,4.5))*wet);
    c+=vec3(1.,.84,.68)*(smoothstep(.955,.995,dot(up,normalize(vec3(-.42,.3,-.86))))*.26+smoothstep(.9965,.999,max(dot(R,uL),0.))*2.)*wet;`});

  const {bed,plant,view}=garden(scene,34);
  const kinds={}, far={reach:240}, wide={reach:240,cell:75}, small={reach:60}, huge={reach:300,cell:150}, scoops={sides:56,rings:32};
  for(const [name,make,material,look={},lite] of [
    ['swirl',()=>swirl(),turning,{},()=>swirl(24,8)],['stick',stick,sweet],['cane',()=>cane(),sweet,{},()=>cane(8,20)],
    ['gumdrop',()=>gumdrop(),sugared,{},()=>gumdrop(12)],['marsh',()=>marshmallow(),cream,{reach:80}],['bean',bean,jelly,{...small}],
    ['ring',()=>doughnut({around:44,sides:16,sprinkles:34}),dough,{},()=>doughnut({around:24,sides:9,sprinkles:0})],
    ['flossA',()=>floss(noise,3),spun,far,()=>floss(noise,3,8)],['flossB',()=>floss(noise,8),spun,far,()=>floss(noise,8,8)],
    ['lolly',lolly,sweet],['macaron',()=>macaron(),crust,{},()=>macaron(16)],['cupcake',()=>cupcake(noise),cream],
    ['dollop',()=>dollop(20),cream,{reach:80,cast:false},()=>dollop(9)],['crumb',crumb,sweet,{reach:34,cast:false}],
    ['scoop',()=>scoop(noise),gelato,wide,()=>scoop(noise,{sides:22,rings:13})],['fudge',()=>scoop(noise,{sauce:'#4a200e',seed:3}),gelato,wide,()=>scoop(noise,{sauce:'#4a200e',seed:3,sides:26,rings:14})],
    ['berry',()=>scoop(noise,{sauce:'#b8163c',seed:5}),gelato,wide,()=>scoop(noise,{sauce:'#b8163c',seed:5,sides:26,rings:14})],
    ['peak',()=>peak(),cream,{...far,close:70},()=>peak({steps:64,sides:10})],['scoopBig',()=>scoop(noise,scoops),grand,huge],['fudgeBig',()=>scoop(noise,{sauce:'#4a200e',seed:3,...scoops}),grand,huge],['berryBig',()=>scoop(noise,{sauce:'#b8163c',seed:5,...scoops}),grand,huge],
    ['peakBig',()=>peak({steps:220,sides:16}),grand,huge],['hillA',()=>hill(noise,1),layered,huge],['hillB',()=>hill(noise,4),layered,huge],
  ]) {
    const shape=make();
    shape.name=name;
    if(lite) await breathe();
    kinds[name]=bed(shape,material,{...look,lite:lite?.()});
    await breathe();
  }
  // Grass, ferns, bushes, flowers and trees of the valley in the colours of a
  // sweet shop, and its stones as chocolate, nougat and caramel.
  for(const [name,from,reach,sway,stem] of [['lawn','grass',38,.08],['meadow','sedge',64,.1],['fern','fern-far',84,.05],['plume','shuttlecock',72,.05],['bush','shrub',130,.03],['bilberry','bilberry',60,.05],
    ['daisy','anemone',44,.08,greens[0]],['violet','violet',40,.05,greens[1]],['cup','kingcup',44,.06,greens[0]],['sapling','beech',170,.02],['crown','valley-crowns',320,.001]]) {
    const source=valley.getObjectByName(from), shape=wild(source);
    shape.name=name;
    kinds[name]=bed(shape,leaf({map:source.material.map,mean:.13,reach,sway,stem}),{reach,cast:false,cell:reach>300?150:reach>100?75:reach>50?45:34});
  }
  for(const [name,from,reach,material] of [['pebble','gravel',40,nougat],['boulder','stone',110,nougat],['trunk','valley-trunks',320,nougat]]) {
    const shape=wild(valley.getObjectByName(from));
    shape.name=name;
    kinds[name]=bed(shape,material,{reach,cast:name!=='pebble',cell:reach>300?150:reach>100?75:34});
  }
  await breathe();
  const dry=(x,z,room)=>abs(x-stream(-z))>room;
  // Open places beside the trail: metres along, to the right, and how wide.
  // Only grass and flowers grow there. The one at 129 m is dry, the others
  // reach into the river and suit guests that float.
  const glades=[[50,7,2.4],[129,7,2.6],[205,-7.4,2.6],[313,7,2.4]].map(([s,x,r])=>[spot(s,x),r]), lowly=new Set(['lawn','meadow','daisy','violet','cup','pebble','crumb']);
  // Nothing in nature stands quite straight.
  const askew=k=>new V(R.gauss()*k,1,R.gauss()*k).normalize();
  // Tall grass stays short near the path, where the mat dives low.
  const put=(name,x,z,size,color,{turn=R()*TAU,y=height(x,z)-.04*size,tall=size,lean=0}={})=>{
    if(!lowly.has(name) && glades.some(([p,r])=>hypot(x-p.x,z-p.z)<r+.5*size)) return;
    if(name==='meadow' && abs(x-route.courseX(-z))<5.2) size=tall=min(size,.95);
    kinds[name](place(x,y,z,turn,size,lean?askew(lean):null,lean?1:0,tall),color);
  };
  // A lolly stands on its stick with its face to the riders.
  const lollipop=(p,h,r,color,turn)=>{
    if(glades.some(([o,room])=>hypot(p.x-o.x,p.z-o.z)<room+r)) return;
    const foot=()=>place(p.x,height(p.x,p.z),p.z,turn,1,up,1).multiply(new T.Matrix4().makeTranslation(0,h,0)), up=askew(.07), k=.075*r+.03;
    kinds.stick(foot().scale(new V(k,h+.4,k)));
    kinds.swirl(foot().scale(new V(r,r,r)),color);
  };
  const tree=(p,size)=>put(R()<.5?'flossA':'flossB',p.x,p.z,size,R.pick(['#e8508f','#e8508f','#5fa6e0','#a078d8','#f08a9c']),{tall:size*R.range(.9,1.15)});
  // Firs of whipped cream.
  const whip=(p,size,y=height(p.x,p.z)-.1)=>put('peak',p.x,p.z,size,R.pick(['#8fd0a4','#a6d48a','#f0a4c4','#f3e2c8']),{y,tall:size*R.range(1.2,1.7),lean:.05});
  // The old trees of the forest, in blossom.
  const elder=(p,size,color=R.pick(['#e0568f','#d8467f','#ea8f6a','#b06fd0']))=>{ const m=place(p.x,height(p.x,p.z)-.1,p.z,R()*TAU,size); kinds.trunk(m,'#7a4526'); kinds.crown(m,color); };

  function treat(s,x,back,size,kind,color=R.pick(bright)) {
    const p=spot(s,x,back), face=yaw(s)+(x>0?-.35:.35)+R.gauss()*.25;
    if(!dry(p.x,p.z,3.5+size*.4)) return;
    if(kind==='lollies') for(const [dx,dz,h,r] of [[0,0,2.7,1],[1.15,-.7,1.9,.7],[-1.05,-.5,1.55,.6]])
      lollipop(spot(s,x+dx*size,back+dz*size),h*size,r*size,dx?R.pick(bright.filter(c=>c!==color)):color,face);
    else if(kind==='gumdrops') for(const [dx,dz,k] of [[0,0,1.25],[1.05,.3,.85],[-.95,.4,.95],[.25,1.05,.65]]) { const q=spot(s,x+dx*size,back+dz*size); put('gumdrop',q.x,q.z,size*k,dx||dz?R.pick(bright):color,{lean:.12}); }
    else if(kind==='canes') for(const [dx,k,turn] of [[-.15,1,0],[.4,.82,PI]]) { const q=spot(s,x+dx*size,back); put('cane',q.x,q.z,size*k,dx>0?R.pick([mint,pink,cherryRed]):cherryRed,{turn:face+turn,lean:.08}); }
    else if(kind==='macarons') { let y=height(p.x,p.z)-.1; for(let i=0;i<3+(size>1.1);i++) { put('macaron',p.x+R.gauss()*.12*size,p.z+R.gauss()*.12*size,size*(1-.08*i),R.pick(pastel),{y}); y+=1.02*size*(1-.08*i); } }
    else if(kind==='doughnut') { const k=size*1.05; put('ring',p.x,p.z,k,R.pick([pink,'#e8609c',sky,mint,'#5a2a12']),{turn:face,y:height(p.x,p.z)+.82*k}); }
    else if(kind==='marshes') for(const [dx,dz,k,y] of [[0,0,1.2,0],[1,.35,1,0],[-.9,.5,.95,0],[.15,.1,.95,.8]]) { const q=spot(s,x+dx*size,back+dz*size); put('marsh',q.x,q.z,size*k,R.pick(['#f4ebe2','#f0a4c4','#f0d08a','#a4d4ea']),{y:height(q.x,q.z)-.06+y*size,lean:.14}); }
    else if(kind==='lolly') for(const [dx,k,turn] of [[0,1,0],[1.5,.8,-.3]]) { const q=spot(s,x+dx*size,back-dx*.4); put('lolly',q.x,q.z,size*k,dx?R.pick(bright):color,{turn:face+turn,lean:.07}); }
    else if(kind==='floss') { tree(p,size*1.1); if(R()<.6) tree(spot(s,x+2.6*size,back-1.6*size),size*.8); }
    else if(kind==='cupcake') put('cupcake',p.x,p.z,size,R.pick(pastel));
    else if(kind==='scoops') for(const [dx,dz,k] of [[0,0,1.5],[1.7,.3,1.1],[-1.5,.5,1.2]]) { const q=spot(s,x+dx*size,back+dz*size); put(R.pick(['scoop','fudge','berry']),q.x,q.z,size*k,R.pick(['#f08fb4','#f0dcb4','#86d8b4','#f0c26a']),{y:height(q.x,q.z)}); }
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
  treat(0,-3.7,-6.6,.6,'marshes');
  for(const side of [-1,1]) for(let s=9,last='';s<length-14;s+=R.range(4.6,6.6)) {
    // Quiet behind the riders on the choose screen, more to see farther on.
    const calm=s<48, kind=R.pick((calm?['floss','gumdrops','marshes']:['lollies','gumdrops','canes','macarons','doughnut','marshes','lolly','floss','cupcake','gumdrops','lollies']).filter(k=>k!==last));
    last=kind;
    if(clearOf(s,5)) treat(s,side*(calm?R.range(8.4,10.4):R.range(6.4,8.6)),0,R.range(.78,1.12),kind);
    if(R()<.9) treat(s+2.4,side*R.range(12,18),0,R.range(1.3,2),R.pick(calm?['floss','floss','scoops']:['lollies','floss','scoops','doughnut','canes','lolly','cupcake','floss']));
  }
  await breathe();
  // Meadows and crumbs by turns, with ferns, bushes and flowers along the edge.
  for(let s=-9;s<length+30;s+=.6) for(const side of [-1,1]) {
    const x=side*R.range(2.5,11), p=spot(s+R.gauss()*.4,x), k=R(), edge=abs(x)>4.7;
    if(!dry(p.x,p.z,3.3)) continue;
    const near=r=>{ const a=R()*TAU, d=R.range(.15,1)*r; return [p.x+d*cos(a),p.z+d*sin(a)]; }, lush=noise.n2(p.x*.09+7,p.z*.09);
    if(lush>-.16) for(let i=0;i<5;i++) put(edge && i<3?'meadow':'lawn',...near(.9),R.range(1.1,edge?2.1:1.7),R.pick(greens),{lean:.1});
    else for(let i=0;i<2;i++) put('pebble',...near(.9),R.range(.05,.2),R.pick(chocolates));
    if(k<.2) { const c=R.pick(blooms), kind=R.pick(['daisy','violet','cup']); for(let i=0;i<4;i++) put(kind,...near(.7),R.range(1.4,2.3),c,{lean:.12}); }
    if(edge && k>.55) put(k>.8?'plume':'fern',...near(.6),R.range(.9,1.7),R.pick(leaves),{lean:.1});
    if(abs(x)>6.4 && k>.3 && k<.55) put(k<.42?'bush':'bilberry',p.x,p.z,k<.42?R.range(.8,1.5):R.range(2,3.4),R.pick(leaves));
    if(abs(x)>5.6 && k>.94) put('boulder',...near(1),R.range(.3,.8),R.pick(chocolates),{lean:.3});
    if(R()<.4) put('crumb',...near(1.4),R.range(.8,1.4),R.pick(confetti),{y:height(p.x,p.z)+.05});
  }
  await breathe();
  // Farther out it grows taller, and turns into a wood of floss and blossom.
  for(let s=-14;s<length+60;s+=1.5) for(const side of [-1,1]) {
    const x=side*R.range(10.5,30), p=spot(s,x), k=R();
    if(!dry(p.x,p.z,4)) continue;
    if(k<.42) put('bush',p.x,p.z,R.range(1.2,2.4),R.pick(leaves));
    else if(k<.6) put('sapling',p.x,p.z,R.range(1.2,2.6),R.pick(leaves),{lean:.06});
    else if(k<.74) whip(p,R.range(1.1,2.1));
    else if(k<.92) for(let i=0;i<4;i++) put('meadow',p.x+R.gauss()*1.6,p.z+R.gauss()*1.6,R.range(1.6,2.8),R.pick(greens));
    else put('boulder',p.x,p.z,R.range(.6,1.6),R.pick(chocolates),{lean:.3});
  }
  for(const side of [-1,1]) for(let s=26;s<length+50;s+=R.range(8,13)) { const p=spot(s,side*R.range(22,40)); if(dry(p.x,p.z,6)) elder(p,R.range(.42,.66)); }
  await breathe();
  // Pebbles, reeds and a little whipped cream along both banks of the river.
  for(let north=-26;north<800;north+=.5) for(const side of [-1,1]) {
    const lean=(stream(north+1)-stream(north-1))/2, k=R(), x=stream(north)+side*R.range(2.8,3.9)*Math.sqrt(1+lean*lean), q=[x+R.gauss()*.3,-north+R.gauss()*.3];
    put('pebble',...q,R.range(.07,.3),R.pick(chocolates),{y:height(...q)});
    if(k<.34) put('meadow',x,-north,R.range(1,1.9),R.pick(greens),{lean:.12});
    else if(k<.42) put('dollop',x,-north,R.range(.45,.85),R.pick(['#f6e8dc','#f0a4c4']),{y:height(x,-north)-.02,lean:.1});
    else if(k<.47) put('boulder',x,-north,R.range(.3,.6),R.pick(chocolates),{lean:.4});
  }
  await breathe();
  // Hills of layer cake on both sides with a wood on top, mountains of ice
  // cream behind them.
  const over=curve([...hillside].reverse().slice(0,6));
  for(const side of [-1,1]) for(let s=-22,i=side>0?1:0;s<length+120;s+=R.range(17,25),i++) {
    const p=spot(s,side*R.range(40,60)), w=R.range(13,20), seed=i%2?1:4;
    if(side>0 && s>112 && s<178) continue;
    const m=place(p.x,height(p.x,p.z)-w*.12,p.z,R()*TAU,w,null,0,w*R.range(.85,1.25)), top=hilltop(noise,seed);
    kinds[i%2?'hillA':'hillB'](m,pastel[(i*2+(side>0))%pastel.length]);
    for(let j=0;j<7;j++) {
      const a=R()*TAU, k=R.range(.1,.74), [r,y]=top(a,k,over(k)), q=new V(r*cos(a),y,-r*sin(a)).applyMatrix4(m);
      if(j>4) { whip(q,R.range(1.6,2.6),q.y-.25); continue; }
      put(j<3?R.pick(['flossA','flossB']):'bush',q.x,q.z,j<3?R.range(1.3,2.1):R.range(2.4,4),j<3?R.pick(['#e8508f','#5fa6e0','#a078d8','#f08a9c']):R.pick(leaves),{y:q.y-.25});
    }
  }
  const mountain=(x,z,w,kind,first)=>{
    const y=height(clamp(x,-80,80),z)-w*.2;
    if(kind==='whip') { put('peakBig',x,z,w,R.pick(['#f0a4c4','#f3e2c8']),{y,tall:w*1.05}); put('gumdrop',x+.02*w,z,w*.2,cherryRed,{y:y+w*1.9}); return; }
    const flavours=[['fudge','#f0dcb4'],['berry','#f0a0c0'],['scoop','#74d0ac'],['scoop','#ee86ae'],['fudge','#f0c26a']], f=first??floor(R()*5);
    for(const [dx,dy,dz,k,i] of [[-.72,.2,.1,.92,0],[.74,.12,.2,.84,1],[.02,.2,-.5,.95,2],[0,1.12,0,.82,3]]) { const [n,c]=flavours[(f+i)%5]; put(n+'Big',x+dx*w,z+dz*w,w*k,c,{y:y+dy*w}); }
    put('gumdrop',x,z,w*.26,cherryRed,{y:y+w*2.12});
  };
  for(const side of [-1,1]) for(let s=30,i=side>0;s<length+60;s+=R.range(52,70),i=!i) { const p=spot(s,side*R.range(74,92)); mountain(p.x,p.z,R.range(9,12.5),i?'whip':'scoops'); }
  // Three scoops, sauce and a cherry against the sky of the choose screen.
  const sundae=spot(146,34);
  mountain(sundae.x,sundae.z,9,'scoops',2);
  await breathe();

  // What the riders fly around, in each opening's own frame.
  const stands=new Map(), world=new V();
  const plants=(g,name,x,y,z,size,color,turn=0,tall=size)=>{ world.set(x,y,z).applyMatrix4(g.matrixWorld); kinds[name](place(world.x,world.y,world.z,g.rotation.y+turn,size,null,0,tall),color); };
  const lollyAt=(g,x,y,z,r,color)=>{ plants(g,'swirl',x,y,z,r,color); plants(g,'stick',x,y,z,.07*r+.05,undefined,0,y+4); };
  const tower=(g,x,rows,k)=>{ for(let i=0;i<rows;i++) plants(g,'macaron',x+.12*sin(2*i),-2.7+i*k,0,k,pastel[(i+rows)%pastel.length],i); };
  const rainbow=sours();
  const build={
    36(g) {
      lollyAt(g,1.25,1.05,0,1.75,pink);
      lollyAt(g,-6.95,1.2,0,1.75,lemon);
      for(const [x,z,k,c] of [[.4,.9,.8,cherryRed],[2.1,1,1,mint],[-6.2,.9,.9,grape]]) plants(g,'gumdrop',x,-2.55,z,k,c);
    },
    74(g) { 
      // Wide enough for the camera, which follows a little higher than the mat.
      shape(dyed(doughnut({hole:3.02,tube:1.1,around:96,sides:30,sprinkles:120,seed:9}),'#e2447f'),glazed,g,2.68,.82);
    },
    112(g) {
      for(const [name,x,y,z,k,c] of [['scoop',0,-1.8,0,2,'#ee86ae'],['fudge',-3,-1.8,-.2,2.05,'#f0dcb4'],['berry',3,-1.88,-.2,2.1,'#86d8b4'],['scoop',-1.6,-2.5,1.7,1.4,'#f0dcb4'],['scoop',1.7,-2.52,1.8,1.45,'#86bfe8'],
        ['berry',-6.3,-1.1,-.4,2.7,'#ee86ae'],['fudge',6.4,-1,-.4,2.75,'#f0c26a'],['scoop',-9.6,-2,-1,2.6,'#74d0ac'],['scoop',9.8,-1.9,-1,2.6,'#ee86ae']]) plants(g,name,x,y,z,k,c,x);
      shape(cherry(),sweet,g,-6.3,2,-.4,0,.62);
      shape(cherry(),sweet,g,6.4,2.2,-.4,1,.62);
    },
    150(g) {
      // A wafer bridge crosses the river here, low over the chocolate.
      const deck=loft(41,20,(u,v)=>{
        const a=v*TAU, x=-7.6+15.2*u, y=1.62-2.05*(abs(x)/7.6)**2.2, c=cos(a), s=sin(a), k=(abs(c)**5+abs(s)**5)**-.2;
        return [x,y+.36*c*k,-1.5*s*k,tone('#9a5520','#d08f45',.55+.45*c)];
      });
      shape(deck,wafer,g);
      shape(join([-1,1].flatMap(z=>[tube(Array.from({length:13},(_,i)=>{ const x=-7.4+14.8*i/12; return [x,2.08-2.05*(abs(x)/7.6)**2.2,z*1.38,.2]; }),'#f6ebe0',{steps:44,sides:10}),
        ...Array.from({length:19},(_,i)=>{ const x=-5.4+i*.6, y=1.95-2.05*(abs(x)/7.6)**2.2; return tube([[x,y,z*1.5,.15],[x,y-.32-.16*sin(i*2.1),z*1.56,.13]],'#f6ebe0',{steps:2,sides:8,ends:3}); })])),cream,g);
      for(const s of [-1,1]) {
        for(const [y,k] of [[-3.7,1.9],[-2.35,1.75],[-1.1,1.6]]) plants(g,'macaron',s*6.3,y,0,k,s>0?(y>-2?'#ee86ae':y>-3?'#7fd0ac':'#eebc62'):(y>-2?'#86bce6':y>-3?'#ee86ae':'#b094dc'),0,k*.8);
        for(const [x,y] of [[2.2,2],[4.4,1.55]]) plants(g,'gumdrop',s*x,y-.05,.95,.52,x<3?cherryRed:lime);
        plants(g,'cane',s*7.2,-.4,1.2,.85,cherryRed,s>0?PI:0);
      }
      plants(g,'gumdrop',0,2.05,.95,.6,lemon);
    },
    188(g) {
      // Two canes lean together into a heart.
      for(const s of [-1,1]) {
        const c=tube([[2.72,-3.4,0,.34],[2.72,-1,0,.34],[2.74,1.2,0,.34],[2.6,2.7,0,.34],[2.05,3.75,0,.34],[1.15,4.2,0,.34],[.36,3.82,0,.34],[.06,3.1,0,.32]].map(([x,y,z,r])=>[s*x*1.07,y,z,r]),'#fff',
          {steps:64,sides:20,ends:4,twist:s*6.5,cap:(u,v)=>{ const k=1-4*abs(v*2-floor(v*2)-.5); return [k>0?'#f6e8d6':s>0?cherryRed:pink,1]; }});
        shape(c,sweet,g,2.78,0,.02*s);
      }
      for(const [x,z,k,c] of [[-1.05,.3,1.15,mint],[-2.3,-.2,1.5,lemon],[-1.6,1.1,.75,cherryRed],[6.9,.2,1.3,sky],[8.1,-.3,1.6,tangerine]]) plants(g,'gumdrop',x,-2.6,z,k,c);
    },
    226(g) {
      for(const [x,z,k,c] of [[2.8,.6,.95,lemon],[4,-.2,1.35,pink],[-6,.6,.9,sky],[-7.3,-.1,1.4,lime]]) plants(g,'gumdrop',x,-2.6,z,k,c);
    },
    264(g) {
      for(const [x,z,k,c] of [[0,0,1.52,'#e8679c'],[-3.35,-.2,1.52,'#f0d9ac'],[3.35,-.2,1.52,'#74cba8'],[-6.9,-.6,2.2,'#a98ada'],[6.9,-.6,2.2,'#ee8fae']]) plants(g,'cupcake',x,-2.62,z,k,c,x);
    },
    302(g) {
      shape(rainbow,sour,g,0,.06);
      for(const s of [-1,1]) for(const [x,z,k,c] of [[7.2,1,1.2,s>0?pink:mint],[5.6,1.5,.8,lemon],[8.6,.2,1.5,s>0?sky:grape]]) plants(g,'gumdrop',s*x,-2.7,z,k,c);
    },
    340(g) {
      let y=-2.7;
      ['#ee86ae','#eebc62','#7fd0ac','#b094dc','#ee86ae','#86bce6'].forEach((c,i)=>{ const k=1.22-.03*i; plants(g,'macaron',-.72+.1*sin(i*2.2),y,.08*cos(i*1.7),k,c,i,k*.95); y+=1.04*k*.95-.03; });
      lollyAt(g,7.1,1,0,1.8,grape);
      lollyAt(g,9.7,.2,-.8,1.3,cherryRed);
      for(const [x,z,k,c] of [[-2.6,.2,1.2,tangerine],[-3.7,-.4,1.5,sky],[6.3,1,.9,mint]]) plants(g,'gumdrop',x,-2.6,z,k,c);
    },
    // From the gumdrop steps to a pair of tall wafer towers.
    406(g) {
      for(let i=-5;i<=5;i++) {
        const k=1.8+.29*abs(i);
        plants(g,'gumdrop',i*1.95,-2.6,.38*cos(i),k,bright[(i+5)%bright.length],i,k*1.4);
        plants(g,'dollop',i*1.95,-2.66+k*1.4,.38*cos(i),k*.49,'#fff2dc');
      }
    },
    449(g) {
      tower(g,-7,7,1.4); tower(g,.95,6,1.3);
      lollyAt(g,-7,8,0,1.65,grape);
      lollyAt(g,.95,6.6,0,1.5,mint);
    },
    // Duck under a double rainbow over the chocolate river.
    492(g) {
      shape(rainbow,sour,g,0,.23);
      shape(rainbow,sour,g,0,1.3,-1.7,0,1.14);
      for(const side of [-1,1]) plants(g,'peak',side*7.5,-3.3,0,2.1,'#ffefe1');
    },
    532(g) {
      for(const x of [-.9,6.7]) {
        plants(g,'cupcake',x,-2.6,0,2.1,x<0?mint:cherryRed);
        lollyAt(g,x,3.8,-.25,1.9,x<0?lemon:sky);
      }
    },
    575(g) {
      for(const x of [-6.4,.95]) {
        plants(g,'cane',x,-2.62,0,1.83,x<0?mint:pink,x<0?PI:0);
        for(let i=0;i<4;i++) plants(g,'marsh',x,-2.6+.82*i,0,1.2,pastel[i],i);
      }
    },
    616(g) {
      for(let i=-3;i<=3;i++) {
        const k=abs(i)>1?1.7:1.16;
        tower(g,i*3,abs(i)>1?3:2,k);
        plants(g,'dollop',i*3,-2.7+(abs(i)>1?3:2)*k,0,k*1.2,'#fff2dc');
      }
    },
    // A row of peppermint wheels bridges the second crossing.
    660(g) {
      for(let i=-4;i<=4;i++) plants(g,'swirl',1.73*i,2.05-.07*i*i,0,.94,i%2?mint:cherryRed);
      for(const side of [-1,1]) tower(g,side*6.8,3,1.2);
    },
    702(g) {
      lollyAt(g,-1.1,.85,0,1.82,tangerine);
      for(const x of [-4.6,7.8]) plants(g,'peak',x,-2.6,0,2.68,x<0?'#ffb5d3':'#a0e9cc');
    },
    740(g) {
      for(const side of [-1,1]) {
        tower(g,side*6.4,5,1.55);
        plants(g,'peak',side*6.4,5,0,1.8,'#ffefe1');
        plants(g,'berry',side*3,-2.65,0,2.3,'#fce5b5');
      }
      plants(g,'fudge',0,-2.5,0,2.1,'#f7adc4');
      shape(cherry(),sweet,g,0,.12,0,0,.54);
    }
  };
  const glazed=clay({gloss:.6,paint:.06,shine:60,skin:{map:'uEarth',size:1.1,bump:1.2,dark:.66,light:1.28,hollow:.4,cover:[.08,1]}});
  const sour=clay({gloss:.14,jelly:.14,skin:{map:'uEarth',size:2.4,bump:1.5,dark:.72,light:1.35,hollow:.25},finish:glitter});
  for(const gate of turns) {
    const g=frame(gate.s);
    g.rotation.order='YXZ';
    build[gate.s](g);
    stands.set(gate.s,g);
    await breathe();
  }

  // Gingerbread houses along the way, most of them in the village.
  const homes=[];
  for(const c of ['#ea5c94','#f3e6d8','#74c4e0']) { homes.push(await house(c,homes.length+1,breathe)); await breathe(); }
  for(const [s,x,i,k=1] of [[25,-15.5,0,1.25],[57,14,1,1.1],[172,-14,2,1.15],[181,12.5,0,1.1],[196,-12,1,1.2],[204,13.5,2,1.2],[213,-15,0,1.3],[279,14.5,1,1.15],[322,13,0,1.1],
    [438,-13,1,1.3],[516,12,2,1.5],[545,-12,0,1.15],[561,-11,2,1.1],[650,-12,0,1.1],[681,-14,2,1.4],[711,14,1,1.3],[726,13,0,1.25]]) {
    const p=spot(s,x), turn=yaw(s)+(x<0?.85:-.85);
    shape(homes[i],baked,scene,p.x,height(p.x,p.z)-.12,p.z,turn,k);
  }
  const [walls,hats]=await castle(breathe), fort=frame(length+57);
  fort.position.y=height(fort.position.x,fort.position.z)+.4;
  shape(walls,baked,fort,0,0,0,0,1.14);
  shape(hats,cone,fort,0,0,0,0,1.14);
  // The short flight still lands at the castle. Reuse its meshes, keeping
  // the shadow of these distant walls off the road the longer flight takes.
  const shortFort=workshop(scene,route,midpoint).frame(midpoint+57);
  shortFort.position.y=height(shortFort.position.x,shortFort.position.z)+.4;
  for(const part of fort.children) {
    const copy=part.clone();
    copy.layers.disable(1);
    shortFort.add(copy);
  }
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

  await breathe();
  await plant(breathe);
  await breathe();
  // Each stretch has its own flavour of icing, over crumbs of biscuit, ginger
  // or chocolate. The icing is gone by the river, on steep ground and in spots.
  const along=list=>n=>{ let i=0; while(i<list.length-2 && n>list[i+1][0]) i++; const [a,c]=list[i],[b,d]=list[i+1]; return tone(c,d,smooth(a,b,n)); };
  const flavour=along([[-40,'#e07ea6'],[40,'#e07ea6'],[74,'#e8b0b8'],[102,'#7cc8a2'],[126,'#7cc8a2'],[168,'#e8a07c'],[206,'#e8a07c'],[238,'#74c49c'],[262,'#a98ad6'],[290,'#e07ea6'],[330,'#e6a08a'],[366,'#e07ea6'],
    [423,'#9b8ddd'],[463,'#7acddd'],[514,'#7cc8a2'],[562,'#efb89b'],[607,'#f2dcba'],[646,'#81ccae'],[690,'#be8fd5'],[735,'#e07ea6']]);
  const biscuit=along([[-40,'#b9793a'],[80,'#b9793a'],[104,'#5e3219'],[130,'#5e3219'],[166,'#8a4c1e'],[210,'#8a4c1e'],[246,'#5e3219'],[272,'#5e3219'],[300,'#b9793a'],
    [418,'#b9793a'],[470,'#5e3219'],[535,'#8a4c1e'],[577,'#663520'],[644,'#844521'],[725,'#b9793a']]);
  scene.add(...await groundStrips(route,[-88,-66,-50,-39,-31,-25,-21,-17.5,-15,-13,-11.4,-10,-8.8,-7.7,-6.6,-5.5,-4.4,-3.3,-2.2,-1.1,0,1.1,2.2,3.3,4.4,5.5,6.6,7.7,8.8,10,11.4,13,15,17.5,21,25,31,39,50,66,88],[34,-920],1.1,icing,(x,y,z,d)=>{
    const shore=abs(x-stream(-z)), steep=hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5));
    return [tone(flavour(-z),'#f2e0d6',.16*(1-smooth(3,14,abs(d)))+.2*noise.n2(x*.09,z*.09)),biscuit(-z),max(4.3-shore,-1.15+2.2*noise.n2(x*.062+3,z*.062)+3*smooth(.32,.62,steep)*smooth(5,9,shore))];
  },breathe));
  await breathe();
  for(let a=-30;a<900;a+=80) {
    const strip=loft(41,25,(u,v)=>{ const n=a+80*u, x=stream(n)+(v-.5)*7.4, y=river(n); return [x,y,-n,'#84451f','#fff',min(height(x,-n)-y,0)-.001]; },{open:true});
    const m=new T.Mesh(strip,chocolate);
    m.renderOrder=1;
    scene.add(m);
  }

  const back=dome(`
    // Heaped clouds, white where the light falls and lilac below. They thin out
    // toward the top of the sky.
    float az=atan(r.x,-r.z);
    vec2 q=vec2(az*2.1+uTime*.0016,r.y*3.1);
    #define heap(p) (.62*texture2D(uNoise,(p)*.17).a+.27*texture2D(uNoise,(p)*.41+.3).a+.13*texture2D(uNoise,(p)*1.07+.7).a)
    float d0=heap(q), lit=clamp(.62+(d0-heap(q+vec2(-.12,.16)))*4.5,0.,1.);
    float puff=smoothstep(.555,.62,d0+.05*exp(-pow((r.y-.2)*5.,2.))-.1*smoothstep(.35,.8,r.y));
    c=mix(c,mix(vec3(.74,.60,.86),vec3(1.2,1.08,1.02),lit),puff*smoothstep(0.,.07,r.y)*.94);
    c+=vec3(1.,.8,.6)*pow(max(dot(r,normalize(vec3(uL.x,.18,-.5))),0.),8.)*.14;
    // A rainbow over the end of the trail. It grows as the friends come closer.
    float d=acos(dot(r,normalize(vec3(-.13+.4*(uBow-.46),-.25,-1.)))), k=(uBow-d)/(.17*uBow);
    if(k>-.1 && k<1.1){
      float i=clamp(k,0.,.9999)*6., f=fract(i);
      vec3 bow=mix(uBands[int(i)],uBands[min(int(i)+1,5)],smoothstep(.45,1.,f));
      c=mix(c,bow*1.1+.06,smoothstep(-.08,.12,k)*smoothstep(1.08,.88,k)*smoothstep(-.03,.07,r.y)*.86);
    }
    // Two far ranges of cream, the nearer one darker, with icing on the tops.
    for(int i=0;i<2;i++){
      float n=float(i), a=az*(1.+.35*n)+n*.41;
      float top=mix(.115,.062,n)*(.35+1.5*texture2D(uNoise,vec2(a*.33,.13+.4*n)).r)+.028*(texture2D(uNoise,vec2(a*1.1,.31+.3*n)).a-.5)+.012*(texture2D(uNoise,vec2(a*3.1,.6)).a-.5);
      float flank=texture2D(uNoise,vec2(a*1.9+r.y*3.,r.y*2.2+n*.3)).a, cap=smoothstep(.0,.014,r.y-top*(.62+.5*(flank-.5)));
      vec3 body=mix(mix(vec3(.62,.42,.60),vec3(.86,.62,.66),flank),mix(vec3(.86,.72,.86),vec3(1.05,.95,.9),smoothstep(.35,.6,flank)),cap);
      c=mix(c,mix(body,air(vec3(r.x,.03,r.z)),mix(.62,.4,n)),smoothstep(.0025,-.0025,r.y-top)*smoothstep(-.06,-.01,r.y));
    }`);
  scene.add(back);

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
    [431,-6.6,0,1.35,sky],[472,7,0,1.25,lemon],[530,-5.4,0,1.1,grape],[594,7,0,1.2,lime],[635,6.2,0,1.3,sky],[682,-7,0,1.4,pink],[717,7,0,1.25,cherryRed],
    ...[midpoint,length].flatMap(end=>[[end,-7.4,-10,1.25,lime],[end,7.6,-10.4,1.25,cherryRed],[end,-10.8,-15.5,1.35,tangerine],[end,5.2,-19.5,1.3,sky]])].map(([s,x,z,k,c],i)=>{
      const p=spot(s,x,z), stand=s===226 && x>0;
      return {s:s-z,x:p.x,z:p.z,y:stand?at(226).y-2.62:height(p.x,p.z)-.03,k,c,turn:yaw(s)+PI+(stand?0:clamp(x*-.055,-.6,.6)),i};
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

  await bake(renderer,scene,[-52,48],[-8,18],[30,-810],touch?[1024,4096]:[1536,4096],breathe);
  return {
    scene, eye:1.15,
    obstacle(group,gate) {
      const g=stands.get(gate.s);
      if(g.children.length) group.add(...g.children);
      scene.remove(g);
    },
    update(s,time,dt,camera,finish=length) {
      const mat=scene.getObjectByName('Ellie')?.parent;
      shared.uTime.value=time;
      if(mat) shared.uRide.value.set(mat.position.x,mat.position.y,mat.position.z,mat.rotation.y);
      shortFort.visible=finish===midpoint;
      shared.uBow.value=.46+.1*smooth(200,finish,s);
      // A soft haze behind the riders before and after the flight.
      const rest=1-smooth(2,34,s)+.7*smooth(finish-18,finish,s);
      shared.uFog.value.set(.0066+.0034*rest,18-6*rest);
      back.position.copy(camera.position);
      view(camera.position);
      const joy=smooth(finish-14,finish-2,s);
      for(const b of crowd) if(b.s-s>-9 && b.s-s<80) pose(b,time,b.s>finish?joy:0);
      bodies.instanceMatrix.needsUpdate=paws.instanceMatrix.needsUpdate=true;
    }
  };
}
