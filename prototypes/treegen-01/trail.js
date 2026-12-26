import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGrove as createValley } from '../valley-sword-01/environment/grove.js';
import { clearings } from '../valley-sword-01/routes.js';
import { grounds } from '../valley-sword-01/wildlife/ranges.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { plant } from './trees.js';

const start={ x:-3.5, z:-689.5, yaw:-1.24, pitch:.25 };
const patch={x:16,z:-695,r:21};

export async function loadTrees(url=name=>new URL(`./models/${name}.glb`,import.meta.url)) {
  const loader=new GLTFLoader();
  return Promise.all(['oak','ash','willow'].map(async name=>{
    try {
      const file=url(name);
      const {scene}=await loader.loadAsync(file.href);
      return scene;
    } catch (error) {
      throw Object.assign(new Error(String(error)),{model:name+' tree'});
    }
  }));
}

export function createGrove(options) {
  return lakeWalk(options,start,loadTrees(),(forest,shared,models)=>{
    const toggle=plant(forest,shared,models,patch);
    return { select:name=>toggle(name==='treegen') };
  });
}

export async function lakeWalk({scene,renderer,quality,seed,touch,read,save},spawn,assets,prepare) {
  const models=await assets;
  const edges=!touch && quality==='low' && createEdges(renderer);
  let trees;
  const world=await createValley({
    scene,renderer,quality,seed,clearings,camps:grounds(),dense:true,beds:{clearings},
    // Keep the grazing clearings, but leave the player free to study the trees.
    populate:()=>({ update(){}, constrain:(x,z)=>({x,z}), dispose(){} }),
    onForest(forest,shared) { trees=prepare(forest,shared,models,patch,quality); }
  });
  const control=document.getElementById('compare');
  const back=document.getElementById('back-to-trees');
  const choices=[...control.querySelectorAll('button')];
  const preferred=choices.at(-1).id;
  let selected,away;
  function show(next) {
    if(selected===next) return;
    trees.select(next);
    if(!selected || selected==='original' || next==='original') world.rebakeShadows();
    selected=next;
    for(const choice of choices) choice.setAttribute('aria-pressed',String(next===choice.id));
    save('trees',next);
  }
  const saved=read('trees');
  show(choices.some(b=>b.id===saved)?saved:preferred);
  return {
    ...world,spawn,
    update(time,dt,camera){
      trees.update?.(camera);
      world.update(time,dt,camera);
    },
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
      for(const choice of choices) choice.onclick=()=>show(choice.id);
      control.addEventListener('click',e=>{
        if(e.detail) document.getElementById('world').focus({preventScroll:true});
      });
      addEventListener('keydown',e=>{
        if(away || e.repeat || e.altKey || e.ctrlKey || e.metaKey ||
           e.target.matches('input,select') || document.querySelector('dialog[open]')) return;
        if(e.code==='KeyT') show(selected===preferred?choices.at(-2).id:preferred);
        else if(e.code==='KeyO' && preferred==='optimized') show('original');
        else if(e.code==='KeyO' && preferred==='detailed') show(selected==='original' ? preferred : 'original');
        else return;
        e.preventDefault();
      });
    }
  };
}
