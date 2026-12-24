import {Bone,BufferGeometry,DoubleSide,Float32BufferAttribute,Group,Mesh,
  MeshStandardMaterial,Skeleton} from 'three';
import {Rand,Noise,clamp} from '../../../prototypes/valley-01/util.js';
import {surface,grain,v,dye,smooth,lerp,TAU} from '../scavenger/surfaces.js';
import {rhythm,cycle} from './rig.js';

const {sin,cos,hypot,min,max,floor,abs,PI}=Math;
const clumps=[[1.198,.61,1,6],[-1.481,-.46,.74,4],[-1.144,-1.626,.65,4]];

function flowers(root,height,random,phone) {
  const leaves=surface(true), cups=surface(true), frost=surface(true);
  const bones=[], stems=[];
  function pivot(parent,p) {
    const b=new Bone();
    b.position.copy(p);
    parent.add(b);
    return bones.push(b)-1;
  }
  const base=pivot(root,v());
  for(const [x,z,size,count] of clumps) {
    const foot=v(x,height(x,z)-.024,z);
    for(let i=0;i<18;i++) {
      const a=i*2.39, h=size*random.range(.146,.351), reach=size*random.range(.09,.415);
      const tint=dye(0x637039).lerp(dye(0xb3ba61),random());
      leaves.grid(3,6,(u,k)=>{
        const w=(2*u-1)*.045*size*(.32+k)*sin(PI*k)**.6;
        const p=foot.clone().add(v((.068+reach*k)*sin(a)+w*cos(a),
          h*(1.15*k+.39*sin(PI*k))+.32*abs(w),(.068+reach*k)*cos(a)-w*sin(a)));
        const colour=dye(0x253d27).lerp(tint,.08+.87*k);
        if(u===0||u===1) colour.lerp(dye(0xfafde4),.075+.27*k*k);
        return [p,colour,base];
      },false,1,2,false);
    }

    for(let i=0;i<count;i++) {
      const h=size*(.81-i*.069+random.range(-.035,.035));
      const a=i*2.38-1.6;
      const breadth=(.243+.035*i)*size;
      const s=size*random.range(.74,1.05);
      const joint=pivot(root,foot);
      const stem=t=>{
        const k=.48*t+.52*t*t;
        return foot.clone().add(v(sin(a)*breadth*k,
          h*(1.6*t-.6*t*t-.068*t**16),cos(a)*breadth*k));
      };
      leaves.cord(6,16,t=>[stem(t),size*(.0115-.006*t),
        dye(0x365132).lerp(dye(0xb2b579),t)],joint);
      const p=stem(1), bell=pivot(bones[joint],p.clone().sub(foot));
      stems.push({stem:bones[joint],bell:bones[bell],a,i});
      leaves.oval(p,.028*s,.018*s,.028*s,dye(0x53695b),bell,10,5);
      // A single hollow wall, pinched at each seam. The longer, lighter
      // points and the stamens can be seen through the near side.
      function cup(u,t) {
        const a=u*TAU, fold=.5+.5*cos(a*5);
        const r=s*(.012+.069*sin(t*1.52)**.76)*(.845+.155*fold);
        return p.clone().add(v(r*cos(a),-s*(.116+.066*fold*t**3)*t,r*sin(a)));
      }
      cups.grid(phone?20:30,7,(u,t)=>{
        const c=dye(0x263e94).lerp(dye(0x739bf7),smooth(.05,.93,t));
        c.lerp(dye(0xc9f9ff),.47*t*t+.06*cos(15*u*TAU));
        return [cup(u,t),c,bell];
      });
      for(let j=0;j<5;j++) {
        const a=j*TAU/5;
        if(!phone) frost.cord(3,6,t=>[cup(j/5,t),
          .0018*s,dye(0x7091cb).lerp(dye(0xe4faff),t)],bell);
        const tip=cup(j/5,1);
        if(j%2===0) frost.oval(tip,.004*s,.007*s,.004*s,dye(0xcdeaff),bell,5,4);
        if(j>2) continue;
        const stamen=p.clone().add(v(.018*cos(a),(-.167+.012*sin(a))*s,.018*sin(a)));
        leaves.cord(4,3,t=>[p.clone().lerp(stamen,t),.0025*s,dye(0xd3ecff)],bell);
        frost.oval(stamen,.006*s,.018*s,.006*s,dye(0xffda73),bell,5,4);
      }
    }
  }
  root.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  const blades=leaves.build('Snowbell stems',{side:DoubleSide},skeleton);
  const ice=cups.build('Resonators',{roughness:.29,emissive:0x101e43,
    transparent:true,opacity:.77,depthWrite:false,side:DoubleSide},skeleton);
  const beads=frost.build('Rime',{roughness:.26},skeleton);
  for(const mesh of [blades,ice,beads]) {
    mesh.boundingSphere.radius=3;
    root.add(mesh);
  }
  return (time,beat,near)=>{
    beads.visible=near;
    for(const {stem,bell,a,i} of stems) {
      const wind=.032*sin(time*2.88+1.91*a)+.019*sin(time*6.37+i);
      const t=(beat+1.42-.036*i)%cycle;
      const nod=sin(21*t)*max(...rhythm.map(k=>smooth(.286,0,abs(t-k))));
      stem.rotation.set(wind,.081*sin(time*2.1+a),.044*nod+wind);
      bell.rotation.set(.189*sin(time*3.1+a),0,.211*cos(a)+.458*nod+wind*3);
    }
  };
}

// Sample the terrain once, then use the exact triangles for plant roots,
// finger contacts and the projected shadows. The rim sinks into the grass.
function drift(root,site,ctx,random) {
  const n=ctx.quality==='phone'?52:76, span=6.76, step=span/n, row=n+1;
  const {n2}=Noise(site.seed);
  const pos=[],rgb=[],uv=[],index=[], heights=[];
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const u=i*step-span*.5, w=j*step-span*.5;
    const p=site.point(u,w);
    const r=hypot(u/2.97,w/2.87)+.09*n2(u*.83,w*.83)+.051*n2(u*2.3,w*2.3);
    const crest=.037*n2(u*.92,w*.92)+.014*n2(u*3.9,w*3.9);
    const lift=(.111+crest+.044*smooth(.42,.91,r))*smooth(1.047,.931,r)
      -.139*smooth(.998,1.106,r);
    heights.push(p.y+max(0,lift));
    pos.push(u,p.y+lift,w);
    const tint=dye(0x7596b1).lerp(dye(0xd8e8ec),
      .28+crest*4.2+random.range(-.088,.11)+.34*smooth(.06,.151,lift));
    for(const [x,z,s] of clumps) {
      tint.multiplyScalar(1-.84*smooth(.594,0,hypot(x-u,z-w)/s));
    }
    rgb.push(tint.r,tint.g,tint.b);
    uv.push(u*1.8,w*1.8);
    if(!i||!j||r>1.197) continue;
    const q=j*row+i;
    index.push(q-row-1,q-1,q-row,q-1,q,q-row);
  }
  const g=new BufferGeometry();
  const position=new Float32BufferAttribute(pos,3);
  g.setAttribute('position',position);
  const colour=new Float32BufferAttribute(rgb,3);
  g.setAttribute('color',colour);
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  const normal=g.attributes.normal;
  const grainMap=grain(7554,24);
  root.add(new Mesh(g,new MeshStandardMaterial({roughness:.74,vertexColors:true,
    map:grainMap,bumpMap:grainMap,bumpScale:.00195})));

  function height(x,z) {
    const u=x/step+n*.5,w=z/step+n*.5;
    if(min(u,w)<0||max(u,w)>=n) return site.point(x,z).y;
    const i=floor(u),j=floor(w),q=i+j*row;
    const a=u-i,b=w-j;
    return a+b<=1 ? heights[q]*(1-a-b)+heights[q+1]*a+heights[q+row]*b :
      heights[q+row+1]*(a+b-1)+heights[q+row]*(1-a)+heights[q+1]*(1-b);
  }
  // A small train of pressure humps changes route after the false call.
  // Only a narrow strip under the ice needs new normals as it passes.
  const cells=[];
  for(let q=0;q<heights.length;q++) {
    const x=pos[3*q],z=pos[3*q+2];
    if(x>-.44&&x<1.78&&z>.095&&z<2.114) cells.push(q);
  }
  let visible=false;
  function stir(beat) {
    const k=clamp((beat-.41)/3.41,0,1);
    const strength=smooth(0,.134,k)*smooth(1,.93,k);
    if(!strength&&!visible) return;
    visible=!!strength;
    const t=k+.034*sin(9*k);
    const x=1.12-.906*t+.136*sin(5.3*t);
    const z=.743+.448*sin(t*PI)-.123*t+.089*sin(4*PI*t);
    for(const q of cells) {
      const u=pos[3*q]-x,w=pos[3*q+2]-z;
      const mound=.127*smooth(.17,0,hypot(u,w))+.068*smooth(.17,0,hypot(u-.115,w-.098))
        +.038*smooth(.18,0,hypot(u-.197,w-.221));
      const shade=mound*smooth(.095,.023,mound)*strength;
      colour.setXYZ(q,rgb[3*q]*(1-8*shade),rgb[3*q+1]*(1-6*shade),rgb[3*q+2]*(1-4*shade));
      heights[q]=pos[3*q+1]+mound*strength;
      position.setY(q,heights[q]);
    }
    for(const q of cells) {
      const u=heights[q-1]-heights[q+1],w=heights[q-row]-heights[q+row],len=hypot(u,w,2*step);
      normal.setXYZ(q,u/len,2*step/len,w/len);
    }
    const start=cells[0]*3, count=(cells.at(-1)+1)*3-start;
    for(const attr of [normal,position,colour]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(start,count);
      attr.needsUpdate=true;
    }
  }
  return {height,stir};
}

function grains(root,height,random) {
  const marks=surface();
  for(const [x,z] of [[-.096,.79],[.622,.26]]) for(let i=0;i<7;i++) {
    const r=random.range(.018,.031), u=x+i*.06+.013*sin(i*3.4), w=z+i*.081;
    marks.grid(12,4,(angle,t)=>{
      const a=angle*TAU,d=1.38*r*(1-t)*(.93+.15*sin(3*a+i));
      const px=u+cos(a)*d,pz=w+sin(a)*d;
      const c=dye(0xcee2f5).lerp(dye(0x365679),smooth(.18,.85,t));
      return [v(px,height(px,pz)+.003+.003*sin(PI*t),pz),c];
    },true);
  }
  root.add(marks.build('Toe prints'));
  const powder=surface();
  for(let i=0;i<57;i++) {
    const a=random()*TAU,r=random.range(.029,.181), h=.13*random(), s=random.range(.002,.009);
    powder.oval(v(sin(a)*r,h,cos(a)*r),s,s*.73,s*1.34,dye(0xe3f7ff),0,4,3);
  }
  const spray=powder.build('Snow crystals',{roughness:.44});
  root.add(spray);
  let age=1;
  function rise(dt) {
    age+=dt;
    spray.visible=age<.274;
    if(spray.visible) {
      const t=age/.274;
      spray.scale.set(.36+t,sin(t*PI),.36+t);
      spray.rotation.y=t*.27;
    }
  }
  function kick(x,y,z) {
    spray.position.set(x,y+.008,z);
    age=0;
    rise(.019);
  }
  return {rise,kick};
}

export function snowbells(site,ctx) {
  const root=new Group(), random=Rand(site.seed);
  const {height,stir}=drift(root,site,ctx,random);
  const sway=flowers(root,height,random,ctx.quality==='phone');
  const {rise,kick}=grains(root,height,random);
  const c=cos(site.yaw),s=sin(site.yaw);
  root.position.set(site.x,0,site.z);
  root.rotation.y=site.yaw;
  const u=(x,z)=>c*(x-site.x)-s*(z-site.z);
  const w=(x,z)=>s*(x-site.x)+c*(z-site.z);
  return {
    root,
    height:(x,z)=>height(u(x,z),w(x,z)),
    reset() {stir(0);rise(1);},
    update(a,dt) {
      const near=hypot(ctx.player.x-site.x,ctx.player.z-site.z)<9.5;
      sway(a.time,a.state==='drum'?a.beat:a.time%cycle,near);
      stir(near&&a.state==='drum'?a.beat:0);
      rise(dt);
    },
    tap(p) {kick(u(p.x,p.z),p.y,w(p.x,p.z));}
  };
}
