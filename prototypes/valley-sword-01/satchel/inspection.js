import {emerald} from '../sword/gear.js';
import {RECIPES, seals} from '../sword/progression.js';
import {bill, covered, gem, gems, names, title} from './jewels.js';
import './inspection.css';

// The same ordering as the seats in blade.js, seen from the front.
const order = [4,2,0,1,3];
const short = id => id ? emerald(id).short : 'Empty';
const button = (action,html,label,pressed) =>
  `<button data-action="${action}" aria-label="${label}"${pressed == null ? '' : ' aria-pressed="'+pressed+'"'}>${html}</button>`;
const undo = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 5 3 10 8 15M3 10H15a5 5 0 0 1 0 10h-4"/></svg>';

export function inspection(stage,gear,sounds,refresh) {
  const panel = document.createElement('section'), edge = document.createElement('section');
  panel.className = 'settings-in-guard';
  edge.className = 'honing';
  stage.append(edge,panel);
  let slot;
  function seat(i) {
    const id = gear.row[i], previous = gear.previous(i);
    const seal = !gear.slots[i] && seals.find(r => r.slot === i);
    const name = seal ? seal.name.split(' ')[0] : short(id);
    const jewel = seal ? covered(seal,gear) : id ? gem(id) : '<i></i>';
    const label = seal ? seal.name+', locked. Show ingredients' : 'Socket '+(i+1)+', '+name;
    return `<div class="setting">
      ${button('slot-'+i,`<span>${jewel}</span>${name}`,label,i===slot)}
      ${previous === undefined ? '' : button('undo-'+i,undo+' Undo','Undo change in socket '+(i+1)+', restore '+short(previous))}
    </div>`;
  }
  function focus(action) {
    const item = panel.querySelector('[data-action="'+action+'"]');
    item?.focus({preventScroll:true});
    item?.scrollIntoView({block:'nearest'});
  }
  function render() {
    const scroll = panel.querySelector('.loose')?.scrollTop ?? 0;
    const {presets,active,row,loose,slots} = gear, chosen = row[slot];
    const seal = !slots[slot] && seals.find(r => r.slot === slot);
    const empty = presets.findIndex(p => !p.some(Boolean));
    const copy = empty >= 0 && row.some(Boolean);
    const honings = RECIPES.filter(r => r.damage && !gear.opened.has(r.id));
    const damage = gear.swings.map(s => s.damage + gear.edge).join(' / ');
    edge.innerHTML = `<strong>${damage} damage</strong>
      ${honings.map(r => `<div>${bill(r,gear)} <b>+4</b></div>`).join('')}
      ${honings.length || !slots.every(Boolean) ? '<p>Finish a recipe, then step into the glowing mushroom ring in the next storm.</p>' : ''}`;

    const current = title(row);
    const header = current === 'Empty' ? 'Preset '+(active+1) : current;
    const presetRow = presets.map((p,i) =>
      button('preset-'+i,`<b>${i+1}</b>${p.some(Boolean) ? '<i>'+gems(p)+'</i>' : ''}`,'Preset '+(i+1)+', '+(names(p)||'empty'),active===i)).join('');
    const action = chosen ? button('clear','Remove','Remove '+short(chosen)) : '';
    const options = [...loose].map(id => button('set-'+id,`${gem(id)}<span><b>${short(id)}</b> ${emerald(id).does}</span>`,'Set '+short(id)+' in socket '+(slot+1)+', '+emerald(id).does)).join('');
    const hint = chosen ? `<b>${short(chosen)}</b> ${emerald(chosen).does}` :
      loose.size ? 'Choose a stone for this socket.' : 'The next stone you find can take this place.';
    const help = seal ? `<div class="seal-bill"><b>${seal.name}${gear.ready().includes(seal.id) ? ' · Ready for the next storm' : ''}</b>${bill(seal,gear)}</div>` :
      `<div class="chosen"><span>${hint}</span>${action}</div>`;
    panel.innerHTML = `
      <div class="build-name"><h2>${header}</h2>${copy ? button('copy-'+empty,'Copy to '+(empty+1),'Duplicate into empty preset '+(empty+1)) : ''}</div>
      <div class="presets" role="group" aria-label="Sword presets">${presetRow}</div>
      <div class="guard-seats" role="group" aria-label="Change a socket">
        <svg class="bronze" viewBox="0 0 500 90" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="bronze" x1="0" x2="0" y1="0" y2="1">
            <stop stop-color="#f6d799"/><stop offset=".38" stop-color="#654026"/><stop offset=".53" stop-color="#211712"/><stop offset=".85" stop-color="#c49354"/><stop offset="1" stop-color="#3d2718"/>
          </linearGradient></defs>
          <path fill="url(#bronze)" stroke="#cc9c58" d="M1 4Q20 46 100 24Q149 43 210 30L250 9L290 30Q351 43 400 24Q480 46 499 4Q484 68 400 62Q356 80 275 72L250 87L225 72Q144 80 100 62Q16 68 1 4Z"/>
          <path stroke="#d7a455" d="M28 34Q45 50 100 40Q149 56 220 49M280 49Q351 56 400 40Q455 50 472 34"/>
        </svg>
        ${order.map(seat).join('')}
      </div>
      <div aria-live="polite">${help}</div>
      ${!seal && options ? `${chosen ? '<div class="exchange">Replace '+short(chosen)+' with</div>' : ''}
        <div class="loose" role="group" aria-label="Available emeralds">${options}</div>` : ''}`;
    const stones = panel.querySelector('.loose');
    if (stones) stones.scrollTop = scroll;
  }
  function change(action) {
    const [kind,key] = action.split('-'), index = Number(key);
    let sound;
    switch (kind) {
      case 'slot': slot = index; break;
      case 'undo': gear.undo(index); slot = index; break;
      case 'clear': gear.edit(slot,null); break;
      case 'set': gear.edit(slot,key); sound = key; break;
      case 'preset': gear.choose(index); break;
      case 'copy': gear.duplicate(index); break;
    }
    if (kind !== 'slot') {
      sounds.lift(sound ?? 'sword');
      refresh();
    }
    render();
    focus(['preset','copy'].includes(kind) ? 'preset-'+gear.active : 'slot-'+slot);
  }
  panel.onclick = e => {
    const action = e.target.closest('button')?.dataset.action;
    if (action) change(action);
  };
  panel.onkeydown = e => {
    const target = e.target.closest('button');
    if (!target) return;
    const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.code];
    if (offset == null) return;
    e.preventDefault();
    const available = [...panel.querySelectorAll('button')];
    const index = available.indexOf(target);
    available[(index+offset+available.length)%available.length].focus();
  };
  return {
    show() {
      slot = gear.slots.findIndex((open,i) => open && !gear.row[i]);
      if (slot < 0) slot = 0;
      render();
    },
    select(i) { change('preset-'+i); }
  };
}
