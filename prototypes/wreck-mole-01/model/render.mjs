// Independent lighting check for the GLB. No viewer code or external assets.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('.', import.meta.url))
const output = 'artifacts/mole-artist/'
const views = process.argv.length > 2 ? process.argv.slice(2) : ['portrait', 'eyes', 'grasp', 'side', 'top', 'back']
const pages = new Map([
  ['/asset', directory + 'wreck-mole.glb'],
  ['/three.module.js', 'node_modules/three/build/three.module.js'],
  ['/three.core.js', 'node_modules/three/build/three.core.js'],
  ...['loaders/GLTFLoader', 'utils/BufferGeometryUtils', 'utils/SkeletonUtils', 'environments/RoomEnvironment']
    .map(name => ['/' + name + '.js', 'node_modules/three/examples/jsm/' + name + '.js'])
])
const server = createServer(async (req, res) => {
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html')
    res.end('<script type="importmap">{"imports":{"three":"/three.module.js"}}</script>')
  } else if (pages.has(req.url)) {
    res.setHeader('content-type', req.url === '/asset' ? 'model/gltf-binary' : 'text/javascript')
    res.end(await readFile(pages.get(req.url)))
  } else res.writeHead(404).end()
})
await mkdir(output, { recursive:true })
await readFile(pages.get('/asset'))
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({ args:['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  page.on('console', m => { if (!m.text().includes('ReadPixels')) console.log(m.text()) })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(async () => {
    const T = await import('three')
    const { GLTFLoader } = await import('/loaders/GLTFLoader.js')
    const { RoomEnvironment } = await import('/environments/RoomEnvironment.js')
    const glb = await new GLTFLoader().loadAsync('/asset')
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(18, 1.5, .003, 5)
    const renderer = new T.WebGLRenderer({ antialias:true, preserveDrawingBuffer:true })
    renderer.setSize(1536,1024)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.02
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    scene.background = new T.Color(0x192926)
    scene.fog = new T.Fog(0x192926,1.18,2.4)
    scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .025).texture
    scene.environmentIntensity = .28
    scene.add(glb.scene, new T.HemisphereLight(0xfff8ef, 0x7d8ca6, 1.17))
    const sun = (color, intensity, x,y,z) => {
      const l = new T.DirectionalLight(color, intensity)
      l.position.set(x,y,z)
      scene.add(l)
      return l
    }
    const key = sun(0xffe6c6, 1.86, -2,4,3)
    const rim = sun(0xffcf92, 4.12, 3.2,2.4,-2)
    for (const light of [key,rim]) {
      light.castShadow = true
      Object.assign(light.shadow.camera, {left:-.32,right:.32,top:.32,bottom:-.32,near:3.5,far:7})
      light.shadow.mapSize.set(2048,2048)
      light.shadow.normalBias = .00055
      light.shadow.radius = 3.2
    }
    sun(0xa6c8ff, .84, -1,2,-3)
    const ground = new T.Mesh(new T.PlaneGeometry(10,10),
      new T.MeshStandardMaterial({color:0x303935, roughness:.94}))
    // A soft pool of light keeps the contact shadows visible at ground level.
    const texture = document.createElement('canvas')
    texture.width = texture.height = 1024
    const ctx = texture.getContext('2d')
    const gradient = ctx.createRadialGradient(512,512,50,512,512,510)
    gradient.addColorStop(0,'#38392c')
    gradient.addColorStop(.58,'#242f26')
    gradient.addColorStop(1,'#101d1c')
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,1024,1024)
    for (const [x,z,r,w,h] of [[-.014,-.051,111,1,1.44],[.197,.159,24,1,.39],[-.086,.145,85,1,.28]]) {
      ctx.save()
      ctx.translate(512+x*1024,512+z*1024)
      ctx.scale(w,h)
      const shadow = ctx.createRadialGradient(0,0,r*.3,0,0,r)
      shadow.addColorStop(0,'#050504c0')
      shadow.addColorStop(1,'#05050400')
      ctx.fillStyle = shadow
      ctx.fillRect(-r,-r,r*2,r*2)
      ctx.restore()
    }
    const floorTexture = new T.CanvasTexture(texture)
    floorTexture.colorSpace = T.SRGBColorSpace
    floorTexture.repeat.set(10,10)
    floorTexture.offset.set(-4.5,-4.5)
    ground.material.color.set(0xffffff)
    ground.material.map = floorTexture
    ground.rotation.x = -Math.PI/2
    ground.receiveShadow = true
    ground.position.y = -.0001
    scene.add(ground)
    glb.scene.traverse(obj => { if(obj.isMesh) { obj.castShadow = obj.material.name !== 'Pelage'; obj.receiveShadow = true } })
    const mixer = new T.AnimationMixer(glb.scene)
    window.capture = view => {
      const [key, clip, seconds] = view.split('-')
      mixer.stopAllAction()
      if (clip) {
        const a = mixer.clipAction(glb.animations.find(c => c.name === clip))
        a.setLoop(T.LoopOnce,1)
        a.clampWhenFinished = true
        a.play()
        mixer.setTime(Number(seconds))
      }
      const [eye, aim, fov] = {
        portrait:[[.068,.217,1.08],[.06,.068,.075],16.6],
        eyes:[[.094,.171,.46],[.012,.094,.1],19],
        grasp:[[.262,.12,.49],[.19,.055,.139],18],
        brace:[[-.167,.102,.41],[-.074,.042,.126],18],
        side:[[.89,.38,.27],[.02,.067,.002],21],
        low:[[-.62,.23,.7],[.052,.07,.02],22],
        back:[[-.53,.39,-.74],[.036,.068,.015],22],
        top:[[.05,1,.005],[.05,0,0],25],
        under:[[.05,-1,.005],[.05,0,0],25]
      }[key]
      ground.visible = key !== 'under'
      camera.position.set(...eye)
      camera.lookAt(...aim)
      camera.fov = fov
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
    }
  })
  for (const view of views) {
    const data = await page.evaluate(v => window.capture(v),view)
    await writeFile(output+view+'.jpg', Buffer.from(data, 'base64'))
    console.log(output+view+'.jpg')
  }
} finally {
  await browser?.close()
  server.close()
}
