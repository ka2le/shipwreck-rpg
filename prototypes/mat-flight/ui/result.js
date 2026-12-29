import { place } from './drawings.js';
import { settle } from './press.js';
import { sparks } from './sparks.js';
import { starPicture } from './tally.js';

const beat=.36;

// The stars of the flight pop in to their song. Then come the two buttons.
export function createResult(view,{sounds,onReady}) {
  const sky=view.querySelector('#places');
  let cues=[], age=0, tally, size=0, open=0;

  // As large as fits: one long arc, or two on a narrow screen.
  function arrange() {
    if(!tally) return;
    const {total}=tally, wide=innerWidth>innerHeight, style=getComputedStyle(view);
    const width=innerWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const high=innerHeight*(wide?.27:.25);
    const plan=rows=>{
      const most=Math.ceil(total/rows);
      return {rows,most,size:Math.min(136,width/(most*1.03),high/(rows*.96+.3))};
    };
    const one=plan(1), two=plan(2), {rows,most,size:s}=one.size>two.size*.8?one:two;
    size=s;
    const sag=size*(rows===1?.42:.24), step=size*1.03;
    sky.style.height=size*(rows*.96+.04)+sag+'px';
    sky.style.setProperty('--size',size+'px');
    [...sky.querySelectorAll('.slot')].forEach((slot,i)=>{
      const row=Math.floor(i/most), n=row<rows-1?most:total-most*(rows-1), u=(i%most-(n-1)/2)/((most-1)/2);
      slot.style.left='calc(50% + '+(u*(most-1)/2*step-size/2)+'px)';
      slot.style.top=row*size*.96+sag*u*u+'px';
      slot.style.rotate=u*(rows===1?11:7)+'deg';
      slot.style.setProperty('--k',i);
    });
  }
  const centre=el=>{ const b=el.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2]; };

  function pop(i) {
    const slot=sky.querySelectorAll('.slot')[i];
    slot.append(starPicture(tally.caught[i]));
    slot.classList.add('got');
    sounds.play('star',i);
    sparks(...centre(slot),size*1.05,8);
  }
  function close() {
    // Every star at the first try: they dance, and the harp runs all the way up.
    sky.classList.toggle('perfect',tally.perfect);
    sounds.play(tally.perfect?'perfect':'end');
  }
  function arrive() {
    view.classList.add('done');
    for(const button of view.querySelectorAll('button')) button.inert=false;
    open=performance.now()+300;
    settle();
    onReady();
  }
  return {
    arrange,
    show(next) {
      tally=next;
      age=0;
      const {caught,total,perfect}=tally, clean=caught.filter(Boolean).length;
      view.classList.remove('done');
      for(const button of view.querySelectorAll('button')) button.inert=true;
      sky.className='';
      sky.innerHTML=('<span class="slot">'+place+'</span>').repeat(total);
      sky.setAttribute('aria-label',caught.length+' of '+total+' stars, '+clean+' on the first try');
      arrange();
      let at=.7;
      cues=caught.map((_,i)=>{
        const cue={at,run:()=>pop(i)};
        at+=beat*(i%7===6?2:1); // the last note of each line is a long one
        return cue;
      });
      cues.push({at:at+.1,run:close},{at:at+(perfect?1.3:.5),run:arrive});
    },
    update(now) {
      age=now;
      while(cues.length && age>=cues[0].at) cues.shift().run();
    },
    // A tap anywhere hurries the stars along. The last taps of the flight
    // itself don't count.
    hurry() {
      if(!cues.length || age<.6) return;
      cues.forEach((cue,i)=>{ cue.at=Math.min(cue.at,age+i*.08); });
    },
    // A button that has just popped up under a finger wasn't aimed at.
    get open() { return !cues.length && performance.now()>open; },
  };
}
