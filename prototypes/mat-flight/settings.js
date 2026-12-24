import { levels, presets, waitsForPilot } from './flight.js';

const byId=id=>document.getElementById(id);
const storage='shipwreck.mat-flight.controls';

export function setupSettings(onChange) {
  const settings=byId('settings'), sound=byId('sound');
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
  sound.checked=config.sound;
  sound.oninput=()=>{ config.sound=sound.checked; adjust(); };

  const picker=byId('levels');
  for(const level of levels) {
    const button=document.createElement('button'), count=document.createElement('span');
    count.append(level.turns.length,byId('stars').querySelector('svg').cloneNode(true));
    button.append(level.name,count);
    button.setAttribute('aria-label',level.name+', '+level.turns.length+' stars');
    button.value=level.id;
    button.onclick=()=>{
      if(config.level===level.id) return;
      config.level=level.id;
      adjust(true);
    };
    picker.append(button);
  }
  for(const choice of choices) choice.onclick=()=>{ Object.assign(config,presets[choice.value]); adjust(); };
  const modes=[['steering','hidden'],['miss','crashes']];
  for(const [id,key] of modes) {
    for(const choice of byId(id).children) choice.onclick=()=>{ config[key]=choice.value===key; adjust(); };
  }

  function adjust(changedLevel=false,save=true) {
    const waits=waitsForPilot(config);
    for(const input of ranges) {
      const n=config[input.id];
      input.value=n;
      const value=input.id==='speed' ? n+' m/s' : input.id==='fails' ? String(n) :
        input.id==='grace' && waits ? 'Wait for me' : n+' s';
      input.setAttribute('aria-valuetext',value);
      settings.querySelector('output[for="'+input.id+'"]').value=value;
    }
    for(const choice of choices) {
      const preset=presets[choice.value];
      choice.setAttribute('aria-pressed',String(Object.keys(preset).every(key=>preset[key]===config[key])));
    }
    for(const button of picker.children) button.setAttribute('aria-pressed',String(config.level===button.value));
    for(const [id,key] of modes) {
      for(const choice of byId(id).children) choice.setAttribute('aria-pressed',String(config[key]===(choice.value===key)));
    }
    byId('steering-help').textContent=config.hidden
      ? 'Tap an edge to steer. Leave time to turn back!'
      : 'Tap anywhere on the side with the arrow, or use the arrow keys.';
    byId('allowance').hidden=!config.crashes;
    byId('miss-help').textContent=config.crashes
      ? (config.fails ? 'Each heart saves you from one crash.'
                      : 'The first crash ends the flight.')
      : 'Miss a turn? Try it again as often as you like.';
    byId('help').textContent=waits ? 'The mat waits until you tap.' :
      (config.duration+config.grace)+' s '+(config.hidden ? 'or more to steer into each ring.' : 'to follow each arrow.');
    if(save) {
      try { localStorage.setItem(storage,JSON.stringify(config)); } catch {}
      onChange(changedLevel);
    }
  }
  adjust(false,false);
  return config;
}
