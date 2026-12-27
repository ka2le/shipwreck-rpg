// The lost sword. It stands upright in a knot of roots in the middle of the hollow tree, where the light comes in
// through the broken crown. Whoever walks up to it takes hold of it by themselves, see sword/moments.js.
import * as T from 'three';
import { SUN } from '../../valley-01/layout.js';
import { EXCURSIONS, HOLLOW } from '../environment/valley/gorge.js';
import { SEAT } from '../environment/valley/hollow.js';
import { drift, glow, halo, motes, shaft } from './light.js';

const { hypot, sin, cos, max, min, exp }=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z), STRENGTH=.42;

// Fireflies cross the ridge trail just before it parts and drift along the narrower way to the hilt. Without them many
// a walker would pass by a hero's whole journey.
function lure(height,count) {
  const fork=EXCURSIONS.find(t=>t.id==='crossing').pts, ways=[[3.5,-137.5],[-3,-143.5],[-10.5,-148],...fork.slice(1,3),[HOLLOW.x+2.2,HOLLOW.z],[HOLLOW.x,HOLLOW.z]];
  const line=new T.CatmullRomCurve3(ways.map(([x,z],i)=>V(x,height(x,z)+(i===ways.length-1 ? 1.35 : 1.15),z))), path=line.getSpacedPoints(18);
  for(const p of path) p.y=max(p.y,height(p.x,p.z)+.9);
  return drift({ path,count });
}

export function heartwood({ scene, gear, sword, height, quality }) {
  const group=new T.Group(), floor=height(HOLLOW.x,HOLLOW.z), old=sword.replica();
  group.name='heartwood';
  group.position.set(HOLLOW.x,floor,HOLLOW.z);
  // Point down, a little askew, with the guard across the way.
  const rest=V(0,1.17,0), lean=new T.Quaternion().setFromEuler(new T.Euler(.075,Math.PI/2,Math.PI+.06,'YXZ'));
  old.quaternion.copy(lean);
  old.position.copy(rest);
  const out=V(0,-1,0).applyQuaternion(lean); // against the blade
  group.add(old);

  // The sun stands lower than this. Bent a little it finds its way past the rim of the trunk, and from the fork in
  // the trail it can be seen coming down through the leaves.
  const slant=.2/hypot(SUN.x,SUN.z), way=V(SUN.x*slant,1,SUN.z*slant).normalize();
  const beam=shaft({from:V(HOLLOW.x,floor+.15,HOLLOW.z),to:V(HOLLOW.x,floor,HOLLOW.z).addScaledVector(way,23),narrow:1.5,wide:4,strength:STRENGTH});
  const dust=motes({count:44,radius:1.15,height:4.2,rise:-.09}), flies=lure(height,quality==='phone' ? 46 : 70);
  const pool=glow(0xffd99a,1.9,{strength:3.4,fit:(x,z)=>height(HOLLOW.x+x,HOLLOW.z+z)-floor+max(0,SEAT.height*1.02*(1-hypot(x,z)/SEAT.reach))+.03});
  const gleam=halo(0xffe9bd,.5,.0);
  gleam.position.copy(rest).addScaledVector(out,-.1);
  group.add(dust.points,pool.mesh,gleam);
  scene.add(group,beam.mesh,flies.points);

  let light=1, clock=0, freed=9, taken;
  const site={
    // Where the hand goes, where the blade points and where its edge looks.
    hilt() {
      old.updateWorldMatrix(true,false);
      const m=old.matrixWorld;
      return { at:V(0,0,0).setFromMatrixPosition(m),point:V(0,1,0).transformDirection(m),edge:V(1,0,0).transformDirection(m) };
    },
    // It gives a little, trembling, and is held again.
    strain(k,t) {
      old.position.copy(rest).addScaledVector(out,k*.13);
      const shake=k>0 && k<1 ? .0035 : 0;
      old.position.x+=sin(t*61)*shake; old.position.z+=cos(t*53)*shake;
    },
    free() { freed=0; old.visible=false; }
  };
  return {
    id:'sword', x:HOLLOW.x, z:HOLLOW.z, reach:150, group,
    // Close enough to take it, and looking at it.
    near({ x,z,yaw }) {
      const dx=HOLLOW.x-x, dz=HOLLOW.z-z, d=hypot(dx,dz);
      return d<1.3 && (d<.45 || (-sin(yaw)*dx-cos(yaw)*dz)/d>.45);
    },
    take() { sword.draw(site); },
    // Nobody runs on past it with the sword in hand.
    hold(player,dt) {
      const dx=player.x-HOLLOW.x, dz=player.z-HOLLOW.z, d=max(.05,hypot(dx,dz)), k=1-exp(-7*dt);
      return d<.78 ? { x:dx/d*(.78-d)*k,z:dz/d*(.78-d)*k } : null;
    },
    call:.9,
    set(gone) { taken=gone; light=gone ? .3 : 1; freed=9; old.visible=!gone; site.strain(0,0); },
    update(dt,{ eye }) {
      clock+=dt; freed+=dt;
      if(!old.visible && !taken) taken=true;
      const flash=max(0,1-freed/.7), goal=taken ? .3 : 1;
      light+=(goal-light)*(1-exp(-(freed<9 ? .5 : 3)*dt));
      beam.uniforms.uTime.value=dust.uniforms.uTime.value=flies.uniforms.uTime.value=clock;
      beam.uniforms.uK.value=STRENGTH*light*(1+.12*sin(clock*.6))+flash*.5;
      dust.uniforms.uK.value=.3+.7*light+flash*2;
      flies.uniforms.uK.value=max(0,(light-.3)/.7);
      flies.points.visible=flies.uniforms.uK.value>.01;
      pool.uniforms.uK.value=3.4*light*(1+.08*sin(clock*.6+1))+flash*2;
      // Now and then the light runs along the guard.
      gleam.material.opacity=taken ? 0 : .5*max(0,sin(clock*.9))**24*min(1,hypot(eye.x-HOLLOW.x,eye.z-HOLLOW.z)/3);
    },
    show(on) { beam.mesh.visible=on; if(!on) flies.points.visible=false; }
  };
}
