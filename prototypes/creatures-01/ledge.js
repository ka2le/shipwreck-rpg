import * as T from 'three'

const { sin, cos, PI } = Math
const tau = PI * 2
const brown = new T.Color(0x75463b)
const stone = new T.Color(0x464750)

function randomSequence() {
  let n = 932
  return () => ((n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296)
}

// Tiled grain at several scales, shared by the snow and mineral surfaces.
function grain(random) {
  const tile = document.createElement('canvas')
  const map = document.createElement('canvas')
  map.width = map.height = 512
  const ctx = map.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 512, 512)
  for (let d = 8; d <= 512; d *= 2) {
    tile.width = tile.height = d
    const layer = tile.getContext('2d')
    const pixels = layer.createImageData(d, d)
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data.fill(255 * random(), i, i + 3)
      pixels.data[i + 3] = 255
    }
    layer.putImageData(pixels, 0, 0)
    ctx.globalAlpha = .17
    ctx.drawImage(tile, 0, 0, 512, 512)
  }
  const texture = new T.CanvasTexture(map)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  return texture
}

function triangles() {
  const positions = [], colors = [], uv = []
  return {
    add(a, b, c, color) {
      for (const point of [a, b, c]) {
        positions.push(...point)
        colors.push(color.r, color.g, color.b)
        uv.push(point[0] * .48 + point[1] * .08, point[2] * .48 + point[1] * .4)
      }
    },
    mesh(material) {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geometry.computeVertexNormals()
      return new T.Mesh(geometry, material)
    }
  }
}

function mountains(scene, random) {
  scene.background = new T.Color(0xb4ccd3)
  scene.fog = new T.FogExp2(0x8db0bd, .015)
  // Each ridge has its own azimuth and depth. Under the skyline, mist hides
  // the base of the cliffs so the whole horizon works from any orbit.
  const ranges = triangles()
  for (let k = 0; k < 3; k++) {
    const radius = 23 + k * 16
    const rows = [[], [], [], []]
    for (let i = 0; i < 288; i++) {
      const a = i * tau / 288
      const peak = sin(a * 7 + k) + .43 * cos(13 * a - k) + .27 * sin(29 * a) + .17 * random()
      const h = -5.8 + k * 4.1 + (1.6 + 1.25 * k) * peak
      const r = radius + 1.7 * cos(5 * a + k) + random() * 2
      const point = (r, y) => [r * cos(a), y, r * sin(a)]
      rows[0].push(point(r, h))
      rows[1].push(point(r - 1, h - random() - .22))
      rows[2].push(point(r - 2.5, h - 4.1 - random() * 3))
      rows[3].push(point(r - 6, -45))
    }
    for (let i = 0; i < rows[0].length; i++) {
      const j = (i + 1) % rows[0].length
      for (let l = 0; l < 3; l++) {
        const col = new T.Color(l === 0 ? 0x77929d : 0x456377)
        col.multiplyScalar((.9 + .2 * random()) * (.76 + .31 * k))
        const top = rows[l], bottom = rows[l + 1]
        ranges.add(top[i], top[j], bottom[i], col)
        ranges.add(bottom[j], top[j], bottom[i], col.multiplyScalar(.93))
      }
    }
  }
  const cliffs = ranges.mesh(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  const { position, color } = cliffs.geometry.attributes
  const haze = new T.Color(0x84a8b6)
  for (let i = 0; i < color.count; i++) {
    const y = position.getY(i)
    const col = new T.Color().fromBufferAttribute(color, i)
    col.lerp(haze, .85 * T.MathUtils.smoothstep(-y, 2, 13))
    color.setXYZ(i, col.r, col.g, col.b)
  }
  scene.add(cliffs)
  const floor = new T.Mesh(new T.PlaneGeometry(230, 230), new T.MeshBasicMaterial({ color: 0x265063 }))
  floor.rotation.x = -PI / 2
  floor.position.y = -31
  scene.add(floor)
}

// Cut a cell against its neighbours' perpendicular bisectors. Matching edges
// allow a thin channel of hot basalt to show between the cooled columns.
function column(x, z, centres) {
  let ring = [[-2,-2], [-2,2], [2,2], [2,-2]]
  for (const [u, v] of centres) {
    const dx = u - x, dz = v - z
    const d = (dx * dx + dz * dz) / 2
    if (!d || d > 2.1) continue
    const next = []
    const offset = p => dx * p[0] + dz * p[1] - d
    let a = ring.at(-1), da = offset(a)
    for (const b of ring) {
      const db = offset(b)
      if (da <= 0) next.push(a)
      if (da * db < 0) {
        const f = da / (da - db)
        next.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])])
      }
      a = b
      da = db
    }
    ring = next
  }
  return ring
}

function rock(scene, random, noise) {
  const basalt = triangles()
  const centres = []
  for (let x = -8; x <= 8; x++) {
    for (let z = -7; z <= 7; z++) {
      centres.push([x * .79 + .49 * random(), z * .86 + .56 * random() + .35 * (x % 2)])
    }
  }
  for (const [x, z] of centres) {
    const distance = Math.hypot(x / 4.58, z / 3.38)
    if (distance > 1.06) continue
    const edge = Math.max(0, distance - .7)
    const y = -.005 - .012 * random() + edge * (.9 * random() - .65)
    const color = stone.clone().lerp(brown, .64 * random()).multiplyScalar(.54 + random() * .67)
    const ring = column(x, z, centres)
    const bevel = .08 + random() * .06
    const rings = [[.9, y], [.976, y - bevel], [.99, y - .42], [.75, -9 - random() * 5]]
      .map(([scale, height]) => ring.map(([a, b]) =>
        [x + a * scale, height - (height === y ? .026 : .084) * random(), z + b * scale]))
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length
      basalt.add([x, y, z], rings[0][i], rings[0][j], color)
      for (let l = 0; l < 3; l++) {
        const top = rings[l], bottom = rings[l + 1]
        const side = color.clone().multiplyScalar(1 - l * .23)
        if (l === 1 && distance < .9) side.lerp(new T.Color(0xea4c13), .38)
        basalt.add(top[i], bottom[i], top[j], side)
        basalt.add(bottom[i], bottom[j], top[j], side)
      }
    }
  }
  const rock = basalt.mesh(new T.MeshStandardMaterial({
    vertexColors: true, map: noise, bumpMap: noise, bumpScale: .024, roughness: .8,
  }))
  rock.receiveShadow = true
  scene.add(rock)
  const magma = new T.Mesh(new T.CircleGeometry(1, 80),
    new T.MeshBasicMaterial({ map: noise, color: new T.Color(4, .45, .05) }))
  magma.scale.set(3.73, 2.63, 1)
  magma.position.y = -.087
  magma.rotation.x = -PI / 2
  scene.add(magma)
}

function nest(scene, random, noise) {
  const snow = new T.MeshStandardMaterial({ color: 0xa2c8e3, map: noise, roughness: .87, bumpMap: noise, bumpScale: .065 })
  // Carve the underside back from the lip, leaving room for the clutch.
  const cap = (x, y, z, width, height, depth, angle) => {
    const shape = new T.SphereGeometry(1, 48, 20)
    const pos = shape.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), v = pos.getY(i), w = pos.getZ(i)
      const wave = 1 + .064 * sin(u * 7 + w) * cos(w * 9 + x) + .026 * sin(w * 17 - 8 * u)
      pos.setXYZ(i, u * width * wave, v * height * wave + .038 * sin(6 * u + 2 * w), w * depth * wave)
    }
    shape.computeVertexNormals()
    const drift = new T.Mesh(shape, snow)
    drift.receiveShadow = drift.castShadow = true
    drift.position.set(x, y, z)
    drift.rotation.set(.018, angle, .045 * sin(x))
    scene.add(drift)
  }
  cap(2.88, .1, 1.54, .66, .5, .99, -.29)
  cap(2.62, .545, 1.56, 1.02, .22, .92, .5)
  cap(3.41, -.02, .44, .74, .28, 1.14, -.31)
  cap(-2.87, .04, -1.6, 1.08, .39, .87, -.93)
  cap(-1.06, .01, -2.72, 1.95, .53, .9, .18)
  cap(1.09, -.12, -2.78, 1.44, .4, .74, .07)
  cap(-3.34, -.09, 1.8, .91, .35, .63, .96)
  cap(-2.51, -.085, 2.51, .81, .23, .52, .43)
  const shell = new T.MeshStandardMaterial({ color: 0xffc28a, map: noise, roughness: .36, bumpMap: noise, bumpScale: .008 })
  for (const [x, z] of [[2.06, 1.56], [1.97, 1.92], [2.28, 2.06]]) {
    const egg = new T.Mesh(new T.SphereGeometry(1, 24, 16), shell)
    egg.scale.set(.159, .218, .16)
    egg.position.set(x, .166, z)
    egg.rotation.z = .5 * random() - .25
    egg.castShadow = egg.receiveShadow = true
    scene.add(egg)
  }
  const warm = new T.PointLight(0xff733b, 1.45, 1.84)
  warm.position.set(1.75, .2, 1.87)
  scene.add(warm)
  const chips = new T.InstancedMesh(new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({ color: 0x454451, flatShading: true }), 280)
  const chip = new T.Object3D()
  for (let i = 0; i < chips.count; i++) {
    const a = tau * random(), d = .66 + .3 * random()
    const s = .02 + .11 * random() ** 3
    chip.position.set(4.23 * d * cos(a), -.054, 3.11 * d * sin(a))
    chip.rotation.set(random(), a, .4 * random())
    chip.scale.set(s * 1.5, s * .75, s)
    chip.updateMatrix()
    chips.setMatrixAt(i, chip.matrix)
  }
  chips.receiveShadow = true
  scene.add(chips)
}

function contactShadow(scene) {
  // The animation keeps the pads planted. A soft occlusion map fills the
  // indirect skylight under the belly and toes, including at grazing angles.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.translate(256, 256)
  ctx.scale(64, 64)
  const shade = (x, z, w, d, opacity) => {
    ctx.save()
    ctx.translate(x, z)
    ctx.scale(w, d)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, 'rgba(5, 6, 9, ' + opacity + ')')
    gradient.addColorStop(1, 'rgba(5, 6, 9, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  shade(0, 0, 3.3, 1.7, .91)
  shade(2.26, 1.81, .9, .8, .79)
  for (const sign of [-1, 1]) {
    shade(-1.45 - sign * .12, sign * 1.1, .9, .61, .97)
    shade(1.07 + sign * .12, sign * 1.02, .83, .55, .91)
  }
  const occlusion = new T.Mesh(new T.PlaneGeometry(8, 8), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false
  }))
  occlusion.rotation.x = -PI / 2
  occlusion.position.y = .002
  scene.add(occlusion)
}

export function ledge(scene) {
  const random = randomSequence()
  const noise = grain(random)
  mountains(scene, random)
  rock(scene, random, noise)
  nest(scene, random, noise)
  contactShadow(scene)
  const sun = new T.DirectionalLight(0xffe6ca, 3.4)
  sun.position.set(-5, 6, 3)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: .25, far: 20 })
  sun.shadow.normalBias = .018
  sun.shadow.bias = -.00035
  sun.shadow.radius = 3
  const edge = new T.DirectionalLight(0x9fe0ff, 4.1)
  edge.position.set(2, 3, -5)
  const fill = new T.HemisphereLight(0xe4f1ff, 0xffb378, 1.22)
  scene.add(sun, edge, fill)

  const flakes = new T.BufferGeometry()
  const points = new Float32Array(1200)
  for (let i = 0; i < points.length; i++) points[i] = random() * 25 - 12.5
  flakes.setAttribute('position', new T.BufferAttribute(points.slice(), 3))
  const flake = document.createElement('canvas')
  flake.width = flake.height = 32
  const ctx = flake.getContext('2d')
  const falloff = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  falloff.addColorStop(0, 'white')
  falloff.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 32, 32)
  const snow = new T.Points(flakes, new T.PointsMaterial({
    map: new T.CanvasTexture(flake), size: .11, transparent: true, opacity: .75, depthWrite: false,
  }))
  scene.add(snow)
  return (elapsed, camera) => {
    const positions = flakes.attributes.position
    const eye = camera.position
    let visible = 0
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i] + elapsed * .18
      const y = points[i + 1] - elapsed * (.37 + i * .00012)
      const u = x - Math.round(x / 25) * 25 + sin(elapsed + i) * .17
      const v = y - Math.round(y / 25) * 25
      const w = points[i + 2]
      if ((u - eye.x) ** 2 + (v - eye.y) ** 2 + (w - eye.z) ** 2 > 4) {
        positions.setXYZ(visible++, u, v, w)
      }
    }
    flakes.setDrawRange(0, visible)
    positions.needsUpdate = true
  }
}
