import { BufferAttribute, BufferGeometry, MathUtils } from 'three';

// Both grazers share grazer.py's grid order. Leave the entire foot, including
// the wavy mantle edge, anchored. The eye meshes travel with the snout.
const neck = 169 * 34;
const feelers = neck + 57 * 50;
const siphon = feelers + 2 * 21 * 25;

function addTuck(mesh) {
  const { geometry, morphTargetInfluences } = mesh;
  const p = geometry.attributes.position;
  const mantle = mesh.material.name === 'Slate mantle';
  const delta = new BufferAttribute(new Float32Array(p.count * 3), 3);
  const normal = new BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = mantle ? neck : 0; i < p.count; i++) {
    if (!mantle) {
      delta.setXYZ(i, -.012, .009, 0);
    } else if (i < feelers) {
      const t = MathUtils.smoothstep(Math.floor((i - neck) / 57), 9, 33);
      delta.setXYZ(i, -.012*t, .009*t, 0);
    } else if (i < siphon) {
      // Draw the two tips in towards the cheeks, keeping their bases attached.
      const t = MathUtils.smoothstep(Math.floor((i - feelers) / 21) % 25, 1, 24);
      delta.setXYZ(i, -.012 - .003*t, .009 - .005*t, -.011*Math.sign(p.getZ(i))*t);
    } else {
      // Fold the siphon out to the side. Rotate the rim as a unit.
      const y = p.getY(i) - .021, z = p.getZ(i) + .021;
      const t = MathUtils.smoothstep(p.getX(i), .035, .056);
      delta.setXYZ(i, -.002*t, (-.32*y + .73*z)*t, (-.73*y - .32*z)*t);
    }
  }
  if (mantle) {
    // Bake the change in shading once, preserving the original smoothed normals.
    const surface = new BufferGeometry().setIndex(geometry.index).setAttribute('position', p.clone());
    surface.computeVertexNormals();
    normal.array.set(surface.attributes.normal.array.subarray(neck*3), neck*3);
    const pos = surface.attributes.position.array;
    for (let i = neck*3; i < pos.length; i++) pos[i] += delta.array[i];
    surface.computeVertexNormals();
    for (let i = neck*3; i < pos.length; i++) normal.array[i] = surface.attributes.normal.array[i] - normal.array[i];
  }
  geometry.morphAttributes.position.push(delta);
  geometry.morphAttributes.normal.push(normal);
  morphTargetInfluences.push(0);
  mesh.morphTargetDictionary.Tuck = 2;
}

export function createMotion({ gltf, variant }) {
  const fan = variant === 'turquoise';
  const clip = gltf.animations.find(c => c.name === 'Graze');
  // The GLB uses a single sampler for the mantle, eye sockets and corneas.
  const graze = clip.tracks[0].createInterpolant();
  const body = [], shell = [];
  gltf.scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.morphTargetInfluences) {
      addTuck(mesh);
      body.push(mesh);
    } else shell.push(mesh);
  });

  const threshold = fan ? 1.55 : 1.8;
  let time = fan ? 3.1 : .45, near = false, tucked = 0, wait = 0;
  let phase = 'Graze';

  function update(dt, distance) {
    // A passing shadow interrupts feeding once. Give the visitor time to
    // examine the resumed graze even if they stay beside the rock.
    if (distance > threshold + .55) near = false;
    if (!near && distance < threshold) {
      near = true;
      phase = 'Tuck';
    }
    if (phase === 'Tuck') {
      tucked = Math.min(1, tucked + dt / (fan ? .61 : .46));
      if (tucked === 1) {
        phase = 'Wary';
        wait = fan ? .73 : 1.2;
      }
    } else if (phase === 'Wary') {
      wait -= dt;
      if (!near || wait <= 0) phase = 'Uncurl';
    } else if (phase === 'Uncurl') {
      tucked = Math.max(0, tucked - dt / (near ? 3.2 : 2));
      if (tucked === 0) phase = 'Graze';
    }

    const pull = MathUtils.smoothstep(tucked, 0, 1);
    const pace = (fan ? .91 : 1.04) * (near ? .85 : 1) * (1 - .87*pull);
    time = (time + dt*pace) % clip.duration;
    const weights = graze.evaluate(time);
    const rasp = weights[0] * (1 - .6*pull), ripple = weights[1] * (1 - .6*pull);
    for (const mesh of body) {
      const w = mesh.morphTargetInfluences;
      w[0] = rasp;
      w[1] = ripple;
      w[2] = pull;
    }
    // The waves carry the rigid shell and its scales together. The shell
    // settles back over the mantle as the animal gathers itself.
    for (const mesh of shell) {
      mesh.position.x = .0018*rasp - .003*pull;
      mesh.position.y = .0008*ripple - .0015*pull;
    }
  }
  update(0, Infinity);
  return { update, state: () => phase };
}
