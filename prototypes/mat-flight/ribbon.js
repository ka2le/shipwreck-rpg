// A rainbow ribbon that streams behind the mat and grows with every star.
import * as THREE from 'three';
import { Rand, clamp } from '../valley-01/util.js';
import { airy, beat, sparkle, view } from './shine.js';
import { ease, length } from './flight.js';

const ROWS=26, COLS=5, GLINTS=56;
const bands=['#ff5a76','#ff9a3d','#ffdc3f','#59d97a','#3fb8ff','#a877ff'].map(c=>new THREE.Color(c));

export function createRibbon() {
  const root=new THREE.Group(), n=(ROWS+1)*(COLS+1), I=[], U=[];
  for(let i=0;i<=ROWS;i++) for(let j=0;j<=COLS;j++) U.push(j/COLS,i/ROWS);
  for(let i=0;i<ROWS;i++) for(let j=0;j<COLS;j++) { const a=i*(COLS+1)+j, b=a+1, c=a+COLS+1; I.push(a,c,b,b,c,c+1); }
  const g=new THREE.BufferGeometry(), at=new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',at);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  g.setIndex(I);
  const show={value:0};
  const band=new THREE.Mesh(g,new THREE.ShaderMaterial({
    name:'ribbon',transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{uTime:beat,uShow:show,uBand:{value:bands}},
    vertexShader:'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform vec3 uBand[6]; uniform float uTime,uShow; varying vec2 vU;
      void main(){
        float k=vU.x*6., i=floor(min(k,5.99)), f=k-i;
        vec3 c=uBand[int(i)], next=uBand[int(min(i+1.,5.))], last=uBand[int(max(i-1.,0.))];
        c=mix(c,next,smoothstep(.82,1.,f)*.5); c=mix(c,last,smoothstep(.18,0.,f)*.5);
        float gleam=smoothstep(.75,1.,sin(vU.y*9.-uTime*6.+vU.x*2.));
        c=mix(c,vec3(1.),.1+.28*gleam);
        float a=smoothstep(1.,.35,vU.y)*smoothstep(0.,.07,vU.x)*smoothstep(1.,.93,vU.x)*smoothstep(0.,.05,vU.y);
        gl_FragColor=vec4(c,a*.86*uShow);
        #include <colorspace_fragment>
      }`
  }));
  band.frustumCulled=false;
  band.renderOrder=13;

  const R=Rand(4), seeds=Array.from({length:GLINTS},()=>({u:R(),x:R.range(-1.25,1.25),y:R.range(.02,.5),v:R.range(.5,1.1)}));
  const spots=new THREE.BufferGeometry(), place=new THREE.BufferAttribute(new Float32Array(GLINTS*3),3).setUsage(THREE.DynamicDrawUsage);
  const how=new THREE.BufferAttribute(new Float32Array(GLINTS*4),4).setUsage(THREE.DynamicDrawUsage);
  spots.setAttribute('position',place);
  spots.setAttribute('aHow',how);
  const glints=new THREE.Points(spots,new THREE.ShaderMaterial({...airy,name:'glints',uniforms:{uPx:view,uShow:show},
    vertexShader:`attribute vec4 aHow; uniform float uPx,uShow; varying float vK,vHue;
      void main(){ vK=aHow.x*uShow; vHue=aHow.w; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*aHow.y/max(.4,-mv.z); }`,
    fragmentShader:sparkle}));
  glints.frustumCulled=false;
  glints.renderOrder=15;
  root.add(band,glints);

  // The ribbon keeps to the trail and repeats, a moment later, what the mat did.
  const past=[];
  let size=0, last=0;
  return {root,update({at:trail,heading},s,time,{x,y,bob,stars,total,calm,fade}) {
    if(abs(s-last)>4 || !past.length) past.length=0;
    last=s;
    past.unshift({time,x,y:y+bob});
    while(past.length>2 && past.at(-1).time<time-1.2) past.pop();
    const goal=.24+.76*Math.min(1,stars/Math.max(1,total-1));
    size+=(goal-size)*(size ? .06 : 1);
    show.value=fade;
    root.visible=fade>.01;
    if(!root.visible) return;
    const long=1.3+2.5*size, half=.3+.42*size, rows=[];
    let k=0;
    for(let i=0;i<=ROWS;i++) {
      const u=i/ROWS, back=.55+u*long, when=time-u*.62;
      while(k<past.length-2 && past[k+1].time>when) k++;
      const a=past[k], b=past[Math.min(k+1,past.length-1)], q=a.time>b.time ? clamp((a.time-when)/(a.time-b.time),0,1) : 0;
      const d=s-back, p=trail(d), yaw=heading(d), over=Math.min(0,d)+Math.max(0,d-length);
      const X=a.x+(b.x-a.x)*q+(calm ? 0 : .1*u*Math.sin(time*3.1-u*5)), Y=a.y+(b.y-a.y)*q-.1-.1*u+(calm ? .03 : .15)*u*Math.sin(time*5.2-u*8.5);
      const cx=Math.cos(yaw), sx=-Math.sin(yaw), w=half*(.72+.28*ease(u*2.4));
      p.x+=over*sx; p.z-=over*cx;
      rows.push([p.x+X*cx,p.y+Y,p.z+X*sx,cx,sx,w]);
      for(let j=0;j<=COLS;j++) {
        const v=j/COLS*2-1, e=i*(COLS+1)+j;
        at.setXYZ(e,p.x+(X+v*w)*cx,p.y+Y+.045*Math.sin(v*2.2+time*4.3-u*6)*(calm ? .3 : 1),p.z+(X+v*w)*sx);
      }
    }
    at.needsUpdate=true;
    const count=Math.round(GLINTS*size);
    spots.setDrawRange(0,count);
    for(let i=0;i<count;i++) {
      const f=seeds[i], u=(f.u+time*f.v*(calm ? .2 : .75))%1, m=u*ROWS, r=Math.min(ROWS-1,Math.floor(m)), [ax,ay,az,cx,sx,w]=rows[r], [bx,by,bz]=rows[r+1], q=m-r, side=f.x*w*(1+.5*u);
      place.setXYZ(i,ax+(bx-ax)*q+side*cx,ay+(by-ay)*q+f.y*(.3+u),az+(bz-az)*q+side*sx);
      how.setXYZW(i,Math.sin(u*Math.PI),.2*(.6+f.u*.7),0,(i*.37)%1);
    }
    place.needsUpdate=how.needsUpdate=true;
  }};
}
const { abs }=Math;
