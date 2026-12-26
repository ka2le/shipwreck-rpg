import {DynamicDrawUsage,InstancedMesh,IcosahedronGeometry,MeshStandardMaterial,Object3D} from 'three';
import {randomStream,smoothstep as step} from './sculpt.js';

const {cos,sin,abs,max,min}=Math;

// The bed is shared with the static fungi. Preserve the undeformed
// elevations for the walking surface and only move the snow crust.
function crust(geometry,random) {
  const {position,color}=geometry.attributes;
  const start=position.array.slice(),tint=color.array.slice();
  const track=new Float32Array(position.count);
  const grain=Float32Array.from(track,()=>.79+random()*.42);
  let elapsed=0;
  position.setUsage(DynamicDrawUsage);
  color.setUsage(DynamicDrawUsage);
  geometry.attributes.normal.setUsage(DynamicDrawUsage);
  function reset(body) {
    track.fill(0);
    elapsed=0;
    // Seed the last stretch of trough on the initial feeding approach.
    for(let i=0;i<position.count;i++) {
      const dx=start[i*3]-body.x,dz=start[i*3+2]-body.z;
      const back=-dx*sin(body.yaw)-dz*cos(body.yaw);
      const side=dx*cos(body.yaw)-dz*sin(body.yaw)+back*back*.14;
      if(back>0 && back<2.8)
        track[i]=(1-step(abs(side),.058,.88))*(1-step(back,1.86,2.8));
    }
  }
  function update(b,dt) {
    // The full crust includes several thousand vertices. A resting animal
    // only needs gradual settling, a fast breach needs every wave sample.
    // A hunter out on the open snow leaves the crust to settle as well.
    elapsed+=dt;
    if(dt && elapsed<(b.state==='graze'||b.state==='dead'||b.away ? .125 : 1/30)) return;
    const heading=sin(b.yaw),lateral=cos(b.yaw);
    const fade=Math.exp(-elapsed*.236), active=b.state==='dead'?1-step(b.age,1.2,3.8):1;
    elapsed=0;
    const swim=step(-b.depth,.22,.93);
    const warn=step(b.warning,.03,.87);
    const front=.67+1.32*warn;
    for(let i=0;i<position.count;i++) {
      const k=i*3,dx=start[k]-b.x,dz=start[k+2]-b.z;
      const cross=dx*lateral-dz*heading,side=abs(cross),ahead=dx*heading+dz*lateral;
      let ridge=0,dent=0,shade=0,glow=0;
      track[i]*=fade;
      if(active && side<1.6 && ahead>-1.9 && ahead<front+.63) {
        const area=step(ahead,-1.89,-.82)*(1-step(ahead,.19,.95))*active;
        const displaced=(1-step(side,.061,.86))*area;
        track[i]=max(track[i],displaced);
        const bow=1-step(abs(ahead-front+.38*side),0,.57+.2*warn);
        const rim=1-step(abs(side-.68+.07*sin(8*ahead)),0,.49);
        ridge=(.155+.092*b.surge)*rim*area;
        ridge+=(.16*swim+.289*warn+.124*b.surge)*bow*(1-step(side,.08,.91))*active;
        shade=(1-step(side,.22,1.19))*area*.71;
        const palm=step(ahead,-.17,.44)*(1-step(ahead,1.11,1.44))*
          (1-step(abs(side-.926),.249,.577))*(1-swim);
        shade+=palm*.73;
        ridge*=1-palm;
        dent+=palm*.038;
        shade*=active;
        glow=displaced*(.48+.38*swim)+warn*bow*(1-step(side,.16,.51));
      }
      const mark=track[i];
      // The centre settles below an uneven lip on each side. Darker
      // granules and a trace of blue-green persist when the animal leaves.
      dent+=.062*mark;
      const lip=.119*(1-step(abs(mark-.349),.025,.237))*step(mark,.09,.35);
      position.array[k+1]=start[k+1]+max(lip,ridge)*grain[i]-dent;
      const light=max(.147,1-.87*mark-shade);
      color.array[k]=tint[k]*light;
      color.array[k+1]=tint[k+1]*light+.25*glow+.048*mark;
      color.array[k+2]=tint[k+2]*light+.189*glow+.084*mark;
    }
    position.needsUpdate=color.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  return {reset,update};
}

export function createWake({snow,quality},site,root) {
  const random=randomStream(site.seed+91);
  const bed=snow?.geometry && crust(snow.geometry,random);
  const capacity=quality==='phone'?56:152;
  const snowballs=new InstancedMesh(new IcosahedronGeometry(1,0),
    new MeshStandardMaterial({color:0xe6f7fa,roughness:.86}),capacity);
  // Landed flakes stay in the pool, past the live ones, to be thrown again.
  const particles=[],flake=new Object3D();
  let budget=0,live=0;
  snowballs.frustumCulled=false;
  snowballs.name='Snowkeel • powder';
  snowballs.instanceMatrix.setUsage(DynamicDrawUsage);
  root.add(snowballs);
  function reset(body) {
    bed?.reset(body);
    snowballs.count=budget=live=0;
  }
  function update(body,dt) {
    bed?.update(body,dt);
    const {x,z,ground,yaw,warning,surge,speed}=body;
    const power=surge+min(1,speed*.3)+1.4*(body.spray||0);
    const burst=body.state==='dead'?0:power;
    budget+=dt*burst*capacity*.96;
    const c=cos(yaw),s=sin(yaw);
    for(;budget>=1;budget--) {
      if(live>=capacity) {budget=0;break;}
      const side=random()<.5?1:-1;
      const drift=side*(.14+random()*.604);
      const forward=.37+random()*.61+warning*1.12;
      const out=side*(.5+random()*1.47);
      const back=-.52-random()*1.21+speed*.28;
      const p=particles[live]??={};
      live++;
      p.x=x+c*drift+s*forward; p.y=ground+.086; p.z=z-s*drift+c*forward;
      p.dx=c*out+s*back; p.dy=1.04+random()*(1.39+power*.97); p.dz=-s*out+c*back;
      p.radius=.004+.026*random()**3; p.base=ground; p.angle=random()*5;
    }
    let count=0;
    for(let i=0;i<live;i++) {
      const p=particles[i];
      p.dy-=dt*10.86;
      p.x+=dt*p.dx; p.y+=dt*p.dy; p.z+=dt*p.dz;
      if(p.y<p.base-.12) continue;
      flake.position.set(p.x,p.y,p.z);
      flake.rotation.set(p.angle,p.dy,p.dy+p.angle);
      flake.scale.set(p.radius,p.radius*.76,p.radius*1.12);
      flake.updateMatrix();
      snowballs.setMatrixAt(count,flake.matrix);
      particles[i]=particles[count];
      particles[count++]=p;
    }
    live=snowballs.count=count;
    snowballs.instanceMatrix.needsUpdate=true;
  }
  return {reset,update};
}
