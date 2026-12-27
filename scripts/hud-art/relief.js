// Works metal and stone from flat outlines. Every part is drawn in white, gets a height from how far a point
// lies inside its edge, and all of it is then lit as one piece. Units are the piece's own, y runs down.
const {sqrt,exp,min,max,hypot,floor,pow}=Math;
const clamp=(x,a=0,b=1)=>x<a ? a : x>b ? b : x;
const smooth=(a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };

// Squared distance to the nearest empty point, one line at a time (Felzenszwalb and Huttenlocher).
function line(f,n,d,v,z) {
  let k=0; v[0]=0; z[0]=-Infinity; z[1]=Infinity;
  for(let q=1;q<n;q++) {
    let s;
    do { const p=v[k]; s=(f[q]+q*q-f[p]-p*p)/(2*q-2*p); } while(s<=z[k] && --k>-1);
    v[++k]=q; z[k]=s; z[k+1]=Infinity;
  }
  for(let q=0,j=0;q<n;q++) { while(z[j+1]<q) j++; d[q]=(q-v[j])**2+f[v[j]]; }
}
function inside(mask,W,H) {
  const n=max(W,H), f=new Float64Array(n), d=new Float64Array(n), v=new Int32Array(n), z=new Float64Array(n+1), out=new Float32Array(W*H);
  for(let x=0;x<W;x++) { for(let y=0;y<H;y++) f[y]=mask[y*W+x] ? 1e9 : 0; line(f,H,d,v,z); for(let y=0;y<H;y++) out[y*W+x]=d[y]; }
  for(let y=0;y<H;y++) { for(let x=0;x<W;x++) f[x]=out[y*W+x]; line(f,W,d,v,z); for(let x=0;x<W;x++) out[y*W+x]=sqrt(d[x]); }
  return out;
}
function blur(a,W,H,r) {
  r=max(1,Math.round(r));
  let from=a;
  for(let pass=0;pass<4;pass++) {
    const to=new Float32Array(W*H), [n,m,step,jump]=pass%2 ? [W,H,W,1] : [H,W,1,W];
    for(let i=0;i<n;i++) {
      const at=k=>from[i*jump+clamp(k,0,m-1)*step];
      let sum=0;
      for(let k=-r;k<=r;k++) sum+=at(k);
      for(let k=0;k<m;k++) { to[i*jump+k*step]=sum/(2*r+1); sum+=at(k+r+1)-at(k-r); }
    }
    from=to;
  }
  return from;
}
const hash=(x,y)=>{ let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0; h=Math.imul(h^h>>>13,1274126177); return ((h^h>>>16)>>>0)/4294967296; };
function noise(x,y) {
  const i=floor(x), j=floor(y), u=x-i, v=y-j, a=u*u*(3-2*u), b=v*v*(3-2*v);
  return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;
}
const cloud=(x,y)=>.55*noise(x,y)+.3*noise(x*2.1+7,y*2.1)+.15*noise(x*4.3,y*4.3+3);

// The room it is lit in: a high warm window on the left, a cold one low on the right, a dark floor.
const unit=(x,y,z)=>{ const l=hypot(x,y,z); return [x/l,y/l,z/l]; };
const KEY=unit(-.5,.72,.5), TOP=unit(.25,.93,.25), COLD=unit(.86,-.22,.42);
function room(x,y,z,rough) {
  const w=.012+rough*rough*.75, lobe=([a,b,c],size)=>exp((x*a+y*b+z*c-1)/(w*size))/(1+w*5);
  const sky=smooth(-.35-rough,.6+rough,y), k=4.6*lobe(KEY,1.7), t=1.3*lobe(TOP,2.6), c=1.15*lobe(COLD,1.5);
  return [.05+.3*sky+k+t+.42*c,.042+.29*sky+.93*k+.95*t+.66*c,.036+.3*sky+.78*k+.86*t+c];
}

const shapes={round:t=>sqrt(1-(1-t)*(1-t)),chamfer:t=>t,cove:t=>t*t,flat:()=>1};
export const skins={
  iron:{color:[.088,.09,.102],dark:[.012,.011,.013],worn:[.34,.33,.33],rough:.44,hammer:.2,grain:.045},
  black:{color:[.03,.029,.034],dark:[.006,.005,.006],worn:[.12,.115,.12],rough:.55,hammer:.22,grain:.05},
  gold:{color:[.7,.4,.13],dark:[.085,.035,.009],worn:[.98,.72,.35],rough:.33,hammer:.16,grain:.045},
  steel:{color:[.5,.53,.58],dark:[.07,.075,.09],worn:[.95,.96,1],rough:.27,hammer:.05,grain:.04},
  leather:{color:[.105,.043,.021],dark:[.014,.006,.003],worn:[.26,.13,.065],rough:.7,hammer:.4,grain:.12,cloth:true},
  cloth:{color:[.11,.088,.062],dark:[.014,.011,.008],worn:[.25,.21,.15],rough:.8,hammer:.7,grain:.2,cloth:true},
  ruby:{gem:[[.045,0,.003],[.86,.012,.018]],rough:.1},
  blood:{gem:[[.05,0,.003],[.7,.012,.014]],rough:.14}
};

export function relief({w,h,scale,parts}) {
  const ss=2, k=scale*ss, W=Math.round(w*k), H=Math.round(h*k), N=W*H;
  const canvas=new OffscreenCanvas(W,H), c=canvas.getContext('2d',{willReadFrequently:true});
  const top=new Float32Array(N).fill(-1e3), skin=new Int8Array(N).fill(-1), used=[], open=new Uint8Array(N);
  for(const part of parts) {
    c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,W,H); c.setTransform(k,0,0,k,0,0);
    c.fillStyle=c.strokeStyle='#fff'; c.lineJoin=part.join ?? 'round'; c.lineCap=part.cap ?? 'round';
    part.draw(c);
    const px=c.getImageData(0,0,W,H).data, mask=new Uint8Array(N);
    for(let i=0;i<N;i++) mask[i]=px[i*4+3]>127;
    if(part.hole) { for(let i=0;i<N;i++) if(mask[i]) { skin[i]=-1; top[i]=-1e3; } continue; }
    const d=inside(mask,W,H), form=shapes[part.form ?? 'round'], bevel=part.bevel*k, rise=part.rise, base=part.base ?? 0;
    let id=used.indexOf(part.skin); if(id<0 && part.skin) id=used.push(part.skin)-1;
    for(let i=0;i<N;i++) if(mask[i]) {
      const f=form(min(1,d[i]/bevel));
      if(part.cut) { top[i]-=rise*f; if(part.skin && f>.35) skin[i]=id; continue; }
      const y=part.height ? base+min(rise*f,part.height((i%W)/k,floor(i/W)/k)) : base+rise*f;
      if(y>=top[i]) { top[i]=y; skin[i]=id; }
    }
  }
  // Ease every edge a little, then beat the metal.
  const seen=new Float32Array(N); for(let i=0;i<N;i++) seen[i]=skin[i]<0 ? 0 : top[i];
  const eased=blur(seen,W,H,.22*k), near=blur(seen,W,H,1.5*k), far=blur(seen,W,H,5*k), y=new Float32Array(N);
  for(let i=0;i<N;i++) {
    const s=skins[used[skin[i]]]; if(!s) continue;
    const u=(i%W)/k, v=floor(i/W)/k;
    y[i]=s.gem ? seen[i] : .3*seen[i]+.7*eased[i]+s.hammer*(cloud(u*.36,v*.36)-.5)*1.5+s.grain*(cloud(u*1.7,v*1.7)-.5);
  }
  const out=c.createImageData(W,H), o=out.data;
  for(let i=0;i<N;i++) {
    const s=skins[used[skin[i]]]; if(!s) continue;
    const x=i%W, r=floor(i/W);
    const at=(a,b)=>{ const j=clamp(r+b,0,H-1)*W+clamp(x+a,0,W-1); return skin[j]<0 ? y[i]-1.2/k : y[j]; };
    let nx=-(at(1,0)-at(-1,0))*k/2, ny=(at(0,1)-at(0,-1))*k/2, l=1/hypot(nx,ny,1), nz=l; nx*=l; ny*=l;
    // Does something higher stand between here and the window?
    let shade=0;
    for(let q=1;q<=14;q++) {
      const t=q*.62, sx=Math.round(x-t*.57*k), sy=Math.round(r-t*.82*k);
      if(sx<0 || sy<0) break;
      const j=sy*W+sx; if(skin[j]>=0) shade=max(shade,(y[j]-y[i]-t*.62)*.9);
    }
    const lit=1-.78*clamp(shade), rx=2*nz*nx, ry=2*nz*ny, rz=2*nz*nz-1, u=x/k, v=r/k;
    let col;
    if(s.gem) {
      const [deep,bright]=s.gem, [a,b,e]=room(rx,ry,rz,s.rough), f=.05+.95*pow(1-nz,5);
      const through=clamp(.1+.95*(nx*.5-ny*.85+.06)+.42*hash(Math.round(nx*40),Math.round(ny*40)+5)), g=pow(through,1.9)*(.45+.55*lit);
      col=[0,1,2].map(q=>deep[q]+(bright[q]-deep[q])*g+[a,b,e][q]*(f+.02)*.95);
    } else {
      const pit=clamp((near[i]-eased[i])*.62+(far[i]-eased[i])*.2), wear=smooth(.12,.85,(eased[i]-near[i])*.95+.5*(cloud(u*.8,v*.8)-.42));
      const tarnish=smooth(.4,.78,cloud(u*.14+3,v*.14))*.42, rough=clamp(s.rough+.2*(cloud(u*.9+9,v*.9)-.5)+.22*pit-.1*wear,.12,.95);
      const light=room(rx,ry,rz,rough), dull=max(0,nx*KEY[0]+ny*KEY[1]+nz*KEY[2]);
      col=[0,1,2].map(q=>{
        let m=s.color[q]+(s.worn[q]-s.color[q])*wear*.8; m+=(s.dark[q]-m)*clamp(pit*1.15+tarnish);
        return s.cloth ? m*(.16+1.25*dull*lit)+light[q]*.03 : m*light[q]*lit*(1-.55*pit);
      });
    }
    const edge=.5; // everything ends in a dark line, so that it stands out from leaves and snow alike
    for(let q=0;q<3;q++) { const z=max(0,col[q])*1.12, t=z*(2.51*z+.03)/(z*(2.43*z+.59)+.14); o[i*4+q]=255*pow(clamp(t),1/2.2)*(1-edge*(1-clamp((top[i]+.2)*2))); }
    o[i*4+3]=255;
  }
  c.setTransform(1,0,0,1,0,0); c.putImageData(out,0,0);
  const small=document.createElement('canvas'); small.width=W/ss; small.height=H/ss;
  const g=small.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(canvas,0,0,W/ss,H/ss);
  return small;
}
