import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Points, ShaderMaterial, Vector4 } from 'three';
import { Rand, TAU } from '../../../valley-01/util.js';
import { bearing } from '../../../season-tree-02/oak.js';
import { drift } from '../../../season-tree-02/drift.js';
import { crown } from '../../../season-tree-03/crown.js';
import { orchardFruit } from '../../../season-tree-03/fruit.js';
import { loadTree, releaseTree } from '../../environment/trees/assets.js';
import { ground } from './ground.js';
import { distant, roots } from './wood.js';
import { sites } from './place.js';

const [site]=sites;

// A little summer dust under the fruit. The rest of the valley keeps its
// own pollen, wind, sky and weather, even when the boughs are white.
function pollen(season,clock,quality) {
  const rand=Rand(714), positions=[];
  for(let i=0;i<(quality==='phone'?140:320);i++) {
    const a=rand()*TAU,r=rand.range(1.2,6.6);
    positions.push(Math.sin(a)*r,rand.range(1.32,6.2),Math.cos(a)*r);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  return new Points(geometry,new ShaderMaterial({
    uniforms:{season,clock},transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
      uniform vec4 season;
      uniform float clock;
      varying float glint;
      void main(){
        float phase=clock*.83+position.x*9.;
        vec3 p=position+.28*vec3(sin(phase),cos(phase*.47),cos(phase*.82));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        glint=season.y*smoothstep(.86,2.,-mv.z)*(.53+.37*sin(phase*1.6));
        gl_PointSize=clamp(35./max(-mv.z,.1),1.,12.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float glint;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.79,.31,glint*(1.-smoothstep(.067,.49,r)));
      }`
  }));
}

function plant(ctx,file,season) {
  const {world,shared,quality}=ctx;
  const {scene:tree,wood,leaves}=file;
  const group=new Group(), detail=new Group();
  group.name=site.id;
  tree.position.set(site.x,world.height(site.x,site.z)-.09,site.z);
  tree.scale.set(1.32,.88,1.32);
  tree.add(detail);
  const buttress=roots(tree,wood,world,shared,season);
  detail.add(buttress);
  distant(leaves,shared,season);
  const {spurs,dress}=crown(detail,leaves,season,shared,quality);
  drift(detail,leaves,season,shared.uTime);
  const motes=pollen(season,shared.uTime,quality);
  detail.add(motes);
  const grow=orchardFruit(detail,spurs,season);
  const fallen=ground(group,ctx,site,tree,spurs,leaves.material.map,season);
  group.add(tree);
  ctx.scene.add(group);
  const reach=quality==='phone'?42:quality==='high'?72:54;
  let shadow=-1;
  return {
    show(distance,dt,fresh) {
      // The ground remembers a visit even beyond sight. Only active game
      // time thins the cover. Turning or looking through a gate cannot add it.
      if(fresh || dt>0) fallen.step(dt,distance,fresh);
      group.visible=distance<160;
      if(!group.visible) return;
      const {x:spring,y:summer,w:winter}=season.value;
      detail.visible=distance<reach;
      leaves.visible=!detail.visible && winter<.7;
      if(!detail.visible) { shadow=-1; return; }
      motes.visible=summer>.01 && distance<32;
      dress(season.value);
      grow(season.value);
      const phase=Math.round(winter*6)+Math.round(spring*2)*8;
      if(phase!==shadow && distance<42) {
        world.rebakeShadows();
        shadow=phase;
      }
    },
    state:()=>({visible:group.visible,detail:group.visible && detail.visible,...fallen.state()}),
    dispose() {
      group.removeFromParent();
      detail.removeFromParent();
      tree.removeFromParent();
      // The buttresses share the trunk material. The atlas belongs to
      // the original sprays and is also used by the close and fallen leaves.
      buttress.removeFromParent();
      buttress.geometry.dispose();
      group.add(detail);
      group.traverse(o=>{
        if(o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.customDepthMaterial?.dispose();
        o.material?.uniforms?.blooms?.value.dispose();
        o.material?.dispose();
      });
      releaseTree(file);
    }
  };
}

export async function create(ctx) {
  const {player,terrain}=ctx;
  terrain.solid(site.x,site.z,.71,true);
  const season={value:new Vector4()};
  let oak,loading,disposed=false,fresh=true;
  const distance=()=>Math.hypot(player.x-site.x,player.z-site.z);
  // Load on the way across the lake. A start here waits for the oak.
  async function load() {
    const file=await loadTree('oak');
    if(disposed) { releaseTree(file); return; }
    oak=plant(ctx,file,season);
  }
  function view(_,dt) {
    const d=distance();
    if(!oak) {
      if(d<210 && !loading) loading=load().catch(ctx.fail);
      return;
    }
    bearing(player.x-site.x,player.z-site.z,season.value);
    oak.show(d,dt,fresh);
    fresh=false;
  }
  if(distance()<210) await load();
  return {
    reset(retry) {
      fresh=!retry;
      view(0,0);
    },
    update() {
      // Let the oak keep its own weather. A new shower of fish would draw
      // the scavengers into the petals. Storms already overhead still pass.
      if(!player.debugFlight && distance()<18) ctx.sky.defer(2);
    },
    view,
    state:()=>({distance:distance(),season:season.value.toArray(),...oak?.state()}),
    dispose() { disposed=true; oak?.dispose(); }
  };
}
