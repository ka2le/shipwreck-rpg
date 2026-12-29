import * as THREE from 'three';
import { Rand, TAU, smooth, clamp } from './util.js';

// Azimuth, underside, half width and rise. Leave a window above the moving
// mountain and frame it with taller towers to the east, out of the sun.
const BANKS = [
  [-2.84,.23,.54,.28], [-2.23,.29,.29,.33], [-1.69,.2,.29,.16],
  [-1.25,.33,.32,.38], [-.86,.34,.31,.22], [-.49,.22,.21,.17],
  [-.06,.22,.32,.25], [.26,.31,.32,.4], [.59,.33,.31,.24],
  [.96,.19,.28,.22], [1.58,.27,.39,.33], [2.26,.3,.44,.4],
  [2.64,.24,.25,.26], [3.04,.23,.21,.15],
];

// Paint once, in two pairs of channels. Each holds coverage and the amount
// of warm light caught by a puff, premultiplied so the torn edges mip well.
export function paintBanks(seed) {
  const R = Rand(seed + 397), w = 2048, h = 336;
  const data = new Uint8Array(w*h*4);
  function dab(x,y,rx,ry,tone,opacity,layer=0) {
    x *= w/TAU; y *= h; rx *= w/TAU; ry *= h;
    for(let j=Math.max(0,Math.floor(y-ry));j<=Math.min(h-1,y+ry);j++) {
      const v = (j-y)/ry, row = j*w;
      for(let i=Math.floor(x-rx);i<=x+rx;i++) {
        const u = (i-x)/rx, r = u*u+v*v;
        if(r>=1) continue;
        const p = (row+(i & (w-1)))*4+layer;
        const a = opacity*smooth(1,.72,r);
        const light = clamp(tone+.44*v-.18*u,0,1);
        data[p] += (255-data[p])*a;
        data[p+1] += (255*light*light-data[p+1])*a;
      }
    }
  }
  function billow(x,y,rx,ry,tone,depth) {
    dab(x,y,rx,ry,tone,depth ? .98 : .69);
    if(!depth) return;
    for(let k=0;k<7;k++) {
      const a = (k+R())*.55-.38, u = Math.cos(a), v = Math.sin(a);
      const r = R.range(.21,.46);
      billow(x+rx*u*.81,y+ry*v*.79,rx*r,ry*r*R.range(.72,1.15),
        tone+.26*v-.12*u+R.range(-.16,.13),depth-1);
    }
  }
  for(const [x,y,width,rise] of BANKS) {
    billow(x,y+rise*.46,width*.49,rise*.46,.5,2);
    for(let j=0;j<7;j++) {
      const u = R.range(-.84,.84), size = R.range(.21,.46);
      const height = rise*(1-u*u)*size;
      billow(x+u*width,y+height,width*size,height,.32+.33*size,2);
    }
    for(let j=0;j<14;j++) {
      const r = R.range(.12,.43);
      dab(x+width*R.range(-1,1),y+rise*R.range(0,.18),width*r,rise*r*.22,.28,.62);
    }
  }
  // The thinner, higher cloud stretches into long broken streamers.
  function streamer(x,y,size) {
    for(let j=0;j<28;j++) {
      const u = R.gauss();
      dab(x+size*u,y+size*(.052*R.gauss()+.061*u),size*R.range(.14,.72),
        size*R.range(.01,.064),R.range(.49,.98),R.range(.15,.55),2);
    }
  }
  for(let k=0;k<31;k++) streamer(R()*TAU,R.range(.12,.88),R.range(.11,.38));
  streamer(-.15,.257,.15);
  streamer(.024,.218,.078);
  const t = new THREE.DataTexture(data,w,h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export const cloudBanks = /* glsl */`
  uniform sampler2D uBanks;
  varying float vBearing;
  vec3 bankSky(vec3 c, vec3 d, float h, float s) {
    // Both coordinates come from the sky sphere, independent of head turns.
    // High streaks cross overhead on a plane. The distant shelf drifts more
    // slowly around the horizon, with the sphere's UV seam hidden by wrapping.
    vec2 wind = vec2(.83,.55)*uTime*.012;
    vec2 high = d.xz/(h+.54) - wind;
    vec2 loft = vec2(high.x*.21, high.y*.43+.5);
    vec2 low = vec2(vBearing-uTime*.00056,h);
    // Let one slower current pull little curls off both cloud layers.
    vec4 brush = texture2D(uNoise, (high+.6*wind)*2.65)-.5;
    vec2 tower = texture2D(uBanks,low+(brush.br+.3*brush.ga)*vec2(.008,.045)).rg;
    vec2 veil = texture2D(uBanks,loft+brush.rg*vec2(.009,.026)).ba;
    float air = smoothstep(.2,.56,h);
    vec3 cool = vec3(.285,.36,.53), warm = vec3(1.66,1.35,1.03);
    c *= vec3(1.)-air*vec3(.21,.08,0.);
    float silk = air*.7*(1.-.7*smoothstep(.88,.996,s));
    c += silk*((vec3(.61,.67,.79)-c)*veil.x+(warm-cool)*veil.y);
    c += air*((cool-c)*tower.x+(warm-cool)*tower.y);
    c += vec3(.66,.44,.25)*air*tower.y*(1.-tower.x)*s*s;
    return c;
  }`;
