import { hand } from '../art/index.js';
import { picture } from './drawings.js';

// The arrow, its countdown and the hand that shows what to do.
export function createCue(arrow,sounds) {
  const face=arrow.querySelector('.clay'), timer=arrow.querySelector('#timer');
  arrow.append(picture(hand,'hand'));
  let showing=null, home, lost=false, shift='';

  // Leave the golden ring and star in the world in sight, wherever this
  // course and screen put them: move along the edge first, then sideways.
  function dodge(star) {
    const tall=innerHeight>innerWidth, r=home.width/2;
    const clear=innerHeight*(tall?.1:.15)+r+4;
    const dx=home.x-star.x, dy=home.y-star.y;
    let x=home.x, y=home.y;
    if(Math.hypot(dx,dy)<clear) {
      const least=home.roof+r, most=innerHeight-r-12, way=showing==='Down'?1:-1;
      y=star.y+way*Math.sqrt(clear**2-dx**2);
      if(y<least || y>most) {
        y=Math.max(least,Math.min(most,y));
        const side=dx || -1, aside=Math.sqrt(Math.max(0,clear**2-(y-star.y)**2));
        x=Math.max(r+10,Math.min(innerWidth-r-10,star.x+Math.sign(side)*aside));
      }
    }
    const next=Math.round((x-home.x)/6)*6+'px '+Math.round((y-home.y)/6)*6+'px';
    if(next!==shift) arrow.style.translate=shift=next;
  }
  function settle() {
    arrow.style.translate=shift='';
    const {left,top,width,height}=arrow.getBoundingClientRect();
    const roof=document.getElementById('tally').getBoundingClientRect().bottom+8;
    home={x:left+width/2,y:top+height/2,width,roof:showing==='Up' && innerWidth>innerHeight ? 10 : roof};
  }
  addEventListener('resize',()=>{ if(showing) settle(); });

  return {
    // dir: where to tap now, or null. left: how much of the time remains
    // from 1 to 0, or null when the mat simply waits for the child.
    update(dir,{left=null,extra=false,quick=false,help=false,star}={}) {
      if(dir!==showing) {
        showing=dir;
        lost=false;
        arrow.hidden=!dir;
        if(!dir) return;
        arrow.dataset.dir=dir;
        arrow.setAttribute('aria-label','Fly '+dir.toLowerCase());
        settle();
        sounds.play('cue');
      }
      if(!dir) return;
      arrow.classList.toggle('timed',left!==null);
      arrow.classList.toggle('extra',extra);
      arrow.classList.toggle('quick',quick);
      arrow.classList.toggle('hint',(help || lost) && !quick);
      if(left!==null) timer.style.strokeDashoffset=1-left;
      dodge(star);
    },
    // Tapped somewhere else: the arrow waves, and nothing bad happens.
    wrong() {
      if(!showing) return;
      lost=true;
      sounds.play('wrong');
      face.animate({rotate:['0deg','-13deg','11deg','-8deg','5deg','0deg'],scale:[1,1.12,1.12,1.08,1.04,1]},{duration:620});
    },
  };
}
