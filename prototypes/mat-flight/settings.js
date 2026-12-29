import { levels, presets, waitsForPilot } from './flight.js';
import { pacePictures } from './art/index.js';
import { picture } from './ui/drawings.js';

const byId=id=>document.getElementById(id);
const storage='shipwreck.mat-flight.controls';

// A custom speed or steering choice does not change the selected animal.
export const customized=config=>Object.entries(presets[config.mode]).some(([key,value])=>config[key]!==value);

// Old saves only recorded the sliders. Upgrade recognizable presets once,
// keeping custom timings, manual switches and the actual number of attempts.
const oldTimings={gentle:[7,4,4],breezy:[10,2.5,1],speedy:[14,1.5,.25],turbo:[22,.6,0]};
export function savedSettings(prefs) {
  const mode=Object.hasOwn(presets,prefs?.mode) ? prefs.mode : null;
  const old=!mode && Object.keys(oldTimings).find(id=>{
    const [speed,duration,grace]=oldTimings[id];
    return prefs?.speed===speed && prefs.duration===duration && prefs.grace===grace;
  });
  const config={
    ...presets[mode || old || 'gentle'],
    level:levels.find(level=>level.id===prefs?.level)?.id ?? levels[0].id,
    sound:prefs?.sound!==false,
  };
  if(!prefs) return config;
  if(!old) {
    for(const key of ['speed','duration','grace']) if(Number.isFinite(prefs[key])) config[key]=prefs[key];
  }
  if(!old || prefs.hidden || prefs.crashes || (prefs.fails??2)!==2) {
    for(const key of ['hidden','crashes']) if(typeof prefs[key]==='boolean') config[key]=prefs[key];
  }
  if(Number.isFinite(prefs.lives)) config.lives=prefs.lives;
  else if(Number.isFinite(prefs.fails)) config.lives=prefs.fails+1;
  return config;
}

export function setupSettings(onChange) {
  const settings=byId('settings');
  const ranges=[...settings.querySelectorAll('input[type=range]')];
  const choices=[...byId('presets').children];
  let prefs;
  try { prefs=JSON.parse(localStorage.getItem(storage)); } catch {}
  const config=savedSettings(prefs);
  // Let each slider clamp saved values to its supported range and step.
  for(const input of ranges) {
    const key=input.name || input.id;
    input.value=config[key];
    config[key]=input.valueAsNumber;
    input.oninput=()=>{ config[key]=input.valueAsNumber; adjust(); };
  }
  // Each switch and its setting. The arrows are saved the other way round.
  const switches=[['arrows','hidden',false],['crashes','crashes',true],['sound','sound',true]];
  for(const [id,key,on] of switches) byId(id).oninput=e=>{ config[key]=e.target.checked===on; adjust(); };

  // Only picking a preset resets manual edits. Changing the course, pausing
  // and replaying all keep them, including the sound switch.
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
    const waits=waitsForPilot(config);
    for(const input of ranges) {
      const key=input.name || input.id, n=config[key];
      input.value=n;
      const value=key==='speed' ? n+' m/s' : key==='lives' ? String(n) :
        key==='grace' && waits ? 'Wait for me' : n+' s';
      input.setAttribute('aria-valuetext',value);
      input.style.setProperty('--at',(n-input.min)/(input.max-input.min));
      settings.querySelector('output[for="'+input.id+'"]').value=value;
    }
    for(const choice of choices) choice.setAttribute('aria-pressed',String(choice.value===config.mode));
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
