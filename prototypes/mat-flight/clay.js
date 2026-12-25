// Clay for the toy worlds: round lumps, limbs and petals that all share one material. A vertex colour's
// alpha says what a part is made of: 0 plain clay, .5 takes the tint of its instance, 1 is leafy as well.
import * as THREE from 'three';
import { Geo, Noise, Rand, TAU, clamp, smooth, sweep } from '../valley-01/util.js';

const V=THREE.Vector3, noise=Noise(77);
const { abs, cos, hypot, max, min, sin, sqrt }=Math;
export const rgb=color=>new THREE.Color(color).toArray();
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// Overlapping leaves like roof tiles, big enough to read as leaves from the mat.
let leaves;
function leafTile() {
  if(leaves) return leaves;
  const R=Rand(12), N=256, page=document.createElement('canvas'), c=page.getContext('2d');
  page.width=page.height=N;
  c.fillStyle='#8f8f8f';
  c.fillRect(0,0,N,N);
  const leaf=(x,y,a,s)=>{
    c.save(); c.translate(x,y); c.rotate(a); c.scale(s,s);
    const tone=c.createLinearGradient(0,-34,0,38);
    tone.addColorStop(0,'#a2a2a2'); tone.addColorStop(.55,'#e2e2e2'); tone.addColorStop(1,'#ffffff');
    c.shadowColor='#0009'; c.shadowBlur=9; c.shadowOffsetY=4;
    c.fillStyle=tone;
    c.beginPath(); c.moveTo(0,-34); c.bezierCurveTo(32,-26,30,18,0,40); c.bezierCurveTo(-30,18,-32,-26,0,-34); c.fill();
    c.shadowColor='#0000'; c.strokeStyle='#ffffff80'; c.lineWidth=2.6; c.lineCap='round';
    c.beginPath(); c.moveTo(0,-22); c.lineTo(0,29); c.stroke();
    c.restore();
  };
  for(let j=6;j>=0;j--) for(let i=0;i<6;i++) {
    const x=(i+(j%2)*.5)*N/6+R.range(-5,5), y=j*N/7+R.range(-4,4), a=R.range(-.34,.34), s=R.range(.88,1.12);
    for(const dx of [-N,0,N]) for(const dy of [-N,0,N]) leaf(x+dx,y+dy,a,s);
  }
  leaves=new THREE.CanvasTexture(page);
  leaves.wrapS=leaves.wrapT=THREE.RepeatWrapping;
  leaves.anisotropy=2;
  return leaves;
}

function swap(shader,stage,tag,code) {
  if(!shader[stage].includes(tag)) console.warn('[clay] missing '+tag);
  shader[stage]=shader[stage].replace(tag,()=>code);
}

// One program for everything made of clay. Added to three's Lambert model: light that creeps around the
// edge of the shade and a rim of sky.
// reach: [from, to] metres at which instances sink back into the ground. sway: metres at one metre up.
const time={value:0};
export const clayTime=t=>{ time.value=t; };
export function clay({reach=[1e5,2e5],sway=0,rim='#cfeaff',rimK=.34,side=THREE.FrontSide,fog=true}={}) {
  const m=new THREE.MeshLambertMaterial({vertexColors:true,side,fog});
  const own={uLeaf:{value:leafTile()},uReach:{value:new THREE.Vector2(...reach)},uSway:{value:sway},uSoft:time,
    uRim:{value:new THREE.Color(rim).multiplyScalar(rimK)}};
  m.customProgramCacheKey=()=>'clay';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,own);
    shader.vertexShader='uniform vec2 uReach; uniform float uSway,uSoft; varying vec2 vLeaf;\n'+shader.vertexShader;
    swap(shader,'vertexShader','#include <color_vertex>',`
      vColor=color;
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb*=mix(vec3(1.),instanceColor.rgb,min(1.,color.a*2.));
      #endif`);
    swap(shader,'vertexShader','#include <begin_vertex>',`
      vec3 transformed=position;
      vLeaf=uv;
      #ifdef USE_INSTANCING
        vec3 foot=instanceMatrix[3].xyz;
        transformed*=1.-smoothstep(uReach.x,uReach.y,distance(foot.xz,cameraPosition.xz));
        float gust=uSoft*1.7+foot.x*.61+foot.z*.47;
        transformed.xz+=vec2(sin(gust),cos(gust*.83))*uSway*position.y*position.y;
      #endif`);
    shader.fragmentShader='uniform sampler2D uLeaf; uniform vec3 uRim; varying vec2 vLeaf;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','#include <color_fragment>',`
      float pattern=texture2D(uLeaf,vLeaf).r;
      diffuseColor.rgb*=vColor.rgb*mix(vec3(1.),mix(vec3(.4,.46,.5),vec3(1.12,1.1,1.02),pattern),max(0.,vColor.a*2.-1.));`);
    // Petals are lit by the way they lie, on whichever side one looks at them.
    swap(shader,'fragmentShader','#include <normal_fragment_maps>','normal=normalize(vNormal);\n#include <normal_fragment_maps>');
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl=dot(normal,directionalLights[0].direction);
        reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI*max(0.,nl*.6+.4-max(nl,0.))*.55; }
      #endif
      reflectedLight.indirectDiffuse+=uRim*(diffuseColor.rgb*.7+.3)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);`);
  };
  return m;
}

export class Clay extends Geo {
  constructor() { super({color:4}); }

  // Lumps that lean into one another. Each is a cube blown up to a ball, so the leaves lie flat on its six
  // sides. Creases between lumps are shaded, and what lies inside a neighbour is left out.
  // list: [x,y,z,radius,(squash y),(squash z)]. paint(t,ao,x,y,z) gets the height 0..1 and returns rgba.
  puffs(list,{n=5,bump=.1,rough=1.7,grain=.62,paint,seed=0,crease=.5}={}) {
    let low=1e9,high=-1e9;
    for(const [,y,,r,sy=1] of list) { low=min(low,y-r*sy); high=max(high,y+r*sy); }
    const at=new V(), a=new V(), b=new V(), t1=new V(), t2=new V(), d=new V(), up=new V();
    const surface=(out,dir,i)=>{
      const [x,y,z,r,sy=1,sz=1]=list[i];
      const k=r*(1+(bump ? bump*noise.n3(dir.x*rough+i*7.3+seed,dir.y*rough+seed*1.7,dir.z*rough) : 0));
      return out.set(x+dir.x*k,y+dir.y*k*sy,z+dir.z*k*sz);
    };
    const depth=(p,i)=>{ // in radii outside the nearest neighbour, negative within it
      let out=9;
      list.forEach(([x,y,z,r,sy=1,sz=1],j)=>{ if(j!==i) out=min(out,hypot(p.x-x,(p.y-y)/sy,(p.z-z)/sz)/r-1); });
      return out;
    };
    for(let i=0;i<list.length;i++) for(let axis=0;axis<3;axis++) for(const sign of [1,-1]) {
      const base=this.count, u=(axis+1)%3, v=(axis+2)%3, hidden=[];
      for(let q=0;q<=n;q++) for(let p=0;p<=n;p++) {
        const e=[0,0,0];
        e[axis]=sign; e[u]=Math.tan((p/n*2-1)*Math.PI/4); e[v]=Math.tan((q/n*2-1)*Math.PI/4);
        d.set(...e).normalize();
        surface(at,d,i);
        up.set(abs(d.y)>.9 ? 1 : 0,abs(d.y)>.9 ? 0 : 1,0);
        t1.crossVectors(up,d).normalize(); t2.crossVectors(d,t1);
        surface(a,a.copy(d).addScaledVector(t1,.05).normalize().clone(),i).sub(at);
        surface(b,b.copy(d).addScaledVector(t2,.05).normalize().clone(),i).sub(at);
        a.cross(b).normalize();
        const out=list.length>1 ? depth(at,i) : 9, ao=1-crease*(1-smooth(-.04,.42,out));
        hidden.push(out<-.1);
        const color=paint(clamp((at.y-low)/(high-low),0,1),ao,at.x,at.y,at.z,a);
        const [s,w]=axis===1 ? [at.x,at.z] : [axis===0 ? at.z : at.x,at.y];
        this.v(at.x,at.y,at.z,a.x,a.y,a.z,s*grain,w*grain,color);
      }
      for(let q=0;q<n;q++) for(let p=0;p<n;p++) {
        const k=q*(n+1)+p, l=k+1, m=k+n+1, o=m+1;
        if(hidden[k] && hidden[l] && hidden[m] && hidden[o]) continue;
        if(sign>0) { this.tri(base+k,base+l,base+m); this.tri(base+l,base+o,base+m); }
        else { this.tri(base+k,base+m,base+l); this.tri(base+l,base+m,base+o); }
      }
    }
    return this;
  }

  // Press another piece of clay on, turned and moved by a matrix.
  stamp(other,matrix) {
    const base=this.count, p=new V(), n=new V(), turn=new THREE.Matrix3().getNormalMatrix(matrix), c=other.x[0].a;
    for(let i=0;i<other.count;i++) {
      p.fromArray(other.p,i*3).applyMatrix4(matrix);
      n.fromArray(other.n,i*3).applyMatrix3(turn).normalize();
      this.v(p.x,p.y,p.z,n.x,n.y,n.z,other.u[i*2],other.u[i*2+1],c.slice(i*4,i*4+4));
    }
    for(const i of other.i) this.i.push(base+i);
    return this;
  }

  ball(x,y,z,r,color,{sy=1,sz=1,n=4,alpha=0,sx=1}={}) {
    const c=[...rgb(color),alpha], first=this.p.length/3;
    this.puffs([[0,0,0,r,sy,sz]],{n,bump:0,paint:()=>c});
    for(let i=first;i<this.p.length/3;i++) { this.p[i*3]=x+this.p[i*3]*sx; this.p[i*3+1]+=y; this.p[i*3+2]+=z; }
    return this;
  }

  // A rounded limb along points [x,y,z,radius]. color may be a function of the way along, 0 to 1.
  limb(points,color,{sides=8,steps=10,alpha=0,flare=0}={}) {
    const line=new THREE.CatmullRomCurve3(points.map(([x,y,z=0])=>new V(x,y,z)));
    const row=line.getPoints(steps), last=points.length-1;
    const radius=t=>{ const k=min(t*last,last-1e-6), i=Math.floor(k); return points[i][3]+(points[i+1][3]-points[i][3])*(k-i); };
    const paint=typeof color==='function' ? color : (c=>()=>c)(rgb(color));
    sweep(this,row,(t,a)=>radius(t)*(1+flare*Math.exp(-t*9)*(1+.3*cos(a*5)))*(t>.999 ? .02 : 1),sides,
      (t,u,l)=>[u,l],t=>[[...paint(t),alpha]]);
    return this;
  }

  // A shape turned on its axis, from [radius, height] pairs.
  turned(profile,color,{sides=14,x=0,y=0,z=0,alpha=0}={}) {
    const P=[], paint=typeof color==='function' ? color : (c=>()=>c)(rgb(color));
    for(const [r,h] of profile) for(let i=0;i<sides;i++) { const a=-i/sides*TAU; P.push(x+r*cos(a),y+h,z+r*sin(a)); }
    this.surface(profile.length,sides,P,true,(i,j)=>[j/sides,i],i=>[[...paint(i/(profile.length-1),profile[i][1]),alpha]]);
    return this;
  }

  // A petal or blade: a soft tongue from the origin outwards, bent by lift. One layer, so its material has to
  // show both sides. fold gives it a third column and a shallow hollow.
  petal(x,y,z,yaw,length,width,color,{lift=.3,droop=0,alpha=0,tip=null,steps=2,round=.7,fold=0}={}) {
    const c=rgb(color), end=tip ? rgb(tip) : c, dx=sin(yaw), dz=cos(yaw), base=this.count, cols=fold ? [-1,0,1] : [-1,1], k=cols.length;
    for(let i=0;i<=steps;i++) {
      const t=i/steps, w=width*.5*sqrt(max(0,sin(Math.PI*Math.pow(t*.93+.05,round))));
      const h=y+lift*t-droop*t*t, r=length*t*(1-.12*t), tint=[...mix(c,end,t),alpha];
      for(const s of cols) this.v(x+dx*r+dz*w*s,h+(s ? fold*w : 0),z+dz*r-dx*w*s,-dx*lift*.8-dz*s*.3,1,-dz*lift*.8+dx*s*.3,0,0,tint);
    }
    for(let i=0;i<steps;i++) for(let j=0;j<k-1;j++) { const a=base+i*k+j, b=a+1, c=a+k, d=c+1; this.tri(a,b,c); this.tri(b,d,c); }
    return this;
  }
}

// ---- things that grow ----
// Colours of a crown: [shade below, middle, sunlit top].
export function crownPaint([low,mid,top],alpha=1) {
  const a=rgb(low), b=rgb(mid), c=rgb(top);
  return (t,ao)=>{ const q=t<.5 ? mix(a,b,t*2) : mix(b,c,t*2-1); return [...q.map((v,i)=>v*(ao+(1-ao)*[0,.06,.12][i])),alpha]; };
}
const wood=(dark,light)=>{ const a=rgb(dark), b=rgb(light); return t=>mix(a,b,min(1,t*1.6)); };

// A tree the way a child draws one, some eight metres tall. kind: round, tall or wide.
export function tree(seed,{kind='round',crown,bark=['#7a4a2c','#a8703f'],n=5,raw=false}={}) {
  const R=Rand(seed), g=new Clay(), lean=raw ? 0 : R.range(-.35,.35), list=[];
  const [w,base,up]=kind==='tall' ? [1.45,3.1,5.4] : kind==='wide' ? [2.5,3.9,2.2] : [2,3.7,3.1];
  const rings=kind==='tall' ? 3 : 2;
  for(let i=0;i<rings;i++) {
    const count=i===0 ? 4 : 3, h=base+.6+up*i/rings, spread=w*(1-.34*i/rings)*(kind==='wide' ? .95 : .72);
    for(let j=0;j<count;j++) {
      const a=(j+i*.5)/count*TAU+R.range(-.25,.25);
      list.push([lean+cos(a)*spread,h+R.range(-.25,.3),sin(a)*spread,w*R.range(.66,.84)*(1-.13*i),.9]);
    }
  }
  list.push([lean,base+up+.7,0,w*.82,.92]);
  g.puffs(list,{n,bump:.12,paint:crownPaint(crown),seed,grain:.5});
  g.limb([[0,-.6,0,.5],[lean*.3,1.2,0,.36],[lean*.8,2.8,0,.3],[lean,base+1,0,.22]],wood(...bark),{sides:8,steps:7,flare:.45});
  for(const s of [-1,1]) g.limb([[lean*.7,2.3+s*.2,0,.16],[lean+s*.7,3.2,s*.3,.12],[lean+s*1.2,base+.7,s*.5,.08]],wood(...bark),{sides:6,steps:4});
  return raw ? g : g.build();
}

// Rounded skirts, one over the other. snow puts a cap on each of them.
export function pine(seed,{crown,bark=['#6b4630','#94623c'],snow=0,n=12}={}) {
  const R=Rand(seed), g=new Clay(), [low,mid,top]=crown.map(rgb), white=[...rgb('#ffffff'),0];
  g.turned([[.36,-.6],[.27,.2],[.22,1.5]],wood(...bark),{sides:7});
  let y=.9;
  for(let i=0;i<4;i++) {
    const r=1.85*(1-i*.21), h=2.1*(1-i*.1), tone=t=>[...mix(mix(low,mid,i/3),mix(mid,top,i/3),t),0];
    const wave=R.range(0,6), P=[], C=[], rows=[[.18,.42],[.86,-.04],[1,.05],[.95,.17],[.62,.5],[.3,.82],[0,1.02]];
    rows.forEach(([k,q],row)=>{ for(let j=0;j<n;j++) {
      const a=-j/n*TAU, f=k*r*(1+(row<4 ? .07*cos(a*6+wave) : 0));
      P.push(cos(a)*f,y+q*h-(row<4 ? .07*cos(a*6+wave) : 0),sin(a)*f);
      C.push(snow && row>=3 ? white : tone(row/6));
    } });
    g.surface(rows.length,n,P,true,()=>[0,0],(row,j)=>[C[row*n+j%n]]);
    y+=h*.62;
  }
  return g.build();
}

export function bush(seed,{crown,berries=null,n=4}={}) {
  const R=Rand(seed), g=new Clay(), list=[[0,.5,0,.72,.86]];
  for(let i=0;i<4;i++) { const a=i/4*TAU+R(), r=R.range(.5,.72); list.push([cos(a)*r,.32+R()*.16,sin(a)*r,R.range(.4,.54),.88]); }
  g.puffs(list,{n,bump:.11,paint:crownPaint(crown),seed,grain:.95});
  if(berries) for(let i=0;i<13;i++) {
    const [x,y,z,r,sy]=R.pick(list), a=R()*TAU, h=R.range(.2,.95), q=sqrt(1-h*h);
    g.ball(x+cos(a)*q*r,y+h*r*sy,z+sin(a)*q*r,.085,berries,{n:2});
  }
  return g.build();
}

// Blooms on short stems. petals and heart are colours, the instance tint colours the petals.
export function daisies(seed,{petals='#ffffff',heart='#ffc933',count=4,size=.3,leaf='#4f9c33',cup=false}={}) {
  const R=Rand(seed), g=new Clay();
  for(let i=0;i<count;i++) {
    const a=i/count*TAU+R()*.8, r=count===1 ? 0 : R.range(.12,.36), x=cos(a)*r, z=sin(a)*r, h=R.range(.36,.68), s=size*R.range(.85,1.15);
    g.limb([[x*.5,-.05,z*.5,.022],[x*.8,h*.5,z*.8,.018],[x,h,z,.018]],leaf,{sides:4,steps:3});
    const k=cup ? 5 : 8;
    for(let j=0;j<k;j++) g.petal(x,h,z,a+j/k*TAU,s*(cup ? .62 : 1),s*(cup ? .74 : .5),petals,{lift:cup ? s*1.05 : s*.16,droop:cup ? 0 : s*.2,alpha:.5,steps:cup ? 3 : 2,fold:cup ? .4 : 0});
    if(!cup) g.ball(x,h+.02,z,s*.3,heart,{sy:.7,n:2});
    g.petal(x*.5,0,z*.5,a+1,.34,.13,leaf,{lift:.22,droop:.1,steps:2});
  }
  return g.build();
}

export function tuft(seed,{low='#4c9a2f',tip='#a4d94e',count=9,height=.42}={}) {
  const R=Rand(seed), g=new Clay();
  for(let i=0;i<count;i++) {
    const a=i/count*TAU+R()*.6, r=R.range(.02,.12);
    g.petal(cos(a)*r,-.03,sin(a)*r,Math.PI/2-a,R.range(.12,.3),.085,low,{lift:height*R.range(.7,1.2),droop:height*.15,tip,steps:3,round:.45,alpha:.5});
  }
  return g.build();
}

// Broad fern-like fans, clean enough to read at speed.
export function fan(seed,{low='#3f8f3a',tip='#93d355',count=8,length=1}={}) {
  const R=Rand(seed), g=new Clay();
  for(let i=0;i<count;i++) g.petal(0,.02,0,i/count*TAU+R()*.5,length*R.range(.8,1.1),.34,low,{lift:length*R.range(.65,.95),droop:length*.72,tip,steps:5,round:.62,alpha:.5,fold:.22});
  return g.build();
}

export function pebble(seed,{tones=['#a59bb0','#cfc6d2','#f0e9ea'],n=4,list=null}={}) {
  const R=Rand(seed), g=new Clay();
  g.puffs(list ?? [[0,.2,0,.8,.72],[.55,.1,.2,.5,.7],[-.45,.08,-.3,.46,.7]],{n,bump:.16,rough:1.3,paint:crownPaint(tones,0),seed:R()*9});
  return g.build();
}

// Red caps with cream dots, as the grove has them, in one clean piece.
export function toadstool(seed,{cap='#e8322f',deep='#a80f2c',dots='#fff6dd',stem='#fff1d3',house=false}={}) {
  const R=Rand(seed), g=new Clay(), a=rgb(deep), b=rgb(cap), under=rgb('#ffe2b4'), shade=rgb('#e2b98a');
  if(house) { // somebody small lives here
    g.turned([[.5,-.2],[.47,.1],[.42,.5],[.41,.8],[.44,.9]],t=>mix(rgb('#f0d7ae'),rgb(stem),t),{sides:18});
    g.ball(0,.2,.4,.17,'#9a5b32',{sy:1.6,sz:.5,n:4}); g.ball(0,.2,.43,.135,'#d98c45',{sy:1.62,sz:.5,n:4}); g.ball(.08,.2,.5,.022,'#ffd248',{n:2});
    for(const s of [-1,1]) { g.ball(s*.3,.55,.28,.1,'#9a5b32',{sz:.7,n:3}); g.ball(s*.31,.55,.3,.078,'#ffe88a',{sz:.75,n:3}); }
  } else g.turned([[.34,-.12],[.27,.1],[.2,.5],[.23,.82],[.3,.9]],t=>mix(rgb('#e9cfa8'),rgb(stem),t),{sides:12});
  g.turned([[.24,.92],[.62,.82],[.93,.8]],t=>mix(shade,under,t),{sides:20});
  g.turned([[.93,.8],[1.01,.87],[.98,1.0],[.82,1.2],[.55,1.38],[.27,1.47],[0,1.5]],t=>mix(a,b,min(1,t*2.4)),{sides:20});
  const spots=[[0,.03,.17]];
  for(let i=0;i<5;i++) spots.push([i/5*TAU+R.range(-.2,.2),.58,R.range(.11,.16)]);
  for(let i=0;i<8;i++) spots.push([i/8*TAU+R.range(-.2,.2),.88,R.range(.07,.12)]);
  for(const [q,k,r] of spots) {
    const h=1.5-.7*Math.pow(k,2.3), p=new V(cos(q)*k,h,sin(q)*k);
    g.ball(p.x*.985,p.y-.01,p.z*.985,r,dots,{sy:.55,n:2});
  }
  return g.build();
}

export function pumpkin(seed,{color='#ff8a1f',deep='#d9540f'}={}) {
  const g=new Clay(), n=9, list=[[0,.36,0,.36,1]], paint=crownPaint([deep,color,'#ffb34d'],0);
  for(let i=0;i<n;i++) { const a=i/n*TAU; list.push([cos(a)*.27,.37,sin(a)*.27,.25,1.38]); }
  g.puffs(list,{n:4,bump:0,crease:.55,paint,seed});
  g.limb([[0,.66,0,.075],[.02,.8,0,.055],[.1,.9,.02,.05]],'#6f9a3a',{sides:7,steps:5});
  return g;
}

// A birch: white bark with dark eyes. The crown is drawn like that of any other tree.
export function birch(seed,options) {
  const g=tree(seed,{...options,bark:['#e9d8c6','#fffaf0'],raw:true}), R=Rand(seed+9);
  for(let i=0;i<6;i++) { const a=R()*TAU, y=R.range(.4,3.1), r=.36-.045*y; g.ball(sin(a)*r,y,cos(a)*r,.12,'#6b4a4a',{sy:.36,sz:.5,sx:1,n:2}); }
  return g.build();
}
