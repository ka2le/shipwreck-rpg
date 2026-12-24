// Cinder Rootknife, adapted from Sword Island. The original signed-distance
// sculpt, mantle, sap lights, paint and 29-joint skin are baked once to glTF.
// Four independent poses share the same mesh data.
import * as THREE from 'three';
import {clamp,lerp,smooth as smoothstep} from '../../../prototypes/valley-01/util.js';
import {inGrove} from '../../../prototypes/living-grove-01/wildlife/index.js';
import {shadow} from './shadow.js';

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// Keep fine grain attached to the skin in bind space. Reuse the
// grove's detail tile over the oak colour baked from the Island.
function grain(material) {
  const light=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'cinder-bark';
  material.onBeforeCompile=shader=>{
    light(shader);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWood;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood=position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWood; uniform sampler2D uNoise;')
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec4 bark=texture2D(uNoise, vec2(vWood.x-vWood.y*.62, vWood.z+vWood.y*.34)*vec2(4.8,1.9));
        float furrow=abs(bark.r-.5);
        diffuseColor.rgb *= (.7+.52*bark.a+.75*furrow);
        normal=normalize(normal+vec3((bark.gb-.5)*.49,0.));
      `);
  };
}

export class Rootknife {
  constructor(model, shared) {
    this.root = model;
    this.scale = 1.1;
    model.scale.setScalar(this.scale);
    this.coverage = {value:1};
    this.bones = {};
    model.traverse(o => {
      if(o.isBone) {
        this.bones[o.name] = o;
        o.userData.rest = o.position.clone();
      }
      if (!o.isMesh) return;
      o.material = o.material.clone();
      inGrove(o.material, shared, this.coverage);
      o.receiveShadow = true;
      // Use the entire running pose as a bound without reskinning on the CPU.
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2.3);
    });
    this.wood = model.getObjectByName('Heartwood').material;
    grain(this.wood);
    this.leaves = model.getObjectByName('Mantle').material;
    this.leaves.emissive.set('#a3121c');
    this.light = model.getObjectByName('Sap').material;
    model.updateMatrixWorld(true);
    this.feet = {};
    for (const n of ['AL', 'AR', 'BL', 'BR']) {
      const foot = this.bones['foot'+n].getWorldPosition(new THREE.Vector3());
      this.feet[n] = model.worldToLocal(foot);
    }
    this.shade = shadow();
  }

  reset(e) {
    this.phase = e.pulse;
    this.speed = this.rear = this.coil = this.reach = this.dead = this.turn = this.hit = 0;
    this.side = e.slot % 2;
    this.wasWindup = false;
    this.hitSide = this.strideZ = 1;
    this.strideX = 0;
    this.x = null;
  }

  struck(side, heavy) { this.hit = heavy ? 1.35 : 1; this.hitSide = side; }

  bend(name, x = 0, y = 0, z = 0) { this.bones[name].quaternion.setFromEuler(_e.set(x, y, z)); }

  // Two-bone reach for the walking legs, in the parent bone's space.
  leg(which, n, x, y, z) {
    const hip = this.bones['hip' + which + n], knee = this.bones['knee' + which + n], foot = this.bones['foot' + which + n];
    hip.parent.updateWorldMatrix(true, false);
    const target = _v.set(x, y, z).applyMatrix4(this.root.matrixWorld).applyMatrix4(_m.copy(hip.parent.matrixWorld).invert()).sub(hip.position);
    const upper = knee.userData.rest, lower = foot.userData.rest, a = upper.length(), b = lower.length(), d = clamp(target.length(), Math.abs(a - b) + .02, a + b - .01);
    const dir = target.normalize(), out = n === 'L' ? 1 : -1;
    const pole = _w.set(out * .75, 1, 0); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sin = Math.sqrt(1 - cos * cos);
    const kneeAt = dir.clone().multiplyScalar(a * cos).addScaledVector(pole, a * sin), footAt = dir.clone().multiplyScalar(d);
    hip.quaternion.setFromUnitVectors(upper.clone().normalize(), kneeAt.clone().normalize());
    const local = footAt.sub(kneeAt).applyQuaternion(_q.copy(hip.quaternion).invert());
    knee.quaternion.setFromUnitVectors(lower.clone().normalize(), local.normalize());
    foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
  }

  // e is the simulated animal; ground(x, z) gives terrain height.
  update(e, dt, x, z, ground, time) {
    const {bones} = this;
    if (this.x === null) { this.x = x; this.z = z; this.lastHeading = e.heading; }
    const moved = Math.hypot(x - this.x, z - this.z), rate = dt > 0 ? moved / dt : 0;
    // Step along actual velocity. The outside feet reach sideways when circling.
    const fx = Math.sin(e.heading), fz = -Math.cos(e.heading);
    if (moved>.0001) {
      this.strideZ = damp(this.strideZ, ((x-this.x)*fx+(z-this.z)*fz)/moved, 15, dt);
      this.strideX = damp(this.strideX, ((x-this.x)*fz-(z-this.z)*fx)/moved, 15, dt);
    }
    this.x = x; this.z = z;
    this.speed = damp(this.speed, Math.min(rate, 9), 12, dt);
    let turning = e.heading - this.lastHeading; if (turning > Math.PI) turning -= 6.283; if (turning < -Math.PI) turning += 6.283;
    this.lastHeading = e.heading; this.turn = damp(this.turn, dt > 0 ? clamp(turning / dt, -6, 6) : 0, 8, dt);
    const dead = e.state === 'dead', windup = e.state === 'windup', lunge = e.state === 'lunge';
    const calm = e.state === 'idle' || e.state === 'home', alert = e.state === 'alert';
    if (windup && !this.wasWindup) this.side ^= 1;
    this.wasWindup = windup;
    const wound = windup ? smoothstep(0, .75, 1 - e.t / e.spec.windup) : 0;
    this.rear = damp(this.rear, dead ? 0 : windup ? .55 + wound * .55 : alert ? .85 : lunge ? .05 : calm ? 0 : .3, windup ? 11 : lunge ? 30 : 8, dt);
    this.coil = damp(this.coil, windup ? wound : 0, lunge ? 34 : 14, dt);
    this.reach = damp(this.reach, lunge ? 1 : 0, lunge ? 34 : 7, dt);
    this.hit = Math.max(0, this.hit - dt * (dead ? 1.6 : 4.2));
    this.dead = dead ? Math.min(1, this.dead + dt * 2.6) : 0;
    const jolt = this.hit * this.hit * .78, stunned = e.state === 'reel' ? 1 : 0, r = this.rear, stride = Math.min(1, this.speed / 1.6);
    this.phase += (moved * 3.1 / this.scale + Math.abs(this.turn) * dt * .5);
    const breathe = Math.sin(time * (calm ? 1.7 : 3.4) + this.phase * .1), sway = Math.sin(this.phase) * stride;

    const y = ground(x, z), s = .8;
    const pitch = Math.atan2(ground(x - fx * s, z - fz * s) - ground(x + fx * s, z + fz * s), s * 2), roll = Math.atan2(ground(x + fz * s, z - fx * s) - ground(x - fz * s, z + fx * s), s * 2);
    this.root.position.set(x, y - this.dead * .1, z);
    this.root.rotation.set(pitch, Math.PI - e.heading, roll, 'YXZ');
    this.root.updateMatrixWorld(true);

    const flop = smoothstep(0, 1, this.dead), h = bones.hips;
    h.position.copy(h.userData.rest);
    h.position.y += breathe * .008 + Math.abs(sway) * .03 - r * .05 - this.coil * .1 - flop * .4 + (this.reach > .1 ? .04 : 0);
    h.position.z += -this.coil * .2 + this.reach * .12 - jolt * .1;
    this.bend('hips', -r * .3 + this.reach * .12 + jolt * -.1 + flop * .06, sway * .07, this.hitSide * jolt * .22 + flop * this.hitSide * 1.05);
    this.bend('waist', -r * .34 + this.reach * .1 - jolt * .14, -sway * .1 + this.turn * .03, this.hitSide * jolt * .16);
    this.bend('chest', -r * .36 + this.reach * .16 - jolt * .24 + breathe * .012, -sway * .08 + this.turn * .04 + this.hitSide * jolt * .3, flop * .2);
    this.bend('neck', r * .42 - this.reach * .2 - jolt * .4 + flop * .4 + (calm ? .14 : 0), sway * .1 + this.turn * .05 + this.hitSide * jolt * .5, 0);
    this.bend('head', r * .5 - this.coil * .1 + (calm ? .18 + Math.sin(time * .8 + this.phase) * .12 : 0) - jolt * .3, (calm ? Math.sin(time * .53 + this.side * 2) * .4 : Math.sin(time * 2.1) * .05), stunned * Math.sin(time * 26) * .1 + (calm ? 0 : Math.sin(time * 1.3) * .08));
    this.bend('jaw', .06 + this.coil * .5 + this.reach * .55 + (alert ? .5 : 0) + jolt * .4 + flop * .35);
    for (let i = 1; i <= 5; i++) this.bend('tail' + i, -.03 + r * .07 + this.coil * .11 - this.reach * .2 + Math.sin(time * 1.9 - i * .6) * .035 + flop * .3, Math.sin(time * 1.35 - i * .7 + this.phase * .3) * (.09 + stride * .06) - this.turn * .035, 0);

    // Hooks fold at rest, open wide in the warning, then snap together.
    for (const n of ['L', 'R']) {
      const o = n === 'L' ? 1 : -1, lead = (n === 'L') === Boolean(this.side) ? 1 : .55;
      const step = Math.sin(this.phase + (o > 0 ? 0 : Math.PI)) * stride * (1 - r);
      this.bend('arm' + n, -r * .25 - this.coil * 1.15 * lead + this.reach * .75 + step * .18 + flop * .5, o * (r * .18 + this.coil * .55 - this.reach * .75), o * (this.coil * .55 - flop * .5));
      this.bend('elbow' + n, -.12 - this.coil * .75 * lead + this.reach * .15 + flop * .3, o * (-this.coil * .25 - this.reach * .3), 0);
      this.bend('hook' + n, .1 - this.coil * .55 + this.reach * -.35, 0, 0);
    }
    // Alternating gait; feet stay planted while the body moves over them.
    for (const [which, n, offset] of [['A', 'L', 0], ['B', 'R', 0], ['A', 'R', Math.PI], ['B', 'L', Math.PI]]) {
      const rest = this.feet[which + n], cycle = this.phase + offset, swing = Math.max(0, Math.cos(cycle)), o = n === 'L' ? 1 : -1;
      const curl = flop * .32, spread = this.coil * .07 + r * .05;
      const pace = Math.sin(cycle) * .28 * stride;
      const ax = rest.x + o*(spread-curl) + pace*this.strideX;
      const az = rest.z + pace*this.strideZ + this.reach*(which==='A' ? -.25 : .15) - this.coil*.06;
      // Tilt follows the ridge, then each foot reaches for its own patch of soil.
      const toe = _w.set(ax,0,az).applyMatrix4(this.root.matrixWorld);
      const soil = clamp((ground(toe.x,toe.z)-toe.y)/this.scale, -.21, .22);
      const ay = rest.y + soil + swing*.17*stride + flop*(o===this.hitSide ? .1 : .4);
      this.leg(which,n,ax,ay,az);
    }
    const flash = Math.min(1, this.hit);
    this.wood.emissiveIntensity = flash * flash * .18;
    this.wood.emissive.setRGB(1, .63 - .5*this.coil, .34 - .32*this.coil);
    this.wood.emissiveIntensity += this.coil ** 2 * .18;
    this.leaves.emissiveIntensity = .12 + flash * flash * .45;
    this.light.emissiveIntensity = dead ? Math.max(0, 2 - this.dead * 2) : 1 + breathe * .2 + this.coil * 5 + (alert ? 1.5 : 0);
  }
}
