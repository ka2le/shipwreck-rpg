import {DoubleSide,DynamicDrawUsage,Float32BufferAttribute,MeshBasicMaterial,Sphere} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {v, dye, surface, loft, TAU, smooth} from '../scavenger/surfaces.js';
import {bead} from './silk.js';

const {sin,cos,abs,max,PI}=Math;
const up=v(0,1,0);

// A wrapped fish hangs from a short branch. The cloth pinches shut
// around the silver stem of the tail, leaving the two fins exposed.
function catchFish(root,pivot,yaw,phone) {
  const bundle=surface(false,'Veilspinner catch '+phone);
  const section=loft([[.313,.003],[.398,.082],[.493,.158],[.686,.193],
    [.813,.176],[.982,.121],[1.046,.072],[1.123,.013]]);
  const wrap=(u,t)=>{
    const [y,r]=section(t), a=TAU*u;
    const fibre=cos(a*3+47*t)+.64*sin(a*7-78*t);
    const w=r*(1+.029*fibre+.043*sin(PI*t*7));
    const p=v(w*cos(a)+.045*t,-y,w*sin(a)*.82);
    const c=dye(0x405056).lerp(dye(0xece9df),.58-.24*t-.23*sin(32*t+2*a)+.11*fibre);
    return [p,c];
  };
  bundle.grid(phone?12:19,phone?21:40,wrap);
  for(const s of [-1,1]) {
    const off=s===1?0:.176;
    bundle.cord(4,phone?62:112,t=>{
      const [p]=wrap(t*6.4*s+off,t);
      return [p,.009,dye(0xfaf3d9)];
    });
    bundle.cord(4,6,t=>[v(.04*s*sin(PI*t),-.43*t,0),.006,dye(0xece7e5)]);
    bundle.grid(13,10,(u,t)=>{
      const x=.033+.051*t+s*t*(.207*u+.016);
      const y=-1.108-.141*t-.194*t*u**2-.013*t*sin(12*PI*u);
      const p=v(x,y,.021*sin(TAU*u)*t+.019*cos(4*t));
      const c=dye(0x444a4a).lerp(dye(0xe27b32),t*(.74+.23*cos(28*u)));
      return [p,c];
    },false,1,1,false);
  }
  bundle.cord(9,6,t=>[v(.039,-1.025-.122*t,-.01),.044+.012*cos(TAU*t),dye(0x658383)]);
  const fish=bundle.build('Wrapped catch',{roughness:.64,side:DoubleSide});
  fish.position.copy(pivot);
  root.add(fish);
  return time=>fish.rotation.set(.052*sin(1.7*time),yaw+.18*sin(time*.78),-.227+.086*sin(time*1.25),'YXZ');
}

// A single, tattered frame above the route leaves room for the web on
// the moving animal. Its ends are tied to the forks of old dead stems.
function hangingWeb(root,site,stems,phone) {
  const threads=surface(), random=Rand(site.seed+73);
  function stem(x,z) {
    const base=site.point(x,z);
    const c=cos(site.yaw),s=sin(site.yaw);
    const place=(u,h,w)=>v(base.x+c*u+s*w,base.y+h,base.z-s*u+c*w);
    return stations=>{
      const path=loft(stations);
      stems.grid(phone?10:21,stations.length*4,(u,t)=>{
        const [x,y,z,r]=path(t), a=TAU*u;
        const ridge=.5+.5*cos(a*6+t*3+.46*sin(26*t+a*5));
        const w=r*(.86+.25*ridge+.13*sin(3*a-t*6));
        const p=place(x+w*cos(a),y,z-w*sin(a));
        const c=dye(0x241d1c).lerp(dye(0x8e7252),ridge*(.41+.36*t)+.06)
          .lerp(dye(0x405321),.39*smooth(.87,.1,t)*(.5+.5*cos(3*a+t*7)));
        return [p,c];
      });
      return stations.map(([x,y,z])=>place(x,y,z));
    };
  }
  const left=stem(-3.23,-.36),right=stem(2.81,-1.39);
  const [,low,fork,high,tie]=left([[0,-.17,0,.227],[-.18,1.35,.04,.143],
    [-.123,2.52,-.216,.108],[.06,3.257,-.449,.081],[.576,3.722,-.572,.047],
    [1.01,4.21,-.643,.006]]);
  left([[-.123,2.52,-.216,.084],[-.55,3.27,-.364,.059],[-.412,3.761,-.71,.031],
    [-.62,4.146,-.738,.004]]);
  left([[.06,3.257,-.449,.05],[.096,3.906,-.421,.023],[-.013,4.229,-.501,.004]]);
  const [,base,other,tip]=right([[0,-.19,0,.162],[.086,1.156,-.108,.121],
    [-.16,1.843,-.31,.066],[-.197,2.75,-.428,.042],[-.66,3.363,-.62,.004]]);
  right([[-.16,1.843,-.31,.048],[.307,2.235,-.413,.022],[.48,2.69,-.447,.006]]);

  function cord(a,b,sag,width,drops=0) {
    const along=t=>{
      const p=a.clone().lerp(b,t);
      p.y-=sag*4*t*(1-t);
      return p;
    };
    threads.cord(4,12,t=>[along(t),width*(1+.33*cos(9*t)),dye(0xe1e8fa)]);
    for(let i=0;i<drops;i++) bead(threads,along(random()),random.range(.008,.022),[],5,4,1.36);
    return along;
  }
  const ridge=cord(tie,tip,.42,.009,12);
  for(const [a,b,c,edge] of [[low,fork,high,.28],[base,other,tip,.79]]) {
    const arc=cord(a,ridge(edge),.087,.006,5);
    for(let i=1;i<6;i++) cord(b,arc(i/6),.046,.004);
    cord(c,arc(.72),.116,.007);
    for(let i=1;i<5;i++) {
      const t=i*.18;
      cord(arc(1).lerp(b,t),arc(.23).lerp(b,t),.22*(1-t),.004,i);
    }
    const end=arc(.56);
    end.y-=.318;
    cord(arc(.56),end,.039,.006,2);
  }
  const web=threads.build('Torn anchor strands',{roughness:.33,emissive:0x49515e,transparent:true,opacity:.76,depthWrite:false});
  root.add(web);
  return catchFish(root,tie,site.yaw,phone);
}

export function garden(root,site,phone) {
  const leaves=surface(), stream=surface(), drop=surface();
  const r=Rand(site.seed);
  const anchor=site.point(-.903,.731);
  const heart=v(anchor.x,anchor.y+.267,anchor.z);

  // The rippled blades open in a spiral around one tight, raised cup.
  function rosette(x,z,size,n) {
    const base=site.point(x,z);
    for(let i=0;i<n;i++) {
      const row=i/(n-1), angle=i*2.39+r.range(-.13,.13);
      const width=size*r.range(.094,.159)*(1-.56*row);
      const length=size*r.range(.51,.73)*(1-.85*row);
      const dx=sin(angle)*length, dz=cos(angle)*length;
      const tip=site.point(x+dx,z+dz);
      const lift=size*r.range(.164,.276);
      const mottling=r();
      const depth=max(0,tip.y-base.y);
      function blade(u,t) {
        const a=u*2-1;
        const wave=sin(27*t+1.9*a+i);
        const edge=abs(a)**4;
        const half=width*(.021+sin(PI*t)**.66)*(.69+.72*t)*(.95+.092*wave);
        const w=a*half;
        const p=v(base.x+t*dx+w*cos(angle),base.y+.018,base.z+t*dz-w*sin(angle));
        p.y+=size*(.01+.304*row)*t+sin(PI*t)*lift*(.54+.53*row)+t*depth;
        p.y+=half*(.308*edge+.086*wave-.15*abs(a)+.045*sin(58*t)*a);
        const veins=sin(48*t-abs(a)*4);
        const light=.59+.59*smooth(0,.78,t)+.09*wave+.069*veins;
        const c=dye(0x152f1a).lerp(dye(0x799533),.33*mottling+.39*row)
          .lerp(dye(0xb9c343),.18*edge+.21*smooth(.28,.023,abs(a)))
          .multiplyScalar(light);
        return [p,c];
      }
      leaves.grid(phone?4:8,phone?8:15,blade,false,1,1,false);
      leaves.cord(3,6,t=>[blade(.5,t)[0],size*(.007-.006*t),dye(0x657a28)]);
      if(i%2===0) {
        const p=blade(r.range(.25,.76),r.range(.45,.87))[0];
        p.y+=.008*size;
        bead(leaves,p,size*r.range(.008,.019),[],6,4,.78);
      }
    }
  }
  rosette(-.903,.731,1,16);
  rosette(-1.35,.657,.54,9);
  rosette(-.521,.981,.42,8);
  rosette(.873,-.043,.64,10);
  rosette(.677,-.369,.37,8);
  rosette(-3.23,-.36,1.12,12);
  rosette(2.81,-1.39,1.21,12);
  const swing=hangingWeb(root,site,leaves,phone);
  const plants=leaves.build('Wet broadleaf rosettes',{side:DoubleSide,roughness:.48});
  plants.castShadow=true;
  root.add(plants);

  stream.cord(5,6,t=>[v(0,t,0),.0031+.001*cos(t*7),dye(0xfaf0f5)]);
  for(let i=0;i<11;i++) bead(stream,v(0,r(),0),r.range(.003,.011),[],5,4,1.27);
  const line=stream.build('Drain filament',{roughness:.24,emissive:0x807692});
  line.position.copy(heart);
  bead(drop,v(),.053,[],12,9,1.34);
  bead(drop,v(.004,.091,0),.013,[],6,5,1.52);
  const mist=drop.build('Running droplet',{roughness:.087});
  root.add(line,mist);

  const axis=v();
  return (source,time,water)=>{
    swing(time);
    line.visible=mist.visible=water;
    if(!water) return;
    line.scale.y=axis.subVectors(source,heart).length();
    line.quaternion.setFromUnitVectors(up,axis.normalize());
    const cycle=(time*.56+.74)%1;
    const run=smooth(.493,1,cycle);
    mist.position.lerpVectors(source,heart,run*run);
    mist.scale.setScalar((.13+.92*smooth(0,.51,cycle))*smooth(1,.957,cycle));
    mist.scale.y*=1+.34*sin(PI*run);
    mist.quaternion.copy(line.quaternion);
  };
}

// One transparent mesh holds the broad shade of the belly and the much
// tighter contacts at the tips of the eight feet. Refit the belly only
// when it changes ground. The small patches follow a local tangent.
export function contact(root,ctx) {
  const penumbra=surface(), rgba=[];
  function patch(n,m,w,h,opacity) {
    penumbra.grid(n,m,(u,t)=>{
      rgba.push(.012,.009,.017,opacity*smooth(1,.017,t));
      return [v(w*t*cos(u*TAU),0,h*t*sin(u*TAU)),dye(0x170e19)];
    });
  }
  patch(16,4,1.61,1.67,.88);
  const belly=rgba.length/4;
  for(let i=0;i<8;i++) patch(8,1,.25,.265,.82);
  const mesh=penumbra.build('Ground shade');
  const g=mesh.geometry, p=g.attributes.position;
  const local=p.clone();
  p.setUsage(DynamicDrawUsage);
  g.boundingSphere=new Sphere(v(),3.4);
  mesh.material.dispose();
  mesh.material=new MeshBasicMaterial({transparent:true,vertexColors:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  g.setAttribute('color',new Float32BufferAttribute(rgba,4));
  root.add(mesh);
  let prevX=Infinity,prevZ=Infinity;
  return ({x,y,z,yaw,air,charge,down},feet,near)=>{
    mesh.visible=near;
    if(!near) return;
    mesh.material.opacity=1-.61*air-.18*charge;
    mesh.position.set(x,y+.038,z);
    if(Math.hypot(x-prevX,z-prevZ)>.065) {
      prevX=x;
      prevZ=z;
      for(let i=0;i<belly;i++) p.setY(i,ctx.height(x+local.getX(i),z+local.getZ(i))-y);
    }
    const c=cos(yaw), k=sin(yaw);
    let i=belly;
    for(const foot of feet) {
      const fx=c*foot.x+k*foot.z, fz=-k*foot.x+c*foot.z;
      const ground=ctx.height(x+fx,z+fz)-y;
      const scale=(1-down)*smooth(.22,.032,foot.y-ground);
      const dx=scale ? (ctx.height(x+fx+.19,z+fz)-y-ground)/.19 : 0;
      const dz=scale ? (ctx.height(x+fx,z+fz+.19)-y-ground)/.19 : 0;
      for(let j=0;j<18;j++,i++) {
        const u=scale*local.getX(i), v=scale*local.getZ(i);
        p.setXYZ(i,fx+u,ground+dx*u+dz*v,fz+v);
      }
    }
    p.needsUpdate=true;
  };
}
