// The menu can change course while the service worker is installing. Only
// compressed files go into storage. The renderer builds a course on demand.
export function offlinePlay(status,config) {
  const report=text=>{ status.textContent=text; status.hidden=false; };
  const workers=navigator.serviceWorker;
  if(!workers) {
    report('Offline play is unavailable in this browser.');
    return;
  }
  const saving=()=>report('Saving courses for offline play…');
  const failed=error=>{
    if(error) console.warn('Flying Mat offline',error);
    report(navigator.onLine ? 'Courses couldn’t be saved. Reload to try again.' : 'Reconnect to finish saving courses.');
  };
  let registration;
  const prefer=()=>{
    const worker=registration?.installing ?? registration?.waiting;
    worker?.postMessage({type:'prefer',level:config.level,entry:import.meta.url});
  };
  const check=()=>workers.controller?.postMessage({type:'offline-check',level:config.level});
  workers.addEventListener('message',({source,data})=>{
    if(source!==workers.controller || data?.type!=='offline') return;
    if(data.ready) report('All courses ready offline.');
    else failed(data.error);
  });
  workers.addEventListener('controllerchange',check);
  function installing() {
    const worker=registration.installing;
    prefer();
    if(!worker) return;
    worker.addEventListener('statechange',()=>{
      if(worker.state==='redundant' && !workers.controller) failed();
    });
  }
  async function connect() {
    try {
      saving();
      if(workers.controller) {
        check();
        if(!navigator.onLine) return;
      }
      const current=await workers.register('./sw.js',{scope:'./',updateViaCache:'none'});
      if(registration!==current) {
        registration=current;
        registration.addEventListener('updatefound',installing);
        installing();
      }
    } catch(error) {
      if(!workers.controller) failed(error);
    }
  }
  addEventListener('online',connect);
  connect();
  return prefer;
}
