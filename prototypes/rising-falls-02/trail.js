import { createGrove as firstRide } from '../rising-falls-01/trail.js';
import { dressWater } from './water.js';
import { dressBanks } from './banks.js';

export async function createGrove(options) {
  const world=await firstRide(options);
  dressWater(options.scene);
  dressBanks(options.scene,world.land,options.quality,options.seed);
  return {...world,ready:restoreRide};
}

// The walker restores ground coordinates on detail changes. Keep the extra
// airborne phase with this study, separate from the first ride's return.
function restoreRide(reset,pose) {
  const key='shipwreck.rising-falls-02.ride';
  try {
    const data=JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if(data && data.x===pose().x && data.z===pose().z) Object.assign(pose(),data);
  } catch {}
  document.getElementById('quality').addEventListener('change',()=>{
    const {x,y,z,ride}=pose();
    if(ride) try { sessionStorage.setItem(key,JSON.stringify({x,y,z,ride})); } catch {}
  });
}
