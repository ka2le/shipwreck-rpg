import { WebGLRenderer } from 'three';
import { defaultQuality, EXTRA_HIGH, qualities } from '../shared/walk.js';

export function gpuName(gl) {
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'Unknown';
}

// Only the walks with a separate edge pass need to choose detail before requesting MSAA.
function probeQuality() {
  try {
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl) return 'low';
    const name=gpuName(gl);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return defaultQuality(false,name);
  } catch {
    // A blocked probe must not prevent a request on the actual canvas.
    return 'low';
  }
}

class WebGLUnavailable extends Error {}

// Three checks whether the browser defaults work after a rejected request, but throws
// even if they do. Negotiate on the game canvas first and give Three the working context.
export function openWalkContext(canvas,antialias) {
  const attempts=[
    {powerPreference:'high-performance',antialias},
    undefined, // Browser defaults, including no multisampling.
    {powerPreference:'low-power',antialias:false},
    {powerPreference:'default',antialias:false,alpha:false}
  ];
  const messages=new Set();
  function record(event) {
    if(event.statusMessage) messages.add(event.statusMessage);
  }
  canvas.addEventListener('webglcontextcreationerror',record);
  try {
    for(const options of attempts) {
      try {
        const context=canvas.getContext('webgl2',options);
        if(context) return {context,recovered:options!==attempts[0]};
      } catch(error) {
        messages.add(String(error));
      }
    }
  } finally {
    canvas.removeEventListener('webglcontextcreationerror',record);
  }
  throw new WebGLUnavailable([
    'Could not create a WebGL 2 context.',
    'Tried high-performance'+(antialias?' with antialiasing':'')+', browser defaults, low-power and an opaque canvas.',
    ...messages
  ].join('\n'));
}

export function createWalkRenderer(canvas,quality,{touch,requested,edgePass=false}) {
  const extraHigh=quality.value===EXTRA_HIGH;
  const automatic=!extraHigh && !qualities.includes(requested);
  if(automatic && edgePass && !touch) quality.value=probeQuality();
  const antialias=!touch && (edgePass ? extraHigh || quality.value==='high' : quality.value!=='phone');
  const {context,recovered}=openWalkContext(canvas,antialias);
  if(automatic) {
    if(recovered) quality.value='phone'; // Just for this visit. Leave saved settings alone.
    else if(!edgePass) quality.value=defaultQuality(touch,gpuName(context));
  }
  const renderer=new WebGLRenderer({canvas,context});
  renderer.setClearAlpha(1); // Match Three's opaque clear when supplying a context ourselves.
  return renderer;
}

export function showWalkError(error,model=error?.model) {
  const panel=document.getElementById('error');
  const unavailable=error instanceof WebGLUnavailable;
  const simplify=panel.querySelector('#simplify');
  simplify.hidden=unavailable || !!model || document.getElementById('quality').value==='phone';
  let message='The scene could not be drawn. '+(simplify.hidden?'Retry to restart.':'Retry or use light detail.');
  if(model) message='The '+model+' could not load. Check your connection and retry.';
  if(unavailable) {
    message='WebGL 2 couldn’t start. Close other 3D tabs and retry. If graphics acceleration is off in your browser settings, turn it on and restart the browser. You can also try another browser.';
  }
  panel.querySelector('p').textContent=message;
  panel.querySelector('pre').textContent=unavailable ? error.message+'\n'+navigator.userAgent : String(error);
  const details=panel.querySelector('details');
  details.ontoggle=()=>{ if(details.open) details.scrollIntoView({block:'nearest'}); };
  for(const control of document.querySelectorAll('#actions,#hostility,#compare')) control.hidden=true;
  panel.closest('main').classList.add('failed');
  panel.hidden=false;
  if(document.activeElement===document.body) panel.querySelector('#retry').focus({preventScroll:true});
}
