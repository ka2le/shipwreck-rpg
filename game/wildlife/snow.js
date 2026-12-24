import {BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh,
  LatheGeometry, Mesh, MeshStandardMaterial, Object3D, Vector2} from 'three';
import {Noise, Rand, smooth, TAU} from '../../prototypes/valley-01/util.js';

const bunches = [[-1.6,1.8,7],[1.6,-1.8,8],[-4.8,-1,4],[4.9,1.2,9],[-.5,-4,4],[2.5,3.8,6]];

// Low ochre cups fruit in clusters where the animal opens the crust.
function cups(root, site, random) {
  const shape = [[.01,-.05],[.033,.02],[.025,.07],[.08,.12],[.095,.177],
    [.088,.184],[.07,.145],[.036,.123],[0,.12]].map(([x,y])=>new Vector2(x,y));
  const cap = new LatheGeometry(shape, 12);
  const colours = [];
  for (let i=0; i<cap.attributes.position.count; i++) {
    const ring = i%shape.length;
    const c = new Color(ring<3 ? 0x764522 : ring<6 ? 0xe48b20 : 0x773110);
    colours.push(c.r,c.g,c.b);
  }
  cap.setAttribute('color',new Float32BufferAttribute(colours,3));
  const count = bunches.reduce((total,[,,n])=>total+n,0);
  const fungi = new InstancedMesh(cap,new MeshStandardMaterial({vertexColors:true}),count);
  const cup = new Object3D();
  let i=0;
  for (const [u,v,count] of bunches) for (let n=0; n<count; n++) {
    const a=2.4*n+u, r=.157*Math.sqrt(n);
    cup.position.copy(site.point(u+r*Math.sin(a),v+r*Math.cos(a)));
    cup.rotation.set(random.range(-.32,.32),a,random.range(-.32,.32));
    cup.scale.setScalar(random.range(.64,1.26));
    cup.updateMatrix();
    fungi.setColorAt(i,new Color(1,random.range(.52,.96),.62));
    fungi.setMatrixAt(i++,cup.matrix);
  }
  root.add(fungi);
}

// Snow rests on the sampled terrain. A scalloped lip sinks back into
// grass, while the swimming envelope always stays inside the drift.
export function plantSnow(habitat, ground, quality) {
  const swimmer = habitat.kind === 'snowkeel';
  if (!swimmer && habitat.kind !== 'scavenger') return;
  const root = new Group();
  const {n2} = Noise(habitat.seed), random = Rand(habitat.seed);
  const raw = habitat.ground(ground);
  const centre = raw.point(swimmer ? 0 : 3.65, 0);
  const rx = swimmer ? 6.7 : 2.82, rz = swimmer ? 5.3 : 3.48;
  const c=Math.cos(habitat.yaw), s=Math.sin(habitat.yaw);
  function lift(x, z) {
    const dx=x-centre.x, dz=z-centre.z;
    const k=Math.hypot((c*dx-s*dz)/rx,(s*dx+c*dz)/rz);
    const edge=k+.06*n2(x*.85,z*.85)+.03*n2(x*2,z*2);
    return (.09+.023*n2(x*.7,z*.7)+.012*n2(x*2.7,z*2.7)
      +.10*smooth(.68,.94,edge))*smooth(1.13,.97,edge) - .1*smooth(1.08,1.17,edge);
  }
  const height = (x,z) => ground(x,z)+Math.max(0,lift(x,z));
  const vertices=[], colours=[], indices=[];
  const sides=quality==='phone'?78:136, rings=quality==='phone'?30:54;
  const snow = new Color(0x7196ad), white = new Color(0xcbe3f4);
  for (let i=0; i<=rings; i++) for (let j=0; j<sides; j++) {
    const r=1.28*i/rings, a=TAU*j/sides;
    const u=rx*r*Math.cos(a), v=rz*r*Math.sin(a);
    const x=centre.x+c*u+s*v, z=centre.z-s*u+c*v, h=lift(x,z);
    vertices.push(x,ground(x,z)+h,z);
    const tint=snow.clone().lerp(white,smooth(.036,.16,h)*.72+random()*.22);
    if (swimmer) for (const [fx,fz] of bunches) {
      const shade=smooth(.6,.09,Math.hypot(u-fx,v-fz));
      tint.multiplyScalar(1-.8*shade);
    }
    colours.push(tint.r,tint.g,tint.b);
    if (i===rings) continue;
    const l=i*sides+j, m=i*sides+(j+1)%sides;
    if (i) indices.push(l,m,l+sides);
    indices.push(l+sides,m,m+sides);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colours,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  root.add(new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.94})));
  if (swimmer) cups(root,habitat.ground(height),random);
  return {root,height,geometry};
}
