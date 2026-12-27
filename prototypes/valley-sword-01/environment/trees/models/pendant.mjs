import { Float32BufferAttribute, Uint8BufferAttribute, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

// Each ancient has its own leaning scaffold, including the low, moving
// forks. This last fan pivots at the end of one of those forks.
await exportTree(new URL('./pendant.glb', import.meta.url), {
  lod: .05, wood: false, skirt: false, trim: false, dress: false, maxTriangles: 130,
  recipe: {
    species: 'Weeping Willow', seed: 275, resolution: 512, barkResolution: 256,
    leaf: '#58712c', tips: '#d2ca5a', bark: '#745239',
    branchCards: 'crossed', cardSplits: 0, cardThickness: 1.38, cardLeaves: 19,
    cardFan: .94, cardDroop: .02, cardVariation: .17, cardAlignment: .11,
  },
  transform(model, recipe) {
    // Use the narrow empty margin of the single blade for twig bark.
    // The entire branch can then be instanced in one foliage pass.
    for (const map of ['albedo', 'orm']) {
      const leaf = model.maps.leaf[map].image, bark = model.maps.bark[map].image;
      for (let y = 32; y < 224; y++) {
        const offset = y * bark.width * 4;
        leaf.data.set(bark.data.subarray(offset, offset + 18*4), y * leaf.width * 4);
      }
      // The tip blade in each willow tile starts a few pixels beyond
      // the leading stem. Continue the petiole across that gutter.
      for (const [x,y,drift] of [[367,188,2],[110,444,2],[381,444,0]]) {
        const base = 4*(x+y*leaf.width);
        for (let i=1; i<=9; i++) {
          const stem = base + 4*(Math.round(i*drift/9)+i*leaf.width);
          for (const dx of [-4,0])
            leaf.data.set(leaf.data.subarray(base,base+4), stem+dx);
        }
      }
    }

    const p = [], n = [], c = [], w = [], uv = [], indices = [];
    const up = new Vector3(0,1,0);
    let seed = recipe.seed;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const direction = yaw => new Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    function twig(end) {
      const axis = end.clone().normalize(), edge = axis.clone().cross(up).normalize();
      const base = p.length / 3;
      for (let i=0; i<3; i++) {
        const normal = edge.clone().applyAxisAngle(axis, i*2*Math.PI/3);
        for (const tip of [0,1]) {
          const point = end.clone().multiplyScalar(tip).addScaledVector(normal, tip ? .005 : .015);
          p.push(...point);
          n.push(...normal);
          c.push(.83,.88,.94);
          uv.push(.009+i*.008, tip ? .413 : .087);
          w.push(0,64,0,0);
        }
        const a = base + 2*i, b = base + 2*((i+1)%3);
        indices.push(a,b,b+1, a,b+1,a+1);
      }
    }

    function plume(start, yaw, pitch, length, roll, single = false) {
      const out = direction(yaw);
      const axis = out.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
      const edge = out.clone().cross(up).applyAxisAngle(axis, roll);
      const width = length * (single ? .235 : .84 + random()*.16);
      const tile = single ? 0 : 1 + Math.floor(random()*3);
      const phase = Math.round(random()*255);
      const tone = .76 + random()*.37;
      const base = p.length / 3;
      for (const tip of [0,1]) for (const side of [-1,1]) {
        const point = start.clone().addScaledVector(axis,length*(tip - (single ? .024 : .006)))
          .addScaledVector(edge,side * width * .5);
        const normal = edge.clone().cross(axis).addScaledVector(up,.59)
          .addScaledVector(edge,side*.54).addScaledVector(out,tip*.39).normalize();
        const value = tone * (tip ? 1.02 : .68);
        p.push(...point);
        n.push(...normal);
        c.push(value*(tip ? 1.05 : .84),value,value*.87);
        uv.push(tile%2*.5 + .25 + side*(single ? .208 : .241), (tile>>1)*.5+(tip ? .498 : .002));
        w.push(tip ? Math.round(246*length) : 0, phase, 0, 0);
      }
      indices.push(base,base+1,base+3, base,base+3,base+2);
    }

    // Stagger the height and reach of each shoulder. The inner sprays see
    // more of the sky, the outer ones fold back down toward the trail.
    for (const [yaw,radius,rise,length] of [
      [.08,.44,.23,.78], [1.32,.52,.135,.74], [2.26,.43,.26,.81],
      [3.63,.465,.14,.7], [5.24,.39,.32,.71],
    ]) {
      const end = direction(yaw).multiplyScalar(radius).setY(rise);
      twig(end);
      const along = t => end.clone().multiplyScalar(t);
      plume(end,yaw+.12,-.61+.26*Math.cos(yaw*3),length,-.24);
      plume(end,yaw+.7,-1.23,length*1.04,.36);
      plume(end,yaw-.83,-.85,length*.93,-.62);
      plume(along(.78),yaw+.91,-.21,length*.87,.37);
      plume(along(.65),yaw-.54,.27,length*.83,-.31);
      plume(along(.29),yaw+.24,.48+.17*Math.sin(yaw*2),length*.84,.03);
      plume(along(.42),yaw+1.66,-.83,length*.79,.39);
      plume(along(.83),yaw-1.6,-1.2,length*.93,-.79);
      plume(end,yaw-.11,-1.44,.27,-.63,true);
      plume(along(.52),yaw-1.02,-1.32,.21,.53,true);
    }
    const g = model.children[1].geometry;
    for (const [name,data,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])
      g.setAttribute(name,new Float32BufferAttribute(data,size));
    g.setAttribute('wind',new Uint8BufferAttribute(w,4,true));
    g.setIndex(indices);
  },
});
