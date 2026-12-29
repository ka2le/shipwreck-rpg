// What a fall is heard, seen and felt by: the wind in the ears, gravel under the boots, and the ground.
const {abs,max,min,random}=Math;

export function tumble(ctx) {
  const {player:p,forest}=ctx;
  let wind=0, gravel=0, water=0, surf=0, turned=0, swing=0;
  const noise=(...a)=>{ if(forest?.ctx && !forest.muted) forest.sound(...a); };
  const side=()=>random()*1.1-.55;
  const feet=(up=0)=>({x:p.x,y:p.y-1.62+up,z:p.z});
  const dust=()=>ctx.sky?.dust;

  return {
    land({speed,height,damage,depth,steep}) {
      if(ctx.gear?.has('moss')) return;
      const k=min(1,speed/15), wet=depth>.12;
      ctx.quake?.(min(1.15,k*k*1.5));
      noise(false,0,0,.16+.2*k,240+90*k,60,.5+1.5*k);
      noise(false,side(),.01,.2,1900,420,.06+.3*k);
      if(speed>7) { noise(true,0,0,.26,96,40,.16+.3*k); noise(false,0,.05,.3,620,170,.5*k); }
      if(wet) { splash(k); return; }
      if(speed<3.4) return;
      dust()?.puff(feet(),.35+.75*k,ctx.quality==='phone' ? 3 : 4+Math.round(4*k),.8,.8);
      if(damage && !steep || height>5) dust()?.chips(feet(),4+Math.round(8*k),{tone:1,size:.09,force:.5+.4*k,up:.08,height:ctx.height});
    },
    // On the wave of earth. There is still water in it: it draws breath under the curl, and the air rushes past
    // whoever is carried over with the ground.
    surf(dt,g) {
      const speed=min(1,abs(g-turned)/dt/1.4), under=max(0,min(1,(g-.5)/1.6)); turned=g;
      if((surf-=dt)<=0) {
        surf=3.1+1.5*random();
        const pan=side(), v=.035+.13*under;
        noise(false,pan,0,2.3,190,720,v); noise(false,-pan*.6,1.2,2.6,980,150,v*.8); noise(false,pan,1.5,1.9,3600,700,v*.13);
      }
      if((swing-=dt)<=0 && speed>.35) { swing=.34; noise(false,side()*.7,0,.75,240+130*speed,130,.05+.13*speed); }
    },
    plunge({speed}) {
      if(ctx.gear?.has('moss')) { splash(.18); return; }
      const k=min(1,speed/20);
      ctx.quake?.(.35+.5*k);
      noise(false,0,0,.5+.4*k,900,90,1.1+1.4*k);
      noise(false,side(),.03,.8+.5*k,4800,700,.3+.4*k);
      noise(false,0,.3,1.2,340,120,.5);
      splash(k,1.4);
    },
    // A hop: a boot pushes off and the other comes down on stone. A climb: two hands, scraping boots, a last step.
    climb(metres,low) {
      if(low) {
        noise(false,-.15,0,.12,1500,340,.2);
        noise(false,.12,.2+.1*metres,.14,300,84,.6);
        noise(false,.12,.2+.1*metres,.11,2300,620,.13);
        return;
      }
      noise(false,0,0,.16,900,200,.26);
      noise(false,.25,.1,.09,760,190,.42); noise(false,-.25,.15,.09,820,200,.42);
      noise(false,.25,.11,.16,2600,900,.12);
      const up=.34+.1*metres;
      noise(false,-.1,up*.8,.3,1900,420,.2);
      noise(false,.14,up*1.25,.26,1500,330,.24);
      noise(false,0,up*1.9,.15,290,80,.62);
    },
    jump() {
      noise(false,0,0,.13,1300,260,.24);
      noise(false,.1,.01,.16,3000,900,.05);
    },
    // The river takes hold, and pulls ever harder.
    caught(gentle) {
      if(!gentle) splash(.4);
      noise(false,0,0,1.7,190,620,.9);
      noise(false,side(),.15,2.2,620,3400,.2);
    },
    carried(dt,speed,u) {
      if((wind-=dt)>0) return;
      wind=.17;
      const k=min(1,speed/17), over=u>1 ? .45 : 1;
      noise(false,side(),0,.5,420+500*k,700+2300*k,(.03+.3*k*k)*over);
      if(u<1 && random()<.4) noise(false,side(),0,.3,2400,5200,.03+.07*k);
    },
    // Longer and louder the faster it goes.
    rush(dt,speed) {
      if((wind-=dt)>0) return;
      wind=.15;
      const k=min(1,max(0,speed-4)/20);
      noise(false,side(),0,.42,260+520*k,340+900*k,.03+.62*k*k);
    },
    scrape(dt,speed) {
      if((gravel-=dt)>0) return;
      gravel=.085+random()*.06;
      const k=min(1,speed/12);
      noise(false,side(),0,.13+random()*.08,1300+2300*random(),420,.05+.2*k);
      if(random()<.5) noise(false,0,0,.16,330,110,.2+.35*k);
      if(speed>2.5 && random()<.55) dust()?.puff(feet(-.05),.22+.3*k,ctx.quality==='phone' ? 1 : 2,.75,.7);
      if(speed>4 && random()<.3) dust()?.chips(feet(),2,{tone:1,size:.06,force:.35,up:.05,height:ctx.height});
    },
    stroke(dt,speed) {
      if((water-=dt)>0) return;
      water=speed>.7 ? .74 : 1.7;
      noise(false,side(),0,.5,880,240,speed>.7 ? .2 : .07);
      if(speed>.7) dust()?.splash({x:p.x-Math.sin(p.yaw)*.5,y:p.y-.36,z:p.z-Math.cos(p.yaw)*.5},.16);
    }
  };
  function splash(k,big=1) {
    const at=feet(big>1 ? 1.27 : .05);
    dust()?.splash(at,(.35+.6*k)*big);
    dust()?.puff(at,(.4+.7*k)*big,ctx.quality==='phone' ? 3 : 6,0,.9);
  }
}
