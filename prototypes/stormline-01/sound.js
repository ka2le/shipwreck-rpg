import { clamp } from '../../shared/walk.js';

// Short, unsynchronised transients on the same limited master bus as the
// valley. In the woods the report arrives back in two softer reflections.
export function gunfire(forest,player) {
  function tone(hz,end,gain,seconds,pan=0,after=0,noise=false) {
    if(!forest.ctx || forest.muted) return;
    const c=forest.ctx,t=c.currentTime+after;
    const src=noise ? c.createBufferSource():c.createOscillator();
    const env=c.createGain(), stereo=c.createStereoPanner();
    const filter=noise ? c.createBiquadFilter():src;
    if(noise) {
      src.buffer=forest.buffer;
      filter.type='lowpass';
      filter.Q.value=.7;
      src.connect(filter);
    }
    filter.frequency.setValueAtTime(hz,t);
    filter.frequency.exponentialRampToValueAtTime(end,t+seconds*.74);
    env.gain.setValueAtTime(.0001,t);
    env.gain.linearRampToValueAtTime(gain,t+.0015);
    env.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    stereo.pan.value=clamp(pan,-1,1);
    filter.connect(env).connect(stereo).connect(forest.master);
    src.start(t,noise?Math.random()*3:0);
    src.stop(t+seconds);
  }
  function clack(delay,pitch,gain) {
    tone(pitch,pitch*.2,gain,.069,.28,delay,true);
    tone(pitch*.27,pitch*.12,gain*.18,.036,.3,delay+.008);
    tone(pitch*.6,280,gain*.76,.084,.08,delay+.019,true);
  }
  function shot(slot,enemy) {
    const dx=enemy?enemy.x-player.x:0,dz=enemy?enemy.z-player.z:0;
    const d=Math.hypot(dx,dz),pan=enemy?(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/Math.max(1,d):.05;
    const volume=enemy ? .49/(1+d*.062):1;
    const pitch=(.91+Math.random()*.15)*(slot==='pistol'?1.26:enemy?.78:1);
    tone(340*pitch,52,volume*.76,.19,pan);
    tone(8800*pitch,320,volume*1.75,.12,pan,0,true);
    tone(1230*pitch,190,volume*1.37,.28,pan,.009,true);
    tone(115*pitch,46,volume*.34,.31,pan,.011);
    tone(1900*pitch,110,volume*.23,.47,pan-.27,.076+Math.random()*.015,true);
    tone(680*pitch,240,volume*.12,.63,pan+.46,.17,true);
    if(!enemy) clack(.047,5900,.24);
  }
  return {
    shot,
    switch:()=>clack(.083,2350,.34),
    reload:t=>clack(0,t<.2 ? 5200:t<.3 ? 1400:t<.7 ? 1650:t<.8 ? 890:5700,t<.6?.46:.76),
    hit(armor,kill,head) {
      tone(armor?5500:840,260,armor?.37:.2,.135,0,.02,true);
      if(armor) tone(head?2830:1340,head?2450:910,.086,.16,0,.012);
      if(kill) {
        tone(845,530,.115,.126,0,.054);
        tone(head?1670:1110,977,.082,.14,0,.119);
      }
    },
    hurt() {
      tone(128,36,.66,.29);
      tone(1500,350,.9,.16,-.16,.009,true);
    },
    clear() {
      for(const [i,f] of [587,880,1175].entries()) tone(f,f,.093,.37,0,.2+i*.075);
    }
  };
}
