// The same approach, whether you walk in from the trail, start there
// directly or choose a destination in the travel study.
const locations = import.meta.glob('./*/place.js', {eager:true, import:'sites'});
export const sites = Object.values(locations).flat();
export const featureStart = id => sites.find(site => site.id === id)?.start;

// Keep the survey away from the little features until it reaches their
// edges. shape changes the probe in place, before drawing or planting.
const shapes = sites.filter(site => site.shape);
export function shapeGround(x,z,p,noise) {
  for (const site of shapes) {
    const r=site.shapeRadius, dx=x-site.x, dz=z-site.z;
    if (dx*dx+dz*dz<r*r) site.shape(x,z,p,noise);
  }
}
