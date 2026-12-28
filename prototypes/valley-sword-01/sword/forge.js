// The old sword in Full world. Dimensions of the fittings below are in mm.
import * as THREE from 'three';

// The same winding stem is recessed in the steel and carries light in the red
// channel of the second texture. Leave its green and blue corrosion maps intact.
export function inlay(steel, sap, random) {
  const ramp = steel.createLinearGradient(0, 0, 128, 0);
  for (const [x, colour] of [[0, '#fffdf1'], [6, '#fbf7f1'], [7, '#c2ced6'], [27, '#e1e9ed'],
    [28, '#718392'], [43, '#a0b0b5'], [46, '#e8e0cb'], [51, '#414f59'], [64, '#202d36']]) {
    ramp.addColorStop(x / 128, colour);
    if (x !== 64) ramp.addColorStop(1 - x / 128, colour);
  }
  steel.fillStyle = ramp;
  steel.fillRect(0, 0, 128, 1024);
  for (let i = 0; i < 1700; i++) {
    steel.fillStyle = i % 2 ? '#f4f4e311' : '#08152010';
    steel.fillRect(random() * 128, random() * 1024, .25 + random(), 15 + random() ** 2 * 180);
  }
  // Fine diagonal whetstone marks across the ground bevels.
  for (let i = 0; i < 310; i++) {
    steel.save();
    steel.translate(i % 2 ? 0 : 128, 1024 * random());
    steel.rotate((i % 2 ? 1 : -1) * (.33 + .3 * random()));
    steel.fillStyle = i % 3 ? '#ffffff38' : '#2524213c';
    steel.fillRect(0, 0, (i % 2 ? 1 : -1) * (5 + 22 * random()), .3 + .8 * random());
    steel.restore();
  }
  const vine = new Path2D(), leaves = new Path2D(), wire = new Path2D();
  vine.moveTo(64, 1018);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? -1 : 1, y = 1018 - i * 62;
    vine.bezierCurveTo(64 - side * 8, y - 25, 64 - side * 7, y - 41, 64, y - 62);
    leaves.moveTo(64, y - 5);
    leaves.quadraticCurveTo(64 + side * 17, y - 18, 64 + side * 25, y - 56);
    leaves.quadraticCurveTo(64 + side * 5, y - 42, 64, y - 5);
    wire.moveTo(64, y - 5);
    wire.lineTo(64 + side * 18, y - 40);
  }
  // A lanceolate bud, with an open lozenge between it and the point.
  leaves.moveTo(64, 274);
  leaves.quadraticCurveTo(44, 250, 64, 204);
  leaves.quadraticCurveTo(84, 250, 64, 274);
  wire.moveTo(64, 274); wire.lineTo(64, 220);
  for (const sign of [-1, 1]) {
    wire.moveTo(64, 197);
    wire.lineTo(64 + sign * 11, 169);
    wire.lineTo(64, 106);
    wire.moveTo(64, 203);
    wire.bezierCurveTo(64 + sign * 41, 265, 64 + sign * 29, 408, 64 + sign * 29, 975);
    wire.lineTo(64 + sign * 14, 1000);
  }
  steel.strokeStyle = '#211e19'; steel.lineWidth = 6; steel.stroke(leaves);
  steel.fillStyle = '#dab271'; steel.fill(leaves);
  steel.strokeStyle = '#ffe1a0'; steel.lineWidth = 4; steel.stroke(vine);
  steel.strokeStyle = '#7b5631'; steel.lineWidth = 2; steel.stroke(wire);
  steel.translate(-1, 0);
  steel.strokeStyle = '#efcd83'; steel.lineWidth = 1.25; steel.stroke(wire);
  sap.globalCompositeOperation = 'lighter';
  sap.shadowColor = '#f00'; sap.shadowBlur = 17;
  sap.fillStyle = sap.strokeStyle = '#f00'; sap.lineWidth = 3.2;
  sap.stroke(vine); sap.fill(leaves);
}

// Cross-guard forged in two swept leaves. A blackened groove divides the
// burnished rims from the broad bronze face. Keep all the facets in one mesh.
export function forge(settings) {
  const sword = new THREE.Group(), pos = [], colours = [];
  const colour = new THREE.Color();
  function quad(a, b, c, d, tint) {
    colour.set(tint);
    for (const v of [a, b, c, a, c, d]) {
      pos.push(...v);
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  // x, lower and upper margins, face depth. A tall central crest runs onto the blade.
  const wing = [
    [0, 87, 181, 18], [9, 91, 157, 17], [17, 94, 143, 16], [27, 98, 131, 13],
    [35, 101, 127, 12], [48, 99, 130, 13], [62, 103, 133, 11], [72, 108, 139, 12],
    [87, 113, 144, 13], [98, 117, 153, 11], [107, 124, 167, 9], [115, 134, 171, 7],
    [121, 148, 175, 5], [126, 170, 182, 3], [130, 187, 187, 0]
  ];
  const gold = 0xe9b864, light = 0xffda86, brown = 0x7d4924, dark = 0x3c271c;
  // The facing profiles double back over the sides to meet on the centre plane.
  const rim = [[0, 0, brown], [0, .66, gold], [.085, 1, light], [.14, 1, brown], [.18, .8, dark],
    [.22, .82, 0x88603a], [.5, 1, 0xba8044], [.78, .82, dark], [.82, .8, brown],
    [.86, 1, gold], [.915, 1, light], [1, .66, brown], [1, 0]];
  for (const side of [-1, 1]) for (const face of [-1, 1]) {
    let prev;
    for (const [x, low, high, depth] of wing) {
      const next = rim.map(([v, z]) => [x * side, low + (high - low) * v, depth * z * face]);
      if (prev) for (let j = 0; j < rim.length - 1; j++) {
        quad(prev[j], next[j], next[j + 1], prev[j + 1], rim[j][2]);
      }
      prev = next;
    }
  }
  // The layers of the bezel overlap the guard. Empty sockets remain recessed.
  sword.beds = settings.map(([x, y, w, h]) => [x, y, x ? .017 : .022, w, h]);
  // Turn the pommel and grip on the same axis. Copper wire follows the seam
  // between overlapping dark hide strips and disappears under both collars.
  function turn(rows, pitch = 0) {
    let prev;
    for (let i = 0; i <= 32; i++) {
      const angle = i * Math.PI / 16;
      const next = rows.map(([y, r]) => {
        const flute = y < -118 && !pitch ? 1 + .067 * Math.cos(8 * angle) : 1;
        return [r * flute * Math.sin(angle), y + pitch * i / 32, r * flute * Math.cos(angle)];
      });
      if (prev) for (let j = 0; j < rows.length - 1; j++) {
        quad(prev[j], next[j], next[j + 1], prev[j + 1], rows[j][2]);
      }
      prev = next;
    }
  }
  turn([[-165, 0, light], [-158, 9, brown], [-155, 9, gold], [-152, 12, brown], [-150, 12, gold],
    [-137, 21, 0xc98e48], [-129, 22, brown], [-121, 20, dark], [-115, 18, gold], [-112, 20, light], [-109, 20, dark],
    [-106, 18, gold], [-103, 18, brown], [-101, 13, dark], [80, 14, brown],
    [82, 19, light], [85, 19, dark], [87, 17, gold], [91, 20, brown], [103, 23, dark], [105, 0]]);
  const wrap = [];
  for (let y = -116; y < 78; y += 14) {
    wrap.push([y, 15, dark], [y + 1, 16, 0xb78452], [y + 2, 16, dark],
      [y + 4, 17, 0x684032], [y + 6, 17, 0x48251e], [y + 12, 16, 0x2a1815]);
  }
  turn(wrap, 14);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.scale(.001, .001, .001);
  g.computeVertexNormals();
  sword.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: .69, roughness: .39, side: THREE.DoubleSide
  })));
  return sword;
}
