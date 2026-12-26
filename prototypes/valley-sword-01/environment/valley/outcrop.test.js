import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { outcrop, surface } from './outcrop.js';

const desktop = outcrop({ Q:{ name:'low' } });
const phone = outcrop({ Q:{ name:'phone' } });

test('all four shelf meshes are closed, consistently wound and within the survey bounds', () => {
  for (const g of [desktop.near, phone.near, desktop.mid, desktop.far]) {
    const { position, normal, aRelief } = g.attributes;
    assert.equal(position.count, normal.count);
    assert.equal(position.count, aRelief.count);
    g.computeBoundingBox();
    const box = new THREE.Box3(new THREE.Vector3(-1.1,-1.4,-.9), new THREE.Vector3(1.1,.1,.9));
    assert.ok(box.containsBox(g.boundingBox));
    const edges = new Map(), index = g.index.array;
    for (let i=0; i<index.length; i+=3) {
      for (let j=0; j<3; j++) {
        const a=index[i+j], b=index[i+(j+1)%3];
        assert.notEqual(a,b);
        const key=a*position.count+b;
        assert.ok(!edges.has(key));
        edges.set(key,b*position.count+a);
      }
    }
    for (const reverse of edges.values()) assert.ok(edges.has(reverse));
  }
  assert.equal(phone.mid.index.array, desktop.mid.index.array);
  assert.equal(phone.far.index.array, desktop.far.index.array);
});

for (const [level,geometry] of [['near',desktop.near], ['light',phone.near]]) {
  test(`the ${level} survey follows the highest face through yaw, shear and nonuniform stretch`, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    mesh.matrixAutoUpdate=false;
    mesh.matrix.set(4.8,0,3.2,17, -.63,3.5,.51,12, -6.4,0,2.4,-32, 0,0,0,1);
    mesh.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), point = new THREE.Vector3();
    ray.ray.direction.set(0,-1,0);
    const { sample } = surface(null,level);
    let crown=0, overhangs=0, outside=0;
    for (let i=-18; i<=18; i++) for (let j=-14; j<=14; j++) {
      const x=i*.061, z=j*.063;
      point.set(x,0,z).applyMatrix4(mesh.matrixWorld);
      ray.ray.origin.set(point.x,20,point.z);
      const hits=ray.intersectObject(mesh);
      const y=sample(x,z);
      if (!hits.length) {
        assert.equal(y,-Infinity);
        outside++;
      } else {
        assert.ok(Math.abs(point.y+3.5*y-hits[0].point.y)<1e-6);
        if (hits.length>2) overhangs++;
        if (y>-.12) crown++;
      }
    }
    assert.ok(crown>300 && overhangs>15 && outside>250);
  });
}
