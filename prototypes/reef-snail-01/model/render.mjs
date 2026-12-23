// Render the exported glTF files, including their first animation clip, in isolation.
// node prototypes/reef-snail-01/model/render.mjs [hero side front rear top sole]
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const output = 'artifacts/snail-artist/'
const views = process.argv.length > 2 ? process.argv.slice(2) : ['hero','side','front','rear','top','sole','late']
const assets = new Map([
  ['/amber',here+'reef-snail.glb'], ['/turquoise',here+'reef-snail-turquoise.glb'],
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
    if (!assets.has(url)) return route.abort()
    await route.fulfill({ contentType:url.endsWith('.js')?'text/javascript':'model/gltf-binary',
      body:await readFile(assets.get(url)) })
  })
  page.on('pageerror', console.error)
  page.on('console',m=>{ if (m.type()==='error') console.error(m.text()) })
  await page.goto('http://snail.test/')
  await page.evaluate(async () => {
    const T = await import('three')
    const { GLTFLoader } = await import('/loaders/GLTFLoader.js')
    const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(1440,960)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const scene = new T.Scene()
    scene.background = new T.Color(0x243330)
    const camera = new T.PerspectiveCamera(20,1.5,.003,5)

    // Soft, broken bands of sky reflecting in the foot and polished nacre.
    const env = new Float32Array(512*256*4)
    for (let j=0;j<256;j++) for(let i=0;i<512;i++) {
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
    scene.environmentIntensity = .43
    scene.add(new T.HemisphereLight(0xfff9f0,0x89735c,.52))
    function sun(color,power,x,y,z){
      const light = new T.DirectionalLight(color,power)
      light.position.set(x,y,z)
      scene.add(light)
      return light
    }
    const key = sun(0xffe6c6,1.42,.38,.77,.24)
    key.castShadow = true
    Object.assign(key.shadow.camera,{left:-.14,right:.14,top:.14,bottom:-.14,near:.21,far:1.55})
    key.shadow.mapSize.set(2048,2048)
    key.shadow.radius = 4
    key.shadow.normalBias = .00036
    sun(0xaccaff,2.61,-.72,.35,-.3)
    sun(0xc9ecff,1.06,.39,.2,-.55)

    // The stone and the winding, freshly scraped strip are separate scenery.
    // The downloadable animal contains no ground or lights.
    const size = 1536
    const color = new Uint8ClampedArray(size*size*4), bump = new Uint8ClampedArray(color.length)
    let seed = 11203
    const noise = Float32Array.from({ length:65536 },()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)
    const sample = (x,y)=>noise[(x&255)+((y&255)<<8)]
    function n(x,y){
      const u=Math.floor(x), v=Math.floor(y), a=x-u, b=y-v
      return (1-b)*((1-a)*sample(u,v)+a*sample(u+1,v))+b*((1-a)*sample(u,v+1)+a*sample(u+1,v+1))
    }
    for(let i=0;i<size*size;i++){
      const x=(i%size)*500/size-250, z=250-((i/size)|0)*500/size
      const grit=n(x*1.6,z*1.6)
      const stone=n(.015*x,.028*z)+.61*n(x*.053,z*.084)+.44*n(x*.13,z*.22)+.38*n(x*.35,z*.39)+.31*grit
      const slick=Math.sin(x*.053)*21+8*Math.sin(.096*x+.31)+6
      const moss=n(.012*x+4,.015*z)+.27*n(.026*x,.046*z)+.18*stone+.072*grit
      const scraped=x<92 && Math.abs(z-slick+stone*2)<12
      const food=Math.exp(-((x-99)**2+(z-2)**2)/611)
      const film = scraped ? 0 : Math.max(0,Math.min(1,6*(moss-.108)+food*3.1))
      const mineral = 40+55*stone+21*grit
      color.set([mineral+film*(35+35*grit),mineral*1.06+film*(51+36*grit),
         mineral*1.12-film*24,255],i*4)
      const h=136+76*stone+32*grit+film*(22+55*grit)
      bump.set([h,h,h,255],i*4)
    }
    const layer = data=>{
      const texture = new T.DataTexture(new Uint8Array(data.buffer),size,size)
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.repeat.set(9,9)
      texture.generateMipmaps=true
      texture.minFilter=T.LinearMipmapLinearFilter
      texture.magFilter=T.LinearFilter
      texture.anisotropy=4
      texture.needsUpdate=true
      return texture
    }
    const rock = layer(color)
    rock.colorSpace = T.SRGBColorSpace
    const ground = new T.Mesh(new T.PlaneGeometry(4.5,4.5),
      new T.MeshStandardMaterial({map:rock,bumpMap:layer(bump),bumpScale:.009,roughness:.91}))
    ground.rotation.x = -Math.PI/2
    ground.receiveShadow = true
    ground.position.y = -.00010
    scene.add(ground)
    const contact = new T.Mesh(new T.PlaneGeometry(.244,.194),
      new T.ShaderMaterial({transparent:true,depthWrite:false,
        vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 v; void main(){float r=length(v-.5); gl_FragColor=vec4(.008,.009,.006,.93*(1.-smoothstep(.247,.423,r)));}'}))
    contact.rotation.x = -Math.PI/2
    contact.position.set(-.013,-.00004,0)
    scene.add(contact)
    const mouth = contact.clone()
    mouth.position.set(.088,-.000031,.001)
    mouth.scale.set(.067,.126,1)
    scene.add(mouth)
    scene.fog = new T.Fog(0x263632,.492,.862)
    let gltf,mixer
    window.load = async variant => {
      if(gltf) scene.remove(gltf.scene)
      gltf = await new GLTFLoader().loadAsync('/'+variant)
      scene.add(gltf.scene)
      gltf.scene.traverse(o=>{ if(o.isMesh)o.castShadow=o.receiveShadow=true })
      mixer = new T.AnimationMixer(gltf.scene)
      mixer.clipAction(gltf.animations[0]).play()
    }
    window.capture = view => {
      const [eye,aim,fov=20,time=0] = {
        hero:[[.353,.153,.279],[.005,.036,0]],
        side:[[0,.115,.465],[.004,.037,0]],
        front:[[.402,.133,.003],[.004,.037,0]],
        rear:[[-.297,.213,-.242],[-.008,.038,0]],
        top:[[0,.615,.002],[.004,.002,0]],
        sole:[[0,-.653,.005],[.003,.022,0]],
        face:[[.243,.075,.078],[.084,.018,0],21,.9],
        late:[[.353,.153,.279],[.005,.036,0],20,3.8],
        quarter:[[.319,.182,.314],[.005,.036,0]]
      }[view]
      ground.visible = contact.visible = mouth.visible = view!=='sole'
      const vertical = view==='top' || view==='sole'
      scene.fog.near = vertical ? .79 : .492
      scene.fog.far = vertical ? 1.5 : .862
      camera.position.set(...eye)
      camera.lookAt(...aim)
      camera.fov=fov
      camera.updateProjectionMatrix()
      mixer.setTime(time)
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.962).split(',')[1]
    }
  })
  for(const variant of ['amber','turquoise']) {
    await page.evaluate(v=>window.load(v),variant)
    for (const view of views) {
      const data = await page.evaluate(v=>window.capture(v),view)
      const path=output+variant+'-'+view+'.jpg'
      await writeFile(path,Buffer.from(data,'base64'))
      console.log(path)
    }
  }
} finally {
  await browser.close()
}
