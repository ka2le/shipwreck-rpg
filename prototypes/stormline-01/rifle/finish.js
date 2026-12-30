import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const halfPi = Math.PI / 2;

export function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A small HDR reflection of the skyline. Moving it with the world camera
// keeps the long highlights travelling across the bolt and sight hood.
export function skyline() {
  const w = 256, h = 128, pixels = new Uint16Array(w * h * 4);
  const sky = new T.Color(), horizon = new T.Color(0xc9e6ff), clouds = new T.Color(0x415978);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) {
    sky.lerpColors(horizon, clouds, Math.abs(y - 68) / 60);
    if (y < 79 + Math.sin(Math.floor(x / 8) * 5) * 14) sky.setHex(0x152338);
    if (y < 53) sky.setHex(0x344055);
    if ((x > 14 && x < 42 && y > 74 && y < 94) || (x > 114 && x < 127 && y > 45 && y < 104))
      sky.setRGB(3.2, 4.7, 6);
    if (x > 161 && x < 226 && y > 70 && y < 83) sky.setRGB(5, 3.9, 2.6);
    if ((x + 4) % 46 < 4 && y > 37 && y < 43) sky.setRGB(1.7, .74, .16);
    for (const n of [sky.r, sky.g, sky.b, 1]) pixels[i++] = T.DataUtils.toHalfFloat(n);
  }
  const map = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}

function grain(fabric) {
  let seed = 7463;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const map = canvasMap(512, 512, (c, w, h) => {
    const data = c.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) {
      const streak = rand() * 9;
      for (let x = 0; x < w; x++) {
        const weave = ((x + (y & 4)) & 7) < 4 ? (y & 3) : (x & 3);
        const lum = fabric ? 161 + 23 * weave + rand() * 45 : 207 + streak + rand() * 37;
        data.data[i++] = lum;
        data.data[i++] = lum;
        data.data[i++] = lum;
        data.data[i++] = 255;
      }
    }
    c.putImageData(data, 0, 0);
    if (fabric) {
      for (let i = 0; i < 53; i++) {
        let x = Math.floor(rand()*32), y = Math.floor(rand()*32);
        c.fillStyle = ['#19181456','#b3ccb966','#32312c43','#ffdfa94a'][i%4];
        for (let j = 0; j < 11; j++) {
          x += Math.round(rand()*3-1.6);
          y += Math.round(rand()*3-1.4);
          c.fillRect((x&31)*16,(y&31)*16,16,16);
        }
      }
      return;
    }
    for (let i = 0; i < 430; i++) {
      const x = rand() * w, y = rand() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 3 + rand() * 56, y + rand() * 13 - 6);
      c.lineWidth = rand() * 1.1 + .3;
      c.strokeStyle = i % 3 ? '#86746070' : '#ffffffdd';
      c.stroke();
    }
  });
  map.colorSpace = T.NoColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

export function finishes() {
  const brush = grain(false), thread = grain(true);
  const coat = (metalness, roughness, map = brush, bumpScale = .018) => new T.MeshStandardMaterial({
    vertexColors: true, metalness, roughness, map, bumpMap: map, roughnessMap: map, bumpScale
  });
  return {
    alloy: coat(.78, .36), parkerized: coat(.56, .57), rubber: coat(.07, .78),
    weave: coat(.03, .91, thread, .033), ripstop: coat(.02, .99, thread,.039),
    lit: new T.MeshBasicMaterial({vertexColors: true, toneMapped: false})
  };
}

// Centimetres. Each independently moving assembly gets one batch per finish.
// Project UVs in a common machining direction, including across profile seams.
export function assembly(parent) {
  const pieces = new Map(), p = V(), n = V();
  function add(material, color, geo, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
    geo.translate(x, y, z);
    const {normal, position, uv} = geo.attributes;
    const c = new T.Color(color), rgb = new Float32Array(position.count * 3);
    const repeat = material.roughness > .95 ? 21 : material.roughness > .9 ? 7 : 12;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      // A single oblique projection keeps rounded edges and turns seamless.
      uv.setXY(i, (p.z - .81 * p.x) / repeat, (p.y + .43 * p.x) / repeat);
      const ao = material.isMeshBasicMaterial ? 1 : .9 + .1 * n.y;
      rgb[3*i] = c.r * ao; rgb[3*i+1] = c.g * ao; rgb[3*i+2] = c.b * ao;
    }
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    if (!pieces.has(material)) pieces.set(material, []);
    pieces.get(material).push(geo);
  }
  function box(mat, color, x, y, z, w, h, d, edge = 0, ...angles) {
    const geo = edge ? new RoundedBoxGeometry(w, h, d, 1, edge) : new T.BoxGeometry(w, h, d);
    add(mat, color, geo, x, y, z, ...angles);
  }
  function pin(mat, color, x, y, z, radius, length, axis = 'x', sides = 16) {
    add(mat, color, new T.CylinderGeometry(radius, radius, length, sides), x, y, z,
      axis === 'z' ? halfPi : 0, 0, axis === 'x' ? halfPi : 0);
  }
  function profile(mat, color, outline, depth, offset = 0, bevel = .08, face = 'side', hole) {
    const path = points => new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)));
    const shape = path(outline);
    if (hole) shape.holes.push(path(hole));
    const geo = new T.ExtrudeGeometry(shape, {
      depth, bevelEnabled: !!bevel, bevelSegments: 1, bevelSize: bevel, bevelThickness: bevel
    }).translate(0, 0, -depth / 2);
    if (face === 'side') add(mat, color, geo, offset, 0, 0, 0, -halfPi);
    else add(mat, color, geo, 0, 0, offset);
  }
  function finish() {
    for (const [material, parts] of pieces) parent.add(new T.Mesh(mergeGeometries(parts), material));
    pieces.clear();
  }
  return {add, box, pin, profile, finish};
}

export function marking(parent, x, y, z, width, height, legend, color, rotation = -halfPi) {
  const map = canvasMap(512, 96, c => {
    c.font = 'bold 76px Arial, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.fillText(legend, 256, 74, 506);
  });
  const mat = new T.MeshStandardMaterial({color, map, transparent: true, roughness: .48, metalness: .3, depthWrite: false});
  const label = new T.Mesh(new T.PlaneGeometry(width, height), mat);
  label.position.set(x, y, z);
  label.rotation.y = rotation;
  parent.add(label);
}
