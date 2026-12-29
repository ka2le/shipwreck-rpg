import {medal} from '../sword/fittings.js';
import {emerald} from '../sword/gear.js';
import {RECIPES, recipeFor} from '../sword/progression.js';
import {bill, covered, gem, gems, names, title, trade} from './jewels.js';
import './wheel.css';

const tau = Math.PI * 2;
const point = (angle,r) => [200 + r*Math.sin(angle), 200 - r*Math.cos(angle)];
const sector = (x,y) => (Math.round(Math.atan2(x,-y) * 5 / tau) + 5) % 5;
function wedge(i) {
  const a = i*tau/5, start = a - .61, end = a + .61;
  const arc = (inner,outer) => `M${point(start,outer)} A${outer} ${outer} 0 0 1 ${point(end,outer)}
    L${point(end,inner)} A${inner} ${inner} 0 0 0 ${point(start,inner)} Z`;
  return `<g><path d="${arc(62,196)}"/><path d="${arc(187,190)}"/></g>`;
}

// Only show the recipes the ring actually spent. Keep the two kinds of
// change on separate lines even if a storm has called in every recipe.
function swordGifts(ids, finished) {
  const gifts = RECIPES.filter(r => ids.includes(r.id));
  const sockets = gifts.filter(r => r.slot != null), edges = gifts.filter(r => r.damage);
  const group = items => {
    if (items.length === 1) return items[0].name;
    const list = items.map(r => r.name.split(' ')[0]);
    return list.slice(0,-1).join(', ') + ' and ' + list.at(-1) + (items[0].damage ? ' edges' : ' sockets');
  };
  const opening = sockets.length ? (finished ? group(sockets)+' opened' : 'Opening the '+group(sockets)) : '';
  const honing = edges.length ? (finished ? group(edges)+' honed' : 'Honing the '+group(edges)) : '';
  const damage = edges.reduce((total,r) => total + r.damage,0);
  return (opening ? `<div>${opening}</div>` : '') +
    (honing ? `<div>${honing} <strong>+${damage} damage per cut</strong></div>` : '');
}

// Tab never calls hold(). Movement, incoming attacks, pressed buttons and
// committed cuts keep their timing. Only aiming is diverted to the wheel.
export function createWheel({hud,belt,gear,ring,canvas,active,captured,inspect,player,sounds}) {
  const trigger = document.createElement('button');
  trigger.id = 'open-wheel';
  trigger.className = 'fitting';
  trigger.setAttribute('aria-label','Sword presets');
  trigger.setAttribute('aria-keyshortcuts','Tab');
  trigger.innerHTML = medal('sword') + '<kbd class="keyboard">Tab</kbd><b></b>';
  belt.append(trigger);
  const wheel = document.createElement('div'), ready = document.createElement('div'), notice = document.createElement('output');
  wheel.id = 'sword-wheel';
  wheel.hidden = true;
  wheel.setAttribute('role','group');
  wheel.setAttribute('aria-label','Sword presets');
  wheel.innerHTML = `<div class="orbit">
    <svg viewBox="0 0 400 400" aria-hidden="true">
      <defs><radialGradient id="tarnish"><stop stop-color="#314035"/><stop offset="1" stop-color="#0b1816"/></radialGradient></defs>
      ${gear.presets.map((_,i) => wedge(i)).join('')}
    </svg>
    ${gear.presets.map((_,i) => {
      const [x,y] = point(i*tau/5,121);
      return `<button class="wedge" style="left:${x/4}%;top:${y/4}%" aria-keyshortcuts="${i+1}"></button>`;
    }).join('')}
    <button id="inspect-sword" aria-label="Inspect sword" aria-haspopup="dialog">
      <svg viewBox="0 0 70 52" aria-hidden="true">
        <path d="M27 1H43L41 20H29Z" fill="#809696"/><path d="M35 2V18M31 27L30 44M39 27L40 44" />
        <path d="M6 9Q12 25 35 17Q58 25 64 9Q61 30 35 26Q9 30 6 9M30 46L35 42 40 46 35 51Z" fill="#cfa365"/>
        <path d="M29 22L35 14 41 22 35 30Z" fill="#48865d"/>
      </svg>
      Inspect
    </button>
  </div><output></output>`;
  ready.id = 'guard-ready';
  notice.id = 'guard-news';
  notice.hidden = true;
  hud.append(wheel,ready,notice);
  const orbit = wheel.querySelector('.orbit'), hilt = wheel.querySelector('#inspect-sword'), compare = wheel.querySelector('output');
  const wedges = [...wheel.querySelectorAll('.wedge')], areas = [...wheel.querySelectorAll('g')];
  const usable = () => gear.sword && active() && !captured() && player.hp > 0;
  let highlighted, origin, keyboard, started, timer, pointer, status = '';
  let x=0, y=0, frames=0;

  function select(index) {
    if (highlighted === index) return;
    highlighted = index;
    hilt.classList.toggle('aim',index == null);
    wedges.forEach((button,i) => {
      button.classList.toggle('aim',index === i);
      areas[i].classList.toggle('aim',index === i);
    });
    if (index == null) {
      compare.innerHTML = '<span class="keyboard">Flick and release Tab · Click the hilt to inspect</span><span class="touch">Tap a preset or the hilt</span>';
      return;
    }
    const row = gear.presets[index], delta = trade(gear.row,row);
    const label = index === gear.active ? 'In hand' : keyboard ? 'Release to equip' : 'Equip';
    compare.innerHTML = `<b>${label} · ${names(row) || 'Empty guard'}</b>${delta ? '<div>'+delta+'</div>' : ''}`;
  }
  function fill() {
    wedges.forEach((button,i) => {
      const row = gear.presets[i], current = i === gear.active;
      button.innerHTML = `<b>${i+1}</b><span>${title(row)}</span><i>${gems(row)}</i>`;
      button.setAttribute('aria-label',`Preset ${i+1}, ${names(row) || 'empty'}`);
      button.setAttribute('aria-pressed',String(current));
      areas[i].classList.toggle('current',current);
    });
    const target = highlighted;
    highlighted = -1;
    select(target);
  }
  function open(tab, time) {
    if (!usable() || !wheel.hidden) return;
    wheel.hidden = false;
    keyboard = tab;
    started = time;
    frames = 0;
    highlighted = null;
    x = y = 0;
    notice.hidden = true;
    fill();
  }
  function close() {
    wheel.hidden = true;
    keyboard = false;
    pointer = origin = null;
    if (active()) canvas.focus({preventScroll:true});
  }
  function choose(i) {
    close();
    if (usable() && gear.choose(i)) sounds.lift(gear.row.find(Boolean) ?? 'sword');
  }
  function openGuard() {
    close();
    if (usable()) inspect();
  }
  function aim(dx,dy,limit) {
    const d = Math.hypot(dx,dy);
    select(d < limit ? null : sector(dx,dy));
  }
  function pointAt(e) {
    const box = orbit.getBoundingClientRect();
    aim(e.clientX - (box.left + box.width/2), e.clientY - (box.top + box.height/2), box.width*.15);
  }

  addEventListener('keydown',e => {
    if (!usable() || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) open(true,e.timeStamp);
      return;
    }
    if (/^(Digit|Numpad)[1-5]$/.test(e.code)) {
      e.preventDefault();
      if (!e.repeat) choose(Number(e.code.at(-1))-1);
      return;
    }
    if (wheel.hidden) return;
    const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:0,ArrowDown:2}[e.code];
    if (step != null) {
      e.preventDefault();
      e.stopImmediatePropagation();
      select(step === 0 || step === 2 ? step : ((highlighted ?? gear.active)+5+step)%5);
    } else if (e.code === 'Enter' || e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        if (e.code === 'Escape') close();
        else if (highlighted == null) openGuard();
        else choose(highlighted);
      }
    } else if (['KeyI','KeyT','KeyR','KeyP'].includes(e.code)) close();
  },true);
  addEventListener('keyup',e => {
    if (e.code !== 'Tab' || !keyboard) return;
    e.preventDefault();
    if (highlighted != null) choose(highlighted);
    // On a slow frame the key-up can sit in the queue longer than the
    // gesture itself. A tap before the second paint is still a tap.
    else if ((e.timeStamp-started < 300 || frames < 2) && gear.last != null) choose(gear.last);
    else close();
  },true);

  // The actual pointer remains captured by the game. Stop these deltas
  // before the walking controls see them, including the click on the hilt.
  addEventListener('mousemove',e => {
    if (wheel.hidden || !usable()) return;
    if (document.pointerLockElement === canvas) {
      e.stopImmediatePropagation();
      x += e.movementX; y += e.movementY;
      aim(x,y,24);
    } else if (pointer == null) pointAt(e);
  },true);
  addEventListener('pointerdown',e => {
    if (wheel.hidden || !usable()) return;
    if (trigger.contains(e.target)) return;
    if (e.button !== 0 || !document.pointerLockElement && !orbit.contains(e.target)) {
      close();
      return;
    }
    if (document.pointerLockElement === canvas) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (highlighted == null) openGuard();
      else choose(highlighted);
    } else pointAt(e);
  },true);

  orbit.addEventListener('click',e => {
    if (!e.detail) return;
    pointAt(e);
    if (highlighted == null) openGuard();
    else choose(highlighted);
  });
  hilt.onclick = e => { if (!e.detail) openGuard(); };
  wedges.forEach((button,i) => {
    button.onclick = e => { if (!e.detail) choose(i); };
    button.onfocus = () => select(i);
  });

  // One tap leaves the wheel up for a second tap. A thumb can also flick
  // straight from the belt without ever reaching across the screen.
  trigger.onpointerdown = e => {
    if (!usable() || e.button !== 0) return;
    e.preventDefault();
    if (!wheel.hidden) { close(); return; }
    trigger.setPointerCapture(e.pointerId);
    open(false);
    pointer = e.pointerId;
    origin = [e.clientX,e.clientY];
  };
  trigger.onpointermove = e => {
    if (pointer === e.pointerId) aim(e.clientX-origin[0], e.clientY-origin[1], 18);
  };
  trigger.onpointerup = e => {
    if (pointer !== e.pointerId) return;
    pointer = origin = null;
    if (highlighted != null) choose(highlighted);
  };
  trigger.onpointercancel = close;
  trigger.onclick = e => { if (!e.detail) open(false); };
  for (const element of [trigger,wheel]) element.oncontextmenu = e => e.preventDefault();
  addEventListener('blur',() => { if (!wheel.hidden) close(); });
  document.addEventListener('pointerlockchange',() => { if (!document.pointerLockElement && !wheel.hidden) close(); });

  let blessing;
  function show(html,ms = 3400) {
    if(blessing && ring.locked) return;
    clearTimeout(timer);
    notice.innerHTML = html;
    notice.hidden = false;
    if(ms) timer = setTimeout(() => { notice.hidden = true; },ms);
  }
  function bless(ids) {
    if (!ring?.locked) { show(swordGifts(ids,true),5500); return; }
    show(`<div class="ring-gift">
        <b>The fairy ring holds you safe</b>${swordGifts(ids,false)}
        <div class="ring-ward">Look around <span role="timer"></span></div>
      </div>`,0);
    blessing = {ids,ward:notice.querySelector('.ring-ward'),count:notice.querySelector('[role=timer]')};
  }
  function update() {
    if (!wheel.hidden && !usable()) close();
    if (keyboard) frames++;
    // The timer follows the mushrooms, including across a pause. The
    // completed recipes stay in sight briefly after the feet are free.
    if(blessing) {
      const {ids,ward,count}=blessing;
      if(ring.locked) {
        ward.style.setProperty('--remaining',1-ring.progress);
        const label=ring.stepping ? 'Stepping inside' : 'Move in '+Math.ceil(ring.remaining)+'s';
        if(count.textContent!==label) count.textContent=label;
        notice.hidden=false;
      } else {
        blessing=null;
        show(`<div class="ring-gift"><b>Free to move</b>${swordGifts(ids,true)}</div>`,3200);
      }
    }
    const shield = gear.has('ward') && gear.shield > 0 ? Math.ceil(gear.shield) : 0;
    const gust = gear.has('tailwind') && gear.gust >= 2;
    const key = shield + ':' + gust;
    if (status !== key) {
      status = key;
      ready.innerHTML = (shield ? `<span aria-label="Storm shield ${shield}"><svg viewBox="0 0 24 24"><path d="M4 5 12 2 20 5V13Q19 18 12 22 5 18 4 13Z"/></svg>${shield}</span>` : '')
        + (gust ? '<span aria-label="Tailwind ready"><svg viewBox="0 0 24 24"><path d="M2 9H13a3 3 0 1 0-3-3M5 13h14a3 3 0 1 0-3-3M2 17h10a3 3 0 1 1-3 3"/></svg></span>' : '');
    }
  }
  function refresh(id, event = {}) {
    trigger.hidden = !gear.sword;
    trigger.querySelector('b').textContent = gear.active+1;
    if (!wheel.hidden) fill();
    if (event.type === 'restore' || event.type === 'drop') {
      blessing=null;
      close();
      notice.hidden = true;
    }
    if (!active()) return;
    if (event.type === 'choose') {
      show(`<b>${gear.active+1} · ${title(gear.row)}</b>${gems(gear.row)}`,1400);
    } else if (event.type === 'gather') {
      const recipe = recipeFor(event.id);
      sounds.lift('sword');
      const done = gear.ready().includes(recipe.id);
      show(`<b>${recipe.slot ? covered(recipe,gear) : ''}${recipe.name}${recipe.damage ? ' · +4 damage' : ''}</b>
        <div>${bill(recipe,gear)}</div>${done ? 'Enter the glowing mushroom ring next storm.' : ''}`,done ? 6500 : 4100);
    } else if (event.type === 'forge') {
      bless(event.ids);
    } else if (event.pair) {
      show(`<b>1 · Ghost Hare &nbsp; 2 · Ember</b><span class="keyboard">Tap Tab to swap · Hold for the wheel</span><span class="touch">Tap the sword to switch</span>`,8500);
    } else if (id === 'sword') {
      show('<b>Old sword</b><span class="keyboard">Hold Tab for presets · I to inspect</span><span class="touch">Tap the sword for presets</span>');
    } else if (id) {
      const stone = emerald(id);
      const loose = !gear.has(id) && gear.sword;
      show(`<b>${gem(id)}${stone.short}${loose ? ' · In satchel' : ''}</b>${stone.does}${loose ? '<div>Inspect the sword to swap stones.</div>' : ''}`,4300);
    }
  }
  gear.watch(refresh);
  refresh();
  return {update,close,reset() {
    close();
    blessing=null;
    notice.hidden=true;
    clearTimeout(timer);
  }};
}
