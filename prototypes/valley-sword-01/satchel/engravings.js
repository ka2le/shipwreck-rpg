// One sheet carries everything that is painted or engraved on the treasures: a dial, two portraits, a blue
// and white sea, the relief of a coin. One picture holds the colour and another of the same layout the height.
import { CanvasTexture, SRGBColorSpace } from 'three';

const {PI,sin,cos}=Math, TAU=2*PI, GRID=4;
// Where each engraving lies on the sheet: column, row, columns wide, rows high.
const CELLS={
  blank:[0,0,1,1], coin:[1,0,1,1], compass:[2,0,1,1], filigree:[3,0,1,1],
  china:[0,1,2,1], sitter:[2,1,1,1], scratched:[3,1,1,1],
  band:[0,2,2,1], stars:[2,2,1,1], label:[3,2,1,1],
  leather:[0,3,1,1], stone:[1,3,1,1], coral:[2,3,1,1], crest:[3,3,1,1]
};

// s and t run from 0 to 1 across the named engraving, t upward.
export function spot(name,s,t) {
  const [x,y,w,h]=CELLS[name];
  return [(x+.02+s*(w-.04))/GRID,1-(y+.02+(1-t)*(h-.04))/GRID];
}

function hull(c,x,y,s) {
  c.beginPath();
  c.moveTo(x-.5*s,y); c.quadraticCurveTo(x-.42*s,y+.24*s,x-.24*s,y+.25*s);
  c.lineTo(x+.24*s,y+.25*s); c.quadraticCurveTo(x+.44*s,y+.2*s,x+.56*s,y-.08*s);
  c.lineTo(x+.36*s,y); c.closePath(); c.fill();
  for(const [m,h] of [[-.22,.66],[.12,.8]]) {
    c.fillRect(x+m*s-.012*s,y-h*s,.028*s,h*s);
    for(const [k,w] of [[.12,.13],[.4,.17]]) {
      c.beginPath();
      c.moveTo(x+(m-w*.92)*s,y-(h-k)*s); c.lineTo(x+(m+w*.92)*s,y-(h-k)*s);
      c.quadraticCurveTo(x+(m+w*1.5)*s,y-(h-k-.13)*s,x+(m+w)*s,y-(h-k-.24)*s);
      c.quadraticCurveTo(x+m*s,y-(h-k-.18)*s,x+(m-w)*s,y-(h-k-.24)*s);
      c.closePath(); c.fill();
    }
  }
}

function swirl(c,x,y,r,turns=2.3,flip=1) {
  c.beginPath();
  for(let i=0;i<=46;i++) {
    const a=i/46*TAU*turns, k=r*(1-i/49);
    c[i ? 'lineTo' : 'moveTo'](x+flip*k*cos(a),y+k*sin(a));
  }
  c.stroke();
}

function ticks(c,r,long,count,every=1) {
  for(let i=0;i<count;i++) {
    const a=i/count*TAU, l=i%every ? long*.52 : long;
    c.beginPath(); c.moveTo(r*cos(a),r*sin(a)); c.lineTo((r-l)*cos(a),(r-l)*sin(a)); c.stroke();
  }
}

function profile(c) {
  c.beginPath();
  c.moveTo(-.5,.86); c.quadraticCurveTo(-.46,.52,-.13,.44); c.lineTo(-.1,.24);
  c.quadraticCurveTo(-.42,.1,-.4,-.24); c.quadraticCurveTo(-.36,-.62,.06,-.62);
  c.quadraticCurveTo(.36,-.6,.36,-.3); c.lineTo(.35,-.2); c.lineTo(.47,-.03); c.lineTo(.36,.02);
  c.lineTo(.38,.1); c.lineTo(.33,.14); c.lineTo(.35,.2); c.quadraticCurveTo(.3,.32,.12,.3);
  c.lineTo(.14,.44); c.quadraticCurveTo(.46,.52,.52,.86); c.closePath(); c.fill();
  c.beginPath(); c.arc(-.36,-.36,.2,0,TAU); c.fill(); // hair, gathered behind
}

export function engravings(size=1024) {
  const [ink,relief]=[0,1].map(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    return canvas.getContext('2d');
  });
  ink.fillStyle='#fff'; ink.fillRect(0,0,size,size);
  relief.fillStyle='#808080'; relief.fillRect(0,0,size,size);
  // Drawn from -1 to 1 across the height of the engraving, y down.
  function on(name,paint) {
    const [x,y,w,h]=CELLS[name], k=size/GRID;
    for(const c of [ink,relief]) {
      c.save();
      c.beginPath(); c.rect(x*k,y*k,w*k,h*k); c.clip();
      c.translate((x+w/2)*k,(y+h/2)*k); c.scale(k/2*.96,k/2*.96);
      c.lineCap=c.lineJoin='round'; c.textAlign='center'; c.textBaseline='middle';
    }
    paint(ink,relief);
    ink.restore(); relief.restore();
  }
  let seed=7;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const speckle=(c,n,r,colours,w=1)=>{ for(let i=0;i<n;i++) {
    c.fillStyle=colours[Math.floor(random()*colours.length)];
    c.beginPath(); c.ellipse(w*(random()*2-1),random()*2-1,r*(.4+random()),r*(.4+random()),random()*PI,0,TAU); c.fill();
  } };

  on('coin',(c,b)=>{
    b.fillStyle='#fff'; b.strokeStyle='#fff';
    hull(b,-.02,.27,.92);
    b.lineWidth=.045;
    for(let i=0;i<4;i++) { b.beginPath(); b.arc(-.42+.28*i,.5,.13,PI*1.12,PI*1.88); b.stroke(); }
    for(let i=0;i<34;i++) { const a=i/34*TAU; b.beginPath(); b.arc(.77*cos(a),.77*sin(a),.031,0,TAU); b.fill(); }
    // Rubbed bright on top, dark where fingers never reach.
    c.globalAlpha=.34; c.fillStyle='#5b2c05'; c.beginPath(); c.arc(0,0,.8,0,TAU); c.arc(0,0,.7,0,TAU,true); c.fill();
    c.fillRect(-.6,.42,1.2,.13);
  });
  on('crest',(c,b)=>{
    b.fillStyle='#fff'; b.rotate(PI); hull(b,0,.24,.9);
    c.globalAlpha=.4; c.fillStyle='#2a0503'; c.rotate(PI); hull(c,0,.24,.9);
  });
  on('compass',(c,b)=>{
    c.fillStyle='#f3e6c4'; c.fillRect(-1.1,-1.1,2.2,2.2);
    c.strokeStyle='#5b3a1b'; c.lineWidth=.022; ticks(c,.93,.13,72,6);
    c.lineWidth=.016; for(const r of [.95,.77,.3]) { c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); }
    for(const [length,width,turn] of [[.42,.1,PI/4],[.62,.12,0]]) for(let i=0;i<4;i++) for(const side of [-1,1]) {
      c.save(); c.rotate(turn+i*PI/2);
      c.fillStyle=side<0 ? (turn ? '#b08a4d' : '#17394a') : (turn ? '#e8d5a6' : '#8db1b0');
      c.beginPath(); c.moveTo(0,-length); c.lineTo(side*width,-width); c.lineTo(0,0); c.closePath(); c.fill();
      c.restore();
    }
    c.fillStyle='#8f2a17'; c.font='700 .2px Georgia,serif';
    // The canvas has no fonts this small, so letters are drawn large and shrunk.
    for(const [letter,x,y] of [['N',0,-.71],['E',.71,0],['S',0,.71],['W',-.71,0]]) {
      c.save(); c.translate(x,y); c.scale(.01,.01); c.font='700 21px Georgia,serif'; c.lineWidth=7; c.strokeStyle='#f3e6c4'; c.strokeText(letter,0,1); c.fillText(letter,0,1); c.restore();
    }
    b.strokeStyle='#fff'; b.lineWidth=.03; b.beginPath(); b.arc(0,0,.95,0,TAU); b.stroke();
  });
  on('filigree',(c,b)=>{
    b.strokeStyle='#fff'; b.lineWidth=.05;
    for(let i=0;i<8;i++) { b.save(); b.rotate(i*TAU/8); swirl(b,.62,-.13,.17,1.6); swirl(b,.62,.13,.17,1.6,-1); b.beginPath(); b.moveTo(.18,0); b.quadraticCurveTo(.4,.1,.86,0); b.stroke(); b.restore(); }
    c.globalAlpha=.3; c.fillStyle='#3d1f06'; c.beginPath(); c.arc(0,0,.95,0,TAU); c.fill();
    c.globalAlpha=1; c.strokeStyle='#fff'; c.lineWidth=.06;
    for(let i=0;i<8;i++) { c.save(); c.rotate(i*TAU/8); swirl(c,.62,-.13,.17,1.6); swirl(c,.62,.13,.17,1.6,-1); c.restore(); }
  });
  on('china',c=>{ // twice as wide as high, and it joins at the ends
    c.strokeStyle=c.fillStyle='#24489c'; c.lineWidth=.035;
    for(const y of [-.93,-.84,.9]) { c.beginPath(); c.moveTo(-2.1,y); c.lineTo(2.1,y); c.stroke(); }
    for(let i=0;i<18;i++) { c.beginPath(); c.arc(-2+i*4/17.99,-.735,.075,0,PI); c.stroke(); }
    c.lineWidth=.03;
    for(let row=0;row<3;row++) for(let i=-1;i<18;i++) { c.beginPath(); c.arc(-2+(i+(row%2)/2)*.25,.62+row*.12,.115,PI*1.05,PI*1.95); c.stroke(); }
    hull(c,-1,.38,.8); hull(c,1.18,.44,.56);
    c.lineWidth=.045; swirl(c,.2,-.22,.38,3.1); // a whirlpool where the sun should be
    c.lineWidth=.03; for(const [x,y] of [[-1.72,-.36],[-.42,-.46],[.86,-.4],[1.7,-.3]]) { c.beginPath(); c.arc(x,y,.1,PI,0); c.arc(x+.15,y,.07,PI,0); c.moveTo(x-.16,y); c.lineTo(x+.3,y); c.stroke(); }
    c.globalAlpha=.16; c.fillRect(-2.1,.5,4.2,.4);
  });
  for(const name of ['sitter','scratched']) on(name,(c,b)=>{
    c.fillStyle='#f0e2c3'; c.fillRect(-1.1,-1.1,2.2,2.2);
    c.strokeStyle='#8c6a3a'; c.lineWidth=.03; c.beginPath(); c.ellipse(0,0,.86,.9,0,0,TAU); c.stroke();
    c.fillStyle='#221a1a'; if(name==='scratched') c.scale(-1,1);
    profile(c);
    if(name==='sitter') return;
    for(let i=0;i<13;i++) {
      const x=random()*1.1-.55,y=random()*1.1-.72,l=.3+random()*.4,a=.7+random()*.7;
      for(const [q,colour] of [[c,'#d9c69d'],[b,'#101010']]) {
        q.strokeStyle=colour; q.lineWidth=.035; q.beginPath(); q.moveTo(x-l*cos(a),y-l*sin(a)*.6); q.lineTo(x+l*cos(a),y+l*sin(a)*.6); q.stroke();
      }
    }
  });
  on('band',(c,b)=>{
    b.strokeStyle='#fff'; b.lineWidth=.1;
    for(let i=0;i<9;i++) swirl(b,-1.82+i*.455,.02,.27,1.9);
    for(const y of [-.62,.62]) { b.beginPath(); b.moveTo(-2.1,y); b.lineTo(2.1,y); b.stroke(); }
    c.globalAlpha=.42; c.fillStyle='#2f3a22'; c.fillRect(-2.1,-.6,4.2,1.2);
    c.globalAlpha=1; c.strokeStyle='#fff'; c.lineWidth=.1; for(let i=0;i<9;i++) swirl(c,-1.82+i*.455,.02,.27,1.9);
  });
  on('stars',(c,b)=>{
    for(const [q,colour] of [[c,'#6d4310'],[b,'#000']]) {
      q.strokeStyle=q.fillStyle=colour; q.lineWidth=.02;
      ticks(q,.95,.12,72,6);
      for(const r of [.96,.82,.8]) { q.beginPath(); q.arc(0,0,r,0,TAU); q.stroke(); }
      q.save(); q.beginPath(); q.arc(0,0,.8,0,TAU); q.clip();
      for(let i=0;i<7;i++) { q.beginPath(); q.arc(0,-.9+i*.13,.32+i*.21,0,TAU); q.stroke(); }
      for(let i=-3;i<=3;i++) { q.beginPath(); q.arc(i*.9,1.5,1.62,0,TAU); q.stroke(); }
      q.restore();
    }
  });
  on('label',(c,b)=>{
    c.fillStyle='#ecd9ae'; c.fillRect(-1.1,-1.1,2.2,2.2);
    c.globalAlpha=.25; speckle(c,60,.09,['#a8804a','#fff3d2']); c.globalAlpha=1;
    c.fillStyle='#a3201c'; c.beginPath(); c.moveTo(0,.62); c.bezierCurveTo(-.95,0,-.62,-.72,0,-.28); c.bezierCurveTo(.62,-.72,.95,0,0,.62); c.fill();
    c.strokeStyle='#7b5a2c'; c.lineWidth=.04; c.strokeRect(-.88,-.88,1.76,1.76);
    b.globalAlpha=.4; speckle(b,40,.1,['#5a5a5a','#a5a5a5']);
  });
  on('leather',(c,b)=>{ b.globalAlpha=.65; speckle(b,420,.06,['#4d4d4d','#b5b5b5','#6b6b6b']); c.globalAlpha=.3; speckle(c,90,.16,['#1f0c04','#e7b27c']); });
  on('stone',(c,b)=>{ c.globalAlpha=.3; speckle(c,150,.16,['#08130f','#9fd0b4','#3f6d58']); b.globalAlpha=.4; speckle(b,220,.06,['#3f3f3f','#b0b0b0']); });
  on('coral',(c,b)=>{ b.globalAlpha=.8; speckle(b,360,.036,['#262626','#3b3b3b']); c.globalAlpha=.3; speckle(c,240,.05,['#5a0a04','#ffb59c']); });

  const [map,bump]=[ink,relief].map(c=>{ const t=new CanvasTexture(c.canvas); t.anisotropy=4; return t; });
  map.colorSpace=SRGBColorSpace;
  return {map,bump};
}
