import { MathUtils } from 'three';

export function createMotion({ gltf }) {
  // Brace uses one sampler for every moving mesh, including the beads of dew.
  // The bulb and lowest ring of leaves have no targets and stay on the soil.
  const clip = gltf.animations.find(c => c.name === 'Brace');
  const brace = clip.tracks[0].createInterpolant();
  const parts = [];
  gltf.scene.traverse(mesh => {
    if (mesh.morphTargetInfluences) parts.push(mesh.morphTargetInfluences);
  });

  const closed = 3;
  let phase = 'Feeding', time = .3, feed = 0, clear = 0, speed = 0;

  function update(dt, distance) {
    if (distance < 1.45 && (phase === 'Feeding' || phase === 'Reopening')) {
      phase = 'Folding';
    }

    if (phase === 'Feeding') {
      // Shallow dips into the first motion of the bill. Vary the depth and
      // dwell between scoops while leaving the pouch spread to the sky.
      feed += dt;
      const dip = .5 - .5 * Math.cos(2.1 * feed + .28 * Math.sin(1.7 * feed));
      const next = .3 + dip * (.42 + .08 * Math.sin(1.4 * feed));
      if (dt > 0) speed = (next - time) / dt;
      time = next;
    } else if (phase === 'Folding') {
      // If startled halfway through release, decelerate and retrace the same
      // seam instead of jumping to a different arrangement of overlapping petals.
      const direction = time < closed ? 1 : -1;
      speed += MathUtils.clamp(direction * 1.15 - speed, -10 * dt, 10 * dt);
      time = MathUtils.clamp(time + speed * dt, .3, clip.duration);
      if (direction * (time - closed) >= 0) {
        time = closed;
        phase = 'Braced';
        clear = 0;
      }
    } else if (phase === 'Braced') {
      clear = distance > 1.95 ? clear + dt : 0;
      if (clear < .65) return;
      phase = 'Reopening';
      speed = 1;
    } else {
      // Play the slower authored release. Both ends of Brace hold fully open.
      time += dt;
      if (time >= clip.duration - .18) {
        phase = 'Feeding';
        time = .3;
        feed = speed = 0;
      }
    }

    const weights = brace.evaluate(time);
    for (const part of parts) {
      for (let i = 0; i < weights.length; i++) part[i] = weights[i];
    }
  }

  return { update, state: () => phase };
}
