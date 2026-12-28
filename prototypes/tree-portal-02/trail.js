import * as T from 'three';
import { createGrove as originalWalk } from '../valley-01/grove.js';
import { aroundTrunks, crosses, opening, plantOaks, seam, x0 } from '../tree-portal-01/crossing.js';
import { winterWood } from '../tree-portal-01/winter.js';
import { dressBanks, dressOaks } from './banks.js';
import { winterLight } from './moonlight.js';

export async function createGrove({scene,renderer,quality,seed}) {
  const forest=new T.Scene();
  const grove=await originalWalk({scene:forest,renderer,quality,seed});
  const winter=winterWood(forest,grove.height,quality,seed);
  plantOaks(forest,winter,grove.height,quality,seed);
  const {uNoise,uTime}=forest.getObjectByName('sky').material.uniforms;
  const options={seed,quality,uNoise,uTime};
  winterLight(winter,options);
  dressOaks(forest,winter.scene,grove.height,options);
  dressBanks(forest,grove.height,options);
  const passage=opening(renderer,grove.height);
  scene.add(passage.mesh);
  // Each walk owns a static shadow map. Bake it on its first appearance,
  // whether the viewer stands in that wood or sees it through the gap.
  const sun=forest.getObjectByProperty('isDirectionalLight',true);
  sun.color.setRGB(1,.79,.49);
  grove.look({sun:8.6,sky:3.25,mist:.009});
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  renderer.shadowMap.autoUpdate=true;

  const params=new URLSearchParams(location.search);
  const reverse=params.get('side')==='reverse';
  const start={x:x0,z:seam+(reverse?-5.1:5.1),yaw:reverse?Math.PI:0,pitch:-.085};
  let away=false;
  // The shared walk controller restores a paused pose after a detail change.
  // Keep the landscape with it, even where both trails occupy the same space.
  const key='shipwreck.tree-portal-02.';
  let restore=false;
  try {
    restore=!!sessionStorage.getItem(key+'return') && sessionStorage.getItem(key+'snow')==='yes';
    sessionStorage.removeItem(key+'snow');
  } catch {}
  document.getElementById('quality').addEventListener('change',()=>{
    try {sessionStorage.setItem(key+'snow',away?'yes':'no');}catch{}
  });
  const button=document.getElementById('turn');
  return {
    ...grove,
    get spawn() {
      away=restore;
      restore=false;
      return start;
    },
    height:(x,z)=>(away?winter:grove).height(x,z),
    contact:()=>away?0:grove.contact(),
    constrain(x,z,ox,oz) {
      const p=aroundTrunks((away?winter:grove).constrain(x,z,ox,oz));
      if(crosses(p,ox,oz,away)) away=!away;
      return p;
    },
    update(time,dt,camera) {
      const zoom=T.MathUtils.clamp(camera.aspect,.47,1);
      if(camera.zoom!==zoom) {
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
      const here=away?winter.scene:forest, there=away?forest:winter.scene;
      if(here.parent!==scene) {
        scene.remove(there);
        scene.add(here);
        scene.fog=here.fog;
        scene.background=here.background;
      }
      grove.update(time,dt,camera);
      passage.draw(camera,time,there,away);
    },
    ready(reset,pose) {
      function turnAround() {
        const player=pose();
        player.yaw+=Math.PI;
        player.vx=player.vz=0;
        document.getElementById('world').focus({preventScroll:true});
      }
      button.onclick=turnAround;
      addEventListener('keydown',e=>{
        if(e.code!=='Space'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
           !document.body.classList.contains('walking')||e.target.tagName==='BUTTON')return;
        e.preventDefault();
        turnAround();
      });
      if(params.has('debug'))window.treeReport=()=>({winter:away,opening:passage.mesh.visible,seam});
    }
  };
}
