// All surfaces are painted at load time: noise tiles on the CPU, leaves with Canvas2D.
// Packed tiles store R = tone, G/B = tangent normal, A = height, so one fetch feeds a whole layer.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, Rand } from './util.js';

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
const css = (c, f = 1, a = 1) => `rgba(${Math.min(255, c[0] * f) | 0},${Math.min(255, c[1] * f) | 0},${Math.min(255, c[2] * f) | 0},${a})`;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function dataTex(data, w, h, { srgb = false, repeat = true, aniso = 1 } = {}) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function pack(w, h, H, L, k) {
  const d = new Uint8Array(w * h * 4), mx = w - 1, my = h - 1;
  for (let y = 0; y < h; y++) {
    const r = y * w, up = ((y - 1) & my) * w, dn = ((y + 1) & my) * w;
    for (let x = 0; x < w; x++) {
      const nx = (H[r + ((x - 1) & mx)] - H[r + ((x + 1) & mx)]) * k, ny = (H[up + x] - H[dn + x]) * k;
      const m = 127 / Math.sqrt(nx * nx + ny * ny + 1), i = (r + x) * 4;
      d[i] = clamp(L[r + x], 0, 1) * 255; d[i + 1] = nx * m + 128; d[i + 2] = ny * m + 128; d[i + 3] = clamp(H[r + x], 0, 1) * 255;
    }
  }
  return d;
}

// Interlacing vertical plates split by deep fissures, with fibres and cross-cracks.
function barkTile(N, w, h, aniso) {
  const H = new Float32Array(w * h), L = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const wx = N.tile(u * 3, v * 4, 3, 4) * 0.5 + N.tile(u * 6 + 2.3, v * 9, 6, 9) * 0.2;
      const a = Math.abs(N.tile(u * 8 + wx * 1.1, v * 3 + 0.4, 8, 3)), b = Math.abs(N.tile(u * 17 + wx * 1.6, v * 7 + 1.7, 17, 7));
      const fib = N.tile(u * 70 + wx * 5, v * 11, 70, 11), crack = N.tile(u * 14 + 5.1, v * 34, 14, 34);
      const plate = smooth(0.015, 0.24, a), sub = smooth(0, 0.2, b);
      const e = 0.07 + plate * (0.42 + 0.27 * sub + 0.13 * fib + 0.11 * crack) + 0.05 * fib;
      H[y * w + x] = clamp(e, 0, 1);
      L[y * w + x] = clamp(0.1 + e * 0.86 + fib * 0.13 + crack * 0.08, 0, 1);
    }
  }
  return dataTex(pack(w, h, H, L, 5.5 * (w / 512)), w, h, { aniso });
}

// Cushions of moss: thousands of overlapping domes prickled with fine tips.
function mossTile(N, R, s, aniso) {
  const H = new Float32Array(s * s), L = new Float32Array(s * s), m = s - 1;
  for (let k = 0; k < 760; k++) {
    const cx = R() * s, cy = R() * s, rad = s * R.range(0.014, 0.05), top = R.range(0.4, 1), r2 = rad * rad;
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      const d = ((x - cx) * (x - cx) + (y - cy) * (y - cy)) / r2;
      if (d < 1) { const i = (y & m) * s + (x & m), e = top * Math.sqrt(1 - d); if (e > H[i]) H[i] = e; }
    }
  }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s, i = y * s + x;
    const tip = N.tile(u * 96, v * 96, 96, 96), mid = N.tile(u * 37, v * 37, 37, 37), big = N.tile(u * 5, v * 5, 5, 5);
    const h = 0.1 + H[i] * 0.66 + tip * 0.15 + mid * 0.1;
    H[i] = clamp(h, 0, 1);
    L[i] = clamp(0.06 + h * 0.72 + tip * 0.24 + big * 0.12, 0, 1);
  }
  return dataTex(pack(s, s, H, L, 3.4 * (s / 512)), s, s, { aniso });
}

function earthTile(N, R, s, aniso) {
  const H = new Float32Array(s * s), L = new Float32Array(s * s), m = s - 1;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s, f = N.tfbm(u, v, 5, 5), g = N.tile(u * 80, v * 80, 80, 80);
    H[y * s + x] = clamp(0.38 + f * 0.6 + g * 0.05, 0, 1);
    L[y * s + x] = clamp(0.3 + f * 0.55 + g * 0.17, 0, 1);
  }
  for (let k = 0; k < 300; k++) { // half-buried gravel
    const cx = R() * s, cy = R() * s, a = s * Math.pow(R(), 2.4) * 0.036 + s * 0.005, q = R.range(0.6, 1), t = R() * 3.1, tone = R.range(0.35, 0.92);
    const ca = Math.cos(t), sa = Math.sin(t);
    for (let y = Math.floor(cy - a); y <= cy + a; y++) for (let x = Math.floor(cx - a); x <= cx + a; x++) {
      const dx = x - cx, dy = y - cy, p = (dx * ca + dy * sa) / a, o = (dy * ca - dx * sa) / (a * q), d = Math.pow(p * p + o * o, 1.4);
      if (d < 1) { const i = (y & m) * s + (x & m), e = 0.42 + 0.42 * Math.sqrt(1 - d); if (e > H[i]) { H[i] = e; L[i] = lerp(L[i], tone, 0.8); } }
    }
  }
  return dataTex(pack(s, s, H, L, 3.6 * (s / 512)), s, s, { aniso });
}

function rockTile(N, s, aniso) {
  const H = new Float32Array(s * s), L = new Float32Array(s * s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s, w = N.tile(u * 4, v * 4, 4, 4) * 0.6, f = N.tfbm(u, v, 6, 5);
    const c = Math.min(smooth(0, 0.07, Math.abs(N.tile(u * 4 + w, v * 6 - w, 4, 6))), smooth(0, 0.1, Math.abs(N.tile(u * 11 + w, v * 8 + w, 11, 8))) * 0.4 + 0.6);
    const g = N.tile(u * 110, v * 110, 110, 110);
    H[y * s + x] = clamp((0.48 + f * 0.62) * (0.35 + 0.65 * c) + g * 0.03, 0, 1);
    L[y * s + x] = clamp((0.46 + f * 0.6) * (0.45 + 0.55 * c) + g * 0.12, 0, 1);
  }
  return dataTex(pack(s, s, H, L, 4.2 * (s / 512)), s, s, { aniso });
}

function noiseTile(N, s) {
  const d = new Uint8Array(s * s * 4), q = (f) => clamp(0.5 + f * 0.78, 0, 1) * 255;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s, i = (y * s + x) * 4;
    d[i] = q(N.tfbm(u, v, 4, 5)); d[i + 1] = q(N.tfbm(u + 0.37, v + 0.11, 6, 4)); d[i + 2] = q(N.tfbm(u + 0.71, v + 0.53, 5, 4)); d[i + 3] = q(N.tfbm(u, v + 0.29, 16, 3));
  }
  return dataTex(d, s, s);
}

// ---- leaves --------------------------------------------------------------------------------

function leafShape(x, L, W, sk = 0) {
  x.beginPath(); x.moveTo(0, 0);
  x.bezierCurveTo(-W * 0.78, -L * 0.1, -W * 0.6 + sk, -L * 0.62, sk * 0.5, -L);
  x.bezierCurveTo(W * 0.6 + sk, -L * 0.62, W * 0.78, -L * 0.1, 0, 0);
  x.closePath();
}

function drawLeaf(x, L, W, c, R, veins = 0) {
  const sk = R.range(-0.14, 0.14) * W;
  leafShape(x, L, W, sk);
  const g = x.createLinearGradient(-W * 0.5, 0, W * 0.5, 0);
  g.addColorStop(0, css(c, 0.78)); g.addColorStop(0.47, css(c, 0.96)); g.addColorStop(0.53, css(c, 1.13)); g.addColorStop(1, css(c, 0.92));
  x.fillStyle = g; x.fill();
  x.strokeStyle = css(c, 1.4, 0.75); x.lineWidth = Math.max(0.7, L * 0.014);
  x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(sk * 0.3, -L * 0.5, sk * 0.5, -L * 0.96); x.stroke();
  if (!veins) return;
  x.lineWidth = Math.max(0.5, L * 0.007); x.strokeStyle = css(c, 1.26, 0.55);
  for (let i = 0; i < veins; i++) {
    const t = (i + 0.7) / (veins + 1), y = -L * t, ww = W * 0.44 * Math.sin(Math.PI * Math.pow(t * 0.94 + 0.03, 0.72));
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(sk * t * 0.4, y); x.quadraticCurveTo(s * ww * 0.55, y - L * 0.03, s * ww, y - L * 0.1); x.stroke(); }
  }
}

// Bleed leaf colour under transparent texels so mipmaps never pull in black fringes.
function cutout(c, x, base) {
  const w = c.width, h = c.height, [, bx] = canvas(w, h);
  bx.fillStyle = base; bx.fillRect(0, 0, w, h); bx.imageSmoothingEnabled = true;
  for (const s of [32, 8, 2]) {
    const [t, tx] = canvas(w / s, h / s); tx.imageSmoothingEnabled = true; tx.drawImage(c, 0, 0, w / s, h / s);
    for (let k = 0; k < 3; k++) bx.drawImage(t, 0, 0, w, h);
  }
  bx.drawImage(c, 0, 0);
  const A = x.getImageData(0, 0, w, h).data, B = bx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < A.length; i += 4) B[i] = A[i];
  return new Uint8Array(B.buffer);
}

function drawFrond(x, w, h, R, dark, light, pairs) {
  const L = h * 0.955, gap = L / pairs;
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.7) / pairs, y = -h * 0.02 - L * (0.035 + 0.955 * t);
    const len = w * 0.47 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.815)), 0.82) * R.range(0.93, 1.04);
    for (const side of [-1, 1]) {
      const c = mix3(dark, light, clamp(0.25 + t * 0.55 + R.range(-0.22, 0.22), 0, 1));
      x.save(); x.translate(0, y + R.range(-0.12, 0.12) * gap); x.rotate(side * (1.27 - 0.62 * t * t + R.range(-0.04, 0.04)));
      const m = Math.max(4, Math.round(len / (gap * 0.3)));
      for (let j = 0; j < m; j++) {
        const s = (j + 0.6) / m, pl = gap * 0.56 * Math.pow(1 - s * 0.94, 0.62), pw = (len / m) * 0.62;
        for (const q of [-1, 1]) {
          x.fillStyle = css(c, 0.8 + 0.42 * s + R.range(-0.09, 0.09) + (q > 0 ? 0.06 : -0.06));
          x.beginPath(); x.ellipse(q * pl * 0.46, -s * len - pl * 0.17, pl * 0.56, pw, -q * 0.38, 0, TAU); x.fill();
        }
      }
      x.strokeStyle = css(c, 1.36, 0.85); x.lineWidth = Math.max(0.6, w * 0.0045);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -len * 0.97); x.stroke();
      x.restore();
    }
  }
  x.strokeStyle = css([112, 104, 50]); x.lineCap = 'round';
  for (let i = 0; i < 12; i++) { x.lineWidth = Math.max(1, w * 0.021 * (1 - i / 13)); x.beginPath(); x.moveTo(0, -h * 0.002 - (L * i) / 12); x.lineTo(0, -h * 0.004 - (L * (i + 1)) / 12); x.stroke(); }
}

// A flat leafy twig, grown rather than stamped. Leaves that would leave the cell are dropped.
function drawSpray(x, w, h, R, o) {
  const leaves = [], twigs = [];
  const put = (px, py, a, L) => {
    const tx = px + Math.sin(a) * L, ty = py - Math.cos(a) * L;
    if (Math.abs(tx) < w * 0.485 && Math.abs(px) < w * 0.47 && ty > -h * 0.985 && ty < -h * 0.012) leaves.push([px, py, a, L]);
  };
  const twig = (px, py, a, len, lv) => {
    const n = Math.max(3, Math.round(len / o.gap)), st = len / n, bend = R.range(-0.035, 0.035);
    for (let i = 1; i <= n; i++) {
      a += bend + R.range(-0.075, 0.075);
      const nx = px + Math.sin(a) * st, ny = py - Math.cos(a) * st, t = i / n, side = i & 1 ? 1 : -1;
      twigs.push([px, py, nx, ny, o.stem * (lv ? 0.5 : 1) * (1.1 - t)]); px = nx; py = ny;
      if (lv < 1 && t < 0.9 && i > 1) twig(px, py, a + side * R.range(0.62, 0.98), len * R.range(0.4, 0.58) * (1 - t * 0.52), lv + 1);
      if (lv > 0 || t > 0.3) {
        put(px, py, a + side * R.range(0.5, 1.15), o.leaf * R.range(0.72, 1.2) * (1 - 0.25 * t));
        if (R() < o.fill) put(px, py, a - side * R.range(0.5, 1.2), o.leaf * R.range(0.65, 1.1) * (1 - 0.25 * t));
      }
    }
    put(px, py, a, o.leaf * 0.95);
  };
  twig(0, -h * 0.012, R.range(-0.05, 0.05), h * 0.86, 0);
  x.lineCap = 'round';
  for (const t of twigs) { x.strokeStyle = css(o.wood); x.lineWidth = Math.max(1, t[4]); x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(t[2], t[3]); x.stroke(); }
  for (let i = leaves.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
  leaves.forEach((l, i) => {
    const k = i / leaves.length, c = mix3(o.dark, o.light, clamp(k * 0.75 + R.range(-0.2, 0.32), 0, 1));
    if (R() < o.turn) { c[0] *= 1.38; c[1] *= 1.06; c[2] *= 0.7; }
    x.save(); x.translate(l[0], l[1]); x.rotate(l[2]); drawLeaf(x, l[3], l[3] * o.wide * R.range(0.72, 1.08), c, R, l[3] > 23 ? 8 : 0); x.restore();
  });
}

// Atlas cells in eighths: [x, y, w, h]
const CELLS = {
  frondA: [0, 0, 2, 5], frondB: [2, 0, 2, 5], wort: [4, 0, 2, 3], strand: [6, 0, 1, 3], vine: [7, 0, 1, 3],
  leafA: [4, 3, 1, 2], leafB: [5, 3, 1, 2], fall0: [6, 3, 1, 1], fall1: [7, 3, 1, 1], fall2: [6, 4, 1, 1], fall3: [7, 4, 1, 1],
  trefoil: [0, 5, 1, 1], twig: [1, 5, 1, 1], shrubA: [0, 6, 2, 2], shrubB: [2, 6, 2, 2], shrubC: [4, 5, 3, 3],
};
// s: left to right, t: base to tip.
export function cellUV(name, s, t) {
  const c = CELLS[name];
  return [(c[0] + (0.012 + 0.976 * s) * c[2]) / 8, (c[1] + (1 - (0.006 + 0.988 * t)) * c[3]) / 8];
}

function plantAtlas(R, size, aniso) {
  const [c, x] = canvas(size, size), U = size / 8, k = U / 256;
  const cell = (name, fn) => {
    const [cx, cy, cw, ch] = CELLS[name];
    x.save(); x.beginPath(); x.rect(cx * U, cy * U, cw * U, ch * U); x.clip(); x.translate((cx + cw / 2) * U, (cy + ch) * U); fn(cw * U, ch * U); x.restore();
  };
  cell('frondA', (w, h) => drawFrond(x, w, h, R, [44, 74, 28], [116, 146, 58], 31));
  cell('frondB', (w, h) => drawFrond(x, w, h, R, [38, 68, 34], [98, 136, 62], 25));
  cell('wort', (w, h) => {
    const L = h * 0.95, W = w * 0.9, base = [56, 88, 50];
    x.translate(0, -h * 0.01); drawLeaf(x, L, W, base, R, 0);
    for (let i = -4; i <= 4; i++) {
      const e = (i / 4.6) * W * 0.52;
      for (let q = 0; q < 9; q++) { // broken silver between the ribs
        const t0 = 0.1 + q * 0.09 + R() * 0.03, b = Math.sin(Math.PI * Math.pow(t0, 0.75)), xx = (e + W * 0.045) * b;
        x.fillStyle = css([152, 172, 146], 1, R.range(0.1, 0.42)); x.beginPath(); x.ellipse(xx, -L * (t0 + 0.02), W * 0.016 * R.range(0.5, 1.5), L * 0.032 * R.range(0.5, 1.2), -e * 0.0012, 0, TAU); x.fill();
      }
      x.strokeStyle = css(base, i === 0 ? 1.75 : 0.62, 0.8); x.lineWidth = (i === 0 ? 5 : 2) * k;
      x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(e * 1.25, -L * 0.15, e * 1.2, -L * 0.6, 0, -L * 0.97); x.stroke();
    }
  });
  cell('strand', (w, h) => {
    x.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      let px = R.gauss() * w * 0.12, py = 0; const len = h * R.range(0.3, 0.97), n = 22, col = mix3([88, 98, 66], [156, 164, 122], R());
      let a = R.range(-0.12, 0.12); x.strokeStyle = css(col);
      for (let j = 0; j < n; j++) {
        a = a * 0.86 + R.range(-0.17, 0.17); const nx = clamp(px + Math.sin(a) * (len / n), -w * 0.42, w * 0.42), ny = py - Math.cos(a) * (len / n);
        x.lineWidth = lerp(4.6, 1.7, j / n) * k; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny);
        if (R() < 0.4) x.lineTo(nx + R.range(-9, 9) * k, ny + R.range(-12, 4) * k);
        x.stroke(); px = nx; py = ny;
      }
    }
  });
  cell('vine', (w, h) => {
    const pts = []; for (let i = 0; i <= 26; i++) pts.push([Math.sin(i * 0.55) * w * 0.07 + R.range(-3, 3) * k, -(i / 26) * h * 0.95]);
    x.strokeStyle = css([82, 68, 42]); x.lineWidth = 4 * k; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke();
    for (let i = 1; i < 26; i++) for (const s of [-1, 1]) if (R() < 0.8) {
      x.save(); x.translate(pts[i][0], pts[i][1]); x.rotate(s * R.range(0.9, 2.1)); const L = R.range(48, 86) * k * (1 - i / 60);
      drawLeaf(x, L, L * 0.86, mix3([40, 68, 30], [104, 130, 50], R()), R, 3); x.restore();
    }
  });
  const leafR = Rand(9173);
  const single = (name, col, wide) => cell(name, (w, h) => {
    x.strokeStyle = css(col, 0.8); x.lineWidth = 7 * k; x.beginPath(); x.moveTo(0, -h * 0.004); x.lineTo(0, -h * 0.12); x.stroke();
    x.translate(0, -h * 0.075);
    const L=h*.9, W=w*wide;
    drawLeaf(x,L,W,col,R,11);
    // Fine branching veins, weathering and flecks only on the two close-up leaves.
    x.save(); leafShape(x,L,W*.95); x.clip();
    for(let i=0;i<11;i++) for(const side of [-1,1]) {
      const t=(i+.7)/12;
      for(let j=0;j<12;j++) {
        const f=j/12, a=side*W*.44*Math.sin(Math.PI*Math.pow(t*.94+.03,.72));
        const y=-L*(t+f*(.06+.04*f)), b=a*f;
        x.lineWidth=k*leafR.range(.38,1.15);
        x.strokeStyle=css(col,leafR.range(1.06,1.58),.5);
        x.beginPath(); x.moveTo(b,y);
        x.quadraticCurveTo(b+a*.08,y-L*.03,b+a*leafR.range(.04,.21),y-L*.078); x.stroke();
      }
    }
    for(let n=0;n<1250;n++) {
      x.fillStyle=css(leafR()<.09?[187,133,46]:col,leafR.range(.35,1.85),leafR.range(.07,.38));
      x.beginPath(); x.ellipse(leafR.gauss()*W*.55,-leafR()*L,k*leafR.range(.45,3.1),k*leafR.range(.7,4.3),leafR()*TAU,0,TAU); x.fill();
    }
    x.restore();
    leafShape(x,L,W); x.lineWidth=1.5*k; x.strokeStyle=css([182,170,75],1,.51); x.stroke();
  });
  single('leafA', [112, 137, 54], 0.82); single('leafB', [57, 98, 53], 0.76);
  [[146, 104, 50], [118, 62, 34], [158, 134, 66], [92, 82, 44]].forEach((col, i) => cell('fall' + i, (w, h) => {
    x.translate(R.range(-6, 6) * k, -h * 0.05); x.rotate(R.range(-0.1, 0.1)); drawLeaf(x, h * 0.88, w * R.range(0.5, 0.78), col, R, 6);
    for (let q = 0; q < 26; q++) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = css(col, 0.4, 0.4); x.beginPath(); x.arc(R.range(-0.4, 0.4) * w, -R() * h, R.range(1, 9) * k, 0, TAU); x.fill(); }
    x.globalCompositeOperation = 'source-over';
  }));
  cell('trefoil', (w, h) => {
    x.translate(0, -h * 0.5);
    for (let i = 0; i < 3; i++) {
      x.save(); x.rotate((i / 3) * TAU + 0.2); const r = w * 0.44, col = mix3([58, 98, 40], [96, 138, 60], R());
      x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-r * 0.32, -r * 0.3, -r * 0.88, -r * 0.62, -r * 0.42, -r * 0.98); x.quadraticCurveTo(-r * 0.12, -r * 1.06, 0, -r * 0.8);
      x.quadraticCurveTo(r * 0.12, -r * 1.06, r * 0.42, -r * 0.98); x.bezierCurveTo(r * 0.88, -r * 0.62, r * 0.32, -r * 0.3, 0, 0); x.closePath();
      const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, css(col, 1.35)); g.addColorStop(0.35, css(col, 0.8)); g.addColorStop(1, css(col, 1.12)); x.fillStyle = g; x.fill();
      x.strokeStyle = css(col, 1.4, 0.7); x.lineWidth = 2.5 * k; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r * 0.8); x.stroke(); x.restore();
    }
  });
  cell('twig', (w, h) => {
    x.fillStyle = css([84, 68, 48]); x.fillRect(-w, -h, w * 2, h);
    for (let i = 0; i < 90; i++) { x.fillStyle = css([84, 68, 48], R.range(0.6, 1.45), 0.5); x.fillRect(R.range(-0.5, 0.5) * w, -R() * h, R.range(1, 4) * k, R.range(10, 60) * k); }
  });
  const wood = [74, 58, 40];
  cell('shrubA', (w, h) => drawSpray(x, w, h, R, { gap: 34 * k, stem: 7 * k, leaf: 74 * k, wide: 0.4, fill: 0.8, turn: 0.02, dark: [36, 62, 30], light: [100, 132, 56], wood }));
  cell('shrubB', (w, h) => drawSpray(x, w, h, R, { gap: 36 * k, stem: 7 * k, leaf: 65 * k, wide: 0.6, fill: 0.74, turn: 0.13, dark: [43, 61, 32], light: [125, 129, 55], wood }));
  cell('shrubC', (w, h) => drawSpray(x, w, h, R, { gap: 42 * k, stem: 9 * k, leaf: 86 * k, wide: 0.52, fill: 0.75, turn: 0.03, dark: [34, 58, 30], light: [78, 118, 72], wood }));
  const t = dataTex(cutout(c, x, css([66, 92, 42])), size, size, { srgb: true, repeat: false, aniso });
  return t;
}

function sprayAtlas(R, s, aniso) {
  const [c, x] = canvas(s * 2, s), k = s / 1024;
  const opts = [
    { gap: 47 * k, stem: 11 * k, leaf: 104 * k, wide: 0.6, fill: 0.82, turn: 0.04, dark: [38, 62, 24], light: [112, 138, 48], wood: [70, 56, 40] },
    { gap: 43 * k, stem: 10 * k, leaf: 92 * k, wide: 0.5, fill: 0.86, turn: 0.07, dark: [34, 58, 26], light: [100, 130, 50], wood: [66, 54, 40] },
  ];
  opts.forEach((o, i) => { x.save(); x.beginPath(); x.rect(i * s, 0, s, s); x.clip(); x.translate((i + 0.5) * s, s); drawSpray(x, s, s, R, o); x.restore(); });
  return dataTex(cutout(c, x, css([70, 94, 38])), s * 2, s, { srgb: true, repeat: false, aniso });
}

// ---- forest floor --------------------------------------------------------------------------

function litterTiles(R, s, aniso) {
  const [, x] = canvas(s, s), [, hx] = canvas(s, s), k = s / 1024;
  x.fillStyle = 'rgb(50,37,26)'; x.fillRect(0, 0, s, s); hx.fillStyle = 'rgb(38,38,38)'; hx.fillRect(0, 0, s, s);
  for (let i = 0; i < 6500; i++) {
    const px = R() * s, py = R() * s, w = R.range(1, 6) * k, h = R.range(1, 4) * k, f = R.range(0.5, 1.7);
    x.fillStyle = css([60, 44, 31], f, 0.8); x.fillRect(px, py, w, h); const g = (30 + f * 30) | 0; hx.fillStyle = `rgb(${g},${g},${g})`; hx.fillRect(px, py, w, h);
  }
  const stamp = (px, py, a, pad, fn) => {
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      const X = px + ox, Y = py + oy; if (X < -pad || X > s + pad || Y < -pad || Y > s + pad) continue;
      for (const q of [x, hx]) { q.save(); q.translate(X, Y); q.rotate(a); fn(q, q === hx); q.restore(); }
    }
  };
  const pal = [[116, 80, 46], [136, 98, 54], [92, 60, 36], [150, 120, 74], [104, 92, 52], [80, 58, 42], [122, 68, 38], [98, 74, 50]];
  const n = 1250;
  for (let i = 0; i < n; i++) {
    const L = R.range(24, 50) * k, W = L * R.range(0.42, 0.75), col = mix3(R.pick(pal), R.pick(pal), R() * 0.6), f = R.range(0.62, 1.1) * (0.7 + 0.35 * (i / n)), sk = R.range(-0.15, 0.15) * W;
    const z = 60 + 130 * (i / n) + R.range(-14, 14), flip = R.sign() * R.range(14, 40);
    stamp(R() * s, R() * s, R() * TAU, L * 1.1, (q, isH) => {
      if (isH) {
        const g = q.createLinearGradient(-W * 0.5, 0, W * 0.5, 0); const a = (z - flip) | 0, b = (z + flip) | 0, m = (z + 16) | 0;
        g.addColorStop(0, `rgb(${a},${a},${a})`); g.addColorStop(0.5, `rgb(${m},${m},${m})`); g.addColorStop(1, `rgb(${b},${b},${b})`); leafShape(q, L, W, sk); q.fillStyle = g; q.fill();
      } else {
        q.save(); q.translate(1.6 * k, 2.2 * k); leafShape(q, L * 1.03, W * 1.05, sk); q.fillStyle = 'rgba(14,9,6,0.42)'; q.fill(); q.restore();
        leafShape(q, L, W, sk); q.fillStyle = css(col, f); q.fill();
        q.strokeStyle = css(col, f * 1.35, 0.6); q.lineWidth = 1.1 * k; q.beginPath(); q.moveTo(0, 0); q.lineTo(sk * 0.4, -L * 0.94); q.stroke();
      }
    });
    if (i % 9 === 0) { // twigs threaded through the leaves
      const T = R.range(40, 150) * k, lw = R.range(1.6, 5) * k, bend = R.range(-14, 14) * k, tw = R.range(0.6, 1.3);
      stamp(R() * s, R() * s, R() * TAU, T, (q, isH) => {
        q.lineCap = 'round'; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(bend, -T * 0.5, 0, -T); q.lineWidth = lw * 1.7;
        const g = Math.min(250, z + 30) | 0; q.strokeStyle = isH ? `rgb(${(g * 0.8) | 0},${(g * 0.8) | 0},${(g * 0.8) | 0})` : 'rgba(16,11,8,0.5)'; q.stroke();
        q.lineWidth = lw; q.strokeStyle = isH ? `rgb(${g},${g},${g})` : css([100, 80, 58], tw); q.stroke();
      });
    }
  }
  const A = x.getImageData(0, 0, s, s).data, B = hx.getImageData(0, 0, s, s).data, H = new Float32Array(s * s);
  const col = new Uint8Array(s * s * 4);
  for (let i = 0; i < H.length; i++) { H[i] = B[i * 4] / 255; col[i * 4] = A[i * 4]; col[i * 4 + 1] = A[i * 4 + 1]; col[i * 4 + 2] = A[i * 4 + 2]; col[i * 4 + 3] = B[i * 4]; }
  return [dataTex(col, s, s, { srgb: true, aniso }), dataTex(pack(s, s, H, H, 2.6 * (s / 1024)), s, s, { aniso })];
}

// ---- distant trees -------------------------------------------------------------------------

function farAtlas(R, s) { // 4 x 2 cells of s
  const [c, x] = canvas(s * 4, s * 2), k = s / 512;
  const at = (i, fn) => { const cx = i % 4, cy = i >> 2; x.save(); x.beginPath(); x.rect(cx * s, cy * s, s, s); x.clip(); x.translate((cx + 0.5) * s, (cy + 1) * s); fn(); x.restore(); };
  const conifer = (half, ragged) => () => {
    x.strokeStyle = css([52, 42, 34]); x.lineWidth = 7 * k; x.beginPath(); x.moveTo(0, 0); x.lineTo(R.range(-4, 4) * k, -s * 0.93); x.stroke();
    const n = 62;
    for (let i = 0; i < n; i++) {
      const t = 1 - i / n, y = -s * (0.97 - 0.89 * (1 - t) ), hw = s * half * Math.pow(1 - t + 0.02, 0.82) * R.range(1 - ragged, 1 + ragged * 0.5);
      const m = 5 + Math.floor((1 - t) * 13);
      for (let j = 0; j < m; j++) {
        const u = R.range(-1, 1), px = u * hw, py = y + Math.abs(u) * hw * 0.42 + R.range(-3, 3) * k, lit = clamp(0.5 - u * 0.5 + R.range(-0.3, 0.3), 0, 1);
        x.fillStyle = css(mix3([24, 40, 34], [82, 106, 70], lit * lit)); x.beginPath(); x.ellipse(px, py, R.range(9, 19) * k, R.range(3, 6) * k, Math.sign(u) * 0.45, 0, TAU); x.fill();
      }
    }
  };
  const crown = (blobs, dark, light, dab) => {
    for (const [cx, cy, rx, ry] of blobs) for (let i = 0; i < 170; i++) {
      const a = R() * TAU, q = Math.sqrt(R()), px = Math.cos(a) * q, py = Math.sin(a) * q, lit = clamp(0.42 - 0.34 * px - 0.52 * py + R.range(-0.22, 0.22), 0, 1);
      x.fillStyle = css(mix3(dark, light, lit)); x.beginPath(); x.ellipse(cx + px * rx, cy + py * ry, dab * R.range(0.6, 1.4), dab * 0.6, R() * 3, 0, TAU); x.fill();
    }
  };
  const limbs = (h, w, n, reach) => {
    x.strokeStyle = css([58, 48, 40]); x.lineCap = 'round';
    x.fillStyle = css([58, 48, 40]); x.beginPath(); x.moveTo(-w * 2.1, 0); x.quadraticCurveTo(-w * 0.7, -h * 0.16, -w * 0.5, -h * 0.62); x.lineTo(w * 0.5, -h * 0.62); x.quadraticCurveTo(w * 0.7, -h * 0.16, w * 2.1, 0); x.fill();
    for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1, y = -h * R.range(0.36, 0.62); x.lineWidth = w * R.range(0.25, 0.5); x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(d * reach * 0.5, y - h * 0.06, d * reach * R.range(0.6, 1), y - h * R.range(0.12, 0.3)); x.stroke(); }
  };
  const broad = (n, w0, y0, y1, dark, light) => () => {
    limbs(s, 11 * k, 7, w0 * 0.8);
    const b = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), w = w0 * Math.sqrt(1 - Math.pow(t * 0.9, 2)); b.push([R.range(-1, 1) * w * 0.72, -s * lerp(y0, y1, t), s * R.range(0.1, 0.17), s * R.range(0.06, 0.1)]); }
    crown(b, dark, light, 8 * k);
  };
  at(0, conifer(0.2, 0.3)); at(1, conifer(0.26, 0.42)); at(2, conifer(0.15, 0.25));
  at(3, broad(17, s * 0.34, 0.36, 0.86, [28, 42, 26], [100, 116, 58])); at(4, broad(15, s * 0.3, 0.42, 0.87, [30, 44, 32], [92, 112, 66]));
  at(5, () => { // the colossus on the far slope: flat tiers of cloud-like crown
    limbs(s, 24 * k, 12, s * 0.4); const b = [];
    for (let i = 0; i < 34; i++) { const tier = i % 4, y = [0.5, 0.63, 0.76, 0.87][tier], w = [0.355, 0.32, 0.24, 0.12][tier]; b.push([R.range(-1, 1) * w * s, -s * (y + R.range(-0.025, 0.025)), s * R.range(0.07, 0.11), s * R.range(0.03, 0.052)]); }
    crown(b, [34, 48, 40], [112, 126, 82], 6 * k);
  });
  at(6, conifer(0.22, 0.6)); at(7, broad(13, s * 0.25, 0.32, 0.88, [34, 46, 26], [120, 122, 60]));
  return dataTex(cutout(c, x, css([54, 72, 48])), s * 4, s * 2, { srgb: true, repeat: false, aniso: 2 });
}

export function* makeTextures(Q, seed, noise, maxAniso) {
  const a = Math.min(Q.aniso, maxAniso), R = Rand(seed * 31 + 7), t = {};
  t.noise = noiseTile(noise, 256);
  t.bark = barkTile(noise, Q.bark, Q.bark * 2, a); yield 'bark';
  t.moss = mossTile(noise, R, Q.tile, a); t.earth = earthTile(noise, R, Q.tile, a); t.rock = rockTile(noise, Q.tile, a); yield 'ground';
  [t.litter, t.litterN] = litterTiles(R, Q.litter, a); yield 'litter';
  t.plants = plantAtlas(R, Q.plants, Math.min(a, 4)); yield 'plants';
  t.sprays = sprayAtlas(R, Q.spray, Math.min(a, 2)); t.far = farAtlas(R, Q.farCell); yield 'leaves';
  return t;
}
