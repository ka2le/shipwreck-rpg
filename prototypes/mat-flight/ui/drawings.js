import { star } from '../art/index.js';

export const picture=(src,name='')=>{
  const img=new Image();
  img.src=src;
  img.alt='';
  img.draggable=false;
  img.className=name;
  return img;
};

// The few shapes the interface draws itself. The ring echoes the golden
// ring around the stars out in the world.
const svg=(name,box,body)=>'<svg class="'+name+'" viewBox="'+box+'" aria-hidden="true">'+body+'</svg>';

export const ring=svg('ring','-100 -100 200 200',
  '<g fill="none"><circle r="86" stroke="#a9431b" stroke-width="16"/><circle r="86" stroke="#ffbd24" stroke-width="11"/>'+
  '<circle r="83.5" stroke="#fff6a1" stroke-width="3.5"/></g><g fill="#fff6a1" stroke="#a9431b" stroke-width="2.5" stroke-linejoin="round">'+
  Array.from({length:8},(_,i)=>'<path d="M86-13 96 0 86 13 76 0Z" transform="rotate('+45*i+')"/>').join('')+'</g>');

// An empty place is cut from the star picture itself, so a caught star fits.
document.documentElement.style.setProperty('--star','url("'+star+'")');
export const place='<span class="place"><i></i></span>';

const heartShape='M12 21.5C-9 8 7-3.5 12 6 17-3.5 33 8 12 21.5Z';
export const heart=svg('heart','-1 0 26 24','<path d="'+heartShape+'"/>');

export const play=svg('triangle','0 0 24 24','<path d="M5 4Q5 1 8 3L21 11Q23 12 21 13L8 21Q5 23 5 20Z"/>');

const loop='M-75-27A80 80 0 1 0-7-79.7', tip='M-8-103V-56L-43-79.5Z';
export const replay=svg('replay','-112 -112 224 224',
  '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#492255" fill="#492255"><path d="'+loop+'" fill="none" stroke-width="34"/><path d="'+tip+'" stroke-width="26"/></g>'+
  '<g stroke="#ffc638" fill="#ffc638"><path d="'+loop+'" fill="none" stroke-width="21"/><path d="'+tip+'" stroke-width="12"/></g>'+
  '<path d="M-72-35A80 80 0 0 0-58 55" stroke="#fff3b6" stroke-width="6"/></g>');

// Teeth from a dashed circle, once dark and wide for the outline. The ring
// around it fills while a finger stays, like the countdown around the arrow.
export const gear=svg('clock','0 0 100 100','<circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="1"/>')+svg('cog','-14 -14 28 28',
  '<g fill="none"><g stroke="#492255"><circle r="8.6" stroke-width="8.4" stroke-dasharray="4.9 1.855" stroke-dashoffset="2.45"/><circle r="6.4" stroke-width="8.2"/></g>'+
  '<g stroke="#fff9e9"><circle r="8.6" stroke-width="5" stroke-dasharray="3 3.755" stroke-dashoffset="1.5"/><circle r="6" stroke-width="4.6"/></g></g>');
