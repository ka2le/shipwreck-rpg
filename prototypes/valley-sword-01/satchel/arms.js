// The sword in the satchel. It lies in a long recess over the treasures with the stones it has, or the stones lie
// there alone when they were found before it. Nothing here gives away that there is a sword to find.
import { Group, Mesh } from 'three';
import { EMERALDS, emerald } from '../sword/gear.js';
import { gemMaterial, stone } from '../sword/gems.js';
import { picture } from './pictures.js';

const LEFT=['Every setting is filled.','One setting is still empty.','Two settings are still empty.','Three settings are still empty.','Four settings are still empty.','Five settings in the guard, and all of them are empty.'];
const layer=(name,style='')=>`<img alt="" draggable="false" src="${picture(name)}"${style && ` style="${style}"`}>`;
const powers=set=>EMERALDS.map(e=>set.has(e.id) ? `<li>${layer(e.id)}<span><b>${e.short}</b> ${e.does}</span></li>` : '<li class="none"><i></i></li>').join('');

// What the stage says about it: { name, story, powers }.
export function about(id,gear) {
  if(id==='sword') return { name:gear.set.size===EMERALDS.length ? 'Woken sword' : 'Old sword',story:LEFT[EMERALDS.length-gear.set.size],powers:gear.set.size ? powers(gear.set) : '' };
  const e=emerald(id);
  return e && { name:e.name,story:'It has been cut to fit a setting.' };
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
    const lights=[...set].map(id=>layer('sword-'+id)).join('');
    place('sword',about('sword',gear).name+', '+set.size+' of '+EMERALDS.length+' emeralds',
      `<span class="steel">${layer('sword')}${layer('sword-clean','opacity:'+set.size/EMERALDS.length)}${lights}</span><ul class="powers">${powers(set)}</ul>`)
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
