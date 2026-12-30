// One valley, seen from two places. Only the nearest arch can be seen. While walking up to it,
// warm the ground and plants around its partner. The second eye uses the real scene and never
// runs a second simulation, advances the weather or moves the player.
import * as T from 'three';
import { smooth } from '../../valley-01/util.js';
import { timber } from '../environment/trees/light.js';
import { crossed, crossPose, exitFrame, gate, gateApproach, local, nearest, place } from './places.js';
import { bough, pane, posts } from './arch.js';
import { spill } from './spill.js';
import { across, cover, createView } from './view.js';
import { outer } from './pane.js';
import { waymarks } from './choice.js';
import { voice } from './voice.js';

const WARM=46, FADE=16, FAR=24;

export function createPortals({scene,world,renderer,quality,shared,sound,pose,seed,open=[],save=true}) {
  const view=createView(renderer), eye=new T.PerspectiveCamera(), marks=waymarks(open,save ? undefined : null), say=voice(sound);
  const height=(x,z)=>world.height(x,z);
  const group=new T.Group(); group.name='gates'; scene.add(group);
  const ways=new Map();
  let events={}, last=null, near=null, visible=null;

  // Use the very model already standing in the forest. A straight arch between the tree
  // portraits serves as a fallback until the more detailed trunks are ready.
  function raise(g,wood) {
    const partner=gate(g.partner), y=height(g.x,g.z), at={ ...g, y, sourceForm:partner.form };
    const outside=(at,u,v)=>{ const {x,z}=place(at,u,v); return height(x,z)-y; };
    // The bough wears local snow. A drift can blow through the gap from either bank.
    const localSnow=world.land.probe(g.x,g.z).snow;
    const winter=localSnow>.5 || world.land.probe(partner.x,partner.z).snow>.5;
    const foot=new Float32Array([0,0,localSnow]);
    const pair=wood ? posts(g,wood.geometry) : [-1,1].map(side=>()=>[side*g.apart,0,.4]);
    const {geometry,line}=bough(g,pair,seed+g.slot*17);
    geometry.setAttribute('aFoot',new T.InstancedBufferAttribute(foot,3));
    const bark=wood ? timber({material:wood.material.clone()},shared,90)
      : new T.MeshLambertMaterial({color:0x654734,vertexColors:true});
    const arm=new T.InstancedMesh(geometry,bark,1);
    arm.setMatrixAt(0,new T.Matrix4().makeRotationY(g.turn).setPosition(g.x,y,g.z));
    arm.computeBoundingSphere(); arm.castShadow=arm.receiveShadow=true; arm.name='gate-bough';
    const gap=pane(g,pair,line,u=>outside(g,u,0));
    const {mesh,uniforms}=outer(gap,g,y,view.uniforms,shared);
    const snow=winter ? spill(g,y,outside,shared,quality) : null;
    const root=new T.Group(); root.name='gate-'+g.id; root.add(arm,mesh);
    if (snow) root.add(snow.root);
    group.add(root); root.updateMatrixWorld(true);
    return { at,wood,mesh,uniforms,snow,box:gap.boundingBox.clone().expandByScalar(.05),
      dispose() {
        root.removeFromParent();
        root.traverse(o=>{ o.geometry?.dispose(); o.material?.dispose(); });
        arm.dispose();
      }
    };
  }
  function ensure(g) {
    const wood=world.gateWood?.(g.form);
    let w=ways.get(g);
    if (!w || w.wood!==wood) {
      w?.dispose();
      w=raise(g,wood); ways.set(g,w);
      world.rebakeShadows?.();
    }
    return w;
  }

  function step(ox,oz) {
    if (pose.debugFlight) return;
    const {g,d}=nearest(pose.x,pose.z);
    if (d>4 || crossed(g,g,ox,oz,pose.x,pose.z)!==1 || pose.y-height(g.x,g.z)>g.bough) return;
    const {angle,dy}=crossPose(pose,g,exitFrame(g,height),height);
    events.carry?.(pose,dy);
    events.turned?.(angle);
    events.parted?.();
    events.moved?.();
    last={from:g.id,to:g.partner};
    say.enter(marks.wake(g.id));
  }

  function update(time,dt,camera,flying) {
    const {x,z}=camera.position, {g,d}=nearest(x,z);
    near=d<WARM ? g : null; visible=null;
    const partner=near && gate(g.partner);
    for (const [site,w] of ways) {
      if (site!==near && site!==partner) { w.dispose(); ways.delete(site); }
      else w.mesh.visible=false;
    }
    const {v}=local(g,x,z);
    say.near(d,v,dt);
    let ahead;
    if (near) {
      const w=ensure(g), other=ensure(partner);
      const px=view.scale(camera), clear=v>0 ? 1-smooth(FADE,FAR,d) : 0;
      w.snow?.update(px,clear);
      other.snow?.update(px,1);
      ahead={x:partner.x,z:partner.z,gate:other.at};
      const part=clear && cover(camera,w.box,w.mesh.matrixWorld);
      if (part) {
        const exit=exitFrame(g,height);
        across(camera,w.at,exit,eye);
        // Where the two banks meet, match the eye to the ground directly underfoot.
        const dy=height(eye.position.x,eye.position.z)-height(x,z);
        eye.position.y+=(dy-(exit.y-w.at.y))*(1-smooth(.03,.55,v));
        eye.updateMatrixWorld();
        eye.userData.treeWindow=view.treeWindow(eye,part);
        w.uniforms.uClear.value=clear;
        ahead.camera=eye;
        ahead.renderGate=()=>{
          view.draw(scene,eye,exit,-1,part);
          w.mesh.visible=true;
          visible=g;
        };
      }
    }
    world.update(time,dt,camera,ahead,flying);
    // The main draw follows this update. A live pane samples the exact
    // screen coordinates of its other bank, so it needs a direct draw.
    return !!visible;
  }

  return {
    step,update,marks,chill:{value:0},
    tell(on) { events=on; },
    reset() { last=near=visible=null; say.hush(); },
    start(name) { return name?.startsWith('gate-') ? gateApproach(name.slice(5),true) : null; },
    state:()=>({near:near?.id,visible:visible?.id,destination:visible?.partner,open:marks.list(),last}),
    dispose() {
      say.hush();
      for (const w of ways.values()) w.dispose();
      ways.clear(); group.removeFromParent(); view.dispose();
    }
  };
}
