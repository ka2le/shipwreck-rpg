import { Float32BufferAttribute } from 'three';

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
export async function arrive(root, {renderer, camera, scene}) {
  plainBones(root);
  if (!renderer?.compileAsync) return;
  await renderer.compileAsync(root, camera, scene);
  // The first question to a shader waits for the graphics card to catch up. Asked in one go, that is one wait.
  for (const program of renderer.info.programs) if (program.isReady()) program.getUniforms();
  const pictures = new Set();
  root.traverse(o => {
    for (const material of [o.material ?? []].flat())
      for (const value of Object.values(material)) if (value?.isTexture && value.image) pictures.add(value);
  });
  for (const picture of pictures) {
    if (!renderer.properties?.get(picture).__webglTexture) await unpack(picture);
    renderer.initTexture(picture);
    await new Promise(requestAnimationFrame);
  }
}
