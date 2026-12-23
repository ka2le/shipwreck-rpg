import { Vector3 } from 'three'

const clamp = x => Math.max(0, Math.min(1, x))
const v = () => new Vector3()

// Closest points on two finite segments. Also covers sphere colliders (c == d).
function distance(a, b, c, d, blade, body) {
  const x = v().subVectors(b, a), y = v().subVectors(d, c), r = v().subVectors(a, c)
  const xx = x.lengthSq(), yy = y.lengthSq(), xy = x.dot(y)
  const xr = x.dot(r), yr = y.dot(r), det = xx * yy - xy * xy
  let s = det > 1e-10 ? clamp((xy * yr - yy * xr) / det) : 0
  let t = yy > 1e-10 ? (xy * s + yr) / yy : 0
  if (t <= 0 || t >= 1) {
    t = clamp(t)
    s = xx > 1e-10 ? clamp((xy * t - xr) / xx) : 0
  }
  blade.copy(a).lerp(b, s)
  body.copy(c).lerp(d, t)
  return body.distanceTo(blade)
}

// Continuous contact between two capsules over one fixed step. Interpolate
// *both* pairs of endpoints. Advance by the current gap divided by a bound on
// closing speed, so even the fast tip can't skip a thin or moving target.
export function sweep(before, after, targetsBefore, targetsAfter) {
  let first = null
  const blade = v(), body = v(), a = v(), b = v(), c = v(), d = v()
  for (let i = 0; i < targetsAfter.length; i++) {
    const from = targetsBefore[i], to = targetsAfter[i]
    const path = Math.max(before.a.distanceTo(after.a), before.b.distanceTo(after.b))
      + Math.max(from.a.distanceTo(to.a), from.b.distanceTo(to.b))
    let t = 0
    for (let j = 0; j < 40 && t <= 1 && t < (first?.t ?? 2); j++) {
      a.lerpVectors(before.a, after.a, t)
      b.lerpVectors(before.b, after.b, t)
      c.lerpVectors(from.a, to.a, t)
      d.lerpVectors(from.b, to.b, t)
      const gap = distance(a, b, c, d, blade, body) - to.r - after.r
      if (gap <= .0001) {
        const point = blade.clone().addScaledVector(body.sub(blade).normalize(), after.r)
        const along = a.distanceTo(blade) / Math.max(1e-6, a.distanceTo(b))
        const travel = v().lerpVectors(after.a, after.b, along).sub(v().lerpVectors(before.a, before.b, along))
        first = { part: to.part, point, t, travel, along }
        break
      }
      if (!path) break
      t += gap / path
    }
  }
  return first
}
