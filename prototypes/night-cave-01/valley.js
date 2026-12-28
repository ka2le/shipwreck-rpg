import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, smooth, sweep } from '../valley-01/util.js';
import { blade, leafBlade, twig } from '../valley-01/foliage.js';

const {sin,cos,hypot,abs,min,max}=Math;
const V=T.Vector3;
const basin=(x,z)=>hypot(x,z+51);
const causeway=z=>3.6*sin((z+17)*.174)*smooth(-11,-28,z);

export function relief(noise,night) {
  if(!night)return (x,z)=>{
    const d=hypot(x,z);
    return smooth(2.4,6,d)*(.13*noise.fbm(x*.8,z*.8)+.39*noise.fbm(x*.24,z*.24))
      +smooth(10,36,d)*(1.55+6*noise.fbm(x*.096,z*.096));
  };
  return (x,z)=>{
    const d=basin(x,z),range=hypot(x,z),far=smooth(39,70,d);
    const lake=hypot(x*1.1,z+44);
    const shelf=smooth(18,30,lake)+smooth(10,4,lake);
    const sandbar=smooth(4.5,1.3,abs(x-causeway(z)));
    const rough=noise.fbm(.113*x,.113*z);
    const moor=.61*rough+noise.fbm(x*.46,z*.46)*.26;
    const floor=-1.24+max(sandbar*.87,shelf)*(.97+moor);
    // Keep a low shelf through the water. Higher, rolling ground flanks it
    // and carries the player up to the feet of the rock needles.
    const hills=smooth(17,44,range)*smooth(20,40,lake)*far*
      (3.36+6*noise.fbm(x*.057,z*.057)+rough*1.3);
    return smooth(2.4,6,range)*(floor+hills+.36+smooth(60,79,d)*(7+12*rough));
  };
}

function path(x,z,night) {
  if(!night)return min(z>0?abs(x+.37*sin(z*.49)):20,abs(hypot(x,z)-5.8));
  return min(abs(x-causeway(z)),abs(hypot(x*1.1,z+44)-25));
}

function surface({scene,night,height,mats,Q},noise) {
  const mesh=new Geo({aGround:4}),p=[];
  const n=night?(Q.name==='phone'?81:103):61;
  const axis=Array.from({length:2*n+1},(_,i)=>{
    const t=(i-n)/n;
    return night?86*t:11*t+19*t**5+160*t**16*Math.sign(t);
  });
  const zs=axis.map(t=>(night?-51:0)-t);
  for(const z of zs)for(const x of axis)p.push(x,height(x,z),z);
  mesh.surface(zs.length,axis.length,p,false,()=>[0,0],(i,j)=>{
    const x=axis[j],z=zs[i];
    const grit=noise.fbm(x*1.3,z*1.3);
    const worn=smooth(1.59,.48,path(x,z,night)+grit*.86);
    const shade=smooth(1.01,3.55,hypot(x,z));
    const damp=night?.04+.4*smooth(-.21,-.78,height(x,z)):.054;
    return [[worn,damp,.65-worn*.58+.71*grit,.21+.67*shade+.09*worn]];
  });
  const soil=new T.Mesh(mesh.build(),mats.ground);
  soil.receiveShadow=true;scene.add(soil);
  const patch=mats.ground.onBeforeCompile;
  mats.ground.onBeforeCompile=(shader,renderer)=>{
    patch(shader,renderer);
    if(night)shader.fragmentShader=shader.fragmentShader
      .replace('diffuseColor.rgb = mix(cG','cG *= vec3(1.62,2.38,4.4); diffuseColor.rgb = mix(cG')
      .replace('groveEnv(Rw)','vec3(.047,.094,.19)');
    shader.fragmentShader=shader.fragmentShader.replace('gl_FragColor.rgb = groveAir',`
      float shade=smoothstep(.04,2.,abs(vWP.z));
      gl_FragColor.rgb*=mix(.12,1.,max(shade,smoothstep(1.,2.,abs(vWP.x))));
      float scree=(1.-smoothstep(.42,.82,normalize(vWN).y))*smoothstep(54.,65.,length(vWP.xz+vec2(0.,51.)));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.017,.027,.059)*(.48+gMac.b),scree);
      gl_FragColor.rgb = groveAir`);
  };
  mats.ground.customProgramCacheKey=()=>night?'basin-floor':'grove-floor';
}

// The same low, reflected light reaches both sides of the throat. Blend
// after the two fog calculations so the floor has no cut across its centre.
function throat(mats) {
  for(const mat of [mats.rock,mats.ground]) {
    const patch=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-cave';
    mat.onBeforeCompile=(shader,renderer)=>{
      patch(shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        float cave=1.-smoothstep(.06,1.08,abs(vWP.z));
        cave*=1.-smoothstep(1.42,1.94,length(vec2(vWP.x,(vWP.y-1.11)*.72)));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,${mat===mats.ground?'vec3(.014,.019,.034)*gEa.r':'diffuseColor.rgb*vec3(.117,.162,.282)'},cave);
        #include <tonemapping_fragment>`);
    };
  }
}

function greenery({scene,night,height,mats,water,Q}) {
  const grass=new Geo({aFx:4,aCol:3}),fern=new Geo({aFx:4}),r=Rand(433);
  for(let i=0;i<7;i++) {
    blade(fern,i%2?'frondA':'frondB',{yaw:i*2.39,L:r.range(.45,1.1),W:.34,p0:r.range(1.07,1.69),
      curl:r.range(1.16,2.4),rows:5,fold:-.11,rnd:r(),twist:r.range(-.45,.42)});
  }
  for(let i=0;i<12;i++) {
    const a=TAU*r(),b=grass.count,h=r.range(.15,.43);
    const col=night?[.096,.223,.23]:r.pick([[.21,.34,.058],[.31,.36,.065],[.081,.21,.03]]);
    for(const [t,w] of [[0,-.021],[0,.021],[.63,-.012],[.63,.012],[1,0]]) {
      const d=.12+t*t*h*.54;
      grass.v(cos(a)*d+sin(a)*w,h*t,sin(a)*d-cos(a)*w,-cos(a),1,-sin(a),0,0,
        [t*.57,i/12,.23+.77*t,0],col.map(c=>c*(.21+.92*t)));
    }
    grass.tri(b,b+1,b+2);grass.tri(b+1,b+2,b+3);grass.tri(b+2,b+3,b+4);
  }
  const tufts=[],fronds=[];
  const count=night?Math.floor(Q.blades*1.52):Q.blades;
  for(let i=0;i<count;i++) {
    const close=i<count*(night?.36:.3);
    const x=r.range(-1,1)*(close?7:night?62:18);
    const z=r.range(-1,1)*(close?10:night?62:18)-(night?close?10:51:0);
    const y=height(x,z),gap=path(x,z,night);
    if(y<water-.06||gap<r.range(.48,1.34)||abs(z)<2&&abs(x)<2)continue;
    const big=r()<.17,scale=r.range(.43,1.61)*(night&&!close?1.52:1)*(.44+.56*smooth(.64,2,gap));
    (big?fronds:tufts).push({x,z,m:place(x,y-.04*scale,z,TAU*r(),scale)});
  }
  for(const [geo,mat,items] of [[grass,mats.grass,tufts],[fern,mats.fern,fronds]]) {
    chunked(scene,geo.build(),mat,items,night?18:11,{cast:!night,order:1,name:'understory'});
  }
}

function ivy({scene,mats}) {
  const g=new Geo({aFx:4}),r=Rand(713);
  for(const side of [-1,1]) {
    for(let i=0;i<15;i++) {
      const x=side*r.range(.67,1.69),y=3.12-.29*abs(x);
      const n=Math.floor(r.range(3,14)*abs(x));
      const points=[new V(x,y,1.48)];
      for(let j=0;j<n;j++) {
        const at=new V(x+.15*sin(j*.46+i*3),y-j*.083,1.99+.08*sin(j*.31+i));
        points.push(at);
        const dir=new V((j%2?1:-1)*.92,-.37,.62);
        const w=r.range(.11,.24);
        leafBlade(g,r.pick(['ivyA','ivyB']),at,dir,w,w,3,{droop:.46,roll:.32},t=>[[.41*t,i/15,.54+t*.46,0]]);
      }
      twig(g,points,.011,.003,4,()=>[[0,0,.7,0]]);
    }
  }
  const mesh=new T.Mesh(g.build(),mats.ivy);
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);
}

function woodland({scene,night,height,mats,solids},[willow,oak]) {
  const r=Rand(917);
  for(const tree of [willow,oak]) {
    const places=[];
    const put=(x,z,s)=>{
      places.push({x,z,m:place(x,height(x,z)-.13,z,r()*TAU,s)});
      solids.push([x,z,.24+s*(tree===oak?.83:.51)]);
    };
    if(tree===willow) {
      if(night) {
        put(-18,-16,.73);put(19,-38,.93);put(-29,-54,1.16);put(-3,-96,1.3);
      }else{put(-6.48,4.1,.78);put(6.6,-2,.74);put(3.21,10,.75);}
    }
    for(let i=0;i<(night?10:13);i++) {
      const a=i/13*TAU+(tree===oak?0:.18),d=night?r.range(41,58):r.range(9,24);
      const x=cos(a)*d,z=sin(a)*d-(night?51:0);
      if(night&&hypot(x,z)<16)continue;
      put(x,z,r.range(.51,1.25));
    }
    chunked(scene,tree.wood,mats.bark,places,night?28:12,{cast:!night});
    chunked(scene,tree.leaves,mats.canopy,places,night?28:12,{cast:!night,order:2});
  }
}

function rocks({scene,night,height,mats,solids,Q},noise) {
  const r=Rand(910),chunks=[];
  const shape=new T.IcosahedronGeometry(1,1);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.32*noise.n3(3*x,3*y,3*z);
    p.setXYZ(i,x*k,y*k,z*k);
  }
  shape.computeVertexNormals();
  for(let i=0;i<Q.rockCount;i++) {
    const far=i>Q.rockCount*.42;
    const x=r.range(-1,1)*(far?night?65:19:7),z=r.range(-1,1)*(far?night?65:19:10)-(night?far?51:10:0);
    const s=path(x,z,night)<1.48?r.range(.017,.12):.06+r()**5*(far?night?1.34:.71:.35);
    const h=s*r.range(.34,.95);
    chunks.push({x,z,m:place(x,height(x,z)-h*.26,z,TAU*r(),s,null,0,h,s*.88)});
    if(h>.65)solids.push([x,z,.79*s+.18]);
  }
  chunked(scene,shape,mats.rock,chunks,night?19:16,{cast:!night,name:'understory'});
}

function pillars({height,mats,scene,solids}) {
  const r=Rand(13),g=new Geo({}),arch=(x,z,s,yaw)=>{
    // Eroded arches above the shallows and the higher paths to either side.
    const pts=[[-1,-.28],[-1.12,.52],[-.81,1.41],[-.23,1.76],[.46,1.61],[.89,1.21],[1,.55],[1,-.38]];
    const line=pts.map(([u,h])=>new V(x+u*s*cos(yaw),height(x,z)+s*h,z+u*s*sin(yaw)));
    sweep(g,new T.CatmullRomCurve3(line).getPoints(39),(t,a)=>
      s*(.166+.27*abs(2*t-1)**2)*(.91+.15*sin(5*a+11*t)+.09*cos(7*a-14*t)+.08*sin(41*t)),15,()=>[0,0],()=>[]);
    for(const i of [1,6])solids.push([line[i].x,line[i].z,.46*s+.22]);
  };
  arch(-19,-34,6.37,-.7);
  arch(4,-69,5.81,.16);
  arch(37,-60,9.3,.96);
  for(let i=0;i<170;i++) {
    const a=TAU*i/170,d=r.range(68,109),x=cos(a)*d,z=-51+sin(a)*d;
    const w=r.range(3.5,13),h=r.range(10,36)*(1-.61*smooth(.67,1,-sin(a)));
    const axis=Array.from({length:12},(_,i)=>{
      const t=i/11;
      return new V(x+t*h*.13,-6+h*t+6*t,z+.31*sin(t*4));
    });
    sweep(g,axis,(t,a)=>(1-t**3)*w*(.94+.14*sin(6*a+t*7)+.09*sin(3*a-t*15)),9,()=>[0,0],()=>[]);
  }
  scene.add(new T.Mesh(g.build(),mats.rock));
}

export function sculpt(world,noise,trees) {
  surface(world,noise);
  throat(world.mats);
  if(world.night)pillars(world);else ivy(world);
  rocks(world,noise);
  woodland(world,trees);
  greenery(world);
  const cover=world.scene.children.filter(node=>node.name==='understory');
  world.cull=camera=>{
    for(const mesh of cover) {
      mesh.visible=mesh.boundingSphere.distanceToPoint(camera.position)<(world.night?31:23);
    }
  };
}
