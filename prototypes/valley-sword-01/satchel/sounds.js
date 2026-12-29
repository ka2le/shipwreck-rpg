import { Sound } from '../sword/audio.js';

const METAL={coin:[2350,.5],key:[2900,.35],bell:[1180,1.7],ring:[3100,.3],compass:[1900,.35],spyglass:[1500,.35],astrolabe:[1650,.8],crown:[1320,.5],locket:[3300,.4],nautilus:[1750,.6],sword:[1240,1.1]};
const GLASS={pearl:[2700,.3],seaglass:[2500,.4],cup:[1850,.6],float:[1450,.5],bottle:[1580,.5],potion:[1700,.35],idol:[620,.22],flame:[2093,.7],reach:[2637,.8],ward:[1760,.8],haste:[2349,.7],life:[1976,.8]};

export function satchelSounds(forest) {
  const s=new Sound(forest);
  function ring(o,id,gain,at=0) {
    const [hz,time]=METAL[id] ?? GLASS[id] ?? [2217,.7];
    s.tone(o,{at,time,from:hz*1.006,till:hz,gain});
    s.tone(o,{at:at+.004,time:time*.6,from:hz*2.41,till:hz*2.4,gain:gain*.45});
    if(METAL[id]) s.tone(o,{at:at+.007,time:time*.42,from:hz*3.9,till:hz*3.87,gain:gain*.22});
  }
  function leather(o,at,up) {
    s.hiss(o,{at,time:.2,from:up ? 520 : 900,till:up ? 1100 : 380,q:1.4,gain:.2,attack:.05});
    for(let i=0;i<4;i++) s.tone(o,{at:at+.02+i*.031,time:.035,from:(up ? 170 : 240)+i*(up ? 26 : -20),gain:.05,type:'sawtooth'});
  }
  const act=play=>(...args)=>{ if(s.ctx) play(s.out(0,1),...args); };
  return {
    open:act(o=>{ s.hiss(o,{time:.03,from:3600,q:5,gain:.3}); s.tone(o,{time:.09,from:2100,till:1900,gain:.05}); leather(o,.05,true); }),
    shut:act(o=>{ leather(o,0,false); s.hiss(o,{at:.17,time:.03,from:3000,q:5,gain:.32}); s.tone(o,{at:.17,time:.12,from:230,till:120,gain:.24}); }),
    lift:act((o,id)=>{ s.hiss(o,{time:.12,from:900,till:1900,q:1,gain:.07,attack:.03}); ring(o,id,.085,.03); }),
    back:act(o=>{ s.hiss(o,{time:.1,from:1300,till:420,q:1,gain:.13}); s.tone(o,{at:.05,time:.09,from:190,till:110,gain:.2}); }),
    // It drops in among the others.
    keep:act((o,id,first)=>{
      ring(o,id,.12); leather(o,.09,false);
      if(first) [0,4,7,12].forEach((n,i)=>s.tone(o,{at:.05+i*.085,time:.9,from:659.3*2**(n/12),gain:.05,type:'triangle',attack:.012}));
    }),
    drink:act(o=>{
      s.tone(o,{at:.16,time:.07,from:300,till:900,gain:.42});
      s.hiss(o,{at:.16,time:.05,from:1500,q:1.5,gain:.4});
      for(let i=0;i<3;i++) { const at=.42+i*.19; s.tone(o,{at,time:.1,from:170,till:330,gain:.3}); s.hiss(o,{at:at+.03,time:.08,from:480,till:900,q:4,gain:.26}); }
      [0,7,12].forEach((n,i)=>s.tone(o,{at:.75+i*.09,time:1,from:523.3*2**(n/12),gain:.036,type:'triangle',attack:.05}));
    }),
    refuse:act(o=>{ for(const at of [0,.17]) s.tone(o,{at,time:.13,from:82,till:52,gain:.5}); })
  };
}
