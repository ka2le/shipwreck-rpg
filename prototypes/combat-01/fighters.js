import * as T from 'three'
import { Forms } from './forms.js'
import { EDGE, TIP, TRAINER, UP, vec } from './pose.js'

const brass = '#c58435', gold = '#ffd073', dark = '#1c2028', blue = '#293f50', steel = '#446174'
const strap = '#4f3026', wrap = '#a06b44', red = '#b83b28', bright = '#ed5b32'
const front = [Math.PI/2,0,0]

function torso() {
  const b = new Forms()
  b.post(dark,[0,.052,0],.17,.23,.265,8,null,[1,1,.75])
  b.post(blue,[0,.332,0],.281,.181,.45,8,null,[1,1,.755])
  b.post(steel,[0,.474,0],.223,.281,.172,8,null,[1,1,.8])
  b.post(brass,[0,.413,0],.281,.279,.026,8,null,[1,1,.806])
  b.post(strap,[0,.124,0],.211,.216,.095,9,null,[1,1,.92])
  b.box(brass,[0,.125,.184],[.109,.091,.029])
  b.box(strap,[0,.125,.202],[.072,.048,.009])
  // Concentric plates mark the breastbone.
  for (const [r,z,c] of [[.165,.186,dark],[.151,.202,brass],[.123,.218,red],[.088,.228,'#f0c083'],[.057,.241,red]]) {
    b.post(c,[0,.37,z],r,r,.024,12,front)
  }
  for(const s of [-1,1]) {
    b.box(red,[s*.064,-.037,.164],[.124,.237,.036],[0,0,s*.105])
    b.box(brass,[s*.073,-.123,.164],[.121,.017,.041],[0,0,s*.105])
    b.ball(gold,[s*.16,.519,.139],[.016,.016,.018])
  }
  b.ball(dark,[0,.589,0],[.143,.114,.137])
  b.post(red,[0,.579,0],.199,.22,.123,9,[.18,0,.14])
  b.post(bright,[0,.611,.012],.186,.21,.066,9,[-.17,0,-.099])
  b.ball(red,[.17,.575,.104],[.054,.067,.067],0)
  return b.mesh()
}

function helm() {
  const h = new Forms()
  h.post(dark,[0,-.041,0],.164,.137,.24,10)
  h.ball(steel,[0,.037,0],[.19,.166,.177],1)
  h.post(blue,[0,.036,0],.176,.199,.076,10)
  h.post(brass,[0,.016,0],.192,.21,.021,10)
  h.post(dark,[0,-.025,0],.173,.169,.069,10)
  h.post(steel,[0,-.101,.006],.178,.127,.108,10)
  for(const s of [-1,1]) {
    h.box(blue,[s*.135,-.084,.089],[.056,.124,.089],[.19,s*.547,-s*.081])
    for(let i=1;i<=3;i++) h.box(dark,[s*(.014+i*.022),-.086,.166-i*.004],[.009,.042,.013],[.43,s*.21,0])
    h.ball(gold,[s*.114,.049,.147],[.011,.011,.011])
  }
  h.box(brass,[0,.025,.18],[.042,.157,.028],[.116,0,0])
  h.box(gold,[0,.025,.197],[.039,.039,.008],[0,0,.785])
  h.post(brass,[0,.184,0],.051,.077,.068)
  h.rod(red,[0,.206,0],[.021,.285,-.058],.039,.069)
  h.rod(bright,[.021,.285,-.058],[.053,.269,-.211],.067,.053)
  h.rod(red,[.053,.269,-.211],[.096,.174,-.344],.052,.008)
  return h.mesh({specular:'#646266',shininess:30})
}

function armour() {
  const b = new Forms()
  b.ball(blue,[0,.006,0],[.166,.149,.174],1)
  b.post(steel,[0,.025,0],.136,.174,.086,8)
  b.post(brass,[0,-.031,0],.174,.174,.028)
  b.post(blue,[0,-.072,0],.144,.171,.055)
  for(const x of [-.064,.064]) b.ball(gold,[x,.039,.143],[.013,.013,.012])
  return b.mesh()
}

function limb(kind) {
  const b = new Forms()
  if (kind === 'thigh') {
    b.post('#34363c',[0,.48,0],.114,.128,.85,8)
    b.post(strap,[0,.66,0],.12,.121,.133)
    b.ball(steel,[0,.981,0],[.113,.245,.124],1)
  } else if (kind === 'shin') {
    b.post(blue,[0,.5,0],.082,.104,.92)
    for (const y of [.185,.76]) b.post(brass,[0,y,0],.104-y*.016,.113-y*.016,.076)
    b.post(strap,[0,.92,0],.092,.087,.17)
  } else if (kind === 'forearm') {
    b.post(steel,[0,.47,0],.072,.093,.805,8)
    b.post(brass,[0,.173,0],.094,.102,.094)
    b.post(brass,[0,.778,0],.079,.081,.099)
    b.ball(strap,[0,.99,0],[.092,.289,.084],1)
  } else {
    b.post('#65302b',[0,.49,0],.103,.131,.98)
    b.post(strap,[0,.68,0],.112,.119,.162)
    b.ball(dark,[0,1,0],[.093,.285,.092],1)
  }
  return b.mesh()
}

function sword(owned) {
  const b = new Forms()
  const outline = owned ? [.048,.038,.033,.026,.004] : [.052,.041,.039,.034,.004]
  const end = owned ? TIP : TRAINER
  const height = [EDGE,.176,.46,end-.167,end]
  const colors = owned ? ['#e1f3ff','#82a4bc','#35495b','#f2faff','#afc6d9','#eafaff']
    : ['#ecd8b9','#ab947c','#5c4740','#c7aa86','#866b5b','#f8e6bf']
  // Longitudinal facets give the blade its bevels and recessed fuller.
  for (const side of [-1,1]) {
    const row = i => [-1,-.72,-.224,0,.224,.72,1].map((x,j)=>[
      x*outline[i],height[i],[0,.012,.014,.006,.014,.012,0][j]*side*(i===4 ? .17 : 1)])
    for(let i=0;i<4;i++) {
      const a=row(i),c=row(i+1)
      for(let j=0;j<6;j++) b.face(colors[j],a[j],a[j+1],c[j+1],c[j])
    }
    for (const y of [.157,.188,.224]) b.box(gold,[0,y,.014*side],[.013,.013,.004],[0,0,.785])
    b.post(brass,[0,.092,.032*side],.034,.035,.016,8,front)
    b.post('#185662',[0,.092,.042*side],.022,.025,.013,6,front)
  }
  b.post(strap,[0,-.013,0],.021,.018,.222)
  b.ball(brass,[0,-.13,0],[.034,.041,.034],1)
  b.post(brass,[0,.093,0],.047,.042,.043)
  for(const s of [-1,1]) {
    b.rod(brass,[0,.094,0],[s*.103,.104,0],.031,.017)
    b.rod(gold,[s*.103,.104,0],[s*.146,.148,0],.017,.009)
    b.rod(brass,[s*.063,.104,0],[s*.021,.164,0],.013,.008)
    b.ball(gold,[s*.096,.108,0],[.026,.018,.022])
  }
  if(owned) {
    b.ball('#472c22',[.042,-.005,0],[.044,.076,.056],1)
    for (let i=0;i<4;i++) {
      const y = .048-i*.029
      b.rod(wrap,[.062,y,.01],[.018,y,-.04],.019,.015)
      b.rod(i%2 ? '#855239':wrap,[.023,y,-.037],[-.029,y,-.024],.016,.014)
      b.rod('#74432d',[-.029,y,-.024],[-.028,y,.008],.014,.013)
      b.ball('#b37b4c',[.046,y,-.014],[.017,.014,.017])
    }
    b.rod(wrap,[.054,0,.024],[.021,.046,.039],.026,.02)
    b.rod('#b27749',[.021,.046,.039],[-.029,.056,.012],.02,.016)
    b.rod(strap,[.04,-.013,.008],[.072,-.056,.087],.056,.045)
  }
  const mesh = b.mesh({side:T.DoubleSide,specular:'#777b7e',shininess:44})
  mesh.name = owned ? 'player sword' : 'guard sword'
  return mesh
}

function bracer() {
  const b = new Forms()
  b.post('#1b4a53',[0,.663,0],.106,.054,.78)
  b.post(strap,[0,.172,0],.077,.046,.38)
  for (const y of [.038,.291,.359]) b.post(brass,[0,y,0],.053+.087*y,.051+.087*y,.036)
  for (let i=0;i<7;i++) b.post(i%2 ? '#543227':'#683d29',[0,.081+i*.03,0],.056+i*.0022,.055+i*.0022,.024)
  return b.mesh()
}

function connect(mesh, a, b) {
  const dir = b.clone().sub(a)
  mesh.position.copy(a)
  mesh.scale.y = dir.length()
  mesh.quaternion.setFromUnitVectors(UP,dir.normalize())
}

function wield(mesh, pose, yaw) {
  mesh.position.copy(pose.hand)
  const { dir } = pose
  const cross = vec(Math.cos(yaw),0,Math.sin(yaw))
  cross.addScaledVector(dir,-cross.dot(dir))
  if (cross.lengthSq() < 1e-5) cross.set(0,1,0)
  cross.normalize().applyAxisAngle(dir,pose.roll)
  mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(cross,dir,cross.clone().cross(dir)))
}

export function fighters(scene) {
  const chest = torso(), head = helm(), weapon = sword(false), blade = sword(true), sleeve = bracer()
  const eyes = new Forms()
  for(const s of [-1,1]) eyes.box('#ffca69',[s*.068,-.023,.159],[.072,.012,.014],[0,s*.358,s*.167])
  const glow = eyes.mesh()
  glow.material.emissive.set('#ff9f36')
  head.add(glow)
  const shade = new T.Mesh(new T.CircleGeometry(.65,16),new T.MeshBasicMaterial({color:'#20101a',transparent:true,opacity:.26,depthWrite:false}))
  shade.rotation.x = -Math.PI/2
  shade.scale.y = .675
  scene.add(chest,head,blade,sleeve,weapon,shade)
  const limbs = [-1,1].map(() => {
    const shoe = new Forms()
    shoe.ball(strap,[0,0,.043],[.106,.096,.173],1)
    shoe.box(dark,[0,-.059,.038],[.176,.048,.246])
    const parts = { pad:armour(), arm:limb('arm'), forearm:limb('forearm'), thigh:limb('thigh'), shin:limb('shin'), shoe:shoe.mesh() }
    scene.add(...Object.values(parts))
    return parts
  })
  return game => {
    const {rig,p,o,sword} = game
    shade.position.set(o.x,.008,o.z)
    chest.position.copy(rig.pelvis)
    head.position.copy(rig.head)
    chest.quaternion.copy(rig.rot)
    head.quaternion.copy(rig.rot)
    glow.material.emissiveIntensity = 1+rig.wind*2
    for (let i=0;i<2;i++) {
      const q = limbs[i], a = rig.arms[i], l = rig.legs[i]
      q.pad.position.copy(a.shoulder)
      q.pad.quaternion.copy(rig.rot)
      connect(q.arm,a.shoulder,a.elbow)
      connect(q.forearm,a.elbow,a.fist)
      connect(q.thigh,l.thigh,l.knee)
      connect(q.shin,l.knee,l.ankle)
      q.shoe.position.copy(l.ankle)
      q.shoe.rotation.y = o.yaw + (i ? .28 : -.11)
    }
    wield(weapon,rig.sword,-o.yaw)
    wield(blade,sword,p.yaw)
    const wrist = vec(.072,-.056,.087).applyQuaternion(blade.quaternion).add(sword.hand)
    const elbow = vec(.37,.927-.53*p.fall,.043).applyAxisAngle(UP,-p.yaw).add(vec(p.x,0,p.z))
    connect(sleeve,wrist,elbow)
    const heat = Math.max(0,1-(game.time-(game.last?.time ?? -1))*5)
    chest.material.emissive.set('#d84a17').multiplyScalar(game.last?.type === 'cut' ? heat * .8 : rig.wind * .19)
    head.material.emissive.copy(chest.material.emissive)
    weapon.material.emissive.set('#db380d').multiplyScalar(rig.wind * .81)
    blade.material.emissive.set('#84b7ea').multiplyScalar(.12+(game.last?.type === 'block' ? heat : 0))
  }
}
