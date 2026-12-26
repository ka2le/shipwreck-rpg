import {
  BufferGeometry, CatmullRomCurve3, Color, DataTexture, DoubleSide, Float32BufferAttribute,
  Group, LinearFilter, LinearMipmapLinearFilter, MathUtils, Mesh, MeshStandardMaterial, RepeatWrapping, Vector3
} from 'three';

const {sin,cos,PI,max,min} = Math;
const tau=2*PI;
const {smoothstep}=MathUtils;

function grain() {
  const n=192, data=new Uint8Array(n*n*4);
  for(let i=0;i<n;i++) {
    const t=tau*i/n;
    for(let j=0;j<n;j++) {
      const a=tau*j/n;
      const grain=sin(a*39+sin(11*a+3*t)*2.1+sin(t*12+a*6)*.66);
      const crack=max(0,sin(17*a+sin(t*2+a*3))+.11*sin(19*a+7*t))**7;
      const flake=cos(67*t+13*a+sin(a*19)*.49);
      const g=min(255,max(27,185+grain*39-61*crack+flake*25+25*sin(88*a-64*t)));
      const p=4*(i*n+j);
      data[p]=data[p+1]=data[p+2]=g;
      data[p+3]=255;
    }
  }
  const map=new DataTexture(data,n,n);
  map.magFilter=LinearFilter;
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.wrapS=map.wrapT=RepeatWrapping;
  map.needsUpdate=true;
  return map;
}

// Narrow crown with a weathered strip of pale inner bark at feeding height.
// A single mesh batches trunk, whips, leaves, root flare and old shavings.
export function willow(tree,yaw,side,seed,ctx) {
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const root=new Group();
  root.position.set(tree.x,tree.y,tree.z);
  root.rotation.y=yaw;
  const pos=[],rgb=[],uv=[],indices=[], c=new Color();
  function point(p,color,value,u=0,v=0) {
    pos.push(p.x,p.y,p.z);
    uv.push(u,v);
    c.setHex(color).multiplyScalar(value);
    rgb.push(c.r,c.g,c.b);
    return pos.length/3-1;
  }
  function quad(i,j) {
    indices.push(i,j,i+1,i+1,j,j+1);
  }
  function sprig(p,q,width,color) {
    const d=q.clone().sub(p);
    const across=new Vector3(d.z,.26*d.length(),-d.x).normalize().multiplyScalar(width);
    const middle=p.clone().lerp(q,.36);
    middle.y+=width;
    const k=point(p,color,.45);
    point(middle.clone().sub(across),color,.74);
    point(middle.clone().add(across),color,1.14);
    point(q,color,1.23);
    quad(k,k+2);
  }
  function branch(path,base,tip,n,rows,stem=false) {
    const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
    const ridges=Array.from({length:n},()=>random());
    const axis=new Vector3(),u=new Vector3(),v=new Vector3();
    const ref=new Vector3(1,0,0);
    if (Math.abs(curve.getTangent(.5).x)>.81) ref.set(0,0,1);
    for(let i=0;i<=rows;i++) {
      const t=i/rows, centre=curve.getPoint(t);
      curve.getTangent(t,axis);
      u.crossVectors(axis,ref).normalize();
      v.crossVectors(axis,u);
      let width=base+(tip-base)*t+(stem ? .081*(1-t)**14 : 0);
      if(stem && ctx.graft)width*=1-smoothstep(centre.y,1.71,1.85);
      for(let j=0;j<=n;j++) {
        const ridge=ridges[j%n];
        const radius=width*(.96+.13*ridge+.026*sin(53*t+j*.69));
        const a=tau*j/n+.05*sin(14*t);
        const p=centre.clone().addScaledVector(u,radius*cos(a)).addScaledVector(v,radius*sin(a));
        const scar=stem && p.z<.058 && Math.abs(p.y-1)<.27+.16*ridge;
        const tint=scar ? (ridge>.32?0xffdb81:0xd08f42) :
          ridge<.23?0x514330 : (random()<.13 ? 0x757634 : 0x796044);
        const k=point(p,tint,(.79+.5*ridge+.24*random())*(stem ? .64+.36*smoothstep(p.y,0,.4) : 1),
          j/n,p.y*1.94);
        if(i&&j&&(!stem||!ctx.graft||centre.y<1.88)) quad(k-n-2,k-1);
      }
    }
  }

  branch([[-.1*side,-.16,.025],[-.045*side,.49,0],[0,.99,0],
    [.075*side,1.58,.04],[.18*side,2.1,.12],[.15*side,2.74,.19],[.32*side,3.54,.23]],
    .122,.022,31,43,true);
  for(let i=0;i<8;i++){
    const dx=cos(i*2.39),dz=sin(i*2.39);
    branch([[-.057*side,.23,0],[dx*.14,.065,dz*.14],[dx*.47,-.061,dz*.47]],.083,.021,7,5);
  }
  if(!ctx.graft)for(let i=0;i<14;i++) {
    const dx=cos(i*2.4),dz=sin(i*2.4), h=2.05+i*.099, r=1.01-i*.041;
    const x=.21*side+.13*random(),z=.15;
    branch([[side*(i<9?.166:.23),h,.18],[x+.43*r*dx,h+.33,z+.46*r*dz],
      [x+r*dx,h+.54,z+r*dz]],.033,.008,6,6);
    for(let j=0;j<3;j++) {
      const a=x+r*dx*(.67+.157*j),b=z+r*dz*(.67+.157*j);
      const length=.32+random()*.55;
      const foot=(t)=>new Vector3(a+.15*t*dx,h+.494-t*length,b+.15*t*dz+.064*sin(4*t));
      branch([foot(0).toArray(),foot(.5).toArray(),foot(1).toArray()],.01,.003,4,4);
      for(let k=0;k<12;k++) {
        const p=foot(k/12), spin=k*2.4+i;
        const q=p.clone().add(new Vector3(.122*cos(spin),-.125-random()*.12,.122*sin(spin)));
        sprig(p,q,.023+random()*.02,random()<.2?0xa4ad34:0x758132);
      }
    }
  }
  for(let i=0;i<35;i++) {
    const a=random()*tau, p=new Vector3(.44*cos(a)*random(),.018,.57*sin(a)*random());
    p.y+=ctx.height(tree.x+cos(yaw)*p.x+sin(yaw)*p.z,tree.z+cos(yaw)*p.z-sin(yaw)*p.x)-tree.y;
    const q=p.clone().add(new Vector3(random()*.18-.09,.019,random()*.19-.095));
    sprig(p,q,.013,random()<.7?0xc58a44:0xf9cf91);
  }
  const mat = new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.89,map:grain()});
  function mesh() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const m=new Mesh(g,mat);
    root.add(m);
    return m;
  }
  const sapling=mesh();
  // Keep the jaws, stripped patch and moving fibres on the authored stem.
  ctx.graft?.(sapling,.09*side,0,.055,1,1.7);
  pos.length=rgb.length=uv.length=indices.length=0;
  const rows=13,count=6;
  for(let k=0;k<count;k++) {
    for(let i=0;i<=rows;i++) {
      const j=point(new Vector3(),k===0?0xeaaf67:0xffdd97,1+random()*.22,0,i/rows);
      point(new Vector3(),0xffcb70,1.12+random()*.16,.07,i/rows);
      if(i) quad(j-2,j);
    }
  }
  const fibres=mesh();
  fibres.frustumCulled=false;
  const geo=fibres.geometry, attr=geo.attributes.position;
  const local=new Vector3();

  function strip(time,chew,pull,close,jaw) {
    sapling.rotation.z=.008*sin(3.21*time)+.014*pull*side;
    sapling.rotation.x=-.044*pull;
    fibres.visible=close>.53;
    if(!fibres.visible) return;
    local.copy(jaw).sub(root.position).applyAxisAngle(up,-yaw);
    let at=0;
    for(let k=0;k<count;k++) {
      const phase=(chew/tau+k*.052)%1;
      const snap=smoothstep(phase,.68,.94);
      for(let i=0;i<=rows;i++) {
        const u=i/rows;
        const t=u+(1-u)*snap;
        const bow=sin(PI*t);
        const w=(k===0 ? .041 : .014)*min(1,phase*18,(1-phase)*16)*(.72+.28*sin(i+k));
        const x=local.x*t+(.014*k-.047)*(1-t)+.041*sin(k*2+u*5)*bow;
        const y=(1.087-.225*phase)*(1-t)+local.y*t+bow*(.062*sin(k+chew)-.033);
        const z=local.z*t-(1-t)*(.074+.047*pull)-.064*bow;
        const curl=.55*sin(6*t+k)+.65;
        attr.setXYZ(at++,x-w,y-curl*w,z);
        attr.setXYZ(at++,x+w,y+curl*w,z+.009);
      }
    }
    attr.needsUpdate=true;
    geo.computeVertexNormals();
  }
  return {root,strip};
}
const up=new Vector3(0,1,0);
