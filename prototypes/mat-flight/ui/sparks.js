// Little diamonds in the same colours as the glitter around the mat.
const tints=['#ffe657','#ff95dc','#fffbd5','#4ffff0'];
const still=matchMedia('(prefers-reduced-motion: reduce)');
const layer=document.getElementById('sparks');
const {cos,sin,random,PI}=Math;

function bit(x,y,frames,timing,name='') {
  const el=document.createElement('i');
  el.className=name;
  el.style.left=x+'px';
  el.style.top=y+'px';
  layer.append(el);
  const done=()=>el.remove();
  el.animate(frames,timing).finished.then(done,done);
  return el;
}

export function sparks(x,y,reach=90,count=10) {
  if(still.matches) return;
  for(let i=0;i<count;i++) {
    const a=(i+random())/count*2*PI, far=reach*(.6+random()*.6), dx=cos(a)*far, dy=sin(a)*far, spin=random()*220;
    bit(x,y,[
      {transform:'scale(.3)'},
      {transform:'translate('+dx+'px,'+dy+'px) rotate('+spin+'deg)',offset:.6},
      {transform:'translate('+dx*1.12+'px,'+(dy+reach*.25)+'px) rotate('+spin*1.5+'deg) scale(0)'}
    ],{duration:520+random()*300,easing:'cubic-bezier(.2,.7,.4,1)'}).style.background=tints[i%tints.length];
  }
}

// Shows a finger that the glass felt it, wherever it landed.
export function ripple(x,y,quiet=false) {
  bit(x,y,[{transform:'scale(.25)',opacity:1},{transform:'scale(1)',opacity:0}],
    {duration:quiet?380:520,easing:'ease-out'},quiet?'ripple quiet':'ripple');
}
