import {DoubleSide} from 'three';
import {Noise, Rand, clamp} from '../../../prototypes/valley-01/util.js';
import {surface, v, dye, smooth, lerp, TAU, loft} from '../scavenger/surfaces.js';
import {slate} from './texture.js';

const {sin,cos,abs,max,PI}=Math;
const left=z=>-1.534+.087*sin(4*z)+.045*sin(11*z);
const right=z=>-.64+.062*sin(6*z)+.054*cos(3*z);

function limestone(rock,top,ground,noise,phone,west) {
  function edge(u,t) {
    const z=(.5-t)*(west?2.16:2.86)*(.89+.089*sin(6*u)+.03*cos(22*u))
       +.104*cos(7*u)+.078*sin(3.6*u+t*4);
    const x=west?lerp(-2.76-.122*cos(3*z)+.056*sin(12*z),left(z),u)
      :lerp(right(z),2.285+.123*cos(4*z)+.051*sin(9*z),u);
    return [x,z];
  }
  function point(u,t,d=0) {
    const [x0,z0]=edge(u,t);
    const rim=max(abs(2*u-1),abs(2*t-1));
    const crack=noise.fbm(4*x0,3*z0);
    const lip=smooth(.6,1,rim);
    const wear=lip*(.047*crack+.028*noise.n2(8*x0,z0*8));
    const erosion=d*(1+.37*crack*(1-d));
    const bevel=(.033*sin(3*PI*d)+.146*erosion);
    const x=x0+(2*u-1)*bevel, z=z0+(1-2*t)*bevel;
    const y=lerp(top(x,z)+wear,ground(x,z)-.135,erosion);
    const wash=noise.fbm(1.81*x,2.4*z);
    const moss=smooth(.035,.55,wash+.47*lip*crack+.127*sin(8*z+3*d));
    const shade=clamp(.65+.254*wash+.214*sin(29*y)+.44*noise.n2(7*z,8*x),.22,1);
    const c=dye(0x28272f).lerp(dye(0x635c50),shade)
      .lerp(dye(0x7d8c2f),moss*smooth(.84,.24,d))
      .lerp(dye(0x223028),smooth(.2,.82,d)*.78)
      .multiplyScalar((1-.47*d)*(.49+.44*shade));
    return [v(x,y,z),c];
  }
  const n=phone?14:27, m=west?Math.floor(n*.64):n;
  rock.grid(m,n,point,false,west?1.54:2.96,2.74,false);
  for(const a of [0,1]) {
    rock.grid(m,6,(u,d)=>point(u,a,d),!a,2.94,.701,false);
    rock.grid(n,6,(t,d)=>point(a,t,d),!!a,2.71,.701,false);
  }
}

// Small fracture debris grades down from the two lips to the forest floor.
function scree(rock,r,x,y,z,w,h,depth,shade=1) {
  const phase=r()*TAU;
  const c=dye(0x383531).lerp(dye(0x757065),r());
  rock.grid(8,5,(u,t)=>{
    const a=TAU*u;
    const edge=sin(PI*t)**.54*(1+.136*sin(3*a+phase)+.066*cos(5*a-phase));
    return [v(x+w*cos(a)*edge,y+h*(t-.44+.093*cos(a+phase)*edge),z-depth*sin(a)*edge),
      c.clone().multiplyScalar(shade*(.112+.249*t+.383*r()))];
  },false,1,1);
}

const cap=loft([[0,-.17],[.41,-.134],[.824,-.107],[1,0],
  [.952,.122],[.791,.36],[.539,.577],[.243,.692],[0,.721]]);
function mushroom(stems,lights,r,x,y,z,h,phone) {
  const lean=r.range(-.36,.32), spread=r.range(-.31,.31);
  const w=h*r.range(.219,.376), dx=x+lean*h, dz=z+spread*h;
  stems.cord(phone?5:7,5,t=>[v(x+lean*h*t*t,y+h*(t-.031),z+spread*h*t*t),
    h*(.041+.071*(1-t)**5+.068*t**6),
    dye(0x485240).lerp(dye(0xb9e8e4),t)]);
  lights.grid(phone?10:17,8,(u,t)=>{
    const a=u*TAU,[width,height]=cap(t);
    const s=w*width*(1+.056*sin(4*a+lean)+.042*cos(7*a));
    const c=dye(0x4ab4bc).lerp(dye(0x064458),smooth(.19,.769,t))
      .lerp(dye(0xbafff7),smooth(.43,.279,t)*(.69+.19*cos(11*a)));
    return [v(dx+s*cos(a),y+h+w*height-s*(lean*cos(a)-spread*sin(a)),dz-s*sin(a)),c];
  });
  for(let i=0;i<(phone?2:5);i++) {
    const a=r()*TAU, s=w*r.range(.11,.73);
    const sy=w*(.692-.591*(s/w)**2)-s*(lean*cos(a)-spread*sin(a));
    const size=w*r.range(.033,.074);
    lights.oval(v(dx+s*cos(a),y+h+sy,dz-s*sin(a)),size,size,size,dye(0xd0ffff),0,4,3);
  }
}

function leaf(leaves,r,x,y,z,w) {
  const a=TAU*r(), c=dye(0x995022).lerp(dye(0x612c0a),r());
  leaves.grid(4,8,(u,t)=>{
    const b=w*(u-.5)*.81*sin(PI*t)**.58*(1+.13*sin(23*t+u));
    const l=w*(t-.5);
    return [v(x+cos(a)*l-sin(a)*b,y+.066*abs(l)+.25*abs(b)+.138*l*sin(4*t),z+sin(a)*l+cos(a)*b),
      c.clone().multiplyScalar(u===.5?.589:.116+.33*r())];
  },false,1,1,false);
}

function cushion(leaves,r,x,z,y,size,phone) {
  for(let i=0;i<(phone?18:51);i++) {
    const angle=r()*TAU, reach=r()*size;
    const px=x+reach*cos(angle), pz=z+reach*sin(angle);
    const lift=r.range(.047,.14), radius=r.range(.033,.077), phase=TAU*r();
    const moss=dye(0x47611b).lerp(dye(0x83862c),r());
    leaves.grid(3,3,(u,t)=>{
      const a=phase+t*.7, curl=t*t*radius*1.1;
      const w=(u-.5)*radius*(1-t*t);
      return [v(px+sin(a)*curl+w*cos(a),y+lift*t-.022,pz+cos(a)*curl-w*sin(a)),
        moss.clone().multiplyScalar(.085+.734*t)];
    },false,1,1,false);
  }
}

export function ledge(root,site,phone) {
  const r=Rand(site.seed), noise=Noise(8433);
  const y=site.point(0,0).y;
  const ground=(x,z)=>site.point(x,z).y-y;
  const slopeX=clamp((ground(2,0)-ground(-2,0))*.25,-.136,.136);
  const slopeZ=clamp((ground(0,1.3)-ground(0,-1.3))/2.6,-.131,.131);
  const top=(x,z)=>.395+x*slopeX+z*slopeZ+.034*sin(2.27*x)
    +.019*cos(4.6*z-1.9*x)+.013*sin(9*x+2*z)*cos(3*z);
  // One profile for the threads, the debris trapped on them, and the sole.
  function floor(x,z) {
    const t=clamp((x-left(z))/(right(z)-left(z)),0,1);
    return top(x,z)-.146*4*t*(1-t);
  }

  const rock=surface(), stems=surface(), caps=surface(), leaves=surface();
  for(const west of [false,true]) limestone(rock,top,ground,noise,phone,west);
  // The split opens toward the trail. Keep the opposite end in shadow.
  scree(stems,r,-1.112,ground(-1.112,-.776),-.776,.824,.593,.462,.056);
  scree(stems,r,-1.087,ground(-1.087,0),0,.767,.182,.961,.036);
  for(let i=0;i<(phone?31:56);i++) {
    const a=TAU*r(), x=2.41*cos(a)-.11, z=1.35*sin(a);
    const w=r.range(.073,.4);
    scree(rock,r,x,ground(x,z),z,w,r.range(.61,1.31)*w,w*r.range(.61,1.36));
  }
  for(const [x,z,h,count] of [[-2.31,-.592,.452,7],[-2.08,.56,.218,4],
      [1.954,-.784,.372,7],[.02,-.947,.245,4],[1.895,.741,.148,3]]) {
    cushion(leaves,r,x,z,top(x,z),.207,phone);
    for(let i=0;i<count;i++) {
      const px=x+r.range(-.197,.209), pz=z+r.range(-.143,.149);
      mushroom(stems,caps,r,px,top(px,pz)-.014,pz,h*(i?r.range(.422,.914):1),phone);
    }
  }
  for(const [x,z] of [[-.31,.907],[-.182,1.072],[-1.807,.722],[1.23,-.869],[.87,-.918]]) {
    cushion(leaves,r,x,z,top(x,z),.156,phone);
  }
  for(let i=0;i<35;i++) {
    const x=i<10?r.range(-2.46,-1.07):r.range(-.36,1.697);
    const z=i<10?r.range(-.359,.164):r.sign()*r.range(.467,.978);
    if(i%3===0) leaf(leaves,r,x,floor(x,z)+.021,z,r.range(.112,.227));
    else scree(rock,r,x,floor(x,z)+.012,z,.048,r.range(.034,.079),.031);
  }
  const map=slate(phone);
  root.add(rock.build('Wet rift stone',{map,bumpMap:map,bumpScale:2.81,roughness:.402,metalness:.232}),
    stems.build('Shaded cleft and pale stipes',{roughness:.796}),
    caps.build('Lantern caps',{roughness:.217,emissive:0x00515f}),
    leaves.build('Moss and snagged beech leaves',{side:DoubleSide,roughness:.613}));
  return floor;
}
