import { trajectory, contact, discharge } from './stormglass/flight.js';
import { lightning } from './stormglass/lightning.js';

const recharge=8;
export function createStormglass({scene,camera,sound,impacts,reduced,damage,alert}) {
  const fx=lightning(scene,camera,reduced);
  const charge=document.getElementById('storm-charge'), key=charge.querySelector('span');
  const button=document.getElementById('storm');
  let cooldown=0,displayed=0,time=0,preview,impact,flight,hits=0;
  const shocked=new Set();

  function showCharge() {
    const seconds=Math.ceil(cooldown);
    if(seconds===displayed) return;
    displayed=seconds;
    const wait=seconds+'s';
    charge.classList.toggle('cooling',!!seconds);
    key.textContent=seconds?wait:'G';
    button.textContent=seconds?wait:'Storm';
    button.disabled=!!seconds;
    const label='Stormglass grenade'+(seconds?', ready in '+wait:'');
    for(const node of [button,charge]) node.setAttribute('aria-label',label);
  }
  function launch() {
    flight=trajectory(camera,impacts.trace);
    preview=null;
    cooldown=recharge;
    time=hits=0;
    showCharge();
    sound.launch();
  }
  function burst(hit,enemies) {
    impact=hit;
    flight=null;
    time=0;
    const links=discharge(hit,enemies,impacts.trace);
    hits=links.length;
    fx.ignite(hit,links);
    if(hit.material) impacts.hit(hit.point,hit.normal,hit.material);
    alert();
    for(const {enemy,amount} of links) {
      enemy.shock=enemy.role==='heavy'?.8:1.35;
      shocked.add(enemy);
      damage(enemy,amount);
    }
    sound.burst(hit.point);
  }
  function cancel() {
    if(preview) fx.clear();
    preview=null;
  }
  function reset() {
    preview=impact=flight=null;
    for(const enemy of shocked) enemy.shock=0;
    shocked.clear();
    time=cooldown=hits=0;
    fx.clear();
    showCharge();
  }
  function step(dt,input,enemies) {
    for(const enemy of shocked) {
      enemy.shock=Math.max(0,enemy.shock-dt);
      if(!enemy.shock) shocked.delete(enemy);
    }
    if(cooldown) {
      cooldown=Math.max(0,cooldown-dt);
      showCharge();
    }
    if(input.takeThrow() && !cooldown) launch();
    time+=dt;
    if(flight) {
      const hit=contact(flight,enemies,time-dt,time);
      if(!hit) return fx.flying(flight,time);
      burst(hit,enemies);
    }
    if(impact) {
      if(time<.55) return fx.flash(impact,time);
      impact=null;
      fx.clear();
    }
    if(cooldown || !input.priming) return cancel();
    // Keep the expensive terrain queries off the simulation substep rate.
    if(!preview || time-preview.time>.075) {
      const path=trajectory(camera,impacts.trace);
      preview={path,hit:contact(path,enemies,0,path.end),time};
    }
    fx.guide(preview.path,preview.hit,time);
  }
  function report() {
    return {cooldown,priming:!!preview,flying:!!flight,burst:!!impact,hits,
      target:(preview?.hit ?? impact)?.point.toArray()};
  }
  return {step,cancel,reset,report,dispose:fx.dispose};
}
