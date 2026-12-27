import {Bone, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Skeleton} from 'three';
import {clamp} from '../../../prototypes/valley-01/util.js';
import {v,smooth} from '../scavenger/surfaces.js';
import {coat} from './coat.js';
import {limbs} from './limbs.js';
import {face} from './face.js';
import {gait} from '../gait.js';

const {sin,cos,max,PI}=Math;
export const rhythm=[.18,.51,1.15], cycle=5.86;
const pulse=(t,at,rise,hold,fall)=>smooth(at-rise,at,t)*smooth(at+hold+fall,at+hold,t);

// The coat throws a soft shadow. The small shadows under individual pads
// and fingertips separate as each hand rises away from the crust.
function occlusion(model) {
  const g=new BufferGeometry(), index=[], rgba=[], n=6;
  for(let k=0;k<5;k++) for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const q=rgba.length/4;
    rgba.push(.012,.009,.014,smooth(1,.03,(2*i/n-1)**2+(2*j/n-1)**2)*(k?.56:.51));
    if(i&&j) index.push(q-n-2,q-1,q,q-n-2,q,q-n-1);
  }
  const position=new Float32BufferAttribute(new Float32Array(3*rgba.length/4),3);
  g.setAttribute('position',position);
  const colour=new Float32BufferAttribute(rgba,4);
  g.setAttribute('color',colour);
  g.setIndex(index);
  const mat=new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1});
  const mesh=new Mesh(g,mat);
  mesh.frustumCulled=false;
  model.add(mesh);
  return (pads,ground,jump)=>{
    mat.opacity=1-.53*jump;
    let q=0;
    for (const [x,z,width,depth,strength=1] of pads) {
      for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
        const u=x+width*(2*i/n-1), w=z+depth*(2*j/n-1);
        colour.setW(q,strength*rgba[4*q+3]);
        position.setXYZ(q++,u,ground(u,w)+.015,w);
      }
    }
    position.needsUpdate=true;
    colour.needsUpdate=true;
  };
}

// Those of a pack wear one and the same skin.
export function hunter(quality,pack) {
  const model=new Group(), bones=[];
  model.name='Tapping Hunter';
  function joint(name,p) {
    const b=new Bone();
    b.name=name;
    b.position.copy(p);
    model.add(b);
    return bones.push(b)-1;
  }
  const j={hips:joint('Hips',v(0,.655,-.45)),chest:joint('Breast',v(0,.68,.17)),
    head:joint('Mask',v(0,.67,.417)),crest:joint('Hackles',v(0,.924,.016))};
  const density=quality==='phone'?.56:quality==='high'?1.46:1;
  const rig={j,joint,bones,density,key:part=>pack ? `hunter-${part}-${quality}` : undefined};
  const {feet,build}=limbs(rig);
  const listen=face(rig);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  const [hide,cloak]=coat({...rig,skeleton});
  const [skin,nails]=build(skeleton);
  model.add(hide,cloak,skin,nails);
  const shadow=occlusion(model);
  const chest=bones[j.chest], hips=bones[j.hips], head=bones[j.head], crest=bones[j.crest];

  const spot=v();
  let steps;
  function pose(a,height,distance,dt) {
    // On the hunt it runs on its knuckles like a lean ape, hind feet landing just behind the hands.
    steps??=gait({height,rate:[.85,.33],duty:[.62,.055,.28],trotting:[.8,1.6],running:[3,4.6],lift:[.12,.24],
      shift:.1,far:.7,rest(h) { h.x=h.sign*(h.front?.53:.365); h.z=h.front?.614:-.515; }});
    const paws=steps.step(a,dt,a.fresh), run=paws.run*a.drive;
    a.fresh=false;
    a.phase=paws.phase*2*PI;
    const near=distance<9.5;
    cloak.geometry.setDrawRange(0,near?Infinity:Math.floor(435*density)*36);
    hide.geometry.setDrawRange(0,near?Infinity:68*61*6);
    nails.visible=near;
    const {x,z,yaw,age,time,beat,state,alert,drive,phase}=a;
    const c=cos(yaw), s=sin(yaw), floor=height(x,z);
    const ground=(u,w)=>height(x+c*u+s*w,z-s*u+c*w)-floor;
    const front=ground(0,.485), back=ground(0,-.415);
    const slope=clamp(back-front,-.41,.41);
    model.position.set(x,floor,z);
    model.rotation.y=yaw;

    const lunge=state==='lunge'?clamp(age/.47,0,1):0;
    const lock=state==='windup'?smooth(0,.54,age):state==='lunge'?smooth(.47,0,lunge):0;
    const spread=state==='windup'?smooth(.04,.57,age):state==='lunge'?smooth(.57,.18,lunge):0;
    const reach=state==='lunge'?pulse(lunge,.55,.44,.087,.363):0;
    const leap=state==='lunge'?sin(PI*lunge):0;
    const land=state==='recover'?pulse(age,.106,.106,.048,.29):0;
    const pain=state==='flinch'?pulse(age,.075,.075,.041,.32):0;
    const fall=state==='dead'?smooth(0,.58,age):0;
    const feeding=(1-alert)*(1-drive)*(1-fall)*(1-pain);
    const snatch=feeding*pulse(beat,3.8,.176,.173,.58);
    const bend=feeding*pulse(beat,1.83,.61,.29,.45);
    const switchHand=pulse(beat,2.1,.63,.937,.738);
    const tap=(k)=>max(...rhythm.map(t=>pulse(beat,t+k,.12,.044,.116)));
    const tapping=max(tap(0),tap(2.12))*feeding;
    const breath=.017*sin(time*4.74)*(1-fall);
    const sway=.031*drive*sin(phase)*(1-.5*run), rock=run*cos(phase-.77*2*PI);
    const shift=.054*feeding*(2*switchHand-1)+sway;
    const lift=.022*drive*cos(phase*2)*(1-.6*run);
    const foreRise=front+breath-.14*lock+.25*leap-.114*land+.041*pain
      -.102*snatch-.048*bend-.018*tapping+lift-.075*rock-.36*fall;
    const hindRise=back+.51*breath-.077*lock+.228*leap-.041*land-lift+.08*rock-.327*fall;
    const push=-.082*lock+.11*reach+.055*snatch-.047*pain;
    const roll=.064*feeding*(1-2*switchHand)-.27*pain*a.side-.69*fall*a.side;
    const tilt=.29*bend-.125*feeding+.056*sin(time*2.9);
    chest.position.set(shift,.68+foreRise,.17+push);
    chest.rotation.set(slope+.061*bend+.15*rock,.05*sway,roll);
    hips.position.set(-sway,.655+hindRise,-.45-.045*lock-.07*leap);
    hips.rotation.set(slope-.17*rock,-sway,roll*.66);
    head.position.set(shift,.67+foreRise+.114*alert-.068*lock+.082*pain-.077*fall,
      .417+push+.04*reach+.042*snatch);
    head.rotation.set(slope+.016*sin(time*4.28)+.104*bend+.17*snatch-.41*alert+.16*lock
      -.24*pain+.045*tapping-.21*fall,a.gaze+.081*sin(time*3.1)*feeding-.21*pain*a.side
      +.47*fall*a.side,tilt+.18*pain*a.side-.72*fall*a.side);
    crest.position.set(shift*.48,.924+.48*(hindRise+foreRise)+.19*lock+.054*alert
      +.07*pain-.06*leap+.013*sin(time*4.75-.61),.016+.069*lock+.065*push);
    crest.rotation.set(slope+.13*lock,0,.8*roll);
    listen(time,alert,lock,pain,tilt,fall);
    const pads=[[0,.019,.669+.22*fall,1.006]], hands=[];
    for(const {side,foreleg,hind} of feet) {
      const [foot,hand]=[false,true].map(front=>paws.feet.find(h=>h.sign===side && h.front===front));
      paws.local(foot,a,floor,spot);
      const footX=spot.x+side*.194*fall, footZ=spot.z-.186*leap+.049*fall;
      const footLift=foot.rise+.205*leap;
      const y=ground(footX,footZ);
      hind({x:footX,z:footZ,y:y+footLift,rise:hindRise,
        pitch:clamp((y-ground(footX,footZ+.17))/.17,-.38,.38)+.56*leap,
        base:v(side*.223-sway,.656+hindRise,hips.position.z)});
      pads.push([footX,footZ+.072,.172,.252]);

      const raised=side===1?1-pulse(beat,1.64,.411,1.92,.291):pulse(beat,2.1,.428,.937,.738);
      const strike=tap(side===1?2.12:0);
      const hang=feeding*raised*(1-snatch);
      const tapLift=(.107+.028*sin(6.7*time))*(1-strike)*(1-raised)*feeding*(1-snatch);
      // Open hands go with the body. Otherwise the knuckles carry it and stay where they are.
      paws.local(hand,a,floor,spot);
      const carry=(1-hang)*max(0,1-spread-reach)*(1-fall);
      const wristX=side*(.53+.127*hang+.165*spread-.31*reach-.12*snatch+.056*fall)+(spot.x-side*.53)*carry;
      const wristZ=.614-.251*hang-.317*spread+.278*reach-.092*fall+.043*snatch+(spot.z-.614)*carry;
      const altitude=(.593+.054*sin(5.3*time+side))*hang+tapLift+
        .56*spread+.564*reach+.231*leap+.15*pain+hand.rise*carry;
      const base=v(.242*side+shift,.677+foreRise+roll*side*.17,.174+push);
      const points=foreleg({x:wristX,z:wristZ,altitude,base,time,lift:hang+.64*spread,
        strike:reach,spread,turn:side*(-.122+(side>0?.39:.745)*hang+.5*spread-.21*reach-.44*snatch),
        roll:side*(.4*hang-.61*spread-.89*reach-.69*fall)},ground);
      const q=points[1].point, size=1-smooth(.016,.217,altitude);
      pads.push([q.x,q.z-.036,.19,.169,size]);
      hands.push({side,points,contact:altitude<.001});
    }
    shadow(pads,ground,leap);
    const toWorld=p=>({x:x+p.x*c+p.z*s,y:p.y+floor,z:z-p.x*s+p.z*c});
    return {hands,toWorld,centre:toWorld(chest.position)};
  }
  return {model,pose};
}
