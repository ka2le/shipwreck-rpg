const {cos,sin,hypot,max,min}=Math;

// [far it carries in metres, layers of [delay, seconds, from Hz, to Hz, loudness, a tone instead of noise]]
const VOICES={
  gust:[999,[0,2.8,241,74,1.17],[.32,2.2,1900,280,.26],[.65,1.8,135,49,.073,true],[1.42,3.1,410,67,1.32],[1.55,2.4,87,38,.079,true]],
  whistle:[23,[0,.82,2700,650,.16]],
  drop:[30,[0,1.35,1500,340,.2],[0,1.35,620,250,.035,true]],
  fish:[23,[0,.26,430,77,1.44],[.018,.58,5200,1100,.29]],
  plank:[27,[0,.32,760,129,1.01],[.018,.23,183,114,.18,true],[.26,.17,640,220,.61]],
  barrel:[34,[0,.34,420,74,1.5],[.01,.3,128,62,.34,true],[.2,.22,300,110,.7],[.44,.16,360,150,.4]],
  crate:[34,[0,.3,900,110,1.4],[.01,.24,150,80,.26,true],[.12,.2,2600,500,.3],[.3,.18,520,170,.5]],
  chest:[34,[0,.34,520,90,1.5],[.01,.3,140,66,.3,true],[.06,.3,3400,1500,.16],[.16,.42,1900,1750,.03,true]],
  smash:[24,[0,.12,3600,900,1.1],[.01,.3,900,160,1.3],[.05,.12,2400,700,.6],[.13,.14,1500,420,.5],[.24,.2,800,200,.42],[.02,.22,170,70,.3,true]],
  clink:[21,[0,.17,460,150,.5],[0,.34,2140,2110,.075,true],[.004,.2,3390,3350,.05,true],[.2,.1,520,190,.22],[.2,.22,2290,2270,.034,true],[.36,.12,2360,2350,.014,true]],
  far:[125,[0,.9,150,40,.95],[0,.7,62,30,.2,true]],
  heavy:[110,[0,.09,3200,500,1.1],[0,1.7,190,34,2.6],[0,1.15,74,25,.95,true],[.1,.6,900,120,1.1],[.34,.5,520,90,.7],[.7,1.6,240,60,.5]],
  creak:[46,[0,.55,210,96,.12,true],[.28,.5,330,140,.09,true],[.1,.7,1300,320,.16]],
  thunder:[999,[0,.5,900,120,.5],[.05,3.6,170,38,1.9],[.3,2.6,62,29,.16,true],[1.1,3,120,40,1.1]],
};

// Everything a storm is heard by, on the forest's own bus.
export function voices({forest,player}) {
  return (kind,site=player,loud=1,delay=0)=>{
    if(!forest?.ctx || forest.muted) return;
    const [reach,...layers]=VOICES[kind], dx=site.x-player.x, dz=site.z-player.z, d=hypot(dx,dz);
    if(d>=reach) return;
    const pan=max(-.85,min(.85,(dx*cos(player.yaw)-dz*sin(player.yaw))/max(1,d))), near=(1-d/reach)*loud;
    for(const [start,seconds,hz,end,volume,tone=false] of layers) forest.sound(tone,pan,delay+start,seconds,hz,end,max(.0002,volume*near));
  };
}
