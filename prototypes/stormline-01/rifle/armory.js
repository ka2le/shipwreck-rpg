import * as T from 'three';
import {assembly, canvasMap, halfPi, marking} from './finish.js';

const dark = 0x212730, carbon = 0x383e45, steel = 0x78838d, silver = 0xbac2c5;
const black = 0x0b121a, sepia = 0x665847, amber = 0xf48620, brass = 0xe9a256;

function screw({pin}, m, x, y, z, r = .36) {
  const s = Math.sign(x);
  pin(m.rubber, black, x, y, z, r * 1.18, .07);
  pin(m.alloy, steel, x + .055 * s, y, z, r, .12);
  pin(m.parkerized, black, x + .118 * s, y, z, r * .56, .04, 'x', 6);
}

function optic(parent, m, sidearm) {
  // Slightly flared hood, gasket and a shallow reflective coating on the lens.
  const sight = new T.Group();
  parent.add(sight);
  sight.position.set(0, sidearm ? 4.08 : 7.72, sidearm ? .9 : .4);
  if (sidearm) sight.scale.set(.63, .63, .58);
  const a = assembly(sight), {box, pin, profile} = a;
  const arch = (w, h) => [
    [-w+.47, -h], [w-.47, -h], [w, -h+.54], [w, h-.95], [w-.84, h-.14],
    [w-1.42, h], [-w+1.42, h], [-w+.84, h-.14], [-w, h-.95], [-w, -h+.54]
  ];
  profile(m.parkerized, carbon, arch(3.43, 3.09), 2.67, -.24, .12, 'end', arch(2.94, 2.56));
  profile(m.alloy, steel, arch(3.4, 3.05), .13, 1.25, .043, 'end', arch(2.94, 2.57));
  profile(m.rubber, black, arch(3.04, 2.67), 2.84, -.14, .04, 'end', arch(2.79, 2.43));
  profile(m.alloy, sepia, arch(2.91, 2.57), .22, -.9, .022, 'end', arch(2.69, 2.33));
  box(m.parkerized, dark, 0, 3.15, 0, 3.61,.14, 2.57,.055);
  for (let i=0; i<5; i++) box(m.alloy, steel, 0,3.23,.86-.45*i, 3.22,.11,.14,.04);
  const map = canvasMap(256, 256, (c, w, h) => {
    const grad = c.createRadialGradient(w / 2, h / 2, 22, w / 2, h / 2, 153);
    grad.addColorStop(0, '#1dbbf705'); grad.addColorStop(.65, '#199ddd17');
    grad.addColorStop(.87, '#4496ca43'); grad.addColorStop(1, '#a3e6eead');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    const glint = c.createLinearGradient(0, 0, w, .4 * h);
    glint.addColorStop(.18, '#b8f1ff75'); glint.addColorStop(.25, '#77dbff0a');
    glint.addColorStop(.82, '#99f3ff00'); glint.addColorStop(1, '#4595fe44');
    c.fillStyle = glint;
    c.fillRect(0, 0, w, h);
  });
  const lens = new T.Mesh(new T.PlaneGeometry(5.78, 4.92), new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, side: T.DoubleSide
  }));
  lens.position.z = -.72;
  sight.add(lens);
  box(m.parkerized, dark, 0, -3.2, .15, 7.22, 1.36, 5.34, .27);
  box(m.rubber, black, 0, -3.69, -.08, 6.25, .72, 5.81, .14);
  box(m.alloy, steel, 0, -3.92, -.08, 5.82, .35, 5.93, .12);
  for (const s of [-1, 1]) {
    box(m.parkerized, dark, 3.41*s, -.77, -.12, .77, 3.98, 3.67, .22);
    box(m.alloy, carbon, 3.78*s, -.96, .01, .22, 2.63, 2.88, .08);
    pin(m.alloy, steel, 3.98*s, -.91, 0, 1.13, .32);
    pin(m.parkerized, dark, 4.23*s, -.91, 0, .98, .24, 'x', 24);
    pin(m.alloy, black, 4.36*s, -.91, 0, .58, .08, 'x', 8);
    box(m.alloy, steel, 4.41*s, -.91, 0, .04, .18, .9, 0, -.62);
    box(m.alloy, amber, 3.45*s, 1.34, -.3, .19, .23, 2.49);
    pin(m.parkerized, black, 3.12*s, 1.68, 1.29, .145, .09,'z',8);
    pin(m.alloy, steel, 3.12*s, 1.68, 1.35, .078, .04,'z',6);
    box(m.parkerized, dark, 3.18*s, -.42, 1.52, .23, 2.88, .22,.075);
    box(m.alloy, amber, 3.17*s, .48, 1.66, .22, .39, .09,.028);
    for (let i = 0; i < 10; i++) {
      const t = i * Math.PI / 5;
      box(m.alloy, steel, 4.18*s, -.91 + Math.cos(t), Math.sin(t), .32, .04, .09, 0, t);
    }
    pin(m.alloy, steel, 3*s, -3.1, 2.81, .28, .13, 'z');
    pin(m.parkerized, black, 3*s, -3.1, 2.89, .14, .05, 'z', 6);
    box(m.rubber, black, 2.22*s, -3.08, 2.8, .77, .72, .29, .1);
    box(m.parkerized, silver, 2.22*s, -3.08, 2.951, .4, .076, .02);
    if (s > 0) box(m.parkerized, silver, 2.22*s, -3.08, 2.951, .076, .4, .02);
  }
  box(m.rubber, black, 0, -3.1, 2.79, 3.27, .7, .27, .11);
  for (let i = 0; i < 4; i++) box(m.lit, 0xffb44e, -1.21 + i * .29, -3.1, 2.945, .19, .29, .04, 0, 0, 0, -.33);
  marking(sight, .55, -3.1, 2.952, 1.46, .43, 'RX–2', silver, 0);
  a.finish();
  return sight.position.y;
}

function grip(a, m, z, y, pistol) {
  const {box, profile} = a, tilt = -.21;
  box(m.rubber, black, 0, y, z, 3.51, 10.37, 5.19, .8, tilt);
  box(m.parkerized, carbon, 0, y - 4.76, z + 1.03, 3.98, 1, 5.52, .26, tilt);
  for (const s of [-1, 1]) {
    box(m.rubber, carbon, s * 1.55, y, z, .77, 8.6, 3.97, .35, tilt);
    for (let i = -3; i <= 3; i++) box(m.rubber, dark, s * 1.96, y + i, z - i*.23, .14, .33, 3.16, .055, .1);
  }
  const front = z - 7;
  profile(m.parkerized, dark, [[front, y + 6], [front+.15, y+1.33], [front+1, y+1], [z, y+1],
    [z, y+1.44], [front+1.16, y+1.44], [front+.63, y+1.89], [front+.63, y+6]], 1.65);
  box(m.alloy, pistol ? brass : steel, 0, y + 3.28, z - 3.91, .85, 2.97, .57, .15, -.23);
}

function rifle(root, m, action) {
  const a = assembly(root), {box, pin, profile} = a;
  // Skeleton stock, cheek weld and sliding buffer.
  pin(m.alloy, steel, 0, .31, 16.8, 1.66, 14.2, 'z', 24);
  profile(m.parkerized, dark, [[12, 1.53], [31, 1.39], [32, -8], [29, -7.6], [20, -1.4], [12, -1.4]], 4, 0, .22);
  box(m.rubber, black, 0, .9, 21.3, 5.56, 2.71, 16, .52);
  box(m.rubber, carbon, 0, -3.22, 31.7, 5.68, 11.46, 2.35, .59, -.09);
  box(m.alloy, sepia, 0, 0, 12.35, 5.02, 4.83, .74, .34);
  grip(a, m, 6.35, -8.67, false);
  profile(m.parkerized, carbon, [[-13, 1.92], [11, 1.92], [11, -2.54], [8, -4.46], [-2.7, -4.1], [-3.8, -6.73], [-12.7, -6.76]], 4.51, 0, .17);
  box(m.rubber, black, 0, -6.22, -8.42, 5.52, 1.39, 10.11, .26);
  box(m.alloy, steel, 0, -5.93, -8.42, 5.59, .42, 10.06, .13);
  // Upper receiver shrouds sit proud of a dark machined action channel.
  box(m.parkerized, dark, 0, .3, -.75, 5.61, 4.72, 25.31, .55);
  const slide = assembly(action);
  for (const s of [-1, 1]) {
    const side = s * 2.71;
    profile(m.alloy, steel, [[-13.35, .41], [-13, 1.94], [-10.44, 2.47], [7.28, 2.47],
      [10.78, 1.92], [11.83, -.74], [8.44, -.76], [7.1, .41]], .63, side, .11);
    profile(m.parkerized, carbon, [[-13.2, -.22], [-11.21, -.18], [-10.1, -1.63], [7.2, -1.6],
      [8.47, -.98], [10.48, -.98], [8.93, -2.87], [4.71, -3.61], [-11.93, -3.61]], .6, side, .094);
    box(m.rubber, black, side, -.51, -2, .33, 1.91, 16.67, .13);
    slide.box(m.alloy, sepia, 2.85*s, -.53, -4.71, .31, 1.55, 10.51, .12);
    slide.box(m.alloy, silver, 3.02*s, -.18, -5.41, .09, .27, 8.7, .04);
    slide.box(m.parkerized, dark, 3.51*s, -.52, -1.36, 1.73, 1.19, 2.22, .16);
    slide.box(m.alloy, steel, 4.29*s, -.52, -1.26, .47, 1.33, 2.6, .13);
    for (let i = 0; i < 5; i++) slide.box(m.rubber, black, 4.52*s, -.52, -2.05 + i*.39, .05, 1, .12, 0, .26);
    for (const [y,z] of [[1.54, 6.61], [1.32,-11.72], [-2.6, 7.11], [-2.53,-10.65]]) screw(a, m, s*3.13, y, z);
    box(m.alloy, dark, s*3.14, 1.49, 3.02, .16, 1.47, 4.76, .12);
    for (let i = 0; i < 6; i++) box(m.parkerized, black, s*3.24, 1.51, 1.55+i*.59, .11, 1.03, .31, .053, -.35);
    box(m.alloy, amber, s*3.14, 1.44, -9.89, .04, 1.56, .62, 0, -.29);
    box(m.alloy, sepia, s*3.14, 1.44, -9.13, .04, 1.56, .25, 0, -.29);
    pin(m.alloy, steel, 3.07*s, -2.77, 3.69, .76, .39);
    box(m.alloy, amber, s*3.33, -2.95, 4.24, .32, .66, 2.31, .13, .31);
    box(m.parkerized, dark, s*2.7, -4.31, -5.22, .93, 1.3, 2.73, .13);
    for (let i = 0; i < 4; i++) box(m.alloy, steel, s*3.16, -4.3, -6.1+i*.54, .06, .9, .19);
  }
  slide.finish();
  marking(root, -3.142, 1.41, -4.14, 7.87, 1.16, 'KESTREL   MK IV', black);
  marking(root, -3.114, -2.63, -5.08, 6.77, .62, '6.8 × 43    SER. 74281', silver);

  // Exposed fluted barrel and asymmetric vents in the handguard.
  pin(m.alloy, steel, 0, 0, -29.8, 1.24, 34, 'z', 20);
  box(m.parkerized, dark, 0, -.14, -25.86, 4.71, 4.91, 24.7, .71);
  for (const s of [-1, 1]) {
    profile(m.alloy, steel, [[-37.41,.7], [-36.17,1.8], [-14.04,1.8], [-14.04,-1.62], [-36.65,-1.62]], .44, s*2.32, .13);
    for (let i = 0; i < 7; i++) {
      const z = -35.35+i*3.12;
      box(m.parkerized, black, s*2.62, .28, z, .23, 1.92, 1.65, .21, -.43);
      box(m.alloy, dark, s*2.74, .24, z, .14, 1.45, 1.29, .14, -.43);
      box(m.rubber, black, s*1.94, 2.12, z, .75, .41, 1.91, .1);
    }
    box(m.rubber, black, s*2.47, -1.52, -23.2, .73, 1.23, 15, .16);
    screw(a, m, s*2.9, -1.48, -16.7, .31);
  }
  for (const z of [-38.3, -13.49]) {
    box(m.parkerized, carbon, 0, 0, z, 5.83, 5.37, 1.34, .52);
    box(m.alloy, amber, 0, 0, z-.32, 5.93, 5.47, .24, .12);
  }
  box(m.alloy, carbon, 0, 2.53, -13.49, 3.31, .61, 47.31, .17);
  for (let i = 0; i < 31; i++) {
    const z = 9.36-i*1.52;
    if (Math.abs(z) < 3) continue;
    box(m.parkerized, dark, 0, 2.98, z, 3.92, .59, .99, .13);
    box(m.alloy, steel, 0, 3.214, z, 3.7, .14, .9, .04);
  }
  box(m.parkerized, dark, 0, 2.89, 11.59, 5.41, 1.03, 2.49, .24);
  box(m.alloy, carbon, 0, 2.76, 12.81, 4.07,.63,.24,.1);
  for (let i=-3;i<=3;i++) box(m.rubber, black, .48*i,2.76,12.95,.29,.45,.06,.02,0,0,.32);
  for (const s of [-1, 1]) {
    box(m.alloy, steel, s*2.24, 3.39, 11.59, .89, .71, 2.43, .21);
    box(m.lit, 0xffb650, s*2.24, 3.69, 11.59, .18, .14, 1.66);
  }
  for (const [z,r,d,c] of [[-40,1.69,1.89,carbon], [-43.1,1.47,2,steel], [-46.34,1.99,5.75,dark], [-44,2.1,.42,brass], [-48.83,2.06,.53,steel]])
    pin(m.alloy, c, 0, 0, z, r, d, 'z', 20);
  for (let i = 0; i < 4; i++) box(m.rubber, black, 0, 1.83, -45.13-i*.84, 1.54, .43, .42, .07);
  a.finish();
}

function sidearm(root, m, action) {
  const a = assembly(root), slide = assembly(action);
  grip(a, m, .5, -8.42, true);
  a.profile(m.parkerized, carbon, [[-14, -.33], [3.77,-.33], [4.33,-2.14], [1.83,-4.55], [-3,-4.51],
    [-4.62,-2.94], [-12.32,-2.94], [-14.3,-1.97]], 3.72, 0, .2);
  a.box(m.parkerized, black, 0, -2.88, -10.22, 3.02, 1.04, 6.31, .16);
  a.pin(m.alloy, dark, 0, 0, -7, 1.02, 16.67, 'z', 20);
  a.pin(m.alloy, brass, 0, 0, -15.36, 1.24, .68, 'z', 20);
  slide.box(m.alloy, steel, 0, .41, -5.35, 3.92, 2.82, 18.93, .53);
  slide.box(m.parkerized, dark, 0, 1.66, -5.32, 2.97, .44, 18.83, .16);
  slide.box(m.parkerized, carbon, 0, .03, 3.92, 3.61, 2.76, .53, .24);
  slide.pin(m.alloy, steel, 0, .02, 4.18, .83, .13, 'z');
  slide.pin(m.rubber, black, 0, .02, 4.26, .43, .05, 'z', 8);
  slide.pin(m.alloy, sepia, 0, .02, 4.31, .26, .09, 'z', 12);
  slide.pin(m.parkerized, black, 0, .02, 4.36, .12, .02, 'z', 6);
  slide.box(m.parkerized, dark, 0, 1.27, 4.06, 3.85,.61,.41,.13);
  a.box(m.parkerized, dark, 0, -1.69, 4.18, 3.4,1.16,.83,.16);
  a.box(m.alloy, steel, 0, -1.69, 4.56, 2.56,.86,.27,.12);
  for(let i=-2; i<=2; i++) a.box(m.parkerized,dark,i*.38,-1.69,4.71,.23,.55,.09,.04,0,0,.3);
  slide.box(m.alloy, dark, 0, 1.86, -4.74, 2.76, .18, 5.52, .08);
  slide.box(m.alloy, sepia, 0, 1.92, -4.52, 2.48, .24, 4.92, .09);
  for (const s of [-1, 1]) {
    for (const start of [-14.16,-.6]) for (let i = 0; i < 6; i++)
      slide.box(m.parkerized, dark, s*1.96, .39, start + .64 * i, .25, 2.13, .38, .08, -.4);
    slide.box(m.alloy, steel, s*1.36, .07, 4.14,.44,1.82,.21,.08);
    slide.box(m.lit, 0xffb345, s*1.36, 1.28, 4.28,.53,.18,.07,.03);
    for(let i=0;i<4;i++) slide.box(m.parkerized,dark,s*1.36,.74-i*.44,4.26,.39,.2,.11,.05);
    a.box(m.alloy, dark, s*1.88,-1.86,1.24,.57,1.12,3.23,.14);
    screw(a,m,s*2.16,-1.9,.26,.33);
    a.box(m.alloy, amber, s*2.19,-1.96,1.35,.22,.33,1.39,.082,-.25);
    slide.box(m.alloy, amber, s*2, .39, -9.87, .04, 2.05, .43, 0, -.4);
    a.box(m.alloy, steel, s*2.1, -1.92, -2.28, .32, .95, 3.17, .11);
    screw(a, m, s * 2.29, -1.91, -3.17);
  }
  marking(action, -1.968, .4, -5.47, 6.39, 1.29, 'SWIFT   P15', black);
  slide.finish();
  a.finish();
}

function magazine(m, pistol) {
  const group = new T.Group();
  const rounds = new T.Group(), ammo = assembly(rounds);
  group.add(rounds);
  const {box, finish} = assembly(group);
  const width = pistol ? 2.79 : 3.51, depth = pistol ? 3.6 : 6.39, length = pistol ? 10.34 : 14.68;
  box(m.parkerized, carbon, 0, 0, 0, width, length, depth, .44);
  box(m.rubber, black, 0, -length*.5, 0, width+.81, 1.48, depth+.8, .33);
  box(m.alloy, amber, 0, -length*.5+.38, 0, width+.84, .34, depth+.84, .13);
  box(m.alloy, steel, 0, length*.5-.51, 0, width+.19, .95, depth+.18, .21);
  for (const s of [-1, 1]) {
    box(m.alloy, dark, .51*width*s, -.18, .32*depth, .17, length*.81, .72, .09);
    for (let i = 0; i < 4; i++) {
      box(m.rubber, black, .51*width*s, -length*.34 + i*length*.17, -.11*depth, .21, 1.46, .55*depth, .1);
      box(m.alloy, sepia, .535*width*s, -length*.34 + i*length*.17, -.11*depth, .17, .49, .35*depth, .08);
    }
    const h = length*.5 + s*.16;
    ammo.pin(m.alloy, brass, s*.54, h, depth*.11, .52, depth*.62, 'z');
    ammo.pin(m.alloy, sepia, s*.54, h, depth*.42, .55, .14, 'z');
    ammo.add(m.alloy, 0xc07e54, new T.CylinderGeometry(.52,.12,depth*.24,12), s*.54,h,-depth*.32,halfPi);
  }
  finish();
  ammo.finish();
  return {mag:group,rounds};
}

export function weapon(m, pistol) {
  const root = new T.Group(), action = new T.Group(), {mag,rounds} = magazine(m, pistol);
  root.add(action, mag);
  if (pistol) sidearm(root, m, action);
  else rifle(root, m, action);
  const height = optic(pistol ? action : root, m, pistol);
  return {root, action, mag, rounds, height, pistol};
}
