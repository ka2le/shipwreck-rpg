import * as T from 'three';
import {weapon} from './rifle/armory.js';
import {assembly, canvasMap, finishes, halfPi, skyline, V} from './rifle/finish.js';
import {glove, sleeve} from './rifle/operator.js';

const {smoothstep, lerp, clamp} = T.MathUtils;

function track(keys) {
  const values = new T.CubicInterpolant(keys.map(k => k[0]), keys.flatMap(k => k.slice(1)), keys[0].length-1);
  return t => values.evaluate(t);
}

// Hand-off at the bottom of the view. Carry the magazine and gripping hand
// along one path so their contact survives variable frame and reload rates.
const exchange = track([
  [0, 0,0,0, 0,0,0], [.18, 0,0,0, 0,0,0],
  [.24, 0,-4,0, 0,0,0], [.3, -1.6,-14,2, -.09,-.18,.06],
  [.39, -7,-38,3, .13,-.41,.2], [.43, -11,-41,2, .19,-.4,.15],
  [.52, -5,-21,-1, .22,-.29,.17], [.59, -.35,-8,-.4, .04,-.05,-.01],
  [.642, 0,.27,0, 0,0,0], [.665, 0,-.8,0, 0,0,0], [.715, 0,0,0, 0,0,0],
  [.73, 0,0,0, 0,0,0], [1, 0,0,0, 0,0,0]
]);
const rollOut = track([
  [0,0], [.06,.19], [.17,.91], [.22,1], [.31,.96], [.43,.86], [.56,.93],
  [.628,1], [.66,1.08], [.71,1], [.81,.84], [.9,.46], [.97,.05], [1,0]
]);

function reloadPose(gun, left, t, cycle, empty) {
  const {mag, pistol, action} = gun;
  gun.rounds.visible = !empty || t > .42;
  const [x,y,z,rx,ry,rz] = exchange(t);
  const tilt = pistol ? -.21 : .08;
  // Constrain the last centimetres of travel to the axis of the well.
  const out = smoothstep(t,.18,.23) * (1-smoothstep(t,.62,.65));
  const drop = t > .18 && t < .715 ? y : 0;
  mag.position.set(x*out, (pistol ? -8.45 : -11.18) + drop,
    (pistol ? .5 : -8.37) + z*out + drop*tilt);
  mag.rotation.set(tilt+rx*out, ry*out, rz*out);
  const slide = smoothstep(t,.744,.802) * (1-smoothstep(t,.816,.853));
  const locked = empty ? 1 - smoothstep(t,.816,.853) : 0;
  action.position.z = Math.max(slide, cycle, locked)*(pistol ? 3.17 : 4.86);

  const support = left.hand;
  const reach = smoothstep(t,.015,.18) * (1-smoothstep(t,.713,.954));
  const release = smoothstep(t,.012,.079)*(1-smoothstep(t,.107,.18));
  const catchBolt = smoothstep(t,.703,.785)*(1-smoothstep(t,.813,.941));
  const free = smoothstep(t,.696,.755)*(1-smoothstep(t,.751,.799)) +
    smoothstep(t,.811,.87)*(1-smoothstep(t,.875,.961));
  const arc = Math.sin(reach * Math.PI);
  const gripY = pistol ? -7 : -1.79;
  support.position.set(0, gripY, 0).applyQuaternion(mag.quaternion).add(mag.position);
  support.position.lerpVectors(gun.rest, support.position, reach);
  support.position.x -= arc*(pistol ? 7 : 6);
  support.position.y -= arc*(pistol ? 3 : 6);
  support.position.x = lerp(support.position.x, pistol ? -2.02 : -5.43, catchBolt);
  support.position.y = lerp(support.position.y, pistol ? 1.34 : -.93, catchBolt);
  support.position.z = lerp(support.position.z, (pistol ? -10.26 : -.26) + action.position.z, catchBolt);
  const roll = lerp(pistol ? halfPi-.2 : 0, halfPi + mag.rotation.x, reach);
  support.rotation.set(lerp(roll,pistol ? .07 : 1.09,catchBolt), ry*out - arc*.21,
    lerp(rz*out + arc*.42,pistol ? -1.34 : .18,catchBolt));
  left.open(Math.max(free, release));
}

function reticle() {
  const map = canvasMap(256,256,c => {
    c.translate(128,128);
    c.shadowBlur = 14; c.shadowColor = '#ff3010';
    c.lineWidth = 6; c.strokeStyle = '#ff5327';
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.arc(0,0,74,.24,1.42); c.stroke();
      c.rotate(Math.PI*2/3);
    }
    c.fillStyle = '#ff3412';
    c.beginPath(); c.arc(0,0,14,0,Math.PI*2); c.fill();
    c.fillStyle = '#fff59c';
    c.beginPath(); c.arc(0,0,7,0,Math.PI*2); c.fill();
  });
  const dot = new T.Sprite(new T.SpriteMaterial({map, toneMapped:false, depthTest:false, depthWrite:false}));
  dot.position.z = -4;
  dot.renderOrder = 20;
  return dot;
}

function discharge(view, m) {
  const flare = canvasMap(256,256,c => {
    c.translate(128,128);
    const burst = c.createRadialGradient(0,0,0,0,0,128);
    burst.addColorStop(0,'#fffff8'); burst.addColorStop(.13,'#fffaae');
    burst.addColorStop(.38,'#ffb121aa'); burst.addColorStop(.86,'#ff440d16'); burst.addColorStop(1,'#ff391400');
    c.fillStyle = burst;
    c.fillRect(-128,-128,256,256);
    for(let i=0; i<10; i++) {
      c.rotate(2.42); c.save(); c.scale(1,.05+i*.02);
      c.fillRect(-120,-120,240,240); c.restore();
    }
  });
  const flash = new T.Sprite(new T.SpriteMaterial({map:flare, blending:T.AdditiveBlending, depthWrite:false, toneMapped:false}));
  const light = new T.PointLight(0xff9f3c, 0, 52, 1.7);
  const brass = new T.Group(), a = assembly(brass);
  a.pin(m.alloy, 0xe7ab5a, 0,0,0, .52,3.8,'y',10);
  a.pin(m.alloy, 0x80552c, 0,-1.84,0, .45,.28,'y',10);
  a.pin(m.alloy, 0xefbd7e, 0,-2.14,0,.57,.27,'y',10);
  a.pin(m.parkerized, 0x382016, 0,1.91,0,.41,.02,'y',10);
  a.finish();
  const cases = Array.from({length:5}, () => ({body:brass.clone(), age:1, velocity:V()}));
  view.add(flash, light, ...cases.map(c => c.body));
  let next = 0, age = 1, angle = 0;
  function shoot(gun) {
    age = 0;
    angle = Math.random() * Math.PI * 2;
    const c = cases[next++ % cases.length];
    c.age = 0;
    c.body.scale.y = gun.pistol ? .57 : 1;
    c.body.position.set(3.2, .63, -4.11).applyMatrix4(gun.root.matrixWorld);
    c.velocity.set(212 + 109*Math.random(), 98+66*Math.random(), 35+82*Math.random());
  }
  function update(gun, dt, ads) {
    flash.visible = age < .056;
    const strength = 1-smoothstep(age,0,.056);
    if (flash.visible) {
      flash.position.set(0,0,gun.pistol ? -17 : -51).applyMatrix4(gun.root.matrixWorld);
      flash.scale.setScalar((gun.pistol ? 17 : 27)*(1-.42*ads)*(1.36-strength*.46));
      flash.material.rotation = angle + age*7;
      flash.material.opacity = strength*.89;
      light.position.copy(flash.position);
      light.position.y += 4;
    }
    light.intensity = strength * 290;
    for (const c of cases) {
      c.body.visible = c.age < .36;
      if (!c.body.visible) continue;
      c.body.position.addScaledVector(c.velocity, dt);
      c.velocity.y -= dt * 981;
      c.body.rotation.set(27*c.age, 12*c.age, 52*c.age);
      c.age += dt;
    }
    age += dt;
  }
  function reset() {
    age = 1;
    flash.visible = false;
    light.intensity = 0;
    for (const c of cases) { c.age = 1; c.body.visible = false; }
  }
  return {shoot, update, reset};
}

export function createRifle({camera, renderer}) {
  const view = new T.Scene(), eye = new T.PerspectiveCamera(54, camera.aspect, 1, 160);
  const key = new T.DirectionalLight(0xffe6c6, 2.45), edge = new T.DirectionalLight(0xa6dfff, 2.1);
  key.position.set(-4,7,2);
  edge.position.set(3,3,-4);
  view.environment = skyline();
  view.environmentIntensity = .83;
  view.add(key, edge, new T.HemisphereLight(0xe4f6ff,0x535363,.74));
  const m = finishes(), rifle = weapon(m,false), pistol = weapon(m,true), dot = reticle();
  rifle.rest = V(0,0,-23.52);
  pistol.rest = V(-.57,-8.39,-1.36);
  const left = glove(m), right = glove(m,true), sleeveL = sleeve(m,false), sleeveR = sleeve(m,true);
  const effects = discharge(view,m), kit = new T.Group();
  kit.add(rifle.root, pistol.root, left.hand, right.hand);
  view.add(kit,dot,sleeveL.root,sleeveR.root);
  const inverse = new T.Quaternion(), step = V();
  let active = rifle, target = rifle, change = 1, kickAge = 1, kickSide = 0;
  let walk = 0, lagX = 0, lagY = 0;

  function equip(name) {
    const next = name === 'pistol' ? pistol : rifle;
    if (next === target) return;
    target = next;
    change = 0;
  }

  function update({time=0, walked=0, speed=0, sprint=0, slide=0, ads=0, reload=0, yawRate=0, pitchRate=0, ammo=1},dt) {
    change += dt;
    if (change >= .11) active = target;
    rifle.root.visible = active === rifle;
    pistol.root.visible = active === pistol;
    const small = active.pistol;
    const lowering = smoothstep(change,0,.11)*(1-smoothstep(change,.11,.27));
    const raised = rollOut(reload)[0];
    // Let the eye settle behind the hood just before focus completes.
    const aim = smoothstep(ads,0,.91)*(1-clamp(raised,0,1))*(1-lowering);
    const run = sprint*(1-aim)*(1-clamp(raised,0,1));
    const loose = 1-aim;
    const beat = walked*2.85, breath = Math.sin(time*1.53);
    walk = lerp(walk, clamp(speed/3.6,0,1), 1-Math.exp(-dt*11));
    lagX = lerp(lagX, clamp(yawRate,-5,5), 1-Math.exp(-dt*12));
    lagY = lerp(lagY, clamp(pitchRate,-4,4), 1-Math.exp(-dt*12));
    step.set(Math.sin(beat)*walk, Math.sin(2*beat-.24)*walk, Math.cos(beat*2)*walk);
    const pulse = kickAge*(small ? 20 : 32);
    const kick = Math.sin(pulse+.58)*Math.exp(-pulse*.61);
    const cycle = smoothstep(kickAge,0,.022)*(1-smoothstep(kickAge,.026,.084));
    const slam = Math.exp(-Math.abs(reload-.646)*87);
    const aimZ = small ? -36 : -31;
    const drift = (.63+run*1.18)*loose*(1-slide);
    const portrait = 1-smoothstep(camera.aspect,.43,1.05);
    const x = lerp((small ? 9.6 : 13.9) - 5.3*portrait,0,aim);
    const y = lerp((small ? -13.1 : -15.43) - 1.8*portrait,-active.height,aim);
    kit.position.set(
      x + step.x*drift + loose*(.114*breath + .23*lagX) + raised*(small ? -1 : -2.91),
      y + step.y*drift + loose*(.22*breath - .16*lagY) + kick*.72 + raised*(small ? 10 : 11.6) + slam*.81 - 4.21*run - 32*lowering,
      lerp((small ? -40 : -37.5) - 2*portrait,aimZ,aim)+step.z*drift*.5 + kick*(small ? 4.15 : 3.23) + raised*2 + run*3.2);
    kit.rotation.set(
      loose*((small ? .112 : .122) + .008*step.y - lagY*.008) + kick*(small ? .29 : .099)*(1-.7*aim) + raised*(small ? .29 : .17) - .38*lowering - run*.12,
      loose*((small ? .18 : .205) - portrait*.08 + .01*step.x + lagX*.008) + raised*(small ? .23 : .44) + run*.66 + kickSide*kick*.016,
      loose*(.044+.016*step.x+.011*lagX) - raised*.82 + run*.32 + kickSide*kick*.047 - .51*lowering,
      'YXZ');
    // Tuck the stock against the shoulder as the feet come forward. Keep
    // the optic centred and leave the reload hand its usual clearance.
    const tuck = slide*loose*(1-clamp(raised,0,1));
    kit.position.x -= 2.8*tuck;
    kit.position.y += 1.4*tuck;
    kit.rotation.z += .39*tuck;
    right.hand.position.set(0, small ? -8.43 : -8.64, small ? .5 : 6.43);
    right.hand.rotation.x = halfPi-.21;
    right.fingers[0].rotation.z = cycle*.18;
    reloadPose(active,left,reload,cycle,ammo===0);
    kit.updateMatrixWorld();
    sleeveL.follow(left.hand);
    sleeveR.follow(right.hand);
    effects.update(active,dt,aim);
    kickAge += dt;
    eye.aspect = camera.aspect;
    eye.fov = lerp(54,39,aim) + clamp(1.13-eye.aspect,0,.79)*23;
    eye.updateProjectionMatrix();
    dot.visible = aim > .81;
    dot.material.opacity = smoothstep(aim,.81,.94);
    dot.scale.setScalar(.166);
    inverse.copy(camera.quaternion).invert();
    view.environmentRotation.setFromQuaternion(inverse);
  }
  function shoot() {
    kickAge = 0;
    kickSide = Math.random()*2-1;
    effects.shoot(active);
  }
  function reset() {
    change = kickAge = 1;
    walk = lagX = lagY = 0;
    effects.reset();
    update({},0);
  }
  function draw() {
    const {autoClear,info} = renderer, {autoReset} = info;
    renderer.autoClear = info.autoReset = false;
    try {
      renderer.clearDepth();
      renderer.render(view,eye);
    } finally {
      renderer.autoClear = autoClear;
      info.autoReset = autoReset;
    }
  }
  reset();
  return {update, draw, equip, shoot, reset};
}
