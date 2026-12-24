import {Vector3} from 'three';
import {curve,Rand,smooth} from '../../../prototypes/valley-01/util.js';
import {paint,form,hideUV,hornUV} from './surface.js';

const {sin,cos,abs,min,max,atan2,hypot}=Math;
const length=3.1,step=.1;
const girth=curve([[0,.118],[.087,.137],[.243,.162],[.346,.181],[.51,.186],
  [.72,.177],[.84,.176],[1,.144],[1.23,.123],[1.63,.094],[2.1,.072],
  [2.4,.046],[2.85,.024],[3.036,.01],[length,.0004]]);
const depth=curve([[0,.79],[.14,.91],[.41,.94],[.75,.96],[1,.94],[1.72,.97],[length,.89]]);

function scales(g,first) {
  const rand=Rand(1952);
  // Stagger the keeled shields. The buried root is broad and dark,
  // the exposed trailing point worn to a thin, upturned amber lip.
  for(let bank=-2;bank<=2;bank++){
    let d=.045+abs(bank)*.044;
    while(d<(bank===0?2.975:abs(bank)===1?2.63:1.55)) {
      const r=girth(d),span=.014+r*rand.range(.76,.97);
      const width=r*rand.range(.245,.342);
      const angle=.414*bank+rand.range(-.049,.049);
      const height=r*rand.range(.19,.28)*(1-.14*abs(bank));
      const hue=rand(),curl=rand.range(-.05,.05);
      form(g,g.phone?5:7,g.phone?6:10,(t,a,u)=>{
        const shingle=sin(Math.PI*(.03+.965*t**1.25))**.61;
        const lateral=sin(a)*shingle;
        const s=d+span*t-.011*abs(lateral);
        const top=max(0,cos(a)),ridge=top**6;
        const theta=angle+.13*bank*t+width*lateral/r+curl*t;
        const thickness=shingle*(.055*cos(a)+.091*ridge)*r;
        const lift=height*(t**1.15-.265)-.003*(1-t)+thickness;
        const radius=girth(s),edge=smooth(.79,.99,t)+.36*(1-top);
        const shade=(.44+.63*smooth(.36,.83,t))*(.73+.31*ridge+.07*top);
        const color=paint(hue<.31?0x6a3d2c:hue<.8?0x8b4329:0xb7623a,0xd78d4f,min(1,edge),shade);
        return [(radius+lift)*sin(theta),(radius*depth(s)+lift)*cos(theta),.5-s,
          color,hornUV(.5+.43*lateral,.11+.8*t),first+s/step];
      });
      d+=span*.58;
    }
  }
}

export function backbone(g) {
  const n=32,first=g.bones.length;
  for(let i=0;i<n;i++) g.joint('Spine '+i,.5-i*step);
  for(let strip=0;strip<4;strip++) form(g,g.phone?21:34,g.phone?18:32,(t,a,u)=>{
    const s=(strip+t)*length/4,r=girth(s),h=cos(a),x=sin(a);
    const seam=sin(s*118+cos(a*3));
    const k=1+.014*sin(21*s+a*4)+.007*cos(a*8)+.018*seam*smooth(-.52,-.96,h);
    const amber=smooth(-.268,-.836,h);
    const shade=(.99+.22*sin(s*14+h*3)+.19*seam*amber)*(1-.26*smooth(.3,.76,h));
    const c=paint(0x534a46,0xee9443,amber,shade);
    return [x*r*k*(1-.094*h),h*r*depth(s)*k,.5-s,
      c,hideUV(.5+(u-.5)*(.24+.73*smooth(.011,.156,r)),t),first+s/step];
  });
  scales(g,first);
  const links=g.bones.slice(first);
  // Integrate tail tangents instead of tweening the curl in Cartesian
  // space. The outside edge keeps its length when the tip flicks round.
  const bend=curve([[.9,0],[1.18,.13],[1.53,.78],[1.87,1.56],[2.15,2.1],
    [2.49,2.98],[2.7,3.54],[2.94,4.78],[3.1,5.91]]);
  const forward=new Vector3();
  function pose(a,floor) {
    const {time,charge,breath,dead,twist,look,jolt,stepWave}=a;
    const living=1-dead;
    const lift=.022*breath+.105*charge+.056*jolt;
    const side=sin(look);
    for(let i=0;i<n;i++){
      const s=i*step,z=.5-s,link=links[i],p=link.position;
      const neck=smooth(.42,0,s),ribs=smooth(.42,.14,abs(s-.495));
      const height=(.263+.028*cos(4*s)+.212*neck+.018*smooth(.54,.91,s))
        +lift*(.29+.71*neck)+.009*stepWave;
      if(s<=.9) {
        p.set(neck*(.21*side+.044*twist)+.014*stepWave*sin(5*s),0,
          z-neck*(.055*charge+.046*abs(side)+.055*jolt));
        const collapse=girth(s)*depth(s)+.006+.064*neck;
        p.y=floor(p.x,p.z)+height*(1-dead)+collapse*dead;
      } else {
        const drag=smooth(.91,2.6,s);
        const tangent=bend(s)+drag*(.124*sin(1.9*time-5*s)+.52*a.lash+.17*stepWave)*living;
        p.copy(links[i-1].position);
        p.x-=step*sin(tangent);
        p.z-=step*cos(tangent);
        const arch=.09*smooth(1.49,.9,s)+.046*abs(a.lash)*drag;
        p.y=floor(p.x,p.z)+girth(s)*depth(s)+.003+arch*living;
      }
      const expand=1+ribs*(.027*breath-.04*charge);
      link.scale.set(expand,expand,1);
    }
    for(let i=0;i<n;i++){
      const link=links[i];
      forward.subVectors(links[max(0,i-1)].position,links[min(n-1,i+1)].position);
      const pitch=-atan2(forward.y,hypot(forward.x,forward.z));
      const roll=(twist*.18+dead*.94)*smooth(1.65,.43,i*step);
      link.rotation.set(pitch,atan2(forward.x,forward.z),roll,'YXZ');
    }
    return links[0].position;
  }
  return {links,pose};
}
