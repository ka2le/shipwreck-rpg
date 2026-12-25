// The photo studio: follows light from the camera through the toys and out to
// big soft lamps. That gives real soft shadows, dark cosy creases where clay
// meets clay, and colour that spills from one shape onto the next.
const {min,max,abs,sqrt,cos,sin,PI,exp,log,imul}=Math;

// Boxes inside boxes around the triangles, so a ray only tests a few of them.
export function buildTree(p,index) {
  const count=index.length/3, mid=new Float32Array(count*3), box=new Float32Array(count*6), order=new Uint32Array(count);
  for(let t=0;t<count;t++) {
    order[t]=t;
    for(let j=0;j<3;j++) {
      const a=p[index[t*3]*3+j], b=p[index[t*3+1]*3+j], c=p[index[t*3+2]*3+j];
      box[t*6+j]=min(a,b,c); box[t*6+3+j]=max(a,b,c); mid[t*3+j]=(box[t*6+j]+box[t*6+3+j])/2;
    }
  }
  const nodes=[], BINS=16, n=new Uint32Array(BINS), edge=new Float32Array(BINS*6), right=new Float32Array(BINS);
  const half=b=>{ const x=b[3]-b[0], y=b[4]-b[1], z=b[5]-b[2]; return x*y+y*z+z*x; };
  const none=()=>[1e9,1e9,1e9,-1e9,-1e9,-1e9];
  function make(from,to) {
    const at=nodes.length, b=none(), m=none();
    nodes.push(b);
    for(let i=from;i<to;i++) for(let j=0;j<3;j++) {
      const t=order[i];
      b[j]=min(b[j],box[t*6+j]); b[3+j]=max(b[3+j],box[t*6+3+j]);
      m[j]=min(m[j],mid[t*3+j]); m[3+j]=max(m[3+j],mid[t*3+j]);
    }
    const size=to-from;
    let best=size*half(b), axis=-1, split=0;
    if(size>3) for(let j=0;j<3;j++) {
      const wide=m[3+j]-m[j];
      if(wide<1e-7) continue;
      n.fill(0);
      for(let i=0;i<BINS;i++) edge.set(none(),i*6);
      for(let i=from;i<to;i++) {
        const t=order[i], q=min(BINS-1,(mid[t*3+j]-m[j])/wide*BINS|0);
        n[q]++;
        for(let k=0;k<3;k++) { edge[q*6+k]=min(edge[q*6+k],box[t*6+k]); edge[q*6+3+k]=max(edge[q*6+3+k],box[t*6+3+k]); }
      }
      let b2=none(), c=0;
      for(let q=BINS-1;q>0;q--) {
        for(let k=0;k<3;k++) { b2[k]=min(b2[k],edge[q*6+k]); b2[3+k]=max(b2[3+k],edge[q*6+3+k]); }
        c+=n[q]; right[q]=c ? c*half(b2) : 0;
      }
      b2=none(); c=0;
      for(let q=0;q<BINS-1;q++) {
        for(let k=0;k<3;k++) { b2[k]=min(b2[k],edge[q*6+k]); b2[3+k]=max(b2[3+k],edge[q*6+3+k]); }
        c+=n[q];
        const cost=(c ? c*half(b2) : 0)+right[q+1]+half(b)*.8;
        if(c && c<size && cost<best) { best=cost; axis=j; split=q; }
      }
    }
    if(axis<0 && size>8) { axis=[0,1,2].reduce((a,j)=>m[3+j]-m[j]>m[3+a]-m[a] ? j : a); split=-1; }
    if(axis<0) { b.push(from,size); return at; }
    let i=from, k=to-1;
    if(split<0) i=(from+to)>>1;
    else {
      const wide=m[3+axis]-m[axis];
      while(i<=k) {
        const q=min(BINS-1,(mid[order[i]*3+axis]-m[axis])/wide*BINS|0);
        if(q<=split) i++; else { const t=order[i]; order[i]=order[k]; order[k--]=t; }
      }
    }
    make(from,i);
    b.push(make(i,to),0);
    return at;
  }
  make(0,count);
  const F=new Float32Array(new SharedArrayBuffer(nodes.length*32)), I=new Int32Array(F.buffer);
  nodes.forEach((b,i)=>{ F.set(b.slice(0,3),i*8); F.set(b.slice(3,6),i*8+4); I[i*8+3]=b[6]; I[i*8+7]=b[7]; });
  return {nodes:F,order};
}

// Evenly spread sample pairs, scrambled differently for each pixel.
const turn=x=>{
  x=x>>>16|x<<16; x=(x&0x00ff00ff)<<8|(x&0xff00ff00)>>>8; x=(x&0x0f0f0f0f)<<4|(x&0xf0f0f0f0)>>>4;
  x=(x&0x33333333)<<2|(x&0xcccccccc)>>>2; return ((x&0x55555555)<<1|(x&0xaaaaaaaa)>>>1)>>>0;
};
const stir=(x,s)=>{ x=x+s|0; x^=imul(x,0x6c50b47c); x^=imul(x,0xb82f1e52); x^=imul(x,0xc7afe638); return x^imul(x,0x8d22f6e6); };
const hash=h=>{ h^=h>>>16; h=imul(h,0x21f0aaad); h^=h>>>15; h=imul(h,0x735a2d97); return h^h>>>15; };

// Per pixel: light (4, with coverage), paint (3), normal (3).
export const CHANNELS=10;
export function createTracer(world) {
  const {nodes:F,tri,index,normal,color,owner,solids,uv,picture}=world, I=new Int32Array(F.buffer);
  const stack=new Int32Array(96), depth=new Float64Array(96), paint=new Float64Array(4);
  // Numbers the steps hand to each other: 0 distance, 1-2 place in the triangle,
  // 3-4 sample pair, 5-7 sky, 8-10 normal, 11-13 flat normal, 14-17 result,
  // 18-20 paint and 21-23 normal where the camera looks.
  const S=new Float64Array(24);
  let hit=-1;

  function closest(ox,oy,oz,dx,dy,dz,far) {
    const ix=1/dx, iy=1/dy, iz=1/dz, sx=ix<0 ? 4 : 0, sy=iy<0 ? 5 : 1, sz=iz<0 ? 6 : 2;
    const ex=4-sx, ey=6-sy, ez=8-sz;
    let top=0, n=0, T=far, U=0, V=0, h=-1;
    for(;;) {
      const at=n*8, count=I[at+7];
      if(count>0) {
        for(let t=I[at+3], end=t+count;t<end;t++) {
          const a=t*9, ax=tri[a+3], ay=tri[a+4], az=tri[a+5], bx=tri[a+6], by=tri[a+7], bz=tri[a+8];
          const px=dy*bz-dz*by, py=dz*bx-dx*bz, pz=dx*by-dy*bx, det=ax*px+ay*py+az*pz;
          if(det<1e-14 && det>-1e-14) continue;
          const inv=1/det, tx=ox-tri[a], ty=oy-tri[a+1], tz=oz-tri[a+2], u=(tx*px+ty*py+tz*pz)*inv;
          if(u<0 || u>1) continue;
          const qx=ty*az-tz*ay, qy=tz*ax-tx*az, qz=tx*ay-ty*ax, v=(dx*qx+dy*qy+dz*qz)*inv;
          if(v<0 || u+v>1) continue;
          const w=(bx*qx+by*qy+bz*qz)*inv;
          if(w>1e-5 && w<T) { T=w; h=t; U=u; V=v; }
        }
      } else {
        const l=at+8, r=I[at+3]*8;
        let a=(F[l+sx]-ox)*ix, b=(F[l+ex]-ox)*ix, c=(F[l+sy]-oy)*iy, d=(F[l+ey]-oy)*iy;
        if(c>a) a=c; if(d<b) b=d; c=(F[l+sz]-oz)*iz; d=(F[l+ez]-oz)*iz; if(c>a) a=c; if(d<b) b=d;
        const tl=a<=b && b>0 && a<T ? a : 1e30;
        a=(F[r+sx]-ox)*ix; b=(F[r+ex]-ox)*ix; c=(F[r+sy]-oy)*iy; d=(F[r+ey]-oy)*iy;
        if(c>a) a=c; if(d<b) b=d; c=(F[r+sz]-oz)*iz; d=(F[r+ez]-oz)*iz; if(c>a) a=c; if(d<b) b=d;
        const tr=a<=b && b>0 && a<T ? a : 1e30;
        if(tl<=tr) {
          if(tl<1e30) { if(tr<1e30) { stack[top]=r>>3; depth[top++]=tr; } n=l>>3; continue; }
        } else { if(tl<1e30) { stack[top]=l>>3; depth[top++]=tl; } n=r>>3; continue; }
      }
      do {
        if(!top) { hit=h; S[0]=T; S[1]=U; S[2]=V; return h>=0; }
        n=stack[--top];
      } while(depth[top]>=T);
    }
  }
  function blocked(ox,oy,oz,dx,dy,dz,far=1e9) {
    const ix=1/dx, iy=1/dy, iz=1/dz, sx=ix<0 ? 4 : 0, sy=iy<0 ? 5 : 1, sz=iz<0 ? 6 : 2;
    const ex=4-sx, ey=6-sy, ez=8-sz;
    let top=0, n=0;
    for(;;) {
      const at=n*8, count=I[at+7];
      if(count>0) {
        for(let t=I[at+3], end=t+count;t<end;t++) {
          const a=t*9, ax=tri[a+3], ay=tri[a+4], az=tri[a+5], bx=tri[a+6], by=tri[a+7], bz=tri[a+8];
          const px=dy*bz-dz*by, py=dz*bx-dx*bz, pz=dx*by-dy*bx, det=ax*px+ay*py+az*pz;
          if(det<1e-14 && det>-1e-14) continue;
          const inv=1/det, tx=ox-tri[a], ty=oy-tri[a+1], tz=oz-tri[a+2], u=(tx*px+ty*py+tz*pz)*inv;
          if(u<0 || u>1) continue;
          const qx=ty*az-tz*ay, qy=tz*ax-tx*az, qz=tx*ay-ty*ax, v=(dx*qx+dy*qy+dz*qz)*inv;
          if(v<0 || u+v>1) continue;
          const w=(bx*qx+by*qy+bz*qz)*inv;
          if(w>1e-5 && w<far) return true;
        }
      } else {
        const l=at+8, r=I[at+3]*8;
        let a=(F[r+sx]-ox)*ix, b=(F[r+ex]-ox)*ix, c=(F[r+sy]-oy)*iy, d=(F[r+ey]-oy)*iy;
        if(c>a) a=c; if(d<b) b=d; c=(F[r+sz]-oz)*iz; d=(F[r+ez]-oz)*iz; if(c>a) a=c; if(d<b) b=d;
        if(a<=b && b>0) stack[top++]=r>>3;
        a=(F[l+sx]-ox)*ix; b=(F[l+ex]-ox)*ix; c=(F[l+sy]-oy)*iy; d=(F[l+ey]-oy)*iy;
        if(c>a) a=c; if(d<b) b=d; c=(F[l+sz]-oz)*iz; d=(F[l+ez]-oz)*iz; if(c>a) a=c; if(d<b) b=d;
        if(a<=b && b>0) { n=l>>3; continue; }
      }
      if(!top) return false;
      n=stack[--top];
    }
  }

  let seed=1, step=0, wild=1;
  function pair(dim) {
    if(dim>9) {                      // later bounces are blurry anyway
      wild=imul(wild,1664525)+1013904223|0; S[3]=(hash(wild)>>>0)/4294967296;
      wild=imul(wild,1664525)+1013904223|0; S[4]=(hash(wild)>>>0)/4294967296;
      return;
    }
    const h=hash(seed^imul(dim+1,0x9e3779b9)), i=turn(stir(turn(step),h));
    let r=0;
    for(let k=i, v=0x80000000|0;k;k>>>=1, v^=v>>>1) if(k&1) r^=v;
    S[3]=turn(stir(i,hash(h+1)))/4294967296; S[4]=turn(stir(turn(r),hash(h+2)))/4294967296;
  }

  // Lamps are round patches of sky, placed from the camera's point of view.
  const cam=world.camera, lamps=world.light.lamps.map(l=>{
    const s=1/Math.hypot(...l.from), d=[0,1,2].map(i=>(l.from[0]*cam.right[i]+l.from[1]*cam.up[i]+l.from[2]*cam.back[i])*s);
    const c=cos(l.wide*PI/180);
    return {x:d[0],y:d[1],z:d[2],cos:c,sky:2*PI*(1-c),r:l.color[0]*l.power,g:l.color[1]*l.power,b:l.color[2]*l.power,part:l.power*(1-c)};
  });
  const total=lamps.reduce((a,l)=>a+l.part,0); lamps.forEach(l=>l.part/=total);
  const {high,level,low}=world.light;
  function dome(x,y,z) {
    const u=x*cam.up[0]+y*cam.up[1]+z*cam.up[2], t=u>0 ? sqrt(u) : sqrt(-u), far=u>0 ? high : low;
    for(let i=0;i<3;i++) S[5+i]=level[i]+(far[i]-level[i])*t;
  }
  function chance(x,y,z) {
    let p=0;
    for(const l of lamps) if(x*l.x+y*l.y+z*l.z>l.cos) p+=l.part/l.sky;
    return p;
  }

  function surface() {
    const U=S[1], V=S[2], w=1-U-V, a=hit*9, i=index[hit*3]*3, j=index[hit*3+1]*3, k=index[hit*3+2]*3;
    const ax=tri[a+3], ay=tri[a+4], az=tri[a+5], bx=tri[a+6], by=tri[a+7], bz=tri[a+8];
    let gx=ay*bz-az*by, gy=az*bx-ax*bz, gz=ax*by-ay*bx, s=1/sqrt(gx*gx+gy*gy+gz*gz);
    const nx=normal[i]*w+normal[j]*U+normal[k]*V, ny=normal[i+1]*w+normal[j+1]*U+normal[k+1]*V, nz=normal[i+2]*w+normal[j+2]*U+normal[k+2]*V;
    if(gx*nx+gy*ny+gz*nz<0) s=-s;
    S[11]=gx*s; S[12]=gy*s; S[13]=gz*s;
    s=1/(sqrt(nx*nx+ny*ny+nz*nz)||1); S[8]=nx*s; S[9]=ny*s; S[10]=nz*s;
  }
  function follow(ox,oy,oz,dx,dy,dz,fade) {
    let tr=1, tg=1, tb=1, pdf=0, R=0, G=0, B=0;
    S[17]=1;
    for(let bounce=0;bounce<6;bounce++) {
      if(!closest(ox,oy,oz,dx,dy,dz,1e9)) {
        if(bounce===0) { for(let i=14;i<24;i++) S[i]=0; if(world.floor && fade>0) shadow(ox,oy,oz,dx,dy,dz,fade); return; }
        dome(dx,dy,dz); R+=tr*S[5]; G+=tg*S[6]; B+=tb*S[7];
        const p=chance(dx,dy,dz);
        if(p>0) for(const l of lamps) if(dx*l.x+dy*l.y+dz*l.z>l.cos) {
          const w=pdf/(pdf+p); R+=tr*l.r*w; G+=tg*l.g*w; B+=tb*l.b*w;
        }
        break;
      }
      const T=S[0], U=S[1], V=S[2];
      let x=ox+dx*T, y=oy+dy*T, z=oz+dz*T;
      surface();
      let nx=S[8], ny=S[9], nz=S[10], gx=S[11], gy=S[12], gz=S[13];
      if(gx*dx+gy*dy+gz*dz>0) { gx=-gx; gy=-gy; gz=-gz; nx=-nx; ny=-ny; nz=-nz; }
      const m=solids[owner[hit]], i=index[hit*3]*3, j=index[hit*3+1]*3, k=index[hit*3+2]*3, w=1-U-V;
      paint[3]=0;
      if(picture && m.picture) lookUp(index[hit*3]*2,index[hit*3+1]*2,index[hit*3+2]*2,w,U,V);
      else if(bounce===0 && m.c) m.c(x,y,z,paint);
      else for(let q=0;q<3;q++) paint[q]=color[i+q]*w+color[j+q]*U+color[k+q]*V;
      if(bounce===0) { S[18]=paint[0]; S[19]=paint[1]; S[20]=paint[2]; S[21]=nx; S[22]=ny; S[23]=nz; }
      const glow=paint[3]+m.glow;
      if(glow>0) { R+=tr*paint[0]*glow; G+=tg*paint[1]*glow; B+=tb*paint[2]*glow; }

      const dim=1+bounce*4, vn=max(-(dx*nx+dy*ny+dz*nz),.02), edge=(1-vn)**5;
      pair(dim); const which=S[3], light=S[4];
      // Rough clay mirrors less at a slant than polished glass does.
      const f0=.04*m.shine, f9=max(f0,.9-m.rough)-f0, shine=f0+f9*edge, take=bounce ? 0 : min(.5,shine*2+.12);
      const gloss=which<take, rough=m.rough*m.rough;
      if(gloss) { const s=1/take; tr*=s; tg*=s; tb*=s; }
      else {
        const s=(1-shine)/(1-take);
        tr*=paint[0]*s; tg*=paint[1]*s; tb*=paint[2]*s;
        // Light wanders a little inside the clay before it leaves again. Red
        // gets farthest, so shadow edges turn warm instead of grey.
        if(m.depth>0 && bounce<2) {
          pair(dim+2);
          const c=min(2,S[3]*3|0), u=S[3]*3-c, r=min(-log(1-u*.98)*m.depth*reach[c],m.depth*3.2), a=S[4]*2*PI;
          const s=nz<0 ? -1 : 1, q=-1/(s+nz), v=nx*ny*q;
          const ca=cos(a)*r, sa=sin(a)*r, h=m.depth*2.5;
          const px=x+(1+s*nx*nx*q)*ca+v*sa+nx*h, py=y+s*v*ca+(s+ny*ny*q)*sa+ny*h, pz=z-s*nx*ca-ny*sa+nz*h;
          const own=owner[hit];
          if(closest(px,py,pz,-nx,-ny,-nz,h*2.2) && owner[hit]===own) {
            const t=S[0];
            surface();
            if(S[8]*nx+S[9]*ny+S[10]*nz>0) {
              x=px-nx*t; y=py-ny*t; z=pz-nz*t; nx=S[8]; ny=S[9]; nz=S[10]; gx=S[11]; gy=S[12]; gz=S[13];
              const e0=exp(-r/(m.depth*reach[0]))/reach[0], e1=exp(-r/(m.depth*reach[1]))/reach[1], e2=exp(-r/(m.depth*reach[2]))/reach[2], sum=3/(e0+e1+e2);
              tr*=e0*sum; tg*=e1*sum; tb*=e2*sum;
            }
          }
        }
      }
      const sx=x+gx*2e-4, sy=y+gy*2e-4, sz=z+gz*2e-4;

      // Straight to a lamp.
      let l=lamps[0], pick=light;
      for(const q of lamps) { l=q; if((pick-=q.part)<0) break; }
      pair(dim+1);
      {
        const c=1-S[3]*(1-l.cos), s=sqrt(max(0,1-c*c)), a=S[4]*2*PI, q0=l.z<0 ? -1 : 1, q=-1/(q0+l.z), v=l.x*l.y*q, ca=cos(a)*s, sa=sin(a)*s;
        const lx=(1+q0*l.x*l.x*q)*ca+v*sa+l.x*c, ly=q0*v*ca+(q0+l.y*l.y*q)*sa+l.y*c, lz=-q0*l.x*ca-l.y*sa+l.z*c;
        const n=lx*nx+ly*ny+lz*nz;
        if(n>0 && lx*gx+ly*gy+lz*gz>0) {
          let f=0, p=0;
          if(gloss) {
            let hx=lx-dx, hy=ly-dy, hz=lz-dz; const t=1/sqrt(hx*hx+hy*hy+hz*hz); hx*=t; hy*=t; hz*=t;
            const nh=max(hx*nx+hy*ny+hz*nz,0), vh=max(-(hx*dx+hy*dy+hz*dz),1e-4), k2=rough*rough, e=nh*nh*(k2-1)+1, D=k2/(PI*e*e);
            f=D*(f0+f9*(1-vh)**5)*2*vn/(vn+sqrt(k2+(1-k2)*vn*vn))*2*n/(n+sqrt(k2+(1-k2)*n*n))/(4*vn); p=D*nh/(4*vh);
          } else { f=n/PI; p=f; }
          const lp=chance(lx,ly,lz), g=f/(lp+p);
          if(g*l.r>1e-5 && !blocked(sx,sy,sz,lx,ly,lz)) { R+=min(tr*l.r*g,6); G+=min(tg*l.g*g,6); B+=min(tb*l.b*g,6); }
        }
      }
      // And on to the next surface.
      pair(dim+3);
      const U1=S[3], s=nz<0 ? -1 : 1, q=-1/(s+nz), v=nx*ny*q, a=S[4]*2*PI;
      if(gloss) {
        const k2=rough*rough, c=sqrt((1-U1)/(1+(k2-1)*U1)), t=sqrt(max(0,1-c*c)), ca=cos(a)*t, sa=sin(a)*t;
        const hx=(1+s*nx*nx*q)*ca+v*sa+nx*c, hy=s*v*ca+(s+ny*ny*q)*sa+ny*c, hz=-s*nx*ca-ny*sa+nz*c, vh=-(hx*dx+hy*dy+hz*dz);
        if(vh<=0) break;
        dx+=2*vh*hx; dy+=2*vh*hy; dz+=2*vh*hz;
        const n=dx*nx+dy*ny+dz*nz;
        if(n<=0 || dx*gx+dy*gy+dz*gz<=0) break;
        const e=c*c*(k2-1)+1, D=k2/(PI*e*e), f=(f0+f9*(1-vh)**5)*2*vn/(vn+sqrt(k2+(1-k2)*vn*vn))*2*n/(n+sqrt(k2+(1-k2)*n*n))*vh/(vn*c);
        pdf=D*c/(4*vh); tr*=f; tg*=f; tb*=f;
      } else {
        const t=sqrt(U1), c=sqrt(max(0,1-U1)), ca=cos(a)*t, sa=sin(a)*t;
        dx=(1+s*nx*nx*q)*ca+v*sa+nx*c; dy=s*v*ca+(s+ny*ny*q)*sa+ny*c; dz=-s*nx*ca-ny*sa+nz*c;
        pdf=c/PI;
        if(dx*gx+dy*gy+dz*gz<=0) break;
      }
      ox=sx; oy=sy; oz=sz;
      if(bounce>1) { const keep=min(.95,max(tr,tg,tb)); wild=imul(wild,1664525)+1013904223|0; if((hash(wild)>>>0)/4294967296>keep) break; tr/=keep; tg/=keep; tb/=keep; }
    }
    S[14]=R; S[15]=G; S[16]=B;
  }
  const reach=[1,.62,.5];
  // A see-through shadow on an unseen floor keeps a toy from hanging in the air.
  function shadow(ox,oy,oz,dx,dy,dz,fade) {
    const {y,color:c,strength}=world.floor;
    if(dy>-1e-3) return;
    const t=(y-oy)/dy, x=ox+dx*t, z=oz+dz*t;
    if(t<0) return;
    pair(3);
    const s=sqrt(S[3]), a=S[4]*2*PI;
    if(blocked(x,y+1e-3,z,cos(a)*s,sqrt(1-S[3])+1e-3,sin(a)*s,world.floor.near)) { const q=strength*fade; S[14]=c[0]*q; S[15]=c[1]*q; S[16]=c[2]*q; S[17]=q; }
  }
  function lookUp(i,j,k,w,U,V) {
    const {data,width,height}=picture, u=uv[i]*w+uv[j]*U+uv[k]*V, v=uv[i+1]*w+uv[j+1]*U+uv[k+1]*V;
    const x=min(max(u*width-.5,0),width-1.001), y=min(max((1-v)*height-.5,0),height-1.001), a=x|0, b=y|0, p=x-a, q=y-b, at=(b*width+a)*4;
    for(let c=0;c<3;c++) paint[c]=(data[at+c]*(1-p)+data[at+4+c]*p)*(1-q)+(data[at+width*4+c]*(1-p)+data[at+width*4+4+c]*p)*q;
  }

  // One row of the picture: red, green, blue already multiplied by coverage.
  return function row(y,out) {
    const {width,height,samples}=world, {at,right,up,back,view}=cam;
    for(let x=0;x<width;x++) {
      const k=x*CHANNELS;
      for(let i=0;i<CHANNELS;i++) out[k+i]=0;
      seed=hash(y*width+x+1); wild=hash(seed^0x51ed27);
      for(step=0;step<samples;step++) {
        pair(0);
        const p=S[3], q=S[4], jx=p<.5 ? sqrt(2*p)-1 : 1-sqrt(2-2*p), jy=q<.5 ? sqrt(2*q)-1 : 1-sqrt(2-2*q);
        const sx=x+.5+jx*.8, sy=y+.5+jy*.8, u=view[0]+(sx/width-.5)*view[2], v=view[1]+(.5-sy/height)*view[3];
        let dx=right[0]*u+up[0]*v-back[0], dy=right[1]*u+up[1]*v-back[1], dz=right[2]*u+up[2]*v-back[2];
        const s=1/sqrt(dx*dx+dy*dy+dz*dz); dx*=s; dy*=s; dz*=s;
        const rim=min(sx/width,1-sx/width,sy/height*2,(1-sy/height)*2)/.16, fade=rim>1 ? 1 : rim<0 ? 0 : rim*rim*(3-2*rim);
        follow(at[0],at[1],at[2],dx,dy,dz,fade);
        for(let i=0;i<CHANNELS;i++) out[k+i]+=S[14+i]/samples;
        if(step===15 && out[k+3]===0 && !world.floor) break;   // empty background
      }
    }
  };
}
