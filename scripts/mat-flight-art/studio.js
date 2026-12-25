// Runs in the browser page: shares the work between the hands, develops the
// picture and packs it as WebP with a clear background.
import {rgb} from './clay.js';
import {buildTree,CHANNELS} from './trace.js';
import {toys} from './toys/index.js';

// The same lamps for every picture, seen from the camera: right, up, towards us.
const light={
  lamps:[
    {from:[-.42,.95,1],wide:19,power:6.4,color:[1,.95,.87]},     // big warm window
    {from:[.55,.15,1],wide:34,power:.75,color:[.93,.95,1]},       // cool fill on the faces
    {from:[.75,.75,-.85],wide:20,power:4.2,color:[1,.96,.94]},    // rims that lift it off the page
    {from:[-1,.35,-.7],wide:20,power:2.6,color:[.88,.92,1]},
  ],
  high:[.52,.60,.72], level:[.44,.44,.46], low:[.38,.34,.33],
};
const hands=Array.from({length:Math.max(2,navigator.hardwareConcurrency-2)},()=>new Worker(new URL('./worker.js',import.meta.url),{type:'module'}));
const ask=(hand,message)=>new Promise((done,fail)=>{ hand.onmessage=e=>done(e.data); hand.onerror=e=>fail(new Error(e.message+' '+e.filename+':'+e.lineno)); hand.postMessage(message); });
const shared=(Type,n)=>new Type(new SharedArrayBuffer(n*Type.BYTES_PER_ELEMENT));
const unit=v=>{ const s=Math.hypot(...v); return v.map(a=>a/s); };
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

function aim({turn=0,tilt=10,fov=24,look=[0,0,0],away=10}) {
  const a=turn*Math.PI/180, b=tilt*Math.PI/180, back=[-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
  const right=unit(cross([0,1,0],back)), up=cross(back,right), t=2*Math.tan(fov*Math.PI/360);
  return {back,right,up,at:look.map((v,i)=>v+back[i]*away),view:[0,0,t,t]};
}
// Moves and sizes the window so the toy just fills the picture.
function frame(cam,p,{width,height,margin=.03,room=[0,0,0,0],shift=[0,0]}) {
  let x0=9, x1=-9, y0=9, y1=-9;
  for(let i=0;i<p.length;i+=3) {
    const X=p[i]-cam.at[0], Y=p[i+1]-cam.at[1], Z=p[i+2]-cam.at[2], d=-(X*cam.back[0]+Y*cam.back[1]+Z*cam.back[2]);
    const x=(X*cam.right[0]+Y*cam.right[1]+Z*cam.right[2])/d, y=(X*cam.up[0]+Y*cam.up[1]+Z*cam.up[2])/d;
    x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y);
  }
  const w=x1-x0, h=y1-y0; x0-=w*room[0]; x1+=w*room[1]; y0-=h*room[2]; y1+=h*room[3];
  const s=Math.max((x1-x0)/width,(y1-y0)/height)/(1-2*margin);
  cam.view=[(x0+x1)/2-shift[0]*s*width,(y0+y1)/2-shift[1]*s*height,s*width,s*height];
}

export async function shoot(name,{scale=1,samples=64,coarse=1}={}) {
  const from=performance.now(), toy=await toys[name](), width=Math.round(toy.size[0]*scale), height=Math.round(toy.size[1]*scale);
  // Shape every solid, biggest first.
  const parts=toy.mesh ? [toy.mesh] : [];
  if(!toy.mesh) {
    const jobs=toy.solids.map((s,i)=>i).sort((a,b)=>weight(toy.solids[b])-weight(toy.solids[a]));
    await Promise.all(hands.map(async hand=>{
      for(let i;(i=jobs.shift())!==undefined;) parts[i]=(await ask(hand,{shape:{name,solid:i,coarse}})).mesh;
    }));
  }
  const verts=parts.reduce((a,m)=>a+m.p.length/3,0), tris=parts.reduce((a,m)=>a+m.i.length/3,0);
  const p=new Float32Array(verts*3), n=shared(Float32Array,verts*3), c=shared(Float32Array,verts*3), uv=shared(Float32Array,toy.mesh ? verts*2 : 2), all=new Uint32Array(tris*3), own=new Uint16Array(tris);
  let v=0, t=0;
  parts.forEach((m,s)=>{
    p.set(m.p,v*3); n.set(m.n,v*3); c.set(m.c,v*3); if(m.uv) uv.set(m.uv,v*2);
    for(let i=0;i<m.i.length;i++) all[t*3+i]=m.i[i]+v;
    if(m.owner) own.set(m.owner,t); else own.fill(s,t,t+m.i.length/3);
    v+=m.p.length/3; t+=m.i.length/3;
  });
  const shaped=performance.now(), {nodes,order}=buildTree(p,all);
  const index=shared(Uint32Array,tris*3), owner=shared(Uint16Array,tris), tri=shared(Float32Array,tris*9);
  order.forEach((f,i)=>{
    owner[i]=own[f];
    const [A,B,C]=[0,1,2].map(k=>{ index[i*3+k]=all[f*3+k]; return all[f*3+k]*3; });
    for(let j=0;j<3;j++) { tri[i*9+j]=p[A+j]; tri[i*9+3+j]=p[B+j]-p[A+j]; tri[i*9+6+j]=p[C+j]-p[A+j]; }
  });
  const camera=aim(toy.camera);
  if(toy.camera.window) { const [x,y,s]=toy.camera.window; camera.view=[x,y,s,s*height/width]; }
  else frame(camera,p,{width,height,...toy.camera});
  const solids=toy.solids.map(({rough=.42,shine=1,depth=0,glow=0,picture=false})=>({rough,shine,depth,glow,picture}));
  const floor=toy.floor && {y:0,color:rgb(0x2a1238),strength:.46,near:1.25,...toy.floor};
  const world={name,painted:!toy.mesh,nodes,tri,index,normal:n,color:c,uv,owner,solids,camera,floor,light:{...light,...toy.light},picture:toy.picture,width,height,samples};
  await Promise.all(hands.map(h=>ask(h,{world})));
  const ready=performance.now(), film=shared(Float32Array,width*height*CHANNELS), turn=shared(Int32Array,1);
  await Promise.all(hands.map(h=>ask(h,{film,turn,width,height})));
  const canvas=develop(settle(film,width,height),width,height,toy.exposure);
  if(toy.halo) halo(canvas,toy.halo);
  return {canvas,note:`${name} ${width}x${height}, ${tris} triangles, shaped ${(shaped-from|0)} ms, tree ${(ready-shaped|0)} ms, light ${(performance.now()-ready|0)} ms`};
}
const weight=s=>s.node.hi.reduce((a,v,i)=>a*Math.min(v-s.node.lo[i],9),1)/s.cell**2.4;

// Smooths grain in the light only: paint, outlines and shadow edges stay crisp.
function settle(film,width,height) {
  const n=width*height, clean=new Float32Array(n*4), paint=new Float32Array(n*3), face=new Float32Array(n*3);
  let from=new Float32Array(n*3), to=new Float32Array(n*3);
  for(let i=0;i<n;i++) {
    const k=i*CHANNELS, a=film[k+3]; clean[i*4+3]=a;
    if(a<1/512) continue;
    for(let c=0;c<3;c++) { paint[i*3+c]=film[k+4+c]/a; face[i*3+c]=film[k+7+c]/a; from[i*3+c]=film[k+c]/a/(paint[i*3+c]+.04); }
  }
  const kernel=[1/16,1/4,3/8,1/4,1/16];
  for(let pass=0;pass<4;pass++) {
    const hop=1<<pass, keep=1/(.30/(1+pass*.8));
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const i=y*width+x; if(clean[i*4+3]<1/512) continue;
      const lum=from[i*3]+from[i*3+1]+from[i*3+2]; let R=0, G=0, B=0, W=0;
      for(let v=-2;v<=2;v++) { const Y=y+v*hop; if(Y<0 || Y>=height) continue;
        for(let u=-2;u<=2;u++) { const X=x+u*hop; if(X<0 || X>=width) continue;
          const j=Y*width+X, a=clean[j*4+3]; if(a<1/512) continue;
          let e=0, f=0; for(let c=0;c<3;c++) { e+=(paint[i*3+c]-paint[j*3+c])**2; f+=(face[i*3+c]-face[j*3+c])**2; }
          const d=Math.abs(lum-from[j*3]-from[j*3+1]-from[j*3+2])/(lum+.1)*keep*2;
          const w=kernel[u+2]*kernel[v+2]*a*Math.exp(-e*160-f*14-d*d); W+=w; R+=from[j*3]*w; G+=from[j*3+1]*w; B+=from[j*3+2]*w;
        } }
      to[i*3]=R/W; to[i*3+1]=G/W; to[i*3+2]=B/W;
    }
    [from,to]=[to,from];
  }
  for(let i=0;i<n;i++) for(let c=0;c<3;c++) clean[i*4+c]=from[i*3+c]*(paint[i*3+c]+.04)*clean[i*4+3];
  return clean;
}

// Bright parts roll off softly and colours stay clean.
function develop(film,width,height,exposure=1.12) {
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  const x=canvas.getContext('2d'), image=x.createImageData(width,height), out=image.data;
  const roll=v=>v<.62 ? v : .62+.38*(1-Math.exp(-(v-.62)/.38));
  const tone=v=>{ v=roll(Math.max(v,0)*exposure); return 255*(v<=.0031308 ? v*12.92 : 1.055*v**(1/2.4)-.055); };
  for(let i=0;i<film.length;i+=4) {
    const a=film[i+3]; if(a<1/512) continue;
    let r=film[i]/a, g=film[i+1]/a, b=film[i+2]/a;
    const l=.3*r+.55*g+.15*b; r=l+(r-l)*1.1; g=l+(g-l)*1.1; b=l+(b-l)*1.1;
    out[i]=tone(r); out[i+1]=tone(g); out[i+2]=tone(b); out[i+3]=a*255;
  }
  x.putImageData(image,0,0);
  return canvas;
}
// A soft dark edge behind something pale, so it shows on snow as well as on grass.
function halo(canvas,{color,size,strength}) {
  const c=document.createElement('canvas'), x=c.getContext('2d'), {width,height}=canvas; c.width=width; c.height=height;
  const css='#'+color.toString(16).padStart(6,'0');
  x.shadowColor=css; x.shadowBlur=width*size*1.6; x.shadowOffsetX=width*2;
  for(let i=0;i<3;i++) x.drawImage(canvas,-width*2,width*size*.25);
  const y=canvas.getContext('2d'); y.globalCompositeOperation='destination-over'; y.globalAlpha=strength; y.drawImage(c,0,0);
}
// WebP mixes neighbouring pixels, also with the black that hides under clear
// ones, and that shows as dark dots along every outline. So the colours grow
// outwards first. Only a WebGL canvas keeps colour where nothing is opaque.
function bleed(canvas) {
  const {width,height}=canvas, image=canvas.getContext('2d').getImageData(0,0,width,height), d=image.data, n=width*height;
  const rgb=new Float32Array(n*3), sure=new Float32Array(n);
  for(let i=0;i<n;i++) { sure[i]=d[i*4+3]/255; for(let c=0;c<3;c++) rgb[i*3+c]=d[i*4+c]*sure[i]; }
  // Halve the picture again and again, then fill the gaps from the small ones.
  const levels=[{w:width,h:height,rgb,sure}];
  while(levels.at(-1).w>1 || levels.at(-1).h>1) {
    const a=levels.at(-1), w=Math.ceil(a.w/2), h=Math.ceil(a.h/2), b={w,h,rgb:new Float32Array(w*h*3),sure:new Float32Array(w*h)};
    for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++) { const i=y*a.w+x, j=(y>>1)*w+(x>>1); b.sure[j]+=a.sure[i]; for(let c=0;c<3;c++) b.rgb[j*3+c]+=a.rgb[i*3+c]; }
    for(let j=0;j<w*h;j++) if(b.sure[j]>1) { for(let c=0;c<3;c++) b.rgb[j*3+c]/=b.sure[j]; b.sure[j]=1; }
    levels.push(b);
  }
  for(let l=levels.length-2;l>=0;l--) {
    const a=levels[l], b=levels[l+1];
    for(let y=0;y<a.h;y++) for(let x=0;x<a.w;x++) { const i=y*a.w+x, j=(y>>1)*b.w+(x>>1), miss=1-a.sure[i]; if(miss>0) { for(let c=0;c<3;c++) a.rgb[i*3+c]+=b.rgb[j*3+c]*miss; a.sure[i]=1; } }
  }
  for(let i=0;i<n;i++) if(d[i*4+3]<250) for(let c=0;c<3;c++) { const a=d[i*4+3]/255; d[i*4+c]=a>.5 ? d[i*4+c] : d[i*4+c]*a*2+rgb[i*3+c]*(1-a*2); }
  const out=document.createElement('canvas'); out.width=width; out.height=height;
  const gl=out.getContext('webgl',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
  const make=(type,text)=>{ const s=gl.createShader(type); gl.shaderSource(s,text); gl.compileShader(s); return s; }, program=gl.createProgram();
  gl.attachShader(program,make(gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; v.y=1.-v.y; gl_Position=vec4(p,0,1); }'));
  gl.attachShader(program,make(gl.FRAGMENT_SHADER,'precision highp float; varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,v); }'));
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(d.buffer)); gl.viewport(0,0,width,height); gl.drawArrays(gl.TRIANGLES,0,3);
  return out;
}
// The best quality that fits the weight we allow.
export async function pack(picture,limit=45) {
  const canvas=bleed(picture), at=q=>new Promise(done=>canvas.toBlob(done,'image/webp',q));
  let blob;
  for(const q of [.95,.92,.89,.86,.82,.78,.72,.65]) { blob=await at(q); if(blob.size<=limit*1000) { blob.q=q; break; } }
  const bytes=new Uint8Array(await blob.arrayBuffer());
  let s=''; for(let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {data:btoa(s),kb:bytes.length/1000,q:blob.q};
}

// Every picture the way the game shows it: small, on sky and on dark green.
export async function sheet(files,{sizes=[72,100,160],full=0,cols=0,use=false}={}) {
  const pics=await Promise.all(files.map(async([name,url])=>{ const i=new Image(); i.src=url; await i.decode(); return {name,i}; }));
  const c=document.createElement('canvas'), x=c.getContext('2d'); x.imageSmoothingQuality='high';
  const put=(i,X,Y,s)=>{ const k=Math.min(s/i.width,s/i.height); x.drawImage(i,X+(s-i.width*k)/2,Y+(s-i.height*k)/2,i.width*k,i.height*k); };
  const backs=[['#9fdcff','#4fa9ee'],['#1f4a2c','#12331f']];
  if(use) {
    // On the colours of all five worlds, since any of them can be behind the
    // pictures, with the animals on their discs and the stars as small as they get.
    const airs=[['#8ec96a','#2f6b35'],['#ffd9a0','#b8622c'],['#f4faff','#9cc8f0'],['#7df0ea','#12a5c4'],['#ffd3ea','#ff8fc6']], discs={gentle:'#4cc552',breezy:'#3f9dfb',speedy:'#ff5750'}, s=96;
    c.width=pics.length*(s+8)+8; c.height=airs.length*(s+12);
    airs.forEach((b,k)=>{
      const Y=k*(s+12), g=x.createLinearGradient(0,Y,0,Y+s+12); g.addColorStop(0,b[0]); g.addColorStop(1,b[1]); x.fillStyle=g; x.fillRect(0,Y,c.width,s+12);
      pics.forEach(({name,i},n)=>{
        const X=8+n*(s+8);
        if(discs[name]) { x.fillStyle=discs[name]; x.beginPath(); x.arc(X+s/2,Y+6+s/2,s*.47,0,7); x.fill(); }
        if(name.startsWith('star')) { put(i,X,Y+8,28); put(i,X+34,Y+26,56); } else put(i,X,Y+6,s);
      });
    });
  } else if(full) {
    const n=cols || Math.ceil(Math.sqrt(pics.length)); c.width=n*full; c.height=Math.ceil(pics.length/n)*full;
    pics.forEach(({i},k)=>{
      const X=k%n*full, Y=(k/n|0)*full, g=x.createLinearGradient(0,Y,0,Y+full), b=backs[(k+(k/n|0))%2]; g.addColorStop(0,b[0]); g.addColorStop(1,b[1]);
      x.fillStyle=g; x.fillRect(X,Y,full,full); put(i,X,Y,full);
    });
  } else {
    const gap=10, w=pics.length, tall=sizes.reduce((a,s)=>a+s+gap,gap), wide=Math.max(...sizes)+gap;
    c.width=w*wide+gap; c.height=tall*2;
    backs.forEach((b,k)=>{
      const g=x.createLinearGradient(0,k*tall,0,(k+1)*tall); g.addColorStop(0,b[0]); g.addColorStop(1,b[1]); x.fillStyle=g; x.fillRect(0,k*tall,c.width,tall);
      let y=k*tall+gap;
      for(const s of sizes) { pics.forEach(({i},n)=>put(i,gap+n*wide+(wide-gap-s)/2,y,s)); y+=s+gap; }
    });
  }
  return c.toDataURL('image/jpeg',.92).split(',')[1];
}
