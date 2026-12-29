import { star, starAgain } from '../art/index.js';
import { heart, picture, place } from './drawings.js';
import { sparks } from './sparks.js';

const still=matchMedia('(prefers-reduced-motion: reduce)');
const smooth=t=>t*t*(3-2*t);
export const starPicture=clean=>picture(clean?star:starAgain);

// One place per star along the top of the flight, and the hearts below.
export function createTally(root) {
  const row=root.querySelector('#row'), text=root.querySelector('#stars span'), lives=root.querySelector('#lives');
  document.documentElement.style.setProperty('--star','url("'+star+'")');
  let flying=[];
  function fill(slot,clean) {
    slot.append(starPicture(clean));
    slot.classList.add('got');
  }
  return {
    reset(total) {
      for(const img of flying) img.remove();
      flying=[];
      row.parentNode.style.setProperty('--n',total);
      row.parentNode.style.setProperty('--half',Math.ceil(total/2));
      row.parentNode.classList.toggle('long',total>10);
      row.innerHTML=('<span class="slot">'+place+'</span>').repeat(total);
      text.textContent='0 / '+total;
    },
    // The star leaves the world and flies into its place.
    add(i,clean,from) {
      const slot=row.children[i];
      text.textContent=i+1+' / '+row.children.length;
      if(still.matches) return fill(slot,clean);
      const {left,top,width}=slot.getBoundingClientRect(), img=starPicture(clean);
      const x=left+width/2, y=top+width/2, big=Math.max(2,Math.min(innerWidth,innerHeight)*.2/width);
      const bow=(from.x<x?1:-1)*Math.min(120,innerWidth*.16);
      img.className='flyer';
      img.style.width=width+'px';
      root.append(img);
      flying.push(img);
      const steps=Array.from({length:15},(_,k)=>{
        const t=smooth(k/14), a=(1-t)**2, b=2*t*(1-t), c=t*t;
        const px=a*from.x+b*((from.x+x)/2+bow)+c*x-width/2, py=a*from.y+b*(Math.max(from.y,y)+30)+c*y-width/2;
        return {transform:'translate('+px+'px,'+py+'px) rotate('+360*t+'deg) scale('+(big+(1-big)*t)+')',offset:.22+.78*k/14};
      });
      const at=s=>'translate('+(from.x-width/2)+'px,'+(from.y-width/2)+'px) scale('+big*s+')';
      sparks(from.x,from.y,Math.min(innerWidth,innerHeight)*.2,12);
      img.animate([{transform:at(.5)},{transform:at(1.25),offset:.12},...steps],{duration:880,fill:'both'}).onfinish=()=>{
        img.remove();
        fill(slot,clean);
        sparks(x,y,width*1.3,6);
      };
    },
    hearts(on,left,all) {
      lives.hidden=!on || !all;
      lives.setAttribute('aria-label',left+' '+(left===1?'life':'lives')+' left');
      if(lives.children.length!==all) lives.innerHTML=('<span>'+heart+'</span>').repeat(all);
      [...lives.children].forEach((el,i)=>el.classList.toggle('gone',i>=left));
    },
  };
}
