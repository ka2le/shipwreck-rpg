import {BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial} from 'three';
import {surface,v,dye,smooth,TAU} from '../scavenger/surfaces.js';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {trefoil} from './leaves.js';

const {cos,sin,PI}=Math;

// Warm, disturbed soil, last year's leaves and clover at the edges.
// No blockers. All points, including contact shade, sample the walk mesh.
export function woodland(ctx,site,members) {
  const rand=Rand(site.seed),root=new Group(), bed=surface();
  for(const {home} of members){
    const place=(a,d,y=0)=>{
      const x=home.x+sin(a)*d,z=home.z+cos(a)*d;
      return v(x,ctx.height(x,z)+y,z);
    };
    bed.grid(32,9,(u,t)=>{
      const a=TAU*u;
      const d=(.57+.065*sin(a*7)+.033*sin(a*17))*t;
      const p=place(a,d,.024+.028*sin(PI*t)+rand.range(-.023,.024)-.088*t**6);
      const c=dye(0x402619).lerp(dye(0x70662f),smooth(.47,1,t)*rand());
      return [p,c.multiplyScalar(rand.range(.53,1.58))];
    },true);
    for(let i=0;i<31;i++){
      const p=place(rand()*TAU,rand.range(.15,.55),.037);
      const r=rand.range(.014,.067);
      bed.oval(p,r,r*rand.range(.32,.68),r*.62,dye(rand.pick([0x4d3023,0x714931,0x4e5428])),0,6,4);
    }
    for(let i=0;i<17;i++){
      const a=rand()*TAU,d=rand.range(.37,.91);
      const p=place(a,d,-.01);
      const q=place(a,d+.057,rand.range(.063,.161));
      trefoil(bed,p,q,rand.range(.031,.084),0);
    }
    for(let i=0;i<13;i++){
      const a=rand()*TAU,d=rand.range(.49,1.01),len=rand.range(.16,.28);
      const p=place(a,d), angle=rand()*TAU;
      const c=dye(rand.pick([0x884a1c,0x9a6e31,0xb08337,0x705020]));
      bed.grid(4,6,(u,t)=>{
        const b=(u-.5)*len*.47*sin(t*PI);
        const x=p.x+cos(angle)*b+sin(angle)*t*len,z=p.z-sin(angle)*b+cos(angle)*t*len;
        const y=ctx.height(x,z)+.014+.037*t*t+Math.abs(b)*.4;
        return [v(x,y,z),c.clone().multiplyScalar(rand.range(.62,1.14))];
      },true,.1,.2,false);
    }
  }
  root.add(bed.build('Clover and earth',{side:DoubleSide}));

  // One soft patch per moving burl, even when shadows are switched off.
  const g=new BufferGeometry(), points=[],rgba=[],index=[];
  for(const a of members)for(let k=0;k<8;k++)for(let i=0;i<18;i++) {
    const t=k/7,phi=i*TAU/18;
    const n=points.push({u:sin(phi)*t*.55*a.size,w:cos(phi)*t*.47*a.size})-1;
    rgba.push(.012,.006,.003,.52*smooth(1,.15,t));
    if(k>0) {
      const q=i===17?n-17:n+1;
      index.push(n-18,n,q,q,q-18,n-18);
    }
  }
  const pos=new Float32BufferAttribute(new Float32Array(points.length*3),3);
  g.setAttribute('position',pos);
  g.setAttribute('color',new Float32BufferAttribute(rgba,4));
  g.setIndex(index);
  const mesh=new Mesh(g,new MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }));
  mesh.frustumCulled=false;
  root.add(mesh);
  const last=members.map(()=>({}));
  return {root,update(){
    // The digging motion stays over one footprint. Only resample a patch
    // when its owner travels, using a local tangent while it is airborne.
    const count=points.length/members.length;
    for(let n=0;n<members.length;n++){
      const {x,z}=members[n];
      if(x===last[n].x && z===last[n].z) continue;
      last[n].x=x;
      last[n].z=z;
      const y=ctx.height(x,z)+.069;
      const dx=ctx.height(x+.5,z)-ctx.height(x-.5,z);
      const dz=ctx.height(x,z+.5)-ctx.height(x,z-.5);
      for(let i=n*count;i<(n+1)*count;i++){
        const {u,w}=points[i];
        pos.setXYZ(i,x+u,y+u*dx+w*dz,z+w);
      }
      pos.needsUpdate=true;
    }
  }};
}
