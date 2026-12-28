import { smooth } from '../../../valley-01/util.js';

// The same low grind as the study reaches the shore about four seconds
// late. Pan it as the ridge or listener turns and stop it on a fresh walk.
export function rumble(forest,player,ridge) {
  let noise,volume,stereo;
  function start(c) {
    noise=c.createBufferSource();
    noise.buffer=forest.buffer;
    noise.loop=true;
    stereo=c.createStereoPanner();
    volume=c.createGain();
    volume.gain.value=0;
    for(const [hz,gain] of [[82,1.62],[252,.22]]) {
      const tone=c.createBiquadFilter(),level=c.createGain();
      tone.type='lowpass';
      tone.frequency.value=hz;
      level.gain.value=gain;
      noise.connect(tone).connect(level).connect(volume);
    }
    volume.connect(stereo).connect(forest.master);
    noise.start();
  }
  function stop() {
    if(!noise) return;
    const now=forest.ctx.currentTime;
    volume.gain.setTargetAtTime(0,now,.04);
    noise.stop(now+.24);
    noise=volume=stereo=null;
  }
  function update(age) {
    const c=forest.ctx;
    if(!c || forest.muted) return stop();
    const dx=ridge.x-player.x,dz=ridge.z-player.z,d=Math.hypot(dx,dz);
    const t=age-1.5-d/343;
    if(t<=0 || t>=36) return stop();
    if(!noise) start(c);
    const gain=Math.min(1.25,1800/d)*smooth(0,4,t)*smooth(36,32,t);
    const pressure=.83+.12*Math.sin(t*.82)+.05*Math.cos(t*1.77);
    const pan=(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/d;
    stereo.pan.setTargetAtTime(.8*pan,c.currentTime,.12);
    volume.gain.setTargetAtTime(gain*pressure,c.currentTime,.18);
  }
  return {update,stop};
}
