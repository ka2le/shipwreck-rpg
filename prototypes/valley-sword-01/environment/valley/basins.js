import { MELT, meltCourse, rimScale } from './relief.js';
import { Geo, TAU, lerp, smooth } from '../../../valley-01/util.js';
import { swap } from './ground.js';
import { crag, still } from './relics.js';
import { boulder, mineral } from './mineral.js';
import { mound } from './crag.js';

const { cos,sin,min,abs }=Math;

function travertine(rock) {
  const m=rock.clone();
  m.customProgramCacheKey=()=>rock.customProgramCacheKey()+'-travertine';
  m.onBeforeCompile=(shader,renderer)=>{
    rock.onBeforeCompile(shader,renderer);
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(cR, cM, mw);',`
      vec2 uv=vec2(dot(vWP.xz,vec2(.34,.27)),vWP.y*2.);
      vec4 deposit=texture2D(uNoise,uv+.17*bz.gb);
      float iron=smoothstep(.42,.78,bz.r*.78+deposit.g*.4);
      float wet=smoothstep(.38,.72,bz.b+.37*(rk.r-.5))*(1.-max(0.,rWN.y));
      vec3 chalk=mix(vec3(.81,.75,.61),vec3(.39,.18,.059),iron);
      diffuseColor.rgb=chalk*(.46+.76*rk.r)*(.55+deposit.b*.84)*mix(vec3(1.),vec3(.34,.52,.45),wet);
      mw=wet*.22;`);
  };
  return m;
}

// The soil grid is coarser than the scallops at the water's edge. Carry the
// front of the lip down through the bed and its back into the bank. Submerge
// gaps in the crest and let adjacent terraces bury each other.
export function ledges({land,noise,Q,mats},parent) {
  const g=new Geo(), steps=Q.name==='phone' ? 100 : 166, {n2}=noise;
  const profile=[[-.42,-.28],[-.18,-.045],[-.13,.052],[.01,.094],[.19,.133],[.33,.072],[.64,-.24]];
  for (const p of land.pools) {
    const rim=[], pos=[];
    for (let k=0;k<steps;k++) {
      const a=TAU*k/steps, u=cos(a), v=sin(a), r=rimScale(p,u,v,n2);
      const x=p.x+p.rx*u*r, z=p.z+p.rz*v*r;
      const width=.92+.55*n2(x*.71,z*.71), shelf=n2(x*.28,z*.28);
      const lip=smooth(-.36,.25,shelf), cut=.032*n2(x*3.7,z*3.7)+.15*lip-.16;
      rim.push({x,z,u,v,width,cut});
    }
    for (const [d,h] of profile) for (const {x,z,u,v,width,cut} of rim) {
      const X=x+d*width*u, Z=z+d*width*v, seam=.03*n2(X*2.7,Z*2.7);
      // Lower a lip completely where a second pool has cut through it.
      const Y=min(p.y+h+seam+cut,land.height(X,Z)+(d<-.4 || d>.6 ? -.24 : .20));
      pos.push(X,Y,Z);
    }
    g.surface(profile.length,steps,pos,true,()=>[0,0],()=>[]);
  }
  return still(parent,g.build(),travertine(mats.rock),'rimstone');
}

// Where a tarn cuts a steep bank, a height field can't express an
// overhang. Build a folded rock face from the toe back into the hill,
// burying both ends and every point on a walkable slope or a channel.
export function cutbanks({land,noise,Q,mats,seasons,room},parent) {
  const phone=Q.name==='phone', cols=phone ? 128 : 204, rows=phone ? 25 : 39;
  const {n2,n3}=noise, stone=crag(mineral(mats.rock),seasons);
  for (const p of land.tarns) {
    const g=new Geo({aFault:4}), rim=[], pos=[], faults=[];
    for (let j=0;j<cols;j++) {
      const a=TAU*j/cols, u=cos(a), v=sin(a), dx=u*p.rx, dz=v*p.rz;
      const x=p.x+dx*1.52, z=p.z+dz*1.52, high=land.height(x,z);
      const relief=high-p.y;
      const r=p.id==='ice' ? rimScale(p,u,v,n2) : 1;
      const spur=n2(x*.29,z*.29), split=n2(x*.83,z*.83);
      const front=1.135+.44*(r-1)+.047*split;
      const toeX=p.x+front*dx, toeZ=p.z+front*dz;
      const bank=toeZ>MELT.source && toeZ<MELT.impact ? meltCourse(toeZ,n2) : null;
      const dry=bank ? smooth(-1,1.3,abs(toeX-bank.x)-bank.width) : 1;
      const strength=dry*smooth(2.4,5.1,relief)*smooth(-.1,-1.3,room(toeX,toeZ));
      rim.push({dx,dz,high,strength,front,spur,split});
      if (j%3===0 && strength>.72 && split>-.21) {
        const x=toeX-.065*dx, z=toeZ-.065*dz, y=land.height(x,z);
        const size=.74+.48*spur+.61*split;
        if (room(x,z)<-.23 && y<p.y+1.6) boulder(g,noise,73*j,phone ? 6 : 8,phone ? 10 : 14,
          {x,y:y-.09,z,rx:size,ry:size*(.69+.38*split),rz:.78*size,yaw:a+.33,damp:.4});
      }
    }
    for (let i=0;i<rows;i++) for (const {dx,dz,high,strength,front,spur,split} of rim) {
      const t=i/(rows-1), v=lerp(p.y-.84,high+1.17+1.18*spur+.48*split,t);
      const grain=n3(dx*.72,v*.75,dz*.72), bed=v+.31*dx-.20*dz+.43*grain;
      const joint=smooth(.62,.01,abs(sin(bed*1.28)))*smooth(-.27,.55,spur+grain);
      const step=n3(dx*.32,v*.37,dz*.32);
      const nose=.053*spur+.035*split+.048*grain-.044*joint+.10*step;
      const s=lerp(1.54,front-.061-nose+.15*t+.32*smooth(.84+.06*spur,1,t),strength);
      const x=p.x+dx*s, z=p.z+dz*s;
      const height=land.height(x,z);
      const y=min(v,height-.6+16*smooth(0,-.65,room(x,z))*strength*smooth(1,.92,t));
      pos.push(x,y,z);
      faults.push([bed,joint*.73,.64*(1-t),.52+.44*t+.12*grain]);
    }
    g.surface(rows,cols,pos,true,()=>[0,0],(i,j)=>[faults[i*cols+j%cols]]);
    const rock=g.build();
    still(parent,rock,stone,p.id+'-bank',{cast:false});
    land.crags?.push(mound(rock));
  }
}
