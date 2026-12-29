import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createView,slant} from '../../portals/view.js';
import {floorMaterial} from '../valley/ground.js';
import {treeOutline} from './sight.js';

test('the tree projection includes the rounded gate viewport, even at the edge of the screen',()=>{
  const width=1279,height=719;
  const view=createView({getDrawingBufferSize:s=>s.set(width,height)});
  const camera=new T.PerspectiveCamera(68,width/height,.045,4200);
  view.scale(camera);
  for(const part of [[-.32,-.4,.51,.5],[-1,.1,-.77,1],[.81,-1,1,-.92],[-1,-1,1,1]]){
    const projection=camera.projectionMatrix.clone();
    const window=view.treeWindow(camera,part);
    assert.deepEqual(camera.projectionMatrix,projection);
    const actual=part.map((p,i)=>{
      const size=i%2?height:width, pixel=(.5+.5*p)*size;
      return 2*(i<2?Math.max(0,Math.floor(pixel)-2):Math.min(size,Math.ceil(pixel)+2))/size-1;
    });
    slant(projection,actual,new T.Vector4(0,0,-1,-5));
    for(const x of [-1,1])for(const y of [-1,1]){
      const p=new T.Vector3(x,y,0).applyMatrix4(projection.clone().invert()).applyMatrix4(window);
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<=1.00001);
    }
  }
  view.dispose();
});

test('a tree spanning two edges stays, a crown wholly above the view can go',()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,0,8,0],3));
  const visible=treeOutline(geometry,true);
  const projection=new T.PerspectiveCamera(60,1,.045,4200).projectionMatrix;
  const {planes}=new T.Frustum().setFromProjectionMatrix(projection);
  const tree={s:1,matrix:new T.Matrix4().makeTranslation(0,0,-5)};
  assert.ok(visible(tree,planes,0));
  tree.matrix.setPosition(0,6,-5);
  assert.equal(visible(tree,planes,0),false);
  assert.ok(visible(tree,planes,3));
  tree.matrix.makeTranslation(0,-4,-5);
  assert.ok(visible(tree,planes,0));
  tree.matrix.makeTranslation(12,0,-5);
  assert.equal(visible(tree,planes,0),false);
  tree.matrix.elements[4]=-1.5;
  assert.ok(visible(tree,planes,0));
});

test('only Full world replaces the fading map with a single canopy light on both tile levels',()=>{
  function shader(fullWorld,far){
    const m=floorMaterial({tex:{},shared:{}},{fullWorld,far,gravel:true,highSnow:true,morph:[1,2]});
    const program={...T.ShaderLib.lambert,uniforms:{}};
    m.onBeforeCompile(program);
    return program.fragmentShader;
  }
  for(const far of [false,true]){
    const source=shader(true,far);
    assert.match(source,/broad >= 1\. \? sunlight : mix\(getShadow\( directionalShadowMap/);
    assert.match(source,/textureLod\(uWoods/);
    assert.match(source,/abs\(vGravel\)/);
    if(far)assert.match(source,/vWP.y>165\./);
    assert.doesNotMatch(source,/float hush|vec3 shWas/);
    assert.match(shader(false,far),/vec3 shWas/);
  }
});
