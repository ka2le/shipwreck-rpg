import {BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3} from 'three';

const {abs, floor, min, max, round}=Math;

// Join every corner within one cell of space into one, as long as they hang on the same bone and face the
// same of six ways. With two ways it only keeps the front of a leaf apart from its back, which is enough far
// off. The copy only has its own list of triangles. It borrows the corners themselves, so pose, pigment and
// painted hide stay those of the full model. Rests every now and then, because a large model takes a while.
function* coarsen(geometry, cell, ways=6) {
  const {position:p, normal:n, skinIndex:b, skinWeight:w}=geometry.attributes, {index}=geometry, count=p.count;
  geometry.boundingBox ?? geometry.computeBoundingBox();
  const low=geometry.boundingBox.min, cells=new Map(), home=new Uint32Array(count), sum=[];
  for (let i=0; i<count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), u=n.getX(i), v=n.getY(i), k=n.getZ(i);
    const side=ways===2 ? (u*.31+v*.83+k*.46>0 ? 0 : 1) : abs(u)>abs(v) && abs(u)>abs(k) ? (u>0 ? 0 : 1) : abs(v)>abs(k) ? (v>0 ? 2 : 3) : k>0 ? 4 : 5;
    let bone=0;
    if (b) for (let j=0, most=-1; j<4; j++) { const own=w.getComponent(i,j); if (own>most) { most=own; bone=b.getComponent(i,j); } }
    const key=(((floor((x-low.x)/cell)*1024+floor((y-low.y)/cell))*1024+floor((z-low.z)/cell))*8+side)*256+bone;
    let c=cells.get(key);
    if (c===undefined) { cells.set(key,c=sum.length); sum.push([0,0,0,0]); }
    const s=sum[c]; s[0]+=x; s[1]+=y; s[2]+=z; s[3]++;
    home[i]=c;
    if (i%1024===1023) yield;
  }
  // The corner nearest the middle of its cell speaks for all of them.
  const speaker=new Uint32Array(sum.length), miss=new Float64Array(sum.length).fill(Infinity);
  for (let i=0; i<count; i++) {
    const c=home[i], [x,y,z,m]=sum[c], d=(p.getX(i)-x/m)**2+(p.getY(i)-y/m)**2+(p.getZ(i)-z/m)**2;
    if (d<miss[c]) { miss[c]=d; speaker[c]=i; }
    if (i%2048===2047) yield;
  }
  const out=[], total=index?.count ?? count, at=i=>speaker[home[index ? index.getX(i) : i]];
  for (let i=0; i+2<total; i+=3) {
    const a=at(i), c=at(i+1), d=at(i+2);
    if (a!==c && c!==d && d!==a) out.push(a,c,d);
    if (i%12288===0) yield;
  }
  const copy=new BufferGeometry();
  Object.assign(copy.attributes,geometry.attributes);
  Object.assign(copy.morphAttributes,geometry.morphAttributes);
  copy.morphTargetsRelative=geometry.morphTargetsRelative;
  copy.boundingBox=geometry.boundingBox; copy.boundingSphere=geometry.boundingSphere;
  copy.setIndex(new BufferAttribute(count>65535 ? new Uint32Array(out) : new Uint16Array(out),1));
  return copy;
}

// Two milliseconds of each frame until all is done. Without frames, as in a test, all at once.
const jobs=[], frame=globalThis.requestAnimationFrame;
let busy=false;
function work() {
  const end=performance.now()+2;
  while (jobs.length && (!frame || performance.now()<end)) if (jobs[0].next().done) jobs.shift();
  busy=jobs.length>0;
  if (busy) frame(work);
}

// Members of a pack wear the same geometry, so they share the thinned copies as well.
const made=new WeakMap();
function thinned(geometry, cell, ways) {
  const skin=geometry.index ?? geometry.attributes.position;
  if (!made.has(skin)) made.set(skin,new Map());
  const copies=made.get(skin), key=cell.toPrecision(4)+ways;
  if (!copies.has(key)) {
    const copy={shape:null};
    copies.set(key,copy);
    jobs.push(function*() { copy.shape=yield* coarsen(geometry,cell,ways); }());
  }
  return copies.get(key);
}

// How many metres one unit of the model is once it stands in the world, bones included.
function metres(mesh) {
  const {position}=mesh.geometry.attributes, a=new Vector3(), b=new Vector3(), from=new Vector3(), to=new Vector3();
  let own=0, out=0;
  for (let k=0; k<24; k++) {
    const i=round(k/24*(position.count-1)), j=round((k+.5)/24*(position.count-1));
    a.fromBufferAttribute(position,i); b.fromBufferAttribute(position,j); own+=a.distanceTo(b);
    mesh.getVertexPosition(i,from).applyMatrix4(mesh.matrixWorld); mesh.getVertexPosition(j,to).applyMatrix4(mesh.matrixWorld);
    out+=from.distanceTo(to);
  }
  return own>1e-6 ? out/own : 0;
}

// Give an animal plainer models for far away. steps are [from, cell] in metres, near to far, where a cell
// should be about a pixel. Water, webs and tracks that are drawn anew all the time keep their one shape.
export function farther(root, steps) {
  const parts=[];
  root.updateMatrixWorld(true);
  root.traverse(mesh=>{
    if (!mesh.isMesh || mesh.isInstancedMesh) return;
    const {geometry}=mesh, {position,normal}=geometry.attributes;
    if (!normal || (geometry.index?.count ?? position.count)<900 || position.usage===DynamicDrawUsage) return;
    const scale=metres(mesh);
    if (scale) parts.push({mesh,scale,shapes:[{shape:geometry}]});
  });
  // The plainest first. Animals are mostly met from afar.
  for (let k=steps.length; k>0; k--) for (const {scale,shapes} of parts) shapes[k]=thinned(shapes[0].shape,steps[k-1][1]/scale,k>1 ? 2 : 6);
  if (!busy) work();
  let step=0;
  return {
    get step() { return step; },
    at(d) {
      let next=0;
      // Leave a step a little later than it was entered, so that nobody can stand on the line.
      while (next<steps.length && d>steps[next][0]-(step>next ? 2 : 0)) next++;
      while (!parts.every(({shapes})=>shapes[next].shape)) next--; // not made yet
      if (next===step) return;
      step=next;
      for (const {mesh,shapes} of parts) {
        const {shape}=shapes[step];
        mesh.geometry=shape;
        // What is smaller than a pixel altogether is not drawn at all.
        mesh.layers.mask=step && !shape.index.count ? 0 : 1;
      }
    },
    count:()=>parts.map(({mesh,shapes})=>[mesh.material.name ?? '',...shapes.map(({shape:g})=>g && round((g.index?.count ?? g.attributes.position.count)/3))]),
    dispose() { for (const {mesh,shapes} of parts) { mesh.geometry=shapes[0].shape; for (const {shape} of shapes.slice(1)) shape?.dispose(); } }
  };
}
