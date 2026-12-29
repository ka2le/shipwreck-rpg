// Everything a small child hears when touching the pictures, made on the spot.
// "Twinkle, Twinkle, Little Star", one note for each star of the longest course.
const C=261.63, D=293.66, E=329.63, F=349.23, G=392, A=440, B=493.88;
const twinkle=[C,C,G,G,A,A,G,F,F,E,E,D,D,C,G,G,F,F,E,E].map(hz=>hz*2);
export const song=twinkle.length;

export function instruments(ctx,out) {
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate), grain=noise.getChannelData(0);
  for(let i=0;i<grain.length;i++) grain[i]=Math.random()*2-1;

  function envelope(at,length,volume,attack) {
    const level=ctx.createGain(), t=ctx.currentTime+at;
    level.gain.setValueAtTime(.0001,t);
    level.gain.exponentialRampToValueAtTime(volume,t+attack);
    level.gain.exponentialRampToValueAtTime(.0001,t+length);
    level.connect(out);
    return [level,t];
  }
  // One tone, sliding through the given pitches.
  function tone(at,length,pitches,{type='sine',volume=.3,attack=.008,filter}={}) {
    const [level,t]=envelope(at,length,volume,attack), osc=ctx.createOscillator();
    osc.type=type;
    [pitches].flat().forEach((hz,i,all)=>{
      if(i) osc.frequency.exponentialRampToValueAtTime(hz,t+length*i/(all.length-1));
      else osc.frequency.setValueAtTime(hz,t);
    });
    let last=osc;
    if(filter) {
      last=ctx.createBiquadFilter();
      last.type='lowpass';
      last.Q.value=3;
      filter.forEach((hz,i)=>i ? last.frequency.exponentialRampToValueAtTime(hz,t+length*i/(filter.length-1)) : last.frequency.setValueAtTime(hz,t));
      osc.connect(last);
    }
    last.connect(level);
    osc.start(t);
    osc.stop(t+length+.02);
    return osc;
  }
  function air(at,length,pitches,volume=.3,q=1.2) {
    const [level,t]=envelope(at,length,volume,length*.35), src=ctx.createBufferSource(), band=ctx.createBiquadFilter();
    src.buffer=noise;
    src.loop=true;
    band.type='bandpass';
    band.Q.value=q;
    pitches.forEach((hz,i)=>i ? band.frequency.exponentialRampToValueAtTime(hz,t+length*i/(pitches.length-1)) : band.frequency.setValueAtTime(hz,t));
    src.connect(band).connect(level);
    src.start(t);
    src.stop(t+length+.02);
  }
  const bell=(at,hz,volume=.3,length=1.1)=>{
    tone(at,length,hz,{volume});
    tone(at,length*.55,hz*2,{volume:volume*.35});
    tone(at,length*.2,hz*4.07,{volume:volume*.14,attack:.003});
  };
  // The octave above keeps low notes audible on a phone's small speaker.
  const wood=(at,hz,volume=.4,length=.34)=>{
    tone(at,length,hz,{type:'triangle',volume,attack:.004});
    tone(at,length*.7,hz*2,{volume:volume*.4,attack:.004});
    tone(at,.09,hz*3.9,{volume:volume*.4,attack:.002});
  };
  // A spring that quivers less and less: boing!
  const spring=(at,hz,volume=.3,length=.46)=>{
    const osc=tone(at,length,[hz*.6,hz*1.5,hz*1.15,hz],{type:'triangle',volume}), t=ctx.currentTime+at;
    const quiver=ctx.createOscillator(), depth=ctx.createGain();
    quiver.frequency.value=21;
    depth.gain.setValueAtTime(hz*.32,t);
    depth.gain.exponentialRampToValueAtTime(1,t+length);
    quiver.connect(depth).connect(osc.frequency);
    quiver.start(t);
    quiver.stop(t+length);
  };
  const horn=(at,length,hz,volume=.13)=>{
    for(const off of [.997,1.003]) tone(at,length,hz*off,{type:'sawtooth',volume,attack:.025,filter:[900,2600,1100]});
  };

  const chirp=(at,from,to,length=.09)=>tone(at,length,[from,to],{volume:.16,attack:.02});
  const bubble=(at,hz)=>tone(at,.11,[hz,hz*2.4],{volume:.34,attack:.02});

  return {
    // The courses
    forest() { wood(0,G,.3); wood(.11,B,.3); chirp(.2,2300,3200); chirp(.33,2700,3500); chirp(.45,3300,2300,.16); },
    weave() {
      for(const [at,hz,volume] of [[0,150,.34],[.3,225,.26]]) tone(at,.28,[hz,hz*1.6,hz*1.05],{type:'sawtooth',volume,attack:.05,filter:[260,1500,320]});
    },
    rush() { air(0,.7,[700,2600,1100],.2,2); [G,E,C,G/2].forEach((hz,i)=>bell(.07+i*.09,hz*4,.16,.7)); },
    reef() { [330,430,290,520,680].forEach((hz,i)=>bubble(i*.1+(i%2)*.025,hz)); },
    candy() { tone(0,.06,[950,260],{volume:.4}); [C,E,G,C*2].forEach((hz,i)=>bell(.07+i*.065,hz*4,.17,.5)); },
    // The animals
    gentle() { wood(0,G/2,.55,.5); wood(.44,E/2,.55,.6); },
    breezy() { spring(0,G*.9,.34); spring(.27,G*1.35,.34); },
    speedy() { air(0,.4,[500,5200,1500],.75,1.1); tone(.02,.24,[240,1300],{type:'triangle',volume:.15,attack:.06}); },
    // In the air
    start() {
      [G,C*2,E*2].forEach((hz,i)=>horn(i*.115,.15,hz));
      for(const hz of [C*2,E*2,G*2]) horn(.345,.62,hz,.085);
      bell(.345,C*4,.16);
    },
    cue() { bell(0,E*2,.2,.5); },
    turn() { air(0,.34,[600,2600,900],.6,1.3); },
    star(i) { bell(0,twinkle[i%song],.42,1.2); bell(.07,twinkle[i%song]*2,.1,.6); },
    wrong() { wood(0,F,.26); wood(.13,D,.26); },
    miss() { wood(0,D,.26); wood(.15,F,.26); wood(.3,A,.26); },
    bump() { air(0,.2,[900,260],.6,.8); spring(.03,270,.42,.6); },
    // Afterwards
    end() { [C,E,G,C*2].forEach((hz,i)=>bell(i*.07,hz*2,.2)); },
    perfect() {
      [C,D,E,G,A,C*2,D*2,E*2,G*2,A*2,C*4].forEach((hz,i)=>bell(i*.05,hz*2,.12,.9));
      for(const hz of [C,E,G,C*2]) bell(.62,hz*2,.13,2);
    },
    // Buttons
    tap() { wood(0,C*2,.34); },
    ready() { bell(0,G*2,.15,.5); bell(.1,C*4,.15,.7); },
  };
}

export function createSounds(muted) {
  let ctx, out, play, waiting;
  function wake() {
    const Audio=window.AudioContext || window.webkitAudioContext;
    if(muted || !Audio) return false;
    // Browsers hold sound back until a finger has been lifted once.
    if(!ctx && navigator.userActivation?.hasBeenActive===false) return false;
    if(!ctx) {
      ctx=new Audio();
      out=ctx.createGain();
      out.gain.value=1.25;
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-12;
      out.connect(limiter).connect(ctx.destination);
      play=instruments(ctx,out);
    }
    if(ctx.state!=='running') ctx.resume().catch(()=>{});
    return true;
  }
  // Keep the very first sound for that moment. Which event counts as lifted
  // differs between phones.
  for(const type of ['pointerup','touchend','click','keydown']) {
    addEventListener(type,()=>{
      const [name,i]=waiting ?? [];
      waiting=null;
      if(wake() && name) play[name](i);
    },true);
  }
  return {
    play(name,i) {
      if(wake()) play[name]?.(i);
      else if(!muted && name!=='ready') waiting=[name,i];
    },
    mute(on) { muted=on; if(on) { waiting=null; ctx?.suspend().catch(()=>{}); } },
    rest() { ctx?.suspend().catch(()=>{}); },
  };
}
