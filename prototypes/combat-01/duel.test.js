import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, tick, DT, range } from './duel.js'
import { vec, EDGE, TIP, playerPose } from './pose.js'
import { sweep } from './contact.js'

function run(g, seconds, input = () => ({})) {
  for (let i=0; i<Math.round(seconds/DT); i++) tick(g,input(g,i))
  return g
}
function opening(mode, extraDistance = 0, pitch = 0) {
  const g = start(mode)
  g.p.z += extraDistance
  g.p.pitch = pitch
  return run(g,.5,(_,i)=>({strike:i===0}))
}

test('sweep resolves earliest impact, even for crossings entirely between poses', () => {
  const blade = x => ({a:vec(x,0,0),b:vec(x,2,0),r:.02})
  const body = (x,part) => ({a:vec(x,1,0),b:vec(x,1,0),r:.08,part})
  const hit = sweep(blade(-2),blade(2),[body(.5,'late'),body(-.5,'first')],[body(.5,'late'),body(-.5,'first')])
  assert.equal(hit.part,'first')
  assert.ok(Math.abs(hit.t-.35)<.00001)
  assert.ok(Math.abs(hit.point.x+.58)<.00001)
  assert.ok(sweep(blade(0),blade(0),[body(1)],[body(-1)]))
  assert.equal(sweep(blade(0),blade(.2),[body(1)],[body(.9)]),null)
})

test('the collision segment is fixed to the rendered blade, from guard to tip', () => {
  const {p} = start()
  p.yaw = .7
  p.pitch = .18
  for (const side of [-1,1]) for (let age=0;age<.77;age+=DT) {
    p.swing = {side,age}
    const {hand,a,b,dir} = playerPose(p,age)
    assert.ok(hand.clone().addScaledVector(dir,EDGE).distanceTo(a)<1e-10)
    assert.ok(hand.clone().addScaledVector(dir,TIP).distanceTo(b)<1e-10)
  }
})

test('blade distinguishes real height and reach where the angular fan still hits', () => {
  assert.equal(opening('blade').last.part,'Shoulder')
  assert.equal(opening('blade',0,.23).last.part,'Head')
  assert.equal(opening('blade',0,-.33).last.part,'Leg')
  for (const [extra,pitch] of [[.5,0],[0,.65]]) {
    assert.equal(opening('blade',extra,pitch).last.type,'miss')
    assert.equal(opening('arc',extra,pitch).last.type,'cut')
  }
  assert.equal(opening('arc',1.3).last.type,'miss')
})

test('one impact per cut, resistance stops the sword, the return cut staggers the opposite way', () => {
  const g = start()
  tick(g,{strike:true})
  run(g,.28)
  assert.equal(g.log.hits,1)
  assert.ok(g.last.speed>10)
  assert.ok(g.sword.b.distanceTo(g.last.point)<.12)
  const tip = g.sword.b.clone()
  tick(g)
  assert.deepEqual(tip,g.sword.b)
  run(g,.54)
  assert.equal(g.log.hits,1)
  assert.ok(g.o.x<0)
  assert.equal(g.p.swing,null)
  tick(g,{strike:true})
  run(g,.47)
  const hits=g.events.filter(e=>e.type==='cut')
  assert.deepEqual(hits.map(e=>e.sign),[-1,1])
})

test('the tell precedes a damaging thrust, a real blade block, or a spatial dodge', () => {
  const hurt = run(opening('blade'),1.73)
  assert.ok(hurt.p.health<100)
  assert.ok(hurt.events.find(e=>e.type==='tell').time<hurt.events.find(e=>e.type==='hurt').time)
  const blocked = run(opening('blade'),1.73,()=>({guard:true}))
  assert.equal(blocked.p.health,100)
  assert.equal(blocked.log.blocks,1)
  assert.equal(blocked.last.contact,true)
  const dodge = run(opening('blade'),1.73,g=>({dodge:g.o.state==='tell'&&g.o.age>.68}))
  assert.equal(dodge.p.health,100)
  assert.equal(dodge.log.dodges,1)
  assert.ok(dodge.p.x>.7)
})

test('same opening repeats deterministically and free aim stays free', () => {
  const fight = () => run(start('blade',41),8,()=>({strike:true}))
  const a=fight(),b=fight()
  assert.deepEqual(a.events,b.events)
  assert.equal(a.end,'Guard defeated')
  const g=start()
  g.p.lock=false
  tick(g,{turn:.58})
  run(g,1,()=>({right:1}))
  assert.equal(g.p.yaw,.58)
  assert.ok(range(g.p,g.o)>1.68)
  assert.equal(g.o.state,'wait')
  assert.equal(run(opening('blade'),12).end,'You fell')
})
