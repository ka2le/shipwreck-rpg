// High above a sea of clouds: round snowy peaks, blue ice, penguins on their ledges and balloons in the sun.
import * as THREE from 'three';
import { Geo, Rand, TAU, place, smooth } from '../valley-01/util.js';
import { length } from './flight.js';
import { routes } from './routes.js';
import { Clay, clay, crownPaint, pine, rgb } from './clay.js';
import { crowd, egg, face, snowman, toy } from './friends.js';
import { daylight } from './daylight.js';
import { drift, glitter } from './air.js';
import { garden } from './garden.js';
import { createSky } from './sky.js';

const route=routes.rush, {at,heading,courseX}=route;
const { abs, sin, cos, max, min }=Math;
const haze='#d6edff';
const snowy=crownPaint(['#b9d3f7','#eef6ff','#ffffff'],0), slate=['#6a63ad','#8f88cf','#b7b2ea'].map(rgb);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const beside=(s,d)=>{ const a=heading(s), over=s<0 ? s : max(0,s-length), p=at(s); p.x+=d*cos(a)-over*sin(a); p.z-=d*sin(a)+over*cos(a); return p; };

function mountains(noise,texture) {
  const half=[0,9,18,27,37,48,60,74,90,108,130,156,188,226,272,330,400,490,620], across=[...half.slice(1).map(v=>-v).reverse(),...half];
  const g=new Geo(), P=[], rows=136;
  for(let i=0;i<rows;i++) {
    const north=-110+i*7.6, mid=courseX(min(400,max(-30,north)));
    for(const d of across) {
      const x=mid+d, z=-north, belt=smooth(26,170,abs(d)), far=smooth(415,640,north);
      const big=noise.ridge(x*.0062,z*.0068,3), small=noise.fbm(x*.021,z*.023,3);
      const range=74+150*big+26*small+16*cos(z*.043)+far*40, gorge=24+26*big+14*small;
      P.push(x,gorge+(range-gorge)*max(belt,far),z);
    }
  }
  g.surface(rows,across.length,P,false,()=>[0,0],()=>[]);
  const color=c=>({value:new THREE.Color(c)}), m=new THREE.MeshLambertMaterial();
  m.customProgramCacheKey=()=>'round-peaks';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uNoise:{value:texture},uA:color('#655fae'),uB:color('#9d97dc'),uSnow:color('#ffffff'),uDip:color('#d9e8ff')});
    shader.vertexShader='varying vec3 vWP,vUp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=position; vUp=normal;');
    shader.fragmentShader='uniform sampler2D uNoise; uniform vec3 uA,uB,uSnow,uDip; varying vec3 vWP,vUp;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 wide=texture2D(uNoise,vWP.xz*.0061).rgb, mid=texture2D(uNoise,vWP.xz*.027+vWP.y*.013).rgb;
      float band=.5+.5*sin(vWP.y*.5+wide.r*11.);
      vec3 c=mix(uA,uB,smoothstep(.2,.8,band*.6+mid.g*.5));
      float cover=normalize(vUp).y+(mid.r-.5)*.34+(wide.g-.5)*.3-mix(.8,.56,smoothstep(70.,190.,vWP.y));
      c=mix(c,uA*.92,smoothstep(-.05,.0,cover)*.4);
      diffuseColor.rgb=mix(c,mix(uDip,uSnow,smoothstep(.0,.2,cover)),smoothstep(-.004,.016,cover));`);
  };
  const mesh=new THREE.Mesh(g.build(),m);
  mesh.name='round-peaks';
  mesh.frustumCulled=false;
  return mesh;
}

// A soft floor for the sea of clouds. The rounder ones that stand out of it are planted like trees.
function mist(noise) {
  const g=new Clay(), P=[], C=[], nx=54, nz=70, low=rgb('#c5dafb'), high=rgb('#ffffff');
  for(let i=0;i<nz;i++) for(let j=0;j<nx;j++) {
    const x=-430+j*16, z=130-i*14, q=noise.fbm(x*.021,z*.021,3);
    P.push(x,88+15*q,z); C.push([...mix(low,high,min(1,max(0,.45+q*.9))),0]);
  }
  g.surface(nz,nx,P,false,()=>[0,0],(i,j)=>[C[i*nx+j]]);
  const mesh=new THREE.Mesh(g.build(),clay({rimK:.1}));
  mesh.frustumCulled=false;
  mesh.name='mist';
  return mesh;
}
const cloud=(seed,n)=>{
  const R=Rand(seed), list=[[0,0,0,1,.62]];
  for(let i=0;i<6;i++) { const a=i/6*TAU+R(), r=R.range(.75,1.15); list.push([cos(a)*r,-.12+R()*.1,sin(a)*r*.8,R.range(.5,.74),.68]); }
  return new Clay().puffs(list,{n,bump:.05,crease:.22,paint:crownPaint(['#bcd2fa','#f3f8ff','#ffffff'],0),seed}).build();
};

// A pillar of layered rock, one metre across at the top, with a thick cushion of snow.
function pillar(g,seed,{x=0,y=0,z=0,w=1,d=1,deep=14,n=18,cap=true}={}) {
  const R=Rand(seed), wave=R()*6, P=[], tone=[];
  const rows=[[.93,.05],[1,-.12],[.97,-.36],[.88,-.5],[1.02,-.62],[1.05,-.95],[.93,-1.12],[1.1,-1.28],[1.16,-1.8],[1.02,-2.05],[1.24,-2.3],[1.4,-3.4],[1.3,-3.8],[1.6,-4.4],[1.95,-7],[2.8,-deep]];
  rows.forEach(([r,h],i)=>{ for(let j=0;j<n;j++) {
    const a=-j/n*TAU, k=r*(1+.09*sin(a*3+wave)+.05*sin(a*5+wave*2+h));
    P.push(x+cos(a)*k*w,y+h*w,z+sin(a)*k*d); tone.push(mix(slate[i%3 ? 1 : 0],slate[2],i%4===1 ? .8 : i%4===2 ? .45 : .12));
  } });
  g.surface(rows.length,n,P,true,()=>[0,0],(i,j)=>[[...tone[i*n+j%n],0]]);
  if(!cap) return g;
  const list=[[x,y+.02*w,z,w*.98,.22,d/w]];
  for(let i=0;i<7;i++) { const a=i/7*TAU+R()*.5, r=.74+.12*R(); list.push([x+cos(a)*r*w,y-.03*w,z+sin(a)*r*d,w*R.range(.3,.42),R.range(.5,.8)]); }
  return g.puffs(list,{n:4,bump:.06,crease:.2,paint:snowy,seed});
}

// Clear facets of blue ice.
function crystal(g,x,y,z,h,r,lean=0,yaw=0) {
  const low=rgb('#2f9df0'), mid=rgb('#6fd6ff'), top=rgb('#e6fbff'), n=6, ring=(k,q)=>Array.from({length:n},(_,i)=>{ const a=-i/n*TAU+yaw; return [x+lean*k*abs(h)+cos(a)*r*q,y+h*k,z+sin(a)*r*q]; });
  const rows=[ring(0,.86),ring(.5,1),ring(.76,.86)], tip=[x+lean*abs(h),y+h,z];
  const quad=(a,b,c,d,ca,cb,k)=>{
    const u=b.map((v,i)=>v-a[i]), v=c.map((q,i)=>q-a[i]);
    let m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; const l=Math.hypot(...m)*(h<0 ? -1 : 1) || 1; m=m.map(q=>q/l);
    const base=g.count, glow=.86+.28*k;
    for(const [p,q] of d ? [[a,ca],[b,ca],[c,cb],[d,cb]] : [[a,ca],[b,ca],[c,cb]]) g.v(...p,...m,0,0,[...q.map(e=>min(1,e*glow)),0]);
    const t=(e,f,o)=>h<0 ? g.tri(base+e,base+o,base+f) : g.tri(base+e,base+f,base+o);
    t(0,1,2); if(d) t(1,3,2);
  };
  for(let i=0;i<n;i++) {
    const j=(i+1)%n, k=(i*5%6)/6;
    quad(rows[0][i],rows[0][j],rows[1][i],rows[1][j],low,mid,k);
    quad(rows[1][i],rows[1][j],rows[2][i],rows[2][j],mid,mix(mid,top,.6),k);
    quad(rows[2][i],rows[2][j],tip,null,mix(mid,top,.7),top,k);
  }
}

function iceGate({x,dir,s}) {
  const R=Rand(s), g=new Clay(), side=Math.sign(x)||R.sign();
  if(x) {
    pillar(g,s,{x:-.95*side,y:1.75,w:1.12,d:1.3,n:16}); pillar(g,s+1,{x:7.7*side,y:.8,w:1.9,d:1.9,n:18});
    for(let i=0;i<5;i++) crystal(g,-side*R.range(.5,2.1),1.2,R.range(-.8,.8),R.range(1.6,4),R.range(.3,.5),-side*R.range(0,.22),R());
    for(let i=0;i<6;i++) crystal(g,side*R.range(6.9,8.8),.5,R.range(-.9,.9),R.range(1.4,3.8),R.range(.34,.6),side*R.range(0,.2),R());
    // An icy bough from one to the other frames the way through.
    g.limb([[-.9*side,2.9,0,.3],[1.2*side,4,0,.24],[4*side,4.25,0,.22],[7.4*side,2.6,0,.34]],t=>mix(rgb('#8fdcff'),rgb('#e4faff'),sin(t*3.14)),{sides:9,steps:16});
    for(let i=0;i<8;i++) { const t=(i+.6)/8.6, X=side*(-.6+7.4*t); crystal(g,X,3.55+.8*sin(t*3.14),0,-R.range(.35,.8),.11,0,R()); }
  } else if(dir==='Up') {
    pillar(g,s,{y:.22,w:5.2,d:1.7,n:26,deep:9});
    for(const q of [-1,1]) for(let i=0;i<6;i++) crystal(g,q*R.range(3,5),-.1,R.range(-.8,.9),R.range(1.2,3.6),R.range(.32,.62),q*R.range(0,.25),R());
  } else {
    for(const q of [-1,1]) { pillar(g,s+q,{x:q*7.4,y:1.7,w:2.4,d:2.3,n:18}); for(let i=0;i<4;i++) crystal(g,q*R.range(6.2,8.6),1.6,R.range(-.9,.9),R.range(1.4,3.4),R.range(.34,.6),q*R.range(-.05,.2),R()); }
    g.limb([[-7,.5,0,1.05],[-4,1.75,0,.86],[0,2.35,0,.78],[4,1.75,0,.86],[7,.5,0,1.05]],t=>mix(rgb('#58bff5'),rgb('#d6f6ff'),sin(t*3.14)),{sides:14,steps:26});
    const cap=[]; for(let i=0;i<9;i++) { const u=i/8*2-1; cap.push([u*5.6,3.02-1.25*u*u,0,.72,.46,1.1]); }
    g.puffs(cap,{n:4,bump:.05,crease:.2,paint:snowy,seed:s});
    for(let i=0;i<22;i++) { const X=R.range(-5.6,5.6); crystal(g,X,1.62-X*X*.042,R.range(-.45,.45),-R.range(.3,abs(X)>2.6 ? 1.6 : .45),R.range(.09,.2),0,R()); }
  }
  return g.build();
}

function airship(colors) {
  const g=new Clay(), n=10, shape=[[.16,-1.42],[.32,-1.2],[.62,-.82],[.88,-.38],[1,.08],[.95,.5],[.74,.84],[.42,1.03],[0,1.1]];
  for(let i=0;i<n;i++) {
    const c=[...rgb(colors[i%colors.length]),0], P=[];
    for(const [r,y] of shape) for(let j=0;j<4;j++) { const a=-(i+j/3)/n*TAU+TAU/4+TAU/n/2, q=r*(1+.025*sin(j/3*3.14)); P.push(cos(a)*q,y,sin(a)*q); }
    g.surface(shape.length,4,P,false,()=>[0,0],i=>[c.map((v,e)=>e<3 ? v*(.72+.28*min(1,i/4)) : v)]);
  }
  for(const [x,z] of [[1,1],[-1,1],[1,-1],[-1,-1]]) g.limb([[x*.2,-1.24,z*.2,.018],[x*.17,-1.72,z*.17,.018]],'#8a5a3a',{sides:4,steps:1});
  g.turned([[.17,-2.02],[.21,-1.98],[.24,-1.72],[.26,-1.7],[.24,-1.68],[.0,-1.7]],'#c9874a',{sides:14});
  g.limb(Array.from({length:9},(_,i)=>{ const a=i/8*TAU; return [cos(a)*.25,-1.7,sin(a)*.25,.035]; }),'#ffd98a',{sides:6,steps:16});
  face(g,egg(0,.1,0,1.01,.98,1.01),{size:.13,spread:.28,up:.1,low:-.14,wide:.24,mouth:'laugh'});
  return g.build();
}

export async function snowPeaks({noise,tex,shared,renderer,touch,breathe}) {
  const scene=new THREE.Scene(), R=Rand(4423);
  scene.name='snow-peaks';
  scene.background=new THREE.Color(haze);
  scene.fog=new THREE.FogExp2(haze,.0036);
  const day=daylight(scene,{renderer,shared},{from:[.5,.72,.5],color:'#fff3d6',sun:2.7,sky:'#d3e8ff',ground:'#c9c6ff',fill:2.35,shade:.45,size:1536});
  const sky=createSky({low:haze,mid:'#86c9ff',top:'#2f86ea',sun:[.42,.36,-1],glow:'#fff0c0',shine:.75,turn:.21});
  scene.add(sky.dome,mountains(noise,tex.noise));
  await breathe();
  const sea=mist(noise);
  scene.add(sea);
  await breathe();

  const plot=garden(scene,{thin:touch ? .9 : 1}), rock=[], crown=['#1f7d7a','#36a98f','#7fd9b0'];
  for(let i=0;i<3;i++) { rock.push(plot.kind('pillar-'+i,[[pillar(new Clay(),60+i).build(),260]],{cast:true})); await breathe(); }
  const pines=[51,52].map((seed,i)=>plot.kind('pine-'+i,[[pine(seed,{crown,snow:1}),50],[pine(seed,{crown,snow:1,n:7}),230]],{cast:true}));
  const puffs=[71,72].map((seed,i)=>plot.kind('cloud-'+i,[[cloud(seed,4),90],[cloud(seed,2),330]]));
  const glass=new Clay();
  for(let i=0;i<7;i++) { const a=i*2.4, r=i ? .5 : 0; crystal(glass,cos(a)*r,-.1,sin(a)*r,i ? R.range(.7,1.3) : 1.9,i ? .22 : .32,.0,a); }
  const gems=plot.kind('ice',[[glass.build(),120]],{cast:true,rimK:.7});
  await breathe();

  const glints=[], tops=[];
  // A rock whose snowy top lies `top` metres above the trail. Returns that spot for whoever stands there.
  function ledge(s,d,top,w,trees=0) {
    const p=beside(s,d), y=p.y+top;
    R.pick(rock)(place(p.x,y,p.z,R()*TAU,w));
    for(let i=0;i<trees;i++) {
      const a=R()*TAU, r=w*R.range(.45,.72);
      R.pick(pines)(place(p.x+cos(a)*r,y+.1*w,p.z+sin(a)*r,R()*TAU,R.range(.34,.52)*min(2.6,.7+w*.2)));
    }
    for(let i=0;i<w*3;i++) { const a=R()*TAU, r=w*Math.sqrt(R())*1.02; glints.push(p.x+cos(a)*r,y+w*(.23-.13*(r/w)**2),p.z+sin(a)*r); }
    tops.push([p.x,y+.21*w,p.z]);
    return y+.2*w;
  }
  // Tall towers farther out, and small ledges close by where the neighbours live.
  for(const [s,d,top,w] of [[6,-17,-4,6],[14,27,-6,8],[50,33,1,7],[65,-27,-9,7],[94,-22,6,8],[123,36,-18,10],[162,-22,12,7],[170,24,9,7],[201,21,2,6],
    [239,-36,-10,8],[275,31,-5,8],[317,-28,5,8],[354,-34,-6,8],[383,24,-7,8],[length+26,-22,1,8],[length+44,24,4,9]]) ledge(s,d,top,w,4);
  const cast={
    penguin:toy({fur:'#3d5bb0',belly:'#ffffff',feet:'#ffa62e',beak:'#ffa62e',wing:true,scarf:'#ff5f7d'}), chick:toy({fur:'#7fa6e8',belly:'#ffffff',feet:'#ffa62e',beak:'#ffb545',wing:true,hat:'beanie',hatColors:['#ffcf3a','#ffffff']}),
    bear:toy({fur:'#ffffff',belly:'#eaf4ff',inner:'#ffc4d2',ear:'bear',snout:'#ffffff',nose:'#3b3560',scarf:'#ffb02e'}), man:snowman()
  };
  await breathe();
  const yeti=toy({fur:'#dff1ff',belly:'#9fd0ff',inner:'#ffe3a0',ear:'horns',hat:'beanie',hatColors:['#ff6b8a','#ffffff'],look:{eyes:'big',mouth:'laugh'}});
  await breathe();
  const homes=[
    [11,-7.6,-2.2,2.3,'man',1.05],[17,8,-2.6,2.5,'penguin',1.05],[47,-8,-1.4,2.4,'chick',1],[55,7.8,-2,2.3,'bear',1.15],[62,-7.8,-1.8,2.2,'penguin',1],[84,8.2,-1.2,2.4,'yeti',1.35],
    [92,-7.8,-1.6,2.3,'penguin',1.05],[121,-8,-1.8,2.4,'bear',1.15],[130,7.8,-2.2,2.3,'chick',1],[139,-7.8,-2,2.3,'man',1],[160,-8,-2,2.4,'penguin',1.05],[172,7.8,-2.4,2.4,'yeti',1.35],
    [198,-8,-2,2.4,'chick',1],[208,8,-2.2,2.4,'man',1.05],[236,7.8,-2,2.3,'penguin',1.05],[245,-8,-1.8,2.4,'bear',1.15],[273,7.8,-1.8,2.3,'chick',1],[283,-8,-1.8,2.4,'yeti',1.35],
    [311,8,-1.6,2.4,'penguin',1.05],[320,-7.8,-2,2.3,'man',1.05],[344,-8,-1.8,2.4,'penguin',1.05],[350,8,-2,2.4,'bear',1.15],[374,-7.8,-2.2,2.3,'chick',1],
    [length+7,-6.2,-2,2.5,'bear',1.2],[length+8.5,6.4,-2,2.6,'penguin',1.15]
  ];
  const folk=crowd(scene,route,homes.map(([s,d,top,w,who,size])=>[s,d,cast[who] ?? yeti,{size,y:ledge(s,d,top,w,1)+.02}]),()=>0);
  for(let i=0;i<26;i++) { const [x,y,z]=R.pick(tops), a=R()*TAU; gems(place(x+cos(a)*1.5,y-.25,z+sin(a)*1.5,a,R.range(.45,.8))); }
  // Pines on the slopes and round clouds all the way.
  for(let s=-30;s<length+170;s+=2.4) for(const q of [-1,1]) {
    const p=beside(s,q*R.range(20,120));
    puffs[R()<.5 ? 0 : 1](place(p.x,at(s).y-R.range(24,38),p.z,R()*TAU,R.range(7,15),null,0,R.range(6,10)));
  }
  await breathe();
  const view=plot.finish();

  const kites=[['#ff5f7d','#fff3dc'],['#ffc93a','#ff8a3a'],['#8f7bff','#dcd2ff'],['#2fc6c0','#e2fff6']].map(airship), fleet=clay({rimK:.3});
  const balloons=[[36,-31,7,3.4,0],[78,40,12,4,1],[128,-42,9,3.8,2],[186,38,13,4,3],[232,-40,10,3.8,1],[290,42,10,4,0],[342,-40,9,3.8,3],[length+34,-13,7,3.2,1],[length+52,19,12,4,0],[length+78,2,17,4,2]].map(([s,d,up,size,k],i)=>{
    const m=new THREE.Mesh(kites[k],fleet), p=beside(s,d);
    m.position.copy(p); m.position.y+=up;
    m.scale.setScalar(size);
    m.rotation.y=heading(s)-Math.sign(d)*.4;
    scene.add(m);
    return {m,y:m.position.y,phase:i*1.9};
  });
  const spark=glitter(scene,glints), snow=drift(scene,{count:touch ? 170 : 260,colors:['#ffffff'],size:.05,fall:1,shape:'round',box:[26,16,32]});
  const stone=clay({rimK:.42});
  return {
    scene,eye:.86,look:{tone:THREE.NeutralToneMapping,exposure:1},
    obstacle(group,gate) {
      const m=new THREE.Mesh(iceGate(gate),stone);
      m.castShadow=m.receiveShadow=true;
      group.add(m);
    },
    update(s,time,dt,camera) {
      day.update(camera.position,dt);
      sky.update(time,camera);
      view(camera);
      folk(s,time);
      sea.position.x=8*sin(.045*time);
      for(const {m,y,phase} of balloons) { m.position.y=y+1.1*sin(time*.42+phase); m.rotation.z=.04*sin(time*.6+phase); }
      spark(time); snow(time,camera);
    }
  };
}
