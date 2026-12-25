// Small things in the air: butterflies and shafts of warm light.
import * as THREE from 'three';
import { Rand, TAU } from '../valley-01/util.js';

const display='\n#include <colorspace_fragment>\n'; // an include needs a line of its own
export function butterflies(parent,homes,{colors=['#ff9b2f','#ff6fae','#5cc8ff','#ffe14a','#b78bff'],size=1}={}) {
  const P=[], C=[], I=[], R=Rand(9);
  // Two round wings a side. The colour's green channel marks the pale spots, blue the body.
  const disc=(x,y,rx,ry,side)=>{
    const base=P.length/3, n=10;
    P.push(side*x,y,0); C.push(1,1,0);
    for(let i=0;i<n;i++) { const a=i/n*TAU; P.push(side*Math.max(.008,x+Math.cos(a)*rx),y+Math.sin(a)*ry,0); C.push(1,0,0); }
    for(let i=0;i<n;i++) I.push(base,base+1+i,base+1+(i+1)%n);
  };
  for(const side of [-1,1]) { disc(.098,.052,.098,.082,side); disc(.07,-.06,.068,.062,side); }
  const b=P.length/3;
  P.push(-.013,.1,.006,.013,.1,.006,.013,-.085,.006,-.013,-.085,.006); for(let i=0;i<4;i++) C.push(1,0,1);
  I.push(b,b+1,b+2,b,b+2,b+3);
  const g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  g.setAttribute('aKind',new THREE.Float32BufferAttribute(C,3));
  g.setAttribute('aHome',new THREE.InstancedBufferAttribute(new Float32Array(homes.flatMap(p=>[p.x,p.y,p.z,R()*99])),4));
  g.setAttribute('aTint',new THREE.InstancedBufferAttribute(new Float32Array(homes.flatMap((_,i)=>new THREE.Color(colors[i%colors.length]).toArray())),3));
  g.setIndex(I);
  g.instanceCount=homes.length;
  const uTime={value:0}, mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({
    name:'butterflies',side:THREE.DoubleSide,toneMapped:false,uniforms:{uTime,uSize:{value:size*1.5}},
    vertexShader:`attribute vec3 aKind,aTint; attribute vec4 aHome; uniform float uTime,uSize; varying vec3 vC;
      void main(){
        float t=uTime+aHome.w, beat=sin(t*13.)*.5+.5, fold=mix(.15,1.25,beat*(.55+.45*sin(t*.9)));
        vec3 p=position*uSize; p=vec3(p.x*cos(fold),abs(p.x)*sin(fold),-p.y); // spread flat, head first
        vec3 at=vec3(sin(t*.53)*.9+sin(t*1.31)*.3,sin(t*1.07)*.28+beat*.05,cos(t*.61)*.8+sin(t*1.63)*.25);
        vec3 go=vec3(cos(t*.53)*.48+cos(t*1.31)*.39,0.,-sin(t*.61)*.49+cos(t*1.63)*.41);
        float a=atan(go.x,go.z), c=cos(a), s=sin(a);
        p.yz=mat2(.82,.57,-.57,.82)*p.yz; // tipped up a little, so the wings show from behind
        p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
        vC=mix(mix(aTint,vec3(1.),aKind.y*.75),vec3(.2,.1,.18),aKind.z)*(.82+.18*sin(fold*2.));
        gl_Position=projectionMatrix*viewMatrix*vec4(aHome.xyz+at+p,1.);
      }`,
    fragmentShader:`varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); ${display} }`
  }));
  mesh.frustumCulled=false;
  mesh.name='butterflies';
  parent.add(mesh);
  return time=>{ uTime.value=time; };
}

// Slanting light between the crowns. list: [{p, yaw, (width), (height)}]
export function sunbeams(parent,list,{color='#fff2b8',strength=.2,slant=.42}={}) {
  const P=[], U=[], I=[];
  for(const {p,yaw,width=2.6,height=13} of list) for(let k=0;k<2;k++) {
    const base=P.length/3, x=Math.cos(yaw), z=-Math.sin(yaw), w=width*(k ? .45 : 1), off=k*width*.95;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const h=v*height-1, d=(u-.5)*w*(1-.35*v)+off+h*slant;
      P.push(p.x+x*d,p.y+h,p.z+z*d); U.push(u,v,k*3.7+p.x);
    }
    I.push(base,base+1,base+2,base,base+2,base+3);
  }
  const g=new THREE.BufferGeometry(), uTime={value:0};
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  g.setAttribute('aUse',new THREE.Float32BufferAttribute(U,3));
  g.setIndex(I);
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({
    name:'sunbeams',transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,blending:THREE.AdditiveBlending,
    uniforms:{uTime,uColor:{value:new THREE.Color(color)},uK:{value:strength}},
    vertexShader:`attribute vec3 aUse; varying vec3 vU; varying float vD;
      void main(){ vU=aUse; vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform vec3 uColor; uniform float uTime,uK; varying vec3 vU; varying float vD;
      void main(){
        float side=sin(vU.x*3.14159); side*=side;
        float a=side*smoothstep(0.,.22,vU.y)*smoothstep(1.,.45,vU.y)*(.8+.2*sin(uTime*.6+vU.z));
        a*=uK*smoothstep(1.5,6.,vD)*smoothstep(75.,40.,vD);
        gl_FragColor=vec4(uColor,1.); ${display}
        gl_FragColor.a=a;
      }`
  }));
  mesh.frustumCulled=false;
  mesh.renderOrder=20;
  mesh.name='sunbeams';
  parent.add(mesh);
  return time=>{ uTime.value=time; };
}
