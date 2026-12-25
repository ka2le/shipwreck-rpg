import * as T from 'three';
import { routes } from './routes.js';

// Stand-in floor and water. The reef itself is still to be built.
export async function coralReef() {
  const scene=new T.Scene(), {height}=routes.reef;
  scene.background=new T.Color('#35c5d6');
  scene.fog=new T.FogExp2('#35c5d6',.018);
  const sun=new T.DirectionalLight('#fff4d2',2.6);
  sun.position.set(.4,1,.3);
  const geometry=new T.PlaneGeometry(120,460,60,230).rotateX(-Math.PI/2).translate(0,0,-190);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,height(p.getX(i),p.getZ(i)));
  geometry.computeVertexNormals();
  scene.add(sun,new T.HemisphereLight('#e2ffff','#e6c48c',2.2),
    new T.Mesh(geometry,new T.MeshStandardMaterial({color:'#f3dca6',roughness:1})));
  return {scene,obstacle(){},update(){}};
}
