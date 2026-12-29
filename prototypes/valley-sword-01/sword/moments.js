// The two times when the hands act of their own accord: they draw the old sword out of the wood, and they hold it up
// for an emerald to find its setting. Nothing covers the view, the walker can look about and a swing ends it at once.
import * as THREE from 'three';
import {EMERALDS, emerald} from './gear.js';
import {gemMaterial, stone} from './gems.js';
import {Draw, PULL} from './draw.js';

const {clamp, lerp, smoothstep, degToRad} = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FLIGHT = 1.05;

export class Moments {
  // gear is told when the hero really has it.
  constructor(arm, {camera, audio, gear, ring, quake = () => {}}) {
    Object.assign(this, {arm, camera, audio, gear, quake});
    this.grasp = {weight: 1, draw: true};
    arm.pickup = new Draw(arm);
    const shape = stone();
    // One material for each of them, so that all are ready before the first is found.
    this.loose = new Map(EMERALDS.map(e => {
      const mesh = new THREE.Mesh(shape, gemMaterial(e));
      mesh.visible = false;
      arm.scene.add(mesh);
      return [e.id, mesh];
    }));
    this.reset();
    gear.watch((id, change) => {
      if (change?.type === 'forge') {
        this.showGuard = true;
        arm.sword.bless(ring,change.ids);
      }
    });
  }
  reset() {
    this.site?.strain(0, 0);
    for (const mesh of this.loose.values()) mesh.visible = false;
    if (this.arm.brace === this.grasp) this.arm.brace = null;
    this.pull = this.flight = this.site = null;
    this.dip = 0;
    this.showGuard = false;
    this.queue = [];
  }
  get busy() { return !!(this.pull || this.flight || this.queue.length); }
  // Nobody runs while they tug at a sword.
  get pace() { return this.pull ? lerp(1, .1, smoothstep(this.pull.t, 0, .25)) : 1; }

  // Follow the reach if the hand would fall below the view. A player
  // already looking down needs no help. Leave the input pose alone.
  glance(dt) {
    const {pull, camera} = this;
    if (pull) {
      pull.nod ??= clamp(.335 + camera.rotation.x, 0, .25);
      this.dip = pull.nod * smoothstep(pull.t, 0, .43);
    } else if (this.dip) this.dip *= Math.exp(-5 * dt);
    return this.dip || 0;
  }

  // The arms have a longer lens than the world. What lies deeper in their picture sits in the same place on the screen.
  see(point, out = V(0, 0, 0)) {
    out.copy(point).sub(this.camera.position).applyQuaternion(this.turn);
    out.z /= this.lens;
    return out;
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
    // Bank a find at contact. Switching, swinging, saving or leaving while it
    // travels cannot lose it, nor can the animation change a later preset.
    if (!this.gear.take(id)) return;
    this.arm.sword.carry(this.gear.set,this.gear);
    if (this.busy || this.waiting()) { this.queue.push([id, from]); return; }
    this.fly(id,from);
  }
  waiting() {
    const act = this.arm.act;
    return act && (act.draw || !this.gear.trial) && act.t < 1.5;
  }
  fly(id, from) {
    const mesh = this.loose.get(id);
    this.look();
    const start = from ? this.see(from.at) : V(-.5, -.62, -.8), size = (from?.size ?? .1) * (from ? 1 : .8);
    this.flight = {id, mesh, t: 0, start, size, turn: from?.turn ?? 0};
    mesh.visible = true;
    this.arm.play(this.gear.trial ? this.raised(.22,.65) : this.raised(.34,2.35));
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
    this.queue.length = 0;
  }
  arrive() {
    const {id, mesh} = this.flight;
    this.flight.home = true;
    mesh.visible = false;
    if (this.gear.has(id)) this.arm.sword.wake(id);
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
      const t = pull.t += dt;
      // The grove has already drawn the hilt. Grip that exact position,
      // then ease the wood apart for the next frame.
      arm.pickup.plant(pull, site, this.camera, this.turn, this.lens);
      const tug = smoothstep(t, .84, 1.01) * (.32 - .21 * smoothstep(t, 1.02, 1.16)) + .89 * smoothstep(t, 1.16, PULL);
      site.strain(tug, t);
      arm.brace = grasp;
      if (t > .84 && !pull.groan) { pull.groan = true; this.audio.creak(1); this.quake(.12); }
      if (t > 1.16 && !pull.groaned) { pull.groaned = true; this.audio.creak(2); this.quake(.2); }
      if (t >= PULL) {
        this.pull = null;
        arm.brace = null;
        site.free();
        this.gear.take('sword');
        this.audio.drawn();
        this.quake(.3);
        arm.heat = 1;
        arm.pickup.release();
        // What was found too early now has its place.
        for (const id of this.gear.set) this.queue.push([id, null]);
      }
    }
    if (!this.pull && !this.flight && !this.waiting() && this.queue.length) this.fly(...this.queue.shift());
    if (this.showGuard && !this.busy && !swinging && !dead) {
      this.showGuard = false;
      // Show the roots withdrawing, then turn the steel to catch the
      // light along its edge. The hand moves out of the sight line.
      const k = this.narrow;
      arm.play([...this.raised(.47,1.86),
        [2.78,V(lerp(.078,.257,k),-.24,lerp(-.72,-.61,k)),V(-.097,.61,-.77),V(-.88,-.14,.06)],
        [4.78,V(lerp(.094,.29,k),-.227,lerp(-.76,-.59,k)),V(-.066,.65,-.72),V(-.93,-.11,-.23)]]);
      arm.heat = 1;
      this.audio.socket('sword');
    }
  }

  // The hands are where they belong now. Bring the stone to its setting.
  after(dt) {
    const {flight, arm} = this;
    if (!flight) return;
    const t = flight.t += dt * (this.gear.trial ? FLIGHT / .62 : 1), {mesh, start, size, id} = flight, colour = emerald(id);
    if (flight.home) { if (t > FLIGHT + 1.2 || !arm.act) { this.flight = null; } return; }
    if (!arm.act) { this.arrive(); return; }
    arm.arm.updateMatrixWorld(true);
    const goal = arm.sword.stones.get(id).setting.clone(), hover = V(lerp(-.05, -.15, this.narrow), .03, -.44); // nearer than the blade, so that it never hides the stone
    // Both faces of the guard have settings. Take the one that can be seen.
    goal.z *= Math.sign(V(0, 0, 1).transformDirection(arm.held.matrixWorld).z) || 1;
    if (this.gear.has(id)) goal.applyMatrix4(arm.held.matrixWorld);
    else goal.set(-.42,-.57,-.72); // full guard or a new preset, into the satchel
    const up = smoothstep(t, 0, .5), down = clamp((t - .62) / (FLIGHT - .62), 0, 1) ** 2.2;
    mesh.position.copy(start).lerp(hover, up).lerp(goal, down);
    mesh.position.y += .05 * Math.sin(Math.PI * up) * (1 - down);
    const wide = lerp(size, .07, up);
    mesh.scale.setScalar(lerp(wide, .024, down));
    mesh.rotation.set(.25 * Math.sin(t * 3) * (1 - down), flight.turn + t * lerp(3.4, 9, up), .3 * (1 - up));
    mesh.material.uniforms.lit.value = 1.15 + 1.1 * down + .25 * Math.sin(t * 17) * (1 - down);
    mesh.material.uniforms.time.value = t;
    if (colour && t >= FLIGHT) {
      this.arrive();
      if (this.gear.trial) this.flight = null;
    }
  }
}
