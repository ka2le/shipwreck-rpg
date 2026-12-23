import * as T from 'three'

// Mouth centres in the exports' local coordinates, converted from the Solo
// sculpt and Team chimney definitions. Solo's bind matrices are identity.
function flues(model, solo) {
  const sources = []
  function add(name, x, y, z, width) {
    const node = model.getObjectByName(name)
    if (!node) throw new Error('Missing vent joint ' + name)
    sources.push({ node, mouth: new T.Vector3(x, y, z), width })
  }
  if (solo) {
    const rows = [
      [-.91, .355, 1.842, 1.01, .344],
      [-.154, .402, 1.77, .805, .303],
      [.572, .358, 1.606, .586, .259],
      [1.186, .274, 1.586, .471, .19]
    ]
    rows.forEach(([x, z, y, h, width], i) => {
      for (const sign of [-1, 1]) {
        add('flue' + i + '_' + sign, x + .35 * h, y + .97 * h, -sign * (z + .247 * h), width)
      }
    })
  } else {
    add('Vent0', .11, 1.39, 0, .39)
    add('Vent1', .173, 1.117, 0, .39)
    add('Vent2', .206, .865, 0, .32)
    for (const side of [-1, 1]) {
      add(side < 0 ? 'Vent3' : 'Vent5', .094, 1.158, -.399 * side, .315)
      add(side < 0 ? 'Vent4' : 'Vent6', .119, .929, -.384 * side, .29)
    }
  }
  return sources
}

function pressure(solo, t) {
  const [a, b, c, d] = solo ? [3.48, 4.01, 4.37, 5.475] : [2, 2.98, 3.37, 4.45]
  return T.MathUtils.smoothstep(t, a, b) * (1 - T.MathUtils.smoothstep(t, c, d))
}

// A single draw of soft camera-facing wisps. Each wisp samples the earlier
// pressure at its birth so the end of a burst rolls up from the throat.
export function steam(model, solo) {
  return ventPlumes(model, flues(model, solo), solo, t => pressure(solo, t))
}

export function ventPlumes(model, jets, solo, heatAt) {
  const count = 14
  const puff = new T.PlaneGeometry()
  const color = new T.InstancedBufferAttribute(new Float32Array(jets.length * count * 2), 2)
  puff.setAttribute('density', color)
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec2 density;
      varying vec2 coord;
      varying vec2 mist;
      void main(){
        coord = uv * 2. - 1.;
        mist = density;
        vec4 eye = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.);
        eye.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying vec2 mist;
      void main(){
        float falloff = max(0., 1. - dot(coord, coord));
        vec3 hue = mix(vec3(.71,.85,.96),vec3(1.,.34,.075),mist.y);
        gl_FragColor = vec4(hue,falloff*falloff*mist.x);
      }`
  })
  const cloud = new T.InstancedMesh(puff, material, jets.length * count)
  cloud.frustumCulled = false
  const light = new T.PointLight(0xff6524, 0, 2.4)
  const group = new T.Group()
  group.add(cloud, light)
  const mat = new T.Matrix4(), origin = new T.Vector3()
  function update(clip, time) {
    const fullTime = clip.name === 'Nest defense' ? time + 3 : time
    model.updateMatrixWorld()
    jets.forEach(({ node, mouth, width }, i) => {
      origin.copy(mouth).applyMatrix4(node.matrixWorld)
      if (i === 0) {
        light.position.copy(origin)
        light.position.y += .2
        light.intensity = .16 + 4 * heatAt(fullTime, clip)
      }
      const delay = solo ? Math.floor(i / 2) * .056 : [0, 3.1, 5.7, 1.8, 4.2, 2.4, 5][i] / 24
      const t = fullTime - delay
      for (let j = 0; j < count; j++) {
        const k = i * count + j
        const age = j ? (2 * time + j / (count - 1) + i * .29) % 1 : 0
        const heat = heatAt(t - age * .5, clip)
        const height = age * (1.55 + 3.4 * heat) * width
        const seed = i * 7.3 + j * 2.4
        const drift = height * (.15 + .16 * Math.sin(seed + 5 * age))
        const size = width * (j ? .48 + age * (1.3 + 1.6 * heat) : 1.9 + heat)
        mat.makeScale(size, size * (j ? 1.45 : .89), 1)
        mat.setPosition(origin.x + drift, origin.y + height, origin.z + height * (.13 * Math.cos(seed) + origin.z * .19))
        cloud.setMatrixAt(k, mat)
        const alpha = j ? (.064 + .115 * heat) * (1 - age) : .24 + .41 * heat
        color.setXY(k, alpha, j ? Math.max(0, 1 - age * 5) : 1)
      }
    })
    color.needsUpdate = cloud.instanceMatrix.needsUpdate = true
  }
  return { group, update }
}
