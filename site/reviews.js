import versions from './reviews.json';

export function addReviews(container) {
  // A preserved build is self-contained. Its archive links point back to the live site.
  const base = location.pathname.includes('/reviews/')?'../../':'./';
  for(const {slug,title} of versions){
    const link=document.createElement('a');
    link.href=base+'reviews/'+slug+'/';link.textContent=title;
    container.append(link);
  }
  if(base!=='./') {
    const current=document.createElement('a');
    current.href=base;current.textContent='Latest build';
    container.prepend(current);
  }
}
