import { Matrix3, Ray, Triangle, Vector3 } from 'three';
import { dice } from '../../environment/valley/timber.js';

const {sin,cos,hypot}=Math;
const random=dice(23607), samples=40;
const faces=new WeakMap();

// Keep just the lower trunk or upper stone. Each model lends its faces to
// every instance. The cache goes away when the wood streams out.
function surface(geometry,bark) {
  if(faces.has(geometry)) return faces.get(geometry);
  const p=geometry.attributes.position, indices=geometry.index.array, list=[];
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))<(bark?1.3:0)) continue;
    if(bark && Math.min(p.getY(a),p.getY(b),p.getY(c))>2.65) continue;
    list.push(new Triangle().setFromAttributeAndIndices(p,a,b,c));
  }
  faces.set(geometry,list);
  return list;
}

// Probe the actual instance once on arrival. A vertical circuit curls
// around bark and a flatter one crosses the crown of the stone. Discard
// broken paths at forks and deep cracks instead of bridging thin air.
function circuit(host,angle,offset) {
  const {matrix,geometry,bark}=host, e=matrix.elements;
  const scale=hypot(e[0],e[1],e[2]), height=hypot(e[4],e[5],e[6]);
  const start=angle-Math.atan2(e[8],e[10]);
  const centre=Math.max(1.61,Math.min(2.31,1.58/height));
  const faces=surface(geometry,bark), normals=new Matrix3().getNormalMatrix(matrix);
  const ray=new Ray(), hit=new Vector3(), path=[];
  for(let i=0;i<samples;i++) {
    const a=i*Math.PI*2/samples;
    if(bark) {
      const t=start+offset*.48+.17*cos(a)+.074*sin(2*a);
      ray.origin.set(0,centre+.19*sin(a)+offset*.088,0);
      ray.direction.set(sin(t),0,cos(t));
    } else {
      const u=(.085*cos(a)+.232*offset)/scale, v=-.42+.098*sin(a)/scale;
      ray.origin.set(u*cos(start)+v*sin(start),2,v*cos(start)-u*sin(start));
      ray.direction.set(0,-1,0);
    }
    let nearest=Infinity,face;
    const point=new Vector3();
    for(const f of faces) {
      if(!ray.intersectTriangle(f.a,f.b,f.c,false,hit)) continue;
      const d=hit.distanceToSquared(ray.origin);
      if(d<nearest) {nearest=d;face=f;point.copy(hit);}
    }
    if(!face) return;
    const normal=face.getNormal(new Vector3()).applyNormalMatrix(normals);
    if(!bark && normal.y<.4) return;
    path.push({point:point.applyMatrix4(matrix),normal});
  }
  for(let i=0;i<samples;i++) {
    const a=path[i],b=path[(i+1)%samples];
    if(a.point.distanceToSquared(b.point)>.067**2 || a.normal.dot(b.normal)<.45) return;
    a.forward=new Vector3().subVectors(b.point,path[(i+samples-1)%samples].point).normalize();
  }
  return path;
}

export function occupied(x,z,bark) {
  return random(Math.round(x*100),Math.round(z*100))<(bark ? .10 : .16);
}

export function colony(host) {
  const {x,z}=host, roll=k=>random(Math.round(x*100),Math.round(z*100),k);
  const count=1+Math.floor(roll(2)*3), bugs=[];
  for(let i=0;i<count;i++) {
    const path=circuit(host,roll(1)*Math.PI*2,i-(count-1)/2);
    if(!path) continue;
    const phase=roll(3+i)*Math.PI*2;
    bugs.push({path,phase,index:i,colour:(i+Math.floor(roll(13)*3))%3,
      pace:.62+.49*roll(7+i),size:.83+.25*roll(10+i),
      point:new Vector3(),normal:new Vector3(),forward:new Vector3(),flight:0});
  }
  return bugs;
}

export function crawl(bug,time) {
  const {path,pace,phase,point,normal,forward}=bug;
  const t=time*pace+phase;
  // Ease to a standstill to test a crevice with the antennae.
  const at=(t+.42*sin(t*2.35))*samples/(2*Math.PI), i=Math.floor(at), f=at-i;
  const a=path[i%samples], b=path[(i+1)%samples];
  point.lerpVectors(a.point,b.point,f);
  normal.lerpVectors(a.normal,b.normal,f).normalize();
  forward.lerpVectors(a.forward,b.forward,f).normalize();
  bug.step=at*2.4;
}
