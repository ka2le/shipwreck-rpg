import { levels, presets, waitsForPilot } from './flight.js';
import { pacePictures } from './art/index.js';
import { picture } from './ui/drawings.js';

const byId=id=>document.getElementById(id);
const storage='shipwreck.mat-flight.controls';

// Which preset the three numbers add up to, if any.
export const paceOf=config=>Object.keys(presets).find(id=>Object.entries(presets[id]).every(([key,n])=>config[key]===n));

export function setupSettings(onChange) {
  const settings=byId('settings');
  const ranges=[...settings.querySelectorAll('input[type=range]')];
  const choices=[...byId('presets').children];
  let prefs;
  try { prefs=JSON.parse(localStorage.getItem(storage)); } catch {}
  const config={
    ...presets.gentle, fails:2, hidden:prefs?.hidden===true, crashes:prefs?.crashes===true,
    level:levels.find(level=>level.id===prefs?.level)?.id ?? levels[0].id,
    sound:prefs?.sound!==false,
  };
  // Keep the original three sliders and sound setting from earlier flights.
  for(const input of ranges) {
    input.value=Number.isFinite(prefs?.[input.id]) ? prefs[input.id] : config[input.id];
    config[input.id]=input.valueAsNumber;
    input.oninput=()=>{ config[input.id]=input.valueAsNumber; adjust(); };
  }
  // Each switch and its setting. The arrows are saved the other way round.
  const switches=[['arrows','hidden',false],['crashes','crashes',true],['sound','sound',true]];
  for(const [id,key,on] of switches) byId(id).oninput=e=>{ config[key]=e.target.checked===on; adjust(); };

  // The same animals as on the choose screen, so a grown-up can tell which
  // of these numbers the child has picked.
  for(const choice of choices) {
    if(pacePictures[choice.value]) choice.prepend(picture(pacePictures[choice.value]));
    choice.onclick=()=>change('pace',choice.value);
  }

  function change(key,value) {
    if(key==='pace') Object.assign(config,presets[value]);
    else config[key]=value;
    adjust();
  }
  function adjust(save=true) {
    const waits=waitsForPilot(config), pace=paceOf(config);
    for(const input of ranges) {
      const n=config[input.id];
      input.value=n;
      const value=input.id==='speed' ? n+' m/s' : input.id==='fails' ? String(n) :
        input.id==='grace' && waits ? 'Wait for me' : n+' s';
      input.setAttribute('aria-valuetext',value);
      input.style.setProperty('--at',(n-input.min)/(input.max-input.min));
      settings.querySelector('output[for="'+input.id+'"]').value=value;
    }
    for(const choice of choices) choice.setAttribute('aria-pressed',String(choice.value===pace));
    for(const [id,key,on] of switches) byId(id).checked=config[key]===on;
    byId('steering').hidden=!config.hidden;
    byId('allowance').hidden=!config.crashes;
    if(save) {
      try { localStorage.setItem(storage,JSON.stringify(config)); } catch {}
      onChange();
    }
  }
  adjust(false);
  return {config,change};
}
