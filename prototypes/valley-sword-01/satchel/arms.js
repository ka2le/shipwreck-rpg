// The sword in the satchel. It lies in a long recess over the treasures with the stones it has, or the stones lie
// there alone when they were found before it. Nothing here gives away that there is a sword to find.
import { Group, Mesh } from 'three';
import { emerald } from '../sword/gear.js';
import { gems, names } from './jewels.js';
import { gemMaterial, stone } from '../sword/gems.js';
import { picture } from './pictures.js';

const layer=name=>`<img alt="" draggable="false" src="${picture(name)}">`;

// What the stage says about it: { name, story, powers }.
export function about(id,gear) {
  if(id==='sword') return { name:gear.edge ? 'Honed sword' : 'Old sword',story:names(gear.row) };
  const e=emerald(id);
  return e && { name:e.name,story:e.short+' '+e.does+'.' };
}

export function layArms(row,gear,fresh,lift) {
  const { sword,set,loose }=gear, places=[];
  const place=(id,name,inside)=>{
    const button=document.createElement('button');
    button.className='recess rare '+(id==='sword' ? 'blade' : 'gem');
    button.dataset.id=id;
    button.innerHTML=inside;
    button.setAttribute('aria-label',name);
    button.onclick=()=>lift(button);
    places.push(button);
    return button;
  };
  if(sword) {
    const steel=gear.edge===8?'sword-clean':gear.edge?'sword-honed':'sword';
    place('sword',about('sword',gear).name+', '+set.size+' of '+gear.slots.filter(Boolean).length+' emeralds',
      `<span class="steel">${layer(steel)}</span><span class="powers">${gems(gear.row)}</span>`)
      .classList.toggle('fresh',fresh.size>0);
  } else for(const id of loose) place(id,emerald(id).name,layer(id)).classList.toggle('fresh',fresh.has(id));
  row.hidden=!places.length;
  row.replaceChildren(...places);
}

// Models for the turntable, see turntable.js. exhibit() hands out the sword as it is right now.
export function visitors(exhibit) {
  let shape;
  return id=>{
    const root=new Group(), turn=new Group();
    root.add(turn);
    if(id==='sword') {
      // From corner to corner, turning about its own length.
      const { model,live }=exhibit();
      model.visible=true;
      model.position.y=-.47;
      turn.add(model);
      root.scale.setScalar(1.12);
      return { root,live,sky:true,pose(pitch,yaw) { root.rotation.set(pitch*.5,0,-Math.PI/4,'XYZ'); turn.rotation.y=yaw; } };
    }
    const e=emerald(id);
    if(!e) return null;
    const material=gemMaterial(e,.9);
    let time=0;
    turn.add(new Mesh(shape ??= stone(),material));
    turn.scale.setScalar(.82);
    return { root,live(dt) { material.uniforms.time.value=time+=dt; },pose(pitch,yaw) { root.rotation.x=pitch; turn.rotation.set(.18,yaw-.4,.2); } };
  };
}
