import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const iron=0x303d43, black=0x151f26, brass=0xd49b55, bronze=0x916233, steel=0x98a7a5;
export const quarter=Math.PI/2;

// Assemble in metres, rotating each bench to work on a different case face.
// Each finish on a complete model costs a single draw across the whole post.
export function workshop() {
  const pieces=new Map();
  let angle=0,board=0;
  function facing(yaw) { angle=yaw; }

  function add(finish,paint,geo,x=0,y=0,z=0,roll=0,tilt=0) {
    if(geo.index) geo=geo.toNonIndexed();
    const {position:p,normal:n,uv}=geo.attributes;
    const c=new T.Color(paint),rgb=new Float32Array(p.count*3);
    if(finish==='plank') geo.computeBoundingBox();
    for(let i=0;i<p.count;i++) {
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      let light=1;
      if(finish==='plank') {
        const {max}=geo.boundingBox;
        if(max.y>.2) uv.setXY(i,.5+px/2.5,.5+py/1.5);
        else {
          // Six grain courses in the timber map, with dirt and shadow
          // concentrating in the joints. Turn some cuts end for end.
          const u=.5+(board%3?1:-1)*.49*px/max.x;
          uv.setXY(i,u,(board%6+.5+.48*py/max.y)/6);
        }
        light=nz>.99 ? 1 : ny>.25 ? 1.27 : .39;
      } else if(finish==='lens') {
        // Hot core fading to cooler cut faces at the ends of the spindle.
        const height=Math.abs(y+py-3.155);
        light=(height>.39?.74:height>.134?2.45:3.2)*(.9+.28*Math.cos(uv.getX(i)*25.13));
      } else if(finish!=='cloth') {
        uv.setXY(i,(x+px+.6*pz)*1.45,(y+py-.32*px+.6*pz)*1.45);
        const edge=Math.max(Math.abs(nx),Math.abs(ny),Math.abs(nz));
        light=(edge<.93?1.32:1)*(.9+.1*ny);
      }
      rgb[i*3]=c.r*light;
      rgb[i*3+1]=c.g*light;
      rgb[i*3+2]=c.b*light;
    }
    if(finish==='plank') board++;
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    geo.rotateX(tilt).rotateZ(roll).translate(x,y,z).rotateY(angle);
    if(!pieces.has(finish)) pieces.set(finish,[]);
    pieces.get(finish).push(geo);
  }

  function box(color,x,y,z,w,h,d,roll=0) {
    add('fitting',color,new T.BoxGeometry(w,h,d),x,y,z,roll);
  }
  function pin(color,x,y,z,r,h,axis='z',sides=8) {
    add('fitting',color,new T.CylinderGeometry(r,r,h,sides),x,y,z,axis==='x'?quarter:0,axis==='z'?quarter:0);
  }
  function plate(finish,color,outline,x,y,z,d,edge=.005,roll=0,tilt=0) {
    const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
    const geo=new T.ExtrudeGeometry(shape,{
      depth:d,bevelEnabled:edge>0,bevelSegments:1,bevelSize:edge,bevelThickness:edge
    });
    add(finish,color,geo.translate(0,0,-d*.5),x,y,z,roll,tilt);
  }
  function panel(finish,color,x,y,z,w,h,d,cut=0,edge=.005,roll=0,tilt=0) {
    const a=w/2-edge,b=h/2-edge;
    const corners=cut ? [[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],
      [a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]] : [[-a,-b],[a,-b],[a,b],[-a,b]];
    plate(finish,color,corners,x,y,z,d-2*edge,edge,roll,tilt);
  }
  function finish() {
    return [...pieces].map(([surface,parts])=>({surface,geometry:mergeGeometries(parts)}));
  }
  return {add,box,panel,pin,plate,facing,finish};
}
