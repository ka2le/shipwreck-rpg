import { Vector3 } from 'three';
import { medal } from '../sword/fittings.js';
import { healthGauge } from '../sword/hud.js';
import { about, layArms, visitors } from './arms.js';
import { createBag } from './bag.js';
import { fetchPictures, picture } from './pictures.js';
import { satchelSounds } from './sounds.js';
import { createTurntable } from './turntable.js';
import { POTION, TREASURES, thing } from './treasures.js';
import './satchel.css';
import {createWheel} from './wheel.js';
import {inspection} from './inspection.js';

const {hypot,min,max}=Math;
export function createSatchel({canvas,camera,forest,player,reduced,active,hold,captured,gear,ring,read,save},{hud,heal,refuse,drinking,exhibit}) {
  const bag=createBag({
    read:()=>read('satchel'), save:text=>save('satchel',text)
  });
  const sounds=satchelSounds(forest), news=new Set(); // what has come to the sword since the last look into the satchel

  // On the belt, beside the health.
  const belt=document.createElement('div');
  belt.id='belt';
  belt.innerHTML=`
    <button id="quaff" class="fitting" aria-keyshortcuts="Q">${medal('potion')}<b aria-hidden="true"></b><kbd class="keyboard" aria-hidden="true">Q</kbd></button>
    <button id="open-satchel" class="fitting" aria-label="Open satchel" aria-haspopup="dialog" aria-keyshortcuts="I">${medal('satchel')}<kbd class="keyboard" aria-hidden="true">I</kbd></button>
    <output class="unseen"></output>`;
  hud.append(belt);
  const [flask,bagButton]=belt.querySelectorAll('button'), said=belt.querySelector('output'), count=flask.querySelector('b');

  // The satchel itself.
  const dialog=document.createElement('dialog');
  dialog.id='satchel';
  dialog.setAttribute('aria-label','Satchel');
  dialog.innerHTML=`<div class="case">
    <div class="lining">
      <div class="gauge-here"></div>
      <div class="rack" role="group" aria-label="Healing potions"></div>
      <div class="arms" role="group" aria-label="Sword and emeralds" hidden></div>
      <div class="tray" role="group" aria-label="Treasure"></div>
    </div>
    <figure class="stage" tabindex="-1" hidden aria-labelledby="item-name"><canvas></canvas><figcaption><h2 id="item-name"></h2><p></p><ul class="powers"></ul></figcaption></figure>
    <button class="fitting shut" aria-label="Close satchel">${medal('close')}</button>
  </div>`;
  document.body.append(dialog);
  const el=query=>dialog.querySelector(query);
  const rack=el('.rack'), armsRow=el('.arms'), tray=el('.tray'), stage=el('.stage'), view=stage.querySelector('canvas'), shut=el('.shut'), caseEl=el('.case');
  const lining=el('.lining'), health=healthGauge(el('.gauge-here'));
  let resume, table, shown, drag, last, homing, direct, unlock;
  const wheel=createWheel({hud,belt,gear,ring,canvas,active,captured,player,sounds,inspect:()=>open(true)});
  const guard=inspection(stage,gear,sounds,()=>{
    table.show('sword');
    layArms(armsRow,gear,news,lift);
    shown=armsRow.querySelector('button');
    shown.classList.add('lifted');
  });

  function fill() {
    const n=bag.potions;
    count.textContent=n || '';
    flask.classList.toggle('none',!n);
    flask.setAttribute('aria-label',n ? 'Drink a healing potion, '+n+' left' : 'No healing potions');
    bagButton.classList.toggle('fresh',bag.fresh.size+news.size>0);
    if(!dialog.open) return;
    while(rack.children.length>max(1,n)) rack.lastChild.remove();
    while(rack.children.length<max(1,n)) {
      const bottle=document.createElement('button');
      bottle.className='flask';
      bottle.innerHTML=`<img alt="" draggable="false" src="${picture(POTION.id)}">`;
      bottle.onclick=()=>drinkHere(bottle);
      rack.append(bottle);
    }
    for(const bottle of rack.children) {
      bottle.disabled=!n;
      bottle.setAttribute('aria-label',n ? 'Drink a healing potion' : 'No healing potions');
    }
  }
  function lay() {
    tray.replaceChildren(...TREASURES.map(({id,name,artefact})=>{
      const n=bag.found.get(id);
      const place=document.createElement(n ? 'button' : 'span');
      place.className='recess'+(n ? '' : ' empty')+(artefact ? ' rare' : '')+(bag.fresh.has(id) ? ' fresh' : '');
      place.innerHTML=`<img alt="" draggable="false" src="${picture(id)}">`+(n>1 ? '<b aria-hidden="true">'+n+'</b>' : '');
      if(n) {
        place.dataset.id=id;
        place.setAttribute('aria-label',name+(n>1 ? ', '+n : ''));
        place.onclick=()=>lift(place);
      } else place.setAttribute('aria-hidden','true');
      return place;
    }));
  }
  bag.watch(fill);
  gear.watch((id,event)=>{
    if(event.type==='restore' || event.type==='drop') news.clear();
    else if(id) { news.add(id); said.textContent=about(id,gear).name; }
    fill();
  });
  const turntable=()=>table??=createTurntable(view,visitors(exhibit));

  function drinkHere(bottle) {
    if(!bag.potions) return;
    const ghost=bottle.cloneNode(true), box=bottle.getBoundingClientRect();
    if(!bag.drink(heal)) { health.beat(); sounds.refuse(); return; }
    sounds.drink();
    // The one that was tapped tips and is gone, the others close up.
    if(reduced) return;
    ghost.className='flask leaving'; ghost.disabled=true;
    const home=caseEl.getBoundingClientRect();
    Object.assign(ghost.style,{left:box.left-home.left+'px',top:box.top-home.top+'px',width:box.width+'px'});
    caseEl.append(ghost);
    ghost.animate([{transform:'none',opacity:1},{transform:'translateY(-30%) rotate(-58deg)',opacity:1,offset:.5},{transform:'translateY(-46%) rotate(-96deg) scale(.8)',opacity:0}],{duration:620,easing:'cubic-bezier(.3,.1,.3,1)'}).onfinish=()=>ghost.remove();
  }

  // Lift one out of its place to look at it from all sides.
  function lift(place) {
    const {id}=place.dataset, {name,story,powers=''}=about(id,gear) ?? thing(id);
    turntable();
    shown=place; homing=false;
    place.classList.remove('fresh');
    bag.fresh.delete(id);
    if(id==='sword') news.clear(); else news.delete(id);
    stage.querySelector('h2').textContent=name;
    stage.querySelector('p').textContent=story;
    stage.querySelector('ul').innerHTML=powers;
    stage.classList.toggle('guard',id==='sword');
    if(id==='sword') guard.show();
    stage.hidden=false;
    stage.scrollTop=0;
    lining.inert=true;
    shut.setAttribute('aria-label',direct?'Close sword inspection':'Put back the '+name.toLowerCase());
    fit();
    table.show(id);
    table.draw(0,{held:true});
    place.classList.add('lifted');
    if(!direct) travel(false);
    sounds.lift(id);
    stage.focus({preventScroll:true});
  }
  function travel(back) {
    if(reduced || shown.dataset.id==='sword') return;
    const from=shown.querySelector('img').getBoundingClientRect(), to=view.getBoundingClientRect();
    // The sword lies flat in its recess and stands from corner to corner on the stage.
    const long=shown.dataset.id==='sword', k=long ? .73*from.width/to.width : from.width/to.width;
    const there={transform:`translate(${from.left+from.width/2-to.left-to.width/2}px,${from.top+from.height/2-to.top-to.height/2}px) ${long ? 'rotate(45deg) ' : ''}scale(${k})`};
    const path=[there,{transform:'none'}];
    const timing={duration:back ? 260 : 380,easing:back ? 'cubic-bezier(.5,0,.7,.6)' : 'cubic-bezier(.16,.9,.3,1)',fill:'backwards'};
    stage.animate(back ? [{opacity:1},{opacity:1,offset:.55},{opacity:1}] : [{'--veil':0},{'--veil':1}],timing);
    stage.classList.toggle('closing',back);
    return view.animate(back ? path.reverse() : path,timing);
  }
  function putBack() {
    if(!shown || homing) return;
    if(direct) { close(); return; }
    homing=true;
    const place=shown;
    const done=()=>{
      stage.hidden=true;
      lining.inert=false;
      stage.classList.remove('closing');
      place.classList.remove('lifted');
      shown=null; homing=false;
      shut.setAttribute('aria-label','Close satchel');
      place.focus({preventScroll:true});
    };
    sounds.back();
    const flight=travel(true);
    if(flight) flight.onfinish=done; else done();
  }
  function fit() {
    if(!shown || stage.hidden) return;
    table?.size(Math.round(view.clientWidth*min(2,devicePixelRatio)));
  }
  addEventListener('resize',fit);
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0 || shown?.dataset.id==='sword' && e.target!==view) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,far:0,at:performance.now()};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y, now=performance.now();
    drag.far+=hypot(dx,dy);
    table.turn(dx*.011,dy*.009,max(.008,(now-drag.at)/1000));
    drag.x=e.clientX; drag.y=e.clientY; drag.at=now;
  });
  const letGo=e=>{
    if(drag?.id!==e.pointerId) return;
    const {far}=drag;
    drag=null;
    if(e.type==='pointerup' && far<8) putBack();
  };
  for(const name of ['pointerup','pointercancel']) stage.addEventListener(name,letGo);
  stage.addEventListener('keydown',e=>{
    if(shown?.dataset.id==='sword' && /^(Digit|Numpad)[1-5]$/.test(e.code) && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if(!e.repeat) guard.select(Number(e.code.at(-1))-1);
      return;
    }
    if(e.target!==stage) return;
    const [x,y]={ArrowLeft:[-.3,0],ArrowRight:[.3,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}[e.code] ?? [];
    if(x!==undefined) { e.preventDefault(); table.turn(x,y); }
    else if(e.code==='Enter' || e.code==='Space') { e.preventDefault(); putBack(); }
  });

  function run(now) {
    if(!dialog.open) { last=0; return; }
    requestAnimationFrame(run);
    const dt=last ? min(.05,(now-last)/1000) : 0;
    last=now;
    health.update(dt,player);
    if(shown) table.draw(dt,{held:!!drag,home:homing,idle:reduced ? 0 : .3});
  }
  function open(inspect=false) {
    if(!active() || dialog.open || player.hp<=0 || captured()) return;
    wheel.close();
    direct=inspect && gear.sword;
    unlock=document.pointerLockElement
      ? new Promise(done=>document.addEventListener('pointerlockchange',done,{once:true})) : null;
    resume=hold();
    health.reset();
    dialog.showModal();
    layArms(armsRow,gear,news,lift);
    lay(); fill();
    health.update(0,player);
    if(direct) lift(armsRow.querySelector('button'));
    else (dialog.querySelector('.arms button,.tray button') ?? shut).focus({preventScroll:true});
    sounds.open();
    last=0;
    requestAnimationFrame(run);
    if(!table && bag.found.size+gear.sword+gear.loose.size) setTimeout(()=>{
      if(!dialog.open || table) return;
      turntable();
      if(gear.sword) table.prepare('sword');
    },420);
  }
  function close() {
    if(!dialog.open) return;
    dialog.close();
  }
  dialog.addEventListener('close',()=>{
    lining.inert=false;
    if(shown) { shown.classList.remove('lifted'); stage.hidden=true; stage.classList.remove('closing'); shown=null; homing=false; shut.setAttribute('aria-label','Close satchel'); }
    drag=null;
    bag.fresh.clear();
    news.clear();
    fill();
    sounds.shut();
    if(unlock) unlock.then(resume); else resume?.();
    resume=null;
  });
  dialog.addEventListener('cancel',e=>{ if(shown) { e.preventDefault(); putBack(); } });
  dialog.addEventListener('keydown',e=>{
    if(e.code==='KeyI' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); close(); }
    if(e.code==='KeyQ' && !e.repeat && bag.potions && !shown) rack.firstChild.click();
    const step={ArrowLeft:-1,ArrowRight:1}[e.code];
    if(step && !shown) {
      const all=[...dialog.querySelectorAll('.rack button:enabled,.arms button,.tray button')], i=all.indexOf(document.activeElement);
      all[(i+step+all.length)%all.length]?.focus();
      e.preventDefault();
    }
  });
  dialog.addEventListener('pointerdown',e=>{ if(e.target===dialog) close(); });
  // The tap that opens the satchel ends on whatever lies under the finger by then, and that may be the way out again.
  let opener=null;
  dialog.addEventListener('click',e=>{
    if(opener!==null && e.pointerId===opener) { e.preventDefault(); e.stopImmediatePropagation(); }
    opener=null;
  },true);
  shut.onclick=()=>shown ? putBack() : close();
  document.addEventListener('visibilitychange',()=>{ if(dialog.open) document.hidden ? forest.pause() : forest.start(); });

  // A bottle from the belt, without stopping.
  function quaff() {
    if(!active() || player.debugFlight || captured() || drinking.busy) return;
    if(!bag.potions) { bump(flask); return; }
    if(!bag.drink(heal)) { refuse(); sounds.refuse(); return; }
    drinking.start();
    sounds.drink();
    bump(flask);
  }
  // A second finger may press while the first one walks. Browsers give that one no click.
  function press(button,act) {
    let touched=0;
    button.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse' || e.button!==0) return;
      e.preventDefault();
      touched=e.timeStamp;
      opener=e.pointerId;
      act();
    });
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.addEventListener('click',e=>{
      if(e.detail && e.timeStamp-touched<700) return;
      act();
      if(!dialog.open) canvas.focus({preventScroll:true});
    });
  }
  press(flask,quaff);
  press(bagButton,open);
  addEventListener('keydown',e=>{
    if(e.repeat || e.ctrlKey || e.altKey || e.metaKey || !active() || dialog.open) return;
    if(e.code==='KeyI') { e.preventDefault(); open(); }
    if(e.code==='KeyQ') quaff();
  });
  function bump(button) {
    if(!reduced) button.querySelector('.medal').animate([{transform:'none'},{transform:'scale(1.22)',offset:.3},{transform:'scale(.95)',offset:.65},{transform:'none'}],{duration:380,easing:'ease-out'});
  }

  // Something picked up hops off the ground and flies straight into the bag, small enough to fight behind.
  const at=new Vector3();
  function gather(id,place) {
    const first=bag.add(id);
    said.textContent=thing(id).name;
    sounds.keep(id,first);
    fly(id,place,id===POTION.id ? flask : bagButton);
    return first;
  }
  // An emerald that comes to somebody without a sword.
  function pocket(id,place) {
    sounds.keep(id,true);
    fly(id,place,bagButton);
  }
  function fly(id,place,button) {
    if(reduced) { bump(button); return; }
    at.copy(place).project(camera);
    const ahead=at.z<1, w=innerWidth, h=innerHeight, size=min(72,.13*min(w,h));
    const x=(1+(ahead ? min(.95,max(-.95,at.x)) : 0))*w/2, y=(1-(ahead ? min(.95,max(-.9,at.y)) : -.9))*h/2;
    const box=button.getBoundingClientRect(), gx=box.left+box.width/2, gy=box.top+box.height/2;
    const sprite=document.createElement('img');
    sprite.className='caught';
    sprite.alt='';
    sprite.src=picture(id);
    sprite.style.width=size+'px';
    const pose=(px,py,k)=>({transform:`translate(${px-size/2}px,${py-size/2}px) scale(${k})`});
    hud.append(sprite);
    sprite.animate([
      {...pose(x,y,.6),opacity:0,easing:'cubic-bezier(.2,.8,.4,1)'},{...pose(x,y-size*.6,1),opacity:1,offset:.3,easing:'cubic-bezier(.5,0,.8,.5)'},
      {...pose(gx,gy,.45),opacity:1}
    ],{duration:560}).onfinish=()=>{ sprite.remove(); bump(button); };
  }

  fill();
  fetchPictures();
  return {
    bag, gather, pocket, quaff, open,
    update() { belt.hidden=captured(); wheel.update(); },
    // A new walk starts with full loops on the belt. Treasure is kept.
    reset(potions) { wheel.close(); bag.potions=potions; },
    state() { return {potions:bag.potions,found:Object.fromEntries(bag.found),open:dialog.open}; }
  };
}
