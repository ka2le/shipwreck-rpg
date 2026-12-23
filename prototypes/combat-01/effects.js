import * as T from 'three'
import { vec, WIND, END } from './pose.js'

export class Audio {
  muted = false
  unlock() {
    if (!window.AudioContext || this.muted) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.bus = this.ctx.createGain()
      this.bus.gain.value = .52
      this.bus.connect(this.ctx.destination)
      this.noise = this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{})
  }
  toggle() {
    this.muted = !this.muted
    this.unlock()
    if (this.bus) this.bus.gain.value = this.muted ? 0 : .52
  }
  play(e) {
    if (!this.ctx || this.muted) return
    const ctx = this.ctx
    const note = (hz,end,vol,length,delay=0,noise=false) => {
      const t = ctx.currentTime + delay
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(.0001,t)
      gain.gain.exponentialRampToValueAtTime(vol,t+(noise ? .02 : .003))
      gain.gain.exponentialRampToValueAtTime(.0001,t+length)
      gain.connect(this.bus)
      const source = noise ? ctx.createBufferSource() : ctx.createOscillator()
      let tone = source
      if (noise) {
        source.buffer = this.noise
        tone = ctx.createBiquadFilter()
        tone.type = 'bandpass'
        tone.Q.value = 1.6
        source.connect(tone)
      }
      tone.frequency.setValueAtTime(hz,t)
      tone.frequency.exponentialRampToValueAtTime(end,t+length)
      tone.connect(gain)
      source.start(t)
      source.stop(t+length+.01)
    }
    if (e.type==='swing') {
      note(480,3800,.45,.24,.125,true)
      note(177,64,.135,.18,.145)
    }
    if (e.type==='thrust'||e.type==='dash') note(1700,170,.45,.24,0,true)
    if (e.type==='tell') {
      note(520,510,.133,.48)
      note(783,778,.075,.46,.085)
      note(840,2100,.18,.52,0,true)
    }
    if (e.type==='cut'||e.type==='block'||e.type==='hurt') {
      note(143,38,.51,.29)
      note(2300,160,.8,.165,0,true)
      if (e.type!=='hurt') {
        const f = e.type==='block' ? 1194 : 741
        for(const [k,v] of [[1,.164],[1.49,.072],[2.43,.04],[4.32,.032]]) note(f*k,f*k*.985,v,e.type==='block' ? .74 : .29)
      }
    }
    if(e.type==='end') for(let i=0;i<3;i++) note(e.win ? [294,440,587][i] : [196,147,98][i],e.win ? [294,440,587][i] : [196,147,98][i],.18,.75,.19+i*.109)
  }
}

export function sparks(scene) {
  const mesh = new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:'#fff2a1'}),28)
  mesh.count = 0
  mesh.frustumCulled = false
  scene.add(mesh)
  const spin = new T.Object3D()
  let chips = []
  const trail = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(24*6),3)
  trail.setAttribute('position',position)
  const triangles=[]
  for(let i=0;i<46;i+=2) triangles.push(i,i+1,i+2,i+1,i+2,i+3)
  trail.setIndex(triangles)
  const sweep = new T.Mesh(trail,new T.MeshBasicMaterial({
    color:'#fff3d4',side:T.DoubleSide,transparent:true,opacity:.195,depthWrite:false,blending:T.AdditiveBlending
  }))
  sweep.frustumCulled = false
  scene.add(sweep)
  let path=[]
  return {
    clear() { chips=[]; path=[] },
    add(e) {
      if (!e.point) return
      for(let i=0;i<24;i++) {
        const a=i*2.39
        const v=vec(Math.cos(a)*1.6+(e.sign || 0),Math.sin(a)*1.7+.51,Math.sin(i*1.76)*.85)
        chips.push({p:e.point.clone(),v:v.multiplyScalar(.39+Math.cos(i)*.27+.49),time:e.time,life:.14+(i%6)*.034})
      }
    },
    step(g) {
      const {time,sword:s,p} = g
      if (p.swing && p.swing.age>=WIND && p.swing.age<END && (p.swing.mode==='arc'||!p.swing.hit)) {
        path.push({a:s.a.clone().lerp(s.b,.14),b:s.b.clone(),time})
      }
      path=path.filter(t=>time-t.time<.073).slice(-24)
    },
    paint(g) {
      const {time} = g
      chips = chips.filter(c=>time-c.time<c.life).slice(-28)
      mesh.count=chips.length
      chips.forEach((c,i)=>{
        const t=time-c.time, k=1-t/c.life
        spin.position.copy(c.p).addScaledVector(c.v,t)
        spin.position.y-=4.6*t*t
        spin.scale.set(.006*k,.006*k,.066*k)
        spin.lookAt(spin.position.clone().add(c.v))
        spin.updateMatrix()
        mesh.setMatrixAt(i,spin.matrix)
      })
      mesh.instanceMatrix.needsUpdate=true
      path.forEach(({a,b},i)=>{ a.toArray(position.array,i*6); b.toArray(position.array,i*6+3) })
      position.needsUpdate=true
      trail.setDrawRange(0,Math.max(0,path.length-1)*6)
    }
  }
}
