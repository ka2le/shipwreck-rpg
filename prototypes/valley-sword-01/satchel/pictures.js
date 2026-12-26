const files=import.meta.glob('./pictures/*.webp',{eager:true,query:'?url',import:'default'});
export const picture=id=>files['./pictures/'+id+'.webp'];
// Fetched once the walk has begun, so a find is never a blank.
export function fetchPictures() {
  const fetchAll=()=>{ for(const url of Object.values(files)) new Image().src=url; };
  if(window.requestIdleCallback) requestIdleCallback(fetchAll,{timeout:6000});
  else setTimeout(fetchAll,2500);
}
