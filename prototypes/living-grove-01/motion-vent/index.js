import { AnimationMixer, MathUtils, Matrix4, Vector3 } from 'three';
import { ventPlumes } from '../../creatures-01/steam.js';

const { smoothstep } = MathUtils;

// Same bind-space outlets and pressure curve as the snow-shelf study.
const rows = [
  [-.504, 2.597, .672, .35], [.169, 2.320, .662, .307],
  [.807, 1.937, .556, .26], [1.376, 1.802, .44, .197]
];

function steam(root, model) {
  // The viewer calculates drift from each outlet's Z. Give it matrices
  // relative to the ledge, then let the ledge place the entire cloud.
  const inverse = root.matrixWorld.clone().invert();
  const jets = rows.flatMap(([x,y,z,width],i) => [-1,1].map(side => {
    const joint = model.getObjectByName('flue'+i+'_'+side);
    const local = new Matrix4();
    return {
      node: { get matrixWorld() { return local.multiplyMatrices(inverse, joint.matrixWorld); } },
      mouth: new Vector3(x,y,-side*z), width
    };
  }));
  let time = 0, start = 0;
  const plume = ventPlumes(model, jets, true, birth => {
    const t = birth - start;
    return smoothstep(t,1.18,1.65) * (1-smoothstep(t,2.15,3.1));
  });
  // Only the instanced mist. Adding a local point light would recompile
  // the forest's materials whenever the parent enters or leaves the view.
  const cloud = plume.group.children.find(o => o.isInstancedMesh);
  root.add(cloud);
  const density = cloud.geometry.getAttribute('density');

  function update(dt, distance, guard) {
    // Keep the wisps rising through clip changes, even when a visitor
    // backs out during the wind-up. Only the heat follows the Guard clock.
    time += dt;
    start = time - guard.time;
    cloud.visible = distance < 23;
    if (!cloud.visible) return;
    plume.update(guard.getClip(), time);
    if (distance > 14) {
      const fade = 1 - smoothstep(distance,14,23);
      for (let i=0; i<density.count; i++) density.setX(i,density.getX(i)*fade);
    }
  }
  return { update, dispose: () => cloud.dispose() };
}

export function createMotion({ root, gltf, scale }) {
  const { scene, animations } = gltf;
  const mixer = new AnimationMixer(scene);
  const watch = mixer.clipAction(animations.find(c => c.name === 'Ledge watch')).play();
  const guard = mixer.clipAction(animations.find(c => c.name === 'Guard')).play();
  guard.weight = 0;
  const vents = steam(root, scene);
  let near = false;

  function update(dt, distance, localEye) {
    // The parent gives less room on the exposed side of the clutch.
    const eggs = scale * Math.hypot(localEye.x-2, localEye.z-1.68);
    const margin = near ? 1.1 : 0;
    near = distance < 5.85+margin || eggs < 4+margin;

    // Stepping back early can defuse the warning. Once the jaw opens,
    // finish the breath and let the authored shoulders and tail settle.
    if (!near && guard.time < 1.1) {
      guard.time = Math.max(0, guard.time-dt);
    } else {
      guard.time += dt;
      if (guard.time >= guard.getClip().duration) {
        guard.time = near ? guard.time - guard.getClip().duration : 0;
      }
    }
    // Both clips start and finish in the same pose. Blend out of a glance
    // on approach, then leave the Guard loop intact until that shared pose.
    if (!near && guard.time === 0) guard.weight = 0;
    if (guard.weight < 1) guard.weight = smoothstep(guard.time,0,.45);
    watch.weight = 1-guard.weight;
    watch.time = watch.weight ? (watch.time+dt) % watch.getClip().duration : 0;
    mixer.update(0);
    vents.update(dt,distance,guard);
  }

  function state() {
    if (!near && !guard.time) return 'Ledge watch';
    if (guard.time >= 1.65 && guard.time <= 2.15) return 'Exhale';
    return near ? 'Guard' : 'Settle';
  }

  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    vents.dispose();
  }
  return { update, state, dispose };
}
