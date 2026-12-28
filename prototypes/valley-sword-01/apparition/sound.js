// What is heard of it, all made on the spot like the rest of the forest's sounds, and heard from where it happens.
const { cos, sin, hypot, max, min }=Math;

// [far it carries in metres, layers of [delay, seconds, from Hz, to Hz, loudness, a tone instead of noise]]
const rising=[196,293.7,392,587.3,784,1174.7].map((hz,i)=>[.09*i,2.1-.12*i,hz*.985,hz,.05-.005*i,true]);
const glass=[2349,3136,3520,4186,2794,3729,4699].map((hz,i)=>[.42+.11*i,.55,hz,hz*.997,.011,true]);
const VOICES={
  drum:[46,[0,.13,190,60,1.1],[0,.16,96,52,.3,true]],
  hop:[17,[0,.12,420,140,.26]],
  crouch:[60,[0,.6,1500,300,.12],[0,.7,98,147,.05,true]],
  leap:[95,[0,.34,900,120,1.1],[.02,1.6,320,3900,.34],...rising,...glass],
  land:[120,[0,.1,2200,300,.7],[0,1.1,170,36,2.1],[0,.8,70,28,.7,true],[.05,.7,3000,500,.2]],
  hoof:[105,[0,.2,300,62,.95],[0,.16,92,44,.24,true]],
  bound:[110,[0,.3,420,70,1.2],[.05,1.1,260,1500,.3]],
  rock:[130,[0,.07,3400,900,.5],[0,.8,240,44,1.5],[0,.6,80,34,.5,true],[.2,.5,1400,300,.24],[.45,.4,1000,260,.14]],
  // A stag's bell: a chest, a throat and the breath around them.
  call:[260,[0,1.7,87,116,.2,true],[.06,1.62,174,233,.15,true],[.1,1.5,262,349,.07,true],[.12,1.4,436,582,.03,true],[0,1.6,700,420,.14],
    [1.5,1.5,118,82,.2,true],[1.52,1.42,236,164,.14,true],[1.54,1.3,354,246,.06,true],[1.5,1.5,520,260,.12]],
  leave:[80,[0,3.4,500,5200,.1],...[1567,1174.7,1046.5,784,587.3,392].map((hz,i)=>[.3+.42*i,1.9,hz,hz*.99,.03,true])],
};

export function voices({ forest,player }) {
  return (kind,site,loud=1)=>{
    if(!forest?.ctx || forest.muted) return;
    const [reach,...layers]=VOICES[kind], dx=site.x-player.x, dz=site.z-player.z, d=hypot(dx,dz);
    if(d>=reach) return;
    const pan=max(-.85,min(.85,(dx*cos(player.yaw)-dz*sin(player.yaw))/max(1,d))), near=(1-d/reach)*loud;
    for(const [start,seconds,hz,end,volume,tone=false] of layers) forest.sound(tone,pan,d/340+start,seconds,hz,end,max(.0002,volume*near));
  };
}
// The birds fall silent for some seconds.
export function hush(forest,seconds) { if(forest?.ctx) forest.nextCall=max(forest.nextCall,forest.ctx.currentTime+seconds); }
