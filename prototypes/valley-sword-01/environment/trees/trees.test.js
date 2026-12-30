import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { clearings, trailStart } from '../../routes.js';
import { grounds } from '../../wildlife/ranges.js';
import { lowerTerrain } from '../terrain.js';
import { finish } from '../valley/land.js';
import { openValley } from '../valley/roam.js';
import { homePatch } from '../valley/relief.js';
import { reserveClearings } from '../valley/index.js';
import { createWoodland } from '../valley/habitat.js';
import { plantForest } from '../valley/forest.js';
import { surroundings } from '../leaf.js';
import { BROAD, createCards } from '../valley/cards.js';
import { directions, width, height } from './horizon-layout.js';
import { shoots, timber } from './light.js';
import { species, variety, vista, groveTrees } from './species.js';

const local=name=>new URL('./models/'+name,import.meta.url);

test('the distant sheet fits three rings of views of each valley form', async()=>{
  const sheet=await readFile(local('horizon.webp'));
  assert.equal(sheet.toString('ascii',8,16),'WEBPVP8X');
  assert.equal(sheet.readUIntLE(24,3)+1,(species.length+1)*width);
  assert.equal(sheet.readUIntLE(27,3)+1,3*directions*height);
});

test('the distant canopy changes the material on the same pair of triangles', ()=>{
  const sheet=new THREE.Texture(), horizon={sheet,vertexShader:'distant',fragmentShader:'distant'};
  let released=0;
  sheet.addEventListener('dispose',()=>released++);
  const plates={frames:[{half:7,low:-.35,high:15}],colour:new THREE.Texture(),relief:new THREE.Texture(),horizon};
  const cards=finish(createCards({parent:new THREE.Group(),kinds:[{broad:true,traits:BROAD}],plates,
    shared:surroundings(),Q:{name:'low'},loaded:[1],show:[16,24]}));
  const [block]=cards.sow({x:[0],y:[0],z:[0],kind:[0],a:[.3],snow:[.8],autumn:[0],wood:[.5],
    leanX:[0],leanZ:[0]},k=>k,()=>[1,1]);
  cards.update(0,100);
  const {geometry,material}=block;
  assert.ok(material.uniforms.uRelief);
  cards.update(0,350);
  assert.equal(block.material.uniforms.uHorizon.value,sheet);
  assert.equal(block.material.defines.SEASONS,1);
  assert.equal(block.geometry,geometry);
  assert.equal(geometry.index.count,6);
  assert.equal(cards.group.children.length,1);
  cards.update(0,100);
  assert.equal(block.material,material);
  cards.dispose();
  assert.equal(released,1);
});

test('turning after a hidden approach updates the portraits and resumes the local sort after a gate', ()=>{
  const plates={frames:[{half:7,low:0,high:15}],colour:new THREE.Texture(),relief:new THREE.Texture()};
  const cards=finish(createCards({parent:new THREE.Group(),kinds:[{broad:true,traits:BROAD}],plates,
    shared:surroundings(),Q:{name:'low',fullWorld:true},loaded:[1],show:[16,24]}));
  const row=x=>[14,0,.5,0, 0,15,0,0, 1,1,0,0, x,0,0,1];
  const blocks=[0,1,2,3].map(i=>cards.put([...row(i),...row(i+10)]));
  const last=blocks.at(-1), firstTree=()=>last.mesh.instanceMatrix.array[12];
  cards.update(-350,0,false,null,true);
  assert.equal(last.mesh.material.defines.ONE_VIEW,1);
  assert.equal(last.mesh.instanceMatrix.version,0);
  cards.update(20,0,false,{intersectsBox:()=>false});
  assert.equal(last.mesh.visible,false);
  assert.ok(last.d>260); // No distance work until the block comes back into view.
  cards.update(20,0);
  assert.ok(last.mesh.visible);
  assert.equal(last.mesh.material.defines.ONE_VIEW,undefined);
  assert.equal(firstTree(),3); // Three other blocks used this frame's sort budget.
  cards.update(20,0);
  assert.equal(firstTree(),13);
  cards.update(-350,0,false,null,true);
  assert.equal(last.mesh.material.defines.ONE_VIEW,1);
  assert.equal(firstTree(),13);
  cards.update(20,0);
  assert.equal(last.mesh.material.defines.ONE_VIEW,undefined);
  assert.equal(firstTree(),13);
  cards.dispose();
});

test('every tree and shrub has its close model, wind data and recipe', async()=>{
  const large=[...species,'elder'];
  const pictures=JSON.parse(await readFile(local('frames.json'),'utf8'));
  assert.deepEqual(Object.keys(pictures),large);
  assert.equal(vista.length,8);
  for(const k of [...vista,...groveTrees])assert.ok(large[k]);
  const plants=['beechling','spruce','hazel','dogwood','bilberry'];
  for(const id of [...large,...plants,'grove','pendant','yew','willowling']){
    const reviewed=['ash','willow','oak'].includes(id);
    const file=reviewed ? new URL('../../../treegen-02/models/'+id+'.glb',import.meta.url) : local(id+'.glb');
    const data=await readFile(file);
    assert.equal(data.toString('ascii',0,4),'glTF',id);
    assert.equal(data.readUInt32LE(8),data.byteLength,id);
    const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
    assert.match(doc.extras.license,/SamG-Coder/,id);
    assert.ok(doc.extras.recipe.species && Number.isInteger(doc.extras.recipe.seed),id);
    if(!reviewed)assert.match(await readFile(local(id+'.mjs'),'utf8'),/exportTree/,id);
    const names=doc.meshes.map(m=>m.name);
    assert.equal(names.includes('Leaves'),id!=='snag',id);
    assert.equal(names.includes('Bark'),!['grove','pendant'].includes(id),id);
    let count=0;
    for(const {name,primitives:[p]} of doc.meshes) {
      count+=doc.accessors[p.indices].count/3;
      for(const field of ['POSITION','NORMAL','TEXCOORD_0','COLOR_0',name==='Leaves'?'TEXCOORD_1':'TANGENT'])
        assert.ok(field in p.attributes,id+' '+field);
      if(pictures[id]) {
        const {max:[x,y,z]}=doc.accessors[p.attributes.POSITION];
        assert.ok(y<=pictures[id].high && Math.max(x,z)<=pictures[id].half,id);
      }
    }
    assert.ok(count>0 && count<=(plants.includes(id)?2200:35000),id+' triangles '+count);
  }
});

test('the rendering map keeps the lake trail and covers the whole valley without changing the planting survey', t=>{
  const seed=17653,noise=Noise(seed);
  const {land,solids}=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{beds:{clearings}}));
  const {trees,slopes}=finish(plantForest({land,solids,seed,dense:true,camps:grounds(),
    patch:homePatch(noise),woodland:createWoodland(land,true),reserved:reserveClearings(clearings)}));
  const lake={},grown=new Set();
  for(const list of [trees,slopes]){
    const before=structuredClone(list);
    for(let i=0;i<list.x.length;i++){
      const id=species[variety(list,i,land)];
      assert.ok(id);
      if(list!==trees)continue;
      grown.add(id);
      if(Math.hypot(list.x[i]-16,list.z[i]+695)<21 && [0,1,5,6].includes(list.kind[i]))
        lake[id]=(lake[id]??0)+1;
    }
    assert.deepEqual(list,before);
  }
  assert.deepEqual(grown,new Set(species));
  assert.deepEqual(lake,{oak:14,ash:7,willow:4});
  const {x,z}=trailStart('willow');
  assert.ok(!solids.hits(x,z,.3));
  assert.ok(!clearings.some(c=>c.x===x && c.z===z));
  t.diagnostic(trees.x.length+' planted trees, '+slopes.x.length+' slope portraits');
});

test('bark, crowns and hanging sprays all lean with the same storm', ()=>{
  const shared=surroundings(), geometry=new THREE.BufferGeometry(), map=new THREE.Texture();
  geometry.setAttribute('uv1',new THREE.Float32BufferAttribute([0,0],2));
  const winds=['uGale','uShock','uSoil','uDodge','uDodgeN'];
  for(const attached of [false,true]) {
    const {uniforms,vertexShader}=shoots({geometry,material:{map}},shared,28,attached);
    for(const id of winds)assert.equal(uniforms[id],shared[id],id);
    assert.match(vertexShader,/blown=galeAt\(root\.xz\)/);
    assert.match(vertexShader,/\(dodgeAway\(root\.xz\)\+blown\)\*bendAt\(position\.y\*length\(instanceMatrix\[1\]\.xyz\)\)/); // a tree of its own, from its root, whichever way it stands
    assert.match(vertexShader,/blown\*bendAt\(gw\.y - soil/);                          // a spray, with the limb it hangs from
  }
  const material=timber({material:new THREE.MeshStandardMaterial({map})},shared,28);
  const shader={uniforms:{},vertexShader:'void main(){\n#include <project_vertex>\n}',fragmentShader:''};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uGale,shared.uGale);
  assert.match(shader.vertexShader,/vWP\.xz\+=bendAway\(root\.xz,position\.y\*length\(instanceMatrix\[1\]\.xyz\)\)/);
});
