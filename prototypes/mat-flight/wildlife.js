import { Group, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rigBarkjaw } from '../../game/wildlife/barkjaw/motion.js';
import { rig as seedling } from '../../game/wildlife/seedling/rig.js';
import { bat } from '../../game/wildlife/singlewing/bat.js';
import { canopy, corona, optics } from '../../game/wildlife/stormbell/tissue.js';
import { fringe } from '../../game/wildlife/stormbell/fringe.js';
import { smooth } from '../valley-01/util.js';
import { at, heading } from './flight.js';

const { sin, cos } = Math;
// Metres along the trail, offset to the pilot's right, room for the animal.
const winter = [14,-4.75,2.1], briars = [49,3.8,2];
const falls = [85,-3.6,2.2], roost = [103,4.7,2.7], bend = [165,4.55,2.6];
export const wildlifeClearings = [winter, briars, falls, roost, bend];

function site([s,offset]) {
  const yaw=heading(s);
  const {x,y,z}=at(s).addScaledVector(new Vector3(cos(yaw),0,-sin(yaw)),offset);
  return {s,x,y,z,yaw,side:Math.sign(offset)};
}

// Use the valley's animation rigs directly. The riders pass through without
// entering any encounter or adding targets to the scene.
export async function createMatWildlife({scene, terrain, shared, renderer},camera) {
  const [{inGrove, limitMaps, release}, {scene:ox}, patagium] = await Promise.all([
    import('../living-grove-01/wildlife/index.js'),
    new GLTFLoader().loadAsync(new URL('../../game/wildlife/barkjaw/barkjaw.glb',import.meta.url).href),
    new TextureLoader().loadAsync(new URL('../../game/wildlife/singlewing/patagium.webp',import.meta.url).href)
  ]);
  await limitMaps(ox,'phone');
  const ctx={quality:'phone', shared, height:terrain.height, player:new Vector3()};
  const group=new Group(), actors=[];
  group.name='Valley wildlife';
  scene.add(group);

  // The sites are far apart, so a single rig can serve both bends without
  // keeping duplicate skinned meshes or updating out-of-view joints.
  function resident(root, sites, pose, coverage={value:0}) {
    root.traverse(o=>{
      if(!o.isMesh || !o.material.isMeshStandardMaterial) return;
      o.receiveShadow=true;
      // The grove only redraws its shadow map after several metres of travel.
      // Moving parts must not leave their last silhouettes on the ground.
      o.castShadow=false;
      inGrove(o.material,shared,coverage);
    });
    root.visible=false;
    group.add(root);
    const homes=sites.map(site);
    actors.push((s,time,dt)=>{
      const home=homes.find(p=>p.s-s<27 && p.s-s>-5);
      root.visible=!!home;
      if(!home) return;
      coverage.value=1-smooth(18,27,home.s-s);
      pose(home,time,dt,s-home.s);
    });
  }

  const barkjaw=rigBarkjaw(ox,0);
  const watch={phase:0, stride:0, drive:0, sideStep:0, brace:0, unfurl:0,
    close:0, bite:0, chew:0, pull:0, swing:0, thrust:0, flinch:0, down:0, gaze:0};
  resident(ox,[winter,bend],(home,time,dt,pass)=>{
    const {x,z,side}=home, yaw=home.yaw-side*.94;
    watch.gaze=side*(.29-.67*smooth(-10,1,pass))+.055*sin(time*1.72);
    barkjaw.pose(ctx,{x,z,yaw,side},time,watch);
  });

  const bed=new Group(), stock={};
  const plants=[seedling('phone',stock,1.49),seedling('phone',stock,1.12)];
  bed.add(...plants.map(p=>p.model));
  const arm=plants[0].model.getObjectByName('Branch'), hand=arm.getObjectByName('Fork');
  resident(bed,[briars],({x,z,yaw},time,dt,pass)=>{
    const look=smooth(-15,-4,pass);
    plants.forEach((plant,i)=>{
      const u=i?.99:-.86, w=i?-.44:.33;
      plant.pose({x:x+u*cos(yaw)+w*sin(yaw), z:z-u*sin(yaw)+w*cos(yaw),
        yaw:yaw-.31-i*.38, state:'dig', time:time+2.6*i, age:time, side:1,
        look:.19+.36*look, drive:0, phase:0, alarm:0, stride:0},ctx,dt);
    });
    arm.rotation.z-=look*(.94+.14*sin(time*5.7));
    arm.rotation.y+=look*.55;
    hand.rotation.z-=look*(.51+.5*sin(time*5.7-.85));
  });

  const mist=optics(ctx);
  function stormbell(sites,phase,size,lift) {
    const uniforms={...mist.uniforms,uCore:{value:new Vector3()},uPulse:{value:0},uFade:{value:0}};
    const root=new Group(), bell=canopy(uniforms,'phone');
    const arms=fringe('phone',uniforms), core=corona(uniforms);
    root.name='Stormbell';
    root.scale.setScalar(size);
    root.add(bell,core,arms.mesh);
    resident(root,sites,({x,y,z,yaw,side},time)=>{
      const t=time+phase, pulse=sin(t*2.94);
      const drift=.32*sin(t*.82), height=y+lift+.16*pulse+.26*sin(t*1.12);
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
    },uniforms.uFade);
  }
  stormbell([falls,[285,3.65]],0,1.4,1.25);
  stormbell([[89,-4.5],[291,4.35]],1.71,.89,2.28);

  // Keep the bat's broad wing on the inside of a lazy circle, even if
  // the mat hovers at the turn for a while.
  patagium.colorSpace=SRGBColorSpace;
  patagium.wrapS=patagium.wrapT=RepeatWrapping;
  const flyer=bat('phone',patagium);
  flyer.model.scale.setScalar(.85);
  const glide={lift:.065, brake:0, dive:0, alert:0, bank:-.36,
    roll:-.19, impact:0, tuck:0, sweep:0, look:0};
  resident(flyer.model,[[roost[0],roost[1]-1.1],[199,-3.6]],({x,y,z,yaw},time,dt,pass)=>{
    const phase=time*10.3, turn=yaw-time*1.46-.17*sin(time*1.94);
    flyer.model.position.set(x+1.3*cos(turn),y+1.19+.23*sin(turn*2)+.07*sin(phase-1.6),
      z-1.3*sin(turn));
    flyer.pose({...glide, phase, time, yaw:turn, pitch:-.046+.065*sin(phase)},0,pass>-8);
  });
  // The Singlewing first enters view at the falls, mid-turn. Prepare its
  // wing texture and the residents' materials before the riders launch.
  renderer.initTexture(patagium);
  renderer.compile(group,camera,scene);
  return {
    update(s,time,dt,camera) {
      ctx.player.copy(camera.position);
      for(const draw of actors) draw(s,time,dt);
    },
    dispose() {
      mist.dispose();
      release(group);
    }
  };
}
