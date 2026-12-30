import * as T from 'three';

const {abs,cos,sin,exp,hypot,min,max}=Math;
const clamp=x=>max(0,min(1,x));
const size=96;
export const DUST=0,GLOW=1,RING=2,STREAK=3,PIT=4,BARK=5,FOAM=6,SPRAY=7;

// All transparent marks share one small atlas. A torn grain follows the
// trunk, while the much shorter fracture lines of a crater fan outwards.
export function brushes() {
  const width=4*size,height=2*size, pixels=new Uint8Array(width*height*4);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=(i+.5)*2/size-1,y=(j+.5)*2/size-1,r=hypot(x,y),theta=Math.atan2(y,x);
    const grain=Math.random(),edge=clamp(7*(1-max(abs(x),abs(y))));
    const noise=.14*sin(11*x+sin(7*y))+.09*sin(17*y-3*x)+.07*sin(33*x+25*y)+.12*grain;
    function dab(k,a,R=1,G=R,B=G) {
      const offset=4*(i+k%4*size+(j+(k>>2)*size)*width);
      pixels[offset]=255*clamp(R);
      pixels[offset+1]=255*clamp(G);
      pixels[offset+2]=255*clamp(B);
      pixels[offset+3]=255*clamp(a*edge);
    }
    dab(DUST,(1-r)**2*(.97+noise*1.6)*clamp(4*(1-r)));
    dab(GLOW,exp(-r*4.8)+exp(-r*r*144),1,.59+.67*exp(-r*r*58),.16+.84*exp(-r*r*80));
    const band=r+noise*.047+.009*sin(theta*13);
    dab(RING,(exp(-((band-.81)**2)*1400)+.56*exp(-((band-.68)**2)*540))*(.77+noise));
    const hot=exp(-x*x*32);
    dab(STREAK,(hot+.29*exp(-x*x*3))*clamp(1.34-y*y*1.5),1,.46+.54*hot,.17+.75*hot);
    const q=r+.14*noise+.046*sin(theta*7)+.035*cos(theta*12),f=sin(23*theta+noise);
    const rim=q<.35?.003+.012*grain:(.41+noise+.36*sin(theta))*(q>.48?.24:1);
    dab(PIT,clamp((.59-q)*12)+clamp((.95-q)*1.6)*clamp((f-.91)*12),rim);
    const tear=hypot((x+.08*sin(y*5))*1.18,y*.89)+.124*sin(48*x+2*y)+.083*cos(x*76-y*3)+noise*.43;
    const wood=q<.32?.004+.012*grain:.62+noise+.25*sin(x*57);
    dab(BARK,max(clamp(10*(.69-tear)),clamp(10*(.35-q))),wood,wood*.58,wood*.23);
    dab(FOAM,clamp((1-band)*3)*(.47+noise+.22*sin(32*r-6*noise)));
    const plume=abs(x+.08*sin(4*y))*(2.1-.63*y)+noise*.8;
    dab(SPRAY,clamp(1-plume)*clamp((1-y)*.77)*clamp((y+1)*3)*(.7+noise));
  }
  const map=new T.DataTexture(pixels,width,height);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// One draw for paint, rings and mist, one for self-luminous streaks.
export function billboards(group,map,cap,additive) {
  const geometry=new T.BufferGeometry();
  function attribute(name,n) {
    const attr=new T.BufferAttribute(new Float32Array(4*n*cap),n).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,attr);
    return attr;
  }
  const pos=attribute('position',3), uv=attribute('uv',2), tint=attribute('color',4);
  const idx=[];
  for(let i=0;i<cap*4;i+=4) idx.push(i,i+1,i+2,i,i+2,i+3);
  geometry.setIndex(idx);
  const paint=new T.MeshBasicMaterial({
    map,vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    toneMapped:false,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending
  });
  const mesh=new T.Mesh(geometry,paint);
  mesh.visible=mesh.frustumCulled=false;
  mesh.renderOrder=additive?29:28;
  group.add(mesh);
  let count=0;
  function quad(tile,p,right,up,color,alpha) {
    if(count>=cap || alpha<=0) return;
    for(let i=0;i<4;i++) {
      const k=count*4+i,x=i===1||i===2?1:-1,y=i>=2?1:-1;
      pos.setXYZ(k,p.x+x*right.x+y*up.x,p.y+x*right.y+y*up.y,p.z+x*right.z+y*up.z);
      uv.setXY(k,((tile%4)+.5+x*.494)/4,((tile>>2)+.5+y*.494)/2);
      tint.setXYZW(k,color.r,color.g,color.b,alpha);
    }
    count++;
  }
  function flush() {
    mesh.visible=count>0;
    geometry.setDrawRange(0,count*6);
    if(count) for(const attr of [pos,uv,tint]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*4*attr.itemSize);
      attr.needsUpdate=true;
    }
    count=0;
  }
  return {quad,flush};
}
