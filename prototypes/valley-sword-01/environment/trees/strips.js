import * as THREE from 'three';
import edges from './models/edges.json' with {type:'json'};

// Each pair of vertices shares a seam. z marks this geometry in the
// existing side-view shader so quads and strips can share the material.
export function treeStrip() {
  const geometry=new THREE.BufferGeometry(), vertices=[], triangles=[];
  const bands=edges[0].length/2-1;
  for(let i=0;i<=bands;i++) {
    vertices.push(-.5,i/bands,1,.5,i/bands,1);
    const k=2*i;
    if(i)triangles.push(k-2,k-1,k,k-1,k+1,k);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);
  const bounds=new THREE.DataTexture(Uint8Array.from(edges.flat()),bands+1,edges.length,THREE.RGFormat);
  bounds.needsUpdate=true;
  return {geometry,bounds};
}
