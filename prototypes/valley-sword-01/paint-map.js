import {clamp, lerp, mulberry, smooth} from '../valley-01/util.js';
import {BRUSHES, paintDistricts} from './environment/valley/brushes.js';
import {PLACES} from './environment/valley/geography.js';
import {BRIDGE, CAVE} from './environment/valley/gorge.js';
import {INNER} from './environment/valley/land.js';

const {x:x0,z:z0,nx,nz,step}=INNER;
const colors=Object.fromEntries(Object.entries(BRUSHES).map(([id,b])=>
  [id,b.color.slice(1).match(/../g).map(s=>parseInt(s,16))]));
const landmarks=[
  [PLACES.hull,'Shipwreck'],[PLACES.nest,'Standing stones'],[PLACES.elder,'The Elder'],
  [PLACES.vents,'Hot springs'],[PLACES.bones,'Whale bones'],[PLACES.fall,'Falls'],
  [BRIDGE,'Log bridge'],[{x:364,z:-660},'Mineral pools'],[PLACES.lantern,'Stone arch'],
  [CAVE,'Cave'],[PLACES.hollow,'Ice pool']
];

// Keep the original survey separate from the draft. Only the small brush
// field changes as we paint. Walk rebuilds the full grades, banks and planting.
function relief(land) {
  const count=nx*nz;
  const ground=new Float32Array(count), water=new Float32Array(count), height=new Float32Array(count);
  const base=new Uint8ClampedArray(count*3), grain=new Float32Array(count);
  const shadeTrees=new Float32Array(count);
  for(let j=0,k=0;j<nz;j++) for(let i=0;i<nx;i++,k++){
    const x=x0+i*step,z=z0+j*step, p=land.probe(x,z);
    const {brush,cover,forest}=land.paint(x,z);
    shadeTrees[k]=forest;
    ground[k]=p.y;
    water[k]=Math.max(land.LAKE,p.level)-p.y;
    grain[k]=land.noise.n2(.18*x,.18*z)*.17+land.noise.n2(.033*x,.033*z)*.12;
    const rgb=colors[brush], ice=brush==='snow' ? .32 : .85;
    for(let n=0;n<3;n++) {
      const soil=lerp([112,139,73][n],[78,80,74][n],smooth(-42,65,p.y));
      base[k*3+n]=lerp(rgb ? lerp(soil,rgb[n],cover) : soil,[191,215,227][n],p.snow*ice);
    }
  }
  const tile=document.createElement('canvas');
  tile.width=nx; tile.height=nz;
  const ctx=tile.getContext('2d'), pixels=ctx.createImageData(nx,nz), rgba=pixels.data;
  const detail=document.createElement('canvas'), ink=detail.getContext('2d');
  detail.width=nx*3; detail.height=nz*3;
  return function shade(strokes) {
    const draft=strokes.length && paintDistricts(land.noise,INNER,strokes);
    const forest=shadeTrees.slice();
    for(let j=0,k=0;j<nz;j++) for(let i=0;i<nx;i++,k++){
      const mark=draft && draft(x0+i*step,z0+j*step);
      const lift=mark ? mark.lift*smooth(0,mark.lift<0 ? 4-mark.lift : 3,ground[k]-land.LAKE) : 0;
      height[k]=ground[k]+lift;
      const tint=mark && colors[mark.brush], depth=water[k];
      if(mark) forest[k]=forest[k]*(1-mark.cover)+mark.forest;
      for(let n=0;n<3;n++){
        let c=base[k*3+n];
        if(tint) c=lerp(c,tint[n],mark.cover);
        if(lift) c=lerp(c,(lift>0 ? colors.bluff : colors.ravine)[n],smooth(0,20,Math.abs(lift))*.56);
        if(depth>0) c=lerp([83,184,184][n],[14,63,92][n],smooth(0,6,depth));
        rgba[k*4+n]=c;
      }
    }
    // Hillshade, contour ink and a soft edge where the survey meets the peaks.
    for(let j=1,k=nx;j<nz-1;j++) for(let i=0;i<nx;i++,k++){
      const dx=(height[k+1]-height[k-1])/(2*step), dz=(height[k+nx]-height[k-nx])/(2*step);
      const light=(.77+dx*.7-dz*.36)/Math.hypot(1,dx,dz);
      const v=water[k]>0 ? 1+grain[k]*.4 : .53+.67*light+grain[k];
      for(let n=0;n<3;n++) rgba[k*4+n]=rgba[k*4+n]*v+(n===2?18:5);
      const edge=Math.min(i,nx-1-i,j,389-j);
      rgba[k*4+3]=255*smooth(0,33,edge)*(1-.48*smooth(72,134,height[k]));
    }
    ctx.putImageData(pixels,0,0);
    ink.globalCompositeOperation='copy';
    ink.drawImage(tile,0,0,detail.width,detail.height);
    ink.globalCompositeOperation='source-atop';
    // Stipple the canopy and interpolate contour crossings on the survey
    // grid. Keep the ink independent of screen size and orientation.
    const rand=mulberry(1411);
    ink.fillStyle='#0a251d61'; ink.strokeStyle='#152a314d'; ink.lineWidth=.85;
    ink.beginPath();
    for(let j=0;j<nz-1;j++) for(let i=0;i<nx-1;i++){
      const k=j*nx+i, x=(i+.5)*3, z=(j+.5)*3, y=height[k];
      if(water[k]>0) continue;
      if(y<90 && rand()<forest[k]*.75) {
        const r=rand()*2+.7;
        ink.fillRect(x+rand()*3-2,z+rand()*3-2,r,r);
      }
      const e=height[k+1], s=height[k+nx], level=Math.ceil(Math.min(y,e,s)/16)*16;
      if(level>Math.max(y,e,s)) continue;
      let first=true;
      function cross(a,b,u,v,du,dv) {
        if((a<level)===(b<level)) return;
        const t=(level-a)/(b-a);
        if(first) ink.moveTo(u+t*du,v+t*dv);
        else ink.lineTo(u+t*du,v+t*dv);
        first=false;
      }
      cross(y,e,x,z,3,0); cross(y,s,x,z,0,3);
      cross(e,height[k+nx+1],x+3,z,0,3); cross(s,height[k+nx+1],x,z+3,3,0);
    }
    ink.stroke();
    return detail;
  };
}

export function createChart(land,canvas) {
  const shade=relief(land), c=canvas.getContext('2d');
  const base=document.createElement('canvas'), b=base.getContext('2d');
  let w,h,dpr,wide,scale,tile;
  // Keep the entire walk visible. Follow the valley from left to right on
  // a wide display, from bottom to top on a phone held upright.
  const project=([x,z])=>wide ? [w/2-(z+720)*scale,h/2+x*scale] : [w/2+x*scale,h/2+(z+720)*scale];
  function point(e) {
    const box=canvas.getBoundingClientRect();
    const a=(e.clientX-box.left-w/2)/scale, d=(e.clientY-box.top-h/2)/scale;
    return [Math.round(wide?d:a),Math.round((wide?-a:d)-720)];
  }
  function shift([x,z],dx,dz) {
    return [x+(wide?dz:dx),z+(wide?-dx:dz)];
  }
  function drawBase(strokes,start) {
    if(strokes) tile=shade(strokes);
    w=canvas.clientWidth; h=canvas.clientHeight;
    wide=w>h; scale=Math.min((wide?w:h)/1550,(wide?h:w)/1260);
    dpr=Math.min(devicePixelRatio,2);
    base.width=canvas.width=w*dpr; base.height=canvas.height=h*dpr;
    b.scale(dpr,dpr);
    b.save();
    b.translate(w/2,h/2);
    if(wide) b.rotate(Math.PI/2);
    b.scale(scale,scale);
    b.drawImage(tile,x0-step/2,z0+720-step/2,nx*step,nz*step);
    b.restore();
    b.lineCap='round'; b.lineJoin='round';
    const line=(list,outline,color,weight,dash=[])=>{
      b.beginPath();
      for(const path of list) {
        const [p,...rest]=path.pts;
        b.moveTo(...project([p.x,p.z]));
        for(const q of rest) b.lineTo(...project([q.x,q.z]));
      }
      b.strokeStyle=outline; b.lineWidth=weight+1.6; b.stroke();
      b.strokeStyle=color; b.lineWidth=weight; b.setLineDash(dash); b.stroke(); b.setLineDash([]);
    };
    line(land.streams,'#124455bb','#75d2df',Math.max(1.4,scale*5));
    line(land.trails,'#392910ae','#ffe7af',clamp(scale*2.7,1.15,2.4),[4,3]);
    const font=clamp(scale*30,13,20);
    b.font='500 '+font+'px Georgia, serif';
    b.textAlign='center'; b.textBaseline='middle';
    b.lineWidth=3; b.fillStyle='#fffae5'; b.strokeStyle='#0b1c19d9';
    const [px,py]=project(start);
    const used=[[px,py-15,13]];
    for(const [p,name] of landmarks){
      const [x,y]=project([p.x,p.z]), half=b.measureText(name).width/2+5;
      const u=clamp(x,half,w-half);
      const v=[y-17,y+17].find(t=>t>font && t<h-font &&
        !used.some(([a,d,r])=>Math.abs(a-u)<r+half && Math.abs(d-t)<font+10));
      if(!v) continue;
      used.push([u,v,half]);
      b.strokeText(name,u,v); b.fillText(name,u,v);
      b.beginPath(); b.arc(x,y,2.5,0,Math.PI*2); b.stroke(); b.fill();
    }
    if(w>480 && h>380) {
      const x=w-18,y=h-22;
      b.font='13px system-ui'; b.textAlign='right';
      b.strokeText('100 m',x,y-14); b.fillText('100 m',x,y-14);
      b.beginPath(); b.moveTo(x,y-4); b.lineTo(x,y);
      b.lineTo(x-scale*100,y); b.lineTo(x-scale*100,y-4); b.stroke();
      b.strokeStyle='#fff4c9'; b.lineWidth=1.5; b.stroke();
    }
  }
  function draw({position,start,cursor,stroke,brush,radius,picking}){
    c.resetTransform(); c.clearRect(0,0,canvas.width,canvas.height); c.drawImage(base,0,0);
    c.scale(dpr,dpr);
    if(stroke) {
      c.beginPath();
      for(const p of stroke.points) c.lineTo(...project(p));
      const [x,y]=project(stroke.points.at(-1));
      c.lineTo(x+.01,y); c.lineWidth=2*stroke.radius*scale;
      c.lineJoin=c.lineCap='round'; c.strokeStyle=BRUSHES[stroke.brush].color+'cf'; c.stroke();
    }
    function marker(p,shape,fill) {
      c.save(); c.translate(...project(p));
      c.lineWidth=2; c.strokeStyle='#11231f'; c.fillStyle=fill;
      const path=new Path2D(shape);
      c.fill(path,'evenodd'); c.stroke(path); c.restore();
    }
    marker(position,'M-6 0 A6 6 0 1 1 6 0 A6 6 0 1 1 -6 0','#f4f6e8');
    const pin='M0 0 Q-10 -12 -10 -17 A10 10 0 1 1 10 -17 Q10 -12 0 0 M-3 -17 A3 3 0 1 0 3 -17 A3 3 0 1 0 -3 -17';
    if(!stroke) marker(picking && cursor ? cursor : start,pin,'#ffcf70');
    if(cursor && !picking) {
      const [x,y]=project(cursor);
      c.beginPath(); c.arc(x,y,radius*scale,0,Math.PI*2);
      c.fillStyle=BRUSHES[brush].color+'67'; c.fill();
      c.strokeStyle='#132323'; c.lineWidth=3.5; c.stroke();
      c.strokeStyle='#fff4c9'; c.lineWidth=1.6; c.stroke();
      c.fillStyle='#fff4c9'; c.fillRect(x-1.5,y-1.5,3,3);
    }
  }
  return {point,shift,drawBase,draw};
}
