import * as THREE from 'three';

// The world is already lit and shadowed. Give polished steel a small
// environment of its own to reflect without redrawing the entire grove.
export function canopy() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 128);
  for (const [at, color] of [[0, '#a3d8ff'], [.35, '#f7fff0'], [.46, '#829687'],
      [.51, '#3c5343'], [.58, '#696b4c'], [1, '#3d3122']]) sky.addColorStop(at, color);
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 15; i++) {
    g.fillStyle = i % 2 ? '#0b241dc9' : '#203531bd';
    g.fillRect(i * 17, 15 + Math.sin(i * 4) * 11, 3 + i % 7, 45);
  }
  g.fillStyle = '#fff6db';
  g.fillRect(14, 14, 72, 26);
  const texture = new THREE.CanvasTexture(canvas, THREE.EquirectangularReflectionMapping);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
