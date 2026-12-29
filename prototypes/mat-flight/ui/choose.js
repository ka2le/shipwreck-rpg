import { coursePictures, pacePictures, hand, riders, star } from '../art/index.js';
import { courseTurns, levels } from '../flight.js';
import { picture, play, ring } from './drawings.js';
import { nearest, press } from './press.js';
import { sparks } from './sparks.js';

const animals={
  gentle:'Turtle, short flight with arrows',
  breezy:'Hare, faster, no arrows',
  speedy:'Cheetah, fastest, no arrows, three lives',
};

// The pictures are the buttons: five little worlds and three animals.
export function createChooser(view,{config,change,sounds,onCourse,onPlay}) {
  const courses=view.querySelector('#levels'), paces=view.querySelector('#paces'), start=view.querySelector('#play');
  function toy(group,value,name,src,back) {
    const button=document.createElement('button'), body=document.createElement('span');
    button.value=value;
    button.setAttribute('role','radio');
    button.setAttribute('aria-label',name);
    body.className='toy';
    body.innerHTML=back;
    body.append(picture(src));
    button.append(body);
    group.append(button);
  }
  for(const {id,name} of levels) toy(courses,id,name,coursePictures[id],ring);
  for(const id in animals) toy(paces,id,animals[id],pacePictures[id],'<span class="disc"></span>');
  start.innerHTML='<span class="clay">'+play+'<span class="wait">'+ring+'</span></span>';
  start.querySelector('.wait').append(picture(star));
  start.append(picture(hand,'hand'));

  function choose(button) {
    const {left,top,width,height}=button.getBoundingClientRect(), course=button.parentNode===courses;
    sounds.play(button.value);
    button.firstChild.animate({scale:[1,.84,1.1,1]},{duration:340,easing:'ease-out'});
    sparks(left+width/2,top+height/2,width*.95,course?12:8);
    if(!course) change('pace',button.value);
    else if(button.value!==config.level) {
      change('level',button.value);
      onCourse();
    }
  }
  for(const group of [courses,paces]) press(group,e=>choose(e.detail || e.type!=='click' ? nearest(group,e) : e.target.closest('button')),{early:true});
  press(start,onPlay);
  // A picture of the friends until the real ones are here.
  view.querySelector('.riders').append(picture(riders,'hello'));

  // Point at the start button when nobody has touched anything for a while.
  let bored;
  function stir() {
    clearTimeout(bored);
    start.classList.remove('hint');
    bored=setTimeout(()=>start.classList.toggle('hint',!view.inert && start.getAttribute('aria-busy')==='false'),9000);
  }
  for(const type of ['pointerdown','keydown']) addEventListener(type,stir,true);

  const chosen=group=>group.querySelector('[aria-checked=true]');
  return {
    show() {
      const pace=pacePictures[config.mode] ? config.mode : null;
      levels.forEach((level,i)=>{
        const total=courseTurns(level,config.mode).length;
        courses.children[i].setAttribute('aria-label',level.name+', '+total+' stars');
      });
      for(const [group,value] of [[courses,config.level],[paces,pace]]) {
        for(const button of group.children) {
          button.setAttribute('aria-checked',String(button.value===value));
          button.tabIndex=button.value===value || (!value && !button.previousSibling) ? 0 : -1;
        }
      }
    },
    // The start button itself shows that the course is still on its way.
    wait(busy,eager=false) {
      start.setAttribute('aria-busy',String(busy));
      start.classList.toggle('eager',eager);
      courses.classList.toggle('building',busy);
      if(!busy) stir();
    },
    // Left and right for the courses, up and down for the animals. With the
    // focus in one of the rows, all four arrows belong to that row.
    step(key,target) {
      const own=target.closest?.('.toys'), group=own ?? (/Up|Down/.test(key)?paces:courses);
      const all=[...group.children], on=/Right|Down/.test(key)?1:-1, now=all.indexOf(chosen(group));
      const next=all[now<0 ? 0 : (now+on+all.length)%all.length];
      choose(next);
      if(own) next.focus({preventScroll:true});
    },
    // This one can't be had right now.
    refuse(id) {
      sounds.play('wrong');
      courses.querySelector('[value='+id+']').firstChild.animate({rotate:['0deg','-9deg','8deg','-6deg','4deg','0deg']},{duration:560});
    },
    focus() { stir(); chosen(courses).focus({preventScroll:true}); },
    stir,
    // Settles once the pictures can be seen, before the heavy work starts.
    painted:()=>Promise.race([
      Promise.all([...view.querySelectorAll('img')].map(img=>img.decode().catch(()=>{}))),
      new Promise(done=>setTimeout(done,900))
    ]).then(()=>new Promise(done=>requestAnimationFrame(()=>setTimeout(done)))),
  };
}
