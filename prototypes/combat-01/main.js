import * as T from 'three'
import { DT, range, start, tick } from './duel.js'
import { EYE, TELL } from './pose.js'
import { fighters } from './fighters.js'
import { harbour } from './harbour.js'
import { Audio, sparks } from './effects.js'

const $ = id => document.getElementById(id)
const canvas = $('yard')
const sound = new Audio()
const query = new URLSearchParams(location.search)
const seed = Number(query.get('seed')) || 41
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const narrow = matchMedia('(max-width:760px),(pointer:coarse)')
let game = start('blade', seed), paused = false
let clock = 0, last = 0, kick = 0, roll = 0, turn = 0, look = 0
let strike = false, dodge = false, center = false, holding = false
let moving = null, dragging = null, stickX = 0, stickY = 0
let renderer, dome, drawActors, fx
const scene = new T.Scene(), camera = new T.PerspectiveCamera(67,1,.028,106)
camera.rotation.order = 'YXZ'
const keys = new Set()

function label(el,text) { if (el.textContent !== text) el.textContent = text }
function press(el,value) { el.setAttribute('aria-pressed',String(value)) }
function showOverlay(title,summary,guide,action) {
  label($('heading'),title)
  label($('summary'),summary)
  label($('guide'),guide)
  label($('resume'),action)
  $('overlay').hidden = !title
  $('pause').hidden = !!title
  $('repeat').hidden = !!game.end
  document.body.classList.toggle('stopped',!!title)
}
function failure(error) {
  paused = true
  showOverlay('Sparring yard unavailable','Enable WebGL 2 or try another browser, then reload.','','Reload')
  $('details').hidden = false
  label($('details').querySelector('pre'),String(error))
  $('resume').onclick = () => location.reload()
  $('actions').hidden = $('controls').hidden = true
}
function resize() {
  const width = Math.max(1,innerWidth), height = Math.max(1,innerHeight)
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio,Math.sqrt(2350000/(width*height))))
  renderer.setSize(width,height,false)
  camera.aspect = width/height
  camera.fov = T.MathUtils.clamp(69+Math.max(0,1-camera.aspect)*37,69,94)
  camera.updateProjectionMatrix()
  game.p.width = T.MathUtils.clamp(camera.aspect*1.12,.47,1)
}
function clear() {
  keys.clear()
  turn = look = stickX = stickY = 0
  strike = dodge = center = holding = false
  moving = dragging = null
  $('stick').firstElementChild.style.transform = ''
  $('guard').classList.remove('down')
}
function reset() {
  const old = game
  game = start(old.mode,seed)
  game.p.lock = old.p.lock
  game.p.width = old.p.width
  clock = kick = roll = 0
  paused = false
  clear()
  fx.clear()
  showOverlay('','','','')
  canvas.focus({preventScroll:true})
}
function pause() {
  if (game.end) return
  clear()
  paused = !paused
  if (paused) {
    const input = narrow.matches ? 'Drag the stick to move. Swipe to aim. Double-tap the view to centre.' : 'WASD moves. Aim with arrows or drag. E recentres. T toggles tracking.'
    showOverlay('Paused',input,'Blade contact tests the moving edge. Arc checks direction and reach. Take one step back and compare the same cut.','Resume')
    $('resume').focus({preventScroll:true})
  } else {
    showOverlay('','','','')
    canvas.focus({preventScroll:true})
  }
}
function select(mode) {
  game.mode = mode
  press($('blade'),mode==='blade')
  press($('arc'),mode==='arc')
}
function track() {
  game.p.lock = !game.p.lock
  press($('track'),game.p.lock)
  label($('track'),game.p.lock ? 'Track' : 'Free')
  if (game.p.lock) center = true
}
function mute() { sound.toggle(); press($('sound'),!sound.muted) }

function inputs() {
  $('blade').onclick = () => select('blade')
  $('arc').onclick = () => select('arc')
  $('repeat').onclick = reset
  $('track').onclick = track
  $('sound').onclick = mute
  $('pause').onclick = pause
  $('resume').onclick = () => game.end ? reset() : pause()
  const commands = { KeyR:reset, Escape:pause, KeyT:track, KeyM:mute, Digit1:()=>select('blade'), Digit2:()=>select('arc') }
  window.addEventListener('keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (e.code==='Space' && e.target.matches('button:focus-visible')) return
    if (e.code in commands) { commands[e.code](); e.preventDefault(); return }
    if (paused || game.end) return
    if (!['Space','KeyJ','KeyK','KeyE','KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(e.code)) return
    sound.unlock()
    keys.add(e.code)
    if (e.code==='KeyJ') strike = true
    if (e.code==='Space') dodge = true
    if (e.code==='KeyE') center = true
    e.preventDefault()
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{
    clear()
    if (!paused && !game.end && game.log.swings) pause()
  })
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && !paused && !game.end) pause()
  })
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  let lastTap = 0
  canvas.addEventListener('pointerdown',e=>{
    if (game.end || paused) return
    canvas.focus({preventScroll:true})
    sound.unlock()
    if (e.pointerType==='mouse') {
      if(e.button===0) strike = true
      if(e.button===2) holding = true
    } else {
      if (lastTap && e.timeStamp-lastTap<310) center = true
      lastTap=e.timeStamp
    }
    dragging = {id:e.pointerId,x:e.clientX,y:e.clientY}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if (!dragging || e.pointerId!==dragging.id) return
    turn += (e.clientX-dragging.x)*.0043
    look -= (e.clientY-dragging.y)*.0034
    dragging.x=e.clientX
    dragging.y=e.clientY
  })
  function endDrag(e) {
    if (dragging?.id !== e.pointerId) return
    dragging=null
    if(e.pointerType==='mouse') holding=false
  }
  canvas.addEventListener('lostpointercapture',endDrag)
  canvas.addEventListener('pointerup',endDrag)
  for (const group of [$('actions'),$('controls')]) {
    group.addEventListener('click',e=>{
      if (e.detail && !paused && !game.end) canvas.focus({preventScroll:true})
    })
  }
  const stick = $('stick')
  function moveStick(e) {
    if (moving!==e.pointerId) return
    const box = stick.getBoundingClientRect()
    const dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2
    const l=Math.max(32,Math.hypot(dx,dy))
    stickX=dx/l
    stickY=-dy/l
    stick.firstElementChild.style.transform = `translate(${stickX*32}px,${-stickY*32}px)`
  }
  stick.onpointerdown = e=>{ moving=e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e) }
  stick.onpointermove = moveStick
  stick.onlostpointercapture = e=>{
    if (moving!==e.pointerId) return
    stickX=stickY=0
    moving=null
    stick.firstElementChild.style.transform=''
  }
  for(const id of ['strike','guard','dodge']) {
    const button = $(id)
    const activate = ()=>{
      sound.unlock()
      if (id==='strike') strike=true
      if (id==='dodge') dodge=true
      if (id==='guard') holding=true
    }
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId)
      button.classList.add('down')
      activate()
    }
    button.onlostpointercapture=()=>{
      button.classList.remove('down')
      if (id==='guard') holding=false
    }
    button.onkeydown=e=>{ if(e.code==='Space'||e.code==='Enter') activate() }
    button.onkeyup=()=>{ if (id==='guard') holding=false }
  }
}

function reaction(e) {
  sound.play(e)
  fx.add(e)
  if (e.type==='hurt') { kick=.094; roll=-.056 }
  if (e.type==='block') { kick=.034; roll=.027 }
  if (e.type==='cut') { kick=.023; roll=.038*e.sign }
}

const down = code => Number(keys.has(code))
function simulate() {
  const frozen = game.stop>0
  tick(game,{
    right:stickX+down('KeyD')-down('KeyA'),forward:stickY+down('KeyW')-down('KeyS'),
    turn:turn+(down('ArrowRight')-down('ArrowLeft'))*2.56*DT,
    look:look+(down('ArrowUp')-down('ArrowDown'))*1.41*DT,
    strike,dodge,center,guard:holding||keys.has('KeyK')
  })
  if (!frozen) {
    strike=dodge=center=false
    turn=look=0
    kick*=.913
    roll*=.936
    fx.step(game)
  }
  for(const e of game.events) reaction(e)
  game.events.length=0
}

function hud() {
  const {p,o,last,time,log} = game
  $('player').value = p.health
  $('enemy').value = o.health
  const tell = o.state==='tell' || o.state==='thrust'
  $('tell').hidden=!tell
  if (tell) $('tell').lastElementChild.style.transform=`scaleX(${o.state==='thrust'?1:o.age/TELL})`
  label($('distance'),range(p,o).toFixed(2)+' m')
  let result = p.guard>.68 ? 'Guard up' : ''
  if (last && time-last.time<.79) {
    result = {cut:`${last.part}   −${last.damage}`,miss:'Miss',evade:'Evaded',block:'Blocked',hurt:`Hit   −${last.damage}`}[last.type]
  }
  label($('feedback'),result)
  const fraction = p.swing ? p.swing.age / p.swing.duration : 1
  $('recovery').firstElementChild.style.transform=`scaleX(${fraction})`
  const flash = last?.type==='hurt' ? Math.max(0,.64-(time-last.time)*2) : 0
  $('shade').style.boxShadow = flash ? `inset 0 0 22vmin 8vmin rgba(219,54,24,${flash})` : ''
  if(game.end && $('overlay').hidden && time-last.time>.68) {
    clear()
    const summary = `${log.hits} of ${log.swings} cuts landed · ${log.blocks} blocked · ${log.dodges} evaded`
    showOverlay(game.end,summary,'','Spar again')
    $('resume').focus({preventScroll:true})
  }
}

function render() {
  const {p} = game, calm = reduced ? .2 : 1
  const bob = Math.sin(p.step*6.4)*.014*Math.min(1,Math.hypot(p.vx,p.vz)*.4)
  camera.position.set(p.x,EYE + calm*bob - p.fall*.84 - p.dash*.38,p.z)
  camera.rotation.set(p.pitch - .182 + calm*kick, -p.yaw, roll*calm + p.fall*.37)
  dome.position.copy(camera.position)
  drawActors(game)
  fx.paint(game)
  hud()
  renderer.render(scene,camera)
}

function frame(now) {
  const delta = Math.min(.09,(now-last)/1000)
  last = now
  if (!paused) {
    clock += delta
    while(clock >= DT) { simulate(); clock-=DT }
    render()
  }
  requestAnimationFrame(frame)
}

try {
  renderer = new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  dome = harbour(scene,seed)
  drawActors = fighters(scene)
  fx = sparks(scene)
  inputs()
  resize()
  window.addEventListener('resize',()=>{resize();render()})
  canvas.addEventListener('webglcontextlost',()=>failure('WebGL context lost'))
  if(query.has('debug')) window.duel = {get game(){return game}, get paused(){return paused}, scene, renderer, camera, render, reset}
  requestAnimationFrame(frame)
} catch(error) {
  console.error(error)
  failure(error)
}
