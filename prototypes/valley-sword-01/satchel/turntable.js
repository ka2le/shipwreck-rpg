import * as T from 'three';
import { canopy } from '../sword/canopy.js';
import { goods } from './models.js';

// A small stage that shows one treasure at a time. The still pictures in the tray are taken on it too
// (scripts/treasure-pictures.mjs), so a picture and the thing it shows line up exactly. What is not treasure comes from
// visitor(id) with a model and a stand of its own: { root, pose(pitch,yaw), live(dt), sky }.
export function createTurntable(canvas,visitor=()=>null) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(26,1,.1,10);
  camera.position.set(0,.4,2.62);
  camera.lookAt(0,0,0);
  const key=new T.DirectionalLight(0xfff0d8,3.1), rim=new T.DirectionalLight(0x9fd8ff,2.4);
  key.position.set(-1.6,2.6,2.2);
  rim.position.set(2,1.4,-2.2);
  scene.add(key,rim,new T.HemisphereLight(0xdceaf2,0x5b4a30,.9));
  const stock=goods(), piece=stock.piece();
  scene.add(piece);
  let yaw=0, pitch=0, spin=0, guest=null, sky;
  return {
    show(id) {
      if(guest) scene.remove(guest.root);
      guest=visitor(id);
      piece.visible=!guest;
      if(guest) scene.add(guest.root); else piece.become(id);
      scene.environment=guest?.sky ? sky ??= canopy() : null; // steel is black without something to reflect
      yaw=pitch=spin=0;
    },
    // So that the first look does not have to wait for its shaders.
    prepare(id) { this.show(id); this.draw(0,{held:true}); },
    size(pixels) { renderer.setSize(pixels,pixels,false); },
    turn(x,y,dt) {
      yaw+=x;
      pitch=T.MathUtils.clamp(pitch+y,-1.25,1.25);
      if(dt) spin=T.MathUtils.clamp(x/dt,-7,7);
    },
    // Turns on after a flick, then slowly by itself. Home brings it back to how it lay.
    draw(dt,{idle=.3,held=false,home=false}={}) {
      if(home) {
        yaw=T.MathUtils.euclideanModulo(yaw+Math.PI,2*Math.PI)-Math.PI;
        const k=Math.exp(-14*dt); yaw*=k; pitch*=k; spin=0;
      } else if(!held) {
        spin+=(idle-spin)*(1-Math.exp(-1.7*dt));
        yaw+=spin*dt;
        pitch*=Math.exp(-.35*dt);
      }
      if(guest) { guest.pose(pitch,yaw); guest.live?.(dt); }
      else piece.rotation.set(pitch,yaw,0,'XYZ');
      renderer.render(scene,camera);
    },
    dispose() { stock.dispose(); renderer.dispose(); }
  };
}
