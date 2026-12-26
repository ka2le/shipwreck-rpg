// Get an animal ready before it is seen for the first time: link its shaders in the background and hand its
// pictures to the graphics card one frame at a time, so that meeting it does not cost the walk a stumble.
export async function arrive(root, {renderer, camera, scene}) {
  if (!renderer?.compileAsync) return;
  await renderer.compileAsync(root, camera, scene);
  const pictures = new Set();
  root.traverse(o => {
    for (const material of [o.material ?? []].flat())
      for (const value of Object.values(material)) if (value?.isTexture && value.image) pictures.add(value);
  });
  for (const picture of pictures) {
    renderer.initTexture(picture);
    await new Promise(requestAnimationFrame);
  }
}
