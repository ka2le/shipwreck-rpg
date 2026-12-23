import { MathUtils } from 'three';
import { arms, rigRat } from './rig.js';
import { contactShadow } from './contact.js';

const { sin, cos, PI } = Math;
const { damp, smoothstep } = MathUtils;
const stride = .20; // radians around the shelf per diagonal-pair cycle
const radius = angle => 1.10 + .124*sin(2*angle-.68);

function plant(bone, pivot, phase, angle, r, tip) {
  // During stance, angle and phase*stride cancel exactly. Both rows of
  // suckers hold the same place in the world while the trunk passes over.
  // Release from the base first, then unfurl the end onto the next grip.
  const swing = smoothstep(phase, tip ? .653 : .608, tip ? 1 : .959);
  const lift = sin(PI*swing);
  const turn = (.314 - phase + swing)*stride;
  const u = cos(turn), v = sin(turn);
  const [x,z] = pivot;
  const side = Math.sign(x);
  const ring = radius(angle-turn) - x;
  bone.position.set(r - u*ring + v*z + side*.026*lift,
    lift*(tip ? .091 : .073), u*z + v*ring);
  const peel = lift * (tip ? .32 : .15);
  bone.rotation.set(-peel*cos(PI*swing)*Math.sign(z),
    turn + side*peel*.38, side*peel, 'YXZ');
}

// Ease into and out of each short run with constant velocity in the middle.
function progress(t) {
  const ramp = .18;
  if (t <= ramp) return t*t/(2*ramp*(1-ramp));
  if (t >= 1-ramp) return 1 - (1-t)*(1-t)/(2*ramp*(1-ramp));
  return (t-ramp*.5)/(1-ramp);
}

export function createMotion({ gltf }) {
  const model = gltf.scene;
  const skeleton = rigRat(model);
  const { bones } = skeleton;
  const [hips, chest, head] = bones;
  const shadow = contactShadow(model, bones);
  let time = 0, cycle = 0, pause = .95, bouts = 0;
  let start = 0, count = 0, duration = 0, elapsed = 0;
  let alert = 0, glance = 0, close = false, startled = false;

  function update(dt, distance, localEye) {
    time += dt;
    if (distance < 3.85 && !close) {
      close = startled = true;
      pause = .54;
    } else if (distance > 5.2) {
      close = startled = false;
    }

    // Take whole half-cycles so all four arms seal before each pause.
    let drive = 0;
    if (!count && (pause -= dt) <= 0) {
      start = cycle;
      count = startled ? 5 : [2,3.5,1.5,4,2.5][bouts % 5];
      duration = count/(startled ? 3.3 : 1.78 + .31*sin(4*bouts));
      elapsed = 0;
      startled = false;
      ++bouts;
    }
    if (count) {
      elapsed += dt;
      const t = Math.min(1, elapsed/duration);
      cycle = start + count*progress(t);
      drive = smoothstep(Math.min(t, 1-t), 0, .18);
      if (t === 1) {
        count = 0;
        pause = startled ? .49 : 1.68 + .67*sin(1.59*bouts);
      }
    }
    const angle = 1.64 - cycle*stride;
    const r = radius(angle);
    model.position.set(r*cos(angle), 0, r*sin(angle));
    model.rotation.y = PI-angle;
    for (let i = 0; i < arms.length; ++i) {
      const {grip, tip, offset} = arms[i];
      const phase = (cycle + offset)%1;
      plant(bones[3 + i*2], grip, phase, angle, r, false);
      plant(bones[4 + i*2], tip, phase, angle, r, true);
    }

    const dx = localEye.x - model.position.x, dz = localEye.z - model.position.z;
    const side = (-dx*cos(angle) - dz*sin(angle)) / Math.max(1, Math.hypot(dx,dz));
    alert = damp(alert, 1-smoothstep(distance, 3.7, 6), 5, dt);
    glance = damp(glance, alert*side, 7, dt);

    // Opposing shoulders and haunches carry the load over the sealed pair.
    const phase = cycle*PI*2;
    const lean = drive*sin(phase+.13);
    const rise = drive*(.022-.009*cos(2*phase));
    const breath = .0045*sin(5.1*time + .36*sin(time));
    const watch = alert*(1-.82*drive);
    const sniff = sin(18*time) * smoothstep(sin(3.2*time), -.3, .64);
    hips.position.set(-.022*lean,.144 + rise + .5*breath,-.29);
    hips.rotation.set(.014*drive,-.057*lean,.054*lean);
    chest.position.set(.02+.025*lean,.129+rise+breath+.023*watch,.095);
    chest.rotation.set(-.074*watch,.049*lean,-.068*lean);
    head.position.set(.024+.018*lean,.15+rise+breath+.033*watch,.19);
    head.rotation.set(-.016 - .36*watch - .025*sniff + .022*drive*cos(2*phase),
      .072*sin(time*2.9) + .29*glance*(1-.7*drive) + .037*drive,
      -.029*lean + .053*glance, 'YXZ');
    shadow(distance);
  }

  update(0, Infinity, model.position);
  return {
    update,
    state: () => count ? 'scuttle' : alert > .45 ? 'watch' : 'cling',
    dispose: () => skeleton.dispose()
  };
}
