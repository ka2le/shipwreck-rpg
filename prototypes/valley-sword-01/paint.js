import './paint.css';
import {clamp} from '../valley-01/util.js';
import {BRUSHES} from './environment/valley/brushes.js';
import {createChart} from './paint-map.js';

const KEY='shipwreck.valley-sword.paint.v1';
const MAX_STROKES=120, MAX_POINTS=2400, PER_STROKE=120;
const isBrush=id=>typeof id==='string' && Object.hasOwn(BRUSHES,id);
const isRadius=r=>Number.isFinite(r) && r>=16 && r<=144;
const inside=([x,z])=>Math.abs(x)<=610 && z>=-1450 && z<=-86;
const isPoint=p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite) && inside(p);
const bound=([x,z])=>[clamp(x,-610,610),clamp(z,-1450,-86)];

function readDraft() {
  const raw=localStorage.getItem(KEY);
  if(!raw) return {strokes:[]};
  if(raw.length>150000) throw Error('Draft too large');
  const data=JSON.parse(raw);
  if(!Array.isArray(data?.strokes) || data.strokes.length>MAX_STROKES) throw Error('Invalid draft');
  let count=0;
  const strokes=data.strokes.map(({brush,radius,points,strength=1})=>{
    if(!isBrush(brush) || !isRadius(radius) || !Array.isArray(points) || !points.length ||
      points.length>PER_STROKE || (count+=points.length)>MAX_POINTS || !points.every(isPoint) ||
      !Number.isFinite(strength) || strength<=0 || strength>1) throw Error('Invalid brush stroke');
    return strength===1 ? {brush,radius,points} : {brush,radius,points,strength};
  });
  return {strokes,brush:data.brush,radius:data.radius,start:data.start};
}

export function loadStrokes() {
  try {return readDraft().strokes;} catch {return [];}
}

function urlFor(preview,[x,z]) {
  const url=new URL(location.href);
  url.hash='';
  url.searchParams.delete('start');
  if(preview) url.searchParams.set('walk','1');
  else url.searchParams.delete('walk');
  url.searchParams.set('x',Math.round(x)); url.searchParams.set('z',Math.round(z));
  return url.href;
}

// As on the walk's Pause button, Chromium sometimes drops the synthesized
// click just after rotation. Accept one short tap, never a hold or scroll.
function touchButtons(root) {
  let tap;
  root.addEventListener('pointerdown',e=>{
    const button=e.target.closest('button,a');
    if(button && e.pointerType==='touch' && e.isPrimary) {
      tap={button,id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp};
    }
  });
  root.addEventListener('pointercancel',()=>{tap=null;});
  root.addEventListener('pointerup',e=>{
    if(tap?.id!==e.pointerId) return;
    const {button,x,y,time}=tap;
    tap=null;
    if(e.timeStamp-time<600 && Math.hypot(e.clientX-x,e.clientY-y)<10 &&
      button.contains(document.elementFromPoint(e.clientX,e.clientY))) button.click();
  });
  root.addEventListener('click',e=>{
    if(e.pointerType==='touch' && e.detail && e.target.closest('button,a')) {
      e.preventDefault(); e.stopImmediatePropagation();
    }
  },true);
}

function walkControls(pose,pause) {
  const button=document.createElement('button');
  button.className='glass'; button.id='return-map';
  button.innerHTML='Map <kbd class="keyboard">P</kbd>';
  button.setAttribute('aria-keyshortcuts','P');
  button.onclick=()=>{
    pause();
    location.replace(urlFor(false,[pose.x,pose.z]));
  };
  document.body.append(button);
  touchButtons(button);
  addEventListener('keydown',e=>{
    if(e.code==='KeyP' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey &&
      !document.querySelector('dialog[open]') && !e.target.closest('input,select')) button.click();
  });
}

export function mountPainter({world,pose,pause}) {
  const args=new URLSearchParams(location.search);
  if(args.get('walk')==='1') return walkControls(pose,pause);
  pause();
  document.title='Paint the valley · Shipwreck RPG';
  const panel=document.createElement('dialog');
  panel.id='painter'; panel.setAttribute('aria-label','Paint the valley');
  const short=['Greenwood','Tree ferns','Willow','Meadow','Amber oaks','Heath','Cedar','Snow forest','Open snow','Basalt','Raise bluff','Cut ravine'];
  panel.innerHTML=`
    <div class="edits">
      <a href=""><span aria-hidden="true">←</span> Full world</a>
      <button id="undo" aria-keyshortcuts="Control+z Meta+z">Undo</button>
      <button id="redo" aria-keyshortcuts="Control+Shift+z Meta+Shift+z">Redo</button>
      <button id="clear" aria-label="Clear draft">Clear</button>
      <button id="export" aria-label="Export JSON">Export<span> JSON</span></button>
    </div>
    <div class="palette" role="group" aria-label="Brush">
      ${Object.entries(BRUSHES).map(([id,b],i)=>`
        <button data-brush="${id}" style="--swatch:${b.color}" aria-label="${b.name}">
          <span>${b.name}</span><span>${short[i]}</span>
        </button>`).join('')}
    </div>
    <label class="radius">Radius <output for="radius"></output>
      <input id="radius" type="range" min="16" max="144" step="4" aria-label="Brush radius">
    </label>
    <canvas id="paint-map" tabindex="0" aria-label="Valley map. Drag to paint or move with the arrow keys and press Space."></canvas>
    <div class="destination">
      <button id="set-start"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="3"/></svg><span>Set start</span></button>
      <button id="walk">Walk here <span aria-hidden="true">→</span></button>
    </div>
    <div class="notice" role="alert" hidden><span></span><button hidden>Retry</button></div>`;
  document.body.append(panel);
  touchButtons(panel);
  const el=sel=>panel.querySelector(sel);
  const canvas=el('canvas'), slider=el('input'), pin=el('#set-start'), notice=el('.notice');
  const swatches=panel.querySelectorAll('[data-brush]');
  let draft={}, failed=false;
  try {draft=readDraft();} catch {failed=true;}
  let strokes=draft.strokes || [];
  const position=args.has('x') && args.has('z') && [args.get('x'),args.get('z')].every(v=>Number.isFinite(+v))
    ? [+args.get('x'),+args.get('z')] : [pose.x,pose.z];
  const state={
    brush:isBrush(draft.brush)?draft.brush:'amber',
    radius:isRadius(draft.radius)?draft.radius:72,
    start:isPoint(draft.start)?draft.start:[-68,-155],position,
    stroke:null,picking:false,cursor:null
  };
  let pointer=null;
  const past=[], future=[];
  el('[data-brush="'+state.brush+'"]').autofocus=true;
  panel.showModal();
  el('a').href=location.pathname;
  const chart=createChart(world.land,canvas);
  const render=()=>chart.draw(state);
  function message(text='') {
    notice.hidden=!failed && !text;
    notice.querySelector('span').textContent=failed ?
      'Local draft unavailable. Export before leaving.' : text;
    notice.querySelector('button').hidden=!failed;
    el('#walk').disabled=failed;
  }
  function save() {
    const {brush,radius,start}=state;
    try {localStorage.setItem(KEY,JSON.stringify({strokes,brush,radius,start})); failed=false;}
    catch {failed=true;}
    message();
  }
  notice.querySelector('button').onclick=save;
  function controls() {
    for(const button of swatches) button.setAttribute('aria-pressed',String(!state.picking && button.dataset.brush===state.brush));
    pin.setAttribute('aria-pressed',String(state.picking));
    pin.querySelector('span').textContent=state.picking?'Cancel':'Set start';
    slider.value=state.radius;
    el('output').value=state.radius+' m';
    slider.setAttribute('aria-valuetext',state.radius+' metres');
    el('#undo').hidden=!strokes.length && !past.length;
    el('#redo').hidden=!future.length;
    el('#clear').hidden=el('#export').hidden=!strokes.length;
  }
  function redraw() {
    controls(); chart.drawBase(strokes,state.start); render();
  }
  function cancel() {
    state.stroke=state.cursor=null;
    pointer=null; state.picking=false;
    controls(); render();
  }
  function change(next,start) {
    past.push({strokes,start:state.start});
    future.length=0;
    strokes=next; state.start=start;
    save(); redraw();
  }
  function history(redo) {
    cancel();
    const source=redo?future:past;
    if(!source.length && (redo || !strokes.length)) return;
    (redo?past:future).push({strokes,start:state.start});
    // On reopening a draft, unwind the saved strokes one at a time.
    const old=source.pop();
    strokes=old ? old.strokes : strokes.slice(0,-1);
    state.start=old?.start ?? strokes.at(-1)?.points.at(-1) ?? state.start;
    save(); redraw();
  }
  for(const button of swatches) button.onclick=()=>{
    state.brush=button.dataset.brush; cancel(); save();
  };
  slider.oninput=()=>{
    state.radius=Number(slider.value); state.picking=false;
    state.cursor=state.start; controls(); render(); save();
  };
  el('#undo').onclick=()=>history(false);
  el('#redo').onclick=()=>history(true);
  el('#clear').onclick=()=>{cancel(); change([],state.start);};
  el('#export').onclick=()=>{
    const a=document.createElement('a');
    a.download='valley-strokes.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(strokes,null,2)+'\n'],{type:'application/json'}));
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  pin.onclick=()=>{
    const on=!state.picking;
    cancel(); state.picking=on;
    if(on) {state.cursor=state.start; canvas.focus({preventScroll:true});}
    controls(); render();
  };
  el('#walk').onclick=()=>{
    save();
    if(!failed) location.replace(urlFor(true,state.start));
  };

  function begin(point,id) {
    if(!inside(point)) {message('Paint inside the valley, beyond the starting grove.');return;}
    state.cursor=point;
    if(!state.picking) {
      if(strokes.length>=MAX_STROKES || strokes.reduce((n,s)=>n+s.points.length,0)>MAX_POINTS-PER_STROKE) {
        message('Draft full. Undo a stroke or export and clear.'); return;
      }
      state.stroke={brush:state.brush,radius:state.radius,points:[point]};
    }
    pointer=id; message(); render();
  }
  function move(point,end=false) {
    state.cursor=pointer!==null ? bound(point) : inside(point)?point:null;
    if(state.stroke){
      const {points,radius}=state.stroke;
      const [x,z]=points.at(-1), [u,v]=state.cursor;
      if(Math.hypot(u-x,v-z)>=(end?1:Math.max(4,radius*.14))){
        // Thin very long drags rather than silently dropping the end.
        if(points.length>=PER_STROKE) state.stroke.points=points.filter((_,i)=>!(i%2));
        state.stroke.points.push(state.cursor);
      }
    }
    render();
  }
  function finish() {
    pointer=null;
    const stroke=state.stroke;
    state.stroke=null;
    if(stroke) change([...strokes,stroke],stroke.points.at(-1));
    else {state.start=state.cursor; chart.drawBase(null,state.start); cancel(); save();}
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0 || pointer!==null || !e.isPrimary) return;
    e.preventDefault(); canvas.focus({preventScroll:true});
    begin(chart.point(e),e.pointerId);
    if(pointer!==null) canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(pointer===e.pointerId || pointer===null && e.isPrimary) move(chart.point(e));
  };
  canvas.onpointerup=e=>{
    if(pointer!==e.pointerId) return;
    move(chart.point(e),true); finish();
    if(e.pointerType==='touch') {state.cursor=null; render();}
  };
  canvas.onpointerleave=()=>{if(pointer===null){state.cursor=null; render();}};
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(pointer===e.pointerId) cancel();};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onfocus=()=>{state.cursor??=state.start; render();};
  canvas.onblur=()=>{if(pointer==='keys') cancel();};
  panel.oncancel=e=>{e.preventDefault(); cancel();};
  panel.onkeydown=e=>{
    if(e.ctrlKey || e.metaKey) {
      if(e.code==='KeyZ' || e.code==='KeyY'){
        e.preventDefault(); history(e.shiftKey || e.code==='KeyY');
      }
      return;
    }
    if(e.key==='Escape') {e.preventDefault(); cancel();return;}
    if(e.target!==canvas || e.altKey || pointer!==null && pointer!=='keys') return;
    const arrow={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(arrow) {
      e.preventDefault();
      const d=e.shiftKey?40:8;
      move(bound(chart.shift(state.cursor??state.start,arrow[0]*d,arrow[1]*d)));
    }
    if(e.code==='Space' || e.code==='Enter') {
      e.preventDefault();
      if(!e.repeat && !pointer) begin(state.cursor??state.start,'keys');
    }
  };
  canvas.onkeyup=e=>{
    if(pointer==='keys' && (e.code==='Space' || e.code==='Enter')) finish();
  };
  addEventListener('blur',cancel);
  new ResizeObserver(()=>{chart.drawBase(null,state.start); cancel();}).observe(canvas);
  message(); redraw();
}
