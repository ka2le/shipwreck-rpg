// A leaf-shaped fey blade with a vine cut into its fuller. In the studies the vine glows with sap, as if the sword had
// never been lost. The Full world's sword has stood in the forest for a lifetime: rust has eaten into it, the vine is
// dark and the five settings in its guard are empty. Every emerald wakes a part of it.
import * as THREE from 'three';
import {Sculpt} from './sculpt.js';
import {EMERALDS} from './gear.js';
import {reveal, seals} from './progression.js';
import {cabochon, gemMaterial} from './gems.js';
import {Rand} from '../../valley-01/util.js';
import {forge, inlay} from './forge.js';

const {lerp} = THREE.MathUtils;
const smoothstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

export const BLADE = {from: .125, to: 1.1};

export function bladeGeometry(forged = false) {
  const pos = [], uv = [], rows = forged ? 72 : 40, p = [];
  for (let i = 0; i <= rows; i++) {
    if (forged) {
      // Narrow throat, leaf swell, long point. The hollow of the fuller
      // runs out into a solid ridge just beyond the last leaf.
      const t = i / rows, y = lerp(BLADE.from, BLADE.to, t);
      const w = (.033 - .006 * smoothstep(.02, .17, t) + .015 * smoothstep(.15, .55, t))
        * (1 - Math.pow(Math.max(0, (t - .55) / .45), 2.45));
      const d = .009 * (1 - .5 * t) * Math.min(1, w / .016);
      const ridge = smoothstep(.73, .9, t);
      const half = [[.2, lerp(.62, 1, ridge)], [.29, 1], [.57, .93], [.9, .32], [1, 0]];
      const right = half.map(([x, z]) => [w * x, y, d * z, .5 + x / 2, t]);
      const left = half.map(([x, z]) => [-w * x, y, d * z, .5 - x / 2, t]).reverse();
      p.push([...left, [0, y, d * lerp(.57, 1.24, ridge), .5, t], ...right]);
      continue;
    }
    const t = i / rows, w = .031 * (1 + .34 * Math.sin(Math.PI * Math.min(1, t * 1.12)) ** 2) * (t > .8 ? Math.sqrt(Math.max(0, 1 - ((t - .8) / .2) ** 1.9)) : 1) + (i === rows ? 0 : .0006);
    const d = .0088 * (1 - t * .45) * Math.min(1, w / .02), f = lerp(d * .38, d, smoothstep(.62, .8, t)), y = lerp(BLADE.from, BLADE.to, t);
    // Edge, bevel, shoulder, fuller, and back again.
    p.push([[-w, 0], [-w * .56, d], [-w * .2, d], [0, f], [w * .2, d], [w * .56, d], [w, 0]].map(([x, z]) => [x, y, z, .5 + x / .09, t]));
  }
  for (const side of [1, -1]) for (let i = 0; i < rows; i++) for (let j = 0; j < p[i].length - 1; j++) {
    const q = [p[i][j], p[i][j + 1], p[i + 1][j + 1], p[i + 1][j]];
    for (const k of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(q[k][0], q[k][1], q[k][2] * side); uv.push(q[k][3], q[k][4]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function engraving(old) {
  // A climbing vine: bright in the glow map, slightly rough in the steel. The old sword's glow map holds the vine
  // in red, how early a spot rusts in green and the grain of the rust in blue.
  const size = old ? 2 : 1;
  const make = () => { const c = document.createElement('canvas'); c.width = 128 * size; c.height = 1024 * size; return c; };
  const glow = make(), g = glow.getContext('2d'), steel = make(), s = steel.getContext('2d');
  for (const ctx of [g, s]) ctx.scale(size, size);
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 1024);
  if (old) {
    const random = Rand(1327);
    corrode(g, random);
    inlay(s, g, random);
  } else studyVine(s, g);
  return [steel, glow].map(c => { const t = new THREE.CanvasTexture(c); if (!old || c === steel) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}

function studyVine(s, g) {
  const ramp = s.createLinearGradient(0, 0, 128, 0);
  ramp.addColorStop(0, '#f7f3ea'); ramp.addColorStop(.3, '#aeb4b4'); ramp.addColorStop(.5, '#7f8688'); ramp.addColorStop(.7, '#b5bab8'); ramp.addColorStop(1, '#f7f3ea');
  s.fillStyle = ramp; s.fillRect(0, 0, 128, 1024);
  for (let i = 0; i < 900; i++) { s.fillStyle = `rgba(${i % 2 ? 255 : 30},${i % 2 ? 250 : 36},${i % 2 ? 235 : 40},.05)`; s.fillRect(Math.random() * 128, Math.random() * 1024, 1, 30 + Math.random() * 90); }
  const x = y => 64 + Math.sin(y * .034) * 5;
  for (const [ctx, stroke, fill] of [[g, '#ffb14a', '#ffcf7a'], [s, '#5c4a34', '#6d5636']]) {
    ctx.strokeStyle = stroke; ctx.fillStyle = fill; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); for (let y = 1010; y > 250; y -= 6) y === 1010 ? ctx.moveTo(x(y), y) : ctx.lineTo(x(y), y); ctx.stroke();
    for (let y = 985, i = 0; y > 270; y -= 46, i++) {
      const o = i % 2 ? 1 : -1, k = .55 + .45 * (y / 1024);
      ctx.save(); ctx.translate(x(y), y); ctx.rotate(o * .75); ctx.scale(k, k);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -14, 0, -31); ctx.quadraticCurveTo(-7, -14, 0, 0); ctx.fill(); ctx.restore();
    }
  }
}

// Rust starts in pits and along the edges, runs in streaks and grows together.
function corrode(g, random) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 520; i++) {
    const edge = i % 3 === 0, x = edge ? (i % 2 ? 128 - random() * 14 : random() * 14) : random() * 128, y = random() * 1024, r = 3 + random() ** 3 * 26, long = 1 + random() * 3.5;
    g.save(); g.translate(x, y); g.scale(1, long);
    const spot = g.createRadialGradient(0, 0, 0, 0, 0, r);
    spot.addColorStop(0, 'rgba(0,110,0,.42)'); spot.addColorStop(.45, 'rgba(0,64,0,.3)'); spot.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = spot; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
  }
  for (let i = 0; i < 9000; i++) { const k = Math.floor(20 + random() * 90); g.fillStyle = `rgba(0,${k >> 1},${k},.5)`; g.fillRect(random() * 128, random() * 1024, 1 + random() * 1.6, 1 + random() * 5); }
  g.globalCompositeOperation = 'source-over';
}

// How the light runs along the vine: SAP colours from the guard to the point.
const SAP = 16;
function awaken(material) {
  const uniforms = {sap: {value: Array.from({length: SAP}, () => new THREE.Color(0, 0, 0))}, polish: {value: 0}, ember: {value: new THREE.Color(0, 0, 0)}};
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    const swap = (chunk, code) => { shader.fragmentShader = shader.fragmentShader.replace('#include <' + chunk + '>', code); };
    swap('common', `#include <common>
      uniform vec3 sap[${SAP}], ember;
      uniform float polish;
      vec3 vine;
      float rust;`);
    swap('map_fragment', `#include <map_fragment>
      vine = texture2D(emissiveMap, vEmissiveMapUv).rgb;
      // Hone from the point back down to the guard. Emptying the sockets
      // can darken the vine, but never brings the rust back.
      float honed = smoothstep(.96, 1.04, vEmissiveMapUv.y + polish * 1.1 - .05);
      float old = .8 * (1. - honed);
      rust = smoothstep(1.02 - old * .8, 1.32 - old * .55, vine.g * 1.25 + vine.b * .75 + .2) * min(1., old * 1.7);
      // Grinding left a clean silver edge. Patina and pits survive in the recesses.
      float edge = smoothstep(.435, .46, abs(vEmissiveMapUv.x - .5));
      rust *= (1. - .94 * edge) * (1. - .72 * vine.r);
      float tarnish = old * (1. - .87 * edge);
      diffuseColor.rgb = mix(diffuseColor.rgb * mix(vec3(1.), vec3(.59, .54, .49) * (.82 + .6 * vine.b), tarnish), mix(vec3(.05, .021, .012), vec3(.3, .105, .034), vine.b * 1.7), rust);`);
    swap('roughnessmap_fragment', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .47, tarnish), .92, rust);');
    swap('metalnessmap_fragment', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .2, rust);');
    swap('emissivemap_fragment', `
      float up = clamp(vEmissiveMapUv.y, 0., .9999) * float(${SAP - 1});
      int low = int(up);
      vec3 flow = mix(sap[low], sap[low + 1], up - float(low));
      float brim = smoothstep(.24, .4, abs(vEmissiveMapUv.x - .5));
      totalEmissiveRadiance = flow * (vine.r * (1. - rust * .5) * .92 + .015) + ember * brim * (.35 + .65 * vine.b) * (1. - rust);
      totalEmissiveRadiance += honed * (edge * .92 + brim * .16) * vec3(.96, 1., 1.);
      diffuseColor.rgb *= 1. - .74 * vine.r;`);
  };
  material.customProgramCacheKey = () => 'woken-blade';
  return uniforms;
}

// Where the emeralds sit on the guard, the first in the middle and the others outwards from it: x, y, width, height.
// How far they stand out follows from the metal under them.
const SETTINGS = [[0, .114, .0225, .028], [.0475, .1145, .0145, .0185], [-.0475, .1145, .0145, .0185], [.0855, .1275, .0125, .0155], [-.0855, .1275, .0125, .0155]];

function hilt() {
  const guard = new Sculpt(), bronze = '#b98a45', dark = '#6e4c22', group = new THREE.Group();
  guard.ball([0, .113, 0], [.03, .024, .02], bronze, .012);
  for (const s of [-1, 1]) {
    guard.chain([[s * .012, .11, 0, .013], [s * .05, .113, 0, .0115], [s * .088, .128, .004, .01], [s * .112, .155, .006, .0065]], bronze, .012);
    guard.ball([s * .078, .121, 0], [.036, .0125, .017], bronze, .01, [0, 0, s * .42]);
    guard.chain([[s * .104, .146, .005, .007], [s * .12, .14, .006, .006], [s * .122, .127, .006, .005]], bronze, .006);
    guard.limb([s * .03, .122, 0], [s * .012, .156, 0], .009, .005, bronze, .008);
  }
  guard.ball([0, -.128, 0], [.0205, .026, .0205], bronze, .01).ball([0, -.153, 0], [.009, .012, .009], bronze, .008).ball([0, -.106, 0], [.018, .008, .018], dark, .006);
  guard.relief = (x, y, z) => y < -.1 ? Math.sin(Math.atan2(x, z) * 8) * .0011 : Math.sin(Math.abs(x) * 260) * .0006;
  // Darken the recessed ring around the amber cabochon and pick out the
  // leaf ridges. Vertex paint survives even on the light renderer.
  function patina(color, p) {
    const r = Math.hypot(p.x, p.y - .113);
    if (r < .017) color.multiplyScalar(.24);
    else if (r < .021) color.multiplyScalar(1.6);
    else if (Math.abs(p.x) > .052) color.multiplyScalar(.91 + .23 * Math.cos((Math.abs(p.x) + p.y) * 295));
  }
  const fittings = new THREE.Mesh(guard.mesh({cell: .004, margin: .008, occlusion: .02, paint: patina}), new THREE.MeshStandardMaterial({vertexColors: true, metalness: .85, roughness: .38}));
  const grip = new Sculpt();
  grip.limb([0, -.11, 0], [0, .1, 0], .0145, .016, '#5a3a24', .01);
  grip.relief = (x, y, z) => Math.sin(y * 420 + Math.atan2(x, z)) * .0014;
  const wrap = new THREE.Mesh(grip.mesh({cell: .005, margin: .008, occlusion: .012}), new THREE.MeshStandardMaterial({vertexColors: true, roughness: .8}));
  group.add(fittings, wrap);
  return group;
}

// The settings on both faces of the guard: a raised collar with four claws round a dark bed.
function settings(beds) {
  const position = [], color = [], normal = [], gold = new THREE.Color('#d8a854'), worn = new THREE.Color('#8a5f28'), bed = new THREE.Color('#283035');
  const quad = (a, b, c, d, tint) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    for (const p of [a, b, c, a, c, d]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); color.push(tint.r, tint.g, tint.b); }
  };
  for (const [x, y, z, w, h] of beds) for (const face of [1, -1]) {
    const ring = (k, out) => Array.from({length: 24}, (_, i) => {
      const a = i / 24 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = 1 / (Math.abs(c) ** 4.5 + Math.abs(s) ** 4.5) ** (1 / 4.5), claw = Math.max(0, Math.cos(4 * a - Math.PI)) ** 6;
      return new THREE.Vector3(x + face * c * q * (w / 2 + k), y + s * q * (h / 2 + k), face * (z + out + claw * .0012));
    });
    const rows = [ring(.0046, -.0085), ring(.0036, .0008), ring(.0018, .0028), ring(-.0002, .0018), ring(-.0008, -.0034)];
    for (let r = 1; r < rows.length; r++) for (let i = 0; i < 24; i++) {
      const j = (i + 1) % 24;
      quad(rows[r - 1][i], rows[r - 1][j], rows[r][j], rows[r][i], r === 4 ? bed : r === 3 ? worn : gold);
    }
    // Four worn ribs converge on the seat, visible until the emerald covers them.
    const middle = new THREE.Vector3(x, y, face * (z - .002)), floor = rows.at(-1);
    for (let i = 0; i < 24; i++) quad(floor[i], floor[(i + 1) % 24], middle, middle, i % 6 === 3 ? worn : bed);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, metalness: .85, roughness: .34}));
}
function gemPair([x, y, z, w, h]) {
  const front = cabochon(w * .97, h * .97, w * .34).translate(x, y, z - .0014), back = front.clone().rotateY(Math.PI).translate(2 * x, 0, 0);
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) g.setAttribute(name, new THREE.Float32BufferAttribute([...front.attributes[name].array, ...back.attributes[name].array], 3));
  return g;
}

// The sword as it always was, with its amber seed.
function kept() {
  const sword = hilt(), [steel, glow] = engraving(false);
  const blade = new THREE.Mesh(bladeGeometry(), new THREE.MeshStandardMaterial({map: steel, metalness: .94, roughness: .24, emissiveMap: glow, emissive: '#ff9a3a', emissiveIntensity: 1.1, envMapIntensity: 1.35}));
  const seed = new THREE.Mesh(new THREE.SphereGeometry(.0125, 18, 12), new THREE.MeshStandardMaterial({color: '#b44106', emissive: '#ff7a0e', emissiveIntensity: .54, roughness: .15}));
  seed.position.set(0, .113, .017); seed.scale.z = .8;
  const back = seed.clone(); back.position.z *= -1;
  sword.add(blade, seed, back);
  blade.name = 'blade';
  return {sword, blade, live(time, heat, heavy) { blade.material.emissiveIntensity = 1.1 + heat * 4 + (heavy ? 1.6 : 0) + Math.sin(time * 2.1) * .12; }};
}

// Opposed roots wind across both faces of each sleeping seat. As its bill
// fills, they curl outwards. The last tendrils withdraw inside the circle.
function roots(sword, seal, colour) {
  const [x,y,z,w,h] = sword.beds[seal.slot];
  const material = new THREE.MeshStandardMaterial({color: colour, emissive: colour, emissiveIntensity: .35, roughness: .66});
  const sides = [-1,1].map(side => {
    const group = new THREE.Group();
    group.position.set(x + side * w * .74, y, 0);
    for (const face of [-1,1]) {
      const points = [[0,-.8,-.007],[-.2,-.55,.002],[-.72,-.3,.005],[-.86,0,.006],
        [-.6,.24,.005],[-.28,.6,.003],[.15,.85,-.006]];
      const curve = new THREE.CatmullRomCurve3(points.map(([a,b,c]) =>
        new THREE.Vector3(a*w*side,b*h*side,face*(z+c))));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve,16,.003,6,false),material));
    }
    sword.add(group);
    return group;
  });
  let k = 0;
  return (gear,dt) => {
    const progress = gear ? reveal(gear,seal) : 0;
    const target = progress === 1 && gear.opened.has(seal.id) ? 1 : progress * .66;
    if (k === target) return;
    k = dt === undefined ? target : Math.min(target, k + dt * .64);
    for (const side of sides) {
      side.visible = k < 1;
      side.scale.x = 1 - k;
      side.rotation.z = -.48 * k;
    }
  };
}

// All jewels use the same five pairs of seats.
function lost() {
  const sword = forge(SETTINGS), [steel, glow] = engraving(true);
  const material = new THREE.MeshStandardMaterial({map: steel, metalness: .94, roughness: .24, emissiveMap: glow, emissive: '#fff', envMapIntensity: 1.35});
  const light = awaken(material), blade = new THREE.Mesh(bladeGeometry(true), material);
  blade.name = 'blade';
  const seats = sword.beds.map(gemPair);
  const covers = seals.map((seal,i) => roots(sword,seal,[0x81b44e,0x71bdef,0xff6531][i]));
  const stones = new Map(EMERALDS.map(e => {
    const mesh = new THREE.Mesh(seats[0], gemMaterial(e));
    mesh.visible = false;
    return [e.id, {mesh, colour: new THREE.Color(e.colour), core: new THREE.Color(e.core), woken: 0, setting: new THREE.Vector3()}];
  }));
  sword.add(blade, settings(sword.beds), ...[...stones.values()].map(s => s.mesh));
  const tint = new THREE.Color();
  const glints = seals.map(seal => {
    const [x,y,z,w,h] = sword.beds[seal.slot];
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1,.086,6,36),
      new THREE.MeshStandardMaterial({color:0x194743,emissive:0x86fff2,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    rim.position.set(x,y,z+.003);
    rim.scale.set(w,h,w);
    const back = rim.clone();
    back.position.z *= -1;
    rim.visible = back.visible = false;
    sword.add(rim,back);
    return (lit,opacity) => {
      rim.visible = back.visible = lit && opacity > 0;
      rim.material.opacity = opacity;
    };
  });
  let pulse = null, blessing, gear, polish = 0;
  return {
    sword, blade, stones,
    bless(ring,ids) {
      if (ring?.locked) blessing = {ring,ids,honing: light.polish.value < gear.edge/8};
    },
    // The hero carries these. Without a moment to show it, the blade simply is as they have left it.
    carry(ids, current, animate = false) {
      gear = current;
      const row = gear?.row ?? [...ids];
      for (const [id,s] of stones) {
        const i = row.indexOf(id);
        s.mesh.visible = i >= 0 && i < seats.length;
        s.woken = +s.mesh.visible;
        if (s.mesh.visible) {
          s.mesh.geometry = seats[i];
          s.setting.fromArray(sword.beds[i]);
        }
      }
      polish = (gear?.edge ?? 0) / 8;
      if (!animate && !blessing?.ring.locked) {
        for (const cover of covers) cover(gear);
        light.polish.value = polish;
      }
      pulse = null;
    },
    // The light of a new stone runs up the vine.
    wake(id) {
      const s = stones.get(id);
      if (!s.mesh.visible) return;
      pulse = {s, t: 0};
    },
    live(time, heat, heavy, dt = 0) {
      const {sap, ember} = light, awake = [...stones.values()].filter(s => s.woken > .01);
      if (blessing && !blessing.ring.locked) {
        blessing = null;
        for (const glint of glints) glint(false,0);
      }
      const p = blessing?.ring.progress ?? 1;
      if (blessing) {
        const shimmer = smoothstep(.015,.13,p) * (1-smoothstep(.23,.44,p));
        glints.forEach((glint,i) => glint(blessing.ids.includes(seals[i].id),shimmer));
      }
      for (const cover of covers) cover(gear,p < .1 ? 0 : dt);
      if (p > .39) light.polish.value = Math.min(polish,light.polish.value + dt * .42);
      if (pulse) {
        pulse.t += dt;
        if (pulse.t > 1.6) pulse = null;
      }
      const n = awake.length, glare = 1 + heat * 2.4 + (heavy ? 1.1 : 0) + Math.sin(time * 2.1) * .1;
      for (let i = 0; i < SAP; i++) {
        const y = i / (SAP - 1), c = sap.value[i].setRGB(0, 0, 0);
        // The colours climb the vine one after another.
        for (let k = 0; k < n; k++) {
          const s = awake[k], at = y * 1.15 - time * .17 - k / n, wave = n > 1 ? Math.max(0, Math.cos(2 * Math.PI * at)) ** n : .84 + .16 * Math.cos(2 * Math.PI * at);
          c.add(tint.copy(s.colour).multiplyScalar(wave * s.woken * glare));
        }
        if (pulse) { const near = Math.max(0, 1 - Math.abs(y + .1 - pulse.t * .95) * 4.5); c.add(tint.copy(pulse.s.core).multiplyScalar(near * near * 7 * Math.max(0, 1 - pulse.t / 1.6))); }
        if (gear?.shield > 0 && gear.has('ward')) c.add(tint.copy(stones.get('ward').core).multiplyScalar(.35 * (1-y)));
        if (gear?.gust >= 2 && gear.has('tailwind')) c.add(tint.copy(stones.get('tailwind').core).multiplyScalar(y*y));
        if (blessing) {
          // A mint glimmer runs from guard to tip and returns in gold.
          const wave = Math.sin(Math.PI*p);
          const glint = Math.max(0,1-Math.abs(y-wave*1.35+.24)*3.2);
          const gold = smoothstep(.54,.77,p);
          c.add(tint.setRGB(.16+gold,1-.38*gold,.87-.79*gold).multiplyScalar(5*glint+.66*wave));
        }
      }
      const flame = stones.get('flame').woken;
      ember.value.setRGB(1, .2, .03).multiplyScalar(flame * (.5 + heat * 1.6 + .18 * Math.sin(time * 5.3) * Math.sin(time * 3.1)));
      if (blessing?.honing) ember.value.add(tint.setRGB(1,.67,.22).multiplyScalar(2.1*smoothstep(.4,.6,p)*(1-smoothstep(.8,.98,p))));
      for (const s of stones.values()) { s.mesh.material.uniforms.lit.value = s.woken * (1 + heat * .4) + (pulse?.s === s ? 2.2 * Math.max(0, 1 - pulse.t / .9) : 0); s.mesh.material.uniforms.time.value = time; }
    }
  };
}
export const makeSword = (old = false) => old ? lost() : kept();
