// Render the local game exports. No external textures, server or viewer needed.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const here = fileURLToPath(new URL('.', import.meta.url))
const output = 'artifacts/ventback-artist/'
const requested = process.argv.slice(2)
const views = requested.length ? requested : ['ledge', 'eye', 'above', 'guard', 'back']
const paths = new Map([
  ['/asset', process.env.VENTBACK || here + 'ventback.glb'],
  ['/nest', here + 'clutch.glb'],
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
    res.setHeader('content-type', req.url.endsWith('.js') ? 'text/javascript' : 'model/gltf-binary')
    res.end(await readFile(paths.get(req.url)))
  } else res.writeHead(404).end()
})
await mkdir(output, {recursive:true})
const nest = await readFile(paths.get('/nest')).then(()=>true,()=>false)
await readFile(paths.get('/asset'))
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(async useNest => {
    const T = await import('three')
    const { GLTFLoader } = await import('/loaders/GLTFLoader.js')
    const glb = await new GLTFLoader().loadAsync('/asset')
    const scene = new T.Scene()
    const mixer = new T.AnimationMixer(glb.scene)
    const camera = new T.PerspectiveCamera(18, 1.5, .15, 100)
    const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(1536,1024)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    scene.background = new T.Color(0x586977)
    scene.fog = new T.Fog(0x586977,16.3,46)
    scene.add(glb.scene, new T.HemisphereLight(0xe4f0ff, 0x9c95a6, 1.54))
    if (useNest) scene.add((await new GLTFLoader().loadAsync('/nest')).scene)
    scene.traverse(obj => { if(obj.isMesh) obj.castShadow = obj.receiveShadow = true })
    const sun = (color, intensity, x,y,z) => {
      const l = new T.DirectionalLight(color, intensity)
      l.position.set(x,y,z)
      scene.add(l)
      return l
    }
    const key = sun(0xffddb4, 4.12, -5,4,-3)
    key.castShadow = true
    Object.assign(key.shadow.camera, {left:-4.6,right:4.6,top:4.6,bottom:-4.6,near:.4,far:16})
    key.shadow.mapSize.set(2048,2048)
    key.shadow.normalBias = .008
    key.shadow.bias = -.00012
    key.shadow.radius = 3
    sun(0xa6c8ff, 1.32, 3,3,2)
    sun(0xffe6be, 1.22, -4,2,4)
    sun(0xaaddff,2.4,2,2,-5)
    // Bake a soft overhead silhouette onto the stage, keeping the colour
    // of the instanced creature entirely in the GLB. The rock is procedural.
    let seed=105
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const canvas=n=>Object.assign(document.createElement('canvas'),{width:n,height:n})
    const rock=canvas(1024),ctx=rock.getContext('2d')
    for(let n=4;n<=1024;n*=2) {
      const tile=canvas(n),c=tile.getContext('2d')
      const d=c.createImageData(n,n)
      for(let i=0;i<d.data.length;i+=4) {
        const a=Math.floor(255*random())
        d.data.set([a,a,a,255],i)
      }
      c.putImageData(d,0,0)
      ctx.globalAlpha=n===4?1:.27
      ctx.drawImage(tile,0,0,1024,1024)
    }
    const grain=new T.CanvasTexture(rock)
    grain.wrapS=grain.wrapT=T.RepeatWrapping
    grain.repeat.set(28,38)
    const shade=canvas(768), pen=shade.getContext('2d')
    pen.fillStyle='#fff'
    pen.fillRect(0,0,768,768)
    pen.save()
    pen.translate(381,384)
    pen.scale(206,116)
    const belly=pen.createRadialGradient(0,0,0,0,0,1)
    belly.addColorStop(0,'#000')
    belly.addColorStop(.58,'#181818')
    belly.addColorStop(1,'#fff')
    pen.fillStyle=belly
    pen.fillRect(-1,-1,2,2)
    pen.restore()
    pen.fillStyle='rgba(0,0,0,.28)'
    pen.globalCompositeOperation='darken'
    scene.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++) {
        const h=p.getY(i)
        if(h>.75)continue
        pen.globalAlpha=.49*(1-h/.765)**3
        pen.beginPath()
        pen.arc(384+76.8*p.getX(i),384+76.8*p.getZ(i),3+h*23,0,2*Math.PI)
        pen.fill()
      }
    })
    const soft=canvas(768), blur=soft.getContext('2d')
    blur.filter='invert(1) blur(4px)'
    blur.drawImage(shade,0,0)
    const ao=new T.Mesh(new T.PlaneGeometry(10,10),
      new T.MeshBasicMaterial({alphaMap:new T.CanvasTexture(soft),transparent:true,
        color:0x07080c,opacity:.91,depthWrite:false,toneMapped:false,fog:false}))
    ao.rotation.x=-Math.PI/2
    ao.position.y=-.0001
    scene.add(ao)
    const floor=new T.MeshStandardMaterial({color:0x393435,roughness:.743,map:grain,
      bumpMap:grain,bumpScale:.128})
    const ground = new T.Mesh(new T.PlaneGeometry(125,125),floor)
    ground.rotation.x = -Math.PI/2
    ground.receiveShadow = true
    ground.position.y = -.004
    scene.add(ground)
    // Soft condensation is a stage effect, independent of the animal.
    // Sample its origins on the animated joints, including the guard pose.
    const plumes=new T.Group()
    const dot=canvas(64),ink=dot.getContext('2d')
    const fade=ink.createRadialGradient(32,32,0,32,32,32)
    fade.addColorStop(0,'#fffa')
    fade.addColorStop(.46,'#fff5')
    fade.addColorStop(1,'#fff0')
    ink.fillStyle=fade
    ink.fillRect(0,0,64,64)
    const mist=new T.CanvasTexture(dot)
    const jets=[]
    const mouths=[[-.504,2.597,.672],[.169,2.32,.662],[.807,1.937,.556],[1.376,1.802,.44]]
    mouths.forEach(([x,y,z],i)=>{
      for(const sign of [-1,1]) {
        const joint=glb.scene.getObjectByName('flue'+i+'_'+sign)
        if(!joint)continue
        const jet=new T.Group()
        const point=new T.Vector3(x,y,-sign*z)
        jets.push({joint,point,jet})
        const phi=random()*6
        for(let j=0;j<82;j++) {
          const t=j/82
          const m=new T.SpriteMaterial({map:mist,depthWrite:false,transparent:true,
            opacity:(1-t)**1.4*.056, color:0xf0f6ff, toneMapped:false})
          const puff=new T.Sprite(m)
          const size=(.07+random()*.23+t*.28)*(1-i*.1)
          puff.scale.set(size,size*1.65,1)
          puff.position.set(.35*t+.042*Math.sin(t*13+phi)+.11*(random()-.5),
            t*(1.23-i*.147),.15*(random()-.5))
          jet.add(puff)
        }
        plumes.add(jet)
      }
    })
    scene.add(plumes)
    window.capture = view => {
      const [eye, aim, fov, clip, t] = {
        ledge:[[-6.43,3.82,13.54],[.23,1.24,.13],18.8],
        eye:[[-4.5,1.36,3.98],[-2.08,.93,.24],17],
        vents:[[-2.87,4.52,5.75],[-.05,1.81,.32],21],
        front:[[-12.5,4.23,1.50],[-.15,1.13,.14],20],
        side:[[0,2.8,12.41],[.19,1.22,.22],21],
        nest:[[.3,1.46,5.4],[2.25,.42,1.64],23],
        back:[[7.94,4.78,-10.91],[.15,1.04,.27],20],
        above:[[.17,12.8,.251],[.17,0,.25],22],
        guard:[[-8.37,3.83,10.96],[.12,1.24,.19],21,1,1.9],
        blink:[[-4.5,1.46,3.98],[-2.08,.99,.24],17,0,4.76],
        base:[[-.2,-13,.48],[.18,.5,.13],22],
      }[view]
      mixer.stopAllAction()
      if (clip!=null) {
        mixer.clipAction(glb.animations[clip]).play()
        mixer.setTime(t)
      }
      plumes.visible = view==='ledge'||view==='guard'
      if(plumes.visible) {
        glb.scene.updateMatrixWorld()
        for (const {jet,joint,point} of jets) {
          jet.position.copy(point).applyMatrix4(joint.matrixWorld)
          jet.scale.y=clip?1.52:1
        }
      }
      ground.visible = ao.visible = view !== 'base'
      camera.position.set(...eye)
      camera.lookAt(...aim)
      camera.fov = fov
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
    }
  },nest)
  for(const view of views) {
    const data = await page.evaluate(v => window.capture(v),view)
    await writeFile(output+view+'.jpg', Buffer.from(data, 'base64'))
    console.log(output+view+'.jpg')
  }
} finally {
  await browser?.close()
  server.close()
}
