import {BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial} from 'three';
import {Noise, Rand} from '../../../prototypes/valley-01/util.js';
import {surface, loft, v, dye, TAU, smooth} from '../scavenger/surfaces.js';

const {sin,cos,abs,PI,sign,max}=Math;
const square=(x,p)=>sign(x)*abs(x)**p;

// Soft contact at the bases of the wet stones. The two moving shadows
// also show the flier's height on settings without directional shadows.
function occlusion(site,root,stones,light) {
  const n=light ? 20 : 32, pos=[], colour=[], opacity=[], faces=[];
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const x=(i/n-.5)*8, z=(.5-j/n)*8;
    const y=site.point(x,z).y-root.position.y;
    const k=opacity.length;
    pos.push(x,y+.018,z);
    let a=.39*smooth(1,.21,(x/3.6)**2+((z+2.1)/2.16)**2);
    for (const p of stones) {
      const d=((x-p.x)/p.w)**2+((z-p.z)/p.d)**2;
      a=max(a,smooth(2.37,.54,d)*.54);
    }
    opacity.push(i&&j&&i<n&&j<n?a:0);
    colour.push(.006,.009,.012,a);
    if(i&&j) faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
  const g=new BufferGeometry(), rgba=new Float32BufferAttribute(colour,4);
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('color',rgba);
  g.setIndex(faces);
  const shade=new Mesh(g,new MeshBasicMaterial({transparent:true,vertexColors:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  shade.renderOrder=-2;
  root.add(shade);
  const c=cos(site.yaw),s=sin(site.yaw);
  return (a,down)=>{
    const x=(a.x-site.x)*c-(a.z-site.z)*s,z=(a.x-site.x)*s+(a.z-site.z)*c;
    const u=cos(a.yaw-site.yaw),w=sin(a.yaw-site.yaw);
    for(let i=1;i<n;i++) for(let j=1;j<n;j++){
      const k=i+j*(n+1),dx=pos[k*3]-x,dz=pos[k*3+2]-z;
      const side=dx*u-dz*w, forward=dx*w+dz*u;
      const hand=((abs(side)-1.02)/1.12)**2+((forward-.16)/.74)**2;
      const body=(side/.52)**2+(forward/.82)**2;
      rgba.setW(k,max(opacity[k],(.126+.33*down)*smooth(1,0,hand),
        (.235+.46*down)*smooth(1,0,body)));
    }
    rgba.needsUpdate=true;
  };
}

export function roost(site, light, map, exposed=false) {
  const root=new Group();
  root.name='Singlewing • dripstone';
  root.position.set(site.x,site.point(0,0).y,site.z);
  root.rotation.y=site.yaw;
  const floor=(x,z)=>site.point(x,z).y-root.position.y;
  const obstacles=[], stones=[];
  const stone=surface(), lamps=surface(), stems=surface(), water=surface();
  const noise=Noise(exposed ? site.seed : 2619), rand=Rand(site.seed);

  // Shelves are wider at the drip line. Back wall and supports overlap
  // in plan so the pocket under the shelf is continuously blocked.
  function block(x,y,z,w,h,d,r,shadow=1,tilt=0) {
    const n=w>.85 ? (light ? 24 : 34) : w>.35 ? 16 : 10;
    const k=exposed ? rand.range(.83,1.21) : rand.range(.48,.73), turn=rand()*.63;
    const colour=dye(0x584e45).lerp(dye(0x878472),rand()*.71);
    const twist=rand.range(-.22,.22);
    if (r||w<=.35) stones.push({x,z,w:w+.13,d:d+.13});
    if (r) {
      const centre=site.point(x,z);
      obstacles.push({x:centre.x,z:centre.z,bodyRadius:r});
    }
    stone.grid(n,n/2,(u,t)=>{
      const a=TAU*u+twist*t+turn, b=PI*t, band=square(sin(b),k);
      const q=band*square(cos(a),k), g=-band*square(sin(a),k);
      const l=-square(cos(b),k);
      const px=x+w*q, py=y+h*l, pz=z+d*g;
      const crag=noise.n3(px*1.94,py*2.7,pz*2.16);
      const grit=noise.n3(px*8.3,py*7,pz*9.84);
      if(exposed) {
        // The beds dip under the whole roost. Undercut their softer seams
        // across adjacent ledges, vary the gullies around each support and
        // leave its wet, sheltered face darker than the moss on the lip.
        const bed=py+.21*px-.126*pz+.134*crag;
        const wash=sin(17*bed+1.6*grit), seam=smooth(.42,1,wash);
        const flute=sin(a*5+turn*19+2.1*t)*band;
        const erosion=.31*crag+.11*grit+.107*flute-.094*seam;
        const swell=1+erosion-.16*l+.083*q*g;
        const p=v(x+w*(q*swell+tilt*l+.07*g),
          y+h*(l*(1+.19*crag)+.11*q+.075*g+.057*grit),
          z+d*(swell*g+.17*l-.089*q));
        const moss=smooth(.19,1,l+.68*crag+grit-.38*seam);
        const wet=smooth(-.21,.83,.3-l+.74*grit);
        const tint=colour.clone().lerp(dye(0x334547),.64*wet)
          .lerp(dye(0x68732f),.86*moss)
          .multiplyScalar(max(.17,.79+.35*crag+.48*grit+.33*l-.31*seam)*shadow);
        return [p,tint];
      }
      const s=1+.168*crag+.043*grit;
      const p=v(x+w*(q*s+tilt*l),y+h*(l*(1+.095*crag)+.073*q+.039*grit),
        z+d*(s*g+.14*l));
      const moss=smooth(.41,1.26,l+.67*crag+.55*grit);
      const c=colour.clone().lerp(dye(0x586128),.63*moss)
        .multiplyScalar((.89+.31*crag+.22*grit+.29*l)*shadow);
      return [p,c];
    },false,w*4,h*2.24);
  }

  for (const [x,z,rise,w,h,d,r,shade,tilt] of [
    [-1.84,-2.61,.91,.94,1.64,.961,.99,.78,.13],
    [1.71,-2.54,.85,1.03,1.71,1.05,1.075,.71,-.18],
    [-.12,-2.94,.83,1.17,1.34,.66,.85,.23,-.19],
    [-.27,-2.63,2.38,1.97,.59,1.11,0,.65,.16],
    [1.34,-2.54,2.69,1.12,.58,1.06,0,.91,-.17],
    [-1.28,-2.52,2.87,.93,.53,.82,0,.94,.13],
    [.21,-2.57,2.98,1.21,.38,.76,0,.98,-.19],
    [-2.32,-1.96,.29,.744,.73,.68,.674,.91,.23],
    [2.28,-1.94,.226,.669,.79,.64,.59,.79,-.23],
    [.15,-2.02,.084,1.19,.416,.654,.66,.59,-.08],
    [1.34,-1.62,.038,.73,.394,.57,.53,.72,-.03],
    [-1.06,-1.75,.081,.876,.47,.558,.61,.8,.03]
  ]) {
    // Keep the entire overhang on the same datum on steep forest slopes,
    // so the hanging dripstone cannot detach from the rock above it.
    const roof=exposed && !r;
    const base=roof ? floor(-.27,-2.63)+.19*x : floor(x,z);
    block(x,base+rise,z,w,h,d,r,shade,tilt);
  }

  for(let i=0;i<42;i++) {
    const x=rand.range(-2.87,2.87), z=-1.38+rand.range(-.3,.77);
    const w=rand.range(.057,.274);
    block(x,floor(x,z),z,w,w*rand.range(.37,.83),w*.83,w>.197?w*.88:0,
      rand.range(.48,.87));
  }

  // Damp mineral curtains taper into irregular points below the lip.
  const ceiling=floor(-.27,-2.63)+2.42;
  for(let i=0;i<24;i++) {
    const x=rand.range(-1.62,1.18), z=rand.range(-2.1,-1.77), h=rand.range(.48,1.09);
    const radius=rand.range(.061,.191);
    const colour=dye(0x826950).lerp(dye(0xc7a779),rand());
    const axis=t=>v(x-.048*sin(t*4.8),ceiling-h*t,z+.028*cos(t*5));
    stone.grid(10,11,(u,t)=>{
      const a=TAU*u, r=radius*(.046+(1-t)**1.53)*(.91+.15*cos(3*a)+.14*sin(16*t+a));
      const p=axis(t).add(v(r*cos(a),0,r*sin(a)));
      return [p, colour.clone().multiplyScalar(.51+.28*t+.16*cos(a*3+2*t))];
    },false,.42,1);
    if(i%3===0) water.oval(axis(1),.012,.025,.012,dye(0xb7e1eb),0,8,6);
  }

  const cap=loft([[0,1],[.48,.966],[.87,.891],[1,.803],[.971,.753],[.646,.773],[0,.81]]);
  function lamp(x,z,h) {
    const y=floor(x,z)-.028, w=h*rand.range(.215,.35), tilt=rand.range(-.31,.31);
    const axis=t=>v(x+h*(tilt*t+.075*sin(t*4)),y+t*h,z+.06*h*sin(t*5));
    const c=dye(0x148489).lerp(dye(0x41c6ba),rand());
    stems.cord(7,8,t=>[axis(t*.87),w*(.096+.148*t**5+.12*(1-t)**5),
      dye(0x235851).lerp(dye(0x7bc2b8),t*t)]);
    lamps.grid(light ? 10 : 16,8,(u,t)=>{
      const a=TAU*u, [r,k]=cap(t);
      const ripple=cos(17*a+2*t);
      const p=axis(.826);
      p.x+=w*r*cos(a);
      p.z+=w*r*sin(a);
      p.y+=h*(k-.826)+w*r*(tilt*cos(a)+.11*sin(3*a)+.04*ripple);
      return [p,c.clone().lerp(dye(0x9beae2),.48*smooth(.28,.65,t))
        .multiplyScalar(.79+.23*ripple+.22*cos(a*3))];
    });
  }
  for(const [x,z,h] of [[-1.6,-1.05,.51],[1.84,-.926,.55],[1.17,-.74,.34],[-.65,-.98,.28]]) {
    for(let i=0;i<7;i++) {
      const a=TAU*rand(), rad=.36*rand();
      lamp(x+cos(a)*rad,z+sin(a)*rad,h*rand.range(.37,1.27));
    }
  }

  const outcrop=stone.build('Singlewing • damp limestone',{map,bumpMap:map,bumpScale:.026,roughness:.48});
  outcrop.castShadow=true;
  const drops=water.build('Singlewing • droplets',{roughness:.14,emissive:0x10232b});
  const positions=drops.geometry.attributes.position, resting=positions.array.slice();
  drops.geometry.computeBoundingSphere();
  drops.geometry.boundingSphere.radius+=2;
  root.add(outcrop,drops,
    stems.build('Singlewing • stems',{roughness:.67,emissive:0x062526}),
    lamps.build('Singlewing • cave lights',{roughness:.36,emissive:0x057682,emissiveIntensity:.82}));
  const shade=occlusion(site,root,stones,light);
  function pose(a,down,near) {
    drops.visible=near;
    if (!near) return;
    shade(a,down);
    const stride=positions.count/8;
    for(let i=0;i<8;i++) {
      const t=max(0,(a.water+i*.721)%(1.72+i*.132)-(1.11+i*.132));
      const fall=4.9*t*t;
      for (let j=i*stride;j<(i+1)*stride;j++) positions.setY(j,resting[j*3+1]-fall);
    }
    positions.needsUpdate=true;
  }
  return {root,obstacles,pose};
}
