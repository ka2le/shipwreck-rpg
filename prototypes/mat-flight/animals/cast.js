import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh, MeshBasicMaterial,
  RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rigBarkjaw } from '../../../game/wildlife/barkjaw/motion.js';
import { rig as seedling } from '../../../game/wildlife/seedling/rig.js';
import { bat } from '../../../game/wildlife/singlewing/bat.js';
import { stag } from '../../../game/wildlife/rimeantler/rig.js';
import { garden } from '../../../game/wildlife/rimeantler/garden.js';
import { rig as badger } from '../../../game/wildlife/scavenger/rig.js';
import { rig as mantle } from '../../../game/wildlife/mantleback/rig.js';
import { rig as cup } from '../../../game/wildlife/cuphorn/rig.js';
import { songbird } from '../../../game/wildlife/alarmcaller/bird.js';
import { sculpt } from '../../../game/wildlife/silkslug/animal.js';
import { canopy, corona, optics } from '../../../game/wildlife/stormbell/tissue.js';
import { fringe } from '../../../game/wildlife/stormbell/fringe.js';
import { clamp, lerp, smooth, wrapPi } from '../../valley-01/util.js';
import { ready, snowkeel } from './snowkeel.js';

const { sin, cos, atan2, hypot, max, min }=Math;
const { damp }=MathUtils;
const glb=url=>new GLTFLoader().loadAsync(url.href);
// The rigs load these themselves. Naming them here puts them in the offline list, which only follows the
// files of the game's own modules, and lets them all download at the same time.
const fetched=urls=>Promise.all(urls.map(url=>fetch(url).then(r=>r.arrayBuffer()).catch(()=>{})));

// The animals of the valley without their encounters: nobody is hunted here. Each entry builds one model
// and returns {root, show(home,time,dt,pass)}, where pass is how many metres the riders have gone past it.
export function cast({ctx,shared,limitMaps,inGrove}) {
  // The valley's air and light, and a soft way to come and go.
  function dress(root,coverage={value:0}) {
    const shades=[];
    root.traverse(o=>{
      if(o.isMesh && o.material.isMeshBasicMaterial) shades.push(o);
      if(!o.isMesh || !o.material.isMeshStandardMaterial) return;
      o.receiveShadow=true;
      // The grove only redraws its shadow map after several metres of travel.
      // Moving parts must not leave their last silhouettes on the ground.
      o.castShadow=false;
      inGrove(o.material,shared,coverage);
    });
    return {root,coverage,shades};
  }
  // Which way the riders are, seen from an animal that faces yaw.
  const toward=(x,z,yaw)=>wrapPi(atan2(ctx.player.x-x,ctx.player.z-z)-yaw);
  // 1 while the riders are flying by, 0 while they wait or are still far away.
  const passing=(pass,from=-24)=>ctx.pace*smooth(from,from+9,pass);

  async function barkjaw() {
    const {scene:root}=await glb(new URL('../../../game/wildlife/barkjaw/barkjaw.glb',import.meta.url));
    await limitMaps(root,'phone');
    const ox=rigBarkjaw(root,0), poll=root.getObjectByName('Poll');
    const mood={phase:0,stride:0,drive:0,sideStep:0,brace:0,unfurl:0,
      close:0,bite:0,chew:0,pull:0,swing:0,thrust:0,flinch:0,down:0,gaze:0};
    return {...dress(root),show({x,z,yaw,side,turn=.94},time,dt,pass) {
      const facing=yaw-side*turn, look=clamp(toward(x,z,facing),-.7,.7);
      // Grazes for a while, then looks up again. Whoever flies by gets its full attention.
      const graze=(smooth(.1,.75,sin(time*.62+1.9)))*(1-passing(pass));
      mood.gaze=look*(1-graze)*.62+.055*sin(time*1.72);
      ox.pose(ctx,{x,z,yaw:facing,side},time,mood);
      poll.rotation.x+=graze*(.52+.05*sin(time*5.1));
    }};
  }

  async function seedlings() {
    const root=new Group(), stock={}, plants=[seedling('phone',stock,1.49),seedling('phone',stock,1.12)];
    root.add(...plants.map(p=>p.model));
    const arm=plants[0].model.getObjectByName('Branch'), hand=arm.getObjectByName('Fork');
    return {...dress(root),show({x,z,yaw,side},time,dt,pass) {
      const look=smooth(-15,-4,pass);
      plants.forEach((plant,i)=>{
        const u=i?.99:-.86, w=i?-.44:.33;
        plant.pose({x:x+u*cos(yaw)+w*sin(yaw),z:z-u*sin(yaw)+w*cos(yaw),
          yaw:yaw-side*(.31+i*.38),state:'dig',time:time+2.6*i,age:time,side,
          look:.19+.36*look,drive:0,phase:0,alarm:0,stride:0},ctx,dt);
      });
      arm.rotation.z-=look*(.94+.14*sin(time*5.7));
      arm.rotation.y+=look*.55;
      hand.rotation.z-=look*(.51+.5*sin(time*5.7-.85));
    }};
  }

  let mist;
  function stormbell(phase,size,lift) {
    mist??=optics(ctx);
    const uniforms={...mist.uniforms,uCore:{value:new Vector3()},uPulse:{value:0},uFade:{value:0}};
    const root=new Group(), bell=canopy(uniforms,'phone'), arms=fringe('phone',uniforms), core=corona(uniforms);
    root.name='Stormbell';
    root.scale.setScalar(size);
    root.add(bell,core,arms.mesh);
    return {...dress(root,uniforms.uFade),air:true,show({x,y,z,yaw,side,lift:higher=0},time) {
      const t=time+phase, pulse=sin(t*2.94);
      const drift=.32*sin(t*.82), height=y+lift+higher+.16*pulse+.26*sin(t*1.12);
      root.position.set(x+drift*cos(yaw),height,z-drift*sin(yaw));
      // The filaments trail to local -X. Keep them outside the mat's lane.
      root.rotation.y=yaw+(side>0?Math.PI:0)+.25*sin(t*.59);
      uniforms.uCore.value.copy(root.position);
      uniforms.uCore.value.y+=.109*size;
      uniforms.uPulse.value=pulse;
      bell.rotation.set(.044*sin(t),.19*sin(t*.45),-.106-.076*sin(t*.72));
      bell.scale.set(1-.075*pulse,1+.14*pulse,1-.075*pulse);
      core.scale.set(1+.036*pulse,1,1+.036*pulse);
      arms.pose({time:t,pulse,charge:0,aim:0,fall:0,lift:2,flinch:0,slopeX:0,slopeZ:0});
    }};
  }

  // Keep the bat's broad wing on the inside of a lazy circle, even if
  // the mat hovers at the turn for a while.
  async function singlewing(renderer) {
    const skin=await new TextureLoader().loadAsync(new URL('../../../game/wildlife/singlewing/patagium.webp',import.meta.url).href);
    skin.colorSpace=SRGBColorSpace;
    skin.wrapS=skin.wrapT=RepeatWrapping;
    renderer.initTexture(skin);
    const flyer=bat('phone',skin), glide={lift:.065,brake:0,dive:0,alert:0,bank:-.36,roll:-.19,impact:0,tuck:0,sweep:0,look:0};
    flyer.model.scale.setScalar(.85);
    return {...dress(flyer.model),air:true,show({x,y,z,yaw,lift=1.19},time,dt,pass) {
      const phase=time*10.3, turn=yaw-time*1.46-.17*sin(time*1.94);
      flyer.model.position.set(x+1.3*cos(turn),y+lift+.23*sin(turn*2)+.07*sin(phase-1.6),z-1.3*sin(turn));
      flyer.pose({...glide,phase,time,yaw:turn,pitch:-.046+.065*sin(phase)},0,pass>-8);
    }};
  }

  // Grazes with its rack of hanging moss and lifts its head for the riders.
  async function whiteStag() {
    const files=fetched([new URL('../../../game/wildlife/rimeantler/stag.glb',import.meta.url),
      new URL('../../../game/wildlife/rimeantler/ermine.webp',import.meta.url),
      new URL('../../../game/wildlife/rimeantler/veins.webp',import.meta.url)]);
    await files;
    const root=new Group(), height=(x,z)=>ctx.height(x,z), deer=stag(ctx,height);
    await deer.ready;
    const moss=garden(root,deer.head,height,true);
    moss.texture(deer.grain);
    // The leaves in its mouth do not hang on bones and need another shader. Only a material of their own has it ready in time.
    root.traverse(o=>{ if(o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) o.material=o.material.clone(); });
    root.add(deer.body);
    const a={step:0,neck:-.7,pitch:.1,look:0,roll:0,brace:0,drive:0,spin:0,stride:0,chew:0,impact:0,down:0,side:1};
    let last;
    return {...dress(root),far:44,show(home,time,dt,pass) {
      const {x,z,yaw,side,turn=.8}=home, fresh=last!==home, feed=time%8.7, lift=.044*sin(1.47*time);
      last=home;
      Object.assign(a,{x,z,y:height(x,z),yaw:yaw-side*turn,time});
      const attention=passing(pass,-30), dip=(1-smooth(2.35,4.51,feed)+smooth(5.58,8.48,feed))*(1-attention);
      const chew=dip*.5*(1+sin(13*time+.44*sin(3*time)));
      const ease=(k,to,rate)=>{ a[k]=fresh ? to : damp(a[k],to,rate,dt); };
      ease('neck',lerp(-.734+lift,.935+.035*chew,dip),4);
      ease('pitch',lerp(.072+lift,.55+.031*chew,dip),4);
      ease('look',lerp(clamp(toward(x,z,a.yaw),-.75,.75),-.092+.12*sin(1.67*time),dip),4);
      ease('roll',.048*sin(2.7*time),7);
      a.chew=chew;
      deer.pose(a,dt,fresh);
      root.updateMatrixWorld(true);
      moss.update(a,dt,fresh,true);
    }};
  }

  // Digs with its nose, sits up and sniffs when somebody comes.
  async function stripedBadger() {
    const beast=badger('phone');
    const a={phase:0,side:1,diet:0,carrying:true,fill:[1,.6],stock:[0,.95],reserves:[.42,.74],
      alarm:0,feed:0,watch:.3,turn:0,walk:0,drive:0,gaze:0,state:'sniff',age:0};
    beast.model.scale.setScalar(1.6);
    return {...dress(beast.model),show({x,z,yaw,side,turn=.7},time,dt,pass) {
      const attention=passing(pass), dig=smooth(-.1,.25,sin(time*.8+2))*(1-attention);
      Object.assign(a,{x,z,yaw:yaw-side*turn,time,age:time,state:dig>.5 ? 'fungi' : 'sniff'});
      a.feed=damp(a.feed,dig,5,dt);
      a.gaze=damp(a.gaze,(1-dig)*clamp(toward(x,z,a.yaw),-.7,.7),5,dt);
      beast.pose(a,dt,ctx);
    }};
  }

  // Rings that spread on the water around a swimmer.
  function ripples() {
    const points=[], tints=[], index=[], n=40, rows=[[.9,0],[1,1],[1.06,.5],[1.16,0]];
    for(let k=0;k<3;k++) rows.forEach(([r,alpha],j)=>{ for(let i=0;i<=n;i++) {
      const t=i/n*Math.PI*2, w=1+.05*sin(3*t+k)+.03*sin(7*t);
      points.push(sin(t)*r*w,0,cos(t)*r*w*1.25);
      tints.push(.86,.97,1,alpha*(.55+.45*sin(5*t+k*2)));
      if(i && j) { const a=points.length/3-1; index.push(a-n-2,a-1,a,a-n-2,a,a-n-1); }
    } });
    const g=new BufferGeometry(), at=new Float32BufferAttribute(points,3), tint=new Float32BufferAttribute(tints,4), per=points.length/9;
    g.setAttribute('position',at);
    g.setAttribute('color',tint);
    g.setIndex(index);
    const mesh=new Mesh(g,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide}));
    mesh.frustumCulled=false;
    mesh.renderOrder=8; // on top of the water, which comes last
    mesh.show=(x,y,z,yaw,time)=>{
      mesh.position.set(x,y+.03,z);
      mesh.rotation.y=yaw;
      for(let k=0;k<3;k++) {
        const age=(time*.22+k/3)%1, size=1.5+age*2.1, strength=.75*smooth(0,.14,age)*(1-age)**1.4;
        for(let i=k*per;i<(k+1)*per;i++) { at.setXYZ(i,points[3*i]*size,0,points[3*i+2]*size); tint.setW(i,tints[4*i+3]*strength); }
      }
      at.needsUpdate=tint.needsUpdate=true;
    };
    return mesh;
  }

  // The great tortoise munches leaves with a whole garden on its back. In the lake it swims with its head up.
  async function mantleback() {
    await fetched([new URL('../../../game/wildlife/mantleback/hide.webp',import.meta.url),
      new URL('../../../game/wildlife/mantleback/scute.webp',import.meta.url),
      new URL('../../../game/wildlife/mantleback/humus.webp',import.meta.url),
      new URL('../../../game/wildlife/mantleback/honey.webp',import.meta.url)]);
    const beast=mantle(ctx,{x:0,z:0,yaw:0,seed:1313,point:(x,z)=>new Vector3(x,0,z)}), [bed]=beast.root.children;
    await beast.ready;
    const a={time:0,alarm:0,impact:0,side:1,turn:0,state:'feed',strike:new Vector3(),gills:new Vector3()}, up=new Vector3();
    const skull=beast.root.getObjectByName('Skull'), wash=ripples();
    beast.root.add(wash);
    let last;
    return {...dress(beast.root),far:38,show(home,time,dt,pass) {
      const {x,z,yaw,side,turn=.9,swims}=home, facing=yaw-side*turn, stroll=.292*sin(.649*time);
      if(last!==home) {
        last=home;
        beast.reset();
        a.turn=0;
        // The litter it stands in leans with the ground.
        const h=ctx.height;
        up.set(h(x-1.6,z)-h(x+1.6,z),3.2,h(x,z-1.6)-h(x,z+1.6)).normalize();
        bed.quaternion.setFromUnitVectors(new Vector3(0,1,0),up);
        bed.position.set(x,h(x,z)-.03,z);
        bed.children.forEach(o=>o.visible=!swims);
      }
      Object.assign(a,{x:x+stroll*sin(facing),z:z+stroll*cos(facing),yaw:facing+.1*sin(.68*time),time,age:time,
        pair:sin(time*5.83)>0 ? 1 : -1});
      const attention=max(passing(pass,-26),swims ? .8 : 0);
      a.alarm=damp(a.alarm,attention*.8,2.5,dt);
      a.turn=damp(a.turn,attention*clamp(toward(x,z,facing),-.5,.5),3,dt);
      beast.pose(a,dt,min(11,hypot(ctx.player.x-x,ctx.player.z-z)));
      wash.visible=!!swims;
      if(swims) {
        skull.position.y+=.36+.05*sin(time*1.3);
        skull.rotation.x-=.2;
        wash.show(a.x,swims,a.z,facing,time);
      }
    }};
  }

  // Digs a hollow, lets the water run out of its horns and drinks.
  async function cuphorn() {
    const {scene:body}=await glb(new URL('../../../game/wildlife/cuphorn/cuphorn.glb',import.meta.url));
    await limitMaps(body,'phone');
    const root=new Group(), cow=cup(Object.create(ctx,{cuphorn:{value:body}}),root), skull=body.getObjectByName('Skull');
    const a={drive:0,phase:0,turn:0,side:1,pain:0,impact:0,work:1,brace:0,raise:0,thrust:0,state:'dig'};
    let last, look=0;
    return {...dress(root),show(home,time,dt,pass) {
      const {x,z,yaw,side,turn=.8}=home, fresh=last!==home, attention=passing(pass);
      if(fresh) { last=home; cow.reset(); }
      Object.assign(a,{x,z,yaw:yaw-side*turn,time,age:time});
      a.work=fresh ? 1 : damp(a.work,1-attention,3,dt);
      a.raise=damp(a.raise,attention*.8,3,dt);
      look=damp(look,attention*clamp(toward(x,z,a.yaw),-.7,.7),4,dt);
      cow.pose(a,dt,hypot(ctx.player.x-x,ctx.player.z-z)<10);
      if(skull) skull.rotation.y+=look*.8;
    }};
  }

  // Sits on its stone and blows up the red balloon under its beak when somebody comes.
  async function bird() {
    await fetched([new URL('../../../game/wildlife/alarmcaller/feathers.webp',import.meta.url),
      new URL('../../../game/wildlife/alarmcaller/gular.webp',import.meta.url)]);
    const wren=songbird('phone'), mood={voice:0,air:.4,effort:0,flinch:0,fall:0,side:1};
    await wren.ready;
    wren.model.scale.setScalar(1.75);
    return {...dress(wren.model),show({x,y,z,yaw,side,turn=.75},time,dt,pass) {
      const puff=max(passing(pass,-26),.55*smooth(.2,.9,sin(time*.9)));
      mood.air=damp(mood.air,.39+.61*puff,3,dt);
      mood.effort=damp(mood.effort,puff*.8,3,dt);
      const hop=max(0,sin(time*7.5))*smooth(.86,.98,sin(time*1.2))*.09;
      wren.model.position.set(x,y+hop,z);
      wren.model.rotation.y=yaw-side*turn-Math.PI/2; // it is built facing +x
      wren.pose({...mood,time});
    }};
  }

  // Creeps along with its lights on.
  function slug() {
    const root=new Group(), {position:o}=root, big=1.5, body=sculpt(root,'phone',(x,z)=>(ctx.height(o.x+big*x,o.z+big*z)-o.y)/big);
    root.scale.setScalar(big);
    const a={side:1,age:0,charge:0,drive:0,impact:0,down:0,travel:0,aim:0};
    return {...dress(root),show({x,z,yaw,side,turn=.8},time,dt,pass) {
      const creep=.28*sin(.436*time), facing=yaw-side*turn;
      o.set(x,ctx.height(x,z),z);
      Object.assign(a,{x:creep*sin(facing),z:creep*cos(facing),yaw:facing+.128*sin(1.241*time),time,distance:4});
      a.charge=damp(a.charge,.55*passing(pass),2.5,dt); // stretches its neck and shines for the riders
      body.pose(a);
    }};
  }

  const swimmer=()=>{ const keel=snowkeel(); return {...dress(keel.root),far:44,ready,show:(home,time,dt,pass)=>keel.show(home,time,dt,pass,ctx)}; };
  return {
    barkjaw, seedlings, singlewing, mantleback, cuphorn, bird, slug, stag:whiteStag, badger:stripedBadger,
    stormbell:()=>stormbell(0,1.4,1.25), 'little stormbell':()=>stormbell(1.71,.89,2.28),
    snowkeel:swimmer, 'second snowkeel':swimmer,
    dispose() { mist?.dispose(); }
  };
}
