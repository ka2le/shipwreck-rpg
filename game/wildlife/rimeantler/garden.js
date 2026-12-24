import {Bone,BufferGeometry,Color,DoubleSide,Float32BufferAttribute,InstancedMesh,
  Mesh,MeshStandardMaterial,Object3D,OctahedronGeometry,Skeleton,SkinnedMesh,
  Uint16BufferAttribute,Vector3} from 'three';
import {Rand,TAU,lerp,smooth} from '../../../prototypes/valley-01/util.js';

const {sin,cos,min,max,sqrt}=Math;

// Attachments on the main beam, rear spur, edge of the palm and brow tines.
// Last two columns control the length of the longest film and the thickness
// of the colony at the root.
const gardens=[
  [.32,.43,-.07,.42,.53],[.42,.55,-.41,.63,1],[.39,.61,-.56,.29,.45],
  [.62,.78,-.31,.73,.77],[.7,.83,-.15,.88,1],[.76,.89,.16,.68,.77],
  [.86,.97,.39,.39,.39],[.93,1.05,-.62,.49,.48],
  [.22,.22,.45,.36,.61],[.36,.28,.63,.58,1],[.51,.43,.72,.44,.67],
  [.64,.47,.75,.53,.49],[.34,.31,.8,.42,.41]
];

function attribute(g,name,arr,n=3) {
  const values=new Float32BufferAttribute(arr,n);
  g.setAttribute(name,values);
  return values;
}

// A tuft has a hard attachment and a weighted tip that trails the movement
// of the rack. All strips and their bead moss fit in one skinned draw.
export function garden(root,head,height,phone) {
  const rng=Rand(4771);
  const joints=[],weights=[],p=[],c=[],uv=[],index=[],bones=[],tufts=[];
  const twig=new Color(),wet=new Color(0xabb336);
  for(const s of [-1,1]) for(const [x,y,z,length,size] of gardens) {
    const base=new Bone(),tip=new Bone(),joint=bones.length;
    const origin=new Vector3(x*s,y,z), bob=new Vector3(),speed=new Vector3();
    const span=length*rng.range(.79,1.08);
    tufts.push({base,tip,origin,span,bob,speed,drop:new Vector3(),phase:rng()*TAU});
    bones.push(base,tip);
    function vertex(x,y,z,t,hue,v) {
      p.push(x,y,z);
      uv.push((x+z)*14,y*2.7);
      const shade=v*(.49+.51*smooth(0,.27,t));
      c.push(hue.r*shade,hue.g*shade,hue.b*shade);
      const flex=t*(.63+.37*t);
      joints.push(joint,joint+1,0,0);weights.push(1-flex,flex,0,0);
    }
    const strands=Math.ceil((phone?7:11)*size);
    for(let i=0;i<strands;i++) {
      const golden=i===1&&rng()<.57||rng()<.058;
      const tint=new Color(rng.pick(golden?[0xa88e22,0xc0ad34,0x93a01b]:
        [0x30400c,0x465e15,0x406521,0x6a8318,0x405829,0x7d951a]));
      const len=i?span*rng.range(.21,.98):span;
      const phase=rng()*TAU, curl=rng.range(-12,12), blade=rng.range(.004,.019);
      const offset=i?.062*size*rng():0;
      const rows=phone?7:10;
      let prev;
      for(let j=0;j<=rows;j++) {
        const t=j/rows, k=t*len/span, a=phase+t*curl;
        const w=blade*(j===rows?.046:1-t*.61)*rng.range(.46,1.3);
        const spread=smooth(0,.145,t);
        const x=spread*(offset*sin(phase)+(.009+.011*k)*sin(a*1.67));
        const y=-t*len+.009*(1-t), z=spread*(offset*cos(phase)+.017*sin(t*12+a));
        const id=p.length/3;
        twig.copy(tint).lerp(wet,k*.45).multiplyScalar(rng.range(.63,1.31));
        vertex(x+w*cos(a),y,z-w*sin(a),k,twig,.69);
        vertex(x-w*cos(a),y,z+w*sin(a),k,twig,1.28);
        if(j) index.push(prev,id,prev+1,prev+1,id,id+1);
        prev=id;
        if(!golden||!j||rng()<.34) continue;
        // Irregular amber bladders, crowded on one edge of the frond.
        const first=p.length/3, r=rng.range(.006,.015);
        const b=smooth(.3,.55,rng())*.6+.68;
        vertex(x,y+r*1.3,z,k,wet,b*1.23);
        vertex(x,y-r*1.1,z,k,wet,b*.44);
        for(let l=0;l<6;l++) {
          const th=l*TAU/6, j=first+2+l,n=first+2+(l+1)%6;
          vertex(x+r*sin(th),y,z+r*cos(th),k,twig,b);
          index.push(first,j,n,first+1,n,j);
        }
      }
    }
  }
  const geo=new BufferGeometry();
  attribute(geo,'position',p);
  attribute(geo,'color',c);
  attribute(geo,'uv',uv,2);
  geo.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
  attribute(geo,'skinWeight',weights,4);
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.36});
  const films=new SkinnedMesh(geo,mat);
  films.frustumCulled=false;
  root.add(films,...bones);
  films.bind(new Skeleton(bones));
  const drops=new InstancedMesh(new OctahedronGeometry(1,1),
    new MeshStandardMaterial({color:0xc2e9df,roughness:.08,metalness:.18}),tufts.length);
  root.add(drops);
  drops.frustumCulled=false;
  const water=new Object3D(),delta=new Vector3();
  const nibble=mouth(root,head,mat);
  function update(a,dt,reset,detail) {
    films.visible=detail;
    drops.visible=detail&&a.down<.32;
    nibble(a,detail);
    if(!detail) return;
    for(const [i,t] of tufts.entries()) {
      const {origin,base,tip,speed,bob,span,phase}=t;
      const pos=base.position.copy(origin).applyMatrix4(head.matrixWorld);
      const f=sin(phase+a.time*3.1);
      const limit=span*.67;
      if(reset||pos.distanceToSquared(bob)>1.05) {
        bob.copy(pos);
        speed.set(0,0,0);
      }
      delta.subVectors(pos,bob);
      delta.x+=.048*f;delta.z+=.039*cos(phase+2.7*a.time);
      speed.addScaledVector(delta,dt*(90+38/span)).multiplyScalar(Math.exp(-9*dt));
      bob.addScaledVector(speed,dt);
      delta.subVectors(bob,pos).setY(0).clampLength(0,limit);
      const h=sqrt(max(0,span*span-delta.lengthSq()));
      const floor=pos.y-h-a.y<.24?height(pos.x+delta.x,pos.z+delta.z):a.y;
      const depth=min(h,max(0,pos.y-floor-.017));
      tip.position.copy(pos).add(delta);
      tip.scale.y=depth/span;
      const k=(phase+a.time*.969)%1;
      if(k<.48||reset||!t.drop.lengthSq()) {
        t.drop.copy(tip.position);
        t.drop.y-=depth+.004;
        t.floor=floor;
      }
      water.position.copy(t.drop);
      if(k>.48) water.position.y-=4.9*((k-.48)/.969)**2;
      const r=water.position.y<t.floor?.0001:.009*min(1,k*4);
      water.scale.set(.81*r,r*(k>.48?1.91:1.32),r);
      water.updateMatrix();
      drops.setMatrixAt(i,water.matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  return {update,texture(map) {
    mat.map=mat.bumpMap=map;
    mat.bumpScale=.067;
    mat.needsUpdate=true;
  }};
}

// A continuous wet ribbon from the inner fork, through the moving lips,
// to a short dripping fringe. Slack comes out as the lower jaw closes.
function mouth(root,head,material) {
  const p=[],color=[],index=[],uv=[],rows=16,films=5;
  for(let i=0;i<films;i++) for(let j=0;j<=rows;j++) {
    const k=p.length/3;
    const tint=new Color(i%2?0x587825:0x93a535);
    p.push(0,0,0,0,0,0);
    uv.push(0,j/6,.27,j/6);
    color.push(tint.r,tint.g,tint.b,tint.r*.48,tint.g*.48,tint.b*.48);
    if(j) index.push(k-2,k,k-1,k-1,k,k+1);
  }
  const geo=new BufferGeometry(),pos=attribute(geo,'position',p);
  attribute(geo,'color',color);
  attribute(geo,'uv',uv,2);
  geo.setIndex(index);
  const strip=new Mesh(geo,material);
  strip.frustumCulled=false;
  root.add(strip);
  const fork=new Vector3(),lip=new Vector3(),v=new Vector3();
  return function pose(a,detail) {
    strip.visible=detail;
    if(!detail) return;
    fork.set(-.226,.216,.456).applyMatrix4(head.matrixWorld);
    lip.set(-.029,-.19-.018*a.chew,.52).applyMatrix4(head.matrixWorld);
    const release=1-smooth(.36,.86,a.neck);
    lip.x=lerp(lip.x,fork.x+.07*sin(a.time*3),release);
    lip.z=lerp(lip.z,fork.z+.053*cos(a.time*4),release);
    lip.y=lerp(lip.y,fork.y-.47,release);
    for(let i=0;i<films;i++) for(let j=0;j<=rows;j++) {
      const t=min(1,j/12), w=.01*(1-j/19),k=(i*(rows+1)+j)*2;
      const th=j*1.1+i;
      v.lerpVectors(fork,lip,t);
      v.x+=(i-2)*.012+.009*sin(th*1.44);
      v.y-=sin(t*Math.PI)*lerp(.049,.175,a.chew)+max(0,j-12)*(.019+.005*i);
      v.z+=.014*cos(th)+.017*sin(t*Math.PI*2+a.time*4);
      pos.setXYZ(k,v.x+cos(th)*w,v.y,v.z+sin(th)*w);
      pos.setXYZ(k+1,v.x-cos(th)*w,v.y,v.z-sin(th)*w);
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
  };
}
