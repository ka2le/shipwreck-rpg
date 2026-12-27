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

  // Twice as large and scaled down. glow turns black into nothing, so that the picture can lie on another as light.
  function take(name,w,h,camera,glow=false) {
    renderer.setSize(w*2,h*2,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    const canvas=document.createElement('canvas'), c=canvas.getContext('2d');
    canvas.width=w; canvas.height=h;
    c.imageSmoothingQuality='high';
    c.drawImage(renderer.domElement,0,0,w,h);
    if(glow) {
      const image=c.getImageData(0,0,w,h), d=image.data;
      for(let i=0;i<d.length;i+=4) {
        const k=Math.max(d[i],d[i+1],d[i+2])*d[i+3]/65025, a=k<.03 ? 0 : k;
        for(let j=0;j<3;j++) d[i+j]=a ? Math.min(255,d[i+j]/k) : 0;
        d[i+3]=255*a;
      }
      c.putImageData(image,0,0);
    }
    result[name]=canvas.toDataURL('image/webp',quality).split(',')[1];
  }

  // It lies on its side with the point to the right.
  const old=makeSword(true), far=new T.PerspectiveCamera(6,1,.1,20), all=new Set(EMERALDS.map(e=>e.id));
  old.sword.rotation.z=-Math.PI/2;
  old.sword.position.x=-(1.1-.165)/2;
  scene.add(old.sword);
  far.position.set(0,0,.136/Math.tan(T.MathUtils.degToRad(3)));
  old.carry(new Set());
  old.live(0,0,false);
  take('sword',wide,high,far);
  old.carry(all);
  for(const s of old.stones.values()) { s.woken=0; s.mesh.visible=false; }
  old.live(0,0,false);
  take('sword-clean',wide,high,far);
  // Now only what shines by itself: one emerald and its fifth of the vine at a time.
  scene.environment=null;
  key.intensity=rim.intensity=sky.intensity=0;
  EMERALDS.forEach((e,i)=>{
    old.carry(new Set([e.id]));
    renderer.render(scene,far); // the materials without the sky
    const { sap,age,ember }=renderer.properties.get(old.blade.material).uniforms;
    old.live(.75,.12,false);
    age.value.set(0,0,0);
    ember.value.setRGB(0,0,0);
    // The vine ends at three quarters of the blade.
    sap.value.forEach((colour,k)=>colour.multiplyScalar(1.5*T.MathUtils.smoothstep(.15-Math.abs(k/(sap.value.length-1)/.76-(i+.5)/5),0,.08)));
    take('sword-'+e.id,wide,high,far,true);
  });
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
