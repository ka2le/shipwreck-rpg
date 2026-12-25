// A golden autumn wood where friendly monsters keep a party going and wave at everyone who flies by.
import * as THREE from 'three';
import { Geo, Rand, TAU, place, smooth } from '../valley-01/util.js';
import { length } from './flight.js';
import { levels } from './levels.js';
import { routes } from './routes.js';
import { Clay, birch, bush, clay, daisies, fan, pumpkin, rgb, toadstool, tuft } from './clay.js';
import { crowd, egg, face, toy } from './friends.js';
import { daylight } from './daylight.js';
import { drift, sunbeams } from './air.js';
import { garden } from './garden.js';
import { growTree } from './openings.js';
import { createSky } from './sky.js';

const route=routes.weave, {courseX,height,at,heading}=route;
const turns=levels.find(l=>l.id==='weave').turns;
const { abs, sin, cos }=Math;
const haze='#ffe6b4';
const orange=['#d9501a','#ff8e2c','#ffcb55'], red=['#b01f35','#f04a38','#ff9257'], gold=['#e08d14','#ffc230','#ffed85'], plum=['#a8327e','#e8609f','#ffb0c4'];

// The ground follows the trail, fine near it and coarse on the far banks.
function floor(noise) {
  const across=[-72,-52,-38,-28,-21,-16,-12,-9,-7,-5.4,-4,-2.8,-1.8,-.9,0,.9,1.8,2.8,4,5.4,7,9,12,16,21,28,38,52,72], g=new Geo({aWay:1}), P=[], way=[], from=-30, rows=300;
  for(let i=0;i<rows;i++) {
    const north=from+i*1.52, mid=courseX(north);
    for(const d of across) { const x=mid+d, z=-north; P.push(x,height(x,z)-(abs(d)>50 ? (abs(d)-50)*.2 : 0),z); way.push(abs(d)); }
  }
  g.surface(rows,across.length,P,false,()=>[0,0],(i,j)=>[[way[i*across.length+j]]]);
  const color=c=>({value:new THREE.Color(c)});
  const m=new THREE.MeshLambertMaterial();
  m.customProgramCacheKey=()=>'golden-floor';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uNoise:{value:noise},uA:color('#93b03a'),uB:color('#c6c74c'),uC:color('#f3b23e'),uD:color('#ee7f3d'),uPathA:color('#dfb47c'),uPathB:color('#f8dfb4')});
    shader.vertexShader='attribute float aWay; varying float vWay; varying vec3 vWP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWay=aWay; vWP=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='uniform sampler2D uNoise; uniform vec3 uA,uB,uC,uD,uPathA,uPathB; varying float vWay; varying vec3 vWP;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 wide=texture2D(uNoise,vWP.xz*.013).rgb, mid=texture2D(uNoise,vWP.xz*.067+.4).rgb; float fine=texture2D(uNoise,vWP.xz*.41).g;
      vec3 c=mix(uA,uB,smoothstep(.36,.6,wide.r*.5+mid.g*.5));
      c=mix(c,uC,smoothstep(.49,.62,mid.r*.6+wide.b*.4)*.85); // where the leaves have gathered
      c=mix(c,uD,smoothstep(.56,.7,mid.b*.7+wide.g*.3)*.7);
      c*=.92+.16*fine;
      float edge=1.62-vWay+(mid.b-.5)*1.5+(fine-.5)*.5;
      c*=1.-.2*smoothstep(-.7,.0,edge);
      c=mix(c,mix(uPathA,uPathB,fine*.7+mid.r*.4),smoothstep(-.05,.2,edge));
      diffuseColor.rgb=c;`);
  };
  const mesh=new THREE.Mesh(g.build(),m);
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.name='golden-floor';
  return mesh;
}

// Paper lanterns on a line from one treetop to the other.
function garland(s) {
  const g=new Clay(), R=Rand(s), y=t=>6.6-1.25*(1-(t*2-1)**2);
  g.limb([-1,-.6,-.2,.2,.6,1].map(u=>[u*7.6,y((u+1)/2),0,.035]),'#8a4a35',{sides:5,steps:18});
  const colors=['#ffd23f','#ff6f91','#7be0d6','#ffa04a','#b492ff','#fff0a8'];
  for(let i=0;i<6;i++) {
    const t=(i+.5)/6, x=(t*2-1)*7.6, h=y(t)-.55, c=colors[(i+(R()*6|0))%6];
    g.limb([[x,h+.55,0,.02],[x,h+.3,0,.02]],'#8a4a35',{sides:4,steps:1});
    g.ball(x,h,0,.38,c,{sy:.86,n:5}); g.ball(x,h+.31,0,.15,'#fff3cf',{sy:.4,n:3}); g.ball(x,h-.31,0,.13,'#fff3cf',{sy:.4,n:3});
  }
  return g.build();
}

const monsters=[
  {fur:'#8f63e8',belly:'#dcc9ff',inner:'#ffe3a0',ear:'horns',hat:null,look:{eyes:'big',mouth:'laugh'},spots:'#7146cc'},
  {fur:'#22b8b0',belly:'#c9fbee',inner:'#ffd84a',ear:'antenna',look:{eyes:'big',count:1,size:.3,up:.12,mouth:'smile',low:-.4,wide:.36},spots:'#12918f'},
  {fur:'#ff6fa5',belly:'#ffe0ec',inner:'#ffe45c',ear:'bear',hat:'flowers',look:{eyes:'dots',size:.19,mouth:'laugh'}},
  {fur:'#4b8df5',belly:'#d7ecff',inner:'#cfe6ff',ear:'horns',hat:'party',look:{eyes:'big',count:3,size:.13,spread:.36,mouth:'laugh',low:-.3},spots:'#2f6fdb'},
  {fur:'#86cf3b',belly:'#f0ffc4',ear:'sprout',look:{eyes:'happy',mouth:'laugh'},tail:'#fff6c9'},
  {fur:'#c9a6ff',belly:'#fff2ff',inner:'#ff9ac0',ear:'bunny',hat:'flowers',look:{eyes:'big',mouth:'smile'},tail:'#ffffff'},
  {fur:'#ff7a5c',belly:'#ffe3c9',inner:'#7a3fb0',ear:'tuft',look:{eyes:'big',size:.19,mouth:'smile'},spots:'#e8553d'},
  {fur:'#37c6e8',belly:'#e4fbff',inner:'#ff8fb8',ear:'cat',hat:'party',hatColors:['#ffb02e','#ffffff','#ff5f8f'],look:{eyes:'dots',size:.19,mouth:'laugh'},tail:'#ffffff'}
];

export async function monsterGrove({shared,renderer,tex,touch,breathe}) {
  const scene=new THREE.Scene(), R=Rand(1516);
  scene.name='monster-grove';
  scene.background=new THREE.Color(haze);
  scene.fog=new THREE.FogExp2(haze,.0125);
  const day=daylight(scene,{renderer,shared},{from:[.42,.74,.52],color:'#fff0d0',sun:3.3,sky:'#fff3e6',ground:'#f4d08c',fill:2.3,shade:.5,size:1536});
  const sky=createSky({low:haze,mid:'#a7dcf6',top:'#4aa7ec',sun:[-.36,.33,-1],glow:'#ffd98a',shine:.8,turn:.36,cloud:'#fffaf0'});
  scene.add(sky.dome,floor(shared.uNoise.value));
  await breathe();

  const plot=garden(scene,{thin:touch ? .85 : 1});
  const trees=[];
  for(const [i,[kind,seed,crown]] of [['round',21,orange],['wide',22,gold],['tall',23,red],['round',24,gold],['tall',25,orange]].entries()) {
    trees.push(plot.kind('birch-'+i,[[birch(seed,{kind,crown,n:4}),40],[birch(seed,{kind,crown,n:2}),135]],{cast:true}));
    await breathe();
  }
  const bushes=[bush(31,{crown:orange,n:3}),bush(32,{crown:red,n:3,berries:'#ffe45c'}),bush(33,{crown:gold,n:3}),bush(34,{crown:plum,n:3})].map((g,i)=>plot.kind('bush-'+i,[[g,64]],{cast:true}));
  const side=THREE.DoubleSide, sway=.05;
  const grass=plot.kind('grass',[[tuft(35,{low:'#8fa637',tip:'#f0dc6a'}),32]],{side,sway:.12}), fern=plot.kind('fern',[[fan(36,{low:'#7a9a2e',tip:'#d6de62'}),42]],{side,sway});
  const flower=plot.kind('flower',[[daisies(37),38]],{side,sway});
  const stool=plot.kind('toadstool',[[toadstool(38),62]],{cast:true}), home=plot.kind('home',[[toadstool(39,{house:true}),90]],{cast:true});
  const jolly=pumpkin(40); face(jolly,egg(0,.37,0,.53,.36,.53),{size:.13,spread:.34,up:.2,low:-.12,wide:.34,mouth:'laugh',cheeks:null});
  const gourd=plot.kind('pumpkin',[[jolly.build(),54]],{cast:true});
  await breathe();

  const put=(kind,s,d,size,{sink=.04,tint,tall=1,yaw=R()*TAU}={})=>{
    const over=s<0 ? s : Math.max(0,s-length), a=heading(s), p=at(s), x=p.x+d*cos(a)-over*sin(a), z=p.z-d*sin(a)-over*cos(a);
    kind(place(x,height(x,z)-sink*size,z,yaw,size,null,0,size*tall),tint);
  };
  // Facing the trail, for whatever has a front.
  const front=(s,d)=>heading(s)-Math.sign(d)*.7;
  const gate=(s,d,r)=>turns.some(g=>abs(g.s-s)<r && abs(d)<10.5);
  for(const sign of [-1,1]) {
    for(let row=0;row<4;row++) for(let s=-14+row*3;s<length+34;s+=R.range(6.5,10)*(row ? 1 : 1.15)) {
      const d=sign*(R.range(7.9,10.4)+row*6.4);
      if(gate(s,d,5.5) || (s>length-6 && row===0)) continue; // a glade for the finish
      put(R.pick(trees),s,d,R.range(.82,1.22)*(row ? 1.1 : 1),{sink:.14,tall:R.range(.92,1.16)});
    }
    for(let s=-8;s<length+30;s+=R.range(2.6,4.6)) {
      const d=sign*R.range(5.1,8.6);
      if(!gate(s,d,2)) put(R.pick([0,0,1,2,2,3].map(i=>bushes[i])),s,d,R.range(.9,1.7));
    }
    for(let s=-8;s<length+24;s+=R.range(1.7,3)) put(fern,s,sign*R.range(3.2,6.4),R.range(.7,1.2));
    for(let s=-8;s<length+24;s+=.7) put(grass,s+R(),sign*R.range(1.9,6.6),R.range(.8,1.5));
    for(let s=-6;s<length+24;s+=R.range(3,5.5)) {
      const d=sign*R.range(2.6,4.4), tint=R.pick(['#ffffff','#ff86b0','#c79bff','#ffffff']);
      if(!turns.some(g=>abs(g.s-s)<9 && abs(d-g.x)<1.7)) for(let j=0;j<3;j++) put(flower,s+R.gauss()*.7,d+R.gauss()*.36,R.range(.85,1.2),{tint});
    }
    for(let s=3;s<length+16;s+=R.range(9,17)) {
      const d=sign*R.range(3.5,5);
      put(stool,s,d,R.range(.55,1)); put(stool,s+1,d+sign*.8,R.range(.3,.5));
      if(R()<.6) { const q=sign*R.range(3.4,5); put(gourd,s+5,q,R.range(.8,1.35),{yaw:front(s+5,q)}); }
    }
  }
  // Mushroom houses at the launch, the glades and the finish.
  for(const [s,d,size] of [[13,7.4,3.1],[25,-7.6,2.7],[55,7.2,2.6],[86,-7.6,3.3],[120,7.4,2.8],[139,-7.4,3.1],[172,7.4,2.7],[212,-7.4,3.2],[238,7.4,2.6],[270,7.2,3],[306,-7.4,2.8],[338,7.4,3.1],[372,-7.4,2.8],[length+13,7.2,3.4],[length+16,-7.6,3]]) {
    put(home,s,d,size,{yaw:front(s,d)});
    put(stool,s-2.2,d+.9*Math.sign(d),size*.42);
  }
  const view=plot.finish();
  await breathe();

  const cast=[];
  for(const spec of monsters) { cast.push(toy(spec)); await breathe(); }
  const [violet,teal,pink,blue,lime,lilac,coral,aqua]=cast;
  const folk=crowd(scene,route,[
    [14,-4.6,teal,{size:1.25}],[21,4.7,pink,{size:1.1}],[43,4.6,violet,{size:1.45}],[50,-4.4,lime,{size:1}],[60,-4.8,coral,{size:1.2}],
    [79,4.5,aqua,{size:1.15}],[90,-4.6,blue,{size:1.5}],[94,4.7,lilac,{size:1.1}],[113,4.5,lime,{size:1.05}],[123,-4.6,violet,{size:1.35}],
    [134,4.6,teal,{size:1.2}],[143,-4.7,pink,{size:1.15}],[163,4.6,coral,{size:1.25}],[174,-4.6,aqua,{size:1.2}],[184,4.8,violet,{size:1.4}],
    [207,-4.6,lilac,{size:1.15}],[218,4.6,blue,{size:1.45}],[231,-4.5,lime,{size:1}],[241,4.8,teal,{size:1.25}],[262,-4.6,coral,{size:1.2}],
    [272,4.6,pink,{size:1.15}],[280,-4.8,violet,{size:1.4}],[301,4.6,aqua,{size:1.15}],[312,-4.7,blue,{size:1.45}],[333,4.7,lilac,{size:1.1}],[345,-4.6,teal,{size:1.25}],
    [length+5.5,3.7,pink,{size:1.15}],[length+7,-3.9,violet,{size:1.4}],[length+10,5.4,lime,{size:1.1}],[length+11,-5.8,blue,{size:1.4}]
  ],height);
  const lamps=clay({rimK:.6});
  for(const s of [9,52,86,127,172,223,271,338,length+9]) {
    const m=new THREE.Mesh(garland(s),lamps), over=Math.max(0,s-length), a=heading(s);
    m.position.copy(at(s)); m.position.x-=over*sin(a); m.position.z-=over*cos(a);
    m.position.y-=1.94;
    m.rotation.y=a;
    scene.add(m);
  }
  const beams=sunbeams(scene,[[10,3],[22,-3.5],[46,3],[62,-3],[84,3],[118,-3],[136,3.4],[170,-3],[212,3],[236,-3.4],[266,3],[308,-3],[342,3.2],[374,-3]].map(([s,d])=>{ const p=at(s), a=heading(s); p.x+=d*cos(a); p.z-=d*sin(a); return {p,yaw:a}; }),{color:'#fff0b0',strength:.24});
  const leaves=drift(scene,{count:touch ? 90 : 130,colors:['#ff9a2e','#ffd040','#f0503a','#ffb347','#ff7a3d']});
  return {
    scene,eye:.9,look:{tone:THREE.NeutralToneMapping,exposure:1},
    obstacle(group,gate) {
      const g=new Clay();
      growTree(g,gate,{bark:['#e4d2c2','#fffaf2'],knot:'#6b4a4a',crowns:[orange,gold,red],blooms:['#ffffff','#ffe45c','#ff8fb8'],far:5});
      const m=new THREE.Mesh(g.build(),lamps);
      m.castShadow=m.receiveShadow=true;
      group.add(m);
    },
    update(s,time,dt,camera) {
      day.update(camera.position,dt);
      sky.update(time,camera);
      view(camera);
      folk(s,time);
      beams(time);
      leaves(time,camera);
    }
  };
}
