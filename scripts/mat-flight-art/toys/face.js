// Faces in Ellie's and Lumi's family: cocoa-rimmed eyes with a big dark pupil
// and two sparkles, soft red cheeks and a wide smile. A head looks along +z.
import {egg,ball,limb,carve,overlap,half,blend,pose,facing,tint,ease,rgb} from '../clay.js';

const {hypot,max}=Math;
export const cocoa=rgb(0x392629), ivory=rgb(0xfff6e8), white=[1,1,1], rose=rgb(0xff6f74);
const night=rgb(0x25161a), amber=rgb(0x8a4a28), wine=rgb(0x7c2038), tongue=rgb(0xff6b7c);

export const clay={rough:.36,shine:1.35,depth:.045,cell:.017};
export const solid=(node,look)=>({node,...clay,...look});
// Moves a finished toy with all its parts.
export const all=(solids,at,turn,s)=>solids.map(q=>({...q,node:pose(q.node,at,turn,s),cell:q.cell*(s||1)}));
export const glass={rough:.16,shine:1,depth:0,cell:.009};

// The spot on the front of a lump at x,y, and which way it faces there.
export function front(n,x,y) {
  let z=n.hi[2]+.05;
  for(let i=0;i<90;i++) { const d=n.d(x,y,z); if(d<4e-4) break; z-=d*.85; }
  const e=.004, g=[n.d(x+e,y,z)-n.d(x-e,y,z),n.d(x,y+e,z)-n.d(x,y-e,z),n.d(x,y,z+e)-n.d(x,y,z-e)], s=hypot(...g)||1;
  return {at:[x,y,z],out:g.map(v=>v/s)};
}
// Sticks something onto the front of a head. straight: 1 looks right ahead.
export function stick(n,x,y,lump,{sink=0,straight=0,roll=0,s=1}={}) {
  const {at,out}=front(n,x,y), way=[out[0]*(1-straight),out[1]*(1-straight),out[2]*(1-straight)+straight];
  return pose(lump,at.map((v,i)=>v-out[i]*sink),facing(way,roll),s);
}
// A thin roll that follows the face through [x,y,radius] points.
export const trail=(n,points,paint,lift=0,steps=8)=>limb(points.map(([x,y,r])=>{
  const {at,out}=front(n,x,y); return [...at.map((v,i)=>v+out[i]*lift),r];
}),paint,steps);

export const eye=(w,h,{look=[0,0],bulge=.42,spark=1,glow=amber}={})=>egg([0,0,0],[w,h,w*bulge],(x,y,z,o)=>{
  const u=x/w, v=y/h, r=hypot(u,v);
  o[0]=cocoa[0]; o[1]=cocoa[1]; o[2]=cocoa[2];
  tint(o,ivory,1-ease(.88,.93,r));
  const p=1-ease(.96,1.04,hypot((u-look[0])/.79,(v-look[1])/.83)), dark=[...night];
  tint(dark,glow,ease(.1,-.85,v-look[1])*.85);
  tint(o,dark,p);
  const a=1-ease(.88,1.12,hypot((u+.25-look[0]*.6)/.29,(v-.36)/.28)), b=1-ease(.8,1.2,hypot((u-.33-look[0]*.6)/.135,(v+.34)/.13));
  const s=max(a,b)*spark;
  tint(o,white,s); o[3]=s*.55;
});
// A heavy eyelid down to level (-1..1), for somebody cosy and slow.
export function lid(w,h,level,paint,{bulge=.42,slope=0,line=.09,edge=cocoa}={}) {
  const R=w*1.9, fill=typeof paint==='function' ? paint : (x,y,z,o)=>{ o[0]=paint[0]; o[1]=paint[1]; o[2]=paint[2]; };
  return overlap(.012,egg([0,0,-w*.02],[w*1.13,h*1.09,w*(bulge+.17)],(x,y,z,o)=>{
    fill(x,y,z,o);
    tint(o,edge,1-ease(line*.7,line,(hypot(x+slope*R,y-level*h+R)-R)/h));
  }),{d:(x,y)=>R-hypot(x+slope*R,y-level*h+R),lo:[-9,-9,-9],hi:[9,9,9]});
}
export const cheeks=(x,y,size,strength=.75)=>(X,Y,Z,o)=>{
  if(Z<-.1) return;
  tint(o,rose,strength*Math.exp(-(((Math.abs(X)-x)/size)**2+((Y-y)/(size*.78))**2)));
};
// An open, laughing mouth pressed into the face, with a tongue inside.
export function laugh(head,x,y,w,h,{deep=.16,curl=1.6,k=.018,soft=.5,lip=null,melt=.07}={}) {
  const {at}=front(head,x,y), bend=n=>({...n,d:(X,Y,Z)=>n.d(X,Y-curl*(X-x)*(X-x)/w*.35,Z)*.9,lo:[n.lo[0],n.lo[1],n.lo[2]],hi:[n.hi[0],n.hi[1]+w*curl*.35,n.hi[2]]});
  const hole=bend(overlap(.03,egg([x,y,at[2]-deep*.15],[w,h,deep],wine),half([0,1,0],y)));
  const lick=egg([x,y-h*.78,at[2]-deep*.42],[w*.62,h*soft,deep*.55],tongue);
  const open=carve(k,head,hole);
  return blend({k:.004,soft:.004},lip ? blend({k:melt,soft:.012},open,lip) : open,overlap(.02,lick,pose({...hole,d:(X,Y,Z)=>hole.d(X,Y,Z)-.004},[0,0,0])));
}
// An ear stands on its root along +y and opens towards +z.
export function ear(spine,paint,inner,{thin=.42,cup=.62,deep=.95,k=.02}={}) {
  const squash=(n,f)=>({d:(x,y,z)=>n.d(x,y,z/f)*f,c:(x,y,z,o)=>n.c(x,y,z/f,o),lo:[n.lo[0],n.lo[1],n.lo[2]*f],hi:[n.hi[0],n.hi[1],n.hi[2]*f]});
  const outer=squash(limb(spine.map(([x,y,z,r])=>[x,y,z/thin,r]),paint,9),thin);
  const n=spine.length-1, tip=spine[n].map((v,j)=>v*.25+spine[n-1][j]*(j===3 ? .5 : .75));     // stops before the tip
  const hollow=squash(limb([...spine.slice(0,n),tip].map(([x,y,z,r])=>[x,y,z/thin+r*deep,r*cup]),inner,9),thin);
  return carve(k,outer,hollow);
}
// Two soft creases that make a paw out of a ball. at: middle of the toes.
export const toes=(n,[x,y,z],w,h,r=.014)=>carve(.03,n,blend(.001,...[-1,1].map(i=>limb([[x+i*w,y+h,z-h*.35,r*.6],[x+i*w*1.05,y+h*.25,z+h*.12,r],[x+i*w*1.05,y-h*.6,z,r*.8]],n.c))));
