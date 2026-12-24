import * as T from 'three';
import { Geo, Rand, smooth, sweep, TAU } from '../../valley-01/util.js';
import { AIR } from '../../valley-01/materials.js';

// Coordinates in each clearing are metres, relative to the centre of its level patch.
// The first two radii cover the contact plane, the last two include the walker's shoulders.
const patches = {
  mole:     { yaw: .44, rise: .39, rx: .7, rz: .68, bounds: [1.12, 1.12] },
  bloom:    { yaw: -.6, rise: .025, rx: .65, rz: .65, bounds: [.88, .88] },
  snails:   { yaw: -.18, rise: .87, rx: 1.13, rz: .77, bounds: [1.71, 1.32] },
  rat:      { yaw: 0, rise: .61, rx: 2.45, rz: 2.45, bounds: [2.95, 2.95] },
  ventback: { yaw: 1, rise: .32, rx: 3.78, rz: 2.65, offset: .23, bounds: [4.23, 3.16] },
};

// Keep the same humid air, mottled rock and granular soil as the surrounding grove.
// Low relief comes from the original packed height and normal textures. A second
// projection follows steep faces, so grain stays visible in the ledge fractures.
function patchMaterial(texture, shared) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, { uGrain: { value: texture } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSurface, vFace;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vSurface = (modelMatrix * vec4(transformed, 1.)).xyz;
        vFace = mat3(modelMatrix) * objectNormal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${AIR}
        varying vec3 vSurface, vFace;
        uniform sampler2D uGrain, uNoise;`)
      .replace('#include <map_fragment>', `
        vec3 n = normalize(vFace);
        vec3 w = pow(abs(n), vec3(4.));
        w /= w.x+w.y+w.z;
        vec3 p = vSurface*1.36;
        vec4 xGrain = texture2D(uGrain, p.zy);
        vec4 yGrain = texture2D(uGrain, p.xz+.31);
        vec4 zGrain = texture2D(uGrain, p.xy+.67);
        vec4 grain = xGrain*w.x + yGrain*w.y + zGrain*w.z;
        vec2 uv = vSurface.xz + vSurface.y*vec2(.71,.95);
        vec3 breakup = texture2D(uNoise,uv*.37).rgb;
        vec4 grit = texture2D(uGrain, uv*3.93+breakup.r*.16);
        diffuseColor.rgb *= (.49+grain.r*.97)*(.57+grit.r)*(.74+grain.a*.48);
        diffuseColor.rgb *= mix(.64,1.16,breakup.g);
      `)
      .replace('#include <normal_fragment_maps>', `
        vec3 relief = w.x*vec3(0.,xGrain.b-.5,xGrain.g-.5) +
                      w.y*vec3(yGrain.g-.5,0.,yGrain.b-.5) +
                      w.z*vec3(zGrain.g-.5,zGrain.b-.5,0.);
        relief.xz += (grit.gb-.5)*.51*w.y;
        normal = normalize(mat3(viewMatrix)*(n+relief*1.79));
      `)
      .replace('#include <tonemapping_fragment>', `
        gl_FragColor.rgb = groveAir(gl_FragColor.rgb, vSurface);
        #include <tonemapping_fragment>`);
  };
  return m;
}

// Contact occlusion in the vertex colours keeps the pads planted without adding
// shadow passes or leaving static silhouettes of moving limbs in the sun map.
function shade(x, z, rx, rz) {
  return Math.exp(-((x/rx)**2 + (z/rz)**2));
}

function soil(x, z, r, mole, coarse, fine, color) {
  const hole = Math.hypot(x*.74, (z+.21)*.8);
  const lip = mole ? shade(hole-.221, 0, .084, 1) * smooth(.09, -.07, z) : 0;
  const mouth = mole ? smooth(.17, .086, hole) : 0;
  const outer = smooth(.93, 1.64, r + .13*coarse);
  const h = lip*(.095+fine*.065) - mouth*.182
    - outer*(mole ? .48 : .12) + outer*.12*fine;
  const shadow = mole ? .48*shade(x-.47, z-.385, .1, .049)
    + .53*shade(x+.18, z-.36, .22, .09) + .36*shade(x, z, .245, .31)
    : .95*shade(x, z, .356, .356);
  color.setHex(mole ? 0x68472e : 0x3e3821)
    .multiplyScalar((1-shadow)*(1-.985*mouth)*(1+.5*coarse+.75*fine+lip*.34)*(1-.67*outer));
  return h;
}

function ledge(x, z, r, key, rise, coarse, fine, color) {
  const ridge = Math.sin(4.7*x-2*z+coarse*2.7+fine*.45);
  const side = smooth(1, 1.24, r);
  const shelf = .45+.04*ridge+.06*fine;
  const seam = smooth(.16, 0, Math.abs(side-shelf));
  const h = -side*(rise+.29) + side*rise*(.25*coarse+.19*fine+.06*ridge);
  const vein = smooth(.92, 1, ridge);
  let shadow = 0;
  if (key === 'ventback') {
    // Rust and pale calcite follow the warm cracks around the nest.
    color.setHex(0x5d5652).lerp(iron, .44*vein+.35*smooth(.0,.48,coarse));
    shadow = .84*shade(x, z, 2.64, 1.16) + .92*shade(x-2, z-1.68, 1.36, .61)
      + .86*shade(x+1.7, z-1, .86, .58) + .75*shade(x-.92, z-1.08, .74, .52);
  } else {
    color.setHex(0x454947);
    const film = smooth(-.1, .3, coarse+.65*fine+(key==='snails' ? .19 : -.06));
    if (key === 'snails') {
      // Narrow paths in the algae end at the grazing fronts.
      const trailA = x < -.42 ? shade(z-.16-.16*Math.sin(x*5+2.6), 0, .09, 1) : 0;
      const trailB = x < .55 ? shade(z+.22+.14*Math.sin(x*6-1.7), 0, .079, 1) : 0;
      color.lerp(algae, film).multiplyScalar(1-.48*(trailA+trailB));
      shadow = 1.12*shade(x+.5, z-.17, .3, .39) + 1.12*shade(x-.52, z+.028, .31, .37);
    } else {
      color.lerp(algae, film*.8);
    }
  }
  color.lerp(calcite, .19*vein*smooth(.1, .42, coarse+.6*fine))
    .multiplyScalar((1-.66*seam)*(1-.84*side)*(1-Math.min(.93, shadow))*(1+.6*coarse+.65*fine));
  return h;
}

const algae = new T.Color(0x465b29), iron = new T.Color(0x965138), calcite = new T.Color(0xe4ddbb);

function surface(key, patch, noise, phone) {
  const earth = key==='mole' || key==='bloom';
  const geo = new Geo({color: 3}), color = new T.Color();
  const rows = phone ? 30 : 52, cols = phone ? 55 : 96;
  const pos = new Float32Array(rows*cols*3), colors = [];
  const { rx, rz, rise, offset=0 } = patch;
  for (let j=0; j<cols; j++) {
    const a = TAU*j/cols, c = Math.cos(a), s = Math.sin(a);
    // Asymmetric, chipped planes beyond a guaranteed flat centre.
    const edge = Math.max(0, .055 + .08*Math.sin(5*a) + .195*noise(4*c+1, 4*s-2));
    const spur = key==='snails' ? .42*Math.max(0,c-s-.65) : .15*Math.max(0,-c-s-.48);
    for (let i=0; i<rows; i++) {
      const t = i/(rows-1), r = earth ? t*1.72 : t*1.27;
      const talus = smooth(.93, 1.27, r);
      const crack = .043*Math.sin(7*a+.5)*Math.sin(22*r) + .035*Math.cos(12*a+18*r);
      const f = r + smooth(.86, 1.19, r)*edge + (earth ?
        talus*(.13+.084*Math.cos(3*a)) : talus*crack+spur*smooth(.65,1.15,r));
      const x = c*rx*f, z = s*rz*f + offset;
      const b = earth ? 4.5 : .98;
      const coarse = noise(b*x-2, b*z+1), fine = noise(6.7*b*x, 6.7*b*z);
      const h = earth ? soil(x,z,r,key==='mole',coarse,fine,color)
        : ledge(x,z,r,key,rise,coarse,fine,color);
      const k = i*cols+j;
      colors[k] = color.toArray();
      pos[k*3] = x; pos[k*3+1] = h; pos[k*3+2] = z;
    }
  }
  geo.surface(rows,cols,pos,true,() => [0,0],(i,j) => [colors[i*cols+j%cols]]);
  // Sample the very same strips for roots, wet growth and loose stones.
  const sample = (a,r) => {
    const i = Math.round(r/(earth ? 1.72 : 1.27)*(rows-1));
    const j = (Math.round(a/TAU*cols)+cols)%cols;
    return new T.Vector3().fromArray(pos, (i*cols+j)*3);
  };
  return { geometry:geo.build(), sample };
}

// Fine roots spread down the loose soil. Damp trailing clumps follow the faces
// of the rocks, out of the flat area used for grazing and gripping the stone.
function fringe(geo,random,sample,dirt) {
  for (let i=0; i<11; i++) {
    const a = i*TAU/11 + random.range(-.21,.21);
    for (let b=0; b<(dirt ? 1 : 7); b++) {
      const az = a+random.range(-.065,.065);
      const width = random.range(.006,dirt ? .029 : .016);
      const root = sample(az, dirt ? .895 : 1.005);
      const rim = sample(az, dirt ? 1.56 : 1.125);
      const length = random.range(.12,.56);
      const sway = random.range(3,10), side = random.range(-.054,.054);
      const points = [];
      for (let k=0; k<=10; k++) {
        const t = k/10;
        const p = root.clone().lerp(rim,dirt ? t : Math.sin(t*1.52));
        const drift = Math.sin(t*sway)*side;
        p.x -= drift*Math.sin(az); p.z += drift*Math.cos(az);
        p.y = dirt ? p.y-.05+.092*Math.sin(Math.PI*t)
          : root.y-.026-.84*length*t*t+.06*Math.sin(Math.PI*t);
        points.push(p);
      }
      const col = dirt ? [.109,.061,.038] : [.061,.092,.018];
      sweep(geo,points,(t,a)=>width*(1-.83*t)*(1+.17*Math.sin(a*3+13*t)),5,
        (t,u)=>[t,u], (t,a)=>[col.map(value=>value*(.84+.4*Math.cos(a)))]);
    }
  }
}

// Angular talus, grit and loose earth ease the transition into the planted banks.
function scatter(key, patch, random, phone, sample) {
  const geo = new Geo({color: 3});
  const dirt = key==='mole', base = new T.Color(dirt ? 0x5e3d25 : 0x555650);
  const shape = new T.DodecahedronGeometry(1).getAttribute('position');
  const { rise, rx, rz, offset=0 } = patch;
  const clusters = Array.from({length:6},()=>random()*TAU);
  for (let k=0; k<(phone ? 48 : 102); k++) {
    const block = !dirt && k<22;
    const a = block ? clusters[k%6]+random.range(-.35,.35) : random()*TAU;
    const r = dirt ? random.range(1.04,1.71) : random.range(1.08,1.37);
    const pebble = dirt && sample(a,r);
    const cx = dirt ? pebble.x : Math.cos(a)*rx*r;
    const cz = dirt ? pebble.z : Math.sin(a)*rz*r+offset;
    const size = dirt ? random.range(.02,.102) : block ? random.range(.34,.71) : random.range(.04,.19);
    const height = block ? rise*random.range(.46,.93) : size*random.range(.45,1.24);
    const cy = dirt ? Math.max(-rise,pebble.y)-height*.19 : -rise;
    const col = base.clone().multiplyScalar(random.range(.45,1.32));
    const phase = random()*TAU, cc = Math.cos(phase), ss = Math.sin(phase);
    const tilt = random.range(-.31,.31);
    for (let j=0; j<shape.count; j++) {
      const x = shape.getX(j), y = shape.getY(j), z = shape.getZ(j);
      const l = size*(.91+.13*Math.cos(7*z+5*x+phase));
      const tint = col.clone().lerp(algae,(dirt || key==='ventback' ? .044 : .18)*(y+1))
        .multiplyScalar(.64+.46*y);
      const v = geo.v(cx+l*(x*cc-z*ss), cy+height*(y+tilt*x),
        cz+l*.72*(x*ss+z*cc), 0,1,0, 0,0,tint.toArray());
      if (j%3===2) geo.tri(v-2,v-1,v);
    }
  }
  if (key!=='ventback' && (dirt || !phone)) fringe(geo,random,sample,dirt);
  const geometry = geo.build();
  geometry.computeVertexNormals();
  return geometry;
}

export function makeHabitats({ scene, habitats, noise, shared, tex, seed, quality, residentPads }) {
  const root = new T.Group(), pads = {}, barriers = [];
  root.name = 'Grove wildlife';
  const random = Rand((seed || 1)^0x69ea3);
  const dirt = patchMaterial(tex.earth, shared), stone = patchMaterial(tex.rock, shared);
  const phone = quality==='phone';
  for (const [key, patch] of Object.entries(patches)) {
    if (residentPads && !residentPads.includes(key)) continue;
    const { x, y, z } = habitats[key], pad = new T.Group();
    pad.name = key;
    pad.position.set(x, y+patch.rise, z);
    pad.rotation.y = patch.yaw;
    pads[key] = pad;
    root.add(pad);

    const material = key==='mole' || key==='bloom' ? dirt : stone;
    const { geometry, sample } = surface(key,patch,noise.n2,phone);
    const skin = new T.Mesh(geometry,material);
    skin.name = key+' ground';
    skin.receiveShadow = skin.castShadow = true;
    pad.add(skin);
    if (key!=='bloom') {
      const grit = new T.Mesh(scatter(key,patch,random,phone,sample),material);
      grit.receiveShadow = true;
      pad.add(grit);
    }
    const c = Math.cos(patch.yaw), s = Math.sin(patch.yaw), [a,b] = patch.bounds;
    barriers.push({x:x+s*(patch.offset||0), z:z+c*(patch.offset||0), c,s,a,b});
  }
  scene.add(root);
  root.updateMatrixWorld(true);

  function constrain(x,z) {
    for (const p of barriers) {
      const dx = x-p.x, dz = z-p.z;
      const u = (p.c*dx-p.s*dz)/p.a, v = (p.s*dx+p.c*dz)/p.b;
      const r2 = u*u+v*v;
      if (r2>=1) continue;
      const r = Math.sqrt(r2);
      x = p.x+(r>1e-5 ? dx/r : p.s*p.b);
      z = p.z+(r>1e-5 ? dz/r : p.c*p.b);
    }
    return {x,z};
  }

  function dispose() {
    scene.remove(root);
    root.traverse(o => o.geometry?.dispose());
    dirt.dispose(); stone.dispose();
  }
  return { pads, constrain, dispose };
}
