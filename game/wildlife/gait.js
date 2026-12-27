import {Vector3} from 'three';
import {clamp,lerp,smooth} from '../../prototypes/valley-01/util.js';

const {sin,cos,hypot,min,max,exp,abs,PI}=Math;

// Where in the stride each foot comes down: right hind, right fore, left hind, left fore. A walk sets them down one
// at a time, a trot in diagonal pairs, and in a gallop the hind pair lands just before the fore pair.
const walk=[.5,.75,0,.25], trot=[.5,1,0,.5], gallop=[.14,.66,0,.5];

// Four feet that stay where they were set down while the body moves on, and then reach ahead of it.
// rest(foot,a) puts foot.x and foot.z where it stands under the body, in the body's own metres.
// The faster an animal goes, the longer its strides. `rate` is how many of them it takes in a second at v metres a
// second and `duty` for how much of one each foot carries it: both as [standing, per metre a second].
export function gait({height,rest,rate:[slow,more],duty:[bear,less,least=.28],trotting=[1.5,2.7],running=[4.5,6],
  lift:[low,high]=[.1,.2],shift=.13,far=.78}) {
  const feet=[-1,1].flatMap(sign=>[false,true].map(front=>({
    sign,front,x:0,z:0,pin:new Vector3(),start:new Vector3(),end:new Vector3(),u:1,arc:0,hop:0,rise:0
  })));
  const goal=new Vector3(), going={feet,step,local,phase:0,pace:0,x:0,z:0,spin:0};
  let last,delay=0,oldX=0,oldZ=0,oldYaw=0;
  // Where the foot stands under a body that has moved on for some seconds.
  function under(h,a,seconds,out) {
    rest(h,a);
    const angle=a.yaw+going.spin*min(.2,seconds);
    out.x=a.x+going.x*seconds+cos(angle)*h.x+sin(angle)*h.z;
    out.z=a.z+going.z*seconds-sin(angle)*h.x+cos(angle)*h.z;
    return out;
  }
  function step(a,dt,reset) {
    // Whoever is suddenly somewhere else did not walk there.
    reset||=last===undefined || hypot(a.x-oldX,a.z-oldZ)>14*dt+.3;
    if(reset) {
      last=-1; delay=0; oldX=a.x; oldZ=a.z; oldYaw=a.yaw;
      Object.assign(going,{pace:0,x:0,z:0,spin:0});
    }
    if(dt) {
      const k=1-exp(-11*dt), turned=a.yaw-oldYaw;
      going.x+=((a.x-oldX)/dt-going.x)*k;
      going.z+=((a.z-oldZ)/dt-going.z)*k;
      going.spin+=(clamp(Math.atan2(sin(turned),cos(turned))/dt,-7,7)-going.spin)*k;
    }
    oldX=a.x; oldZ=a.z; oldYaw=a.yaw; delay-=dt;
    const v=going.pace=hypot(going.x,going.z), down=a.down>0, moving=v>.32 && !down;
    const rate=slow+more*v, duty=clamp(bear-less*v,least,bear), turn=moving?dt*rate:0;
    const quick=smooth(...trotting,v), run=smooth(...running,v);
    going.phase=(going.phase+turn)%1;
    going.quick=quick; going.run=run;
    for(const [i,h] of feet.entries()) {
      const {pin,start,end}=h;
      if(reset) {
        under(h,a,0,pin); pin.y=height(pin.x,pin.z);
        start.copy(pin); end.copy(pin);
        h.u=1; h.hop=0;
      }
      const at=lerp(lerp(walk[i],trot[i],quick),gallop[i],run), k=(going.phase-at+2)%1;
      const off=hypot(pin.x-under(h,a,0,goal).x,pin.z-goal.z);
      if(h.u===1 && !down) {
        if(moving ? (k>duty || off>far) : false) {start.copy(pin); h.u=0; h.hop=0;}
        else if(!moving && off>shift) {
          // Shuffle back under a body that turns or has just stopped, one diagonal at a time.
          const diagonal=+(h.front===(h.sign===1));
          if(last===diagonal||delay<=0||off>shift*3.2) {
            start.copy(pin); h.u=0;
            h.hop=clamp(.27-.02*abs(going.spin),.17,.27);
            if(last!==diagonal) {last=diagonal; delay=.16;}
          }
        }
      }
      if(h.u<1) {
        const left=max(.001,1-max(k,duty));
        if(moving && !h.hop) h.u=k<duty-.06 ? 1 : min(1,h.u+(1-h.u)*min(1,turn/left+.0001));
        else h.u=min(1,h.u+dt/(h.hop||.2));
        // Reach ahead by half the ground the body will cover while this foot is down.
        const still=(1-h.u)*(1-duty)/rate;
        under(h,a,moving ? still+duty/rate*.5 : 0,end);
        const s=smooth(0,1,h.u);
        pin.set(lerp(start.x,end.x,s),0,lerp(start.z,end.z,s));
        pin.y=lerp(start.y,height(end.x,end.z),s);
      }
      h.arc=h.u<1 ? sin(PI*h.u**.82) : 0;
      h.rise=h.arc*(h.hop ? low*.9 : lerp(low,high,smooth(1.1,4.8,v)));
    }
    return going;
  }
  // The same foot in the frame of a body that stands at (x, y, z) and only turns about its height.
  function local(h,a,y,out) {
    const c=cos(a.yaw),s=sin(a.yaw),dx=h.pin.x-a.x,dz=h.pin.z-a.z;
    return out.set(c*dx-s*dz,h.pin.y-y,s*dx+c*dz);
  }
  return going;
}
