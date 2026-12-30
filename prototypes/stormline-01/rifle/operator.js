import * as T from 'three';
import {assembly, halfPi, V} from './finish.js';

const thread = 0xb5ab8e, seam = 0x12181b, leather = 0x303334;
const pad = 0x494945, suede = 0x67665a, cloth = 0x4c5756;

function ellipsoid(a, mat, color, x, y, z, w, h, d, ...rotation) {
  a.add(mat, color, new T.SphereGeometry(1, 16, 10).scale(w, h, d), x, y, z, ...rotation);
}

function stitch(a, mat, color, radius, points) {
  const path = new T.CatmullRomCurve3(points.map(p => V(...p)));
  a.add(mat, color, new T.TubeGeometry(path, points.length*2, radius, 6), 0, 0, 0);
}

// A covered finger, thickening above the knuckles and narrowing at the creases.
// Tube rings keep the seam perpendicular to the bend throughout the curl.
function digit(a, m, path, thickness, thumb = false) {
  const curve = new T.CatmullRomCurve3(path.map(p => V(...p)));
  const radii = [1.12,1.09,1,.95,1,.98,.92,.89,.98,.97,.94,.87,.82,.86,.81,.61,.09];
  const tube = new T.TubeGeometry(curve, radii.length - 1, 1, 12);
  const pos = tube.attributes.position, norm = tube.attributes.normal;
  const n = V(), p = V();
  for (let ring = 0; ring < radii.length; ring++) {
    curve.getPointAt(ring/(radii.length - 1), p);
    for (let j = 0; j < 13; j++) {
      const i = ring*13+j;
      n.fromBufferAttribute(norm, i).multiplyScalar(thickness * radii[ring]);
      pos.setXYZ(i, p.x+n.x, p.y+n.y, p.z+n.z);
    }
  }
  tube.computeVertexNormals();
  a.add(m.weave, thumb ? pad : leather, tube, 0, 0, 0);
  for (const [t, r] of [[.28, 1.01], [.48, 1.01], [.69, .93]]) {
    const tangent = curve.getTangentAt(t);
    const ring = new T.TorusGeometry(thickness*r, .064, 5, 12);
    ring.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1), tangent));
    a.add(m.weave, seam, ring, ...curve.getPointAt(t).toArray());
  }
  const tip = curve.getPointAt(.86), near = curve.getPointAt(.09);
  if (thumb) {
    ellipsoid(a, m.weave, leather, tip.x-.2, tip.y+.22, tip.z, 1.02, .92, 1.39, .21, -.29);
    ellipsoid(a, m.weave, pad, near.x-.49, near.y+.33, near.z, .98, 1.17, 1.51, .08, -.36);
    stitch(a, m.weave, seam, .068, [[-1.42,.09,.75],[-1.28,.42,-.49],[-.76,.46,-2.16],[-.36,.26,-3.49]]);
  } else {
    ellipsoid(a, m.weave, pad, near.x-.41, near.y, near.z, 1.02, 1.46, thickness*.86, 0, 0, .45);
    ellipsoid(a, m.weave, leather, tip.x+.11, tip.y, tip.z, thickness*.89, thickness, thickness*.85);
  }
}

// The same grip rotates from the handguard to the vertical magazine. The
// finger hinges spread before release, then tighten again on contact.
export function glove(m, right = false) {
  const hand = new T.Group(), a = assembly(hand);
  if (right) hand.scale.x = -1;
  ellipsoid(a, m.weave, leather, -4.11,-1.92,.1, 1.85,3.54,4.85, -.2,.03,.1);
  ellipsoid(a, m.weave, leather, -3.72,-2.85,3.82, 2.71,3.15,3.99, .43,-.16,.27);
  ellipsoid(a, m.weave, pad, -3.74,-.45,2.38, 1.98,2.22,3.28, .39,-.07);
  ellipsoid(a, m.rubber, seam, -5.38,-1.91,.73, .94,2.56,4.13, -.18);
  ellipsoid(a, m.rubber, suede, -5.57,-1.87,.74, .91,2.39,3.97, -.18);
  for (let i = 0; i < 4; i++) {
    const z = i * 1.89 - 2.14;
    ellipsoid(a, m.rubber, leather, -5.79,-2.12,z, .81,1.75,.91, -.26, 0, .08);
    for (const y of [-1.32,-1.66,-2]) a.box(m.rubber, pad, -6.55,y,z, .18,.14,1.17,.08, -.24);
  }
  stitch(a, m.weave, thread,.047,[[-5.65,-.42,-2.52],[-5.99,.22,-.79],[-6.06,.36,1.59],[-5.56,-.11,3.86]]);
  const fingers = [], thumb = new T.Group();
  for (let i = 0; i < 4; i++) {
    const knuckle = new T.Group();
    const z = i*1.88 - 2.94;
    const index = right && i === 0;
    knuckle.position.set(-4.37, -2.95 + i*.12, z);
    hand.add(knuckle);
    const f = assembly(knuckle);
    digit(f, m, index ? [[0,0,0],[.5,-1.7,-.54],[2.5,-2.46,-.73],[4.57,-2,-.57],[5.29,-1.17,-.35]] :
      [[0,0,0],[1.21,-.94,0],[3.62,-1.27,.05],[6.06,-.93,.13],[7.45,.32,.16],[7.51,1.9,.2],[7.17,2.91-i*.32,.24]],
      index ? .89 : .99-i*.044);
    f.finish();
    if (right && !index) {
      knuckle.position.y += .57;
      knuckle.scale.set(.93, 1.05, 1.08);
    }
    fingers.push(knuckle);
  }
  thumb.position.set(-4.41, .15, 2.87);
  hand.add(thumb);
  const t = assembly(thumb);
  if (right) {
    // Cross behind the backstrap, with the tip resting above the curled fingers.
    thumb.position.set(0,0,0);
    ellipsoid(t, m.weave, leather, -.3,3.32,1.41, 3.08,2.47,3.98, 0,-.08,-.13);
    ellipsoid(t, m.weave, leather, -2.35,1.43,4.78, 3.32,3.97,3.43, .14,.16,.31);
    ellipsoid(t, m.weave, pad, -1.87,3.14,-.49, 2.7,1.61,2.13, 0,.27,-.11);
    digit(t, m, [[-3.1,2.41,.7],[-.81,3.52,-1.25],[1.08,3.4,-2.16],
      [2.83,2.55,-2.59],[3.15,1.14,-2.96],[3.19,-.45,-3.27],[3.04,-1.4,-3.54]],1.21);
  } else {
    digit(t, m, [[0,0,0],[.3,.96,-1.73],[.48,1.13,-3.52],[.94,1.02,-5.27],[1.39,.6,-6.7]],1.18,true);
  }
  t.finish();
  a.finish();
  function open(k) {
    for (let i = 0; i < 4; i++) {
      fingers[i].rotation.z = -k*(.84+.09*i);
      fingers[i].rotation.y = k*(.17-.09*i);
    }
    thumb.rotation.y = k*.49;
    thumb.rotation.x = k*.39;
  }
  return {hand, fingers, thumb, open};
}

export function sleeve(m, right) {
  const root = new T.Group(), a = assembly(root);
  // Bellows and folds on a tapered sleeve. Local +Y runs from wrist to elbow.
  const profile = [[.1,-3],[2.83,-2.1],[3.63,-.7],[3.81,1],[4.19,1.7],
    [4.23,3.9],[4.01,4.68],[4.77,5.13],[4.92,6.21],[4.47,7.19],[5.29,8.35],[5.03,9.23],
    [5.74,11.44],[5.63,12.85],[6.01,14.4],[5.95,15.46],[5.49,16.3],[6.21,17.1],[6.44,18.3],
    [5.99,21.1],[6.75,22.58],[6.6,26.24],[7.45,32.48],[7.91,45]];
  const shell = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 32);
  const {position:p} = shell.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), angle = Math.atan2(x,z);
    if (y < 5) continue;
    const k = 1+.056*Math.sin(angle*7+y*.8)+.035*Math.cos(angle*5-y*.42);
    p.setXYZ(i, x*k, y+.73*Math.sin(3*angle+y*.34), z*k);
  }
  shell.computeVertexNormals();
  a.add(m.ripstop, cloth, shell, 0,0,0);
  a.pin(m.weave, seam, 0,2.03,0, 4.31,5.28,'y',28);
  a.pin(m.weave, leather, 0,1.89,0, 4.47,3.99,'y',28);
  for (const y of [.04,3.66]) a.pin(m.weave, pad, 0,y,0, 4.56,.23,'y',28);
  a.pin(m.weave, seam, 0,11.51,0, 6.54,3.53,'y',32);
  for (const y of [10.26,12.81]) {
    a.pin(m.weave, pad, 0,y,0, 6.61,.29,'y',32);
    for (let i=0; i<44; i++) {
      const t = i*Math.PI/22;
      a.box(m.weave, suede, 6.61*Math.sin(t),y,6.61*Math.cos(t),.54,.08,.07,0,0,t);
    }
  }
  a.box(m.rubber, seam, -4.11,11.51,4.81, 5.26,4.04,1.16,.33,0,-.7);
  a.box(m.parkerized, pad, -4.49,11.51,5.21, 4.65,3.49,.46,.12,0,-.7);
  a.box(m.rubber, seam, -4.68,11.51,5.44, 3.75,2.58,.22,.11,0,-.7);
  a.box(m.weave, suede, -4.75,11.51,5.54, 2.75,1.81,.16,.07,0,-.7);
  a.box(m.rubber, seam, 0,2,4.17, 5.94,4.25,1.04,.47);
  a.box(m.weave, suede, 0,2,4.71, 4.04,3.01,.36,.19);
  for (const x of [-.4,.4]) a.box(m.rubber, seam, x,2,4.94,.37,1.8,.14,.07,0,0,-.35);
  a.finish();
  const elbow = V(), axis = V(0,1,0), wrist = V();
  function follow(hand) {
    if (right) wrist.set(-2.39,1.61,5.07);
    else wrist.set(-3.71,-3.51,5.4);
    wrist.applyMatrix4(hand.matrixWorld);
    elbow.set(right ? 28 : -32, -36, -6).sub(wrist).normalize();
    root.position.copy(wrist);
    root.quaternion.setFromUnitVectors(axis, elbow);
    root.rotateY(right ? -halfPi : halfPi);
  }
  return {root, follow};
}
