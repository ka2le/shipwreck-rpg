// Load the finished binary with the game's renderer and sample its animation.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const output = 'artifacts/bloom-artist/'
const views = process.argv.length > 2 ? process.argv.slice(2) : ['open','fold','closed','top','roof','rear','side','opening']
const paths = new Map([
  ['/asset', here+'pelican-bloom.glb'],
  ['/three.module.js','node_modules/three/build/three.module.js'],
  ['/three.core.js','node_modules/three/build/three.core.js'],
  ...['loaders/GLTFLoader','utils/BufferGeometryUtils','utils/SkeletonUtils'].map(
    m => ['/'+m+'.js','node_modules/three/examples/jsm/'+m+'.js'])
])
await mkdir(output,{ recursive:true })
const browser = await chromium.launch({ args:['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url()).pathname
    if(url==='/') return route.fulfill({ contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"/three.module.js"}}</script>' })
    if (!paths.has(url)) return route.abort()
    await route.fulfill({contentType:url.endsWith('.js')?'text/javascript':'model/gltf-binary',
      body:await readFile(paths.get(url))})
  })
  page.on('pageerror', console.error)
  page.on('console', m=>{ if(m.type()==='error') console.error(m.text()) })
  await page.goto('http://bloom.test/')
  await page.evaluate(async () => {
    const T = await import('three')
    const { GLTFLoader } = await import('/loaders/GLTFLoader.js')
    const glb = await new GLTFLoader().loadAsync('/asset')
    const mix = new T.AnimationMixer(glb.scene)
    mix.clipAction(glb.animations[0]).play()
    const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(1536,1024)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const scene = new T.Scene()
    scene.background = new T.Color(0x819ab0)
    scene.fog = new T.FogExp2(0x819ab0,.064)
    const camera = new T.PerspectiveCamera(19,1.5,.01,50)
    const env = new Float32Array(512*256*4)
    for(let j=0;j<256;j++) for(let i=0;i<512;i++){
      const x = i/512*Math.PI*2, y = j/256
      const sun = Math.pow(Math.max(Math.cos(x*3+1),0),8)*Math.exp(-((y-.7)**2)*130)
      const blue = .04+.69*Math.min(1,Math.max(0,6*(y-.52)))
      const horizon = 2*Math.exp(-((y-.584-.036*Math.sin(x*5))**2)*641)*(.75+.25*Math.sin(x*17))
      env.set([blue*.65+sun*5+horizon,blue*.91+sun*4.4+horizon,blue*1.24+sun*4.1+horizon*1.2,1],(j*512+i)*4)
    }
    const sky = new T.DataTexture(env,512,256,T.RGBAFormat,T.FloatType)
    sky.mapping = T.EquirectangularReflectionMapping
    sky.needsUpdate = true
    scene.environment = sky
    scene.environmentIntensity = .44
    scene.add(glb.scene, new T.HemisphereLight(0xfff9f0,0x89735c,.68))
    function sun(color,power,x,y,z){
      const light = new T.DirectionalLight(color,power)
      light.position.set(x,y,z)
      scene.add(light)
      return light
    }
    const key = sun(0xffe6c6,2.38,1.6,2.2,-1.7)
    key.castShadow = true
    Object.assign(key.shadow.camera,{left:-.72,right:.72,top:.84,bottom:-.6,near:.21,far:5.5})
    key.shadow.mapSize.set(2048,2048)
    key.shadow.radius = 4
    key.shadow.normalBias = .0024
    key.shadow.bias = -.00007
    sun(0xa6c8ff,1.46,-1,.54,-.58)
    sun(0xffefcf,1.08,-1,.88,1.8)
    // Bake a soft root shadow and a little broken moss into the review floor.
    // It isn't included in the exported model.
    const n = 1024, data = new Uint8ClampedArray(n*n*4)
    let seed = 1133
    const grid = Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)
    const at = (x,y)=>grid[(x&255)+256*(y&255)]
    function noise(x,y) {
      const i=Math.floor(x), j=Math.floor(y), a=x-i, b=y-j
      return (1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1))
    }
    for(let i=0;i<n*n;i++){
      const x=(i%n)-n/2, z=(i/n|0)-n/2, r=Math.hypot(x,z)
      const m=noise(x/59,z/88)+.7*noise(x/26,z/44)+.3*noise(x/7,z/11)
      const grit=.66*noise(x/2,z/2)+.55*noise(x,z)
      const fade=Math.min(1,Math.max(0,(r-255)/240))
      const shadow=.19+.81*T.MathUtils.smoothstep(r,167,270)
      const dapple=shadow*(1+.67*m+.64*grit)*(1-fade)+fade
      data.set([54*dapple,62*dapple,47*dapple,255],4*i)
    }
    const carpet = new T.DataTexture(new Uint8Array(data.buffer),n,n,T.RGBAFormat)
    carpet.colorSpace = T.SRGBColorSpace
    carpet.magFilter = T.LinearFilter
    carpet.minFilter = T.LinearMipmapLinearFilter
    carpet.generateMipmaps = true
    carpet.needsUpdate = true
    carpet.repeat.set(80,80)
    carpet.offset.set(-39.5,-39.5)
    const ground = new T.Mesh(new T.PlaneGeometry(160,160),new T.MeshStandardMaterial({map:carpet, roughness:.87}))
    ground.rotation.x = -Math.PI/2
    ground.receiveShadow = true
    ground.position.y = -.0001
    scene.add(ground)
    glb.scene.traverse(obj => { if(obj.isMesh) obj.castShadow = obj.receiveShadow = true })
    window.capture = view => {
      const [eye, aim, fov, time=0] = {
        open:[[.44,.65,2.46],[.05,.273,0],19.8],
        fold:[[.41,.67,2.4],[.014,.197,0],17.7,1.5],
        closed:[[.62,.96,2.4],[0,.161,0],17.1,3],
        top:[[0,3,.001],[0,0,0],21],
        roof:[[0,3,.001],[0,0,0],21,3],
        rear:[[-1.53,1.04,-1.48],[.014,.296,0],23],
        side:[[0,.55,2.43],[0,.29,0],20.5],
        opening:[[1.25,1.01,2.1],[.014,.19,0],18.4,4.23],
        front:[[2.24,1.26,.4],[0,.304,0],21],
        twilight:[[.62,.78,2.4],[0,.197,0],18.4,2.16],
        closing:[[.29,.87,2.4],[.012,.219,0],18.7,1.86],
        jaw:[[.59,.77,1.24],[.24,.375,0],24],
        pleat:[[.51,.45,1.19],[.24,.235,0],19.5,1.5],
        early:[[.55,.79,2.4],[.028,.24,0],18,1.0],
      }[view]
      camera.position.set(...eye)
      camera.lookAt(...aim)
      camera.fov = fov
      camera.updateProjectionMatrix()
      mix.setTime(time)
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
  await browser.close()
}
