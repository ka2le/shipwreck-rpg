import { Float32BufferAttribute, Uint8BufferAttribute, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

// Each hand-grown bough of the first wood has a socket at its tip. Keep the
// wood and leaves of this last fork in the same instanced cutout draw.
await exportTree(new URL('./grove.glb', import.meta.url), {
  recipe: {
    species: 'Small-leaved Lime', seed: 151, resolution: 512, barkResolution: 256,
    leaf: '#406b36', tips: '#afce6a', bark: '#795b40', organ: 'none',
    branchCards: 'crossed', cardSplits: 3, cardLeaves: 16, cardFan: .96,
    cardDroop: .12, cardVariation: .17, cardThickness: 1.24,
  },
  lod: .05, wood: false, skirt: false, trim: false, dress: false, maxTriangles: 130,
  transform(model, recipe) {
    // Replace the spare single-leaf tile with a swatch of the same tree's
    // bark. Inset the wood's UVs so distant mips don't sample across tiles.
    for (const map of ['albedo','orm']) {
      const leaf = model.maps.leaf[map].image, bark = model.maps.bark[map].image;
      if (leaf.width !== 512 || bark.width !== 256) throw Error("Unexpected TreeGen map size");
      for (let y = 0; y < 256; y++) {
        const row = y * leaf.width * 4, start = y * bark.width * 4;
        leaf.data.fill(0, row, row + 1024);
        if (y >= 48 && y < 208)
          leaf.data.set(bark.data.subarray(start + 384, start + 640), row + 384);
      }
    }
    const p = [], n = [], c = [], w = [], uv = [], indices = [];
    const up = new Vector3(0, 1, 0);
    let seed = recipe.seed;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    function fork(root, tip, radius, end) {
      const base = p.length / 3;
      const axis = tip.clone().sub(root).normalize();
      const side = axis.clone().cross(new Vector3(0, 0, 1)).normalize();
      for (let j = 0; j < 5; j++) {
        const normal = side.clone().applyAxisAngle(axis, j * Math.PI / 2);
        for (const outer of [false,true]) {
          const point = (outer ? tip : root).clone().addScaledVector(normal, outer ? end : radius);
          if (!root.y && !outer) point.y = 0;
          p.push(...point);
          n.push(...normal);
          c.push(.86, .88, .91);
          uv.push(.207 + .021 * j, outer ? .38 : .12);
          w.push(0, 64, 0, 0);
        }
        const i = base + j * 2;
        if (j) indices.push(i-2, i, i+1, i-2, i+1, i-1);
      }
    }

    // Grow the leading spray, its neighbours and a few rising leaves at
    // different angles. The petiole touches wood even at maximum gust.
    function spray(root, yaw, pitch, length, tilt, folded = false) {
      const base = p.length / 3;
      const radial = new Vector3(Math.cos(yaw), 0, Math.sin(yaw));
      const axis = radial.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
      const side = radial.clone().cross(up).applyAxisAngle(axis, tilt);
      const width = length * (.68 + random() * .16);
      const tile = 1 + Math.floor(random() * 3);
      const phase = Math.round(random() * 255);
      const tone = .77 + random() * .34;
      const flex = .48 + random() * .45;
      const roll = side.clone().cross(axis);
      const rib = folded ? [-1,0,1] : [-1,1];
      for (const tip of [0,1]) for (const s of rib) {
        const point = root.clone().addScaledVector(axis, length * (.971 * tip - .007))
          .addScaledVector(side, width * s * .5)
          .addScaledVector(roll, folded ? -Math.abs(s)*width*.15 : 0);
        const normal = roll.clone().addScaledVector(side, .41 * s)
          .addScaledVector(radial, .48 * tip).addScaledVector(up, .5).normalize();
        const value = tone * (tip ? 1.12 : .74);
        p.push(...point);
        n.push(...normal);
        c.push(value * (tip ? 1.08 : .89), value, value * (tip ? .92 : 1.06));
        uv.push(tile % 2 * .5 + .25 + s * .236, (tile >> 1) * .5 + (tip ? .492 : .006));
        w.push(tip ? Math.round(255 * flex) : 0, phase, 0, 0);
      }
      for (let j = 0; j < rib.length - 1; j++) {
        const a = base + j, b = a + rib.length;
        indices.push(a,a+1,b+1,a,b+1,b);
      }
    }

    const heel = new Vector3(.026,.12,-.031);
    fork(new Vector3(), heel, .029, .023);
    indices.push(0,4,2,0,6,4,1,3,5,1,5,7);
    for (const [yaw, radius, height, reach] of [
      [.23,.435,.352,.654], [2.59,.334,.521,.56], [4.22,.484,.293,.612],
    ]) {
      const bud = new Vector3(Math.cos(yaw) * radius, height, Math.sin(yaw) * radius);
      fork(heel,bud,.018,.006);
      spray(bud,yaw,.22-.17*Math.sin(yaw),reach,random()-.5,true);
      spray(bud,yaw+.97,.32,reach*.87,.63,true);
      spray(bud,yaw-.76,.44+Math.cos(yaw)*.21,reach*.93,-.42,true);
      spray(bud,yaw+.24,.97,reach*.91,-.76);
      spray(heel.clone().lerp(bud,.69),yaw-1.42,.09,reach*.87,.32,true);
      spray(heel.clone().lerp(bud,.44),yaw+1.12,.11+.17*Math.sin(yaw),reach*.92,-.38);
      spray(heel.clone().lerp(bud,.62),yaw+1.6,.88,reach*.93,.04);
    }
    for (let j = 0; j < 5; j++) spray(heel,.97+j*1.25,.73+random()*.68,.55+random()*.17,random()-.5);

    const g = model.children[1].geometry;
    for (const [name,data,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])
      g.setAttribute(name, new Float32BufferAttribute(data,size));
    g.setAttribute('wind', new Uint8BufferAttribute(w,4,true));
    g.setIndex(indices);
  },
});
