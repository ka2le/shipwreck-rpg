import {
  BufferGeometry, Color, DataTexture, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, MathUtils, MeshStandardMaterial, RepeatWrapping,
  SkinnedMesh, Sphere, Vector3
} from 'three';

export const vec=(x,y,z)=>new Vector3(x,y,z);
export const {smoothstep,lerp}=MathUtils;
export const tau=Math.PI*2;
const {floor,sin,cos}=Math;

// Catmull-Rom through unevenly spaced anatomical landmarks. Sampling by
// station index puts more rings on the nose, knuckles and tip of the blade.
export function section(stations,v) {
  const end=stations.length-1, i=Math.min(end-1,floor(v*end)), f=v*end-i;
  const a=stations[Math.max(0,i-1)], b=stations[i], c=stations[i+1], d=stations[Math.min(end,i+2)];
  return b.map((x,j)=>{
    const slope=(c[j]-a[j])*.5,next=(d[j]-x)*.5;
    return x+f*(slope+f*(3*(c[j]-x)-2*slope-next+f*(2*(x-c[j])+slope+next)));
  });
}

export function randomStream(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Tileable guard hair, underwool, and wet clumps. V runs with the grain.
// A single linear texture carries both the variation in pigment and relief.
function pelt(random) {
  const n=256, pixels=new Uint8Array(n*n*4);
  function layer(width,height) {
    const field=Float32Array.from({length:width*height},()=>random()-.5);
    function at(x,y) {return field[(x&(width-1))+(y&(height-1))*width];}
    return (u,v)=>{
      const x=u*width,y=v*height,i=floor(x),j=floor(y);
      return lerp(lerp(at(i,j),at(i+1,j),x-i),lerp(at(i,j+1),at(i+1,j+1),x-i),y-j);
    };
  }
  const clump=layer(16,8), tuft=layer(64,16), fibre=layer(256,16), down=layer(256,64);
  for(let i=0;i<n*n;i++) {
    const v=floor(i/n)/n,u=i%n/n+.011*sin(v*tau)+.015*clump(i%n/n,v);
    const streak=.74+.25*clump(u,v)+.29*tuft(u,v)+.42*fibre(u,v)+.32*down(u,v)+.14*(random()-.5);
    // Reserve the texel at (0,0) for small unpatterned details.
    const c=(i%n===0 || i%n===n-1) && (i<n || i>=n*(n-1))
      ? 200 : Math.min(255,Math.round(streak*255));
    pixels.set([c,c,c,255],i*4);
  }
  const map=new DataTexture(pixels,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

// Its coat takes a tenth of a second to grow. Whoever comes later wears the same one over bones of its own.
const coats=new Map();
export function sculpt(quality) {
  const random=randomStream(471917), kept=coats.get(quality);
  const position=[],color=[],uv=[],joints=[],weights=[],indices=[],seams=[],hair=[];
  // The strokes use linear RGB. Cache the painted pigments, not each mix.
  const pigments=new Map();
  function paint(hex) {
    if(!pigments.has(hex)) pigments.set(hex,new Color(hex));
    return pigments.get(hex).clone();
  }
  function vertex(p,c,w,u=0,v=0) {
    position.push(p.x,p.y,p.z);
    color.push(c.r,c.g,c.b);
    uv.push(u,v);
    const [a,b=0,t=0]=w;
    joints.push(a,b,0,0);
    weights.push(1-t,t,0,0);
    return position.length/3-1;
  }
  // Sample a swept surface and leave its seam split for UVs only.
  function grid(n,m,sample,flip=false,closed=true) {
    const start=position.length/3, stride=n+1;
    for(let j=0;j<=m;j++) {
      for(let i=0;i<=n;i++) {
        const [p,c,w,u,v]=sample(i/n,j/m);
        const a=vertex(p,c,w,u,v), b=a-stride;
        if(!i || !j) continue;
        if(flip) indices.push(a,b-1,b,a,a-1,b-1);
        else indices.push(a,b,b-1,a,b-1,a-1);
      }
      if(closed) seams.push([start+j*stride,n]);
    }
  }
  // Tapered lines with a parallel-transported cross-section for whiskers,
  // lid margins, and callus ridges.
  function cord(n,m,sample,w) {
    const rings=Array.from({length:m+1},(_,i)=>sample(i/m));
    let side;
    grid(n,m,(u,v)=>{
      const j=Math.round(v*m),[p,r,c]=rings[j];
      if(!u) {
        const axis=rings[Math.min(m,j+1)][0].clone().sub(rings[Math.max(0,j-1)][0]).normalize();
        side??=Math.abs(axis.y)>.97?vec(1,0,0):vec(0,1,0);
        const up=axis.clone().cross(side).normalize();
        side=up.clone().cross(axis);
        rings[j].push(up);
      }
      const offset=side.clone().multiplyScalar(sin(u*tau)*r).addScaledVector(rings[j][3],cos(u*tau)*r);
      return [offset.add(p),c,typeof w==='function'?w(v):w];
    });
  }
  // Individual tapered, opaque locks break up the silhouette. Use the
  // surface normal so the tips do not sparkle as the swimmer rolls.
  function groom(sample,count,length,reverse=false) {
    if(quality==='phone') count*=.35;
    for(let i=0;i<count;i++) {
      const u=random(),v=.03+random()*.94;
      const [p,c,w]=sample(u,v);
      const size=length(p)*(random()*.74+.48);
      if(!size) continue;
      const along=sample(u,v+.002)[0].sub(p).normalize();
      const around=sample(u+.001,v)[0].sub(p).normalize();
      const normal=along.clone().cross(around).normalize();
      if(reverse) normal.negate();
      const tip=p.clone().addScaledVector(along,-size).addScaledVector(around,size*(random()-.5)*.49)
        .addScaledVector(normal,size*(.21+random()*.33));
      const wide=size*(.018+random()*.045);
      p.addScaledVector(normal,-size*.045);
      c.multiplyScalar(.72+random()*.41);
      const a=vertex(p.clone().addScaledVector(around,-wide),c,w);
      vertex(p.clone().addScaledVector(around,wide),c,w);
      vertex(tip,c.multiplyScalar(1.34),w);
      indices.push(a,a+1,a+2,a,a+2,a+1);
      hair.push([a,normal]);
    }
  }

  // Grains gather in the long hairs at the wrists and along the leading
  // edge. Embed each granule in the surface and keep its skin weights.
  function frost(sample,count,locate) {
    if(quality==='phone') return;
    const ice=paint(0xebf8fc);
    for(let i=0;i<count;i++) {
      const [u,v]=locate(random);
      for(let j=0;j<4;j++) {
        const [p,,w]=sample(u+.024*(random()-.5),v+.029*(random()-.5));
        const r=.002+random()**3*.011;
        const a=vertex(p.clone().add(vec(-r,-.56*r,-.63*r)),ice,w);
        vertex(p.clone().add(vec(r,-.36*r,-r)),ice,w);
        vertex(p.clone().add(vec(.27*r,-.56*r,r)),ice,w);
        vertex(p.clone().add(vec(.14*r,r,.21*r)),ice,w);
        indices.push(a,a+1,a+2,a,a+3,a+1,a+1,a+3,a+2,a+2,a+3,a);
      }
    }
  }

  function shape() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(position,3));
    g.setAttribute('color',new Float32BufferAttribute(color,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setAttribute('skinIndex',new Float32BufferAttribute(joints,4)); // see plainBones
    g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    g.setIndex(indices);
    g.computeVertexNormals();
    const normals=g.attributes.normal, tmp=vec();
    for(const [a,stride] of seams) {
      tmp.fromBufferAttribute(normals,a).add(vec().fromBufferAttribute(normals,a+stride)).normalize();
      normals.setXYZ(a,tmp.x,tmp.y,tmp.z);
      normals.setXYZ(a+stride,tmp.x,tmp.y,tmp.z);
    }
    for(const [a,n] of hair) for(let j=a;j<a+3;j++) normals.setXYZ(j,n.x,n.y,n.z);
    return {g,map:pelt(random)};
  }
  function build(skeleton) {
    if(!kept) coats.set(quality,shape());
    const {g:{attributes,index},map}=coats.get(quality), g=new BufferGeometry();
    Object.assign(g.attributes,attributes);
    g.setIndex(index);
    const material=new MeshStandardMaterial({
      name:'Snowkeel • winter coat',map,bumpMap:map,bumpScale:.0018,roughness:.72,vertexColors:true
    });
    const mesh=new SkinnedMesh(g,material);
    mesh.name='Snowkeel';
    mesh.receiveShadow=true;
    mesh.add(skeleton.bones[0]);
    mesh.bind(skeleton);
    mesh.boundingSphere=new Sphere(vec(0,.35,0),2.15);
    return mesh;
  }
  const already=()=>{};
  return {paint,build,random,...kept ? {grid:already,cord:already,groom:already,frost:already} : {grid,cord,groom,frost}};
}
