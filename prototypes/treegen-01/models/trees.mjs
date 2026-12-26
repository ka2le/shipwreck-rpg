/**
 * Copy this file and TreeGen-LICENSE.txt into an empty working directory.
 * Run with Node 24, independently of the game.
 *
 * npm init -y
 * npm install --ignore-scripts three@0.187.0 sharp@0.34.5 @gltf-transform/core@4.2.1 https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.28.0/threejs-tree-gen-2.28.0.tgz
 * node trees.mjs
 *
 * Source https://github.com/SamG-Coder/ProcThreeTree/tree/v2.28.0
 * TreeGen Studio v2.28.0, 478bc102ddba6151a5f59dba212fcb350ad288f1.
 * Keep the MIT license with the outputs. Each GLB also embeds it, along with
 * the recipe used to generate the original tree and its mesh reduction factor.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { createTree, createMeshLOD } from 'threejs-tree-gen';

const license = await readFile(new URL('TreeGen-LICENSE.txt', import.meta.url), 'utf8');
const common = {
  detail: 'balanced', habit: 'natural', resolution: 512, barkResolution: 1024,
  branchCards: 'crossed', cardVariation: 0.13, surfaceRoots: 0.32, organ: 'none',
  irregularity: 0.66, flare: 0.72, trunkNoise: 0.23, trunkNoiseScale: 3.2,
  lichen: 0.33, weathering: 0.64, barkScale: 0.87, tipRadius: 0.023,
};

const trees = [
  ['oak', 0.094, {
    species: 'English Oak', seed: 19, height: 13.2, radius: 0.5,
    branches: 22, forks: 8, start: 0.205, spread: 0.50, lift: 0.51, bend: 0.62,
    leaf: '#486f2e', tips: '#b5c851', bark: '#816951', ridges: 1.23,
    density: 0.86, leafSize: 0.147, cardSplits: 5, cardLeaves: 55, cardFan: 0.99, cardDroop: 0.16,
  }],
  ['ash', 0.14, {
    species: 'White Ash', seed: 120809, height: 16.3, radius: 0.39,
    branches: 21, forks: 9, start: 0.265, spread: 0.36, lift: 0.72, bend: 0.39,
    leaf: '#3e682e', tips: '#a8cf6a', bark: '#8f8067', ridges: 1.09,
    density: 1.35, leafSize: 0.242, cardSplits: 4, cardLeaves: 37, cardFan: 0.88, cardDroop: 0.15,
  }],
  ['willow', 0.13, {
    species: 'Weeping Willow', seed: 137, height: 12.35, radius: 0.48,
    branches: 23, forks: 9, start: 0.235, spread: 0.52, lift: 0.69, bend: 0.48,
    leaf: '#547730', tips: '#c4ce6f', bark: '#796348', ridges: 1.32,
    density: 1.43, leafSize: 0.235, droop: 0.72, cardSplits: 0, cardLeaves: 58,
    cardFan: 0.94, cardDroop: 0.02, cardVariation: 0.13, cardAlignment: 0.11, cardThickness: 0.8,
  }],
];

// Continue the bottom trunk ring below the nominal soil line on sloping banks.
function rootSkirt(geometry) {
  geometry.computeTangents();
  const { position, normal, uv, color, tangent } = geometry.attributes;
  let ring = 0;
  while (position.getY(ring) === 0) ring++;
  const n = position.count;
  const indices = [...geometry.index.array];
  for (let i = 0; i < ring - 1; i++) indices.push(n+i, n+i+1, i+1, n+i, i+1, i);
  for (const attr of [position, normal, uv, color, tangent]) {
    const bottom = attr.array.slice(0, ring * attr.itemSize);
    for (let i = 0; i < ring; i++) {
      if (attr === position) bottom[i * 3 + 1] = -0.55;
      if (attr === uv) bottom[i * 2 + 1] -= 0.5;
    }
    attr.array = new Float32Array([...attr.array, ...bottom]);
    attr.count += ring;
  }
  return new Uint16Array(indices);
}

// Bake TreeGen's cavity shadows into the sRGB colour texture. Preserve the
// foliage cutouts in an indexed PNG. DataTexture and glTF both
// sample the first image row at v=0, so no vertical flip is required.
async function surface(maps, leaf) {
  const { data, width, height } = maps.albedo.image;
  const rgba = new Uint8Array(data);
  for (let i = 0; i < rgba.length; i += 4) {
    const gain = (maps.orm.image.data[i] / 255) ** 0.45 * (leaf ? 1.145 : 1.06);
    for (let j = 0; j < 3; j++) rgba[i+j] = Math.min(255, Math.round(data[i+j] * gain));
  }
  const image = bytes => sharp(bytes, { raw: { width, height, channels: 4 } });
  if (leaf) return { albedo: await image(rgba).png({ palette: true, colours: 256 }).toBuffer() };
  return {
    albedo: await image(rgba).removeAlpha().jpeg({ quality: 87 }).toBuffer(),
    normal: await image(maps.normal.image.data).removeAlpha().resize(768)
      .jpeg({ quality: 86, chromaSubsampling: '4:4:4' }).toBuffer(),
  };
}

async function exportTree(id, lod, overrides) {
  const recipe = { ...common, ...overrides };
  const full = createTree(recipe);
  const model = createMeshLOD(full, lod);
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
    const name = leaf ? 'Leaves' : 'Bark';
    const { albedo, normal } = await surface(model.maps[leaf ? 'leaf' : 'bark'], leaf);
    const mat = doc.createMaterial(name).setMetallicFactor(0).setDoubleSided(true)
      .setBaseColorTexture(texture(albedo, leaf ? 'png' : 'jpeg'));
    if (leaf) mat.setRoughnessFactor(0.82).setAlphaMode('MASK').setAlphaCutoff(0.36);
    else mat.setRoughnessFactor(0.91).setNormalTexture(texture(normal)).setNormalScale(0.9);

    const indices = leaf ? geometry.index.array : rootSkirt(geometry);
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
  const bytes = await new NodeIO().writeBinary(doc);
  await writeFile(new URL(id + '.glb', import.meta.url), bytes);
  console.log(id, triangles, 'triangles,', bytes.length, 'bytes');
  model.dispose();
  full.dispose();
}

for (const [id, lod, overrides] of trees) await exportTree(id, lod, overrides);
