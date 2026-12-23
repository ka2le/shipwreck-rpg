import { AnimationMixer, LoopOnce, MathUtils, Quaternion, Vector3 } from 'three';

// Draw the elbows in as they pass the earthen rim. Keep the original tracks
// intact and leave the two hand contacts untouched at the start of the clip.
function fitTunnel(retreat) {
  const clip = retreat.clone();
  const q = new Quaternion(), turn = new Quaternion(), axis = new Vector3(0, 0, 1);
  for (const [joint, angle] of [['Brace_shoulder', -.91], ['Reach_shoulder', .38]]) {
    const track = clip.tracks.find(t => t.name === joint + '.quaternion');
    track.times.forEach((time, i) => {
      const fold = MathUtils.smoothstep(time, .23, .42) * (1 - MathUtils.smoothstep(time, .54, .71));
      turn.setFromAxisAngle(axis, fold * angle);
      q.fromArray(track.values, 4*i).premultiply(turn).toArray(track.values, 4*i);
    });
  }
  return clip;
}

// The coin is modelled upright in scene coordinates. Rock it about its lower
// rim after the thumb lets go, then settle it back under the next grasp.
function rockCoin(coin, t) {
  const angle = t > 0 && t < .6 ? .26 * Math.sin(29 * t) * (1 - t / .6) ** 3 : 0;
  coin.rotation.x = angle;
  coin.position.set(0, .159 * Math.sin(angle), .159 * (1 - Math.cos(angle)));
}

export function createMotion({ gltf, scale }) {
  const { scene, animations } = gltf;
  const body = scene.getObjectByName('Wreck_mole');
  const coin = scene.getObjectByName('Coin');
  const mixer = new AnimationMixer(scene);
  const reach = mixer.clipAction(animations.find(c => c.name === 'Reach')).play();
  const dive = mixer.clipAction(fitTunnel(animations.find(c => c.name === 'Retreat'))).setLoop(LoopOnce, 1).play();
  const head = scene.getObjectByName('Head');
  const pose = head.quaternion.clone();
  const end = dive.getClip().duration;
  dive.weight = 0;
  let phase = 'Reach', quiet = 0, dropped = false, peek = 0;

  function update(dt, distance, localEye) {
    if (phase === 'Hidden') {
      quiet = distance > 2.85 ? quiet + dt : 0;
      if (quiet < 1.2) return;
      body.visible = true;
      phase = 'Emerge';
    }

    // The front-facing eyes spot a walker sooner than footsteps from behind.
    const front = MathUtils.smoothstep(localEye.z * scale / Math.max(distance, .01), -.72, .76);
    if (phase !== 'Retreat' && distance < 1.45 + .5 * front) {
      dropped = phase === 'Reach' ? reach.time < .51 || reach.time > 2.48 : dive.time < .06;
      phase = 'Retreat';
    }

    // Sample both clips explicitly so a second scare can reverse a half-finished
    // emergence from the very same pose, including the Burrow translation.
    if (phase === 'Retreat') {
      peek = Math.max(0, peek - dt * 7);
      dive.time = Math.min(end, dive.time + dt);
      if (reach.weight > 0) {
        dive.weight = MathUtils.smoothstep(dive.time, 0, .16);
        reach.weight = 1 - dive.weight;
      }
      if (dropped) rockCoin(coin, dive.time - .15);
      if (dive.time === end) {
        // Only the skin is underground. Keep the two props on the surface.
        body.visible = false;
        quiet = 0;
        phase = 'Hidden';
      }
    } else if (phase === 'Emerge') {
      // Slow to a peek at the lip, then ease the hands down onto their props.
      const speed = .075 + .8 * MathUtils.smoothstep(dive.time, .345, .52)
        + .31 * (1 - MathUtils.smoothstep(dive.time, .21, .34));
      dive.time = Math.max(0, dive.time - speed * dt);
      peek = MathUtils.smoothstep(dive.time, .105, .31) * (1 - MathUtils.smoothstep(dive.time, .36, .51));
      if (dive.time === 0) {
        reach.time = 0;
        reach.weight = 1;
        dive.weight = 0;
        phase = 'Reach';
      }
    } else {
      reach.time = (reach.time + dt) % reach.getClip().duration;
    }
    // Lift the nose to check the path before reaching for the coin again.
    head.quaternion.copy(pose);
    mixer.update(0);
    pose.copy(head.quaternion);
    head.rotateX(-.76 * peek);
  }

  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    body.visible = true;
    rockCoin(coin, 0);
  }
  return { update, state: () => phase, dispose };
}
