import {
  Color,DoubleSide,Group,InstancedMesh,Mesh,MeshStandardMaterial,Object3D
} from 'three';
import {Geo,Rand,lerp,TAU,smooth} from '../../../prototypes/valley-01/util.js';

const {cos,sin,abs,pow,hypot}=Math;

// Curled alder litter with a brighter raised midrib, a pinched base and
// irregular, serrated edges. Bake the settled leaves and grass in one batch.
export function leafBed(site,phone,map) {
  const root=new Group(), random=Rand(site.seed);
  const mulch=new Geo({color:3}), falling=new Geo({color:3});
  const material=new MeshStandardMaterial({
    name:'Dried alder',side:DoubleSide,map,vertexColors:true,roughness:.88
  });
  const point=(x,z)=>site.point(x,z).y;
  // Soft contact darkening beneath the planted loops on shadowless tiers.
  const shade=new Geo({color:4});
  const n=phone?14:22;
  for(let i=0;i<=n;i++) for(let j=0;j<=n;j++) {
    const x=(j/n-.5)*5.31-.23,z=(.5-i/n)*3.94-.3;
    const r=hypot((x+.235)/2.58,(z+.27+.16*sin(2*x))/1.68);
    const alpha=.66*smooth(1,.63,r);
    const k=shade.v(x,point(x,z)+.027,z,0,1,0,0,0,[.016,.008,.003,alpha]);
    if(i&&j) {
      shade.tri(k-n-2,k-n-1,k);
      shade.tri(k-n-2,k,k-1);
    }
  }
  root.add(new Mesh(shade.build(),new MeshStandardMaterial({
    name:'Litter underneath the coil',vertexColors:true,transparent:true,depthWrite:false,roughness:1
  })));
  const midrib=[-.5,-.047,.047,.5];
  function leaf(batch,x,y,z,angle,length,color,detail) {
    const dx=sin(angle),dz=cos(angle), width=random.range(.47,.79);
    const bend=random.range(-.16,.22),roll=random.range(-.34,.34);
    const rows=detail?10:6, cols=detail?4:3;
    const pos=[],tints=[];
    for(let i=0;i<rows;i++) {
      const t=i/(rows-1), f=(t-.5)*length;
      const weight=.034+pow(sin(Math.PI*t),.75)*(.94+.26*t);
      const h=abs(t-.46)**2*.52*length;
      for(let j=0;j<cols;j++) {
        const d=detail?midrib[j]:j*.5-.5;
        const w=d*length*weight*width*(.94+.08*(i%2)+.087*random());
        const l=w+length*(t-.46)**2*bend;
        pos.push(x+dx*f+dz*l,y+h+w*roll+abs(w)*(.13+.46*t),z+dz*f-dx*l);
        const tint=lerp(.58,1.13,t)*random.range(.76,1.19)*(abs(d)<.1?1.22:.94);
        tints.push([color.clone().multiplyScalar(tint).toArray()]);
      }
    }
    batch.surface(rows,cols,pos,false,(i,j)=>[detail?midrib[j]+.5:j*.5,i/(rows-1)],(i,j)=>tints[i*cols+j]);
  }

  const colors=[0x77411d,0x563119,0xb16a22,0x98611c,0x844126,0x493122,0xce872c,0x66371c];
  const count=phone?236:392;
  for(let i=0;i<count;i++) {
    const angle=random()*TAU,r=2.84*pow(random(),.647);
    const x=r*cos(angle),z=r*sin(angle)*.755-.072;
    const light=random.range(.69,1.23)*smooth(.09,1.73,r)*.88+.23;
    const len=random.range(.15,.43)*lerp(1,.51,smooth(1.7,2.89,r));
    leaf(mulch,x,point(x,z)+random.range(.01,.062),z,random()*TAU,len,
      new Color(random.pick(colors)).multiplyScalar(light),!phone&&i%5===0);
  }
  const tuft=new Geo({color:3});
  for(let i=0;i<17;i++) {
    const angle=random()*TAU,r=random.range(1.88,2.83);
    const x=r*cos(angle),z=r*sin(angle)*.67;
    const y=point(x,z);
    for(let j=0;j<8;j++) {
      const lean=random.range(.09,.28),height=random.range(.12,.37),a=random()*TAU;
      const bx=x+.119*sin(a),bz=z+.119*cos(a);
      const green=new Color(random.pick([0x81843b,0x9b7426,0xc98832,0xc19d3a]));
      const pos=[],tints=[];
      for(let k=0;k<4;k++) for(const side of [-1,1]) {
        const t=k/3,w=side*.013*(1-.98*t*t);
        pos.push(bx+lean*t*t*sin(a)+w*cos(a),y-.058+height*t,bz+lean*t*t*cos(a)-w*sin(a));
        tints.push([green.clone().multiplyScalar(.14+.84*t+.14*side).toArray()]);
      }
      if(i===16) for(let k=0;k<pos.length;k+=3) {
        pos[k]-=x;
        pos[k+1]-=y;
        pos[k+2]-=z;
      }
      const batch=i===16?tuft:mulch;
      batch.surface(4,2,pos,false,(i,j)=>[.31+j*.38,i/3],(i,j)=>tints[2*i+j]);
    }
  }
  root.add(new Mesh(mulch.build(),material));
  const grass=new Mesh(tuft.build(),material);
  grass.position.set(.82,point(.82,1.529),1.529);
  root.add(grass);

  // Behind the neck, dry leaves take minutes to fall. A few centimetres
  // outside its reach the same leaves tumble quickly across the trail.
  leaf(falling,0,0,0,0,.24,new Color(0xbe792b),true);
  const drift=Array.from({length:phone?7:12},(_,i)=>{
    const z=i%3===0?1.74:-.22-random()*.88;
    const x=z>1?(i%2?1:-1)*random.range(1.13,1.97):random.range(-1.97,1.97);
    return {x,z,y:point(x,z),phase:random(),gain:random.range(.53,1.07),
      speed:z>1?.27*random.range(.8,1.26):.0072*random.range(.31,1.1)};
  });
  const leaves=new InstancedMesh(falling.build(),material,drift.length);
  leaves.frustumCulled=false;
  root.add(leaves);
  const next=new Object3D();
  let time=0;
  function pose(a,dt) {
    time=a.time===0?0:time+dt;
    grass.rotation.x=.21+.23*sin(5.2*time)+.74*a.tension+.29*a.out;
    grass.rotation.z=.23*sin(4*time)*(.48+.65*a.tension);
    drift.forEach(({x,y,z,phase,gain,speed},i)=>{
      const u=(phase+time*speed)%1;
      const slow=z<1;
      const snap=(slow?.12:.41)*a.tension*smooth(0,.66,1-abs(x+.81)*.28)*(.7+.3*sin(phase*9));
      const n=TAU*(u+phase);
      next.position.set(x+.38*sin(n)+.12*sin(2*n),y+.08+1.85*(1-u)+snap,z+.19*cos(n));
      next.rotation.set(n*1.41+snap,n*2.88,.8*sin(1.92*n));
      next.scale.setScalar(gain*smooth(0,.082,u)*smooth(1,.87,u));
      next.updateMatrix();
      leaves.setMatrixAt(i,next.matrix);
    });
    leaves.instanceMatrix.needsUpdate=true;
  }
  return {root,pose};
}
