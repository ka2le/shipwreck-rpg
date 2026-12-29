export const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
export const qualities = ['high', 'low', 'phone'];
// Full world alone offers this preset. Keep automatic choices and older studies on their existing tiers.
export const EXTRA_HIGH = 'extra-high';
export const defaultQuality = (touch, rendererName = '') => touch ? 'phone' :
  /Intel|SwiftShader|llvmpipe|Microsoft Basic/i.test(rendererName) ? 'low' : 'high';

// Keep the number of shaded pixels bounded on high-DPI phones and large monitors.
export function resolution(w,h,dpr,quality) {
  const max = {[EXTRA_HIGH]: 2560*1440, high:1920*1080, low:1280*720, phone:940*540}[quality];
  return Math.min(dpr, Math.sqrt(max / (w*h)));
}

export function startPose(world, start = world.spawn) {
  const {x,z,yaw=0,pitch=0} = start;
  return {x,z,yaw,pitch,vx:0,vz:0,y:world.height(x,z)+1.62,walked:0,bob:0};
}

export function turn(pose,dx,dy) {
  pose.yaw -= dx;
  pose.pitch = clamp(pose.pitch - dy, -1.42, 1.44);
}

// Short collision steps keep a low frame rate from tunnelling through roots.
export function advance(p, world, side, forward, dt, bob = true, pace = 3.25, response = 14) {
  const speed = pace / Math.max(1,Math.hypot(side,forward));
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
  const targetX = (side*cos - forward*sin)*speed, targetZ = -(side*sin + forward*cos)*speed;
  const before = p.walked;
  const steps = Math.max(1, Math.ceil(dt * 90)), delta = dt/steps;
  for(let i=0; i<steps; i++) {
    const k = 1 - Math.exp(-response*delta);
    p.vx += (targetX - p.vx)*k;
    p.vz += (targetZ - p.vz)*k;
    const pos = world.constrain(p.x+p.vx*delta,p.z+p.vz*delta,p.x,p.z);
    p.walked += Math.hypot(pos.x-p.x, pos.z-p.z);
    p.x = pos.x; p.z = pos.z;
    p.y += (world.height(p.x,p.z)+1.62-p.y)*k;
  }
  const moving = p.walked - before;
  const stride = Math.sin(p.walked * Math.PI * 2 / .88);
  p.bob += ((bob ? .022*stride*clamp(moving/(dt||1)/2.5,0,1) : 0)-p.bob)*(1-Math.exp(-14*dt));
  return moving;
}
