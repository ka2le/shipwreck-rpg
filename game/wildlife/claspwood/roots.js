// The pressure strip and the two lateral roots share one dynamic mesh.
// Rings, sword contact and the swept parts of the grab use the same spine.
import {CatmullRomCurve3, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, Object3D, Sphere, Vector3} from 'three';
import {Geo, TAU, Rand, clamp, smooth} from '../../../prototypes/valley-01/util.js';
import {batch, frond} from './boughs.js';

const steps = 30;
const sleeper = [
  [.06,.43,.45], [.15,.13,1.08], [-.02,.058,1.53], [-.097,.043,1.86],
  [.066,.051,2.2], [.087,.028,2.47], [-.13,.018,2.74], [-.24,-.05,3.05]
];
const left = [
  [-.57,.35,.87], [-.68,.165,1.27], [-.84,.05,1.68], [-.82,.08,2.02],
  [-1.12,.033,2.42], [-1.25,-.006,2.73], [-1.57,.021,2.99], [-1.71,.087,3.13]
];
const right = [
  [.42,.4,.79], [.56,.17,1.16], [.53,.063,1.6], [.76,.034,1.98],
  [.94,.07,2.15], [1.01,.033,2.43], [1.29,.028,2.58], [1.67,-.033,2.76]
];

function shape(path, ground) {
  const spline = new CatmullRomCurve3(path.map(([x,h,z])=>new Vector3(x,h+ground(x,z),z)));
  return spline.getSpacedPoints(steps);
}

function limb(g, path, ground, side, sides) {
  const rest = shape(path,ground);
  function pose(points) {
    return shape([path[0],path[1],...points.map(([x,y,z])=>[side*x,y,z])],ground);
  }
  const up = side>0
    ? pose([[.84,.49,1.53], [.86,.98,1.54], [.68,1.32,1.42],
      [.43,1.46,1.31], [.21,1.42,1.21], [.025,1.31,1.18]])
    : pose([[.91,.54,1.47], [.96,1.11,1.52], [.61,1.54,1.35],
      [.34,1.67,1.24], [.14,1.64,1.19], [-.043,1.54,1.15]]);
  const grab = z => pose([
    [.74,.53,1.39], [.53,.82,z-.07], [.31,.82,z+.16],
    [.07,.77,z+.24], [-.163,.63,z+.17], [-.278,.57,z-.065]
  ]);
  const near = grab(1.43), far = grab(2.57);
  const pts = rest.map(p=>p.clone());
  const offset = g.count;
  const radii = [], weight = [];
  let length = 0;
  for (let i=0; i<=steps; i++) {
    const t = i/steps;
    if (i) length += rest[i].distanceTo(rest[i-1]);
    const r = (side ? .203 : .159)*(1-t*.996)**.74*(1+.085*Math.sin(29*t+side));
    radii.push(r);
    for (let j=0; j<=sides; j++) {
      const a = TAU*j/sides;
      const d = 1+.08*Math.sin(3*a+17*t)+.06*Math.sin(6*a-11*t);
      const moss = smooth(.26,.9,Math.sin(t*23+side*2+Math.cos(a*2)))*smooth(.9,.53,t);
      const c = (.49+.12*Math.cos(a)+.11*Math.sin(5*a+11*t))*(.77+.53*t);
      weight.push([r*d*Math.cos(a),r*d*Math.sin(a)]);
      const at = g.v(rest[i].x,rest[i].y,rest[i].z,0,1,0,(j/sides-.5)*(1-t*.7),length/1.09,
        [c*(1.08-.43*moss),c*(.97+.28*moss),c*.83]);
      if (j<sides && i<steps) {
        g.tri(at,at+1,at+sides+1);
        g.tri(at+1,at+sides+2,at+sides+1);
      }
    }
  }

  const dir = new Vector3(), normal = new Vector3(), binormal = new Vector3(), pinch = new Vector3();
  function draw(position, normals, time, pressure, lift, curl, aim, recoil) {
    const reach = clamp((aim-1.43)/1.14,0,1);
    const pulse = Math.sin(time*1.7+side)*.009;
    for (let i=0; i<=steps; i++) {
      const t = i/steps, p = pts[i].copy(rest[i]);
      if (side) {
        p.lerp(up[i],lift);
        pinch.copy(near[i]).lerp(far[i],reach);
        pinch.y += side*.126*t;
        p.lerp(pinch,curl);
        // Keep the buttress planted as the tip flicks up under tension.
        const end = smooth(.13,.96,t);
        p.y += end*(.31*Math.sin(Math.PI*lift)*(1-curl) + .43*Math.sin(Math.PI*curl) +
          pulse*(1+4*pressure) + recoil*.23);
        p.x += side*end*(.39*Math.sin(Math.PI*lift)*(1-curl)+.44*recoil);
      } else {
        p.y -= .064*pressure*smooth(.1,.45,t)*smooth(.97,.72,t);
      }
    }
    normal.set(0,1,0);
    for (let i=0; i<=steps; i++) {
      dir.subVectors(pts[Math.min(steps,i+1)],pts[Math.max(0,i-1)]).normalize();
      normal.addScaledVector(dir,-normal.dot(dir)).normalize();
      binormal.crossVectors(dir,normal);
      const p = pts[i];
      for (let j=0; j<=sides; j++) {
        const k = i*(sides+1)+j, [a,b] = weight[k];
        const x = normal.x*a+binormal.x*b, y = normal.y*a+binormal.y*b, z = normal.z*a+binormal.z*b;
        position.setXYZ(offset+k,p.x+x,p.y+y,p.z+z);
        const scale = 1/radii[i];
        normals.setXYZ(offset+k,x*scale,y*scale,z*scale);
      }
    }
  }

  function touches(x,z,press) {
    for (let i=press ? 8 : 10; i<=steps; i++) {
      const p = press ? rest[i] : pts[i];
      if (press && p.z>2.36) break;
      if ((x-p.x)**2+(z-p.z)**2 < (.27+radii[i])**2) return p;
    }
  }
  return {draw,pts,radii,touches};
}

// A narrow penumbra follows the contact line, fading as the roots lift.
function shadow(tree, limbs) {
  const g = new Geo({color:4});
  for (const {pts,radii} of limbs) for (let i=0; i<=steps; i++) {
    const d = new Vector3().subVectors(pts[Math.min(steps,i+1)],pts[Math.max(0,i-1)]).normalize();
    const p = pts[i], r = radii[i]*2.05+.078;
    for (let k=-2; k<=2; k++) {
      const x = p.x + d.z*r*k/2, z = p.z - d.x*r*k/2;
      const strength = smooth(steps,steps-5,i)*(.82-.41*Math.abs(k));
      const a = g.v(x,tree.ground(x,z)+.023,z,0,1,0,0,0,[.007,.004,.002,strength]);
      if (k<2 && i<steps) {
        g.tri(a,a+5,a+1);
        g.tri(a+1,a+5,a+6);
      }
    }
  }
  const mat = new MeshBasicMaterial({transparent:true, vertexColors:true, depthWrite:false});
  batch(tree.parent,'Root shade',g.build(),mat);
  return mat;
}

// Needle litter kicked loose by the two rising shoulders. The leaves fall
// independently of the roots, including when a cut interrupts the rise.
function scatter(tree, light) {
  const rng = Rand(676), temp = new Object3D(), g = new Geo({color:3});
  frond(g,5,new Vector3(),0,.07,.131,.096,.06,.02,.69,2);
  const mesh = new InstancedMesh(g.build(),tree.leaves,light ? 14 : 23);
  mesh.name = 'Disturbed litter';
  mesh.boundingSphere = new Sphere(new Vector3(0,.74,1.86),2.36);
  const pieces = Array.from({length:mesh.count},(_,i)=>{
    const side = i%2 ? 1 : -1;
    const x = side*rng.range(.39,.89), z = rng.range(1.17,2.77);
    return {x,z,side,y:tree.ground(x,z), a:rng()*TAU, delay:rng.range(.03,.34),
      height:rng.range(.27,1.46), scale:rng.range(.57,1.23)};
  });
  tree.parent.add(mesh);
  let settled = false;
  function update(age) {
    if (settled && age>1.5) return;
    settled = age>1.5;
    for (let i=0; i<pieces.length; i++) {
      const {x,z,y,a,side,height,delay,scale} = pieces[i];
      const k = clamp((age-delay)/Math.sqrt(.82*height),0,1);
      const arc = 4*k*(1-k);
      temp.position.set(x+side*arc*Math.cos(a+k)*.45,y+.024+arc*height,z+.28*arc*Math.sin(a+k));
      temp.rotation.set(k*TAU,a+side*k*TAU,arc*2.7);
      temp.scale.setScalar(scale);
      temp.updateMatrix();
      mesh.setMatrixAt(i,temp.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {update, dispose:()=>mesh.dispose()};
}

export function growRoots(tree, light) {
  const g = new Geo({color:3}), n = light ? 11 : 18;
  const pad = limb(g,sleeper,tree.ground,0,n);
  const arms = [limb(g,left,tree.ground,-1,n),limb(g,right,tree.ground,1,n)];
  const shade = shadow(tree,[pad,...arms]);
  const geo = g.build(), {position,normal} = geo.attributes;
  position.setUsage(DynamicDrawUsage);
  normal.setUsage(DynamicDrawUsage);
  geo.boundingSphere = new Sphere(new Vector3(0,.72,1.9),2.85);
  batch(tree.parent,'Exposed feeder roots',geo,tree.wood);

  function animate(time, pressure, lift, curl, aim, recoil) {
    shade.opacity = 1-lift*.69;
    pad.draw(position,normal,time,pressure,0,0,0,0);
    arms[0].draw(position,normal,time,pressure,lift,curl,aim,recoil);
    arms[1].draw(position,normal,time,pressure,smooth(.087,1,lift),curl,aim,recoil);
    position.needsUpdate = normal.needsUpdate = true;
  }
  return {pad, arms, animate, litter:scatter(tree,light)};
}
