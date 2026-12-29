import { Vector3 } from 'three';
import { turn } from '../../../shared/walk.js';
import { gauge, medal } from './fittings.js';
import './sword.css';

// Keep the ordinary Grove drag and pointer-lock paths. On touch the thumb
// swinging the sword can also aim without lifting, leaving the other to walk.
// Where the walker can jump, Space does that and E swings the sword.
export function attackControls({canvas, player, active, jump}, button) {
  const cut = jump ? 'KeyE' : 'Space';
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
    if (!active() || e.code !== 'Space' && e.code !== cut || e.altKey || e.ctrlKey || e.metaKey ||
        (e.target !== button && e.target.closest?.(jump ? 'input,select,dialog' : 'button,input,select,dialog'))) return;
    e.preventDefault();
    if (e.repeat || player.debugFlight && jump) return;
    if (e.code === cut) press('key'); else jump();
  });
  addEventListener('keyup', e => {
    if (e.code === cut) sources.delete('key');
    // A button that still has the focus would take the key for a click.
    else if (jump && e.code === 'Space' && active()) e.preventDefault();
  });
  return {
    clear() { pressed = false; sources.clear(); touch = null; },
    get held() { return sources.size > 0; },
    readPress() { const hit = pressed; pressed = false; return hit; }
  };
}

// The heart-stone and its trough of blood. Losses drop at once and leave a pale
// trail behind them. What a potion gives back rises into place.
export function healthGauge(host) {
  host.classList.add('health');
  host.setAttribute('role', 'meter');
  host.setAttribute('aria-label', 'Health');
  host.setAttribute('aria-valuemin', 0);
  host.innerHTML = gauge() + '<strong aria-hidden="true"></strong>';
  const number = host.querySelector('strong');
  const [ghost, fill, more] = ['.ghost', '.fill', '.more'].map(part => host.querySelector(part));
  let full, trail, last, own;
  function stretch(part, k) {
    part.style.transform = 'translateX(' + (100 * (k - 1)).toFixed(2) + '%)';
  }
  return {
    reset() { full = trail = last = own = undefined; },
    // Nothing to mend. The heart says so itself.
    beat() { host.classList.remove('beat'); void host.offsetWidth; host.classList.add('beat'); },
    update(dt, {hp, maxHp}) {
      const h = hp / maxHp, n = Math.ceil(hp);
      // What the Spring emerald adds to a hundred is green and goes first.
      const resized = own !== maxHp;
      if (resized) {
        own = maxHp;
        // A preset can change the size of the vessel without changing the
        // amount of blood in it. Repaint the meter even at identical HP.
        host.setAttribute('aria-valuemax', maxHp);
        full = trail = undefined;
        more.hidden = maxHp <= 100;
        more.style.left = 1e4 / maxHp + '%';
      }
      if (full === undefined) full = trail = h;
      if (last !== n || resized) {
        if (n > last) { host.classList.remove('healed'); void host.offsetWidth; host.classList.add('healed'); }
        last = n;
        number.textContent = n;
        host.setAttribute('aria-valuenow', n);
        host.classList.toggle('low', h > 0 && h < .3);
      } else if (full === h && trail === h) return;
      full = h < full ? h : Math.min(h, full + dt * (.12 + (h - full) * 4));
      trail = Math.max(full, trail - dt * .35);
      stretch(fill, full);
      stretch(ghost, trail);
      if (!more.hidden) stretch(more.firstChild, Math.max(0, full * maxHp - 100) / (maxHp - 100));
    }
  };
}

export function swordHud({player, targets, camera, fullWorld}) {
  const root = document.createElement('div');
  root.id = 'sword-hud';
  root.innerHTML = `
    <div class="wound"></div>
    <div class="direction"></div>
    <div class="reticle"><b></b><b></b><b></b><b></b></div>
    <div id="health"></div>
    <button id="swing" class="fitting" aria-label="Swing sword">${medal('sword')}</button>`;
  document.body.append(root);
  const el = query => root.querySelector(query);
  const wound = el('.wound'), direction = el('.direction'), cross = el('.reticle');
  const hp = el('#health'), health = healthGauge(hp);
  const point = new Vector3(), bars = new Map();
  let mark, red, incoming;

  function reset() {
    health.reset();
    mark = red = incoming = 0;
    for (const bar of bars.values()) bar.remove();
    bars.clear();
  }

  function struck(kill) {
    mark = kill ? 1.5 : 1;
    cross.classList.toggle('kill', kill);
  }

  // A fall has no side it came from.
  function hurt(angle, damage) {
    if (angle !== null) direction.style.transform = 'rotate(' + angle + 'rad)';
    incoming = angle === null ? 0 : 1;
    red = Math.min(1, .34 + damage / 30);
  }

  function showFoe(target) {
    const {x, y, z, hp, maxHp, radius, state, kind} = target;
    // Ice that melts shows by itself how far it has come.
    if (kind === 'ice' || hp <= 0 || hp === maxHp && state !== 'windup') return false;
    const d = Math.hypot(x - player.x, z - player.z) / (player.scale ?? 1);
    if (d > 11 || (!target.engaged && d > 5)) return false;
    // Above the shell/mantle, following the body through the leap.
    point.set(x, y + radius * (kind === 'rival' ? 1.9 : 1.3), z).project(camera);
    return point.z > 0 && point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
  }

  function update(dt, calm, attacking) {
    const h = player.hp / player.maxHp;
    // The single encounters put the gauge away between fights. In the Full
    // world wounds last, so it stays.
    hp.hidden = !fullWorld && h === 1 && calm > 2.2 && !attacking;
    health.update(dt, player);
    mark = Math.max(0, mark - 5 * dt);
    red = Math.max(0, red - 1.5 * dt);
    incoming = Math.max(0, incoming - 1.3 * dt);
    wound.style.opacity = Math.max(red, fullWorld ? (.26 - h) * .9 : (.34 - h) * 1.2);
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

  // The button shows what it swings.
  function arm(bare) {
    const button = el('#swing'), label = bare ? 'Punch' : 'Swing sword';
    if (button.getAttribute('aria-label') === label) return;
    button.setAttribute('aria-label', label);
    button.querySelector('.medal').outerHTML = medal(bare ? 'fist' : 'sword');
  }

  reset();
  return {root, button: el('#swing'), update, reset, struck, hurt, arm, refuse: health.beat};
}
