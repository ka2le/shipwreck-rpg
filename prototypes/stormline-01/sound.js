import { clamp } from '../../shared/walk.js';
import { voices } from './sound/voices.js';

// Share Forest's context and master so mute, pause, recovery and browser
// activation apply to the entire scene. Only soften overlapping peaks on
// the combat bus, leaving room for the rest of the valley.
export function gunfire(forest,player) {
  const bank=voices();
  let bus,lastBurst=-1,lastPass=-1,lastHit=-1;
  function play(name,level,pitch=1,pan=0,delay=0,cutoff=0) {
    const c=forest.ctx;
    if(!c || forest.muted || c.state==='closed') return;
    if(!bus) {
      bus=c.createWaveShaper();
      bus.curve=Float32Array.from({length:1025},(_,i)=>.79*Math.tanh((i-512)/404));
      bus.connect(forest.master);
    }
    const source=c.createBufferSource(),gain=c.createGain();
    source.buffer=bank[name](c);
    source.playbackRate.value=pitch;
    gain.gain.value=level;
    let out=source;
    if(cutoff) {
      const filter=c.createBiquadFilter();
      filter.frequency.value=cutoff;
      filter.Q.value=-2;
      out=out.connect(filter);
    }
    // Keep the same equal-power law even as a guard crosses dead centre.
    if(source.buffer.numberOfChannels===1) {
      const stereo=c.createStereoPanner();
      stereo.pan.value=clamp(pan,-1,1);
      out=out.connect(stereo);
    }
    out.connect(gain).connect(bus);
    source.start(c.currentTime+delay);
  }
  function position(point) {
    if(!point) return {distance:0,pan:0,behind:0};
    const dx=point.x-player.x,dz=point.z-player.z;
    const distance=Math.hypot(dx,dz),d=Math.max(.5,distance);
    const cos=Math.cos(player.yaw),sin=Math.sin(player.yaw);
    return {distance,pan:(dx*cos-dz*sin)/d,behind:Math.max(0,(dx*sin+dz*cos)/d)};
  }
  const vary=()=>.956+Math.random()*.088;
  function shot(slot,enemy) {
    if(!forest.ctx || forest.muted) return;
    if(enemy) {
      const {distance:d,pan,behind}=position(enemy);
      const pitch=slot==='heavy'?.74:slot==='scout'?1.23:.97;
      const cutoff=10500/(1+.049*d+1.55*behind);
      play('guard',.49/(1+.056*d),pitch*vary(),pan*.87,d/343,cutoff);
      return;
    }
    const pistol=slot==='pistol',now=forest.ctx.currentTime;
    const follow=now-lastBurst<.14;
    lastBurst=now;
    play(slot,follow?.69:.79,(pistol?1.06:.97)*vary(),.052);
    play('valley',follow?.188:pistol?.31:.37,(pistol?1.22:1)*vary());
  }
  function impact(material,point) {
    const {distance:d,pan,behind}=position(point);
    if(d>56) return;
    const kind=material==='bone'?'wood':material==='ice' || material==='magic'?'metal':material;
    play(bank[kind]?kind:'stone',.38/(1+.063*d),vary(),pan*.9,.014+d/343,11300/(1+.04*d+behind));
  }
  return {
    shot,impact,
    pass(point) {
      const now=forest.ctx?.currentTime;
      if(now==null || now-lastPass<.145) return;
      const {pan,distance}=position(point);
      if(distance>1.85) return;
      lastPass=now;
      play('pass',.25/(.55+distance),vary(),pan*.82,.011);
    },
    switch() {
      play('action',.21,.63*vary(),.26);
      play('action',.32,1.08*vary(),.18,.143);
    },
    reload(t) {
      const pitch=t<.2?1.31:t<.3?.72:t<.7?.81:t<.8?.64:1.04;
      play('action',t<.6?.31:.44,pitch*vary(),t<.7?-.16:.25);
      if(t>.8) play('action',.29,1.34,.19,.059);
    },
    hit(armor,kill,head,enemy) {
      if(!forest.ctx || forest.muted) return;
      if(!armor) return impact('ground',enemy);
      // One confirmation for a chain of Stormglass hits in the same frame.
      const now=forest.ctx.currentTime;
      if(now-lastHit<.02) return;
      lastHit=now;
      const {pan}=position(enemy);
      play('armor',head?.48:.35,(head?1.3:1)*vary(),pan*.72,.045);
      if(kill) {
        play('action',.38,.79,pan*.22,.084);
        play('chime',.18,head?1.5:1,0,.112);
      }
    },
    hurt(enemy) {
      const {pan}=position(enemy);
      play('hurt',.58,vary(),pan*.54);
    },
    clear() {
      for(const [i,pitch] of [1,1.5,2].entries()) play('chime',.175,pitch,0,.22+i*.099);
    },
    launch() {
      play('throw',.38,vary(),-.29);
    },
    burst(point) {
      const {distance:d,pan}=position(point);
      const level=1/(1+.032*d),delay=Math.min(.09,d/343);
      play('thunder',.94*level,vary(),pan*.77,delay,11400/(1+.024*d));
      play('valley',.41*level,.68,0,delay+.06);
    }
  };
}
