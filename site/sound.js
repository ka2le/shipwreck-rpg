// A changing canopy, soft soil and nearby leaves, all generated locally.
export class Forest {
  constructor(muted) { this.muted=muted; this.nextCall=4; this.nextStep=.5; }
  start() {
    if (this.ctx) { this.ctx.resume().catch(()=>{}); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || this.muted) return;
    const c = this.ctx = new Audio();
    this.master = c.createGain();
    this.master.gain.value = .001;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -15;
    this.master.connect(limiter).connect(c.destination);
    this.master.gain.setTargetAtTime(.64,c.currentTime,.5);
    this.buffer = c.createBuffer(1,c.sampleRate*5,c.sampleRate);
    const data=this.buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    // The wood itself, so that another place can take over from it.
    this.wood=c.createGain();
    this.wood.connect(this.master);
    this.layer(200,.48,.083,-.35,this.wood);
    this.layer(820,.056,.127,.6,this.wood);
    this.layer(4200,.013,.21,-.5,this.wood);
    this.leaves=this.layer(3200,0,0,.2);
  }
  layer(hz,gain,speed,pan,into=this.master) {
    const c=this.ctx, src=c.createBufferSource(), tone=c.createBiquadFilter(), level=c.createGain();
    const stereo=c.createStereoPanner();
    stereo.pan.value=pan; src.buffer=this.buffer; src.loop=true;
    tone.type=hz<300?'lowpass':'bandpass'; tone.frequency.value=hz;
    level.gain.value=gain;
    if(speed) {
      const wind=c.createOscillator(), intensity=c.createGain();
      intensity.gain.value=gain*.55; wind.frequency.value=speed;
      wind.connect(intensity).connect(level.gain); wind.start();
    }
    src.connect(tone).connect(level).connect(stereo).connect(into);
    src.start(0,Math.random()*4);
    return level.gain;
  }
  // How much of the wood can be heard: 1 all of it, 0 nothing.
  hush(k) { this.wood?.gain.setTargetAtTime(k,this.ctx.currentTime,.35); }
  mute(on) {
    this.muted=on;
    if (this.ctx) this.master.gain.setTargetAtTime(on?0:.64,this.ctx.currentTime,.05);
  }
  pause() { this.ctx?.suspend().catch(()=>{}); }
  sound(bird,pan,delay,duration,hz,end,volume) {
    const c=this.ctx, t=c.currentTime+delay, level=c.createGain(), stereo=c.createStereoPanner();
    stereo.pan.value=pan;
    level.gain.setValueAtTime(.0001,t);
    level.gain.exponentialRampToValueAtTime(volume,t+duration*.13);
    level.gain.exponentialRampToValueAtTime(.0001,t+duration);
    level.connect(stereo).connect(this.master);
    const src=bird?c.createOscillator():c.createBufferSource();
    const filter=bird?src:c.createBiquadFilter();
    filter.frequency.setValueAtTime(hz,t);
    filter.frequency.exponentialRampToValueAtTime(end,t+duration);
    if(bird) { src.connect(level); src.start(t); }
    else {
      src.buffer=this.buffer; filter.type='lowpass';
      src.connect(filter).connect(level);
      src.start(t,Math.random()*4);
    }
    src.stop(t+duration);
  }
  update(distance,contact,moving) {
    if(!this.ctx || this.muted) return;
    const t=this.ctx.currentTime;
    this.leaves.setTargetAtTime(moving?contact*.16:0,t,.09);
    if(distance<this.nextStep-1) this.nextStep=distance+.45;
    if(distance>=this.nextStep) {
      this.nextStep=distance+.88;
      this.side = !this.side;
      const side = this.side ? .25 : -.25;
      this.sound(false,side,0,.22,285,98,.68);
      this.sound(false,side,.035,.23,1600+Math.random()*1100,430,.115);
      if(contact>.1) this.sound(false,side*2,.09,.38,6000,980,.1);
    }
    if(t>this.nextCall) {
      const pan=Math.random()*1.7-.85, f=1600+Math.random()*800;
      this.sound(true,pan,0,.18,f,f*1.35,.025);
      this.sound(true,pan,.22,.28,f*1.18,f*.89,.021);
      if(Math.random()>.52) this.sound(true,pan,.65,.19,f*1.3,f,.016);
      this.nextCall=t+7+Math.random()*12;
    }
  }
}
