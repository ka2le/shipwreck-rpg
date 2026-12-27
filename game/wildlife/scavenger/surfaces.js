import {
  BufferGeometry, Color, DataTexture, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping,
  SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3
} from 'three';
import {Rand, TAU, smooth, lerp} from '../../../prototypes/valley-01/util.js';

export {TAU, smooth, lerp};
export const v = (x,y,z) => new Vector3(x,y,z);
const palette = new Map();
export function dye(hex) {
  if (!palette.has(hex)) palette.set(hex, new Color(hex));
  return palette.get(hex).clone();
}

// Interpolate a loft through anatomical cross-sections. Reuse the same ring
// profile for the coat and the guard hairs that grow out of its surface.
export function loft(sections) {
  const end = sections.length-1;
  return t => {
    const p = t*end, i = Math.min(end-1, Math.floor(p)), f = p-i;
    const a=sections[Math.max(0,i-1)], b=sections[i], c=sections[i+1], d=sections[Math.min(end,i+2)];
    return b.map((x,j) => {
      const m = .5*(c[j]-a[j]), n = .5*(d[j]-x), h = c[j]-x;
      return x + f*(m + f*(3*h - 2*m - n + f*(m+n-2*h)));
    });
  };
}

// Uneven, swept grain. A few deep tracks under the long fibres define
// the direction of growth even after mipmapping.
const grains=new Map();
export function grain(seed, comb) {
  const key=seed+'/'+comb;
  if (!grains.has(key)) grains.set(key,weave(seed,comb));
  return grains.get(key);
}
function weave(seed, comb) {
  const r = Rand(seed), n = 256, data = new Uint8Array(4*n*n);
  const fields = [8, 24, 64].map(h => {
    const pixels = Float32Array.from({length:n*h}, () => r() - .5);
    return (x,t) => {
      const y=t*h, row=Math.floor(y), col=x&255;
      return lerp(pixels[row*n+col], pixels[(row+1)%h*n+col], y-row);
    };
  });
  for (let j=0; j<n; j++) for (let i=0; i<n; i++) {
    const t=j/n, wave = Math.sin(t*TAU) + .36*Math.sin(2*t*TAU+i*.049);
    const x = Math.floor(i + wave*comb);
    const b = 197 + fields[0](x>>1,t)*68 + fields[1](x,t)*94 + fields[2](x,t)*52 + r.range(-24,24);
    const k=4*(n*j+i);
    data[k] = data[k+1] = data[k+2] = Math.min(b,255);
    data[k+3]=255;
  }
  const map=new DataTexture(data,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.needsUpdate=true;
  return map;
}

// The same vertices under a geometry of their own, so that each wearer can
// decide how much of it is drawn.
const worn=new Map();
function wear(kept) {
  const g=new BufferGeometry();
  Object.assign(g.attributes,kept.attributes);
  g.setIndex(kept.index);
  return g;
}
function dress(g,name,finish,skeleton,skin) {
  const material=new MeshStandardMaterial({name,vertexColors:true,roughness:.8,...finish});
  let mesh;
  if (skin) {
    mesh=new SkinnedMesh(g,material);
    mesh.bind(skeleton);
    mesh.boundingSphere=new Sphere(v(0,.45,0),1.35);
  } else mesh=new Mesh(g,material);
  mesh.name=name;
  mesh.receiveShadow=true;
  return mesh;
}

// One indexed surface per finish. Optional pairs of joint indices share
// vertices through the neck, shoulders and limb flexures. With a key it is
// only modelled the first time, and whoever comes later wears the same skin.
export function surface(skin=false,key) {
  if (worn.has(key)) {
    const already=()=>{};
    return {kept:true,grid:already,oval:already,cord:already,guard:already,
      build:(name,finish={},skeleton)=>dress(wear(worn.get(key)),name,finish,skeleton,skin)};
  }
  const pos=[], colours=[], uvs=[], indices=[], bones=[], weights=[], seams=[], hairs=[];
  function vertex([p,c,b=0,d=0,w=0],u=0,t=0) {
    pos.push(p.x,p.y,p.z);
    colours.push(c.r,c.g,c.b);
    uvs.push(u,t);
    if (skin) {
      bones.push(b,d,0,0);
      weights.push(1-w,w,0,0);
    }
    return pos.length/3-1;
  }
  // Orientation is dU cross dT, with U around the section, T along it.
  function grid(n,m,point,flip=false,repeat=0,along=1,wrap=true) {
    for (let j=0; j<=m; j++) {
      if (wrap) seams.push([pos.length/3,n]);
      for (let i=0; i<=n; i++) {
        const a=vertex(point(i/n,j/m),i/n*repeat,j/m*along);
        if (!i || !j) continue;
        const b=a-n-1;
        if (flip) indices.push(b-1,a,b,b-1,a-1,a);
        else indices.push(b-1,b,a,b-1,a,a-1);
      }
    }
  }
  function oval(p,x,y,z,c,joint=0,n=12,m=8) {
    grid(n,m,(u,t)=>{
      const h=Math.PI*t, r=Math.sin(h), a=TAU*u;
      return [v(p.x+x*r*Math.cos(a),p.y-y*Math.cos(h),p.z-z*r*Math.sin(a)),c,joint];
    });
  }
  function cord(n,m,sample,joint=0) {
    const rings=Array.from({length:m+1},(_,i)=>sample(i/m));
    let side,up;
    grid(n,m,(u,t)=>{
      const i=Math.round(t*m), [p,r,c]=rings[i];
      if (!u) {
        const axis=rings[Math.min(m,i+1)][0].clone().sub(rings[Math.max(0,i-1)][0]).normalize();
        side ??= Math.abs(axis.x)<.91 ? v(1,0,0) : v(0,0,1);
        up=axis.clone().cross(side).normalize();
        side=up.clone().cross(axis);
      }
      const a=TAU*u;
      return [p.clone().addScaledVector(side,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a)), c, joint];
    });
  }

  // Tufts share the surface pigment, the underlying joint weights and the
  // local shading normal. Dense and short on the face, long on the saddle.
  function guard(point,count,random,length,flow=-1,sideways=0) {
    for (let i=0; i<count; i++) {
      const u=random(), t=.045+.91*random();
      const [p,c,b,d,w]=point(u,t);
      const size=length(p,t)*random.range(.55,1.34);
      if (size<.002) continue;
      const along=point(u,t+.002)[0].sub(p).normalize();
      const around=point(u+.001,t)[0].sub(p).normalize();
      const normal=v().crossVectors(around,along).normalize();
      const tip=p.clone().addScaledVector(along,size*flow)
        .addScaledVector(normal,size*random.range(.2,.52))
        .addScaledVector(around,size*(random.range(-.21,.21)+sideways*Math.sign(p.x)));
      const width=size*random.range(.019,.065);
      p.addScaledVector(normal,-size*.035);
      c.multiplyScalar(random.range(.6,1.34));
      const a=vertex([p.clone().addScaledVector(around,-width),c,b,d,w]);
      vertex([p.addScaledVector(around,width),c,b,d,w]);
      vertex([tip,c.lerp(dye(0xffdaae),.022*random()**3).multiplyScalar(1.38),b,d,w]);
      indices.push(a,a+1,a+2,a,a+2,a+1);
      hairs.push([a,normal]);
    }
  }

  function build(name,finish={},skeleton,once) {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(colours,3));
    g.setAttribute('uv',new Float32BufferAttribute(uvs,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const normals=g.attributes.normal;
    for (const [a,n] of seams) {
      const p=v().fromBufferAttribute(normals,a).add(v().fromBufferAttribute(normals,a+n)).normalize();
      normals.setXYZ(a,p.x,p.y,p.z);
      normals.setXYZ(a+n,p.x,p.y,p.z);
    }
    for (const [a,p] of hairs) for (let j=a; j<a+3; j++) normals.setXYZ(j,p.x,p.y,p.z);
    if (skin) {
      // Fractions right away where several share them: see plainBones.
      g.setAttribute('skinIndex',key ? new Float32BufferAttribute(bones,4) : new Uint16BufferAttribute(bones,4));
      g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    }
    once?.(g);
    if (key) worn.set(key,g);
    return dress(key ? wear(g) : g,name,finish,skeleton,skin);
  }
  return {grid,oval,cord,guard,build};
}
