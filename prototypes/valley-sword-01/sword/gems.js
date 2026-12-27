// Emeralds as a jeweller cuts them: a long octagon in steps. They carry their own light, so they look the same in the
// hand, in a dark cave and on the satchel's tray, and need no lamp of the scene.
import * as THREE from 'three';

// Outline of the girdle, counter-clockwise seen from +Z. w and h are the full width and height.
function octagon(w, h, k = 1) {
  const x = w / 2 * k, y = h / 2 * k, c = Math.min(w, h) * .27 * k;
  return [[x, -y + c], [x, y - c], [x - c, y], [c - x, y], [-x, y - c], [-x, c - y], [c - x, -y], [x - c, -y]];
}
// steps: [scale, z] from the back to the front. Every facet keeps an edge of its own.
function steps(w, h, rows) {
  const pos = [], tri = (...p) => p.forEach(v => pos.push(...v));
  const rings = rows.map(([k, z]) => octagon(w, h, k).map(([x, y]) => [x, y, z]));
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < 8; j++) {
    const a = rings[i - 1][j], b = rings[i - 1][(j + 1) % 8], c = rings[i][(j + 1) % 8], d = rings[i][j];
    tri(a, b, c); tri(a, c, d);
  }
  for (let j = 1; j < 7; j++) { tri(rings.at(-1)[0], rings.at(-1)[j], rings.at(-1)[j + 1]); tri(rings[0][0], rings[0][j + 1], rings[0][j]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// The whole stone, 1 high: its crown towards +Z and a deeper pavilion behind it.
export const stone = () => steps(.72, 1, [[.12, -.36], [.6, -.24], [.9, -.09], [1, 0], [1, .05], [.84, .17], [.62, .25]]);
// What shows of it in a setting.
export const cabochon = (w, h, d) => steps(w, h, [[1, 0], [.96, d * .35], [.8, d * .8], [.58, d]]);

// lit is 0 for a stone that sleeps and 1 for one that shines. Above that it flares.
export function gemMaterial({colour, core}, lit = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {colour: {value: new THREE.Color(colour)}, core: {value: new THREE.Color(core)}, lit: {value: lit}, time: {value: 0}},
    vertexShader: `
      varying vec3 vN, vP, vV;
      void main() {
        vP = position;
        vN = normal;
        vec4 at = modelViewMatrix * vec4(position, 1.);
        // Where the eye is, seen from the stone.
        vV = normalize((inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz - position);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 colour, core;
      uniform float lit, time;
      varying vec3 vN, vP, vV;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV), r = refract(-v, n, .64), s = reflect(-v, n);
        // The far facets as they show through the near ones, broken up in bars like the steps of the cut.
        float deep = .5 + .5 * sin(r.y * 13. + r.x * 5. + vP.y * 4.) * sin(r.x * 9. - r.y * 4.);
        float bars = smoothstep(.35, .95, .5 + .5 * sin(r.y * 24. + n.y * 9.));
        float edge = pow(1. - max(0., dot(n, v)), 3.);
        float sky = smoothstep(.55, .98, s.y) + .55 * smoothstep(.86, 1., dot(s, normalize(vec3(-.5, .3, .8))));
        float breath = 1. + .12 * sin(time * 2.1);
        vec3 c = colour * (.1 + .5 * deep * deep + .34 * bars) + core * (.3 * bars * deep + .16 * edge);
        c *= mix(.24, 1.35 * breath, min(lit, 1.)) + max(0., lit - 1.) * 1.6;
        c += core * max(0., lit - 1.) * .55 + vec3(1., .98, .92) * sky * .5 + colour * edge * .4;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
