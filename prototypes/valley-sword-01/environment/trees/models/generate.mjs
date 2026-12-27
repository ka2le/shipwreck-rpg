/**
 * Copy this file, TreeGen-LICENSE.txt and the recipes into a working directory.
 * Run with Node 24, independently of the game.
 *
 * npm init -y
 * npm install --ignore-scripts three@0.187.0 sharp@0.34.5 @gltf-transform/core@4.2.1 https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.28.0/threejs-tree-gen-2.28.0.tgz
 * node recipe.mjs
 *
 * Source https://github.com/SamG-Coder/ProcThreeTree/tree/v2.28.0
 * TreeGen Studio v2.28.0, 478bc102ddba6151a5f59dba212fcb350ad288f1.
 * Keep the MIT license with the outputs. Each GLB also embeds it, along with
 * the recipe used to generate the original tree and its mesh reduction factor.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { Vector3, Float32BufferAttribute, Uint8BufferAttribute } from 'three';
import sharp from 'sharp';
import { createTree, createMeshLOD } from 'threejs-tree-gen';

const license = await readFile(new URL('TreeGen-LICENSE.txt', import.meta.url), 'utf8');
const common = {
  detail: 'closeup', habit: 'natural', resolution: 1024, barkResolution: 2048,
  branchCards: 'off', cardVariation: 0.13, surfaceRoots: 0.32, organ: 'none',
  irregularity: 0.66, flare: 0.72, trunkNoise: 0.23, trunkNoiseScale: 3.2,
  lichen: 0.33, weathering: 0.64, barkScale: 0.85, barkDevelopment: 1.2, tipRadius: 0.023,
};

// Continue the bottom trunk ring below the nominal soil line on sloping banks.
function rootSkirt(geometry, depth) {
  const { position, normal, uv, color, tangent } = geometry.attributes;
  let ring = 0;
  while (ring < position.count && position.getY(ring) === 0) ring++;
  if (ring < 3 || ring === position.count) throw Error('Missing ground ring. Try skirt: false.');
  const n = position.count;
  const indices = [...geometry.index.array];
  for (let i = 0; i < ring - 1; i++) indices.push(n+i, n+i+1, i+1, n+i, i+1, i);
  for (const attr of [position, normal, uv, color, tangent]) {
    const bottom = attr.array.slice(0, ring * attr.itemSize);
    for (let i = 0; i < ring; i++) {
      if (attr === position) bottom[i * 3 + 1] = -depth;
      if (attr === uv) bottom[i * 2 + 1] -= 0.5;
    }
    attr.array = new Float32Array([...attr.array, ...bottom]);
    attr.count += ring;
  }
  return n + ring < 65535 ? new Uint16Array(indices) : new Uint32Array(indices);
}

// Bake TreeGen's cavity shadows into the sRGB colour texture. Preserve the
// foliage cutouts in an indexed PNG. DataTexture and glTF both
// sample the first image row at v=0, so no vertical flip is required.
async function surface(maps, leaf, barkSize, normalSize) {
  const { data, width, height } = maps.albedo.image;
  const rgba = new Uint8Array(data);
  for (let i = 0; i < rgba.length; i += 4) {
    const gain = (maps.orm.image.data[i] / 255) ** 0.45 * (leaf ? 1.145 : 1.06);
    for (let j = 0; j < 3; j++) rgba[i+j] = Math.min(255, Math.round(data[i+j] * gain));
  }
  const image = bytes => sharp(bytes, { raw: { width, height, channels: 4 } });
  if (leaf) return { albedo: await image(rgba).png({ palette: true, colours: 256 }).toBuffer() };
  return {
    albedo: await image(rgba).removeAlpha().resize(barkSize).jpeg({ quality: 85 }).toBuffer(),
    normal: await image(maps.normal.image.data).removeAlpha().resize(normalSize)
      .jpeg({ quality: 84, chromaSubsampling: '4:4:4' }).toBuffer(),
  };
}

// The two planes of a TreeGen shoot share a pivot, length and wind phase.
// Replace metre-long flat sprays with a succession of shorter overlapping
// sprays. Turn each pair around the stem, retaining the original silhouette
// and the attachment to the reduced branch. Tile 0 is the native single blade.
function dressShoots(geometry, recipe) {
  const { position, normal, color, wind } = geometry.attributes;
  const willow = recipe.species === 'Weeping Willow';
  const p = [], n = [], c = [], w = [], uv = [], indices = [];
  const up = new Vector3(0, 1, 0);
  let seed = recipe.seed;
  const roll = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function quad(start, end, side, width, tint, light, tile, weight, flex, phase) {
    const base = p.length / 3;
    const u = (tile % 2) * 0.5, v = (tile >> 1) * 0.5;
    for (let k = 0; k < 4; k++) {
      const tip = k > 1, right = k % 2;
      const vertex = (tip ? end : start).clone().addScaledVector(side, (right - 0.5) * width);
      p.push(...vertex);
      n.push(...light);
      c.push(...tint.clone().multiplyScalar(tip ? 1.07 : 0.89));
      uv.push(u + (right ? 0.498 : 0.002), v + (tip ? 0.498 : 0.002));
      w.push(Math.round(255 * (tip ? flex : weight)), phase, 0, 0);
    }
    indices.push(base, base+1, base+3, base, base+3, base+2);
  }
  const point = i => new Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < position.count; i += 8) {
    const foot = point(i).lerp(point(i+1), 0.5);
    const tip = point(i+2).lerp(point(i+3), 0.5);
    const length = foot.distanceTo(tip);
    const side = point(i+1).sub(point(i));
    const width = side.length();
    side.normalize();
    const out = foot.clone().setY(0).normalize();
    const bow = willow ? out.clone().multiplyScalar(0.095).addScaledVector(up, 0.046)
      : up.clone().multiplyScalar(0.044);
    bow.addScaledVector(side, 0.075 * (roll() - 0.5)).multiplyScalar(length);
    const onStem = t => foot.clone().lerp(tip, t).addScaledVector(bow, Math.sin(Math.PI * t));
    const parts = Math.max(1, Math.round(length / (willow ? 0.78 : 0.69)));
    const phase = wind.array[i * 4 + 1];
    const twist = (roll() - 0.5) * 1.5;
    const tint = new Vector3().fromBufferAttribute(color, i).multiplyScalar(0.85 + roll() * 0.31);
    for (let j = 0; j < parts; j++) {
      const lo = j / parts, hi = Math.min(1, (j + 1.18) / parts);
      const start = onStem(lo), end = onStem(hi);
      const dir = end.clone().sub(start).normalize();
      const around = side.clone().addScaledVector(dir, -dir.dot(side)).normalize();
      around.applyAxisAngle(dir, twist * j);
      // Let light reach the trunk through more widely spaced inner foliage.
      const planes = (lo < 0.64 && roll() < 0.48) ? 1 : 2;
      for (let k = 0; k < planes; k++) {
        const axis = around.clone().applyAxisAngle(dir, k * 1.57 + (roll() - 0.5) * 0.55);
        const light = new Vector3().fromBufferAttribute(normal, i + k * 4)
          .addScaledVector(out, 0.35).addScaledVector(up, 0.12).normalize();
        const span = width * (willow ? 0.84 - 0.22 * lo : 0.87) * (0.85 + 0.27 * roll());
        quad(start, end, axis, span, tint, light, 1 + Math.floor(roll() * 3), lo, hi, phase);
      }
    }
    if (!willow) continue;
    const leaves = 3 + Math.floor(roll() * 4);
    for (let j = 0; j < leaves; j++) {
      const at = j % 2 ? 0.87 + 0.09 * roll() : (1 + Math.floor(roll() * parts)) / parts - 0.042;
      const stem = onStem(at);
      const axis = out.clone().applyAxisAngle(up, j * 2.4 + twist);
      const end = stem.clone().addScaledVector(axis, 0.1 + 0.08 * roll()).addScaledVector(up, -0.14 - 0.13 * roll());
      const edge = axis.clone().cross(up).applyAxisAngle(end.clone().sub(stem).normalize(), roll() - 0.5);
      const light = axis.clone().addScaledVector(up, 0.6).normalize();
      quad(stem, end, edge, 0.055 + 0.025 * roll(), tint, light, 0, at, Math.min(1, at + 0.12), phase);
    }
  }
  for (const [name, data, size] of [['position',p,3], ['normal',n,3], ['color',c,3], ['uv',uv,2]])
    geometry.setAttribute(name, new Float32BufferAttribute(data, size));
  geometry.setAttribute('wind', new Uint8BufferAttribute(w, 4, true));
  geometry.setIndex(indices);
}

// Keep transparent gutters out of the fragment shader. Each atlas tile has
// different margins. Shift the UVs and the corresponding edge by equal amounts.
function trimAtlas(geometry, image) {
  const size = image.width / 2;
  const margins = Array.from({length: 4}, (_, tile) => {
    const base = (tile % 2 + (tile >> 1) * image.width) * size;
    let left = size, right = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (image.data[(base + x + y * image.width) * 4 + 3] < 16) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    return left > right ? [0, 1] : [Math.max(0, left-3) / size, Math.min(size, right+4) / size];
  });
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 2) {
    if (i + 1 >= position.count || uv.getY(i) !== uv.getY(i+1)) continue;
    const tile = Math.floor(uv.getY(i) * 2) * 2 + Math.floor(uv.getX(i) * 2);
    if (!margins[tile] || uv.getX(i+1) <= uv.getX(i)) continue;
    const [left, right] = margins[tile];
    const a = new Vector3().fromBufferAttribute(position, i);
    const b = new Vector3().fromBufferAttribute(position, i+1);
    const u = uv.getX(i), span = uv.getX(i+1) - u;
    position.setXYZ(i, ...a.clone().lerp(b, left));
    position.setXYZ(i+1, ...a.lerp(b, right));
    uv.setX(i, u + left * span);
    uv.setX(i+1, u + right * span);
  }
}

// Transform the reduced geometry in place, before extending the first ring.
// Set dress or trim to false for other card layouts or custom UVs.
export async function exportTree(output, {
  recipe: overrides, lod = 0.1, transform, wood = true, leaves = true, skirt = true,
  barkSize = 1536, normalSize = 1024, dress, trim = true, maxTriangles = Infinity,
}) {
  if (!overrides?.species || !Number.isInteger(overrides.seed)) throw Error('Set recipe.species and integer seed.');
  const recipe = { ...common, ...overrides };
  const full = createTree(recipe);
  let model;
  try {
    if (full.recipe.species !== recipe.species) throw Error('TreeGen substituted ' + full.recipe.species + ' for ' + recipe.species);
    const crown = full.children[1].geometry;
    crown.userData.anchorShoots = true;
    model = createMeshLOD(full, lod);
    if (leaves) {
      const foliage = model.children[1].geometry;
      const quads = foliage.attributes.position.count === 4 * model.stats.leaves;
      if (dress ?? (quads && crown.userData.branchCards === 'crossed')) {
        if (!quads || model.stats.leaves % 2) throw Error('Dressing requires pairs of quads.');
        dressShoots(foliage, recipe);
      }
      if (trim && quads) trimAtlas(foliage, model.maps.leaf.albedo.image);
    }
    await transform?.(model, recipe);
    return await encode(output, model, recipe, { lod, wood, leaves, skirt, barkSize, normalSize, maxTriangles });
  } finally {
    model?.dispose();
    full.dispose();
  }
}

async function encode(output, model, recipe, { lod, wood, leaves, skirt, barkSize, normalSize, maxTriangles }) {
  const doc = new Document();
  const scene = doc.createScene(recipe.species);
  const buffer = doc.createBuffer();
  doc.getRoot().setDefaultScene(scene).setExtras({ source: 'TreeGen Studio v2.28.0', license, recipe, lod });
  const stream = (type, array, normalized = false) => doc.createAccessor()
    .setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const texture = (bytes, type = 'jpeg') => doc.createTexture().setMimeType('image/' + type).setImage(bytes);
  let triangles = 0;
  for (const [part, { geometry }] of model.children.entries()) {
    const leaf = part === 1;
    if (leaf ? !leaves : !wood) continue;
    const name = leaf ? 'Leaves' : 'Bark';
    if (!geometry.index?.count) throw Error(name + ' geometry is empty.');
    const { albedo, normal } = await surface(model.maps[leaf ? 'leaf' : 'bark'], leaf, barkSize, normalSize);
    const mat = doc.createMaterial(name).setMetallicFactor(0).setDoubleSided(true)
      .setBaseColorTexture(texture(albedo, leaf ? 'png' : 'jpeg'));
    if (leaf) mat.setRoughnessFactor(0.82).setAlphaMode('MASK').setAlphaCutoff(0.36);
    else mat.setRoughnessFactor(0.91).setNormalTexture(texture(normal)).setNormalScale(0.9);

    if (!leaf) geometry.computeTangents();
    const indices = leaf || !skirt ? geometry.index.array : rootSkirt(geometry, skirt === true ? .55 : skirt);
    triangles += indices.length / 3;
    const a = geometry.attributes;
    const color = Uint8Array.from(a.color.array, c => Math.round(Math.min(1, Math.max(0, c / (leaf ? 1.34 : 1.12))) * 255));
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(stream('SCALAR', indices))
      .setAttribute('POSITION', stream('VEC3', a.position.array))
      .setAttribute('NORMAL', stream('VEC3', a.normal.array))
      .setAttribute('COLOR_0', stream('VEC3', color, true))
      .setAttribute('TEXCOORD_0', stream('VEC2', a.uv.array));
    if (!leaf) prim.setAttribute('TANGENT', stream('VEC4', a.tangent.array));
    if (leaf) {
      // Retain TreeGen's normalized base-to-tip weight and per-shoot phase.
      const wind = a.wind.array.filter((_, i) => i % 4 < 2);
      prim.setAttribute('TEXCOORD_1', stream('VEC2', wind, true));
    }
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  }
  if (!triangles || triangles > maxTriangles) throw Error(triangles + ' triangles outside budget for ' + output);
  const bytes = await new NodeIO().writeBinary(doc);
  await writeFile(output, bytes);
  console.log(String(output), triangles, 'triangles,', bytes.length, 'bytes');
  return { triangles, bytes: bytes.length };
}
