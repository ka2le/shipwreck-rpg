// Keep the whole page together in fullscreen: canvas, buttons and dialogs.
// The browser can also leave on its own, so read its state every time.
export function setupFullscreen(button,status) {
  const display=matchMedia('(display-mode: fullscreen)');
  // Some installed apps fall back to standalone. Try once on the first
  // flight a person starts, leaving browser tabs and later exits alone.
  let expandOnLaunch=matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
  function sync() {
    const active=!!document.fullscreenElement;
    // The app window itself can't be left with document.exitFullscreen().
    button.hidden=display.matches && !active;
    button.textContent=active?'Exit fullscreen':'Fullscreen';
    button.disabled=!active && !document.fullscreenEnabled;
    status.textContent=!button.hidden && button.disabled?'Fullscreen is unavailable in this browser.':'';
  }
  async function toggle() {
    expandOnLaunch=false;
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      sync();
    } catch(error) {
      console.warn('Fullscreen',error);
      sync();
      status.textContent=document.fullscreenElement
        ? 'Try Esc to exit fullscreen.' : 'Fullscreen was blocked. Try again or keep flying here.';
    }
  }
  function launch() {
    if(!expandOnLaunch) return;
    expandOnLaunch=false;
    if(!display.matches && !document.fullscreenElement && document.fullscreenEnabled) toggle();
  }
  button.onclick=toggle;
  document.addEventListener('fullscreenchange',sync);
  display.addEventListener('change',sync);
  return {sync,toggle,launch};
}
