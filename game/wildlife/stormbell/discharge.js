import * as T from 'three';
import {clamp} from '../../../prototypes/valley-01/util.js';

// The three conducting tips flicker over the ice, draw up together, then
// release one short volley. Each dart carries its own fixed flight segment.
export function discharge(root,ctx,target,damage=25) {
  const geo=new T.BufferGeometry();
  const max=1728;
  const buffer=()=>new T.BufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);
  const position=buffer(),colour=buffer();
  geo.setAttribute('position',position);
  geo.setAttribute('color',colour);
  const index=[];
  for(let k=0;k<max;k+=6) index.push(k,k+1,k+3,k+3,k+1,k+4,k+1,k+2,k+4,k+4,k+2,k+5);
  geo.setIndex(index);
  const sparks=new T.Mesh(geo,new T.ShaderMaterial({
    vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 vPower;
      void main(){
        vPower=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vPower;
      void main(){
        gl_FragColor=vec4(vPower,1.);
      }`
  }));
  sparks.frustumCulled=false;
  sparks.renderOrder=6;
  sparks.name='Static discharge';
  root.add(sparks);

  const start=new T.Vector3(),end=new T.Vector3();
  const darts=[-1,0,1].map(side=>({
    origin:new T.Vector3(),axis:new T.Vector3(),point:new T.Vector3(),side,active:false
  }));
  const c=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3();
  let tick,count;

  function stroke(a,b,width,power) {
    v.subVectors(b,a);
    n.set(v.y,-v.x,0);
    if(n.lengthSq()<.00001) n.set(0,v.z,-v.y);
    n.setLength(width);
    for(let i=0;i<6;i++) {
      const t=(i%3)-1;
      const p=i<3?a:b;
      position.setXYZ(count,p.x+n.x*t,p.y+n.y*t,p.z+n.z*t);
      const q=t?0:power;
      colour.setXYZ(count++,q*.59,q*.67,q*2.7);
    }
  }

  function fork(a,b,width,jitter) {
    const total=13;
    for(let j=1;j<=total;j++) {
      c.lerpVectors(a,b,j/total);
      const q=tick+j*126;
      if(j<total) {
        c.x+=jitter*Math.sin(q*5.25);
        c.y+=jitter*Math.sin(q*2.345);
        c.z+=jitter*Math.sin(q*7.54);
      }
      stroke(j===1?a:start,c,width*5,.058);
      stroke(j===1?a:start,c,width,1.42);
      start.copy(c);
    }
  }

  function strike(time,charge,tips) {
    count=0;
    tick=Math.floor(time*23);
    if(charge>.38 || Math.sin(time*3.1)>.977) {
      fork(tips[0],tips[1],.0024+charge*.002,.017+charge*.012);
      if(charge>.54) fork(tips[1],tips[2],.0038,.026);
    }
    for(const dart of darts) {
      const {active,point,axis,origin}=dart;
      if(!active) continue;
      end.copy(point).addScaledVector(axis,-Math.min(.62,point.distanceTo(origin)));
      fork(point,end,.007,.035);
      c.copy(point).addScaledVector(axis,-.195);
      stroke(point,c,.059,.13);
      stroke(point,c,.02,1.24);
      // Short radial sparks stay visible even when approaching head-on.
      for(let j=0;j<5;j++) {
        const a=tick*2.7+j*2.4+dart.side;
        end.set(point.x+.046*Math.cos(a),point.y+.038*Math.sin(a),point.z+.017*Math.sin(2*a));
        stroke(point,end,.034,.15);
        stroke(point,end,.008,.93);
      }
    }
    sparks.visible=count>0;
    geo.setDrawRange(0,count*2);
    if(count) position.needsUpdate=colour.needsUpdate=true;
  }

  function launch(tips,aim,fan) {
    for(let i=0;i<3;i++) {
      const dart=darts[i],{origin,point,axis,side}=dart;
      origin.copy(tips[i]);
      point.copy(origin);
      const dx=aim.x-target.x,dz=aim.z-target.z;
      const distance=Math.max(.08,Math.hypot(dx,dz));
      const spread=Math.min(.47,.13*distance), wide=fan.length()>spread;
      axis.set(aim.x+side*(wide ? fan.x : dz/distance*spread),aim.y,aim.z+side*(wide ? fan.z : -dx/distance*spread));
      axis.sub(origin);
      dart.range=Math.min(ctx.fullWorld?13:4.55,axis.length()+.67);
      axis.normalize();
      dart.progress=0;
      dart.active=ctx.clearPath(target.x,target.z,origin.x,origin.z);
    }
  }

  function cancel() {
    for(const dart of darts) dart.active=false;
    sparks.visible=false;
  }

  function fly(dt) {
    const p=ctx.player;
    for(const dart of darts) {
      if(!dart.active) continue;
      const {point,origin,axis,range}=dart;
      dart.progress=Math.min(range,dart.progress+dt*(ctx.fullWorld?16.5:6.9));
      end.copy(origin).addScaledVector(axis,dart.progress);
      if(!ctx.clearPath(origin.x,origin.z,end.x,end.z) || end.y<ctx.height(end.x,end.z)+.018) {
        dart.active=false;
        continue;
      }
      // Sweep through the traveller's capsule. At low frame rates the
      // endpoint alone can miss someone crossing the dart's path.
      v.subVectors(end,point);
      const f=clamp(((p.x-point.x)*v.x+(p.z-point.z)*v.z)/(v.x*v.x+v.z*v.z||1),0,1);
      c.lerpVectors(point,end,f);
      point.copy(end);
      if(c.y<=p.y+.09 && c.y>p.y-1.61 && (c.x-p.x)**2+(c.z-p.z)**2<=.37**2 &&
          ctx.clearPath(target.x,target.z,p.x,p.z) && ctx.clearPath(origin.x,origin.z,p.x,p.z)) {
        const outcome=ctx.hurt({source:target,kind:'static',damage,knockback:4.2,x:target.x,z:target.z});
        cancel();
        return outcome;
      }
      if(dart.progress>=range) dart.active=false;
    }
    return darts.some(d=>d.active)?null:'miss';
  }

  return {strike,launch,fly,cancel};
}
