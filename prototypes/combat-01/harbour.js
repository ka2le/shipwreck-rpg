import * as T from 'three'
import { Forms } from './forms.js'

function sky(scene) {
  const globe = new T.Mesh(new T.SphereGeometry(88, 32, 18), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 ray;
      void main() {
        vec3 dir = normalize(ray);
        float h = max(0.,dir.y);
        float sun = distance(normalize(vec3(-.69,.325,-1.)), dir);
        vec3 sky = mix(vec3(1.,.75,.48), vec3(.145,.405,.52), smoothstep(.015,.47,h));
        sky = mix(sky, vec3(.044,.145,.27), smoothstep(.37,.96,h));
        sky += vec3(.92,.44,.17) * pow(max(1.-sun,0.),4.);
        sky += vec3(1.,.81,.46) * (1.-smoothstep(.056,.059,sun));
        gl_FragColor = vec4(sky,1.);
        #include <colorspace_fragment>
      }
    `
  }))
  globe.renderOrder = -1
  scene.add(globe)
  return globe
}

export function harbour(scene, seed) {
  const dome = sky(scene)
  scene.fog = new T.FogExp2('#fad1ae', .032)
  const sun = new T.DirectionalLight('#ffdaac', 3.32)
  sun.position.set(-7,8,-4.5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {left:-7,right:7,top:7,bottom:-7,near:.4,far:25})
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.bias = -.00032
  sun.shadow.normalBias = .018
  const rim = new T.DirectionalLight('#ffe8ce',1.22)
  rim.position.set(1,2,4)
  scene.add(sun, rim, new T.HemisphereLight('#d4edff','#c6a284',1.57))

  let rng = seed
  const rand = () => ((rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296)
  const pick = arr => arr[Math.floor(rand()*arr.length)]
  const yard = new Forms(), far = new Forms()
  const wood = ['#80543c','#855c40','#865439','#986a4c','#81543c','#9e7052']
  const dark = '#45332c', rope = '#bb8d58', band = '#384449'
  // Grained and nailed planks.
  yard.box('#271f21',[0,-.116,0],[12,.11,12])
  for (let i=0;i<32;i++) {
    const z = (i-15.5)*.375
    const seam = -4+rand()*8
    for (const [a,b] of [[-6,seam],[seam,6]]) {
      const y = -.062 - rand()*.005
      yard.box(pick(wood),[(a+b)/2,y,z],[b-a-.012,.116,.364])
      yard.box('#b78057',[(a+b)/2,y+.053,z+.174],[b-a-.022,.011,.009])
      for (let n=0;n<4;n++) {
        const length = (.1+rand()*.65)*Math.min(b-a,2.1), x = a+rand()*(b-a-length), sz=z+rand()*.31-.155
        yard.face(pick(['#774d39','#ae7950','#6c4633']),[x,y+.059,sz],[x+length*.4,y+.059,sz+.014],[x+length,y+.059,sz])
      }
      for (const x of [a+.069,b-.069]) for (const s of [-1,1]) {
        yard.post('#423843',[x,y+.057,z+s*.108],.013,.018,.009,6)
      }
    }
  }
  for (const [r,w] of [[1.23,.03],[3.52,.045],[3.62,.016]]) {
    yard.add(new T.RingGeometry(r-w,r,72),'#dfbf8a',[0,.001,0],null,[-Math.PI/2,0,0])
  }
  for (let i=0;i<24;i++) {
    const a = i*Math.PI/12
    yard.box('#d1a26d',[3.35*Math.sin(a),.002,3.35*Math.cos(a)],[.034,.003,i%3 ? .134 : .256],[0,a,0])
  }
  const corner = (x,z) => {
    yard.post(dark,[x,.42,z],.119,.153,1.52,8)
    yard.post(band,[x,.141,z],.16,.19,.28)
    for (const y of [.48,.925,1.08]) yard.post(rope,[x,y,z],.139,.139,.068)
    yard.post('#b88452',[x,1.19,z],.123,.133,.039)
  }
  for (let n=0;n<4;n++) {
    const a = n*Math.PI/2
    const rail = (x,y) => [Math.cos(a)*x-5.67*Math.sin(a),y,-Math.sin(a)*x-5.67*Math.cos(a)]
    for (let j=0;j<4;j++) {
      const x = (j-2)*2.835
      const post = rail(x,0)
      corner(post[0],post[2])
      for (const y of [.48,.95]) {
        const point = t => rail(x+t*2.835,y-.183*Math.sin(t*Math.PI))
        for (let k=0;k<6;k++) yard.rod(rope,point(k/6),point((k+1)/6),.022)
      }
    }
  }
  for (const [x,z] of [[-3.72,-5.37],[4.36,-5.43],[4.94,3.93],[-5,3]]) {
    yard.post('#71452e',[x,2.69,z],.084,.173,5.47)
    yard.post(band,[x,.31,z],.205,.253,.66)
    for (const y of [1.32,1.41,3.18,4.52,5.34]) yard.post(rope,[x,y,z],.161,.161,.075)
    yard.rod('#a67a4b',[x-.76,3.24,z],[x+.76,3.24,z],.039)
    for (const s of [-1,1]) yard.rod(rope,[x,4.52,z],[x+.75*s,3.24,z],.016)
    const flag = (i,t) => [x+t*1.14-.57,3.21-i*.251,z+.055+.064*Math.sin(t*5+i*.52)]
    for (let i=0;i<6;i++) {
      for (let j=0;j<4;j++) {
        const u=j/4,v=(j+1)/4
        yard.face(i===4 ? '#f2b352':j%2?'#b33328':'#ca3b25',flag(i,u),flag(i+1,u),flag(i+1,v),flag(i,v))
      }
    }
    yard.face('#a63427',flag(6,0),flag(7,0),flag(6,.5))
    yard.face('#be3924',flag(6,.5),flag(7,1),flag(6,1))
  }
  for (const [x,z,y] of [[-4,-4.81,0],[-4.8,-4.74,0],[-4.46,-4.75,.94],[4.91,-3.89,0],[4.71,2.41,0],[-4.9,.45,0]]) {
    yard.post('#78442d',[x,y+.256,z],.426,.352,.512,11)
    yard.post('#986441',[x,y+.72,z],.352,.426,.42,11)
    for (const [h,r] of [[.09,.39],[.37,.432],[.654,.426],[.866,.386]]) yard.post(band,[x,y+h,z],r,r,.063,11)
  }
  const deck = yard.mesh({side:T.DoubleSide,shininess:5,specular:'#151113'})
  scene.add(deck)
  const ocean = new T.Mesh(new T.CircleGeometry(80,64), new T.MeshPhongMaterial({color:'#206e79',shininess:25}))
  ocean.rotation.x = -Math.PI/2
  ocean.position.y = -1.32
  scene.add(ocean)
  for (let i=0;i<580;i++) {
    const x=(rand()-.5)*60,z=(rand()-.5)*60, y=-1.301+rand()*.074
    const lit = Math.abs(x-z*.68) < 3 && z<0
    far.face(lit ? '#ffd28c' : pick(['#48b3b0','#9bd7d1','#287e8a']),
      [x,y,z],[x+.35,y+.028,z+.12],[x+rand()*2.2+.22,y,z])
  }
  for (let i=0;i<29;i++) {
    const a = i*.86
    if (Math.cos(a) > .84) continue
    const r = 17 + rand()*26, h = 2+rand()*10
    const x=Math.sin(a)*r,z=-Math.cos(a)*r
    for (let j=0;j<3;j++) {
      const ht = h*(.63+rand()*.44), w = 1+rand()*2.2
      const px=x+rand()*4,pz=z+rand()*3
      far.post(pick(['#364855','#426070','#455668']),[px,ht/2-2,pz],w*.68,w,ht,5,[0,0,.105])
      far.ball('#475f53',[px-.056*ht,ht-2,pz],[w*.79,.42,w*.72],0)
    }
  }
  for (let i=0;i<33;i++) {
    const a = i*.69, y = 2.4+rand()*12
    const x=Math.sin(a)*35,z=-Math.cos(a)*35
    for(let n=0;n<4;n++) far.ball('#fff3de',[x+n*1.83, y+rand(),z],[2+rand()*2,.28+rand()*.56,1.9],0)
  }
  const horizon = far.mesh({side:T.DoubleSide,shininess:0})
  horizon.castShadow = horizon.receiveShadow = false
  scene.add(horizon)
  return dome
}
