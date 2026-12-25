import * as T from 'three';
import { routes } from './routes.js';

// Stand-in hills and sky. The candy itself is still to be built.
export async function candyLand() {
  const scene=new T.Scene(), {height}=routes.candy;
  scene.background=new T.Color('#ffb7da');
  scene.fog=new T.FogExp2('#ffc4e1',.012);
  const sun=new T.DirectionalLight('#fff2d8',2.6);
  sun.position.set(.5,1,.35);
  const geometry=new T.PlaneGeometry(120,460,60,230).rotateX(-Math.PI/2).translate(0,0,-190);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,height(p.getX(i),p.getZ(i)));
  geometry.computeVertexNormals();
  scene.add(sun,new T.HemisphereLight('#fff4fb','#f7a9c9',2.2),
    new T.Mesh(geometry,new T.MeshStandardMaterial({color:'#ffd9ec',roughness:.9})));
  return {scene,obstacle(){},update(){}};
}
