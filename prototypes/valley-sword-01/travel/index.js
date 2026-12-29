import { destination } from './places.js';
import './travel.css';
export { destination, destinations } from './places.js';

// Only ?travel imports this module. The dropdown uses the satchel's hold
// and the same dialog pause as Studies, including during pointer lock.
export function mountTravel({destinations,initial,touch,active,hold,choose}) {
  const button=document.createElement('button'), panel=document.createElement('dialog');
  button.id='teleport';
  button.className='glass';
  button.innerHTML='Teleport <kbd class="keyboard">T</kbd> <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  button.setAttribute('aria-label','Teleport');
  button.setAttribute('aria-keyshortcuts','T');
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls','travel');
  button.setAttribute('aria-expanded','false');
  panel.id='travel';
  panel.className='glass';
  panel.setAttribute('aria-label','Teleport');
  panel.innerHTML=`
    <div class="filter">
      <input type="search" role="combobox" aria-label="Find a destination" placeholder="Find a destination"
        aria-expanded="true" aria-controls="destinations" aria-autocomplete="list" autocomplete="off" spellcheck="false">
      <button>Cancel</button>
    </div>
    <div id="destinations" role="listbox" aria-label="Destinations"></div>
    <div class="empty" role="status" hidden>No matches. <button>Show all</button></div>`;
  document.querySelector('header').after(button,panel);
  const search=panel.querySelector('input'), cancel=panel.querySelector('button');
  const list=panel.querySelector('[role=listbox]'), empty=panel.querySelector('.empty');
  const options=new Map(), sections=new Map();
  let selected=destination(destinations,initial), current, visible=destinations;
  let resume,unlock;
  for(const place of destinations) {
    if(!sections.has(place.group)) {
      const group=document.createElement('div'), label=document.createElement('h3');
      group.setAttribute('role','group');
      label.id='destinations-'+sections.size;
      label.textContent=place.group;
      group.setAttribute('aria-labelledby',label.id);
      group.append(label);
      sections.set(place.group,group);
      list.append(group);
    }
    const option=document.createElement('div');
    option.id='to-'+place.id;
    option.setAttribute('role','option');
    option.textContent=place.label;
    option.onclick=e=>jump(place,e);
    sections.get(place.group).append(option);
    options.set(place,option);
  }

  function point(place,reveal=true) {
    if(current) options.get(current).setAttribute('aria-selected','false');
    current=place;
    if(!place) {search.removeAttribute('aria-activedescendant');return;}
    const option=options.get(place);
    option.setAttribute('aria-selected','true');
    search.setAttribute('aria-activedescendant',option.id);
    if(reveal) option.scrollIntoView({block:'nearest'});
  }
  function filter() {
    const words=search.value.toLowerCase().trim().split(/\s+/);
    const groups=new Set();
    visible=destinations.filter(place=>{
      const text=[place.group,place.label,place.tags,place.id].join(' ').toLowerCase();
      const match=words.every(word=>text.includes(word));
      options.get(place).hidden=!match;
      if(match) groups.add(place.group);
      return match;
    });
    for(const [name,node] of sections) node.hidden=!groups.has(name);
    empty.hidden=visible.length>0;
    list.scrollTop=0;
    // A name can also appear in a different landmark's description,
    // e.g. Frostrose in the snow moth habitat. Prefer the named stop.
    const term=words.join(' ');
    const direct=visible.find(p=>p.id===term) ?? visible.find(p=>p.label.toLowerCase().startsWith(term+' '));
    point(direct ?? visible[0],!!direct && direct!==visible[0]);
  }
  function open(keyboard) {
    if(document.querySelector('dialog[open]')) return;
    // The browser can clear pointerLockElement before it delivers the
    // unlock event. Let the walk receive that event while still on hold.
    unlock=document.pointerLockElement
      ? new Promise(done=>document.addEventListener('pointerlockchange',done,{once:true}))
      : null;
    resume=active() ? hold() : null;
    button.setAttribute('aria-expanded','true');
    search.autofocus=keyboard || !touch;
    cancel.autofocus=!search.autofocus;
    panel.showModal();
    if(search.autofocus) search.select();
    if(!current && visible.length) point(selected ?? visible[0]);
  }
  function dismiss(done) {
    button.setAttribute('aria-expanded','false');
    panel.close();
    if(unlock) unlock.then(done);
    else done();
  }
  function close() {
    dismiss(resume ?? (()=>button.focus({preventScroll:true})));
  }
  function jump(place,event) {
    const capture=!!unlock || (!resume && !touch && event.detail>0);
    if(selected) options.get(selected).removeAttribute('aria-current');
    selected=place;
    options.get(place).setAttribute('aria-current','location');
    point(place,false);
    const url=new URL(location.href);
    url.searchParams.set('start',place.id);
    history.replaceState(history.state,'',url);
    dismiss(()=>choose(place.start,capture,place.id));
  }
  if(selected) options.get(selected).setAttribute('aria-current','location');
  button.onclick=e=>open(e.detail===0);
  cancel.onclick=close;
  panel.oncancel=e=>{e.preventDefault(); close();};
  panel.onclick=e=>{if(e.target===panel)close();};
  search.oninput=filter;
  empty.querySelector('button').onclick=()=>{search.value='';filter();search.focus();};
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if(e.key==='Escape') { e.preventDefault(); close(); return; }
    if(!visible.length) return;
    const step={ArrowDown:1,ArrowUp:-1,PageDown:8,PageUp:-8}[e.key];
    if(step) {
      e.preventDefault();
      search.focus();
      const index=visible.indexOf(current);
      point(visible[Math.max(0,Math.min(index+step,visible.length-1))]);
    } else if(e.key==='Enter' && e.target===search) {
      e.preventDefault();
      if(!e.repeat) jump(current,e);
    }
  };
  addEventListener('keydown',e=>{
    if(e.code!=='KeyT' || e.repeat || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.closest?.('input,select,dialog') || !document.querySelector('#settings').hidden) return;
    e.preventDefault();
    open(true);
  });
}
