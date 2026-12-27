// The two times when the hands act of their own accord: they draw the old sword out of the wood, and they hold it up
// for an emerald to find its setting. Nothing covers the view, the walker can look about and a swing ends it at once.
import * as THREE from 'three';
import {EMERALDS, emerald} from './gear.js';
import {gemMaterial, stone} from './gems.js';

const {clamp, lerp, smoothstep, degToRad} = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PULL = 1.05, FLIGHT = 1.05;

export class Moments {
  // gear is told when the hero really has it.
  constructor(arm, {camera, audio, gear, quake = () => {}}) {
    Object.assign(this, {arm, camera, audio, gear, quake});
    this.grasp = {pose: [V(0, 0, 0), V(0, 1, 0), V(1, 0, 0)], weight: 0};
    const shape = stone();
    // One material for each of them, so that all are ready before the first is found.
    this.loose = new Map(EMERALDS.map(e => {
      const mesh = new THREE.Mesh(shape, gemMaterial(e));
      mesh.visible = false;
      arm.scene.add(mesh);
      return [e.id, mesh];
    }));
    this.reset();
  }
  reset() {
    this.site?.strain(0, 0);
    for (const mesh of this.loose.values()) mesh.visible = false;
    if (this.arm.brace === this.grasp) this.arm.brace = null;
    this.pull = this.flight = this.site = null;
    this.queue = [];
    this.grasp.weight = 0;
  }
  get busy() { return !!(this.pull || this.flight); }
  // Nobody runs while they tug at a sword.
  get pace() { return this.pull ? lerp(1, .1, smoothstep(this.pull.t, 0, .25)) : 1; }

  // The arms have a longer lens than the world. What lies deeper in their picture sits in the same place on the screen.
  see(point, out = V(0, 0, 0)) {
    out.copy(point).sub(this.camera.position).applyQuaternion(this.turn);
    out.z /= this.lens;
    return out;
  }
  aim(direction, out = V(0, 0, 0)) {
    out.copy(direction).applyQuaternion(this.turn);
    out.z /= this.lens;
    return out.normalize();
  }
  look() {
    const {camera, arm} = this;
    this.turn = camera.quaternion.clone().invert();
    this.lens = Math.tan(degToRad(arm.camera.fov / 2)) / Math.tan(degToRad(camera.fov / 2));
    // An upright phone shows less to the sides.
    this.narrow = smoothstep(arm.camera.aspect, .42, 1.4);
  }

  // site: hilt() gives the place of the hand, the way of the point and the way of the edge in the world. strain(k)
  // makes the sword give a little, free() is told when it is out.
  draw(site) {
    if (this.busy || this.arm.armed) return;
    this.site = site;
    this.pull = {t: 0};
    this.audio.creak(0);
  }
  // from: where the emerald is in the world and how high it stands. Without it the stone comes out of the bag.
  set(id, from) {
    if (this.busy || this.arm.act?.t < 1.5) { this.queue.push([id, from]); return; }
    const mesh = this.loose.get(id);
    this.look();
    const start = from ? this.see(from.at) : V(-.5, -.62, -.8), size = (from?.size ?? .1) * (from ? 1 : .8);
    this.flight = {id, mesh, t: 0, start, size, turn: from?.turn ?? 0};
    mesh.visible = true;
    this.arm.play(this.raised(.34, 2.35), null);
    this.audio.lift(id);
  }
  // Held up so that the guard with its settings faces the eye.
  raised(rise, end) {
    const k = this.narrow, at = V(lerp(.055, .155, k), lerp(-.21, -.225, k), lerp(-.62, -.47, k)), blade = V(lerp(-.38, -.56, k), .8, -.2), edge = V(-.84, -.54, .04);
    return [[rise, at, blade, edge], [end, at.clone().add(V(-.012, .012, .02)), blade.clone().add(V(-.05, 0, .03)), edge]];
  }
  // A swing or the end of the walk does not wait.
  hurry() {
    const {flight} = this;
    if (flight && !flight.home) this.arrive();
    if (flight) { flight.mesh.visible = false; this.flight = null; }
    while (this.queue.length) { const [id] = this.queue.shift(); this.gear.take(id); this.arm.sword.wake(id); }
  }
  arrive() {
    const {id, mesh} = this.flight;
    this.flight.home = true;
    mesh.visible = false;
    this.gear.take(id);
    this.arm.sword.wake(id);
    this.arm.heat = Math.max(this.arm.heat, .9);
    this.audio.socket(id);
    this.quake(.16);
  }

  before(dt, swinging, dead) {
    this.look();
    if (swinging && !this.pull || dead) this.hurry();
    if (dead && this.pull) this.reset();
    const {pull, site, grasp, arm} = this;
    if (pull) {
      const t = pull.t += dt, tug = smoothstep(t, .3, .5) * (1 - smoothstep(t, .55, .66)) * .45 + smoothstep(t, .68, PULL);
      site.strain(tug, t);
      const {at, point, edge} = site.hilt(), side = this.aim(edge);
      if (side.x > 0) side.negate(); // both faces of the sword are alike, so take it the way the hand likes it
      this.see(at, grasp.pose[0]);
      this.aim(point, grasp.pose[1]);
      grasp.pose[2].copy(side);
      grasp.weight = smoothstep(t, .02, .3);
      arm.brace = grasp;
      if (t > .3 && !pull.groan) { pull.groan = true; this.audio.creak(1); this.quake(.12); }
      if (t > .68 && !pull.groaned) { pull.groaned = true; this.audio.creak(2); this.quake(.2); }
      if (t >= PULL) {
        const pose = grasp.pose.map(v => v.clone()), k = this.narrow;
        this.pull = null;
        arm.brace = null;
        grasp.weight = 0;
        site.free();
        this.gear.take('sword');
        this.audio.drawn();
        this.quake(.3);
        arm.heat = 1;
        // Out of the wood, round with the point and up into the light.
        const x = lerp(.4, 1, k), hold = [V(.27 * x, lerp(-.34, -.29, k), lerp(-1.02, -.88, k)), V(lerp(-.34, -.68, k), .7, -.3), V(-.8, -.55, -.12)];
        arm.play([
          [.26, V(.13 * x, -.13, -.8), V(.04, -.94, -.32), V(-1, -.02, 0)],
          [.46, V(.2 * x, -.17, -.74), V(-.06, -.2, -1), V(-.95, -.2, .02)],
          [.7, V(.27 * x, -.27, -.8), V(-.42 * x, .72, -.55), V(-.86, -.42, -.1)],
          [.95, ...hold],
          [1.95, hold[0].clone().add(V(-.01, .012, .015)), hold[1].clone().add(V(-.06, .02, .02)), hold[2]]
        ], pose);
        // What was found too early now has its place.
        for (const id of this.gear.loose) this.queue.push([id, null]);
      }
    }
    if (!this.busy && this.queue.length && !(arm.act?.t < 1.5)) this.set(...this.queue.shift());
  }

  // The hands are where they belong now. Bring the stone to its setting.
  after(dt) {
    const {flight, arm} = this;
    if (!flight) return;
    const t = flight.t += dt, {mesh, start, size, id} = flight, colour = emerald(id);
    if (flight.home) { if (t > FLIGHT + 1.2 || !arm.act) { this.flight = null; } return; }
    if (!arm.act) { this.arrive(); return; }
    arm.arm.updateMatrixWorld(true);
    const goal = arm.sword.stones.get(id).setting.clone(), hover = V(lerp(-.05, -.15, this.narrow), .03, -.44); // nearer than the blade, so that it never hides the stone
    // Both faces of the guard have settings. Take the one that can be seen.
    goal.z *= Math.sign(V(0, 0, 1).transformDirection(arm.held.matrixWorld).z) || 1;
    goal.applyMatrix4(arm.held.matrixWorld);
    const up = smoothstep(t, 0, .5), down = clamp((t - .62) / (FLIGHT - .62), 0, 1) ** 2.2;
    mesh.position.copy(start).lerp(hover, up).lerp(goal, down);
    mesh.position.y += .05 * Math.sin(Math.PI * up) * (1 - down);
    const wide = lerp(size, .07, up);
    mesh.scale.setScalar(lerp(wide, .024, down));
    mesh.rotation.set(.25 * Math.sin(t * 3) * (1 - down), flight.turn + t * lerp(3.4, 9, up), .3 * (1 - up));
    mesh.material.uniforms.lit.value = 1.15 + 1.1 * down + .25 * Math.sin(t * 17) * (1 - down);
    mesh.material.uniforms.time.value = t;
    if (colour && t >= FLIGHT) this.arrive();
  }
}
