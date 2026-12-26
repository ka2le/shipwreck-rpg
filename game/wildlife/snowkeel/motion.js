import {MathUtils} from 'three';
import {smoothstep as step} from './sculpt.js';

const {sin,cos,abs,min,max}=Math;
const {damp}=MathUtils;

export function pose(model,body,dt) {
  const {mesh,joints:j}=model;
  const {state,age,phase,turn,speed,flinch,side,time}=body;
  const eating=state==='graze';
  const swim=state==='swim';
  const dive=state==='dive'?step(age,0,.79):0;
  const rise=state==='surface'?1-step(age,0,.77):0;
  const dead=state==='dead'?step(age,0,.97):0;
  const load=body.warning=damp(body.warning,state==='windup'?age/body.duration:0,14,dt);
  const leap=state==='lunge'?min(1,age/body.duration):0;
  const recovering=state==='recover'?step(age,0,.14)*(1-step(age,.15,1.37)):0;
  const land=state==='recover'?sin(min(1,age/.48)*Math.PI):0;
  const breach=sin(leap*Math.PI);
  const noseUp=sin(leap*2*Math.PI);
  const breath=sin(3.63*time);
  const bite=body.bite=damp(body.bite,eating?step(age,.65,.95)*step(cos(age*4.48),-.52,.81):0,18,dt);
  const stroke=body.stroke=damp(body.stroke,swim?1:max(dive,rise,breach,load*.79),18,dt);
  const drive=step(speed,0,2.1);
  const under=swim?1:max(dive,rise,.61*step(load,.12,.87),state==='lunge'?.61*(1-step(leap,0,.49)):0);
  const scoop=sin(dive*Math.PI)-sin(rise*Math.PI);
  // Hunting in the open it swims shallower, with more of the blade showing,
  // and leaps clear of the snow. The study leaves both at zero.
  const {arc=0,crest=0}=body;
  // As the chin drops, the shoulders punch through first and the blade
  // is the last thing to disappear under the crest.
  const sink=-.034+.014*breath-under*(.951-crest+.043*sin(phase))
    +(.265+arc)*breach-.095*land-.023*bite-.13*dead-1.42*(dead?step(age,1.37,3.8):0);
  body.depth=damp(body.depth,sink,19,dt);
  body.surge=max(breach,sin(rise*Math.PI),sin(dive*Math.PI),.68*load);
  mesh.position.set(body.x,body.ground+body.depth,body.z);
  mesh.rotation.set(body.pitch-.45*arc*noseUp,body.yaw,body.roll,'YXZ');
  j.ribs.position.y=.39+.013*breath*(1-dead);
  j.ribs.rotation.set(.21*scoop-.285*noseUp+.081*land+.049*stroke*cos(phase)
    -.079*load+.11*dead,.038*stroke*sin(phase),
    .049*stroke*sin(phase)-turn*.037+.09*flinch*side+.69*dead);
  const wave=(.097+.179*drive)*(1-dead);
  j.hips.rotation.set(.029*sin(phase-.73)-.17-.14*breach+.057*dead,
    wave*sin(phase-1.29)-.19*turn,.021*cos(phase-.42));
  j.flukes.rotation.set(.119*cos(phase-1.93),1.49*wave*sin(phase-2.19),.08*sin(phase));
  j.neck.rotation.set(.194*bite-.107*load-.125*recovering-.12*flinch+.174*dead,
    .048*sin(time*2.7)*(1-dead)+.093*turn,.049*breath);
  j.head.rotation.set(.013*breath+.107*bite-.125*breach+.115*flinch+.13*dead,
    .064*sin(time*1.94)*(1-dead)+.154*flinch*side,.039*cos(2.53*time)-.165*dead);
  j.jaw.rotation.x=.114*bite*abs(sin(time*11))+.078*load+.183*breach+.047*dead;
  const blink=max(step(cos(time*2.04+1),.978,.999),dead);
  for(const s of [-1,1]) {
    const sweep=sin(phase+.58*s);
    const lift=cos(phase+.58*s);
    const dig=stroke*lift;
    // Rotate forward on the recovery, roll the thumb edge into the
    // powder and fold it on the return. The triceps lead the wrists.
    j['shoulder'+s].rotation.set(.095*dig-.16*breach,
      s*(.33*sweep*stroke+.157*sin(dive*Math.PI)-.19*breach+.064*recovering+.06*dead),
      s*(.29*dig+.119*load+.107*breach-.113*dead-.012*breath+.047*(1-stroke)));
    j['elbow'+s].rotation.set(-.227*dig-.054*breach+.17*land,
      s*(.219*stroke*(1-sweep)+.066*recovering),s*(-.16*dig+.1*dead));
    j['wrist'+s].rotation.set(.339*stroke*sin(phase+.74*s-.5)+.163*breach-.101*land,
      -s*.304*stroke*sweep,s*(.317*stroke*lift+.079*load));
    j['digits'+s].rotation.x=.255*stroke*(1-lift)-.083*breach;
    j['eye'+s].scale.y=1-.977*blink;
  }
}
