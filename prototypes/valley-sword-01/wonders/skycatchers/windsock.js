import { curve, TAU, lerp } from '../../../valley-01/util.js';
import { Rig, mast, brass, coral, linen, rope, tar } from './rig.js';

const {cos,sin,PI}=Math;
const fish=curve([[0,.19],[.12,.315],[.32,.39],[.5,.345],[.87,.092],[1,.084]]);
const squid=curve([[0,.1],[.12,.21],[.44,.375],[.68,.342],[.73,.3],[.85,.352],[1,.256]]);

function body(rig,fin,pattern) {
  const {dark,bright,trim}=pattern;
  const radius=fin?fish:squid, length=fin?1.99:1.55;
  const at=t=>.68+length*t;
  // A hollow taper. Both cheeks, the stitched belly and the spoke
  // bridle meet the same brass hoop at the windward end.
  const side=(t,a,add=0)=>{
    const r=radius(t)+add;
    return [at(t),r*cos(a)*1.13,r*sin(a)*.83];
  };
  rig.skin(40,24,(t,v)=>side(t,TAU*v),(t,v)=>{
    const light=cos(v*TAU);
    if(t<.035 || t>.952) return trim;
    if(light<-.5) return linen;
    if(light>.74) return dark;
    if(fin ? t>.28 && t<.345 : t>.645 && t<.744) return trim;
    return bright;
  },true);
  rig.hoop(a=>side(0,a),.022,brass);
  for(let k=0;k<4;k++) rig.tube([[.04,0,0],side(0,k*PI*.5)],.011,rope,5);
  for(const s of [-1,1]) {
    const t=fin ? .158 : .841;
    const [x,,z]=side(t,s*PI/2);
    // Cloth appliqué around a pair of tar-black buttons.
    rig.bead(x,.023,z,.159,.173,.045,dark);
    rig.bead(x,.023,z+s*.027,.129,.135,.04,linen);
    rig.bead(x-.014,.036,z+s*.048,.088,.089,.04,tar);
    rig.bead(x-.038,.071,z+s*.086,.024,.024,.008,linen);
    // Sewn scales on the fish, a line of diamonds on the mantle.
    for(let k=0;k<(fin?4:3);k++) {
      const centre=fin ? .406+.12*k : .195+.166*k;
      rig.skin(8,6,(u,v)=>{
        const depth=pattern.scallop?sin(PI*u):1-Math.abs(2*u-1);
        const across=(v-.5)*depth;
        const t=centre+(pattern.scallop ? .027*sin(PI*u) : 0)+across*.065;
        return side(t,s*(.63+u*1.35),.006);
      },k%2?dark:linen);
    }
    // Raised seams and canvas fins. A squid has wings about its crown.
    rig.skin(14,6,(u,v)=>{
      const t=fin ? .36+.25*u : .05+.43*u;
      const [x,y,z]=side(t,s*(fin?1.98:.78));
      const bow=sin(PI*u)**.75*v;
      return [x+bow*(fin ? .29 : -.12),y+bow*(fin ? -.26 : .213),z+s*bow*.32];
    },(u,v)=>v>.78?linen:v<.4?dark:trim);
  }
  if(fin) {
    rig.skin(16,6,(u,v)=>{
      const t=.265+.452*u, bow=sin(PI*u)*v;
      return [at(t)+bow*.172,radius(t)*1.09+bow*.235,.034*sin(PI*3*u)*v];
    },(u,v)=>v>.78?trim:dark);
    // Lobes cut apart near the tip, still joined where they leave the tube.
    rig.skin(12,18,(u,v)=>{
      const w=2*v-1, span=lerp(.094,.52,u);
      const notch=pattern.scallop?w*w:Math.abs(w);
      return [at(.94)+u*(.49+.43*notch),span*w,.09*u*sin(PI*v*2)];
    },(u,v)=>u>.84?linen:u>.68?trim:u<.27?dark:bright);
  } else {
    // Eight individual streamers catch up at different times in the same gust.
    for(let k=0;k<8;k++) {
      const a=k*TAU/8, end=side(.985,a), long=k%4===0;
      rig.skin(19,5,(u,v)=>{
        const curl=u*sin(9*u+k*1.73);
        const edge=(v-.5)*(1-u*.68+(long ? .62 : 0)*sin(PI*u**7))*.132;
        return [end[0]+u*(long?1.67:1.04+.26*sin(4*k)),
          end[1]+u*(.24*cos(a)-.15)+.15*curl+edge,
          end[2]+u*.24*sin(a)+.21*curl+edge*cos(a)];
      },(u,v)=>v===0 || v===1?dark:u>.89 || u>.53 && u<.6?linen:k%2?bright:trim);
    }
  }
}

export function windsock(parent,material,cloth,craft,pattern) {
  const spar=new Rig(), fabric=new Rig();
  const fin=craft==='fish', y=fin?2.89:3.05;
  mast(spar,y+.32,.1);
  spar.tube([[0,y-.18,0],[0,y+.03,0]],.093,pattern.dark,12);
  for(let k=0;k<4;k++) spar.hoop(a=>[.105*cos(a),y+k*.031,.105*sin(a)],.019,rope,14);
  spar.bead(0,y+.523,0,.098,.127,.098,coral);
  spar.mesh(parent,material,true);
  body(fabric,fin,pattern);
  const flag=fabric.mesh(parent,cloth);
  flag.position.y=y;
  flag.geometry.boundingSphere.radius+=.81;
}
