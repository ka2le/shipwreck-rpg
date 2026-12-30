import { Vector3 } from 'three';
import { strike } from '../guns.js';

const gravity=17, fuse=2.5;
const from=new Vector3(), direction=new Vector3();

// Trace the valley in short chords once on release. The same parabola drives
// the guide, the projectile and the sweep against soldiers as they move.
export function trajectory(camera,trace) {
  const origin=camera.position.clone();
  const velocity=new Vector3(0,0,-23).applyQuaternion(camera.quaternion);
  velocity.y+=4;
  const hand=new Vector3(-.25,-.23,0).applyQuaternion(camera.quaternion);
  function at(t,p) {
    p.copy(origin).addScaledVector(velocity,t);
    p.y-=gravity*t*t*.5;
    return p;
  }
  function display(t,p) {
    return at(t,p).addScaledVector(hand,Math.max(0,1-t/.24)**2);
  }
  from.copy(origin);
  let end=fuse,wall;
  for(let t=0;t<fuse;t+=.125) {
    at(t+.125,direction).sub(from);
    const length=direction.length();
    wall=trace(from,direction.normalize(),length);
    if(wall) {
      end=t+.125*wall.distance/length;
      break;
    }
    at(t+.125,from);
  }
  return {at,display,end,wall};
}

export function contact(path,enemies,start,stop) {
  stop=Math.min(path.end,stop);
  for(let t=start;t<stop;t+=.0625) {
    path.at(t,from);
    path.at(Math.min(stop,t+.0625),direction).sub(from);
    const length=direction.length();
    const struck=strike(enemies,from,direction.normalize(),length);
    if(struck) return {...struck,normal:direction.clone().negate(),material:'armor',
      time:t+struck.distance/length*Math.min(stop-t,.0625)};
  }
  if(stop<path.end) return;
  return path.wall ? {...path.wall,time:path.end} :
    {time:path.end,point:path.at(path.end,new Vector3()),normal:new Vector3(0,1,0)};
}

// Only exposed armor conducts. A low crate can protect a crouching guard,
// while a grenade arriving from above can catch the entire firing line.
export function discharge(impact,enemies,trace) {
  const source=impact.point.clone().addScaledVector(impact.normal,.055);
  const links=[];
  for(const enemy of enemies) {
    if(enemy.hp<=0 || Math.hypot(source.x-enemy.x,source.z-enemy.z)>6.5) continue;
    const direct=enemy===impact.enemy;
    for(const node of [enemy.rig.torso,enemy.rig.helmet]) {
      const point=node.getWorldPosition(new Vector3());
      const d=direction.subVectors(point,source).length();
      if(!direct && (d>6 || trace(source,direction.normalize(),d-.05))) continue;
      const amount=direct ? 140 : Math.round(108-19*Math.max(0,d-1.25));
      links.push({enemy,point,amount});
      break;
    }
  }
  return links;
}
