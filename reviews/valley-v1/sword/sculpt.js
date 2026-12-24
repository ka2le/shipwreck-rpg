// Small sculpting kit: describe a form with soft, blended volumes and get back a
// smooth mesh with shading and paint baked into its vertices. The tree, the
// Rootknife, the glove and the bones are all made with it.
import * as THREE from 'three';

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

export class Sculpt {
  constructor() { this.parts = []; }

  // fn(x, y, z) is a distance. `soft` is how far it melts into its neighbours.
  add(fn, box, color = '#fff', soft = .05, cut = false) {
    this.parts.push({fn, box, color: new THREE.Color(color), soft, cut});
    return this;
  }
  // A tapering limb between two points.
  limb(a, b, ra, rb = ra, color, soft) {
    const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, l = dx * dx + dy * dy + dz * dz || 1e-9, r = Math.max(ra, rb);
    return this.add((x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az, t = clamp01((px * dx + py * dy + pz * dz) / l);
      const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t;
      return Math.sqrt(qx * qx + qy * qy + qz * qz) - ra - (rb - ra) * t;
    }, [Math.min(ax, b[0]) - r, Math.min(ay, b[1]) - r, Math.min(az, b[2]) - r, Math.max(ax, b[0]) + r, Math.max(ay, b[1]) + r, Math.max(az, b[2]) + r], color, soft);
  }
  // Limbs through a list of [x, y, z, radius].
  chain(points, color, soft) {
    for (let i = 1; i < points.length; i++) this.limb(points[i - 1], points[i], points[i - 1][3], points[i][3], color, soft);
    return this;
  }
  ball(c, r, color, soft, turn, cut = false) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r], m = Math.max(rx, ry, rz);
    const q = turn && new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).invert().elements;
    return this.add((x, y, z) => {
      x -= c[0]; y -= c[1]; z -= c[2];
      if (q) [x, y, z] = [q[0] * x + q[4] * y + q[8] * z, q[1] * x + q[5] * y + q[9] * z, q[2] * x + q[6] * y + q[10] * z];
      const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz);
      return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b;
    }, [c[0] - m, c[1] - m, c[2] - m, c[0] + m, c[1] + m, c[2] + m], color, soft, cut);
  }

  field(x, y, z, paint) {
    let d = 1e3;
    for (const p of this.parts) {
      const k = p.soft, b = p.box, reach = p.cut ? -d : d;
      // Skip anything too far away to touch the surface here.
      const ox = Math.max(b[0] - x, 0, x - b[3]), oy = Math.max(b[1] - y, 0, y - b[4]), oz = Math.max(b[2] - z, 0, z - b[5]);
      if (!p.cut && ox * ox + oy * oy + oz * oz > (reach + k) * (reach + k) && reach + k > 0) continue;
      const v = p.fn(x, y, z);
      if (p.cut) { const h = clamp01(.5 - .5 * (d + v) / k); d = d + (-v - d) * h + k * h * (1 - h); if (paint) paint.lerp(p.color, h * .8); continue; }
      const h = clamp01(.5 + .5 * (d - v) / k);
      if (paint) paint.lerp(p.color, h);
      d = d + (v - d) * h - k * h * (1 - h);
    }
    return this.relief ? d + this.relief(x, y, z, d) : d;
  }

  // cell: detail in metres. paint(color, point, normal, ao) may adjust colours.
  mesh({cell, bounds, paint, occlusion = cell * 5, margin = 0}) {
    const box = bounds || this.bounds(cell * 2 + margin), [x0, y0, z0] = box;
    const nx = Math.ceil((box[3] - x0) / cell) + 1, ny = Math.ceil((box[4] - y0) / cell) + 1, nz = Math.ceil((box[5] - z0) / cell) + 1;
    const grid = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
    const B = 6, half = B * cell * .5, far = half * 1.75 + (this.reliefDepth || 0) + cell * 2;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const mid = this.field(x0 + i * cell + half, y0 + j * cell + half, z0 + k * cell + half), skip = Math.abs(mid) > far;
      for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++)
        grid[at(a, b, c)] = skip ? mid : this.field(x0 + a * cell, y0 + b * cell, z0 + c * cell);
    }
    const position = [], index = [], slot = new Int32Array(nx * ny * nz).fill(-1);
    const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) { v[c] = grid[at(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; if (v[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of edges) if ((v[a] < 0) !== (v[b] < 0)) {
        const t = v[a] / (v[a] - v[b]), p = corner[a], q = corner[b];
        x += p[0] + (q[0] - p[0]) * t; y += p[1] + (q[1] - p[1]) * t; z += p[2] + (q[2] - p[2]) * t; n++;
      }
      slot[at(i, j, k)] = position.length / 3;
      position.push(x0 + (i + x / n) * cell, y0 + (j + y / n) * cell, z0 + (k + z / n) * cell);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = grid[at(i, j, k)] < 0;
      if (o !== grid[at(i + 1, j, k)] < 0) quad(slot[at(i, j - 1, k - 1)], slot[at(i, j, k - 1)], slot[at(i, j, k)], slot[at(i, j - 1, k)], !o);
      if (o !== grid[at(i, j + 1, k)] < 0) quad(slot[at(i - 1, j, k - 1)], slot[at(i - 1, j, k)], slot[at(i, j, k)], slot[at(i, j, k - 1)], !o);
      if (o !== grid[at(i, j, k + 1)] < 0) quad(slot[at(i - 1, j - 1, k)], slot[at(i, j - 1, k)], slot[at(i, j, k)], slot[at(i - 1, j, k)], !o);
    }
    const count = position.length / 3, normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
    const c = new THREE.Color(), p = new THREE.Vector3(), n = new THREE.Vector3(), e = cell * .6;
    for (let i = 0; i < count; i++) {
      p.fromArray(position, i * 3);
      n.set(this.field(p.x + e, p.y, p.z) - this.field(p.x - e, p.y, p.z), this.field(p.x, p.y + e, p.z) - this.field(p.x, p.y - e, p.z), this.field(p.x, p.y, p.z + e) - this.field(p.x, p.y, p.z - e)).normalize();
      c.set(1, 1, 1);
      this.field(p.x, p.y, p.z, c);
      let open = 0;
      for (const s of [.35, .7, 1]) { const h = occlusion * s; open += clamp01(this.field(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h) / h); }
      const ao = .3 + .7 * open / 3;
      if (paint) paint(c, p, n, ao);
      c.multiplyScalar(ao);
      n.toArray(normal, i * 3); c.toArray(color, i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setIndex(index);
    return geometry;
  }

  bounds(pad) {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of this.parts) if (!p.cut) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p.box[i]); b[i + 3] = Math.max(b[i + 3], p.box[i + 3]); }
    return b.map((v, i) => v + (i < 3 ? -pad : pad));
  }
}

// Box-mapped detail for sculpted meshes, which have no UVs of their own.
export function triplanar(material, {map, normalMap, scale = 1, strength = 1, gain = 2, local = true}) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, {tpMap: {value: map}, tpNormal: {value: normalMap}, tpScale: {value: scale}, tpStrength: {value: strength}, tpGain: {value: gain}});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTpN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${local ? 'vTp = position; vTpN = normal;' : 'vTp = (modelMatrix * vec4(position, 1.)).xyz; vTpN = mat3(modelMatrix) * normal;'}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTp; varying vec3 vTpN; uniform sampler2D tpMap, tpNormal; uniform float tpScale, tpStrength, tpGain;
      vec3 tpW; vec3 tpBlend(sampler2D t) { return texture2D(t, vTp.zy * tpScale).rgb * tpW.x + texture2D(t, vTp.xz * tpScale).rgb * tpW.y + texture2D(t, vTp.xy * tpScale).rgb * tpW.z; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        tpW = pow(abs(normalize(vTpN)), vec3(5.)); tpW /= tpW.x + tpW.y + tpW.z;
        diffuseColor.rgb *= mix(vec3(1.), tpBlend(tpMap) * tpGain, .75);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 tpn = tpBlend(tpNormal) * 2. - 1.;
        normal = normalize(normal + (viewMatrix * vec4(tpn.x, tpn.y, 0., 0.)).xyz * tpStrength);`);
  };
  material.customProgramCacheKey = () => `triplanar-${local}-${before || ''}`;
  return material;
}
