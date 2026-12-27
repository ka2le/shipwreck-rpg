import {Bone, DoubleSide, Group, Matrix4, Skeleton, SkinnedMesh} from 'three';
import {surface, loft, v, dye, smooth, lerp} from '../scavenger/surfaces.js';

const {sin, cos, abs, PI} = Math;

// Span, chord, rise above the taut membrane. The leading metacarpal
// follows the long first finger right around to the outermost hook.
const fingers = [
  [[0,0,0],[.22,.54,.037],[.46,.94,.085],[.8,1.19,.114],[1.14,1.33,.124],
    [1.71,1.34,.08],[2.19,1.16,.038],[2.55,.84,-.019],[2.76,.39,-.06],
    [2.78,-.054,-.082],[2.681,-.442,-.115]],
  [[0,0,0],[.46,.53,.066],[.94,.828,.085],[1.54,.913,.087],[2.07,.786,.052],
    [2.49,.49,.002],[2.716,.029,-.05],[2.681,-.442,-.115]],
  [[0,0,0],[.39,.244,.04],[.87,.426,.081],[1.32,.419,.063],
    [1.73,.255,.016],[1.954,-.018,-.015],[1.981,-.344,-.061]],
  [[0,0,0],[.29,.113,.042],[.76,.157,.056],[1.134,.063,.029],
    [1.327,-.121,-.008],[1.373,-.4,-.052]],
  [[0,0,0],[.23,-.032,.016],[.446,-.093,.013],[.683,-.262,-.004],[.73,-.467,-.045]],
  [[0,0,0],[-.074,-.083,-.049],[-.083,-.217,-.068],[-.134,-.372,-.153]]
];
const joint = v(-.202,.157,.066);
const stations = [0,.55,1.16,1.83,2.38];
// A pair this size spans a little under four metres. The shoulder is where both joints sit in the fur.
const size = .66, shoulder = v(.186,.142,.066);

function ray(profile,t) {
  const [s,c,h] = profile(t);
  return v(joint.x-s,joint.y+h,joint.z+c);
}

function fan(skin, spar, light) {
  const ribs = fingers.map(loft);
  for (let i=0; i<ribs.length-1; i++) {
    // All the panels meet on the actual articulated finger lines.
    const n = i===0 ? 14 : 24;
    function web(u,t) {
      const p=ray(ribs[i],t), far=ray(ribs[i+1],t);
      const width=p.distanceTo(far);
      p.lerp(far,u);
      const wave=sin(PI*u);
      const rim=t**8;
      if (i) {
        const notch=abs(sin(PI*u*2))**.61;
        const fray=.005*sin(45*u+i*9)+.004*cos(71*u+i);
        p.z+=rim*width*(.145*wave+.105*notch+fray);
        p.y-=rim*width*(.046*wave+.054*notch);
      }
      const tension=sin(PI*t);
      p.y+=width*wave*(.089+.009*sin(u*37+t*3)+.008*cos(u*18-t*6))*(1-.59*rim);
      const shade=.52+.44*wave**.51+.16*tension+.27*rim;
      const colour=dye(0xc5afd4).lerp(dye(0xffedc4),.15+.77*t*t)
        .multiplyScalar(shade*(.71+.38*smooth(0,.35,t))*(i ? 1 : .86));
      return [p,colour];
    }
    skin.grid(n,light ? 20 : 32,web,false,0,0,false);
    if (i) {
      spar.cord(5,n,u=>[web(u,1)[0],.003+.001*sin(u*44),dye(0xc48060)]);
    }
  }

  for (let i=0; i<ribs.length-1; i++) {
    const sections=fingers[i].length-1;
    const thickness=i===0 ? .025 : .018;
    const radius=t=>thickness*(1-.864*t)*(.93+.045*sin(t*101)+.16*cos(t*sections*2*PI)**6);
    spar.cord(light ? 6 : 9,sections*6,t=>[
      ray(ribs[i],t),radius(t),dye(0x743124).lerp(dye(0xd99261),
        .37+.26*cos(t*sections*2*PI)+.091*cos(t*127))
    ]);
    for (let j=1; j<sections; j++) {
      const t=j/sections, r=radius(t)*1.21;
      spar.oval(ray(ribs[i],t),r,r,r,dye(0x944828),0,8,6);
    }
  }
  // Wrist and flexor tendons taper into the fur on one shoulder.
  for (let i=-1; i<=1; i++) {
    spar.cord(9,8,t=>[v(-.049-.167*t,.062+.104*t+.014*sin(PI*t),.057+.029*i+.01*t),
      .032-.009*t+.007*cos(6*t),dye(i ? 0x84452f : 0xb57445)]);
  }
  spar.oval(joint,.041,.038,.049,dye(0x8c4a31));
}

// Feather the wrist into the shoulder and blend the same joints across
// both tissue and bone. The sail can turn edge-on during the upstroke.
function weight(mesh,membrane,kept) {
  mesh.boundingSphere.center.copy(joint);
  mesh.boundingSphere.radius=3.12;
  // The sail throws the shadow. Bones alone would draw a spider on the ground.
  mesh.castShadow=membrane;
  if (kept) return;
  const {position:p,skinIndex,skinWeight,uv}=mesh.geometry.attributes;
  for (let i=0; i<p.count; i++) {
    const s=joint.x-p.getX(i), c=p.getZ(i)-joint.z;
    if (membrane) uv.setXY(i,(s+.24)/3.15,(c+.625)/2.1);
    let b=stations.findIndex(span=>span>s);
    if (b<0) b=stations.length;
    const next=Math.min(b+1,stations.length);
    const k=b ? smooth(stations[b-1],stations[b] ?? 2.85,s) : smooth(-.076,0,s);
    skinIndex.setXYZW(i,b,next,0,0);
    skinWeight.setXYZW(i,1-k,k,0,0);
  }
}

function chain() {
  const links=[new Bone()];
  for (const [i,s] of stations.entries()) {
    const bone=new Bone();
    if (!i) bone.position.copy(joint);
    else bone.position.x=stations[i-1]-s;
    links[i].add(bone);
    links.push(bone);
  }
  links[0].updateMatrixWorld(true);
  return links;
}

export function wings(model, light, map, keep=()=>{}) {
  const links=chain(), rig=new Skeleton(links);
  const skin=surface(true,keep('web')), spar=surface(true,keep('hand')), {kept}=skin;
  if(!kept) fan(skin,spar,light);
  const web=skin.build('Singlewing • patagium',{
    map, bumpMap:map, bumpScale:.0018, emissiveMap:map, emissive:0x827586,
    roughness:.57, transparent:true, side:DoubleSide, alphaTest:.31,
    depthWrite:false, forceSinglePass:true
  },rig);
  const wrist=spar.build('Singlewing • hand',{roughness:.29},rig);
  weight(wrist,false,kept);
  weight(web,true,kept);

  // The other wing is the same one in a mirror: its own bones, the same skin.
  function reflect(mesh,bones) {
    const twin=new SkinnedMesh(mesh.geometry,mesh.material);
    twin.bind(bones,new Matrix4());
    Object.assign(twin,{name:mesh.name,castShadow:mesh.castShadow,receiveShadow:true,boundingSphere:mesh.boundingSphere.clone()});
    return twin;
  }
  const other=chain(), mirror=new Skeleton(other,rig.boneInverses.map(m=>m.clone()));
  const pair=[[-1,links,[wrist,web]],[1,other,[reflect(wrist,mirror),reflect(web,mirror)]]].map(([side,bones,parts])=>{
    const arm=new Group();
    arm.scale.set(-side*size,size,size);
    arm.position.set(side*(shoulder.x+joint.x*size),shoulder.y-joint.y*size,shoulder.z-joint.z*size);
    arm.add(bones[0],...parts);
    model.add(arm);
    return {side,bones};
  });

  return (a,down)=>{
    const {phase,lift,brake,dive:fold,bank,impact,tuck}=a;
    // The wrist starts down before the outer joint follows. On recovery
    // the flexible tip folds under the palm, reducing the swept radius.
    const drive=(1-.81*brake)*(1-.78*fold)*(1-down)*(1-tuck);
    const pitch=lerp(.72+.19*cos(phase)*drive+.27*brake-.58*fold,.17,tuck);
    for (const {side,bones} of pair) {
      // Into a turn the inner wing hangs back and the outer one reaches over.
      const stroke=lerp(.036+.47*sin(phase)*drive+.17*brake+lift-.13*impact-.12*side*bank,1.12,tuck);
      bones[1].rotation.set(-lerp(pitch,.05,down),-.234*drive-.1*fold-(a.sweep+.52*tuck)*(1-down),
        -lerp(stroke,-.094,down),'ZYX');
      for (let i=2;i<bones.length;i++) {
        const trail=phase-.56*i;
        bones[i].rotation.set(
          -.053*cos(trail)*drive+.056*fold,
          -.027-.30*fold*(1-tuck)-.29*down-.17*tuck,
          .118*cos(trail)*drive-.026*side*bank-.027*fold-.15*impact*(1-down)
          +(.069-.037*i)*down
        );
      }
    }
    web.material.emissiveIntensity=.76+.54*brake+.16*abs(bank);
  };
}
