import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export function viewCreature({title, models, target, direction, frameWidth, frameHeight, minimum,
  habitat, effects, exposure=1.13, fov=33, roll=0, inspect=false, onChoose}) {
  const get = id => document.getElementById(id)
  const canvas = get('animal')
  const play = get('play')
  const slider = get('time')
  const motion = get('motion')

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(fov, 1, Math.min(.06, minimum/10), 170)
  camera.up.applyAxisAngle(new T.Vector3(...direction).normalize(), roll)
  const loader = new GLTFLoader()
  let renderer, controls, animateHabitat, specimen, request, loading, modelId = Object.keys(models)[0]
  let distance, dirty = true, elapsed = 0, lastFrame
  let paused = !motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function resetView() {
    controls.target.set(...target)
    camera.position.set(...direction).setLength(distance).add(controls.target)
    controls.update()
  }

  function fit() {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // Preserve the angle and relative zoom across rotation and model switches.
    const previous = distance
    distance = Math.max(height < 500 ? frameHeight * 1.11 : frameHeight, frameWidth / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360))
    controls.minDistance = minimum
    controls.maxDistance = Math.max(frameHeight*2.5, distance * 1.45)
    if (previous) {
      camera.position.sub(controls.target).multiplyScalar(distance / previous).add(controls.target)
      controls.update()
    } else resetView()
    dirty = true
  }

  function dispose(root) {
    const resources = new Set()
    root.traverse(node => {
      if (node.isInstancedMesh) resources.add(node)
      if (node.geometry) resources.add(node.geometry)
      if (node.skeleton) resources.add(node.skeleton)
      if (node.material) {
        resources.add(node.material)
        for (const prop of Object.values(node.material)) if (prop?.isTexture) resources.add(prop)
      }
    })
    for (const res of resources) {
      res.dispose()
      if (res.isTexture) res.image?.close?.()
    }
  }

  function release() {
    if (!specimen) return
    const { model, mixer, mist } = specimen
    mixer.stopAllAction()
    mixer.uncacheRoot(model)
    scene.remove(model)
    if (mist) scene.remove(mist.group)
    dispose(model)
    if (mist) dispose(mist.group)
    specimen = null
    dirty = true
  }

  function fail(message, error, fatal = false) {
    get('status').hidden = true
    if (motion) motion.hidden = true
    const failure = get('failure')
    failure.querySelector('p').textContent = message
    failure.querySelector('code').textContent = String(error)
    failure.hidden = false
    get('retry').textContent = fatal ? 'Reload' : 'Retry'
    if (fatal) {
      if (get('models')) get('models').hidden = true
      get('reset').hidden = true
      get('retry').onclick = () => location.reload()
    }
  }

  function choose(id) {
    request?.abort()
    request = new AbortController()
    loading = showModel(id, request.signal, loading)
  }

  async function load(url, signal) {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + response.statusText)
    const bytes = await response.arrayBuffer()
    signal.throwIfAborted()
    return loader.parseAsync(bytes, '')
  }

  async function showModel(id, signal, previous) {
    modelId = id
    const entry = models[id]
    onChoose?.(entry)
    const label = entry.name
    canvas.setAttribute('aria-label', label)
    delete canvas.dataset.model
    release()
    get('failure').hidden = true
    if (motion) motion.hidden = true
    get('status').hidden = false
    get('status').textContent = 'Loading ' + label + '…'
    for (const b of get('models')?.children || []) b.setAttribute('aria-pressed', b.dataset.model === id)
    let model
    try {
      // parseAsync has no abort hook. Wait for any abandoned parse to
      // release its geometry and embedded images before starting another.
      await previous
      signal.throwIfAborted()
      const result = await load(entry.url, signal)
      model = result.scene
      if (entry.prop) {
        signal.throwIfAborted()
        const prop = await load(entry.prop, signal)
        model.add(prop.scene)
      }
      signal.throwIfAborted()
      model.scale.setScalar(entry.scale ?? 1)
      model.traverse(o => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true
      })
      const animations = motion ? result.animations : []
      const mist = effects?.(model, id)
      specimen = { model, mist, mixer: new T.AnimationMixer(model), animations }
      scene.add(model)
      if (mist) scene.add(mist.group)
      const clips = get('clips')
      clips?.replaceChildren()
      for (const clip of animations) {
        const row = document.createElement(animations.length > 1 ? 'button' : 'span')
        row.textContent = clip.name
        if (animations.length > 1) row.onclick = () => selectClip(clip)
        clips.append(row)
      }
      if (animations.length) selectClip(animations[entry.clip || 0])
      get('status').hidden = true
      if (motion) motion.hidden = !animations.length
      renderer.shadowMap.needsUpdate = true
      dirty = true
      canvas.dataset.model = id
    } catch (error) {
      if (model) {
        if (model === specimen?.model) release()
        else dispose(model)
      }
      if (!signal.aborted) fail('Couldn’t open the ' + label + '.', error)
    }
  }

  function selectClip(clip) {
    const { mixer, animations } = specimen
    const entry = models[modelId]
    entry.clip = animations.indexOf(clip)
    mixer.stopAllAction()
    const action = specimen.action = mixer.clipAction(clip).reset().play()
    if (entry.once?.includes(clip.name)) {
      action.setLoop(T.LoopOnce, 1)
      action.clampWhenFinished = true
    } else {
      action.time = entry.times?.[clip.name] || 0
    }
    mixer.update(0)
    for (const [i, button] of get('clips').querySelectorAll('button').entries()) {
      button.setAttribute('aria-pressed', i === entry.clip)
    }
    slider.max = Math.round(clip.duration * 100) / 100
    syncTime()
    dirty = true
  }

  function syncTime() {
    const { action } = specimen
    const { name, duration } = action.getClip()
    const entry = models[modelId]
    entry.times ??= {}
    entry.times[name] = action.time
    slider.value = action.time
    const now = action.time.toFixed(duration < 1 ? 2 : 1)
    const label = now + ' / ' + Number(duration.toFixed(2)) + ' s'
    if (get('seconds').textContent !== label) {
      get('seconds').textContent = label
      slider.setAttribute('aria-valuetext', now + ' of ' + Number(duration.toFixed(2)) + ' seconds')
    }
  }

  function setPaused(value) {
    if (!value && specimen?.action?.paused) {
      specimen.action.reset().play()
    }
    paused = value
    if (play) play.textContent = value ? 'Play' : 'Pause'
    lastFrame = undefined
  }
  if (slider) slider.oninput = () => {
    setPaused(true)
    const { action, mixer } = specimen
    action.paused = false
    action.time = Math.min(slider.valueAsNumber, action.getClip().duration - .0001)
    mixer.update(0)
    syncTime()
    dirty = true
  }
  if (play) play.onclick = () => setPaused(!paused)
  get('reset').onclick = resetView
  get('retry').onclick = () => {
    const active = get('models')?.querySelector('[aria-pressed="true"]') || canvas
    active.focus()
    choose(modelId)
  }
  for (const b of get('models')?.children || []) {
    b.onclick = () => { if (modelId !== b.dataset.model) choose(b.dataset.model) }
  }

  function frame(now) {
    const dt = lastFrame == null ? 0 : Math.min(.5, (now - lastFrame) / 1000)
    lastFrame = now
    if (paused && !dirty) return
    if (!paused) {
      elapsed += dt
      if (specimen?.action) {
        specimen.mixer.update(dt)
        if (specimen.action.paused) setPaused(true)
        syncTime()
      }
    }
    animateHabitat?.(elapsed, camera, specimen?.model)
    if (specimen?.mist && specimen.action) specimen.mist.update(specimen.action.getClip(), specimen.action.time)
    renderer.render(scene, camera)
    dirty = false
  }

  function navigate(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft': controls.rotateLeft(.14); break
      case 'ArrowRight': controls.rotateLeft(-.14); break
      case 'ArrowDown': controls.rotateUp(-.14); break
      case 'ArrowUp': controls.rotateUp(.14); break
      case '+': case '=': controls.dollyIn(.86); break
      case '-': controls.dollyOut(.86); break
      case 'Home': resetView(); break
      case ' ': if (specimen?.action && !event.repeat) setPaused(!paused); break
      default: return
    }
    event.preventDefault()
  }

  function start() {
    renderer = new T.WebGLRenderer({ canvas, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = exposure
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    controls = new OrbitControls(camera, canvas)
    controls.target.set(...target)
    controls.enablePan = inspect
    controls.zoomToCursor = inspect
    controls.cursor.copy(controls.target)
    controls.maxTargetRadius = frameWidth / 2
    controls.maxPolarAngle = Math.PI * (inspect ? 1 : .505)
    controls.addEventListener('change', () => { dirty = true })
    canvas.addEventListener('keydown', navigate)
    canvas.addEventListener('webglcontextlost', () => {
      request?.abort()
      renderer.setAnimationLoop(null)
      fail('The 3D view lost its graphics connection.', 'WebGL context lost', true)
    })
    animateHabitat = habitat(scene,renderer)
    fit()
    new ResizeObserver(fit).observe(canvas)
    setPaused(paused)
    document.addEventListener('visibilitychange', () => { lastFrame = undefined })
    renderer.setAnimationLoop(frame)
    choose(modelId)
  }

  try {
    start()
  } catch (error) {
    fail(renderer ? 'Couldn’t open the '+title+' scene.' :
      title+' needs WebGL 2. Enable hardware acceleration or try a WebGL 2 browser.', error, true)
  }
}
