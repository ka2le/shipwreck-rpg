import { Bone, BufferAttribute, MathUtils, Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';

// The four paths follow ARMS in octo-rat-02/model/anatomy.py, in metres.
// Each carries a broad grip and a separately curling end, in that order.
export const arms = [
  { grip: [-.424, .316], tip: [-.47, .543], offset: .52 },
  { grip: [ .242, .411], tip: [ .24, .673], offset: .02 },
  { grip: [-.289,-.197], tip: [-.31,-.069], offset: .103 },
  { grip: [ .232,-.453], tip: [ .14,-.694], offset: .603 }
];

const fade = MathUtils.smoothstep;

// A continuous weight field across the hide, groom and suckers keeps the
// roots fleshy. The folded left hind arm comes forward under the flank.
function bindSurface(mesh) {
  const { geometry, material } = mesh;
  const points = geometry.getAttribute('position');
  const joints = new BufferAttribute(new Float32Array(points.count * 4), 4); // as fractions, see game/wildlife/arrive.js
  const weights = new BufferAttribute(new Float32Array(points.count * 4), 4);
  const face = ['Soft tissue', 'Cornea', 'Catchlight', 'Nose and lids', 'Tactile whiskers'].includes(material.name);
  for (let i = 0; i < points.count; ++i) {
    if (face) {
      joints.setX(i, 2);
      weights.setX(i, 1);
      continue;
    }
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    let arm, reach, end;
    if (z < -.535 || (x >= 0 && z < -.01)) {
      arm = 3;
      reach = Math.max(fade(-z, .54, .58), fade(-z, .01, .21) *
        fade(x - .38*y + .38*Math.max(0, -z-.31), .095, .218));
      end = fade(-z, .427, .715);
    } else if (x >= 0) {
      arm = 1;
      const shoulder = fade(z, -.01, .16) * fade(x - .66*y + .19*(z-.25), .045, .211);
      reach = MathUtils.lerp(shoulder, fade(x, .116, .155), fade(z, .329, .439));
      end = fade(z, .393, .688);
    } else if (z < .055) {
      arm = 2;
      reach = fade(-z, -.055, -.018) * fade(-x - .32*y, .098, .243);
      end = fade(z, -.2, -.015);
    } else {
      arm = 0;
      reach = fade(z, .055, .132) * fade(-x - .14*y, .082, .367);
      end = fade(z, .315, .575);
    }
    const spine = z < .095 ? 0 : 1;
    const bend = spine ? fade(z, .095, .313) : fade(z, -.32, .095);
    const pad = 3 + arm*2;
    joints.setXYZW(i, spine, spine+1, pad, pad+1);
    weights.setXYZW(i, (1-reach)*(1-bend), (1-reach)*bend, reach*(1-end), reach*end);
  }
  geometry.setAttribute('skinIndex', joints);
  geometry.setAttribute('skinWeight', weights);
}

export function rigRat(model) {
  const pivots = [[0,.143,-.29], [.02,.124,.095], [.024,.143,.19]];
  for (const { grip, tip } of arms) {
    pivots.push([grip[0],0,grip[1]], [tip[0],0,tip[1]]);
  }
  const bones = pivots.map(([x,y,z]) => {
    const bone = new Bone();
    bone.position.set(x,y,z);
    return bone;
  });
  const inverses = pivots.map(([x,y,z]) => new Matrix4().makeTranslation(-x,-y,-z));
  const skeleton = new Skeleton(bones, inverses);
  const meshes = [];
  model.traverse(object => { if (object.isMesh) meshes.push(object); });
  for (const mesh of meshes) {
    // The game GLB is a single untransformed mesh with nine primitives.
    // Reuse the loaded instance's buffers and its original PBR materials.
    bindSurface(mesh);
    const skin = new SkinnedMesh(mesh.geometry, mesh.material);
    skin.name = mesh.name;
    skin.castShadow = mesh.castShadow;
    skin.receiveShadow = mesh.receiveShadow;
    skin.bind(skeleton, new Matrix4());
    skin.boundingSphere = new Sphere(new Vector3(0,.15,0), 1.15);
    mesh.parent.add(skin);
    mesh.removeFromParent();
  }
  model.add(...bones);
  return skeleton;
}
