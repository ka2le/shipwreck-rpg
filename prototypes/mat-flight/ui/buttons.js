import { coursePictures, pacePictures } from '../art/index.js';
import { levels } from '../levels.js';
import { paceOf } from '../settings.js';
import { picture, play, replay } from './drawings.js';

// The big buttons after a flight and in a pause.
export function dressButtons(root) {
  for(const el of root.querySelectorAll('.go:empty')) el.innerHTML='<span class="clay">'+play+'</span>';
  for(const el of root.querySelectorAll('.courses')) {
    const bunch=document.createElement('span');
    bunch.className='bunch';
    bunch.append(...levels.map(({id})=>picture(coursePictures[id])));
    el.append(bunch);
  }
  for(const el of root.querySelectorAll('.again')) el.innerHTML='<span class="disc"></span>'+replay;
}

// The animal in use sits inside the replay arrow. With a grown-up's own
// timing there is none, so the course takes its place.
export function dressAgain(root,config) {
  const pace=paceOf(config), src=pacePictures[pace] ?? coursePictures[config.level];
  for(const el of root.querySelectorAll('.again')) {
    el.dataset.pace=pacePictures[pace]?pace:'own';
    const img=el.querySelector('img');
    if(img) img.src=src;
    else el.append(picture(src));
  }
}
