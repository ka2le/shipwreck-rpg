// Render the shipped GLB alone, independent of the interactive study.
// Run from the repository root with Node and Playwright installed.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const here = fileURLToPath(new URL('.', import.meta.url))
const output = 'artifacts/octo-artist/'
const model = process.env.RAT_PATH || here + 'octo-rat.glb'
const requested = process.argv.slice(2)
const views = requested.length ? requested : ['whale', 'portrait', 'profile', 'above', 'pads']
const paths = new Map([
  ['/asset', model],
  ['/three.module.js', 'node_modules/three/build/three.module.js'],
  ['/three.core.js', 'node_modules/three/build/three.core.js'],
  ['/loaders/GLTFLoader.js', 'node_modules/three/examples/jsm/loaders/GLTFLoader.js'],
  ['/utils/BufferGeometryUtils.js', 'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'],
  ['/utils/SkeletonUtils.js', 'node_modules/three/examples/jsm/utils/SkeletonUtils.js'],
])
const server = createServer(async (req, res) => {
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html')
    res.end('<script type="importmap">{"imports":{"three":"/three.module.js"}}</script>')
  } else if (paths.has(req.url)) {
    res.setHeader('content-type', req.url === '/asset' ? 'model/gltf-binary' : 'text/javascript')
    res.end(await readFile(paths.get(req.url)))
  } else {
    res.writeHead(404).end()
  }
})
await mkdir(output, {recursive:true})
await readFile(model)
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(async () => {
    const T = await import('three')
    const { GLTFLoader } = await import('/loaders/GLTFLoader.js')
    const glb = await new GLTFLoader().loadAsync('/asset')
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(18, 1.5, .01, 20)
    const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true})
    renderer.setSize(1536,1024)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.04
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    scene.background = new T.Color(0x253132)
    scene.add(glb.scene, new T.HemisphereLight(0xfff8eb, 0x7d8ca6, 1.46))
    const sun = (color, intensity, x,y,z) => {
      const l = new T.DirectionalLight(color, intensity)
      l.position.set(x,y,z)
      scene.add(l)
      return l
    }
    const key = sun(0xffdfb6, 2.25, -2,4,3)
    key.castShadow = true
    Object.assign(key.shadow.camera, {left:-1,right:1,top:1,bottom:-1,near:.4,far:12})
    key.shadow.mapSize.set(2048,2048)
    key.shadow.normalBias = .0024
    key.shadow.radius = 3
    sun(0xa6c8ff, 1.04, -1,2,-3)
    sun(0xffe6be, 3.86, 4,1.8,-1)
    const ground = new T.Mesh(new T.PlaneGeometry(10,10),
      new T.MeshStandardMaterial({color:0x393e43, roughness:.74}))
    ground.rotation.x = -Math.PI/2
    ground.receiveShadow = true
    ground.position.y = -.0001
    scene.add(ground)
    glb.scene.traverse(obj => { if(obj.isMesh) obj.castShadow = obj.receiveShadow = true })
    window.capture = view => {
      const [eye, aim, fov, roll = 0] = {
        whale:[[-2.48,1.328,1.798],[.02,.008,.198],18,.188],
        portrait:[[-.716,.36,1.048],[.002,.154,.419],21],
        front:[[.24,.63,2.1],[-.04,.141,.04],22],
        profile:[[-2.42,.52,.034],[0,.148,.004],27],
        opposite:[[2.24,1.09,1.66],[.008,.124,.08],21],
        back:[[1.6,.79,-2.16],[-.042,.118,-.14],21],
        above:[[0,2.8,.001],[0,0,0],26,Math.PI/2],
        pads:[[-.22,-2.41,.4],[0,.115,0],29,Math.PI/2],
        grip:[[-.99,.209,.812],[-.45,.042,.521],23],
      }[view]
      ground.visible = view !== 'pads'
      camera.position.set(...eye)
      camera.lookAt(...aim)
      camera.rotateZ(roll)
      camera.fov = fov
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
    }
  })
  for(const view of views) {
    const data = await page.evaluate(v => window.capture(v),view)
    await writeFile(output+view+'.jpg', Buffer.from(data, 'base64'))
    console.log(output+view+'.jpg')
  }
} finally {
  await browser?.close()
  server.close()
}
