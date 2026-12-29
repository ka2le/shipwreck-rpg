// Photographs the old sword and its emeralds for the satchel. Runs in a page, see scripts/sword-pictures.mjs.
import * as T from 'three';
import { makeSword } from '../../prototypes/valley-sword-01/sword/blade.js';
import { canopy } from '../../prototypes/valley-sword-01/sword/canopy.js';
import { EMERALDS } from '../../prototypes/valley-sword-01/sword/gear.js';
import { gemMaterial, stone } from '../../prototypes/valley-sword-01/sword/gems.js';

export function shoot({ wide=1120,high=224,small=192,quality=.86 }={}) {
  const renderer=new T.WebGLRenderer({ antialias:true,alpha:true,preserveDrawingBuffer:true });
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  const scene=new T.Scene(), result={};
  scene.environment=canopy();
  const key=new T.DirectionalLight(0xfff0d8,3.1), rim=new T.DirectionalLight(0x9fd8ff,2.4), sky=new T.HemisphereLight(0xdceaf2,0x5b4a30,.9);
  key.position.set(-1.6,2.6,2.2);
  rim.position.set(2,1.4,-2.2);
  scene.add(key,rim,sky);

  // Twice as large and scaled down.
  function take(name,w,h,camera) {
    renderer.setSize(w*2,h*2,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    const canvas=document.createElement('canvas'), c=canvas.getContext('2d');
    canvas.width=w; canvas.height=h;
    c.imageSmoothingQuality='high';
    c.drawImage(renderer.domElement,0,0,w,h);
    result[name]=canvas.toDataURL('image/webp',quality).split(',')[1];
  }

  // It lies on its side with the point to the right.
  const old=makeSword(true), far=new T.PerspectiveCamera(6,1,.1,20);
  old.sword.rotation.z=-Math.PI/2;
  old.sword.position.x=-(1.1-.165)/2;
  scene.add(old.sword);
  far.position.set(0,0,.136/Math.tan(T.MathUtils.degToRad(3)));
  // The satchel places the current stones beside the steel. Only the two
  // permanent honings change this still life.
  for(const [edge,id] of [[0,'sword'],[4,'sword-honed'],[8,'sword-clean']]) {
    old.carry(new Set(), {edge,opened:new Set(['briar','talon','shell'])});
    old.live(0,0,false);
    take(id,wide,high,far);
  }
  scene.remove(old.sword);

  // The loose stones, a little turned so that the crown catches the light.
  const near=new T.PerspectiveCamera(20,1,.1,20), shape=stone();
  near.position.set(0,0,3.35);
  for(const e of EMERALDS) {
    const gem=new T.Mesh(shape,gemMaterial(e,.86));
    gem.rotation.set(.3,-.42,.2);
    scene.add(gem);
    take(e.id,small,small,near);
    scene.remove(gem);
  }
  renderer.dispose();
  return result;
}
