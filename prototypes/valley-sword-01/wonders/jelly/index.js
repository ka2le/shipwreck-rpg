import { Group } from 'three';
import { smooth } from '../../../valley-01/util.js';
import { LAKE } from '../../environment/valley/geography.js';
import { sites } from './place.js';
import { surfaces, swimmer } from './swimmer.js';
import { cirrus } from './cirrus.js';

// The blue swimmer crosses the lake from the west. Leave the northern
// snow pass and the flights of birds to the moving mountain.
const currents=[
  {tint:'blue',x:-32,z:-168,radius:340,bearing:3.75,pace:14.2,height:LAKE+670,size:195,lean:.962},
  {tint:'coral',x:-525,z:350,radius:187,bearing:2.48,pace:10.6,height:915,size:138,lean:.752},
  {tint:'violet',x:-542,z:-861,radius:203,bearing:5.2,pace:10.9,height:1155,size:124,lean:.82},
  {tint:'coral',x:730,z:-180,radius:192,bearing:.81,pace:9.8,height:715,size:103,lean:.752}
];

export function create(ctx) {
  const {scene,quality,renderer,player,shared}=ctx;
  const root=new Group();
  root.name='sky-jellies';
  root.renderOrder=-3000;
  scene.add(root);
  const cloud=cirrus(shared);
  root.add(cloud);
  const far=surfaces(false), near=quality==='phone' ? far : surfaces(true);
  const shoal=currents.map((route,i)=>{
    const {group,uniforms}=swimmer(i ? far : near,route,shared.uNoise);
    root.add(group);
    const {x,z,radius,bearing,pace,height,size,lean}=route;
    const rate=.77+23/size, start=3.45+i*2.4;
    return (time,eye,pixel,clear)=>{
      // The forward surge lags the crown. Each animal coasts at its own rate.
      const phase=time*rate+start, kick=Math.sin(phase-.91);
      const angle=bearing+pace/radius*(time+.89*(kick-Math.sin(start-.91))/rate);
      const y=height+size*(.103*Math.sin(.126*time+i)+.04*kick);
      group.position.set(x+radius*Math.cos(angle),y,z+radius*Math.sin(angle));
      group.rotation.y=-angle-Math.PI/2;
      const distance=group.position.distanceTo(eye);
      group.renderOrder=-distance;
      const veil=clear*smooth(2230,1000,distance);
      group.visible=veil>.001;
      uniforms.uVeil.value=veil;
      uniforms.uPixel.value=pixel*distance/size;
      uniforms.uStroke.value=phase;
      uniforms.uTime.value=time;
      uniforms.uLean.value=lean+.095*Math.sin(.19*time+i*3)+.039*Math.cos(phase);
    };
  });
  const blue=root.getObjectByName('sky-jellyfish-blue');
  let age=0;
  function reset(retry) {
    if(retry) return;
    age=0;
    const {x,z}=sites[0];
    if(player.x===x && player.z===z) ctx.sky.defer(30);
  }
  function view(_,dt,camera) {
    age+=dt;
    root.visible=!ctx.wonders?.inside;
    if(!root.visible) return;
    cloud.material.uniforms.uTime.value=age;
    const pixel=2/(renderer.domElement.height*camera.projectionMatrix.elements[5]);
    const clear=1-smooth(.06,1.22,shared.uGale.value.z);
    for(const swim of shoal) swim(age,camera.position,pixel,clear);
  }
  return {
    reset,view,
    state:()=>({age,blue:blue.position.toArray(),visible:root.visible && blue.visible}),
    dispose() {
      root.removeFromParent();
      root.traverse(part=>part.material?.dispose());
      cloud.geometry.dispose();
      for(const set of new Set([near,far])) for(const surface of Object.values(set)) surface.dispose();
    }
  };
}
