// Render the short layers once. A burst only needs buffer playback, even
// when several weapons, their actions and the valley echoes overlap.
const rate=32000;
const {PI,exp,sin,random,min,tanh}=Math;
const between=(a,b)=>a+random()*(b-a);

function render(length,compose) {
  const data=new Float32Array(Math.ceil(length*rate));
  // Two low-pass poles tame the hiss above the chosen band. Subtract the
  // slow component below it. Rise and decay are in milliseconds.
  function air(at,low,high,level,decay,rise=.4) {
    const a=1-exp(-2*PI*high/rate),b=1-exp(-2*PI*low/rate);
    const fall=exp(-1000/(decay*rate)), attack=exp(-1000/(rise*rate));
    const start=Math.round(at*rate/1000),end=min(data.length,start+Math.ceil((rise+6*decay)*rate/1000));
    let mid=0,smooth=0,base=0,gain=level*Math.sqrt(rate/high),fade=1;
    for(let i=start;i<end;i++) {
      mid+=a*(random()*2-1-mid);
      smooth+=a*(mid-smooth);
      base+=b*(smooth-base);
      data[i]+=(smooth-base)*gain*(1-fade);
      gain*=fall;
      fade*=attack;
    }
  }
  function ring(at,hz,level,decay,rise=.3) {
    const start=Math.round(at*rate/1000),end=min(data.length,start+Math.ceil((rise+6*decay)*rate/1000));
    for(let i=start;i<end;i++) {
      const t=(i-start)/rate;
      data[i]+=level*sin(2*PI*hz*t)*exp(-1000*t/decay)*(1-exp(-1000*t/rise));
    }
  }
  compose(air,ring);
  // Remove subsonic drift and round the largest pressure spikes. Keep
  // the variation between takes instead of peak-normalising each one.
  let base=0;
  for(let i=0;i<data.length;i++) {
    const wave=tanh(data[i]);
    base+=.006*(wave-base);
    data[i]=(wave-base)*min(1,(data.length-i)/240);
  }
  return data;
}

function report(pistol,distant) {
  return render(distant?.57:.27,(air,ring)=>{
    // Supersonic crack, pressure in the low mids, then expanding gas.
    air(0,1400,11900,1.57,pistol?6:5,.07);
    air(.3,430,pistol?6900:4300,1.36,pistol?8:13,.18);
    air(1,105,pistol?1320:760,1.58,pistol?16:25,1.1);
    air(3,43,260,1.28,pistol?26:34,2);
    ring(.8,pistol?129:87,1.15,21);
    ring(3,pistol?84:60,.67,25);
    air(between(5,9),220,2150,.98,9,.24);
    air(between(12,21),130,890,.58,22,1.5);
    air(between(14,22),480,pistol?5300:3800,pistol?.81:.54,pistol?11:21,.5);
    if(distant) {
      air(between(39,58),100,1400,.48,51,3);
      air(79,48,480,.52,96,23);
      return;
    }
    // The reciprocating slide is more exposed than the Kestrel's bolt.
    const stop=pistol?74:44;
    air(stop-13,900,5200,.24,10,3);
    air(stop,630,7400,pistol?.85:.39,3,.1);
    air(stop+2,170,1350,pistol?.71:.48,7);
    ring(stop+2,pistol?796:617,.14,9);
    air(stop+between(7,11),1100,6100,.28,5);
  });
}

// Different first returns on either side of the listener, followed by
// a diffuse low roll. There is no pitched ringing on the muzzle sound.
function hillside() {
  return render(.96,air=>{
    air(between(27,41),135,3700,.52,24,3);
    air(between(49,72),100,1650,.64,37,2);
    air(between(91,124),160,2630,.58,53,3);
    air(51,48,610,.65,139,25);
    air(between(151,187),65,1070,.58,101,4);
    air(between(205,241),115,1490,.32,61,3);
    air(211,43,375,.43,170,47);
  });
}

function action() {
  return render(.19,(air,ring)=>{
    air(0,850,9200,.88,4,.1);
    air(1,200,1560,.87,10);
    ring(1,between(490,570),.3,11);
    ring(1,between(1570,1800),.23,7);
    air(6,1400,7800,.29,19,3);
    const latch=between(15,27);
    air(latch,450,6300,.86,5,.12);
    air(latch+2,130,920,.77,10);
    air(latch+11,1150,4800,.34,4);
  });
}

function impact(kind) {
  return render(.35,(air,ring)=>{
    if(kind==='water' || kind==='snow') {
      air(0,82,680,.94,24);
      air(5,400,6300,.48,66,8);
      if(kind==='water') for(let i=0;i<11;i++) air(between(19,198),330,2600,.45,8);
      return;
    }
    const metal=kind==='metal', armor=kind==='armor', wood=kind==='wood', dirt=kind==='ground';
    air(0,390,dirt?1640:8600,1.1,7,.16);
    air(1,78,wood?560:890,1.36,17);
    if(metal || armor) {
      ring(0,530,.47,metal?37:11);
      ring(2,1343,.33,metal?49:17);
      ring(0,2992,.23,18);
      air(18,580,4700,.7,9);
    }
    if(wood) {
      ring(0,293,.76,12);
      air(10,420,2900,1,7);
    }
    // Loose grit, splinters or fragments of the plate breaking away.
    for(let i=0;i<8;i++) air(between(10,125),280,dirt?1600:5700,.46*(1-i/9),between(2,9));
  });
}

function thunder() {
  return render(1.7,(air,ring)=>{
    air(0,1000,11200,1.67,9,.08);
    air(1,155,2250,1.48,38);
    air(7,34,285,1.85,119,6);
    ring(7,59,1.46,57,3);
    for(let i=0;i<17;i++) {
      const t=between(17,365),level=1-t/440;
      air(t,560,9600,1.2*level,6);
      ring(t,between(1630,3100),.23*level,27);
    }
    air(90,63,930,.91,102,2);
    air(162,32,175,.93,252,31);
    air(347,78,540,.55,145,27);
  });
}

export function voices() {
  const bank={};
  function add(name,count,make,stereo=false) {
    const takes=Array.from({length:count},()=>({channels:stereo?[make(),make()]:[make()]}));
    let next=0;
    bank[name]=ctx=>{
      const take=takes[next];
      next=(next+1)%count;
      if(!take.buffer) {
        const {channels}=take;
        take.buffer=ctx.createBuffer(channels.length,channels[0].length,rate);
        channels.forEach((data,i)=>take.buffer.copyToChannel(data,i));
        take.channels=null;
      }
      return take.buffer;
    };
  }
  add('rifle',5,()=>report(false,false));
  add('pistol',4,()=>report(true,false));
  add('guard',4,()=>report(false,true));
  add('valley',3,hillside,true);
  add('action',3,action);
  for(const kind of ['metal','wood','ground','stone','water','snow','armor']) add(kind,2,()=>impact(kind));
  add('pass',3,()=>render(.15,air=>{
    air(0,1330,9200,1.19,3,.07);
    air(1,530,3200,.84,11,1);
    air(5,160,1690,.48,22,4);
  }));
  add('hurt',2,()=>render(.36,(air,ring)=>{
    air(0,154,1680,1.4,11);
    air(3,40,405,1.56,36);
    ring(4,67,1.33,46);
    air(16,190,3600,.41,30);
  }));
  add('throw',1,()=>render(.37,(air,ring)=>{
    air(0,390,3500,1,6);
    air(12,90,1550,.88,51,29);
    ring(18,941,.13,59,8);
    ring(47,1412,.12,76,15);
  }));
  add('thunder',2,thunder);
  add('chime',1,()=>render(.69,(air,ring)=>{
    air(0,520,5100,.22,14);
    for(const [hz,level] of [[523,.63],[1046,.31],[1571,.15],[2354,.12]]) ring(0,hz,level,113,3);
  }));
  return bank;
}
