import { Vector3, Quaternion, Euler, MathUtils } from 'three'

export const vec = (x, y, z) => new Vector3(x, y, z)
const { lerp, smoothstep } = MathUtils
export const UP = vec(0, 1, 0)
export const EDGE = .108, TIP = 1.075, TRAINER = .98
export const WIND = .165, CUT = .215, END = WIND + CUT, RESET = .775
export const TELL = .87, THRUST = .235, REST = .87
export const EYE = 1.56

function weapon(hand, dir, reach, roll) {
  dir.normalize()
  return { hand, dir, roll, a: hand.clone().addScaledVector(dir, EDGE),
    b: hand.clone().addScaledVector(dir, reach), r: .03 }
}

// These are world poses. Nothing repositions the sword for rendering.
export function playerPose(p, time) {
  const sway = Math.sin(time * 2.4) * .006
  const rest = vec(.326 * p.width, 1.175 + sway, -.555)
  const ready = vec(.174 * p.width, .743, -.745)
  const hand = rest.clone(), dir = ready.clone()
  let roll = -.75
  if (p.swing) {
    const { side, age } = p.swing
    const hit = p.swing.mode === 'blade' && p.swing.hit
    // On contact, brake at the fraction where the blade actually met the
    // surface. Draw it back against the direction of travel, then unwind.
    const recoil = hit ? smoothstep(age - hit.time, .018, .157) : 0
    const t = hit ? hit.time - .023 * recoil : age
    const start = smoothstep(t, 0, WIND)
    const release = hit ? smoothstep(age - hit.time, .105, .425) : smoothstep(age, END + .065, RESET)
    const k = smoothstep(t, WIND - .03, END + .04)
    const a = side * (1 - 2 * k)
    const dip = (side === 1 ? -.56 : .33) * (k - .5)
    const sweep = vec(Math.sin(a * 1.36), dip, -Math.cos(a * 1.36))
    const grip = vec(.39 * a, 1.288 + dip * .85, -.689 + a * a * .29 + recoil * .12)
    hand.lerp(grip, start).lerp(rest, release)
    dir.lerp(sweep, start).lerp(ready, release)
    roll = lerp(roll, side === 1 ? .35 : -.21, start * (1 - release))
  }
  hand.lerp(vec(.268, 1.137, -.43), p.guard)
  dir.lerp(vec(-.92, .405, -.201), p.guard)
  roll = lerp(roll, -.24, p.guard)
  hand.y -= p.flinch * .21 + p.fall * .81 + p.dash * .36
  const rotation = new Quaternion().setFromEuler(new Euler(p.pitch, -p.yaw, 0, 'YXZ'))
  hand.y -= EYE
  hand.applyQuaternion(rotation).add(vec(p.x, EYE, p.z))
  return weapon(hand, dir.applyQuaternion(rotation), TIP, roll)
}

export function opponentPose(o, time) {
  const yaw = o.yaw
  const base = vec(o.x, 0, o.z)
  const thrust = o.state === 'thrust' ? smoothstep(o.age, 0, THRUST * .74) :
    o.state === 'recover' ? (o.deflect ?? 1) * (1 - smoothstep(o.age, 0, .54)) : 0
  const wind = o.state === 'tell' ? smoothstep(o.age, 0, .48) : o.state === 'thrust' ? 1 - thrust : 0
  const step = Math.sin(o.travel * 4.7) * Math.min(1, o.gait)
  const breath = Math.sin(time * 2.4) * .012
  const rot = new Quaternion().setFromAxisAngle(UP, yaw)
  const leanBack = o.stun * (1 - Math.exp(-o.sinceHit * 23))
  const headTilt = leanBack * o.sign
  const hip = vec(0, .86 + breath - .105 * wind - .105 * thrust - .48 * o.fall, 0)
  const lean = new Quaternion().setFromEuler(new Euler(
    .063 + .186 * thrust - .309 * leanBack + .86 * o.fall,
    .22 * wind - .28 * thrust + .31 * headTilt, -.39 * headTilt - .21 * o.fall))
  const foot = (x,y,z) => vec(x,y,z).applyQuaternion(rot).add(base)
  const local = (x,y,z) => vec(x,y,z).applyQuaternion(lean).add(hip).applyQuaternion(rot).add(base)
  const pelvis = local(0, 0, 0), head = local(0, .835, 0), chest = local(0, .495, 0)
  const parts = []
  function part(name, a, b, r) { parts.push({ part: name, a, b, r }) }
  part('Head', head, local(0, .761, 0), .166)
  part('Chest', local(0, .25, 0), local(0, .473, 0), .215)
  part('Waist', pelvis, local(0, .16, 0), .17)
  const arms = [], legs = []
  for (const s of [-1, 1]) {
    const shoulder = local(s * .247, .502, 0)
    const elbow = s === -1
      ? local(-.397 + .14 * thrust, .24 + .18 * wind + .19 * thrust, .034 - .21 * wind + .213 * thrust)
      : local(.368, .212 + .06 * wind, .002 - .16 * thrust)
    const fist = s === -1
      ? local(-.355 + .263 * thrust, .229 + .24 * wind + .215 * thrust, .32 - .212 * wind + .27 * thrust)
      : local(.254 + .17 * leanBack, .259 + .13 * wind, .3 - .23 * thrust)
    arms.push({ shoulder, elbow, fist })
    part('Shoulder', shoulder, shoulder, .138)
    part('Arm', shoulder, elbow, .095)
    part('Arm', elbow, fist, .081)
    const thigh = local(s * .115, -.025, 0)
    const knee = foot(s * .19, .45 - .15 * o.fall, .125 - s * (.133 + step * .14) + o.fall * .143)
    const ankle = foot(s * .204, .09 + Math.max(0, step * s * .104), -s * (.18 + .243 * step) - .16 * o.fall)
    legs.push({ thigh, knee, ankle })
    part('Leg', thigh, knee, .116)
    part('Leg', knee, ankle, .096)
  }
  const aim = vec(-.331, .538, .78).lerp(vec(.29, .084, 1), wind).lerp(vec(.067, -.018, 1), thrust)
  aim.y -= 1.1 * o.fall
  const sword = weapon(arms[0].fist, aim.applyQuaternion(rot), TRAINER, -.4)
  return { parts, arms, legs, chest, pelvis, head, rot: rot.multiply(lean), sword, wind, thrust }
}
