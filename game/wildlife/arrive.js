import { BackSide, DoubleSide, Float32BufferAttribute, FrontSide, Group, MeshDepthMaterial, Sphere } from 'three';

// Direct3D compiles a shader once more where whole numbers meet a shader that reads fractions, and it does so in
// the middle of the first picture with the animal in it. Written as fractions, the bone numbers spare that.
export function plainBones(root) {
  root.traverse(({geometry, isSkinnedMesh}) => {
    const bones = isSkinnedMesh && geometry.attributes.skinIndex;
    if (!bones || bones.array instanceof Float32Array) return;
    const plain = new Float32BufferAttribute(new Float32Array(bones.count*4), 4);
    for (let i = 0; i < bones.count; i++) plain.setXYZW(i, bones.getX(i), bones.getY(i), bones.getZ(i), bones.getW(i));
    geometry.setAttribute('skinIndex', plain);
  });
}

// How far a part of an animal reaches is only known by posing every corner of it, which three does when it is first
// looked for. All parts of one animal share a roomy guess instead, so that a rearing head is not left out either.
function roomy(root) {
  const animals = new Map();
  root.traverse(part => {
    if (!part.isSkinnedMesh || part.boundingSphere) return;
    const {geometry, parent} = part;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!animals.has(parent)) animals.set(parent, []);
    animals.get(parent).push(part);
  });
  for (const parts of animals.values()) {
    const all = new Sphere().copy(parts[0].geometry.boundingSphere);
    for (const {geometry} of parts) all.union(geometry.boundingSphere);
    all.radius *= 1.25;
    for (const part of parts) part.boundingSphere = all.clone();
  }
}

// Shadows have shaders of their own, above all those of cut-out pictures such as wings and sprays. Three only asks
// for them when the first shadow falls. The question has to be put the way that shadow will put it.
const faces = {[FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide};
async function shadows(root, {renderer, camera, scene}) {
  let sun;
  scene.traverse(light => { if (light.isDirectionalLight && light.castShadow && light.shadow.map) sun ??= light; });
  if (!sun) return;
  const probes = new Group(), seen = new Set();
  root.traverse(mesh => {
    const {material} = mesh, key = material?.uuid + !!mesh.isSkinnedMesh;
    if (!mesh.castShadow || !material?.isMaterial || mesh.isInstancedMesh || seen.has(key)) return;
    seen.add(key);
    const {side, shadowSide, map, alphaMap, alphaTest} = material, probe = mesh.clone(false);
    probe.material = new MeshDepthMaterial({side: shadowSide ?? faces[side], ...alphaTest > 0 && {map, alphaMap, alphaTest}});
    probes.add(probe);
  });
  const target = renderer.getRenderTarget();
  renderer.setRenderTarget(sun.shadow.map);
  const linked = renderer.compileAsync(probes, camera, scene);
  renderer.setRenderTarget(target);
  await linked;
  return () => { for (const {material} of probes.children) material.dispose(); };
}

// Older browsers hand a picture back the way it was, whatever one asks for. Two pixels tell.
let turning;
async function canTurn() {
  const page = document.createElement('canvas'), pen = page.getContext('2d', {willReadFrequently: true});
  page.width = 1; page.height = 2; pen.fillRect(0, 0, 1, 1);
  const file = await new Promise(done => page.toBlob(done)), over = await createImageBitmap(file, {imageOrientation: 'flipY'});
  pen.clearRect(0, 0, 1, 2); pen.drawImage(over, 0, 0);
  const [top, bottom] = [0, 1].map(y => pen.getImageData(0, y, 1, 1).data[3]);
  return bottom > top;
}

// A picture that came in as an image is only unpacked when the graphics card asks for it, and everything waits
// meanwhile. The browser can do it on the side, given the file.
async function unpack(texture) {
  const {image} = texture;
  if (!globalThis.createImageBitmap || !globalThis.HTMLImageElement || !(image instanceof HTMLImageElement)) return;
  try {
    if (!await (turning ??= canTurn())) return;
    const file = await (await fetch(image.currentSrc || image.src)).blob();
    const bitmap = await createImageBitmap(file, {
      premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(texture.flipY && {imageOrientation: 'flipY'})
    });
    if (texture.image === image) texture.image = bitmap; else bitmap.close();
  } catch { /* the image itself will do */ }
}

// Get an animal ready before it is seen for the first time: link its shaders in the background, ask for them
// all at once and hand its pictures to the graphics card one frame at a time, so that meeting it does not
// cost the walk a stumble.
const kept = new WeakSet();
export async function arrive(root, ctx, cancelled) {
  const {renderer, camera, scene} = ctx;
  plainBones(root);
  roomy(root);
  if (!renderer?.compileAsync) return;
  const [done] = await Promise.all([shadows(root, ctx), renderer.compileAsync(root, camera, scene)]);
  if (cancelled?.()) { done?.(); return; }
  // The first question to a shader waits for the graphics card to catch up. Asked in one go, that is one wait.
  for (const program of renderer.info.programs) {
    if (!program.isReady()) continue;
    program.getUniforms();
    // A shader would be thrown away with the last animal that wears it, and be missed when the next one comes.
    if (!kept.has(program)) { kept.add(program); program.usedTimes++; }
  }
  done?.();
  const pictures = new Set();
  root.traverse(o => {
    for (const material of [o.material ?? []].flat())
      for (const value of Object.values(material)) if (value?.isTexture && value.image) pictures.add(value);
  });
  for (const picture of pictures) {
    if (cancelled?.()) return;
    if (!renderer.properties?.get(picture).__webglTexture) await unpack(picture);
    if (cancelled?.()) return;
    renderer.initTexture(picture);
    await new Promise(requestAnimationFrame);
  }
}
