import { Quaternion, Vector3 } from 'three';
import { advance, clamp } from '../../shared/walk.js';
import { smooth, Noise } from '../valley-01/util.js';

// Unroll the whole hillside into (x, s) metres, including its overhang. The
// usual walk controller moves in this chart, so uphill is always local -Z.
const lower = 13, upper = 9, radius = 1.65, run = 11;
export const vertical = lower * Math.PI / 2;
export const inverted = vertical + upper * Math.PI / 2;
export const lip = inverted + run;
export const top = lip + radius * Math.PI;
export const end = top + 33, start = -35, width = 12;
const height = lower + upper, front = upper - lower + run;
const dropTime = Math.sqrt((height+2*radius)/4.905);
const {sin, cos, PI, abs} = Math;
const noise = Noise(2179);
const axis = new Vector3(1,0,0);
const spin = new Quaternion();
const pace = 4.65;
export const spawn = {x: 4, z: 15, yaw: .135, pitch: 0};
export const path = s => spawn.x - Math.tan(spawn.yaw) * (s + spawn.z) + .36 * sin(s * .45);

export function angle(s) {
  if (s < 0 || s >= top) return 0;
  if (s < vertical) return s / lower;
  if (s < inverted) return PI / 2 + (s - vertical) / upper;
  return s < lip ? PI : (top - s) / radius;
}

export function ground(x, s, offset = 0) {
  const a = angle(s), c = cos(a), n = sin(a);
  let y, z;
  if (s < 0) {
    y = 0;
    z = -s;
  } else if (s < inverted) {
    const r = s < vertical ? lower : upper;
    y = lower - r*c;
    z = r - lower - r*n;
  } else if (s < lip) {
    y = height;
    z = front + s - lip;
  } else if (s < top) {
    y = height + radius * (1+c);
    z = front + radius*n;
  } else {
    y = height + 2*radius;
    z = front - (s-top);
  }
  // Stronger erosion towards the sides, leaving the worn centre steady.
  const shoulder = smooth(1,7,abs(x-path(s)));
  const rim = smooth(8,width,abs(x));
  const rough = (.105 + shoulder*.58)*noise.fbm(x*.23,s*.2,3) - .55*rim;
  const h = offset + rough * smooth(-.1, 3.8, Math.max(lip-s,s-top));
  return new Vector3(x,y+h*c,z+h*n);
}

function walk(p, world, side, forward, dt, bob) {
  const s = -p.z;
  if (s > lip && s < top) {
    // At the lip the feet leave the dirt. Move the frame around the rounded
    // edge while airborne, even if the player releases the key in mid-flight.
    const t = Math.min(1,(s-lip)/(top-lip) + dt/1.82);
    p.z = t === 1 ? -top : -lip-t*(top-lip);
    p.x = clamp(p.x+p.vx*dt,1-width,width-1);
    p.vx *= Math.exp(-1.6*dt);
    p.bob *= Math.exp(-10*dt);
    if (t===1) {
      p.vz = -pace*.65;
      p.landing = .36;
      p.walked += .93;
    }
    return 0;
  }
  if (p.drop !== undefined) {
    // Walking off the summit in the other direction, gravity stays vertical.
    p.drop += dt;
    p.z = front + 4.3*(1-Math.exp(-1.9*p.drop));
    if (p.drop >= dropTime) {
      delete p.drop;
      p.landing = .36;
      p.walked += .93;
    }
    return 0;
  }
  p.landing = Math.max(0,(p.landing || 0)-dt);
  const moved = advance(p,world,side,forward,dt,bob,pace);
  if (s >= top && -p.z < top) {
    p.z = front + .001;
    p.drop = 0;
    p.vz = 0;
  }
  return moved;
}

export function walker(trunks) {
  let surveying = true;
  return {
    spawn, advance:walk, height:()=>0,
    constrain(x,z) {
      for (const tree of trunks) {
        const dx = x-tree.x, dz = z+tree.s;
        const distance = Math.hypot(dx,dz);
        if (distance < tree.radius && distance > 0) {
          x = tree.x + tree.radius*dx/distance;
          z = -tree.s + tree.radius*dz/distance;
        }
      }
      return {x:clamp(x,1-width,width-1),z:clamp(z,2-end,-start-3)};
    },
    positionCamera(camera,p,active) {
      if (active || p.z!==spawn.z || p.x!==spawn.x) surveying = false;
      if (surveying) {
        // Establish the two faces from the side before entering at eye level.
        camera.zoom = Math.min(1, camera.aspect/.9);
        camera.updateProjectionMatrix();
        camera.position.set(46,13,19);
        camera.lookAt(0,13,-7);
        return;
      }
      let s = -p.z, lift = 1.62+p.bob;
      let glance = s <= lip ? .82*smooth(lip-4,lip,s) : 0;
      if (p.drop !== undefined) {
        lift += Math.max(0,height+2*radius-4.905*p.drop**2);
        glance = .49*(1-smooth(.6,1,p.drop/dropTime))+.61*sin(PI*p.drop/dropTime);
      } else if (s > lip && s < top) {
        const t = (s-lip)/(top-lip);
        glance = (.82+.23*smooth(0,.35,t))*(1-smooth(.36,1,t));
        s = lip + (top-lip)*(t-.34*sin(2*PI*t)/(2*PI));
        lift += .86*sin(PI*t)**2;
      } else if (p.landing) {
        lift -= .17*sin(PI*p.landing/.36)**2;
      }
      // Look a few metres ahead on the climb. Mouse look remains relative
      // to the feet, including on the ceiling and through the landing.
      if (camera.fov!==78) {
        camera.fov=78;
        camera.zoom=1;
        camera.updateProjectionMatrix();
      }
      const lead = .49*(1-smooth(inverted-8,inverted+2,s)) - .105 - glance;
      camera.position.copy(ground(p.x,s,lift));
      camera.rotation.set(clamp(p.pitch+lead,-1.49,1.49),p.yaw,0,'YXZ');
      camera.quaternion.premultiply(spin.setFromAxisAngle(axis,angle(s)));
    }
  };
}
