import { Vector3 } from 'three';
import { swap } from '../../environment/valley/ground.js';

// Two soft wave fronts left behind where the boots met water. Keep their
// centres in horizontal metres so a rising pond carries the rings with it.
export function ripples({player,world,footing,forest},ponds) {
  const steps=[new Vector3(0,0,2),new Vector3(0,0,2)];
  ponds.material.uniforms.uStep={value:steps};
  swap(ponds.material,'fragmentShader','uniform float uTime;',`
    uniform float uTime;
    uniform vec3 uStep[2];`);
  swap(ponds.material,'fragmentShader','vec3 N=normalize(',`
    for(int i=0;i<2;i++) {
      float age=uStep[i].z;
      if(age<1.3) {
        vec2 delta=p-uStep[i].xy;
        float distanceFromBoot=length(delta);
        float crest=distanceFromBoot-age*1.1;
        float wave=sin(crest*38.)*exp(-crest*crest*27.);
        ripple+=delta/max(.04,distanceFromBoot)*wave*.095*(1.-smoothstep(.1,1.3,age));
      }
    }
    vec3 N=normalize(`);
  let stride=0;
  return {
    clear() { steps[0].z=steps[1].z=2; stride=0; },
    update(dt,d) {
      for(const s of steps) s.z+=dt;
      const step=Math.floor((player.walked+.38)/.88);
      if(stride===step) return;
      stride=step;
      if(d>17 || player.debugFlight) return;
      const {x,z,yaw}=player, {mode,feet}=footing.state();
      if(mode!=='walk' || world.loose.level(x,z)<feet+.012) return;
      const side=step%2?.13:-.13;
      steps[step%2].set(x+Math.cos(yaw)*side,z-Math.sin(yaw)*side,0);
      if(forest?.ctx && !forest.muted) forest.sound(false,side,0,.26,3400,380,.21);
    }
  };
}
