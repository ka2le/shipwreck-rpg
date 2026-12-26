import { CanvasTexture } from 'three';

let map;
// A soft round light, shared by everything that shines on the ground.
export function glowMap() {
  if(map) return map;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const light = g.createRadialGradient(48,48,0,48,48,48);
  for(const [offset,color] of [[0,'#fff'],[.11,'#ffffffcd'],[.34,'#ffffff57'],[1,'#ffffff00']]) {
    light.addColorStop(offset,color);
  }
  g.fillStyle = light;
  g.fillRect(0,0,96,96);
  return map = new CanvasTexture(c);
}
