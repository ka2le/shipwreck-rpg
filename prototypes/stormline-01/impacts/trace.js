import * as T from 'three';
import { index } from '../../valley-sword-01/environment/valley/forest.js';
import { GIRTH } from '../../valley-sword-01/environment/valley/timber.js';
import { seatedStones } from '../../valley-sword-01/environment/valley/mineral.js';
import { variety } from '../../valley-sword-01/environment/trees/species.js';

const {abs,min,max,sin,cos,sqrt}=Math;
const block=48*3;

// The landscape builds in strips. Cache a tight box around each short run of
// faces, shared across every occurrence of that model. Tiles are recycled.
function partition(g,tiles) {
  const {position:p}=g.attributes, idx=g.index?.array;
  let count=idx?.length ?? p.count;
  if(tiles) {
    // Omit the skirts hanging off the edges of the terrain grid.
    const n=sqrt(p.count+4)-3;
    count=6*n*n;
  }
  const boxes=[];
  const v=new T.Vector3();
  for(let i=0;i<count;i+=block) {
    const b=new T.Box3();
    for(let j=i;j<min(i+block,count);j++) b.expandByPoint(v.fromBufferAttribute(p,idx?idx[j]:j));
    boxes.push(b);
  }
  return {boxes,count,version:p.version};
}

// Match the material of the tangible parts of the valley. Keep distant
// duplicates, shadow casters, atmospheric sheets and ground skirts out.
function surface(m) {
  const {name,geometry:{attributes:a}}=m;
  if(name==='gap') return 'magic';
  if(name==='frozen-tarn') return 'ice';
  if(a.aTint && a.aFlow || /^(spring-pool|white-water|gorge-pool|brim-pool|gorge-falls|far-fall|Tarns)$/.test(name)) return 'water';
  if(name==='whale-bones' || name==='den-bones') return 'bone';
  if(/(-far|-shade|-shadow)$/.test(name)) return;
  if(name==='breaker-earth' || a.aGround && !m.isInstancedMesh) return 'ground';
  if(a.aStone || a.aRock || a.aFault || name==='rimstone') return 'stone';
  if(a.aBark || /^(Bark|oak-buttresses|elder-upper-limbs|gate-bough|plank|Planks|Barrels|Crate|Chest)$/.test(name)) return 'wood';
}

export function ballistics({scene,world,camera,cover}) {
  const ray=new T.Ray(), local=new T.Ray(), inverse=new T.Matrix4(), matrix=new T.Matrix4();
  const basis=new T.Matrix3(), skip=new T.Box3(), near=new T.Vector3(), middle=new T.Vector3();
  const point=new T.Vector3(), normal=new T.Vector3(), a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
  const cache=new WeakMap(), bounds=new WeakMap(), fixed=[], batches=[], stones=[];
  const terrain=scene.getObjectByName('valley-ground'), gates=scene.getObjectByName('gates');
  const grove=scene.getObjectByName('treegen-woods');
  const breaker=scene.getObjectByName('breaker')?.position;
  const posts=scene.getObjectByName('stormline-posts');
  const {land}=world,{trees,rocks}=land?.stormlineSurvey ?? {};
  const trunks=trees && index(trees), boulders=rocks && index(rocks);
  const forms=[], seats=[];
  let distance,material;

  scene.getObjectByName('awakening-grove')?.traverse(m=>{
    if(!m.isMesh || m.parent===terrain || m.parent===grove || m.parent.name==='valley-cover') return;
    if(m.name==='valley-stones') {
      stones.push(m.geometry);
      if(boulders) return;
    }
    if(m.name==='bedded-rock-near' || m.name==='bedded-rock-mid') batches.push([m,'stone']);
    else {
      const kind=surface(m);
      if(kind) (m.isInstancedMesh ? batches : fixed).push([m,kind]);
    }
  });

  function geometry(g,transform,kind,tiles=false) {
    const p=g.attributes.position, idx=g.index?.array;
    inverse.copy(transform).invert();
    local.copy(ray).applyMatrix4(inverse);
    if(!g.boundingSphere) g.computeBoundingSphere();
    if(!local.intersectsSphere(g.boundingSphere)) return;
    let data=cache.get(g);
    if(!data || data.version!==p.version) cache.set(g,data=partition(g,tiles));
    const {boxes,count}=data, from=g.drawRange.start, to=min(count,from+g.drawRange.count);
    for(let i=Math.floor(from/block);i*block<to;i++) {
      if(!local.intersectsBox(boxes[i])) continue;
      const end=min((i+1)*block,to);
      for(let j=max(from,i*block);j<end;j+=3) {
        a.fromBufferAttribute(p,idx?idx[j]:j);
        b.fromBufferAttribute(p,idx?idx[j+1]:j+1);
        c.fromBufferAttribute(p,idx?idx[j+2]:j+2);
        if(!local.intersectTriangle(a,b,c,false,near)) continue;
        const d=near.applyMatrix4(transform).distanceTo(ray.origin);
        if(d>distance || d<.0001) continue;
        distance=d;
        material=kind;
        T.Triangle.getNormal(a,b,c,normal).applyNormalMatrix(basis.getNormalMatrix(transform));
      }
    }
  }

  function nearby(x,z,r) {
    const {origin:o,direction:d}=ray, dx=x-o.x,dz=z-o.z;
    const t=max(0,min(distance,(dx*d.x+dz*d.z)/(d.x*d.x+d.z*d.z || 1)));
    return (dx-d.x*t)**2+(dz-d.z*t)**2<r*r;
  }

  function mesh(m,kind) {
    const g=m.geometry;
    if(!m.isInstancedMesh) {
      if(!g.boundingSphere) g.computeBoundingSphere();
      const s=g.boundingSphere;
      middle.copy(s.center).applyMatrix4(m.matrixWorld);
      if(middle.distanceToSquared(ray.origin)<(distance+s.radius*m.matrixWorld.getMaxScaleOnAxis())**2)
        geometry(g,m.matrixWorld,kind);
      return;
    }
    if(!g.boundingSphere) g.computeBoundingSphere();
    // Most groups of stones and shore gravel occupy one small distant
    // region. Reject the entire batch before inspecting its transforms.
    if(m.count>8) {
      let box=bounds.get(m);
      if(!box || box.version!==m.instanceMatrix.version || box.count!==m.count) {
        const group=new T.Sphere(),sphere=new T.Sphere();
        for(let i=0;i<m.count;i++) {
          m.getMatrixAt(i,matrix);
          group.union(sphere.copy(g.boundingSphere).applyMatrix4(matrix));
        }
        bounds.set(m,box={group,version:m.instanceMatrix.version,count:m.count});
      }
      const {center,radius}=box.group;
      middle.copy(center).applyMatrix4(m.matrixWorld);
      if(!nearby(middle.x,middle.z,radius*m.matrixWorld.getMaxScaleOnAxis())) return;
    }
    const {center,radius}=g.boundingSphere;
    for(let i=0;i<m.count;i++) {
      m.getMatrixAt(i,matrix);
      matrix.premultiply(m.matrixWorld);
      middle.copy(center).applyMatrix4(matrix);
      if(nearby(middle.x,middle.z,radius*matrix.getMaxScaleOnAxis())) geometry(g,matrix,kind);
    }
  }

  // Use the same yaw, lean, height and species as the forest renderer even
  // for a shooter outside the frustum. Trees still loading have a solid stem.
  function tree(i) {
    const x=trees.x[i],y=trees.y[i],z=trees.z[i],s=trees.s[i];
    if(!nearby(x,z,8*s)) return;
    const own=trees.own?.get(i);
    const form=forms[i] ??= own?.form ?? variety(trees,i,land);
    const g=world.gateWood(form)?.geometry;
    const h=own?.tall ?? s*(.81+.38*trees.h[i]), lx=trees.leanX[i], lz=trees.leanZ[i];
    if(g) {
      const u=cos(trees.a[i])*s,v=sin(trees.a[i])*s;
      matrix.set(u,lx*h,v,x,0,h,0,y,-v,lz*h,u,z,0,0,0,1);
      geometry(g,matrix,'wood');
      return;
    }
    const {origin:o,direction:d}=ray;
    const dx=o.x-x-(o.y-y)*lx, dz=o.z-z-(o.y-y)*lz;
    const vx=d.x-d.y*lx,vz=d.z-d.y*lz,r=GIRTH[trees.kind[i]]*s*.82;
    const k=vx*vx+vz*vz, proj=dx*vx+dz*vz, disc=proj*proj-k*(dx*dx+dz*dz-r*r);
    if(disc<=0 || !k) return;
    const t=(-proj-sqrt(disc))/k;
    if(t<=0 || t>=distance || o.y+d.y*t<y || o.y+d.y*t>y+h*11) return;
    distance=t;
    normal.set(dx+t*vx,0,dz+t*vz).normalize();
    material='wood';
  }

  function rock(i) {
    if(!nearby(rocks.x[i],rocks.z[i],rocks.r[i]*1.7)) return;
    const g=stones[Math.floor(rocks.v[i]*stones.length)%stones.length];
    if(!g) return;
    if(!seats[i]) {
      const row={};
      for(const field of ['x','y','z','r','h','a']) row[field]=[rocks[field][i]];
      seats[i]=seatedStones(row,land);
    }
    geometry(g,matrix.fromArray(seats[i]),'stone');
  }

  function cases(boxes) {
    for(const {x,y,z,w,h,d} of boxes) {
      skip.min.set(x-w/2,y,z-d/2);
      skip.max.set(x+w/2,y+h,z+d/2);
      if(!ray.intersectBox(skip,near)) continue;
      const t=near.distanceTo(ray.origin);
      if(t>distance) continue;
      distance=t;
      material='metal';
      if(abs(abs(near.x-x)-w/2)<1e-6) normal.set(Math.sign(near.x-x),0,0);
      else if(abs(abs(near.z-z)-d/2)<1e-6) normal.set(0,0,Math.sign(near.z-z));
      else normal.set(0,near.y>y ? 1 : -1,0);
    }
  }

  // During deployment the new checkpoint's detailed tiles have not streamed
  // in yet. Use its height survey to pick unobstructed spawns.
  function survey() {
    const {origin:o,direction:d}=ray;
    const below=t=>{
      const x=o.x+t*d.x,z=o.z+t*d.z;
      return o.y+t*d.y<=max(world.height(x,z),world.loose?.level(x,z)??-Infinity);
    };
    for(let t=0;t<distance;t+=.55) {
      let end=min(distance,t+.55);
      if(!below(end)) continue;
      for(let i=0;i<9;i++) {
        const m=(t+end)*.5;
        if(below(m)) end=m; else t=m;
      }
      distance=end;
      const {x,z}=ray.at(end,near);
      const f=world.height;
      if(world.loose?.level(x,z)>f(x,z)) { material='water'; normal.set(0,1,0); }
      else {
        material='ground';
        normal.set(f(x-.1,z)-f(x+.1,z),.2,f(x,z-.1)-f(x,z+.1)).normalize();
      }
      break;
    }
  }

  function trace(origin,direction,maxDistance,boxes=cover) {
    if(!(maxDistance>0)) return null;
    ray.origin.copy(origin);
    ray.direction.copy(direction).normalize();
    if(!ray.direction.lengthSq()) return null;
    material=null;
    distance=maxDistance;
    cases(boxes);
    // A gate only has an image on its open side. Stop both the incoming
    // rounds and the outgoing shot against precisely that visible opening.
    gates?.traverseVisible(m=>{
      if(m.isMesh && (m.name==='gap' || m.name==='gate-bough')) mesh(m,surface(m));
    });
    const radius=distance*.5;
    ray.at(radius,middle);
    trunks?.(middle.x,middle.z,radius+11,tree);
    boulders?.(middle.x,middle.z,radius+6,rock);
    for(const [m,kind] of fixed) mesh(m,kind);
    for(const [m,kind] of batches) if(m.visible) mesh(m,kind);
    // The first wood and planted wonders have additional, local trees.
    if(!trees || origin.z>-120 || land.moving || breaker && nearby(breaker.x,breaker.z,55))
      for(const m of grove?.children ?? []) if(m.visible && m.name.endsWith('-bark')) mesh(m,'wood');
    for(const root of scene.children) {
      if(!/^(Sleeping hillside|seasonal-oak|Whiteback oak|night-rock|What the river carries)$/.test(root.name)) continue;
      root.traverseVisible(m=>{
        const kind=m.isMesh && surface(m);
        if(kind) mesh(m,kind);
      });
    }
    if(!terrain || camera.position.distanceToSquared(ray.origin)>100**2) survey();
    else for(const m of terrain.children) {
      if(!m.visible || m.name!=='valley-tile') continue;
      const {center,radius}=m.geometry.boundingSphere;
      middle.copy(center).applyMatrix4(m.matrix);
      if(middle.distanceToSquared(ray.origin)<(distance+radius)**2) geometry(m.geometry,m.matrix,'ground',true);
    }
    if(!material) return null;
    ray.at(distance,point);
    if(normal.dot(ray.direction)>0) normal.negate();
    if(material==='ground') {
      if(land?.probe(point.x,point.z).snow>.54 && normal.y>.46) material='snow';
      else if(normal.y<.57) material='stone';
    }
    return {distance,material,point:point.clone(),normal:normal.clone()};
  }

  function panel(p,n) {
    // Cover boxes set the play boundaries. Set the scar on the raised panel,
    // strap or fitting that lies on the struck face.
    if(!posts) return p;
    ray.origin.copy(p).addScaledVector(n,.09);
    ray.direction.copy(n).negate();
    distance=.16;
    material=null;
    posts.traverseVisible(m=>{ if(m.isMesh) mesh(m,'metal'); });
    return material ? ray.at(distance,point) : p;
  }

  // A leaf tears, but never stops the round or hides a guard from the AI.
  const plants=new Set(['swordfern','berrybush','shrub','beech','spruce','dogwood','hazel','fern','bracken','bramble','snowjuniper','cattail']);
  function leaves(from,to) {
    ray.origin.copy(from);
    ray.direction.subVectors(to,from);
    distance=min(30,ray.direction.length());
    if(distance<.35) return null;
    ray.direction.normalize();
    material=null;
    for(const m of grove?.children ?? []) if(m.visible && m.name.endsWith('-leaves')) mesh(m,'leaf');
    ray.at(distance/2,middle);
    world.eachPlant?.(middle.x,middle.z,distance/2+2,plants,(model,mat,i)=>{
      if(nearby(mat[i+12],mat[i+14],1.7)) geometry(model.geometry,matrix.fromArray(mat,i),'leaf');
    });
    return material ? ray.at(distance,point) : null;
  }

  return {trace,panel,leaves};
}
