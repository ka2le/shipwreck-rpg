import { MathUtils } from 'three'
import { sweep } from './contact.js'
import { playerPose, opponentPose, vec, EDGE, TIP, WIND, END, CUT, RESET, TELL, THRUST, REST } from './pose.js'

const { clamp, lerp } = MathUtils
export const DT = 1 / 120
export const ARC = 1.2, RANGE = 2.3
export function range(a, b) { return Math.hypot(a.x - b.x, a.z - b.z) }
const direction = (p, o) => Math.atan2(o.x - p.x, p.z - o.z)
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))

function body(x, z) {
  return { x, z, yaw: 0, health: 100, vx: 0, vz: 0, fall: 0 }
}

export function start(mode = 'blade', seed = 41) {
  const p = { ...body(0, .84), pitch: 0, width: 1, step: 0, guard: 0, dash: 0, evasion: 0,
    swing: null, next: 1, buffer: 0, flinch: 0, lock: true, offset: 0 }
  const o = { ...body(0, -.84), state: 'wait', age: 0, stun: 0, sign: 0, travel: 0, gait: 0,
    direction: seed % 2 === 1 ? 1 : -1, scored: false, sinceHit: 0 }
  return { p, o, mode, seed, time: 0, stop: 0, end: '', events: [], last: null,
    sword: playerPose(p, 0), rig: opponentPose(o, 0), log: { swings: 0, hits: 0, blocks: 0, dodges: 0 } }
}

function emit(g, type, data = {}) {
  const event = { type, time: g.time, ...data }
  g.events.push(event)
  if (['cut','miss','hurt','block','evade'].includes(type)) g.last = event
}

function state(o, next) {
  o.state = next
  o.age = 0
}

function confine(b) {
  const length = Math.hypot(b.x, b.z)
  if (length > 4.65) { b.x *= 4.65 / length; b.z *= 4.65 / length }
}

function player(g, input) {
  const { p, o } = g
  if (input.center) {
    p.offset = p.pitch = 0
    p.yaw = direction(p, o)
  }
  if (p.lock) {
    p.offset = clamp(p.offset + (input.turn || 0), -1.67, 1.67)
    const desired = direction(p, o) + p.offset
    p.yaw += clamp(wrap(desired - p.yaw), -5.3 * DT, 5.3 * DT)
  } else p.yaw += input.turn || 0
  p.pitch = clamp(p.pitch + (input.look || 0), -.8, .83)
  p.flinch = Math.max(0, p.flinch - 3.8 * DT)
  p.evasion = Math.max(0, p.evasion - DT)
  p.dash = Math.max(0, p.dash - DT)
  if (input.dodge && p.evasion <= 0) {
    const x = input.right || (input.forward ? 0 : 1), f = input.forward || 0
    const l = Math.hypot(x, f)
    p.dx = (x * Math.cos(p.yaw) + f * Math.sin(p.yaw)) / l
    p.dz = (x * Math.sin(p.yaw) - f * Math.cos(p.yaw)) / l
    p.dash = .223
    p.evasion = .692
    emit(g, 'dash')
  }
  if (p.swing) {
    const s = p.swing
    s.age += DT
    if (!s.hit && s.age >= END && !s.missed) {
      s.missed = true
      emit(g, 'miss', { range: range(p,o) })
    }
    if (s.age >= s.duration) p.swing = null
  }
  p.buffer = input.strike ? .19 : Math.max(0, p.buffer - DT)
  const guarding = input.guard && !p.swing && !p.dash
  p.guard = clamp(p.guard + (guarding ? 10 : -11) * DT, 0, 1)
  if (guarding) p.buffer = 0
  if (!p.swing && !p.dash && p.buffer && p.guard < .18 && p.flinch < .51) {
    p.swing = { age: 0, duration: RESET, side: p.next, mode: g.mode }
    p.next *= -1
    p.buffer = 0
    g.log.swings++
    if (o.state === 'wait') state(o, 'approach')
    emit(g, 'swing', { side: p.swing.side })
  }
  let x = input.right || 0, f = input.forward || 0
  const speed = (p.swing ? 1.56 : guarding ? 1.45 : 2.67) / Math.max(1, Math.hypot(x,f))
  let vx = (x * Math.cos(p.yaw) + f * Math.sin(p.yaw)) * speed
  let vz = (x * Math.sin(p.yaw) - f * Math.cos(p.yaw)) * speed
  if (p.dash) {
    const boost = 8.2 * Math.sin(Math.PI * p.dash / .223)
    vx = p.dx * boost
    vz = p.dz * boost
  }
  p.vx = lerp(p.vx, vx, p.dash ? .42 : .155)
  p.vz = lerp(p.vz, vz, p.dash ? .42 : .155)
  p.x += p.vx * DT
  p.z += p.vz * DT
  p.step += Math.hypot(p.vx, p.vz) * DT
  confine(p)
}

function opponent(g) {
  const { p, o } = g
  o.age += DT
  o.sinceHit += DT
  o.stun = Math.max(0, o.stun - 2.73 * DT)
  const gap = range(p, o)
  let speed = 0, side = 0
  const tracking = o.state === 'wait' || o.state === 'approach' || (o.state === 'tell' && o.age < TELL - .395)
  if (tracking) o.yaw = Math.atan2(p.x - o.x, p.z - o.z)
  if (o.state === 'approach') {
    // Stay still for the opening cut, then close, plant and commit.
    if (o.age > .42 && !o.stun) {
      speed = clamp((gap - 1.66) * 4.2, -.82, 2.62)
      side = .34 * o.direction
      if (gap < 1.91) {
        state(o, 'tell')
        o.direction *= -1
        emit(g, 'tell')
      }
    }
  } else if (o.state === 'tell') {
    if (tracking) speed = clamp((gap - 1.635) * 4, -.94, 1.64)
    if (o.age >= TELL) {
      state(o, 'thrust')
      o.deflect = undefined
      o.scored = false
      emit(g, 'thrust')
    }
  } else if (o.state === 'thrust') {
    speed = 3.25 * Math.sin(Math.PI * o.age / THRUST)
    if (o.age >= THRUST) {
      if (!o.scored) { emit(g, 'evade'); g.log.dodges++ }
      state(o, 'recover')
    }
  } else if (o.state === 'recover') {
    if (gap < 1.6 && o.age > .34) speed = -.55
    if (o.age >= REST) state(o, 'approach')
  }
  const ease = o.stun && o.state !== 'thrust' ? .087 : .225
  o.vx = lerp(o.vx, Math.sin(o.yaw) * speed + Math.cos(o.yaw) * side, ease)
  o.vz = lerp(o.vz, Math.cos(o.yaw) * speed - Math.sin(o.yaw) * side, ease)
  o.x += o.vx * DT
  o.z += o.vz * DT
  const dist = range(p, o)
  if (dist < 1.048) {
    const a = direction(p,o)
    o.x = p.x + 1.048 * Math.sin(a)
    o.z = p.z - 1.048 * Math.cos(a)
  }
  confine(o)
  o.gait = lerp(o.gait, Math.hypot(o.vx, o.vz) * .64, .09)
  o.travel += Math.hypot(o.vx, o.vz) * DT
}

// Sword Island style. The advancing angular fan has body-width slack, no
// vertical test and a forgiving outer reach, regardless of the visible tip.
export function insideArc(p, o, swing) {
  const d = range(p, o)
  const angle = wrap(direction(p, o) - p.yaw)
  const slack = Math.asin(Math.min(1, .32 / d))
  const cursor = (1 - 2 * clamp((swing.age - WIND) / CUT, 0, 1)) * ARC
  return d <= RANGE + .32 && Math.abs(angle) <= ARC + slack * .5 && cursor <= swing.side * angle + slack
}

function cut(g, previousSword, previousRig) {
  const { p, o, rig, sword } = g
  const s = p.swing
  if (!s || s.hit || s.age < WIND || s.age >= END) return
  const contact = s.mode === 'blade' && sweep(previousSword, sword, previousRig.parts, rig.parts)
  if (!contact && !(s.mode === 'arc' && insideArc(p, o, s))) return
  const speed = contact ? contact.travel.length() / DT : 0
  const force = contact ? clamp(speed / 15, .55, 1.15) : 1
  const damage = Math.round(19 * force * (contact?.part === 'Head' ? 1.27 : 1))
  const point = contact ? contact.point : rig.chest.clone().add(vec(s.side * .18, .04, .135))
  const sign = -s.side
  const time = contact ? s.age - DT * (1 - contact.t) : s.age
  s.hit = { time, point, part: contact ? contact.part : 'Arc' }
  if (contact) {
    s.duration = time + .427
    // Freeze at contact in world space, including any movement of the grip.
    for (const k of ['hand', 'a', 'b']) sword[k].lerp(previousSword[k], 1 - contact.t)
    sword.dir.subVectors(sword.b, sword.a).normalize()
    sword.a.copy(sword.hand).addScaledVector(sword.dir, EDGE)
    sword.b.copy(sword.hand).addScaledVector(sword.dir, TIP)
  }
  o.health = Math.max(0, o.health - damage)
  o.sinceHit = 0
  o.sign = sign
  const committed = o.state === 'tell' || o.state === 'thrust'
  o.stun = (committed ? .32 : 1) * force
  const impulse = force * (committed ? .39 : 2.26)
  o.vx += impulse * (sign * Math.cos(p.yaw) * .83 + Math.sin(p.yaw) * .72)
  o.vz += impulse * (sign * Math.sin(p.yaw) * .83 - Math.cos(p.yaw) * .72)
  g.log.hits++
  g.stop = contact ? .073 : .039
  emit(g, 'cut', { part: s.hit.part, damage, point, sign, speed })
}

function counter(g, previousSword, previousPlayer, previousRig) {
  const { p, o, rig } = g
  if (o.state !== 'thrust' || o.scored || o.health <= 0) return
  const incoming = previousRig.sword, current = rig.sword
  const faces = Math.abs(wrap(direction(p, o) - p.yaw)) < 1.24
  if (p.guard > .72 && faces) {
    const parry = sweep(incoming, current, [previousSword], [g.sword])
    if (parry) {
      o.scored = true
      emit(g, 'block', { point: parry.point, contact: true })
      o.deflect = rig.thrust
      g.log.blocks++
      o.vx = -Math.sin(o.yaw) * .92
      o.vz = -Math.cos(o.yaw) * .92
      state(o, 'recover')
      g.stop = .089
      return
    }
  }
  const target = b => [{ a: vec(b.x, .71, b.z), b: vec(b.x, 1.53, b.z), r: .266 }]
  const hit = sweep(incoming, current, target(previousPlayer), target(p))
  if (!hit) return
  o.scored = true
  if (p.guard > .72 && faces) {
    // Generous guard covers small differences in aim and blade height.
    emit(g, 'block', { point: g.sword.a.clone().lerp(g.sword.b, .26), contact: false })
    o.deflect = rig.thrust
    g.log.blocks++
    state(o, 'recover')
    g.stop = .075
  } else {
    p.health = Math.max(0, p.health - 25)
    p.flinch = 1
    p.vx += Math.sin(o.yaw) * 3.6
    p.vz += Math.cos(o.yaw) * 3.6
    emit(g, 'hurt', { damage: 25 })
    g.stop = .061
  }
}

export function tick(g, input = {}) {
  if (g.stop > 0) { g.stop -= DT; return }
  g.time += DT
  if (g.end) {
    g.p.fall = g.p.health ? 0 : clamp(g.p.fall + DT * 1.8, 0, 1)
    g.o.fall = g.o.health ? 0 : clamp(g.o.fall + DT * 1.6, 0, 1)
    g.o.stun = Math.max(0, g.o.stun - DT * 3)
    g.o.sinceHit += DT
    if (g.p.swing && (g.p.swing.age += DT) >= g.p.swing.duration) g.p.swing = null
    g.sword = playerPose(g.p,g.time)
    g.rig = opponentPose(g.o,g.time)
    return
  }
  const previousSword = g.sword, previousRig = g.rig
  const previousPlayer = { x: g.p.x, z: g.p.z }
  player(g,input)
  opponent(g)
  g.sword = playerPose(g.p,g.time)
  g.rig = opponentPose(g.o,g.time)
  cut(g, previousSword, previousRig)
  counter(g, previousSword, previousPlayer, previousRig)
  if (!g.p.health || !g.o.health) {
    g.end = g.p.health ? 'Guard defeated' : 'You fell'
    emit(g, 'end', { win: g.p.health > 0 })
  }
}
