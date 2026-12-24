import { Vector3 } from 'three';
import { turn } from '../../../shared/walk.js';
import './sword.css';

// Keep the ordinary Grove drag and pointer-lock paths. On touch the thumb
// swinging the sword can also aim without lifting, leaving the other to walk.
export function attackControls({canvas, player, active}, button) {
  const sources = new Set();
  const speed = document.getElementById('speed');
  let touch = null, pressed = false;
  function press(id) {
    sources.add(id);
    pressed = true;
  }
  canvas.addEventListener('pointerdown', e => {
    if (active() && e.button === 0 && e.pointerType === 'mouse') press(e.pointerId);
  }, true);
  button.addEventListener('pointerdown', e => {
    if (!active() || e.button !== 0 || touch) return;
    e.preventDefault();
    touch = {id: e.pointerId, x: e.clientX, y: e.clientY};
    button.setPointerCapture(e.pointerId);
    press(e.pointerId);
  });
  button.addEventListener('pointermove', e => {
    if (!active() || touch?.id !== e.pointerId) return;
    const k = 3.1 / Math.min(innerHeight, innerWidth) * Number(speed.value);
    turn(player, (e.clientX - touch.x) * k, (e.clientY - touch.y) * k);
    touch.x = e.clientX; touch.y = e.clientY;
  });
  button.addEventListener('contextmenu', e => e.preventDefault());
  button.addEventListener('click', e => {
    if (active() && e.detail === 0) pressed = true;
  });
  function drop(e) {
    sources.delete(e.pointerId);
    if (touch?.id === e.pointerId) touch = null;
  }
  for (const event of ['pointerup', 'pointercancel']) addEventListener(event, drop, true);
  button.addEventListener('lostpointercapture', drop);
  addEventListener('keydown', e => {
    if (!active() || e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey ||
        (e.target !== button && e.target.closest?.('button,input,select,dialog'))) return;
    e.preventDefault();
    if (!e.repeat) press('space');
  });
  addEventListener('keyup', e => { if (e.code === 'Space') sources.delete('space'); });
  return {
    clear() { pressed = false; sources.clear(); touch = null; },
    get held() { return sources.size > 0; },
    read() { const hit = pressed || sources.size > 0; pressed = false; return hit; }
  };
}

export function swordHud({player, targets, camera}) {
  const root = document.createElement('div');
  root.id = 'sword-hud';
  root.innerHTML = `
    <div class="wound"></div>
    <div class="direction"></div>
    <div class="reticle"><b></b><b></b><b></b><b></b></div>
    <div id="health" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100">
      <strong></strong><div><i></i><i></i></div>
    </div>
    <button id="swing" class="glass" aria-label="Swing sword">Swing</button>`;
  document.body.append(root);
  const el = query => root.querySelector(query);
  const wound = el('.wound'), direction = el('.direction'), cross = el('.reticle');
  const hp = el('#health'), count = el('strong'), ghost = el('i'), fill = el('i + i');
  const point = new Vector3(), bars = new Map();
  let trail, mark, red, incoming;

  function reset() {
    trail = 1;
    mark = red = incoming = 0;
    for (const bar of bars.values()) bar.remove();
    bars.clear();
  }

  function struck(kill) {
    mark = kill ? 1.5 : 1;
    cross.classList.toggle('kill', kill);
  }

  function hurt(angle, damage) {
    direction.style.transform = 'rotate(' + angle + 'rad)';
    incoming = 1;
    red = Math.min(1, .34 + damage / 30);
  }

  function showFoe(target) {
    const {x, y, z, hp, maxHp, radius, state} = target;
    if (hp <= 0 || hp === maxHp && state !== 'windup') return false;
    const d = Math.hypot(x - player.x, z - player.z);
    if (d > 11 || (!target.engaged && d > 5)) return false;
    // Above the shell/mantle, following the body through the leap.
    point.set(x, y + radius * (target.kind === 'rival' ? 1.9 : 1.3), z).project(camera);
    return point.z > 0 && point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
  }

  function update(dt, calm, attacking) {
    const h = player.hp / player.maxHp;
    trail = Math.max(h, trail - dt * .35);
    const n = Math.ceil(player.hp);
    hp.hidden = h === 1 && calm > 2.2 && !attacking;
    if (hp.getAttribute('aria-valuenow') !== String(n)) {
      count.textContent = n;
      hp.setAttribute('aria-valuenow', n);
      hp.classList.toggle('low', h < .3);
    }
    fill.style.transform = 'scaleX(' + h + ')';
    ghost.style.transform = 'scaleX(' + trail + ')';
    mark = Math.max(0, mark - 5 * dt);
    red = Math.max(0, red - 1.5 * dt);
    incoming = Math.max(0, incoming - 1.3 * dt);
    wound.style.opacity = Math.max(red, (.34 - h) * 1.2);
    direction.style.opacity = incoming;
    cross.style.setProperty('--hit', Math.min(1, mark));
    // A region can unload while a wounded hunter still has a visible bar.
    // Follow the reusable rig and retire bars when it leaves the target list.
    for (const [target, bar] of bars) {
      if (targets.includes(target)) continue;
      bar.remove();
      bars.delete(target);
    }
    for (const target of targets) {
      let bar = bars.get(target);
      if (!showFoe(target)) {
        if (bar) bar.hidden = true;
        continue;
      }
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'foe';
        bar.append(document.createElement('i'));
        root.append(bar);
        bars.set(target, bar);
      }
      bar.hidden = false;
      bar.classList.toggle('warn', target.state === 'windup');
      const x = (1 + point.x) * innerWidth / 2, y = (1 - point.y) * innerHeight / 2;
      bar.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
      bar.firstChild.style.transform = 'scaleX(' + target.hp / target.maxHp + ')';
    }
  }

  reset();
  return {button: el('#swing'), update, reset, struck, hurt};
}
