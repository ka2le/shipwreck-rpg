import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Float32BufferAttribute} from 'three';
import {terrainScreen} from './occlusion.js';

function ridge() {
  const vertices=[], morph=[];
  for(let z=0;z<=24;z++) for(let x=0;x<=24;x++) {
    const height=z===8 || x===8 ? 4 : 0;
    vertices.push(x,height,z);
    morph.push(height);
  }
  const attributes={
    position:new Float32BufferAttribute(vertices,3),
    aMorph:new Float32BufferAttribute(morph,1),
  };
  return {x:0,z:0,size:24,mesh:{visible:true,geometry:{attributes}}};
}

test('the full crown must be behind solid ground from either direction and axis',()=>{
  const terrain=terrainScreen(), tile=ridge();
  for(const axis of ['x','z']) for(const side of [-1,1]) {
    const eye={x:14,z:14,y:1.75,[axis]:side===1 ? 3 : 14};
    const hidden=terrain.prepare(tile,eye);
    const stand=y=>({bounds:{
      min:{x:-20,y:0,z:-20,[axis]:side*300},
      max:{x:50,y,z:50,[axis]:side*300+30},
    },n:100});
    assert.ok(hidden(stand(26)));
    assert.equal(hidden(stand(160)),false);
    assert.equal(terrain.prepare(tile,{...eye,y:6})(stand(26)),false);
  }
});

test('a seam, missing tile, changing detail or a notch in the ridge restores the trees',()=>{
  const tile=ridge(), terrain=terrainScreen(), eye={x:13,z:3,y:1.9};
  const stand={bounds:{min:{x:-20,y:0,z:300},max:{x:50,y:30,z:380}},n:200};
  assert.equal(terrain.prepare(null,eye),null);
  assert.equal(terrain.prepare(tile,{...eye,x:0}),null);
  assert.ok(terrain.prepare(tile,eye)(stand));
  const {aMorph,position}=tile.mesh.geometry.attributes;
  aMorph.setX(8*25+13,0);
  position.needsUpdate=true; // Tiles upload both attributes when recycled.
  assert.equal(terrain.prepare(tile,eye)(stand),false);
  assert.equal(terrain.prepare(tile,{...eye,z:8}),null);
  tile.mesh.visible=false;
  assert.equal(terrain.prepare(tile,eye),null);
});
