// A breaking wave that set to earth, as one surface that can be walked all the way round. x runs along the crest, z
// points the way it breaks and y up, in metres. Every cut across the crest is a single line: from the flat ground in
// front up the face, over the head, around the lip, over the crest and down the back. v is the share 0..1 of the way
// along it. a is how far the ground has turned there: 0 is level, 90 degrees a wall, 180 a ceiling.
import { clamp, lerp, smooth } from '../../../valley-01/util.js';

const { PI, abs, cos, floor, hypot, max, min, sin }=Math, RAD=PI/180;
export const HALF=34, TALL=34;
// Per stretch: the angle at its end and its length, for a low swell and for the full curl. The back's straight
// slope is as long as it takes to be on the ground again. A long vertical face lifts
// the ceiling clear of the forest. The last few metres curl away to open the view.
const CEILING=.40;
const PARTS=[ // swell a, curl a, swell m, curl m
  [0,0,3,3], [28,90,8,14.5], [35,90,3,15], [40,193,5,10],
  [40,180,.5,4], [40,180,.6,5], [40,122,.4,3.6], [24,20,4,3.8], [0,0,7,14], [-38,-49,8,9],
];
const TOE=[6,8], ROWS=181, STEP=.1;
const SHARE=[0,.03,.15,.25,.35,CEILING,.46,.50,.62,.71,.79,.92,1]; // rows given to each stretch
export const LIP=[.50,.62];                         // where a walker goes round the edge
export const curl=x=>smooth(27,7,x)*smooth(-29,-15,x);
// Every cut is drawn to the height of the crest above it, whatever its curl.
export const height=x=>TALL*smooth(HALF,8,x)*smooth(-HALF,-13,x);
const lead=x=>-.0085*x*x+.05*x; // the middle of the crest runs ahead of its ends

function cut(k,tall) {
  const keys=[[0,0]]; let s=0;
  for (const [a0,a1,l0,l1] of PARTS) { s+=lerp(l0,l1,k); keys.push([s,lerp(a0,a1,k)*RAD]); }
  const down=keys.at(-1)[1], toe=lerp(...TOE,k);
  // The angle between the keys: monotone, without corners.
  function angle(list) {
    const n=list.length, d=[], m=[];
    for (let i=0;i<n-1;i++) d.push((list[i+1][1]-list[i][1])/(list[i+1][0]-list[i][0]));
    for (let i=0;i<n;i++) m.push(i===0 || i===n-1 || d[i-1]*d[i]<=0 ? 0 : 2*d[i-1]*d[i]/(d[i-1]+d[i]));
    return q=>{
      let i=0; while (i<n-2 && q>list[i+1][0]) i++;
      const h=list[i+1][0]-list[i][0], t=clamp((q-list[i][0])/h,0,1), t2=t*t, t3=t2*t;
      return (2*t3-3*t2+1)*list[i][1]+(t3-2*t2+t)*h*m[i]+(3*t2-2*t3)*list[i+1][1]+(t3-t2)*h*m[i+1];
    };
  }
  const rise=list=>{ const f=angle(list), end=list.at(-1)[0]; let y=0; for (let q=STEP/2;q<end;q+=STEP) y+=sin(f(q))*STEP; return y; };
  const whole=hold=>[...keys,[s+hold,down],[s+hold+toe,0]];
  let hold=20;
  for (let i=0;i<24;i++) { const y=rise(whole(hold)); if (abs(y)<.004) break; hold=max(.5,hold+y/sin(-down)); }
  const all=whole(hold), f=angle(all), marks=all.map(q=>q[0]), rows=[];
  let y=0, z=0, q=0;
  for (let j=0;j<ROWS;j++) {
    const t=j/(ROWS-1); let i=0; while (i<SHARE.length-2 && t>SHARE[i+1]) i++;
    const to=lerp(marks[i],marks[i+1],(t-SHARE[i])/(SHARE[i+1]-SHARE[i]));
    while (q<to-1e-9) { const h=min(.05,to-q), a=f(q+h/2); y+=sin(a)*h; z-=cos(a)*h; q+=h; }
    rows.push({ s:q,y,z,a:f(q) });
  }
  const scale=tall/rows.reduce((h,r)=>max(h,r.y),0);
  for (const r of rows) { r.s*=scale; r.y*=scale; r.z*=scale; }
  return rows;
}

// The lattice: columns across the crest, ROWS along each cut. Relief is laid over the plain curve, so that the feet
// and the eye meet the same ground. noise is the valley's own.
export function shape(noise,columns=171) {
  const n=columns, R=ROWS, wide=(2*HALF-1)/(n-1), X=i=>-HALF+.5+wide*i;
  const Y=new Float32Array(n*R), Z=new Float32Array(n*R), A=new Float32Array(n*R), S=new Float32Array(n*R), G=new Float32Array(n*R);
  for (let i=0;i<n;i++) {
    const x=X(i), ahead=lead(x);
    cut(curl(x),max(.35,height(x))).forEach((r,j)=>{ const o=i*R+j; Y[o]=r.y; Z[o]=r.z+ahead; A[o]=r.a; S[o]=r.s; });
  }
  // The middle of the footprint is the middle of the lattice.
  let near=-1e9, far=1e9;
  for (let i=0;i<n;i++) { near=max(near,Z[i*R]); far=min(far,Z[i*R+R-1]); }
  const mid=(near+far)/2;
  for (let o=0;o<n*R;o++) Z[o]-=mid;

  // How far the walker turns with the ground. A low swell is an ordinary hill, and so are the crest and the back.
  // Around the lip the ground turns within a few steps. The eyes begin sooner and end later.
  for (let i=0;i<n;i++) {
    const bend=curl(X(i)), over=smooth(.56,.76,bend), k=smooth(.08,.42,bend), raw=j=>{ const a=A[i*R+j], v=j/(R-1); return a<=0 ? 0 : a*k*(v>LIP[1] ? smooth(.74,LIP[1],v) : 1); };
    for (let j=0;j<R;j++) {
      const s=S[i*R+j], reach=2.9*k*smooth(.36,.46,j/(R-1))*smooth(.80,.70,j/(R-1))+.02;
      let sum=0, all=0;
      for (let q=j;q>=0 && s-S[i*R+q]<reach;q--) { const w=1-(s-S[i*R+q])/reach, d=S[i*R+min(R-1,q+1)]-S[i*R+max(0,q-1)]; sum+=raw(q)*w*d; all+=w*d; }
      for (let q=j+1;q<R && S[i*R+q]-s<reach;q++) { const w=1-(S[i*R+q]-s)/reach, d=S[i*R+min(R-1,q+1)]-S[i*R+q-1]; sum+=raw(q)*w*d; all+=w*d; }
      G[i*R+j]=all>0 ? sum/all : raw(j);
    }
    // At a true overhang the walker leaves the ground for the last turn.
    // Round off the rotation and put the horizon level at touchdown. At
    // either wing the earth is still an ordinary, two-way hillside.
    // Keep gravity straight up across the shelf until the last step off it.
    const level=CEILING*(R-1), inverted=raw(level);
    for (let j=level;j<R;j++) {
      const arc=inverted*smooth(LIP[1],LIP[0],j/(R-1));
      G[i*R+j]=lerp(G[i*R+j],arc,over);
    }
  }

  // Water combs into long furrows as a wave draws it up, and the lip breaks into tongues. Both are kept here.
  const { n2 }=noise, D=new Float32Array(n*R), furrow=new Float32Array(n*R);
  for (let i=0;i<n;i++) for (let j=0;j<R;j++) {
    const o=i*R+j, x=X(i), v=j/(R-1), s=S[o], k=curl(x), tall=height(x)/TALL, edge=min(v,1-v,(HALF-.5-abs(x))/40);
    const face=smooth(.08,.2,v)*smooth(.64,.5,v), over=smooth(.6,.7,v)*smooth(1,.9,v);
    // Furrows lean a little to one side, as the wave runs along the shore while it breaks.
    const u=x+.16*(s-20)*face+1.1*n2(s*.09,x*.05);
    const comb=.17*n2(u*.62,s*.045)+.10*n2(u*1.31+7,s*.07);
    furrow[o]=comb/.27; // -1 in the bottom of one, 1 on the ridge beside it
    const swell=.30*n2(x*.11+3,s*.13)+.16*n2(x*.27,s*.3+9);
    D[o]=smooth(0,.05,edge)*tall*(comb*(1.15*face+.62*over)+swell*(.45+.35*over));
    // Tongues of the lip: long and narrow, thrown forward and beginning to fall.
    const w=smooth(.43,.545,v)*smooth(.68,.565,v)*k;
    if (w>0) {
      const a=n2(x*.23+11,1.7), b=n2(x*.61+4,8.2), t=max(0,.35+.95*a+.55*b);
      Z[o]+=w*(1.75*t-.35); Y[o]-=w*(.62*t-.12);
    }
  }
  // Both ends run out level with the meadow.
  for (let i=0;i<n;i++) { const low=smooth(0,2.4,HALF-.5-abs(X(i))); for (let j=0;j<R;j++) Y[i*R+j]*=low; }
  const N=new Float32Array(n*R*3);
  function normals() {
    for (let i=0;i<n;i++) for (let j=0;j<R;j++) {
      const o=i*R+j, l=max(0,i-1)*R+j, r=min(n-1,i+1)*R+j, d=i*R+max(0,j-1), u=i*R+min(R-1,j+1);
      const ax=(min(n-1,i+1)-max(0,i-1))*wide, ay=Y[r]-Y[l], az=Z[r]-Z[l], by=Y[u]-Y[d], bz=Z[u]-Z[d];
      // along the crest x along the cut
      let nx=ay*bz-az*by, ny=-ax*bz, nz=ax*by; const m=hypot(nx,ny,nz) || 1;
      N[o*3]=nx/m; N[o*3+1]=ny/m; N[o*3+2]=nz/m;
    }
  }
  normals();
  for (let o=0;o<n*R;o++) { Y[o]+=N[o*3+1]*D[o]; Z[o]+=N[o*3+2]*D[o]; }
  normals();
  // The ground it stands on is not level. base(x,z) is its height, asked only within the outline.
  function raise(base) {
    for (let i=0;i<n;i++) for (let j=0,x=X(i);j<R;j++) { const o=i*R+j; Y[o]+=base(x,clamp(Z[o],Z[i*R+R-1],Z[i*R])); }
    normals();
  }

  const cubic=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  function sample(P,x,v) {
    const u=clamp((x-X(0))/wide,0,n-1.0001), w=clamp(v,0,1)*(R-1), i=floor(u), j=min(R-2,floor(w)), s=u-i, t=w-j;
    const row=q=>{ const c=clamp(q,0,n-1)*R; return cubic(P[c+max(0,j-1)],P[c+j],P[c+j+1],P[c+min(R-1,j+2)],t); };
    return cubic(row(i-1),row(i),row(i+1),row(i+2),s);
  }
  // Where a point of the lattice is, how far the ground has turned there and how far a walker turns with it.
  const at=(x,v,out={})=>{ out.x=x; out.y=sample(Y,x,v); out.z=sample(Z,x,v); out.a=sample(A,x,v); out.g=max(0,sample(G,x,v)); return out; };
  // One step over the ground, given in metres. Returns the new x and v.
  function step(x,v,dx,dy,dz) {
    const e=x>0 ? -.05 : .05, f=v>.5 ? -.0012 : .0012, y=sample(Y,x,v), z=sample(Z,x,v);
    const ay=(sample(Y,x+e,v)-y)/e, az=(sample(Z,x+e,v)-z)/e, by=(sample(Y,x,v+f)-y)/f, bz=(sample(Z,x,v+f)-z)/f;
    const E=1+ay*ay+az*az, F=ay*by+az*bz, H=by*by+bz*bz, m=dx+dy*ay+dz*az, q=dy*by+dz*bz, det=E*H-F*F || 1e-9;
    return { x:x+(m*H-q*F)/det,v:v+(q*E-m*F)/det };
  }
  // The outline on the ground: how many metres inside it a place lies. Below zero outside.
  function within(x,z) {
    const u=(x-X(0))/wide; if (u<0 || u>n-1) return -max(-u,u-n+1)*wide;
    const i=min(n-2,floor(u)), t=u-i, front=lerp(Z[i*R],Z[i*R+R],t), back=lerp(Z[i*R+R-1],Z[i*R+2*R-1],t);
    return min(front-z,z-back,(HALF-.5-abs(x)));
  }
  const reach=x=>{ const u=clamp((x-X(0))/wide,0,n-1.001), i=floor(u), t=u-i; return [lerp(Z[i*R],Z[i*R+R],t),lerp(Z[i*R+R-1],Z[i*R+2*R-1],t)]; };
  // The place on the ground nearest to x,z, for somebody who steps onto it: on the open ground in front, or on the
  // back. y chooses between the ground under the curl and the crest above it.
  function find(x,z,y=0) {
    let best=0, least=1e9;
    for (let j=0;j<R;j++) {
      const v=j/(R-1), a=sample(A,x,v); if (abs(a)>1.1) continue;
      const d=(sample(Z,x,v)-z)**2+.05*(sample(Y,x,v)-y)**2; if (d<least) { least=d; best=v; }
    }
    for (let k=0,e=.5/(R-1);k<12;k++,e*=.6) for (const v of [best-e,best+e]) {
      if (v<0 || v>1) continue;
      const d=(sample(Z,x,v)-z)**2+.05*(sample(Y,x,v)-y)**2; if (d<least) { least=d; best=v; }
    }
    return { x,v:best };
  }
  // Is this point inside the earth? Asked by the cut nearest to it.
  function solid(x,y,z) {
    const i=clamp(floor((x-X(0))/wide+.5),0,n-1)*R; let odd=false;
    if (abs(x)>HALF) return false;
    for (let j=0,k=R-1;j<R;k=j++) { const a=Y[i+j], b=Y[i+k]; if (a>y!==b>y && z<(Z[i+k]-Z[i+j])*(y-a)/(b-a)+Z[i+j]) odd=!odd; }
    return odd;
  }
  return { columns:n,rows:R,X,wide,Y,Z,A,G,S,N,comb:furrow,near:near-mid,far:far-mid,at,step,within,reach,find,solid,raise };
}
