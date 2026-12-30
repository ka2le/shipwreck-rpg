import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { BROAD, createCards } from '../valley/cards.js';
import { species } from './species.js';
import { treeStrip } from './strips.js';
import { compressedHorizon } from './compressed.js';

test('compressed horizon contains all 11 GPU levels and rejects incomplete downloads', async()=>{
  const file=await readFile(new URL('./models/horizon.bc3',import.meta.url));
  const data=gunzipSync(file);
  const bytes=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  const map=compressedHorizon(bytes);
  assert.equal(map.format,THREE.RGBA_S3TC_DXT5_Format);
  assert.equal(map.mipmaps.length,11);
  assert.equal(map.mipmaps.at(-1).data.byteLength,16);
  assert.equal(map.mipmaps.reduce((sum,m)=>sum+m.data.byteLength,0),data.byteLength);
  assert.throws(()=>compressedHorizon(bytes.slice(0,-1)));
  map.dispose();
});

test('only Extra High in Full world relights the middle portraits, keeping the same two triangles', ()=>{
  for(const [fullWorld,extraHigh,boughLight,expected] of [
    [true,true,true,1],[true,true,false,undefined],[true,false,true,undefined],[false,true,true,undefined],
  ]) {
    const plates={boughLight,frames:[{half:7,low:0,high:15}],colour:new THREE.Texture(),relief:new THREE.Texture()};
    const cards=createCards({parent:new THREE.Group(),kinds:[{broad:true,traits:BROAD}],plates,
      shared:{},Q:{name:'high',a2c:true,fullWorld,extraHigh},loaded:[1],show:[36,54]}).next().value;
    const {mesh}=cards.put([14,0,.5,0, 0,15,0,0, 1,1,0,0, 0,0,0,1]);
    cards.update(0,100);
    assert.equal(mesh.material.defines.BOUGH_LIGHT,expected);
    assert.equal(mesh.material.defines.TREE_DEPTH,expected);
    assert.equal(mesh.material.uniforms.uRelief.value,plates.relief);
    assert.equal(mesh.geometry.index.count,6);
    cards.update(0,500);
    assert.equal(mesh.material.defines.BOUGH_LIGHT,undefined);
    assert.equal(mesh.material.defines.TREE_DEPTH,undefined);
    cards.dispose();
  }
});

test('finer Extra High sampling keeps the original atlas, geometry and optional orbit separate', ()=>{
  for(const [fullWorld,extraHigh,fine,parallax] of [
    [true,true,true,false],[true,true,true,true],[true,true,false,false],[true,false,true,false],[false,true,true,false],
  ]) {
    const plates={fine,parallax,frames:[{half:8,low:0,high:13}],colour:new THREE.Texture(),relief:new THREE.Texture()};
    const cards=createCards({parent:new THREE.Group(),kinds:[{broad:true,traits:BROAD}],plates,
      shared:{},Q:{name:'high',a2c:true,fullWorld,extraHigh},loaded:[1],show:[36,54]}).next().value;
    const {mesh}=cards.put([16,0,.5,0, 0,13,0,0, 1,1,0,0, 0,0,0,1]);
    cards.update(0,100);
    const {geometry,material}=mesh;
    assert.equal(material.defines.FINE_TREE,fullWorld && extraHigh && fine ? 1 : undefined);
    assert.equal(material.defines.TREE_DEPTH,parallax ? 1 : undefined);
    assert.equal(material.uniforms.uPlate.value,plates.colour);
    assert.equal(material.uniforms.uRelief.value,plates.relief);
    assert.equal(material.uniforms.uWillow,undefined);
    cards.update(0,500);
    assert.equal(mesh.material.defines.FINE_TREE,undefined);
    assert.equal(mesh.geometry,geometry);
    cards.dispose();
  }
});

test('four willow views share the same side batches and stay off the horizon', async()=>{
  const file=await readFile(new URL('./models/willow-sprays.webp',import.meta.url));
  assert.equal(file.toString('ascii',8,16),'WEBPVP8X');
  assert.equal(file.readUIntLE(24,3)+1,256);
  assert.equal(file.readUIntLE(27,3)+1,4*224);
  const sprays=new THREE.Texture(),kind=species.indexOf('willow');
  let releases=0;
  sprays.addEventListener('dispose',()=>releases++);
  const plates={willow:{kind,sprays},frames:[{half:8,low:0,high:13}],colour:new THREE.Texture(),relief:new THREE.Texture()};
  const cards=createCards({parent:new THREE.Group(),kinds:species.map(()=>({broad:true,traits:BROAD})),plates,
    shared:{},Q:{name:'high',a2c:true,fullWorld:true,extraHigh:true},loaded:species.map(()=>1),show:[36,54]}).next().value;
  const {mesh}=cards.put([16,0,.5,0, 0,13,0,0, 1,1,kind,0, 0,0,0,1]);
  cards.update(0,100);
  const {geometry,material}=mesh;
  assert.equal(material.defines.WILLOW_KIND,kind);
  assert.equal(material.uniforms.uWillow.value,sprays);
  assert.equal(material.defines.TREE_DEPTH,1);
  assert.equal(material.defines.BOUGH_LIGHT,undefined);
  cards.update(0,500);
  assert.equal(mesh.material.defines.WILLOW_KIND,undefined);
  assert.equal(mesh.geometry,geometry);
  cards.dispose();
  assert.equal(releases,1);
});

test('each angular pair has eight joined bands, only nearby blocks leave the shared quad', ()=>{
  const strip=treeStrip(), {data,width,height}=strip.bounds.image;
  assert.equal(height,(species.length+1)*4);
  assert.equal(width,9);
  assert.equal(strip.geometry.index.count,48);
  for(let i=0;i<data.length;i+=2)assert.ok(data[i]<data[i+1]);
  const plates={strip,parallax:true,frames:[{half:7,low:0,high:15}],colour:new THREE.Texture(),relief:new THREE.Texture()};
  const cards=createCards({parent:new THREE.Group(),kinds:[{broad:true,traits:BROAD}],plates,
    shared:{},Q:{name:'low',fullWorld:true},loaded:[1],show:[16,24]}).next().value;
  const {mesh}=cards.put([14,0,.5,0, 0,15,0,0, 1,1,0,0, 0,0,0,1]);
  const quad=mesh.geometry;
  cards.update(0,40);
  assert.equal(mesh.geometry,strip.geometry);
  assert.equal(mesh.material.defines.TREE_DEPTH,1);
  assert.equal(mesh.material.uniforms.uEdges.value,strip.bounds);
  cards.update(0,100);
  assert.equal(mesh.geometry,quad);
  cards.update(0,350,false,null,true);
  assert.equal(mesh.geometry,quad);
  assert.equal(mesh.material.defines.TREE_DEPTH,undefined);
  cards.update(0,40);
  assert.equal(mesh.geometry,strip.geometry);
  cards.dispose();
});
