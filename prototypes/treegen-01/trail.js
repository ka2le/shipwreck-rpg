import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGrove as createValley } from '../valley-sword-01/environment/grove.js';
import { clearings } from '../valley-sword-01/routes.js';
import { grounds } from '../valley-sword-01/wildlife/ranges.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { plant } from './trees.js';

const start={ x:-3.5, z:-689.5, yaw:-1.24, pitch:.25 };
const patch={x:16,z:-695,r:21};

async function loadTrees() {
  const loader=new GLTFLoader();
  return Promise.all(['oak','ash','willow'].map(async name=>{
    try {
      const file=new URL(`./models/${name}.glb`,import.meta.url);
      const {scene}=await loader.loadAsync(file.href);
      return scene;
    } catch (error) {
      throw Object.assign(new Error(String(error)),{model:name+' tree'});
    }
  }));
}

export async function createGrove({scene,renderer,quality,seed,touch,read,save}) {
  const models=await loadTrees();
  const edges=!touch && quality==='low' && createEdges(renderer);
  let switchTrees;
  const world=await createValley({
    scene,renderer,quality,seed,clearings,camps:grounds(),dense:true,beds:{clearings},
    // Keep the grazing clearings, but leave the player free to study the trees.
    populate:()=>({ update(){}, constrain:(x,z)=>({x,z}), dispose(){} }),
    onForest(forest,shared) { switchTrees=plant(forest,shared,models,patch); }
  });
  const control=document.getElementById('compare');
  const back=document.getElementById('back-to-trees');
  const original=document.getElementById('original'), treegen=document.getElementById('treegen');
  let generated,away;
  function show(next) {
    if(generated===next) return;
    generated=next;
    switchTrees(next);
    world.rebakeShadows();
    original.setAttribute('aria-pressed',String(!generated));
    treegen.setAttribute('aria-pressed',String(generated));
    save('trees',generated?'treegen':'original');
  }
  show(read('trees')!=='original');
  return {
    ...world,spawn:start,
    afterRender(camera){
      if(edges) edges.draw();
      const {x,z}=camera.position;
      const distant=Math.hypot(x-patch.x,z-patch.z)>patch.r+16;
      if(away!==distant) {
        away=distant;
        control.hidden=away;
        back.hidden=!away;
      }
    },
    ready(reset){
      back.onclick=reset;
      original.onclick=()=>show(false);
      treegen.onclick=()=>show(true);
      control.addEventListener('click',e=>{
        if(e.detail) document.getElementById('world').focus({preventScroll:true});
      });
      addEventListener('keydown',e=>{
        if(away || e.code!=='KeyT' || e.repeat || e.altKey || e.ctrlKey || e.metaKey ||
           e.target.matches('input,select') || document.querySelector('dialog[open]')) return;
        e.preventDefault();
        show(!generated);
      });
    }
  };
}
